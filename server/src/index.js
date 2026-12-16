const fs = require('fs');
const path = require('path');

// Charge le fichier .env placé à côté de package.json, quel que soit le dossier de lancement
// (utile sur un panel comme Pterodactyl, qui lance directement « node src/index.js »).
const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const { createStore } = require('./store');
const { createApp } = require('./app');
const { menusFromLinks, findLinksFile } = require('./catalog');

async function main() {
  const env = process.env;
  const store = createStore(env);
  await store.init();

  if (env.DB_DRIVER === 'memory') {
    console.warn('DB_DRIVER=memory : données en mémoire, perdues à l\'arrêt. Ne pas utiliser en production.');
  }

  // links.json est la source des menus et cartes : à chaque démarrage, la base est alignée dessus.
  const links = env.IMPORT_LINKS === '0' ? null : findLinksFile(env);
  if (links) {
    const menus = menusFromLinks(JSON.parse(fs.readFileSync(links, 'utf8')));
    await store.replaceCatalog(menus);
    console.log(menus.length + ' menus importés depuis ' + links);
  } else {
    console.log('Aucun links.json importé : les menus et cartes de la base sont conservés.');
  }

  // ADMIN_USERS=pseudo1,pseudo2 : ces comptes, s'ils existent déjà, reçoivent le rôle admin au démarrage.
  for (const name of String(env.ADMIN_USERS || '').split(',').map((v) => v.trim()).filter(Boolean)) {
    const ok = await store.setRole(name, 'admin');
    console.log(ok ? 'Rôle admin appliqué à ' + name : 'ADMIN_USERS : aucun compte « ' + name + ' » pour l\'instant');
  }

  await store.purgeSessions();
  setInterval(() => store.purgeSessions().catch((e) => console.error(e)), 6 * 60 * 60 * 1000).unref();

  // Sur Pterodactyl, le port attribué au serveur arrive dans SERVER_PORT.
  const port = Number(env.PORT || env.SERVER_PORT || 3000);
  createApp(store, env).listen(port, () => console.log('API Iris Launcher en écoute sur le port ' + port));
}

main().catch((e) => {
  console.error('Démarrage impossible :', e.message || e);
  process.exit(1);
});
