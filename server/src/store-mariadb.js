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
      await pool.query("INSERT IGNORE INTO roles (slug, name) VALUES ('developpeur', 'Développeur'), ('membre', 'Membre')");
      // L'ancien rôle « admin » devient « developpeur ».
      await pool.query("UPDATE users SET role = 'developpeur' WHERE role = 'admin'");
    },

    // --- Administration : rôles ---
    async listRoles() {
      return pool.query(
        'SELECT r.slug, r.name, COUNT(u.id) AS users FROM roles r LEFT JOIN users u ON u.role = r.slug ' +
        "GROUP BY r.slug, r.name ORDER BY (r.slug = 'developpeur') DESC, (r.slug = 'membre') DESC, r.name"
      );
    },
    async createRole(slug, name) {
      try {
        await pool.query('INSERT INTO roles (slug, name) VALUES (?, ?)', [slug, name]);
      } catch (e) {
        if (e && (e.errno === 1062 || e.code === 'ER_DUP_ENTRY')) { const dup = new Error('duplicate'); dup.code = 'DUPLICATE'; throw dup; }
        throw e;
      }
    },
    async renameRole(slug, name) {
      const res = await pool.query('UPDATE roles SET name = ? WHERE slug = ?', [name, slug]);
      return res.affectedRows > 0;
    },
    // Supprime un rôle : ses comptes redeviennent « membre » et il est retiré des menus et cartes.
    // Un menu ou une carte qui n'avait que ce rôle devient réservé aux développeurs, plutôt que visible par tous.
    async deleteRole(slug) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.query("UPDATE users SET role = 'membre' WHERE role = ?", [slug]);
        for (const table of ['menus', 'cards']) {
          const rows = await conn.query('SELECT id, roles FROM ' + table + ' WHERE FIND_IN_SET(?, roles)', [slug]);
          for (const row of rows) {
            const left = String(row.roles).split(',').filter((r) => r && r !== slug).join(',');
            await conn.query('UPDATE ' + table + ' SET roles = ? WHERE id = ?', [left || 'developpeur', row.id]);
          }
        }
        const res = await conn.query('DELETE FROM roles WHERE slug = ?', [slug]);
        await conn.commit();
        return res.affectedRows > 0;
      } catch (e) {
        await conn.rollback();
        throw e;
      } finally {
        conn.release();
      }
    },

    // --- Administration : comptes ---
    async listUsers() {
      return pool.query(
        'SELECT id, username, email, role, disabled, created_at AS createdAt, last_login_at AS lastLoginAt FROM users ORDER BY username'
      );
    },
    async countUsersWithRole(role) {
      const rows = await pool.query('SELECT COUNT(*) AS n FROM users WHERE role = ? AND disabled = 0', [role]);
      return Number(rows[0].n);
    },
    async setUserAccess(id, { role, disabled }) {
      await pool.query('UPDATE users SET role = ?, disabled = ? WHERE id = ?', [role, disabled ? 1 : 0, id]);
      if (disabled) await pool.query('DELETE FROM sessions WHERE user_id = ?', [id]);
    },

    // --- Administration : menus et cartes ---
    async countMenus() {
      const rows = await pool.query('SELECT COUNT(*) AS n FROM menus');
      return Number(rows[0].n);
    },
    async createMenu(m) {
      const res = await pool.query(
        'INSERT INTO menus (name, icon, show_all, roles, position) SELECT ?, ?, ?, ?, COALESCE(MAX(position), -1) + 1 FROM menus',
        [m.name, m.icon, m.showAll ? 1 : 0, m.roles]
      );
      return res.insertId;
    },
    async updateMenu(id, m) {
      const res = await pool.query('UPDATE menus SET name = ?, icon = ?, show_all = ?, roles = ? WHERE id = ?',
        [m.name, m.icon, m.showAll ? 1 : 0, m.roles, id]);
      return res.affectedRows > 0;
    },
    async deleteMenu(id) {
      const res = await pool.query('DELETE FROM menus WHERE id = ?', [id]);
      return res.affectedRows > 0;
    },
    async orderMenus(ids) {
      for (let i = 0; i < ids.length; i += 1) await pool.query('UPDATE menus SET position = ? WHERE id = ?', [i, ids[i]]);
    },
    async menuExists(id) {
      const rows = await pool.query('SELECT id FROM menus WHERE id = ? LIMIT 1', [id]);
      return rows.length > 0;
    },
    async createCard(c) {
      const res = await pool.query(
        'INSERT INTO cards (menu_id, title, description, tag, url, image, icon, roles, position) ' +
        'SELECT ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(MAX(position), -1) + 1 FROM cards WHERE menu_id = ?',
        [c.menuId, c.title, c.description, c.tag, c.url, c.image, c.icon, c.roles, c.menuId]
      );
      return res.insertId;
    },
    async updateCard(id, c) {
      const res = await pool.query(
        'UPDATE cards SET menu_id = ?, title = ?, description = ?, tag = ?, url = ?, image = ?, icon = ?, roles = ? WHERE id = ?',
        [c.menuId, c.title, c.description, c.tag, c.url, c.image, c.icon, c.roles, id]
      );
      return res.affectedRows > 0;
    },
    async deleteCard(id) {
      const res = await pool.query('DELETE FROM cards WHERE id = ?', [id]);
      return res.affectedRows > 0;
    },
    async orderCards(menuId, ids) {
      for (let i = 0; i < ids.length; i += 1) {
        await pool.query('UPDATE cards SET position = ? WHERE id = ? AND menu_id = ?', [i, ids[i], menuId]);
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
        'SELECT id, menu_id AS menuId, title, description, tag, url, image, icon, roles FROM cards ORDER BY position, id'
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
