// Change le rôle d'un compte. Usage : npm run set-role -- <pseudo> <rôle>
const fs = require('fs');
const path = require('path');
const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
const { createStore } = require('../src/store');

(async () => {
  const [username, role] = process.argv.slice(2);
  if (!username || !/^[a-z0-9_-]{1,32}$/.test(role || '')) {
    console.error('Usage : npm run set-role -- <pseudo> <rôle>   (rôle en minuscules, ex. developpeur, staff, membre)');
    process.exit(1);
  }
  const store = createStore(process.env);
  await store.init();
  const ok = await store.setRole(username, role);
  await store.close();
  console.log(ok ? username + ' a maintenant le rôle « ' + role + ' ».' : 'Aucun compte avec le pseudo « ' + username + ' ».');
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error('Changement impossible :', e.message || e); process.exit(1); });
