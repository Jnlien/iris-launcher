// Remplace les menus et cartes de la base par ceux d'un fichier links.json.
// Usage : npm run import-links            (lit ../links.json)
//         npm run import-links -- chemin/vers/fichier.json
const fs = require('fs');
const path = require('path');
const { createStore } = require('../src/store');
const { menusFromLinks, findLinksFile } = require('../src/catalog');
const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

(async () => {
  const file = path.resolve(process.argv[2] || findLinksFile(process.env) || 'links.json');
  const menus = menusFromLinks(JSON.parse(fs.readFileSync(file, 'utf8')));
  const store = createStore(process.env);
  await store.init();
  await store.replaceCatalog(menus);
  await store.close();
  const cards = menus.reduce((n, m) => n + m.cards.length, 0);
  console.log(menus.length + ' menus et ' + cards + ' cartes importés depuis ' + file);
})().catch((e) => { console.error('Import impossible :', e.message || e); process.exit(1); });
