"use strict";
const electron = require("electron");
electron.contextBridge.exposeInMainWorld("electronAPI", {
  spawnPty: (options) => electron.ipcRenderer.invoke("spawn-pty", options),
  ptyWrite: (id, data) => electron.ipcRenderer.send("pty-write", { id, data }),
  ptyResize: (id, cols, rows) => electron.ipcRenderer.send("pty-resize", { id, cols, rows }),
  ptyKill: (id) => electron.ipcRenderer.send("pty-kill", id),
  onPtyData: (id, callback) => {
    const channel = `pty-data-${id}`;
    const listener = (_event, data) => callback(data);
    electron.ipcRenderer.on(channel, listener);
    return () => electron.ipcRenderer.removeListener(channel, listener);
  },
  onPtyExit: (id, callback) => {
    const channel = `pty-exit-${id}`;
    const listener = (_event, info) => callback(info);
    electron.ipcRenderer.on(channel, listener);
    return () => electron.ipcRenderer.removeListener(channel, listener);
  }
});
