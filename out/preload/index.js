// src/preload/index.ts
var import_electron = require("electron");
import_electron.contextBridge.exposeInMainWorld("electronAPI", {
  spawnPty: (options) => import_electron.ipcRenderer.invoke("spawn-pty", options),
  spawnSsh: (options) => import_electron.ipcRenderer.invoke("spawn-ssh", options),
  ptyCreate: async (options) => {
    const id = options.id || Math.random().toString(36).substring(7);
    const isLocal = /local/i.test(options.host) || /local/i.test(options.type);
    const result = isLocal ? await import_electron.ipcRenderer.invoke("spawn-pty", { id, shell: options.shell, cols: options.cols, rows: options.rows }) : await import_electron.ipcRenderer.invoke("spawn-ssh", { ...options, id });
    return { success: !!result, id, error: typeof result === "string" ? result : void 0 };
  },
  validateSsh: (config) => import_electron.ipcRenderer.invoke("validate-ssh", config),
  sftpList: (sessionId, path) => import_electron.ipcRenderer.invoke("sftp-list", { sessionId, path }),
  sftpRead: (sessionId, path) => import_electron.ipcRenderer.invoke("sftp-read", { sessionId, path }),
  sftpWrite: (sessionId, path, content) => import_electron.ipcRenderer.invoke("sftp-write", { sessionId, path, content }),
  sftpDownloadDialog: (filename) => import_electron.ipcRenderer.invoke("sftp-download-dialog", filename),
  sftpUploadDialog: () => import_electron.ipcRenderer.invoke("sftp-upload-dialog"),
  sftpDownload: (sessionId, remotePath, localPath) => import_electron.ipcRenderer.invoke("sftp-download", { sessionId, remotePath, localPath }),
  sftpUpload: (sessionId, localPath, remotePath) => import_electron.ipcRenderer.invoke("sftp-upload", { sessionId, localPath, remotePath }),
  sftpDelete: (sessionId, path, isDirectory) => import_electron.ipcRenderer.invoke("sftp-delete", { sessionId, path, isDirectory }),
  vaultList: () => import_electron.ipcRenderer.invoke("vault-list"),
  vaultSave: (connection) => import_electron.ipcRenderer.invoke("vault-save", connection),
  vaultDelete: (id) => import_electron.ipcRenderer.invoke("vault-delete", id),
  vaultIsSetup: () => import_electron.ipcRenderer.invoke("vault-is-setup"),
  vaultSetup: (password) => import_electron.ipcRenderer.invoke("vault-setup", password),
  vaultIsLocked: () => import_electron.ipcRenderer.invoke("vault-is-locked"),
  vaultUnlock: (password) => import_electron.ipcRenderer.invoke("vault-unlock", password),
  vaultLock: () => import_electron.ipcRenderer.invoke("vault-lock"),
  vaultGetDecrypted: (id) => import_electron.ipcRenderer.invoke("vault-get-decrypted", id),
  settingsGet: (key) => import_electron.ipcRenderer.invoke("settings-get", key),
  settingsSet: (key, value) => import_electron.ipcRenderer.invoke("settings-set", { key, value }),
  themeGetSystem: () => import_electron.ipcRenderer.invoke("theme-get-system"),
  vncConnect: (sessionId, vncHost, vncPort) => import_electron.ipcRenderer.invoke("vnc-connect", { sessionId, vncHost, vncPort }),
  vncDisconnect: (sessionId) => import_electron.ipcRenderer.invoke("vnc-disconnect", sessionId),
  ptyWrite: (id, data) => import_electron.ipcRenderer.send("pty-write", { id, data }),
  ptyResize: (id, cols, rows) => import_electron.ipcRenderer.send("pty-resize", { id, cols, rows }),
  ptyKill: (id) => import_electron.ipcRenderer.send("pty-kill", id),
  onPtyData: (id, callback) => {
    const channel = `pty-data-${id}`;
    const listener = (_event, data) => callback(data);
    import_electron.ipcRenderer.on(channel, listener);
    return () => import_electron.ipcRenderer.removeListener(channel, listener);
  },
  onPtyExit: (id, callback) => {
    const channel = `pty-exit-${id}`;
    const listener = (_event, info) => callback(info);
    import_electron.ipcRenderer.on(channel, listener);
    return () => import_electron.ipcRenderer.removeListener(channel, listener);
  },
  windowMinimize: () => import_electron.ipcRenderer.send("window-minimize"),
  windowToggleMaximize: () => import_electron.ipcRenderer.send("window-toggle-maximize"),
  windowClose: () => import_electron.ipcRenderer.send("window-close")
});
