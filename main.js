const { app, BrowserWindow, WebContentsView, clipboard, ipcMain, net, safeStorage, session, shell } = require('electron');
const fs = require('fs');
const path = require('path');

let win = null;
let splash = null; // petite fenêtre de démarrage avec le logo
let view = null; // site affiché dans l'application

const BG = '#0d0b1a'; // encre : la même couleur que le fond de la page

// Menus et cartes viennent de l'API, selon le rôle du compte connecté : l'application
// ne peut afficher et ouvrir que ce que le serveur lui a envoyé.
function localOrHttps(value, folder, extensions) {
  if (typeof value !== 'string') return null;
  const local = new RegExp('^' + folder + '\\/[\\w.-]+\\.(' + extensions + ')$', 'i');
  if (local.test(value)) return '../' + value;
  if (/^https:\/\//i.test(value)) return value;
  return null;
}

function buildCatalog(rawMenus) {
  const cards = [];
  const menus = (Array.isArray(rawMenus) ? rawMenus : [])
    .filter((m) => m && m.name)
    .map((m) => {
      const ids = [];
      // Niveau du menu (1 = Premium, 2 = Premium+) : pastille de ses cartes quand le serveur n'en précise pas.
      const tier = [1, 2].includes(Number(m.tier)) ? Number(m.tier) : 0;
      (Array.isArray(m.cards) ? m.cards : []).forEach((c) => {
        let url = null;
        try {
          const u = new URL(String(c.url));
          if (u.protocol === 'https:' || u.protocol === 'http:') url = u.href;
        } catch (e) { /* carte ignorée */ }
        // Carte réservée que ce compte voit sans pouvoir l'ouvrir : le serveur n'a pas envoyé son adresse.
        const locked = c.locked === true;
        if (locked) url = null;
        if (!locked && (!url || !c.title)) return;
        const hostname = url ? new URL(url).hostname : '';
        // Logo : fichier du dossier icons/ ou adresse https ; sinon logo du site récupéré automatiquement.
        // Une carte verrouillée est affichée floutée : ni son nom, ni son image, ni son logo ne vont jusqu'à la page.
        const logos = locked ? [] : [
          localOrHttps(c.icon, 'icons', 'png|svg|ico|jpg|jpeg|webp'),
          'https://www.google.com/s2/favicons?sz=128&domain=' + encodeURIComponent(hostname),
          new URL('/favicon.ico', url).href
        ].filter(Boolean);
        ids.push(cards.length);
        cards.push({
          id: cards.length,
          title: locked ? '' : String(c.title),
          description: !locked && c.description ? String(c.description) : '',
          tag: !locked && c.tag ? String(c.tag) : '',
          // Pastilles : le serveur les calcule (rôles Premium cochés sur la carte ou sur son menu, sinon niveau du menu).
          // Une API plus ancienne n'envoie rien : on retombe sur le niveau du menu.
          tiers: Array.isArray(c.tiers)
            ? [1, 2].filter((t) => c.tiers.map(Number).includes(t))
            : (tier ? [tier] : []),
          url,
          locked,
          host: hostname.replace(/^www\./, ''),
          image: locked ? null : localOrHttps(c.image, 'images', 'png|jpg|jpeg|webp|svg|gif'),
          logos
        });
      });
      // tier : 1 = menu Premium, 2 = Premium+ ; locked : ce compte le voit mais ne peut pas l'ouvrir (le serveur n'a pas envoyé ses cartes).
      return { name: String(m.name), icon: String(m.icon || 'link'), all: m.all === true, tier, locked: m.locked === true, cardIds: ids };
    });
  menus.forEach((m) => { if (m.all) m.cardIds = cards.map((c) => c.id); });
  return { menus, cards };
}

// --- Réglages de l'application et compte connecté -----------------------------------
function readAppConfig() {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'app.config.json'), 'utf8')); } catch (e) { return {}; }
}
const appConfig = readAppConfig();
const TITLE = String(appConfig.title || 'Iris Launcher');

let catalog = { menus: [], cards: [] };
let user = null;
// Aperçu d'un rôle (administration) : { slug, name } tant que l'application est affichée comme ce rôle la voit.
let previewRole = null;
let token = null;

// Adresse de l'API : toujours en HTTPS. En développement, IRIS_API peut pointer vers une API locale en http.
function apiBase() {
  const raw = String((!app.isPackaged && process.env.IRIS_API) || appConfig.api || '').trim().replace(/\/+$/, '');
  try {
    const u = new URL(raw);
    const local = !app.isPackaged && u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1');
    return u.protocol === 'https:' || local ? raw : null;
  } catch (e) {
    return null;
  }
}

async function api(method, pathname, body) {
  const base = apiBase();
  if (!base) return { status: 0, data: { message: "L'adresse de l'API n'est pas configurée dans app.config.json." } };
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  try {
    const res = await net.fetch(base + pathname, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10000)
    });
    let data = {};
    try { data = await res.json(); } catch (e) { data = {}; }
    return { status: res.status, data };
  } catch (e) {
    return { status: 0, data: { message: 'Serveur injoignable. Vérifiez votre connexion, puis réessayez.' } };
  }
}

// Le jeton de connexion est chiffré par Windows avant d'être écrit sur le disque.
// Si le chiffrement n'est pas disponible, il n'est pas enregistré : il faudra se reconnecter au prochain lancement.
const tokenFile = () => path.join(app.getPath('userData'), 'session.bin');
function loadToken() {
  try {
    if (!safeStorage.isEncryptionAvailable()) return null;
    return safeStorage.decryptString(fs.readFileSync(tokenFile())) || null;
  } catch (e) {
    return null;
  }
}
function saveToken(value) {
  token = value;
  try {
    if (value && safeStorage.isEncryptionAvailable()) fs.writeFileSync(tokenFile(), safeStorage.encryptString(value), { mode: 0o600 });
    else fs.rmSync(tokenFile(), { force: true });
  } catch (e) { /* la session reste valable pour ce lancement */ }
}

function signedOut(message) {
  stopEvents();
  user = null;
  previewRole = null;
  catalog = { menus: [], cards: [] };
  closeView();
  return { state: 'out', message: message || '' };
}
function publicState(state) {
  return {
    state,
    user,
    preview: previewRole,
    menus: catalog.menus,
    cards: catalog.cards.map(({ url, ...rest }) => rest)
  };
}
const AVATAR = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
// Ne garde du compte reçu que ce que la page affiche ; la photo doit être une image encodée, rien d'autre.
function cleanUser(u) {
  const avatar = typeof u.avatar === 'string' && u.avatar.length < 400000 && AVATAR.test(u.avatar) ? u.avatar : null;
  const role = String(u.role || '');
  return {
    username: String(u.username || ''),
    email: String(u.email || ''),
    role,
    roleName: String(u.roleName || role),
    roleColor: /^#[0-9a-f]{6}$/i.test(String(u.roleColor || '')) ? String(u.roleColor) : null,
    developer: role === 'developpeur',
    roleExpiresAt: u.roleExpiresAt ? String(u.roleExpiresAt) : null,
    avatar
  };
}
// Modification du profil : renvoie le compte à jour, ou le message d'erreur du serveur.
async function updateAccount(method, pathname, body) {
  const r = await api(method, pathname, body);
  if (r.status === 200 && r.data && r.data.user) {
    user = cleanUser(r.data.user);
    return { ok: true, user };
  }
  if (r.status === 401) {
    saveToken(null);
    return { ok: false, expired: true, ...signedOut('Votre session a expiré. Reconnectez-vous.') };
  }
  if (r.status === 403 && r.data && r.data.error === 'compte_verrouille') return { ok: false, expired: true, ...lockedOut() };
  const message = r.status === 413
    ? 'Image refusée : elle est trop volumineuse pour le serveur.'
    : (r.data && r.data.message) || 'Modification impossible. Réessayez.';
  return { ok: false, message };
}
// --- Mises à jour en direct ----------------------------------------------------------
// L'application garde une connexion ouverte sur /events. Le serveur y signale tout changement
// de menus, de cartes ou de rôle, et le verrouillage du compte.
let eventsAbort = null;
let eventsConnected = false; // le flux en direct est-il ouvert en ce moment ?
function stopEvents() {
  if (eventsAbort) { eventsAbort.abort(); eventsAbort = null; }
  eventsConnected = false;
}
function lockedOut() {
  saveToken(null);
  signedOut();
  return { state: 'locked', message: 'Ce compte est verrouillé par un administrateur.' };
}
async function onLiveEvent(event) {
  if (event === 'locked') { send('live', lockedOut()); return; }
  if (event !== 'catalog') return;
  const state = await loadAccount();
  // Serveur momentanément injoignable : on garde l'affichage actuel, le flux se reconnectera.
  if (state.state !== 'offline') send('live', state);
}
function startEvents() {
  if (eventsAbort) return; // déjà à l'écoute
  const ctrl = new AbortController();
  eventsAbort = ctrl;
  const base = apiBase();
  const mine = token;
  (async () => {
    let first = true;
    while (!ctrl.signal.aborted && token === mine) {
      try {
        const res = await net.fetch(base + '/events', {
          headers: { Authorization: 'Bearer ' + mine, Accept: 'text/event-stream' },
          signal: ctrl.signal
        });
        if (res.status === 401 || res.status === 403) {
          // Session fermée ou compte verrouillé pendant une coupure : l'état réel est relu.
          eventsAbort = null;
          send('live', await loadAccount());
          return;
        }
        if (!res.ok || !res.body) throw new Error('flux indisponible');
        eventsConnected = true;
        // Après une reconnexion, un changement a pu être manqué : on resynchronise.
        if (!first) await onLiveEvent('catalog');
        first = false;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let cut = buffer.indexOf('\n\n');
          while (cut >= 0) {
            const block = buffer.slice(0, cut);
            buffer = buffer.slice(cut + 2);
            const line = block.split('\n').find((l) => l.startsWith('event:'));
            if (line && !ctrl.signal.aborted) await onLiveEvent(line.slice(6).trim());
            cut = buffer.indexOf('\n\n');
          }
        }
      } catch (e) { /* coupure réseau : nouvelle tentative ci-dessous */ }
      eventsConnected = false;
      if (ctrl.signal.aborted) return;
      first = false;
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  })();
}

// Charge le compte et ses cartes avec le jeton courant.
// Remplace le catalogue par celui que reçoit un compte du rôle demandé. Réservé aux développeurs par le serveur.
async function loadPreview(slug) {
  const r = await api('GET', '/admin/preview/' + encodeURIComponent(slug), null);
  if (r.status !== 200 || !r.data || !Array.isArray(r.data.menus) || !r.data.role) return false;
  catalog = buildCatalog(r.data.menus);
  previewRole = { slug: String(r.data.role.slug), name: String(r.data.role.name) };
  return true;
}

let openLogged = false;
async function loadAccount() {
  if (!token) return signedOut();
  const r = await api('GET', '/catalog');
  if (r.status === 200 && r.data && r.data.user) {
    user = cleanUser(r.data.user);
    catalog = buildCatalog(r.data.menus);
    // Pendant un aperçu, ce sont les menus du rôle regardé qui restent affichés, relus eux aussi.
    if (previewRole && !(await loadPreview(previewRole.slug))) previewRole = null;
    startEvents();
    // Une ligne « Application ouverte » par lancement, une fois le compte reconnu.
    if (!openLogged) { openLogged = true; track('app.ouverte', 'version ' + app.getVersion()); }
    return publicState('in');
  }
  if (r.status === 401) {
    saveToken(null);
    return signedOut('Votre session a expiré. Reconnectez-vous.');
  }
  if (r.status === 403 && r.data && r.data.error === 'compte_verrouille') return lockedOut();
  return { state: 'offline', message: (r.data && r.data.message) || 'Serveur injoignable. Réessayez.' };
}
async function authenticate(pathname, body) {
  const r = await api('POST', pathname, body);
  if ((r.status === 200 || r.status === 201) && r.data && r.data.token) {
    saveToken(String(r.data.token));
    return loadAccount();
  }
  return { state: 'out', message: (r.data && r.data.message) || 'Connexion impossible. Réessayez.' };
}

// Journal d'activité : l'application signale ce que le serveur ne peut pas voir (carte ouverte, lien copié…).
// Envoi sans attendre la réponse : un échec ne gêne jamais l'action elle-même.
function track(action, detail) {
  if (!token) return;
  api('POST', '/log', { action, detail: String(detail || '').slice(0, 200) }).catch(() => {});
}
const cardLabel = (card) => card.title + (card.host ? ' (' + card.host + ')' : '');

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

// --- Écran de démarrage --------------------------------------------------------------
// Une petite fenêtre avec le logo s'affiche tout de suite. La fenêtre principale se prépare
// derrière et ne la remplace qu'une fois la connexion au serveur terminée.
const SPLASH_MIN_MS = 1800;   // le temps de voir l'animation du logo
const SPLASH_MAX_MS = 15000;  // au-delà, l'application s'affiche quoi qu'il arrive
let splashShownAt = 0;
let mainRevealed = false;

function createSplash() {
  splash = new BrowserWindow({
    width: 340,
    height: 380,
    frame: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: false,
    center: true,
    show: false,
    transparent: true,
    backgroundColor: '#00000000',
    title: TITLE,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  splash.loadFile(path.join(__dirname, 'renderer', 'splash.html'));
  splash.once('ready-to-show', () => { splashShownAt = Date.now(); splash.show(); });
  splash.on('closed', () => { splash = null; });
  setTimeout(revealMain, SPLASH_MAX_MS);
}
// Affiche la fenêtre principale à la place de l'écran de démarrage.
function revealMain() {
  if (mainRevealed) return;
  const elapsed = splashShownAt ? Date.now() - splashShownAt : SPLASH_MIN_MS;
  if (elapsed < SPLASH_MIN_MS) { setTimeout(revealMain, SPLASH_MIN_MS - elapsed); return; }
  mainRevealed = true;
  if (win && !win.isDestroyed()) { win.show(); win.focus(); }
  if (splash && !splash.isDestroyed()) splash.close();
}

function createWindow() {
  win = new BrowserWindow({
    show: false,
    width: 1120,
    height: 700,
    minWidth: 620,
    minHeight: 400,
    autoHideMenuBar: true,
    backgroundColor: BG,
    title: TITLE,
    icon: path.join(__dirname, 'build', 'icon.png'),
    // Barre de titre intégrée : Windows ne dessine rien, les boutons réduire / agrandir / fermer sont ceux de la page.
    titleBarStyle: 'hidden',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  // La page dessine le bouton agrandir ou restaurer selon l'état de la fenêtre.
  const sendWinState = () => send('win-state', { maximized: win.isMaximized() });
  win.on('maximize', sendWinState);
  win.on('unmaximize', sendWinState);
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  // La fenêtre ne navigue jamais ailleurs que sur sa propre page.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('closed', () => { win = null; view = null; });
}

// --- Site affiché dans l'application -------------------------------------------------
// Le site s'ouvre dans une vue isolée, posée sur la zone que la page lui réserve.
// Elle n'a accès ni à l'application ni au PC, et garde ses connexions d'une fois sur l'autre.
const SITE_PARTITION = 'persist:sites';

function isWeb(url) {
  try { const u = new URL(url); return u.protocol === 'https:' || u.protocol === 'http:'; } catch (e) { return false; }
}
function cleanBounds(b) {
  const n = (v) => Math.max(0, Math.round(Number(v) || 0));
  return { x: n(b && b.x), y: n(b && b.y), width: n(b && b.width), height: n(b && b.height) };
}
function viewState(extra) {
  if (!view) return;
  const wc = view.webContents;
  const nav = wc.navigationHistory;
  send('view-state', {
    url: wc.getURL(),
    title: wc.getTitle(),
    loading: wc.isLoading(),
    canGoBack: nav ? nav.canGoBack() : false,
    canGoForward: nav ? nav.canGoForward() : false,
    ...extra
  });
}
function closeView() {
  if (!view) return;
  const old = view;
  view = null;
  if (win && !win.isDestroyed()) win.contentView.removeChildView(old);
  old.webContents.close();
}
function openView(url, bounds) {
  closeView();
  view = new WebContentsView({
    webPreferences: { partition: SITE_PARTITION, sandbox: true, contextIsolation: true, nodeIntegration: false }
  });
  const wc = view.webContents;
  view.setBackgroundColor('#ffffff');
  view.setBounds(cleanBounds(bounds));
  win.contentView.addChildView(view);
  // Un lien qui voudrait ouvrir une nouvelle fenêtre s'ouvre dans la même vue.
  wc.setWindowOpenHandler(({ url: target }) => {
    if (isWeb(target)) wc.loadURL(target);
    return { action: 'deny' };
  });
  // Seules les pages web sont permises (pas de file://, etc.).
  wc.on('will-navigate', (e, target) => { if (!isWeb(target)) e.preventDefault(); });
  ['did-start-loading', 'did-stop-loading', 'did-navigate', 'did-navigate-in-page', 'page-title-updated']
    .forEach((evt) => wc.on(evt, () => viewState()));
  wc.on('did-fail-load', (_e, code, _desc, _url, isMainFrame) => {
    if (isMainFrame && code !== -3) viewState({ error: true });
  });
  wc.loadURL(url).catch(() => {});
}
function setupSiteSession() {
  // Les sites affichés n'obtiennent ni caméra, ni micro, ni position, ni notifications.
  const allowed = new Set(['fullscreen', 'clipboard-sanitized-write']);
  session.fromPartition(SITE_PARTITION).setPermissionRequestHandler((_wc, permission, cb) => cb(allowed.has(permission)));
}

// --- Mises à jour de l'application ---------------------------------------------------
// L'application vérifie au lancement, puis toutes les 5 minutes, et sur demande.
// Réglages de l'application sur ce poste (fichier settings.json du dossier de données).
// autoUpdate : mises à jour automatiques, désactivées par défaut.
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
function readSettings() {
  let saved = {};
  try { saved = JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) || {}; } catch (e) { /* pas encore de réglages */ }
  return { autoUpdate: saved.autoUpdate === true };
}
function saveSettings(next) {
  const settings = { autoUpdate: next && next.autoUpdate === true };
  try { fs.writeFileSync(settingsFile(), JSON.stringify(settings)); } catch (e) { /* le réglage vaudra pour cette session */ }
  return settings;
}

// Par défaut rien n'est téléchargé sans accord : l'utilisateur valide, puis l'installation redémarre l'application.
// Avec les mises à jour automatiques, la page prévient 30 secondes avant et lance elle-même l'installation.
const UPDATE_EVERY_MS = 5 * 60 * 1000;
let updater = null;
let updateState = { state: 'idle' };
function setUpdate(next) {
  updateState = next;
  send('update', updateState);
}
function checkForUpdate(manual) {
  if (!updater) { setUpdate({ state: 'dev' }); return; }
  // Une mise à jour déjà trouvée ou en cours de téléchargement n'est pas relancée.
  if (['available', 'downloading', 'installing'].includes(updateState.state)) return;
  if (manual) setUpdate({ state: 'checking' });
  updater.checkForUpdates().catch(() => { if (manual) setUpdate({ state: 'error' }); });
}
function setupUpdates() {
  ipcMain.handle('update-state', () => updateState);
  ipcMain.handle('settings-get', () => readSettings());
  ipcMain.handle('settings-set', (_e, next) => saveSettings(next));
  ipcMain.handle('update-check', () => checkForUpdate(true));
  ipcMain.handle('update-install', () => {
    if (!updater || updateState.state !== 'available') return;
    track('maj.installation', app.getVersion() + ' → ' + updateState.version);
    setUpdate({ state: 'downloading', version: updateState.version, percent: 0 });
    updater.downloadUpdate().catch(() => setUpdate({ state: 'error' }));
  });
  if (!app.isPackaged) { setUpdate({ state: 'dev' }); return; }
  updater = require('electron-updater').autoUpdater;
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = false;
  updater.on('update-available', (i) => setUpdate({ state: 'available', version: i.version }));
  updater.on('update-not-available', () => setUpdate({ state: 'latest', checkedAt: Date.now() }));
  updater.on('download-progress', (p) => setUpdate({ state: 'downloading', version: updateState.version, percent: Math.round(p.percent) }));
  updater.on('update-downloaded', (i) => {
    // L'utilisateur a déjà validé : l'installation démarre et l'application se relance.
    setUpdate({ state: 'installing', version: i.version });
    setTimeout(() => updater.quitAndInstall(true, true), 1200);
  });
  updater.on('error', () => { if (updateState.state !== 'latest') setUpdate({ state: 'error' }); });
  checkForUpdate(false);
  setInterval(() => checkForUpdate(false), UPDATE_EVERY_MS);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win && mainRevealed) { if (win.isMinimized()) win.restore(); win.focus(); }
  });

  ipcMain.handle('app-info', () => ({ version: app.getVersion(), title: TITLE }));
  // Boutons de fenêtre de la page.
  ipcMain.handle('win-state', () => ({ maximized: !!win && win.isMaximized() }));
  ipcMain.handle('win-minimize', () => { if (win) win.minimize(); });
  ipcMain.handle('win-toggle-max', () => { if (win) { if (win.isMaximized()) win.unmaximize(); else win.maximize(); } });
  ipcMain.handle('win-close', () => { if (win) win.close(); });
  // La page signale qu'elle est prête (connexion au serveur terminée) : l'écran de démarrage peut partir.
  ipcMain.handle('app-ready', () => revealMain());
  ipcMain.handle('auth-boot', () => { token = token || loadToken(); return loadAccount(); });
  ipcMain.handle('auth-login', (_e, form) => authenticate('/auth/login', {
    identifier: String((form && form.identifier) || ''),
    password: String((form && form.password) || '')
  }));
  ipcMain.handle('auth-register', (_e, form) => authenticate('/auth/register', {
    username: String((form && form.username) || ''),
    email: String((form && form.email) || ''),
    password: String((form && form.password) || '')
  }));
  ipcMain.handle('profile-save', (_e, form) => {
    const body = { username: String((form && form.username) || '') };
    // avatar absent = photo inchangée ; null = photo retirée.
    if (form && form.avatar === null) body.avatar = null;
    else if (form && typeof form.avatar === 'string') body.avatar = form.avatar;
    return updateAccount('PATCH', '/me', body);
  });
  ipcMain.handle('security-save', (_e, form) => {
    const body = { currentPassword: String((form && form.currentPassword) || ''), email: String((form && form.email) || '') };
    if (form && form.newPassword) body.newPassword = String(form.newPassword);
    return updateAccount('POST', '/me/security', body);
  });
  // Administration : la page ne peut appeler que les adresses /admin/… ; c'est le serveur qui vérifie le rôle.
  ipcMain.handle('admin', async (_e, method, pathname, body) => {
    const okMethod = ['GET', 'POST', 'PATCH', 'DELETE'].includes(method);
    if (!okMethod || !/^\/admin\/[a-z0-9/-]{1,80}$/i.test(String(pathname))) return { ok: false, message: 'Demande refusée.' };
    const r = await api(method, pathname, method === 'GET' || method === 'DELETE' ? null : (body || {}));
    if (r.status === 200 || r.status === 201) return { ok: true, data: r.data };
    if (r.status === 401) {
      saveToken(null);
      return { ok: false, expired: true, ...signedOut('Votre session a expiré. Reconnectez-vous.') };
    }
    return { ok: false, message: (r.data && r.data.message) || 'Action impossible. Réessayez.' };
  });
  // Aperçu d'un rôle : l'application affiche les menus et cartes que ce rôle reçoit, jusqu'à « Quitter l'aperçu ».
  ipcMain.handle('preview-start', async (_e, slug) => {
    if (!user || !/^[a-z0-9-]{1,32}$/.test(String(slug))) return { state: 'error', message: 'Demande refusée.' };
    closeView();
    if (!(await loadPreview(String(slug)))) {
      return { state: 'error', message: "Aperçu indisponible : il demande l'API 1.5.0 ou plus récente, et un compte développeur." };
    }
    return publicState('in');
  });
  ipcMain.handle('preview-stop', () => { previewRole = null; closeView(); return loadAccount(); });
  // Journal d'activité (administration) : lecture seule, avec filtres. Seuls ces paramètres partent vers le serveur.
  ipcMain.handle('admin-logs', async (_e, params) => {
    const p = params || {};
    const query = new URLSearchParams();
    ['before', 'after', 'limit'].forEach((k) => { if (Number.isInteger(p[k]) && p[k] > 0) query.set(k, String(p[k])); });
    if (/^[a-z]{1,16}$/.test(String(p.category || ''))) query.set('category', String(p.category));
    if (p.q) query.set('q', String(p.q).slice(0, 80));
    const r = await api('GET', '/admin/logs?' + query.toString(), null);
    if (r.status === 200) return { ok: true, data: r.data };
    if (r.status === 401) {
      saveToken(null);
      return { ok: false, expired: true, ...signedOut('Votre session a expiré. Reconnectez-vous.') };
    }
    if (r.status === 404) return { ok: false, message: "Le journal demande l'API 1.3.0 ou plus récente : mettez le serveur à jour." };
    return { ok: false, message: (r.data && r.data.message) || 'Journal indisponible. Réessayez.' };
  });
  // Boutique : les offres et les prix viennent du serveur. Le paiement s'ouvre dans le navigateur de l'utilisateur,
  // sur le site de PayPal uniquement.
  ipcMain.handle('shop-info', async () => {
    const r = await api('GET', '/shop');
    if (r.status === 200) return { ok: true, data: r.data };
    if (r.status === 401) { saveToken(null); return { ok: false, expired: true, ...signedOut('Votre session a expiré. Reconnectez-vous.') }; }
    return { ok: false, message: r.status === 404 ? "La boutique n'est pas encore disponible sur le serveur." : (r.data && r.data.message) || 'Boutique injoignable. Réessayez.' };
  });
  ipcMain.handle('shop-checkout', async (_e, offer) => {
    const r = await api('POST', '/shop/checkout', { offer: String(offer || '') });
    if (r.status !== 200 || !r.data || !r.data.url) {
      return { ok: false, message: (r.data && r.data.message) || 'Paiement impossible pour le moment.' };
    }
    let target;
    try { target = new URL(String(r.data.url)); } catch (e) { target = null; }
    const trusted = target && target.protocol === 'https:' && /(^|\.)paypal\.com$/.test(target.hostname);
    if (!trusted) return { ok: false, message: "L'adresse de paiement reçue n'est pas celle de PayPal : paiement annulé." };
    try { await shell.openExternal(target.href); } catch (e) {
      return { ok: false, message: "Impossible d'ouvrir votre navigateur pour le paiement." };
    }
    return { ok: true };
  });
  // Monitoring : l'application mesure elle-même son accès à l'API, puis demande au serveur l'état de la base.
  ipcMain.handle('monitor', async () => {
    const t0 = Date.now();
    const health = await api('GET', '/health');
    const apiState = { ok: health.status === 200, ms: Date.now() - t0, version: (health.data && health.data.version) || '' };
    let details = null;
    if (apiState.ok) {
      const r = await api('GET', '/admin/monitor');
      if (r.status === 200) details = r.data;
      else if (r.status === 401) { saveToken(null); return { expired: true, ...signedOut('Votre session a expiré. Reconnectez-vous.') }; }
      else details = { failed: true, status: r.status };
    }
    return { at: Date.now(), api: apiState, details, live: eventsConnected };
  });
  ipcMain.handle('auth-logout', async () => {
    if (token) await api('POST', '/auth/logout');
    saveToken(null);
    return signedOut();
  });
  // Le rendu n'envoie qu'un numéro de carte : impossible d'ouvrir ou de copier une adresse que le serveur n'a pas envoyée.
  ipcMain.handle('open-link', (_e, id) => {
    const card = catalog.cards[id];
    if (!card || !card.url) return false;
    shell.openExternal(card.url);
    track('carte.navigateur', cardLabel(card));
    return true;
  });
  ipcMain.handle('view-open', (_e, id, bounds) => {
    const card = catalog.cards[id];
    if (!card || !card.url || !win) return false;
    openView(card.url, bounds);
    track('carte.ouverte', cardLabel(card));
    return true;
  });
  ipcMain.handle('view-bounds', (_e, bounds) => { if (view) view.setBounds(cleanBounds(bounds)); });
  ipcMain.handle('view-close', () => closeView());
  ipcMain.handle('view-nav', (_e, action) => {
    if (!view) return;
    const wc = view.webContents;
    const nav = wc.navigationHistory;
    if (action === 'back' && nav.canGoBack()) nav.goBack();
    else if (action === 'forward' && nav.canGoForward()) nav.goForward();
    else if (action === 'reload') wc.reload();
    else if (action === 'external' && isWeb(wc.getURL())) shell.openExternal(wc.getURL());
  });
  ipcMain.handle('copy-link', (_e, id) => {
    const card = catalog.cards[id];
    if (!card || !card.url) return false;
    clipboard.writeText(card.url);
    track('carte.lien_copie', cardLabel(card));
    return true;
  });

  app.whenReady().then(() => {
    setupSiteSession();
    createSplash();
    createWindow();
    setupUpdates();
  });
  app.on('window-all-closed', () => app.quit());
}
