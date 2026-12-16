// Stockage en mémoire, pour essayer l'API en local sans MariaDB (DB_DRIVER=memory).
// Tout est perdu à l'arrêt : ne jamais l'utiliser en production.
function createStore() {
  const users = [];
  const sessions = new Map();
  let catalog = [];
  let nextId = 1;

  return {
    async init() {},
    async createUser({ username, email, passwordHash }) {
      const u = username.toLowerCase();
      const m = email.toLowerCase();
      if (users.some((x) => x.username.toLowerCase() === u || x.email.toLowerCase() === m)) {
        const dup = new Error('duplicate');
        dup.code = 'DUPLICATE';
        throw dup;
      }
      const user = { id: nextId, username, email, passwordHash, role: 'membre', disabled: 0 };
      nextId += 1;
      users.push(user);
      return user.id;
    },
    async findUserByIdentifier(identifier) {
      const v = identifier.toLowerCase();
      return users.find((x) => x.username.toLowerCase() === v || x.email.toLowerCase() === v) || null;
    },
    async touchLogin() {},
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
    async getCatalog() { return catalog; },
    async replaceCatalog(menus) { catalog = menus.map((m, i) => ({ ...m, id: i + 1 })); },
    async setRole(username, role) {
      const user = users.find((x) => x.username.toLowerCase() === username.toLowerCase());
      if (user) user.role = role;
      return !!user;
    },
    async close() {}
  };
}

module.exports = { createStore };
