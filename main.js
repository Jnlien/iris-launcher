const { app, BrowserWindow, clipboard, ipcMain, shell } = require('electron');
const path = require('path');

let win = null;

const BG = '#0b0b0d';
const TITLEBAR_HEIGHT = 40;

// Menus et cartes sont fixés ici : seul links.json décide de ce que l'app affiche et peut ouvrir.
function localOrHttps(value, folder, extensions) {
  if (typeof value !== 'string') return null;
  const local = new RegExp('^' + folder + '\\/[\\w.-]+\\.(' + extensions + ')$', 'i');
  if (local.test(value)) return '../' + value;
  if (/^https:\/\//i.test(value)) return value;
  return null;
}

function loadConfig() {
  let raw = {};
  try { raw = require('./links.json'); } catch (e) { raw = {}; }
  const cards = [];
  const menus = (Array.isArray(raw.menus) ? raw.menus : [])
    .filter((m) => m && m.name)
    .map((m) => {
      const ids = [];
      (Array.isArray(m.cards) ? m.cards : []).forEach((c) => {
        let url = null;
        try {
          const u = new URL(String(c.url));
          if (u.protocol === 'https:' || u.protocol === 'http:') url = u.href;
        } catch (e) { /* carte ignorée */ }
        if (!url || !c.title) return;
        const hostname = new URL(url).hostname;
        // Logo : fichier du dossier icons/ ou adresse https ; sinon logo du site récupéré automatiquement.
        const logos = [
          localOrHttps(c.icon, 'icons', 'png|svg|ico|jpg|jpeg|webp'),
          'https://www.google.com/s2/favicons?sz=128&domain=' + encodeURIComponent(hostname),
          new URL('/favicon.ico', url).href
        ].filter(Boolean);
        ids.push(cards.length);
        cards.push({
          id: cards.length,
          title: String(c.title),
          description: c.description ? String(c.description) : '',
          tag: c.tag ? String(c.tag) : '',
          url,
          host: hostname.replace(/^www\./, ''),
          image: localOrHttps(c.image, 'images', 'png|jpg|jpeg|webp|svg|gif'),
          logos
        });
      });
      return { name: String(m.name), icon: String(m.icon || 'link'), all: m.all === true, cardIds: ids };
    });
  menus.forEach((m) => { if (m.all) m.cardIds = cards.map((c) => c.id); });
  return { title: String(raw.title || 'Iris Launcher'), menus, cards };
}
const config = loadConfig();

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1120,
    height: 700,
    minWidth: 620,
    minHeight: 400,
    autoHideMenuBar: true,
    backgroundColor: BG,
    title: config.title,
    // Barre de titre intégrée : Windows ne dessine que les boutons réduire / agrandir / fermer.
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: BG, symbolColor: '#f2f2f4', height: TITLEBAR_HEIGHT },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  // La fenêtre ne navigue jamais ailleurs que sur sa propre page.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('closed', () => { win = null; });
}

function setupUpdates() {
  if (!app.isPackaged) { send('update', { state: 'dev' }); return; }
  const { autoUpdater } = require('electron-updater');
  autoUpdater.autoDownload = true;
  autoUpdater.on('checking-for-update', () => send('update', { state: 'checking' }));
  autoUpdater.on('update-available', (i) => send('update', { state: 'downloading', version: i.version }));
  autoUpdater.on('update-not-available', () => send('update', { state: 'latest' }));
  autoUpdater.on('download-progress', (p) => send('update', { state: 'downloading', percent: Math.round(p.percent) }));
  autoUpdater.on('update-downloaded', (i) => send('update', { state: 'ready', version: i.version }));
  autoUpdater.on('error', () => send('update', { state: 'error' }));
  ipcMain.handle('install-update', () => autoUpdater.quitAndInstall());
  autoUpdater.checkForUpdates().catch(() => send('update', { state: 'error' }));
  // Nouvelle vérification toutes les 4 heures tant que l'app reste ouverte.
  setInterval(() => autoUpdater.checkForUpdates().catch(() => {}), 4 * 60 * 60 * 1000);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });

  ipcMain.handle('get-info', () => ({
    version: app.getVersion(),
    title: config.title,
    menus: config.menus,
    cards: config.cards.map(({ url, ...rest }) => rest)
  }));
  // Le rendu n'envoie qu'un numéro de carte : impossible d'ouvrir ou de copier une adresse hors de links.json.
  ipcMain.handle('open-link', (_e, id) => {
    const card = config.cards[id];
    if (!card) return false;
    shell.openExternal(card.url);
    return true;
  });
  ipcMain.handle('copy-link', (_e, id) => {
    const card = config.cards[id];
    if (!card) return false;
    clipboard.writeText(card.url);
    return true;
  });

  app.whenReady().then(() => {
    createWindow();
    win.webContents.once('did-finish-load', setupUpdates);
  });
  app.on('window-all-closed', () => app.quit());
}
