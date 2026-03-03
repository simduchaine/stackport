"use strict";
const electron = require("electron");
const path = require("node:path");
const os = require("node:os");
const pty = require("node-pty");
function _interopNamespaceDefault(e) {
  const n = Object.create(null, { [Symbol.toStringTag]: { value: "Module" } });
  if (e) {
    for (const k in e) {
      if (k !== "default") {
        const d = Object.getOwnPropertyDescriptor(e, k);
        Object.defineProperty(n, k, d.get ? d : {
          enumerable: true,
          get: () => e[k]
        });
      }
    }
  }
  n.default = e;
  return Object.freeze(n);
}
const pty__namespace = /* @__PURE__ */ _interopNamespaceDefault(pty);
const DIST = path.join(__dirname, "../dist");
const VITE_PUBLIC = electron.app.isPackaged ? DIST : path.join(DIST, "../public");
let win;
const VITE_DEV_SERVER_URL = process.env["VITE_DEV_SERVER_URL"];
function createWindow() {
  win = new electron.BrowserWindow({
    icon: path.join(VITE_PUBLIC, "electron-vite.svg"),
    width: 1200,
    height: 800,
    titleBarStyle: "hidden",
    trafficLightPosition: { x: 15, y: 15 },
    webPreferences: {
      preload: path.join(__dirname, "preload.mjs")
    }
  });
  win.webContents.on("did-finish-load", () => {
    win?.webContents.send("main-process-message", (/* @__PURE__ */ new Date()).toLocaleString());
  });
  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL);
  } else {
    win.loadFile(path.join(DIST, "index.html"));
  }
}
electron.app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    electron.app.quit();
    win = null;
  }
});
electron.app.on("activate", () => {
  if (electron.BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
electron.app.whenReady().then(createWindow);
const ptys = {};
electron.ipcMain.handle("spawn-pty", (event, { id, shell: shellProc, cols, rows }) => {
  const shellPath = shellProc || (process.platform === "win32" ? "powershell.exe" : "bash");
  const ptyProcess = pty__namespace.spawn(shellPath, [], {
    name: "xterm-color",
    cols: cols || 80,
    rows: rows || 24,
    cwd: os.homedir(),
    env: process.env
  });
  ptys[id] = ptyProcess;
  ptyProcess.onData((data) => {
    win?.webContents.send(`pty-data-${id}`, data);
  });
  ptyProcess.onExit(({ exitCode, signal }) => {
    win?.webContents.send(`pty-exit-${id}`, { exitCode, signal });
    delete ptys[id];
  });
  return true;
});
electron.ipcMain.on("pty-write", (event, { id, data }) => {
  ptys[id]?.write(data);
});
electron.ipcMain.on("pty-resize", (event, { id, cols, rows }) => {
  ptys[id]?.resize(cols, rows);
});
electron.ipcMain.on("pty-kill", (event, id) => {
  ptys[id]?.kill();
  delete ptys[id];
});
