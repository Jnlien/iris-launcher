const { app, BrowserWindow, ipcMain, nativeTheme, shell } = require('electron');
const path = require('path');

let win = null;

// Les liens sont fixés ici : seul links.json décide de ce que l'app peut ouvrir.
function loadConfig() {
  let raw = {};
  try { raw = require('./links.json'); } catch (e) { raw = {}; }
  const links = (Array.isArray(raw.links) ? raw.links : [])
    .map((l) => {
      let url = null;
      try {
        const u = new URL(String(l.url));
        if (u.protocol === 'https:' || u.protocol === 'http:') url = u.href;
      } catch (e) { /* lien ignoré */ }
      const color = /^#[0-9a-f]{6}$/i.test(l.color || '') ? l.color : '#2447d6';
      // Logo : fichier local du dossier icons/ ou adresse https ; sinon le logo du site est récupéré automatiquement.
      let icon = null;
      if (typeof l.icon === 'string') {
        if (/^icons\/[\w.-]+\.(png|svg|ico|jpg|jpeg|webp)$/i.test(l.icon)) icon = '../' + l.icon;
        else if (/^https:\/\//i.test(l.icon)) icon = l.icon;
      }
      return url && l.name ? { name: String(l.name), url, color, icon } : null;
    })
    .filter(Boolean);
  return { title: String(raw.title || 'Mes liens'), links };
}
const config = loadConfig();

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

// Barre de titre intégrée : la page s'étend jusqu'en haut de la fenêtre et Windows
// ne dessine plus que les boutons réduire / agrandir / fermer, aux couleurs du thème.
const TITLEBAR_HEIGHT = 40;
function themeColors() {
  return nativeTheme.shouldUseDarkColors
    ? { color: '#0f1524', symbolColor: '#edf0f8' }
    : { color: '#eef1f6', symbolColor: '#131a2b' };
}

function createWindow() {
  win = new BrowserWindow({
    width: 940,
    height: 640,
    minWidth: 380,
    minHeight: 320,
    autoHideMenuBar: true,
    backgroundColor: themeColors().color,
    titleBarStyle: 'hidden',
    titleBarOverlay: { ...themeColors(), height: TITLEBAR_HEIGHT },
    title: config.title,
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
  // Si le thème de Windows change pendant que l'app est ouverte, les boutons suivent.
  nativeTheme.on('updated', () => {
    if (!win || win.isDestroyed()) return;
    win.setBackgroundColor(themeColors().color);
    if (process.platform === 'win32') win.setTitleBarOverlay({ ...themeColors(), height: TITLEBAR_HEIGHT });
  });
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
  ipcMain.handle('check-update', () => autoUpdater.checkForUpdates().catch(() => null));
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
    links: config.links.map((l) => {
      const hostname = new URL(l.url).hostname;
      // Ordre d'essai : logo défini dans links.json, logo du site en haute définition, favicon du site.
      const icons = [
        l.icon,
        'https://www.google.com/s2/favicons?sz=128&domain=' + encodeURIComponent(hostname),
        new URL('/favicon.ico', l.url).href
      ].filter(Boolean);
      return { name: l.name, color: l.color, host: hostname.replace(/^www\./, ''), icons };
    })
  }));
  // Le rendu n'envoie qu'un numéro de bouton : impossible d'ouvrir une adresse hors de links.json.
  ipcMain.handle('open-link', (_e, index) => {
    const link = config.links[index];
    if (!link) return false;
    shell.openExternal(link.url);
    return true;
  });

  app.whenReady().then(() => {
    createWindow();
    win.webContents.once('did-finish-load', setupUpdates);
  });
  app.on('window-all-closed', () => app.quit());
}
