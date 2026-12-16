// Stockage en mémoire, pour essayer l'API en local sans MariaDB (DB_DRIVER=memory).
// Tout est perdu à l'arrêt : ne jamais l'utiliser en production.
function createStore() {
  const users = [];
  const sessions = new Map();
  const avatars = new Map();
  const roles = [{ slug: 'developpeur', name: 'Développeur' }, { slug: 'membre', name: 'Membre' }];
  let menus = [];
  let nextId = 1;
  const id = () => { const v = nextId; nextId += 1; return v; };
  const dup = () => { const e = new Error('duplicate'); e.code = 'DUPLICATE'; return e; };
  const strip = (roleList, slug) => {
    const list = String(roleList || '').split(',').filter(Boolean);
    if (!list.includes(slug)) return roleList || null;
    return list.filter((r) => r !== slug).join(',') || 'developpeur';
  };

  return {
    async init() {},
    async createUser({ username, email, passwordHash }) {
      const u = username.toLowerCase();
      const m = email.toLowerCase();
      if (users.some((x) => x.username.toLowerCase() === u || x.email.toLowerCase() === m)) throw dup();
      const user = { id: id(), username, email, passwordHash, role: 'membre', disabled: 0, createdAt: new Date(), lastLoginAt: null };
      users.push(user);
      return user.id;
    },
    async findUserByIdentifier(identifier) {
      const v = identifier.toLowerCase();
      return users.find((x) => x.username.toLowerCase() === v || x.email.toLowerCase() === v) || null;
    },
    async getUserById(userId) { return users.find((x) => x.id === userId) || null; },
    async updateUser(userId, { username, email }) {
      const u = username.toLowerCase();
      const m = email.toLowerCase();
      if (users.some((x) => x.id !== userId && (x.username.toLowerCase() === u || x.email.toLowerCase() === m))) throw dup();
      const user = users.find((x) => x.id === userId);
      user.username = username;
      user.email = email;
    },
    async setPassword(userId, passwordHash) { users.find((x) => x.id === userId).passwordHash = passwordHash; },
    async deleteOtherSessions(userId, keepHash) {
      for (const [hash, s] of sessions) if (s.userId === userId && hash !== keepHash) sessions.delete(hash);
    },
    async getAvatar(userId) { return avatars.get(userId) || null; },
    async setAvatar(userId, mime, data) { avatars.set(userId, { mime, data }); },
    async deleteAvatar(userId) { avatars.delete(userId); },
    async touchLogin(userId) { users.find((x) => x.id === userId).lastLoginAt = new Date(); },
    async createSession(userId, hash, days) {
      sessions.set(hash, { userId, expires: Date.now() + days * 86400000 });
    },
    async findUserBySession(hash) {
      const s = sessions.get(hash);
      if (!s || s.expires <= Date.now()) return null;
      return users.find((x) => x.id === s.userId) || null;
    },
    async deleteSession(hash) { sessions.delete(hash); },
    async purgeSessions() {},

    async listRoles() {
      return roles.map((r) => ({ ...r, users: users.filter((u) => u.role === r.slug).length }));
    },
    async createRole(slug, name) {
      if (roles.some((r) => r.slug === slug)) throw dup();
      roles.push({ slug, name });
    },
    async renameRole(slug, name) {
      const r = roles.find((x) => x.slug === slug);
      if (r) r.name = name;
      return !!r;
    },
    async deleteRole(slug) {
      const i = roles.findIndex((r) => r.slug === slug);
      if (i < 0) return false;
      roles.splice(i, 1);
      users.forEach((u) => { if (u.role === slug) u.role = 'membre'; });
      menus.forEach((m) => { m.roles = strip(m.roles, slug); m.cards.forEach((c) => { c.roles = strip(c.roles, slug); }); });
      return true;
    },
    async listUsers() {
      return users.map(({ passwordHash, ...rest }) => rest).sort((a, b) => a.username.localeCompare(b.username));
    },
    async countUsersWithRole(role) { return users.filter((u) => u.role === role && !u.disabled).length; },
    async setUserAccess(userId, { role, disabled }) {
      const user = users.find((x) => x.id === userId);
      user.role = role;
      user.disabled = disabled ? 1 : 0;
      if (disabled) for (const [hash, s] of sessions) if (s.userId === userId) sessions.delete(hash);
    },

    async getCatalog() { return menus; },
    async replaceCatalog(list) {
      menus = list.map((m) => ({ ...m, id: id(), cards: m.cards.map((c) => ({ ...c, id: id() })) }));
      menus.forEach((m) => m.cards.forEach((c) => { c.menuId = m.id; }));
    },
    async countMenus() { return menus.length; },
    async createMenu(m) { const menu = { ...m, id: id(), cards: [] }; menus.push(menu); return menu.id; },
    async updateMenu(menuId, m) {
      const menu = menus.find((x) => x.id === menuId);
      if (menu) Object.assign(menu, m);
      return !!menu;
    },
    async deleteMenu(menuId) {
      const before = menus.length;
      menus = menus.filter((x) => x.id !== menuId);
      return menus.length < before;
    },
    async orderMenus(ids) { menus.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)); },
    async menuExists(menuId) { return menus.some((x) => x.id === menuId); },
    async createCard(c) {
      const card = { ...c, id: id() };
      menus.find((x) => x.id === c.menuId).cards.push(card);
      return card.id;
    },
    async updateCard(cardId, c) {
      for (const m of menus) {
        const i = m.cards.findIndex((x) => x.id === cardId);
        if (i < 0) continue;
        const card = Object.assign(m.cards[i], c);
        if (m.id !== c.menuId) { m.cards.splice(i, 1); menus.find((x) => x.id === c.menuId).cards.push(card); }
        return true;
      }
      return false;
    },
    async deleteCard(cardId) {
      for (const m of menus) {
        const i = m.cards.findIndex((x) => x.id === cardId);
        if (i >= 0) { m.cards.splice(i, 1); return true; }
      }
      return false;
    },
    async orderCards(menuId, ids) {
      const menu = menus.find((x) => x.id === menuId);
      if (menu) menu.cards.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
    },
    async setRole(username, role) {
      const user = users.find((x) => x.username.toLowerCase() === username.toLowerCase());
      if (user) user.role = role;
      return !!user;
    },
    async close() {}
  };
}

module.exports = { createStore };
