const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lanceur', {
  info: () => ipcRenderer.invoke('get-info'),
  open: (index) => ipcRenderer.invoke('open-link', index),
  installUpdate: () => ipcRenderer.invoke('install-update'),
  checkUpdate: () => ipcRenderer.invoke('check-update'),
  onUpdate: (cb) => ipcRenderer.on('update', (_e, data) => cb(data))
});
