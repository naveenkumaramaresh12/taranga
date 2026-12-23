const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("tarangaElectron", {
  isElectron: true,
  getPrinters: () => ipcRenderer.invoke("get-printers"),
  printSilent: (deviceName) => ipcRenderer.invoke("print-silent", deviceName),
});
