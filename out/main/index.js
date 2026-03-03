var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// src/main/index.ts
var import_electron = require("electron");
var import_path = require("path");
var import_os = __toESM(require("os"));
var pty = __toESM(require("node-pty"));
function createWindow() {
  const win = new import_electron.BrowserWindow({
    width: 1200,
    height: 800,
    titleBarStyle: "hidden",
    trafficLightPosition: { x: 15, y: 15 },
    webPreferences: {
      preload: (0, import_path.join)(__dirname, "../preload/index.js"),
      sandbox: false
    }
  });
  win.on("ready-to-show", () => {
    win.show();
  });
  win.webContents.setWindowOpenHandler((details) => {
    import_electron.shell.openExternal(details.url);
    return { action: "deny" };
  });
  if (process.env["ELECTRON_RENDERER_URL"]) {
    win.loadURL(process.env["ELECTRON_RENDERER_URL"]);
  } else {
    win.loadFile((0, import_path.join)(__dirname, "../renderer/index.html"));
  }
}
import_electron.app.whenReady().then(() => {
  createWindow();
});
import_electron.app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    import_electron.app.quit();
  }
});
var ptys = {};
import_electron.ipcMain.handle("spawn-pty", (event, { id, shell: shellProc, cols, rows }) => {
  const shellPath = shellProc || (process.platform === "win32" ? "powershell.exe" : "bash");
  const ptyProcess = pty.spawn(shellPath, [], {
    name: "xterm-color",
    cols: cols || 80,
    rows: rows || 24,
    cwd: import_os.default.homedir(),
    env: process.env
  });
  ptys[id] = ptyProcess;
  const win = import_electron.BrowserWindow.getAllWindows()[0];
  ptyProcess.onData((data) => {
    win?.webContents.send(`pty-data-${id}`, data);
  });
  ptyProcess.onExit(({ exitCode, signal }) => {
    win?.webContents.send(`pty-exit-${id}`, { exitCode, signal });
    delete ptys[id];
  });
  return true;
});
import_electron.ipcMain.on("pty-write", (event, { id, data }) => {
  ptys[id]?.write(data);
});
import_electron.ipcMain.on("pty-resize", (event, { id, cols, rows }) => {
  ptys[id]?.resize(cols, rows);
});
import_electron.ipcMain.on("pty-kill", (event, id) => {
  ptys[id]?.kill();
  delete ptys[id];
});
