// Preload for a window connected to an BizManager Company Server. The server's page gets no access to this computer:
// only a way back to the companies on this computer.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('afsRemote', {
  disconnect: () => ipcRenderer.invoke('conn:disconnect'),
  version: () => ipcRenderer.invoke('app:version')
});
