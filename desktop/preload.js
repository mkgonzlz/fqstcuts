// The only doors between the app's screen and the computer.
const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('fqst', {
  windows: true, pathOf: f => { let p = ''; try { p = webUtils.getPathForFile(f); } catch (e) { } if (p) ipcRenderer.send('allow', p); return p; }, stat: p => ipcRenderer.invoke('stat', p),
  saveStart: n => ipcRenderer.invoke('save-start', n), saveChunk: (id, u) => ipcRenderer.invoke('save-chunk', id, u), saveEnd: (id, ok) => ipcRenderer.invoke('save-end', id, ok),
  onUpdate: f => { ipcRenderer.on('update', (e, s) => f(s)); ipcRenderer.invoke('state').then(s => { if (s !== 'none') f(s); }); }, check: () => ipcRenderer.invoke('check'), restart: () => ipcRenderer.send('restart')
});
