const fs = require('fs');
const path = require('path');
const { createStore } = require('./store');
const { createApp } = require('./app');
const { menusFromLinks } = require('./catalog');

async function main() {
  const env = process.env;
  const store = createStore(env);
  await store.init();

  if (env.DB_DRIVER === 'memory') {
    console.warn('DB_DRIVER=memory : données en mémoire, perdues à l\'arrêt. Ne pas utiliser en production.');
    // En mode essai, les cartes viennent directement du links.json du dépôt.
    const file = path.join(__dirname, '..', '..', 'links.json');
    if (fs.existsSync(file)) await store.replaceCatalog(menusFromLinks(JSON.parse(fs.readFileSync(file, 'utf8'))));
  }

  await store.purgeSessions();
  setInterval(() => store.purgeSessions().catch((e) => console.error(e)), 6 * 60 * 60 * 1000).unref();

  const port = Number(env.PORT || 3000);
  createApp(store, env).listen(port, () => console.log('API Iris Launcher en écoute sur le port ' + port));
}

main().catch((e) => {
  console.error('Démarrage impossible :', e.message || e);
  process.exit(1);
});
