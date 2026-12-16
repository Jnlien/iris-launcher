const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { hashPassword, verifyPassword, newToken, tokenHash } = require('./passwords');
const { catalogFor } = require('./catalog');

const USERNAME = /^[A-Za-z0-9_.-]{3,24}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function fail(res, status, code, message) {
  return res.status(status).json({ error: code, message });
}
function publicUser(u) {
  return { username: u.username, email: u.email, role: u.role };
}

function createApp(store, env) {
  const app = express();
  const days = Math.max(1, Number(env.SESSION_DAYS || 30));
  app.disable('x-powered-by');
  app.set('trust proxy', Number(env.TRUST_PROXY || 0));
  app.use(express.json({ limit: '10kb' }));

  // Limite les essais de mot de passe et les créations de compte en rafale, par adresse IP.
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => fail(res, 429, 'trop_de_tentatives', 'Trop de tentatives. Réessayez dans quelques minutes.')
  });

  const dummyHash = hashPassword('compte-inexistant');

  async function openSession(res, user) {
    const token = newToken();
    await store.createSession(user.id, tokenHash(token), days);
    await store.touchLogin(user.id);
    return res.json({ token, user: publicUser(user) });
  }

  async function requireUser(req, res, next) {
    const header = String(req.headers.authorization || '');
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const user = token ? await store.findUserBySession(tokenHash(token)) : null;
    if (!user || user.disabled) return fail(res, 401, 'non_connecte', 'Session expirée. Reconnectez-vous.');
    req.user = user;
    req.tokenHash = tokenHash(token);
    return next();
  }

  app.get('/health', (_req, res) => res.json({ ok: true }));

  app.post('/auth/register', authLimiter, async (req, res) => {
    const body = req.body || {};
    const username = String(body.username || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!USERNAME.test(username)) {
      return fail(res, 400, 'pseudo_invalide', 'Le pseudo doit faire 3 à 24 caractères : lettres, chiffres, point, tiret ou tiret bas.');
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
    const identifier = String(body.identifier || '').trim();
    const password = String(body.password || '');
    const user = identifier && password.length <= 200 ? await store.findUserByIdentifier(identifier) : null;
    // Même réponse que le compte existe ou non, pour ne pas révéler quels pseudos sont pris.
    // Le calcul est fait aussi pour un compte inconnu, afin que le temps de réponse ne le trahisse pas.
    const ok = await verifyPassword(password, user ? user.passwordHash : await dummyHash) && !!user;
    if (!ok) return fail(res, 401, 'identifiants_invalides', 'Pseudo, e-mail ou mot de passe incorrect.');
    if (user.disabled) return fail(res, 403, 'compte_desactive', 'Ce compte est désactivé.');
    return openSession(res, user);
  });

  app.post('/auth/logout', requireUser, async (req, res) => {
    await store.deleteSession(req.tokenHash);
    return res.json({ ok: true });
  });

  app.get('/me', requireUser, (req, res) => res.json({ user: publicUser(req.user) }));

  // Menus et cartes visibles par le compte connecté.
  app.get('/catalog', requireUser, async (req, res) => {
    const menus = await store.getCatalog();
    return res.json({ user: publicUser(req.user), menus: catalogFor(menus, req.user.role) });
  });

  app.use((_req, res) => fail(res, 404, 'introuvable', 'Adresse inconnue.'));
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err && err.type === 'entity.parse.failed') return fail(res, 400, 'requete_invalide', 'Requête illisible.');
    if (err && err.type === 'entity.too.large') return fail(res, 413, 'requete_trop_grande', 'Requête trop volumineuse.');
    console.error(err);
    return fail(res, 500, 'erreur_serveur', 'Erreur du serveur. Réessayez plus tard.');
  });

  return app;
}

module.exports = { createApp };
