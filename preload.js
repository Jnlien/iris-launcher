const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lanceur', {
  info: () => ipcRenderer.invoke('get-info'),
  open: (id) => ipcRenderer.invoke('open-link', id),
  copy: (id) => ipcRenderer.invoke('copy-link', id),
  installUpdate: () => ipcRenderer.invoke('install-update'),
  onUpdate: (cb) => ipcRenderer.on('update', (_e, data) => cb(data))
});
