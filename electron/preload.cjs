const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('x55Host', {
  isHandheld: true,
  quit: () => ipcRenderer.send('x55:quit'),
  getBattery: () => ipcRenderer.invoke('x55:get-battery'),
  loadStore: () => ipcRenderer.sendSync('x55:load-store'),
  saveStoreKey: (key, value) => ipcRenderer.send('x55:save-store-key', { key, value }),
});
