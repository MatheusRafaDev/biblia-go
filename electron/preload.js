const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  isElectron: true,
  appVersion: '2.0.0',
  showNotification: (payload) => ipcRenderer.invoke('notifications:show', payload),
  scheduleDailyReminder: (payload) => ipcRenderer.invoke('notifications:schedule-daily', payload),
  cancelDailyReminder: () => ipcRenderer.invoke('notifications:cancel-daily'),
  setThemeSource: (source) => ipcRenderer.invoke('theme:set-source', source),
});
