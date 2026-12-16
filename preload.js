const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lanceur', {
  appInfo: () => ipcRenderer.invoke('app-info'),
  ready: () => ipcRenderer.invoke('app-ready'),
  boot: () => ipcRenderer.invoke('auth-boot'),
  login: (form) => ipcRenderer.invoke('auth-login', form),
  register: (form) => ipcRenderer.invoke('auth-register', form),
  logout: () => ipcRenderer.invoke('auth-logout'),
  shop: () => ipcRenderer.invoke('shop-info'),
  shopCheckout: (offer) => ipcRenderer.invoke('shop-checkout', offer),
  monitor: () => ipcRenderer.invoke('monitor'),
  admin: (method, pathname, body) => ipcRenderer.invoke('admin', method, pathname, body),
  saveProfile: (form) => ipcRenderer.invoke('profile-save', form),
  saveSecurity: (form) => ipcRenderer.invoke('security-save', form),
  open: (id) => ipcRenderer.invoke('open-link', id),
  copy: (id) => ipcRenderer.invoke('copy-link', id),
  openInApp: (id, bounds) => ipcRenderer.invoke('view-open', id, bounds),
  viewBounds: (bounds) => ipcRenderer.invoke('view-bounds', bounds),
  viewClose: () => ipcRenderer.invoke('view-close'),
  viewNav: (action) => ipcRenderer.invoke('view-nav', action),
  onViewState: (cb) => ipcRenderer.on('view-state', (_e, data) => cb(data)),
  updateState: () => ipcRenderer.invoke('update-state'),
  checkUpdate: () => ipcRenderer.invoke('update-check'),
  installUpdate: () => ipcRenderer.invoke('update-install'),
  onLive: (cb) => ipcRenderer.on('live', (_e, data) => cb(data)),
  onUpdate: (cb) => ipcRenderer.on('update', (_e, data) => cb(data))
});
