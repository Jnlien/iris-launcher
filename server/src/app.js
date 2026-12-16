const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { hashPassword, verifyPassword, newToken, tokenHash } = require('./passwords');
const { catalogFor } = require('./catalog');
const { createAdminRouter } = require('./admin');
const { createHub } = require('./events');

// Pseudo : 3 à 24 caractères, lettres de toutes langues, chiffres et caractères spéciaux.
// Refusés : espaces, caractères invisibles, « @ » (réservé aux e-mails) et « , » (séparateur de ADMIN_USERS).
const USERNAME = /^[^\s@,\p{C}]{3,24}$/u;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AVATAR = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/;
const AVATAR_MAX_BYTES = 200 * 1024;

function fail(res, status, code, message) {
  return res.status(status).json({ error: code, message });
}

// Vérifie que le contenu annoncé est bien une image du type indiqué.
function imageMatches(mime, buf) {
  if (mime === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (mime === 'image/png') return buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mime === 'image/webp') return buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP';
  return false;
}

function createApp(store, env) {
  const app = express();
  const days = Math.max(1, Number(env.SESSION_DAYS || 30));
  app.disable('x-powered-by');
  app.set('trust proxy', Number(env.TRUST_PROXY || 0));

  // Les requêtes sont petites, sauf l'enregistrement du profil, qui peut contenir la photo.
  const small = express.json({ limit: '10kb' });
  const large = express.json({ limit: '400kb' });
  app.use((req, res, next) => (req.method === 'PATCH' && req.path === '/me' ? large : small)(req, res, next));

  // Limite les essais de mot de passe et les créations de compte en rafale, par adresse IP.
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => fail(res, 429, 'trop_de_tentatives', 'Trop de tentatives. Réessayez dans quelques minutes.')
  });

  const hub = createHub();
  const dummyHash = hashPassword('compte-inexistant');

  // Ce que l'application reçoit d'un compte, photo comprise.
  async function publicUser(u) {
    const avatar = await store.getAvatar(u.id);
    const role = (await store.listRoles()).find((r) => r.slug === u.role);
    return {
      username: u.username,
      email: u.email,
      role: u.role,
      roleName: role ? role.name : u.role,
      avatar: avatar ? 'data:' + avatar.mime + ';base64,' + Buffer.from(avatar.data).toString('base64') : null
    };
  }

  async function openSession(res, user) {
    const token = newToken();
    await store.createSession(user.id, tokenHash(token), days);
    await store.touchLogin(user.id);
    return res.json({ token, user: await publicUser(user) });
  }

  async function requireUser(req, res, next) {
    const header = String(req.headers.authorization || '');
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const user = token ? await store.findUserBySession(tokenHash(token)) : null;
    if (user && user.disabled) return fail(res, 403, 'compte_verrouille', 'Ce compte est verrouillé par un administrateur.');
    if (!user) return fail(res, 401, 'non_connecte', 'Session expirée. Reconnectez-vous.');
    req.user = user;
    req.tokenHash = tokenHash(token);
    return next();
  }

  app.get('/health', (_req, res) => res.json({ ok: true }));

  app.post('/auth/register', authLimiter, async (req, res) => {
    const body = req.body || {};
    const username = String(body.username || '').trim().normalize('NFC');
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!USERNAME.test(username)) {
      return fail(res, 400, 'pseudo_invalide', 'Le pseudo doit faire 3 à 24 caractères, sans espace, « @ » ni virgule.');
    }
    if (!EMAIL.test(email) || email.length > 254) {
      return fail(res, 400, 'email_invalide', "Cette adresse e-mail n'est pas valide.");
    }
    if (password.length < 8 || password.length > 200) {
      return fail(res, 400, 'mot_de_passe_invalide', 'Le mot de passe doit faire au moins 8 caractères.');
    }
    let id;
    try {
      id = await store.createUser({ username, email, passwordHash: await hashPassword(password) });
    } catch (e) {
      if (e.code === 'DUPLICATE') return fail(res, 409, 'deja_utilise', 'Ce pseudo ou cette adresse e-mail est déjà utilisé.');
      throw e;
    }
    return openSession(res.status(201), { id, username, email, role: 'membre' });
  });

  app.post('/auth/login', authLimiter, async (req, res) => {
    const body = req.body || {};
    const identifier = String(body.identifier || '').trim().normalize('NFC');
    const password = String(body.password || '');
    const user = identifier && password.length <= 200 ? await store.findUserByIdentifier(identifier) : null;
    // Même réponse que le compte existe ou non, pour ne pas révéler quels pseudos sont pris.
    // Le calcul est fait aussi pour un compte inconnu, afin que le temps de réponse ne le trahisse pas.
    const ok = await verifyPassword(password, user ? user.passwordHash : await dummyHash) && !!user;
    if (!ok) return fail(res, 401, 'identifiants_invalides', 'Pseudo, e-mail ou mot de passe incorrect.');
    if (user.disabled) return fail(res, 403, 'compte_verrouille', 'Ce compte est verrouillé par un administrateur.');
    return openSession(res, user);
  });

  app.post('/auth/logout', requireUser, async (req, res) => {
    await store.deleteSession(req.tokenHash);
    return res.json({ ok: true });
  });

  app.get('/me', requireUser, async (req, res) => res.json({ user: await publicUser(req.user) }));

  // Profil : pseudo et photo. « avatar » absent = photo inchangée, null = photo retirée.
  app.patch('/me', requireUser, async (req, res) => {
    const body = req.body || {};
    const user = req.user;
    if (body.username !== undefined) {
      const username = String(body.username).trim().normalize('NFC');
      if (!USERNAME.test(username)) {
        return fail(res, 400, 'pseudo_invalide', 'Le pseudo doit faire 3 à 24 caractères, sans espace, « @ » ni virgule.');
      }
      if (username !== user.username) {
        try {
          await store.updateUser(user.id, { username, email: user.email });
        } catch (e) {
          if (e.code === 'DUPLICATE') return fail(res, 409, 'deja_utilise', 'Ce pseudo est déjà utilisé.');
          throw e;
        }
        user.username = username;
      }
    }
    if (body.avatar === null) {
      await store.deleteAvatar(user.id);
    } else if (body.avatar !== undefined) {
      const m = AVATAR.exec(String(body.avatar));
      const data = m ? Buffer.from(m[2], 'base64') : null;
      if (!data || !data.length || data.length > AVATAR_MAX_BYTES || !imageMatches(m[1], data)) {
        return fail(res, 400, 'image_invalide', "Cette image n'est pas acceptée (JPEG, PNG ou WebP, 200 Ko au maximum).");
      }
      await store.setAvatar(user.id, m[1], data);
    }
    return res.json({ user: await publicUser(user) });
  });

  // E-mail et mot de passe : le mot de passe actuel est toujours demandé.
  app.post('/me/security', authLimiter, requireUser, async (req, res) => {
    const body = req.body || {};
    const current = String(body.currentPassword || '');
    const full = await store.getUserById(req.user.id);
    if (!full || current.length > 200 || !(await verifyPassword(current, full.passwordHash))) {
      return fail(res, 403, 'mot_de_passe_incorrect', 'Le mot de passe actuel est incorrect.');
    }
    const email = body.email === undefined ? full.email : String(body.email).trim().toLowerCase();
    const newPassword = body.newPassword ? String(body.newPassword) : '';
    if (!EMAIL.test(email) || email.length > 254) {
      return fail(res, 400, 'email_invalide', "Cette adresse e-mail n'est pas valide.");
    }
    if (newPassword && (newPassword.length < 8 || newPassword.length > 200)) {
      return fail(res, 400, 'mot_de_passe_invalide', 'Le nouveau mot de passe doit faire au moins 8 caractères.');
    }
    if (email !== full.email) {
      try {
        await store.updateUser(full.id, { username: full.username, email });
      } catch (e) {
        if (e.code === 'DUPLICATE') return fail(res, 409, 'deja_utilise', 'Cette adresse e-mail est déjà utilisée.');
        throw e;
      }
      full.email = email;
    }
    if (newPassword) {
      await store.setPassword(full.id, await hashPassword(newPassword));
      await store.deleteOtherSessions(full.id, req.tokenHash);
    }
    return res.json({ user: await publicUser(full) });
  });

  // Menus et cartes visibles par le compte connecté.
  app.get('/catalog', requireUser, async (req, res) => {
    const menus = await store.getCatalog();
    return res.json({ user: await publicUser(req.user), menus: catalogFor(menus, req.user.role) });
  });

  // Flux en direct : l'application y reste connectée tant qu'elle est ouverte.
  app.get('/events', requireUser, (req, res) => hub.attach(req, res));

  app.use('/admin', requireUser, createAdminRouter(store, hub));

  app.use((_req, res) => fail(res, 404, 'introuvable', 'Adresse inconnue.'));
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err && err.type === 'entity.parse.failed') return fail(res, 400, 'requete_invalide', 'Requête illisible.');
    if (err && err.type === 'entity.too.large') return fail(res, 413, 'requete_trop_grande', 'Image trop volumineuse.');
    console.error(err);
    return fail(res, 500, 'erreur_serveur', 'Erreur du serveur. Réessayez plus tard.');
  });

  return app;
}

module.exports = { createApp };
