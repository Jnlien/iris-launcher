const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lanceur', {
  info: () => ipcRenderer.invoke('get-info'),
  open: (id) => ipcRenderer.invoke('open-link', id),
  copy: (id) => ipcRenderer.invoke('copy-link', id),
  openInApp: (id, bounds) => ipcRenderer.invoke('view-open', id, bounds),
  viewBounds: (bounds) => ipcRenderer.invoke('view-bounds', bounds),
  viewClose: () => ipcRenderer.invoke('view-close'),
  viewNav: (action) => ipcRenderer.invoke('view-nav', action),
  onViewState: (cb) => ipcRenderer.on('view-state', (_e, data) => cb(data)),
  installUpdate: () => ipcRenderer.invoke('install-update'),
  onUpdate: (cb) => ipcRenderer.on('update', (_e, data) => cb(data))
});
