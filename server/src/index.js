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

  // links.json ne sert plus qu'au premier remplissage : dès que la base contient des menus,
  // ils se gèrent depuis l'administration de l'application et ne sont plus écrasés.
  const links = findLinksFile(env);
  if (links && env.IMPORT_LINKS !== '0' && (await store.countMenus()) === 0) {
    const menus = menusFromLinks(JSON.parse(fs.readFileSync(links, 'utf8')));
    await store.replaceCatalog(menus);
    console.log(menus.length + ' menus importés depuis ' + links + ' (base vide)');
  }

  // DEV_USERS=pseudo1,pseudo2 (ou l'ancien ADMIN_USERS) : ces comptes, s'ils existent, deviennent développeurs au démarrage.
  for (const name of String(env.DEV_USERS || env.ADMIN_USERS || '').split(',').map((v) => v.trim()).filter(Boolean)) {
    const ok = await store.setRole(name, 'developpeur');
    console.log(ok ? 'Rôle développeur appliqué à ' + name : 'DEV_USERS : aucun compte « ' + name + ' » pour l\'instant');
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
