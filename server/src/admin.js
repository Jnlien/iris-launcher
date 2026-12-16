// Administration : rôles, comptes, menus et cartes. Tout est réservé au rôle « developpeur ».
const express = require('express');

const SUPER = 'developpeur';
const DEFAULT = 'membre';
const ICONS = ['home', 'grid', 'code', 'book', 'users', 'settings', 'play', 'server', 'star', 'link'];
const MEDIA = /^(?:https:\/\/\S{1,500}|(?:images|icons)\/[\w.-]{1,100}\.(?:png|jpe?g|webp|svg|gif|ico))$/i;

function fail(res, status, code, message) {
  return res.status(status).json({ error: code, message });
}
function text(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max);
}
// « Équipe modération » → « equipe-moderation »
function slugify(name) {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
}
function webUrl(value) {
  try {
    const u = new URL(String(value));
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.href.length <= 2048 ? u.href : null;
  } catch (e) {
    return null;
  }
}

function createAdminRouter(store, hub) {
  const router = express.Router();

  router.use((req, res, next) => {
    if (!req.user || req.user.role !== SUPER) return fail(res, 403, 'interdit', "Réservé aux développeurs.");
    return next();
  });

  // Ne garde que des rôles qui existent. « developpeur » seul = réservé aux développeurs.
  async function cleanRoles(value) {
    const known = new Set((await store.listRoles()).map((r) => r.slug));
    const list = (Array.isArray(value) ? value : []).map((r) => String(r)).filter((r) => known.has(r));
    return list.length ? Array.from(new Set(list)).join(',') : null;
  }
  const rolesOut = (csv) => String(csv || '').split(',').filter(Boolean);
  const idOf = (req) => Number.parseInt(req.params.id, 10);

  // --- Rôles ---
  router.get('/roles', async (_req, res) => {
    const roles = await store.listRoles();
    res.json({ roles: roles.map((r) => ({ slug: r.slug, name: r.name, users: Number(r.users), locked: r.slug === SUPER || r.slug === DEFAULT })) });
  });
  router.post('/roles', async (req, res) => {
    const name = text(req.body && req.body.name, 48);
    const slug = slugify(name);
    if (name.length < 2 || !slug) return fail(res, 400, 'nom_invalide', 'Donnez un nom de rôle de 2 à 48 caractères.');
    if (slug === 'admin') return fail(res, 400, 'nom_invalide', 'Ce nom de rôle est réservé.');
    try {
      await store.createRole(slug, name);
    } catch (e) {
      if (e.code === 'DUPLICATE') return fail(res, 409, 'deja_utilise', 'Un rôle porte déjà ce nom.');
      throw e;
    }
    hub.toAll('catalog');
    return res.status(201).json({ ok: true, slug });
  });
  router.patch('/roles/:slug', async (req, res) => {
    const name = text(req.body && req.body.name, 48);
    if (name.length < 2) return fail(res, 400, 'nom_invalide', 'Donnez un nom de rôle de 2 à 48 caractères.');
    if (!(await store.renameRole(String(req.params.slug), name))) return fail(res, 404, 'introuvable', 'Ce rôle n\'existe plus.');
    hub.toAll('catalog');
    return res.json({ ok: true });
  });
  router.delete('/roles/:slug', async (req, res) => {
    const slug = String(req.params.slug);
    if (slug === SUPER || slug === DEFAULT) return fail(res, 400, 'role_protege', 'Ce rôle ne peut pas être supprimé.');
    if (!(await store.deleteRole(slug))) return fail(res, 404, 'introuvable', 'Ce rôle n\'existe plus.');
    hub.toAll('catalog');
    return res.json({ ok: true });
  });

  // --- Comptes ---
  router.get('/users', async (_req, res) => {
    const users = await store.listUsers();
    const online = hub.onlineIds();
    res.json({
      users: users.map((u) => ({
        id: u.id, username: u.username, email: u.email, role: u.role, disabled: !!u.disabled,
        createdAt: u.createdAt, lastLoginAt: u.lastLoginAt, online: online.has(u.id)
      }))
    });
  });
  router.patch('/users/:id', async (req, res) => {
    const target = await store.getUserById(idOf(req));
    if (!target) return fail(res, 404, 'introuvable', 'Ce compte n\'existe plus.');
    const body = req.body || {};
    const role = body.role === undefined ? target.role : String(body.role);
    const disabled = body.disabled === undefined ? !!target.disabled : body.disabled === true;
    if (!(await store.listRoles()).some((r) => r.slug === role)) return fail(res, 400, 'role_inconnu', 'Ce rôle n\'existe pas.');
    // Garde-fous : on ne se retire pas soi-même l'accès, et il reste toujours un développeur actif.
    const losesAccess = target.role === SUPER && !target.disabled && (role !== SUPER || disabled);
    if (losesAccess && target.id === req.user.id) {
      return fail(res, 400, 'soi_meme', 'Vous ne pouvez pas retirer votre propre accès développeur.');
    }
    if (losesAccess && (await store.countUsersWithRole(SUPER)) <= 1) {
      return fail(res, 400, 'dernier_developpeur', 'Il doit rester au moins un développeur actif.');
    }
    await store.setUserAccess(target.id, { role, disabled });
    // En direct : un compte verrouillé est bloqué tout de suite ; un changement de rôle recharge ses menus.
    if (disabled) hub.lockUser(target.id);
    else hub.toUser(target.id, 'catalog');
    return res.json({ ok: true });
  });

  // --- Menus ---
  async function readMenu(body) {
    const name = text(body.name, 64);
    if (!name) return { error: 'Donnez un nom au menu.' };
    return {
      name,
      icon: ICONS.includes(body.icon) ? body.icon : 'link',
      showAll: body.all === true,
      roles: await cleanRoles(body.roles)
    };
  }
  router.get('/menus', async (_req, res) => {
    const menus = await store.getCatalog();
    res.json({
      icons: ICONS,
      menus: menus.map((m) => ({
        id: m.id, name: m.name, icon: m.icon, all: !!m.showAll, roles: rolesOut(m.roles),
        cards: m.cards.map((c) => ({
          id: c.id, menuId: m.id, title: c.title, description: c.description || '', tag: c.tag || '',
          url: c.url, image: c.image || '', icon: c.icon || '', roles: rolesOut(c.roles)
        }))
      }))
    });
  });
  router.post('/menus', async (req, res) => {
    const m = await readMenu(req.body || {});
    if (m.error) return fail(res, 400, 'menu_invalide', m.error);
    const id = await store.createMenu(m);
    hub.toAll('catalog');
    return res.status(201).json({ ok: true, id });
  });
  router.post('/menus/order', async (req, res) => {
    const ids = (Array.isArray(req.body && req.body.ids) ? req.body.ids : []).map(Number).filter(Number.isInteger).slice(0, 500);
    await store.orderMenus(ids);
    hub.toAll('catalog');
    return res.json({ ok: true });
  });
  router.patch('/menus/:id', async (req, res) => {
    const m = await readMenu(req.body || {});
    if (m.error) return fail(res, 400, 'menu_invalide', m.error);
    if (!(await store.updateMenu(idOf(req), m))) return fail(res, 404, 'introuvable', 'Ce menu n\'existe plus.');
    hub.toAll('catalog');
    return res.json({ ok: true });
  });
  router.delete('/menus/:id', async (req, res) => {
    if (!(await store.deleteMenu(idOf(req)))) return fail(res, 404, 'introuvable', 'Ce menu n\'existe plus.');
    hub.toAll('catalog');
    return res.json({ ok: true });
  });
  router.post('/menus/:id/order', async (req, res) => {
    const ids = (Array.isArray(req.body && req.body.ids) ? req.body.ids : []).map(Number).filter(Number.isInteger).slice(0, 1000);
    await store.orderCards(idOf(req), ids);
    hub.toAll('catalog');
    return res.json({ ok: true });
  });

  // --- Cartes ---
  async function readCard(body) {
    const title = text(body.title, 120);
    const url = webUrl(text(body.url, 2048));
    const menuId = Number(body.menuId);
    const image = text(body.image, 512);
    const icon = text(body.icon, 512);
    if (!title) return { error: 'Donnez un titre à la carte.' };
    if (!url) return { error: "L'adresse du lien doit commencer par https:// ou http://." };
    if (!Number.isInteger(menuId) || !(await store.menuExists(menuId))) return { error: 'Choisissez un menu existant.' };
    if (image && !MEDIA.test(image)) return { error: "L'image doit être une adresse https:// ou un fichier du dossier images/." };
    if (icon && !MEDIA.test(icon)) return { error: 'Le logo doit être une adresse https:// ou un fichier du dossier icons/.' };
    return {
      menuId, title, url,
      description: text(body.description, 255),
      tag: text(body.tag, 48),
      image: image || null,
      icon: icon || null,
      roles: await cleanRoles(body.roles)
    };
  }
  router.post('/cards', async (req, res) => {
    const c = await readCard(req.body || {});
    if (c.error) return fail(res, 400, 'carte_invalide', c.error);
    const id = await store.createCard(c);
    hub.toAll('catalog');
    return res.status(201).json({ ok: true, id });
  });
  router.patch('/cards/:id', async (req, res) => {
    const c = await readCard(req.body || {});
    if (c.error) return fail(res, 400, 'carte_invalide', c.error);
    if (!(await store.updateCard(idOf(req), c))) return fail(res, 404, 'introuvable', 'Cette carte n\'existe plus.');
    hub.toAll('catalog');
    return res.json({ ok: true });
  });
  router.delete('/cards/:id', async (req, res) => {
    if (!(await store.deleteCard(idOf(req)))) return fail(res, 404, 'introuvable', 'Cette carte n\'existe plus.');
    hub.toAll('catalog');
    return res.json({ ok: true });
  });

  return router;
}

module.exports = { createAdminRouter, SUPER };
