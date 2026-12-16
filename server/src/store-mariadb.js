// Accès à la base MariaDB. Toutes les requêtes passent par des paramètres (?), jamais par concaténation.
const fs = require('fs');
const path = require('path');
const mariadb = require('mariadb');

function createStore(env) {
  const pool = mariadb.createPool({
    host: env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    connectionLimit: 5,
    insertIdAsNumber: true,
    bigIntAsNumber: true
  });

  const USER_COLS = 'id, username, email, password_hash AS passwordHash, role, disabled';

  return {
    async init() {
      const sql = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8')
        .split('\n').filter((line) => !line.trim().startsWith('--')).join('\n');
      for (const statement of sql.split(';').map((s) => s.trim()).filter(Boolean)) {
        await pool.query(statement);
      }
    },

    async createUser({ username, email, passwordHash }) {
      try {
        const res = await pool.query(
          'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
          [username, email, passwordHash]
        );
        return res.insertId;
      } catch (e) {
        if (e && (e.errno === 1062 || e.code === 'ER_DUP_ENTRY')) {
          const dup = new Error('duplicate');
          dup.code = 'DUPLICATE';
          throw dup;
        }
        throw e;
      }
    },

    async findUserByIdentifier(identifier) {
      const rows = await pool.query(
        'SELECT ' + USER_COLS + ' FROM users WHERE username = ? OR email = ? LIMIT 1',
        [identifier, identifier]
      );
      return rows[0] || null;
    },

    async getUserById(id) {
      const rows = await pool.query('SELECT ' + USER_COLS + ' FROM users WHERE id = ? LIMIT 1', [id]);
      return rows[0] || null;
    },

    // Modifie le pseudo et/ou l'e-mail ; DUPLICATE si un autre compte les utilise déjà.
    async updateUser(id, { username, email }) {
      try {
        await pool.query('UPDATE users SET username = ?, email = ? WHERE id = ?', [username, email, id]);
      } catch (e) {
        if (e && (e.errno === 1062 || e.code === 'ER_DUP_ENTRY')) {
          const dup = new Error('duplicate');
          dup.code = 'DUPLICATE';
          throw dup;
        }
        throw e;
      }
    },

    async setPassword(id, passwordHash) {
      await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, id]);
    },

    // Après un changement de mot de passe : ferme toutes les autres sessions du compte.
    async deleteOtherSessions(userId, keepHash) {
      await pool.query('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', [userId, keepHash]);
    },

    async getAvatar(userId) {
      const rows = await pool.query('SELECT mime, data FROM avatars WHERE user_id = ? LIMIT 1', [userId]);
      return rows[0] ? { mime: rows[0].mime, data: rows[0].data } : null;
    },

    async setAvatar(userId, mime, data) {
      await pool.query(
        'INSERT INTO avatars (user_id, mime, data) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE mime = VALUES(mime), data = VALUES(data)',
        [userId, mime, data]
      );
    },

    async deleteAvatar(userId) {
      await pool.query('DELETE FROM avatars WHERE user_id = ?', [userId]);
    },

    async touchLogin(userId) {
      await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [userId]);
    },

    async createSession(userId, hash, days) {
      await pool.query(
        'INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))',
        [userId, hash, days]
      );
    },

    async findUserBySession(hash) {
      const rows = await pool.query(
        'SELECT u.id, u.username, u.email, u.role, u.disabled FROM sessions s ' +
        'JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > NOW() LIMIT 1',
        [hash]
      );
      return rows[0] || null;
    },

    async deleteSession(hash) {
      await pool.query('DELETE FROM sessions WHERE token_hash = ?', [hash]);
    },

    async purgeSessions() {
      await pool.query('DELETE FROM sessions WHERE expires_at <= NOW()');
    },

    async getCatalog() {
      const menus = await pool.query(
        'SELECT id, name, icon, show_all AS showAll, roles FROM menus ORDER BY position, id'
      );
      const cards = await pool.query(
        'SELECT menu_id AS menuId, title, description, tag, url, image, icon, roles FROM cards ORDER BY position, id'
      );
      return menus.map((m) => ({ ...m, cards: cards.filter((c) => c.menuId === m.id) }));
    },

    // Remplace tous les menus et cartes par ceux fournis (import depuis links.json).
    async replaceCatalog(menus) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.query('DELETE FROM cards');
        await conn.query('DELETE FROM menus');
        for (let i = 0; i < menus.length; i += 1) {
          const m = menus[i];
          const res = await conn.query(
            'INSERT INTO menus (name, icon, show_all, roles, position) VALUES (?, ?, ?, ?, ?)',
            [m.name, m.icon, m.showAll ? 1 : 0, m.roles, i]
          );
          for (let j = 0; j < m.cards.length; j += 1) {
            const c = m.cards[j];
            await conn.query(
              'INSERT INTO cards (menu_id, title, description, tag, url, image, icon, roles, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
              [res.insertId, c.title, c.description, c.tag, c.url, c.image, c.icon, c.roles, j]
            );
          }
        }
        await conn.commit();
      } catch (e) {
        await conn.rollback();
        throw e;
      } finally {
        conn.release();
      }
    },

    async setRole(username, role) {
      const res = await pool.query('UPDATE users SET role = ? WHERE username = ?', [role, username]);
      return res.affectedRows > 0;
    },

    async close() {
      await pool.end();
    }
  };
}

module.exports = { createStore };
