const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Music operations
  scanFolder: (dirPath) => ipcRenderer.invoke('music:scanFolder', dirPath),
  getMetadata: (filePath) => ipcRenderer.invoke('music:getMetadata', filePath),
  scanWithMetadata: (dirPath) => ipcRenderer.invoke('music:scanWithMetadata', dirPath),
  getDefaultMusicPath: () => ipcRenderer.invoke('music:getDefaultPath'),
  getAudioBuffer: (filePath) => ipcRenderer.invoke('music:getAudioBuffer', filePath),
  processDroppedPaths: (paths) => ipcRenderer.invoke('music:processDroppedPaths', paths),

  // Dialogs
  openFolderDialog: () => ipcRenderer.invoke('dialog:openFolder'),

  // Persistent storage
  saveLibrary: (data) => ipcRenderer.invoke('store:saveLibrary', data),
  loadLibrary: () => ipcRenderer.invoke('store:loadLibrary'),
  savePlaylists: (data) => ipcRenderer.invoke('store:savePlaylists', data),
  loadPlaylists: () => ipcRenderer.invoke('store:loadPlaylists'),
  saveSettings: (data) => ipcRenderer.invoke('store:saveSettings', data),
  loadSettings: () => ipcRenderer.invoke('store:loadSettings'),

  // Scan progress listener
  onScanProgress: (callback) => {
    ipcRenderer.on('music:scanProgress', (event, data) => callback(data));
  },

  // Window controls
  minimize: () => ipcRenderer.send('window:minimize'),
  maximize: () => ipcRenderer.send('window:maximize'),
  close: () => ipcRenderer.send('window:close'),
});
