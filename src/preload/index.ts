import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
    spawnPty: (options: { id: string; shell?: string; cols?: number; rows?: number }) => ipcRenderer.invoke('spawn-pty', options),
    spawnSsh: (options: { id: string; host: string; port?: number; username: string; password?: string; privateKey?: string; cols?: number; rows?: number }) => ipcRenderer.invoke('spawn-ssh', options),
    ptyCreate: async (options: any) => {
        const id = options.id || Math.random().toString(36).substring(7);
        const isLocal = /local/i.test(options.host) || /local/i.test(options.type);
        const result = isLocal
            ? await ipcRenderer.invoke('spawn-pty', { id, shell: options.shell, cols: options.cols, rows: options.rows })
            : await ipcRenderer.invoke('spawn-ssh', { ...options, id });
        return { success: !!result, id, error: typeof result === 'string' ? result : undefined };
    },
    validateSsh: (config: { host: string; port?: number; username: string; password?: string; privateKey?: string }) => ipcRenderer.invoke('validate-ssh', config),
    sftpList: (sessionId: string, path: string) => ipcRenderer.invoke('sftp-list', { sessionId, path }),
    sftpRead: (sessionId: string, path: string) => ipcRenderer.invoke('sftp-read', { sessionId, path }),
    sftpWrite: (sessionId: string, path: string, content: string) => ipcRenderer.invoke('sftp-write', { sessionId, path, content }),
    sftpDownloadDialog: (filename: string) => ipcRenderer.invoke('sftp-download-dialog', filename),
    sftpUploadDialog: () => ipcRenderer.invoke('sftp-upload-dialog'),
    sftpDownload: (sessionId: string, remotePath: string, localPath: string) => ipcRenderer.invoke('sftp-download', { sessionId, remotePath, localPath }),
    sftpUpload: (sessionId: string, localPath: string, remotePath: string) => ipcRenderer.invoke('sftp-upload', { sessionId, localPath, remotePath }),
    sftpDelete: (sessionId: string, path: string, isDirectory: boolean) => ipcRenderer.invoke('sftp-delete', { sessionId, path, isDirectory }),

    vaultList: () => ipcRenderer.invoke('vault-list'),
    vaultSave: (connection: any) => ipcRenderer.invoke('vault-save', connection),
    vaultDelete: (id: string) => ipcRenderer.invoke('vault-delete', id),
    vaultIsSetup: () => ipcRenderer.invoke('vault-is-setup'),
    vaultSetup: (password: string) => ipcRenderer.invoke('vault-setup', password),
    vaultIsLocked: () => ipcRenderer.invoke('vault-is-locked'),
    vaultUnlock: (password: string) => ipcRenderer.invoke('vault-unlock', password),
    vaultLock: () => ipcRenderer.invoke('vault-lock'),
    vaultGetDecrypted: (id: string) => ipcRenderer.invoke('vault-get-decrypted', id),

    settingsGet: (key: string) => ipcRenderer.invoke('settings-get', key),
    settingsSet: (key: string, value: any) => ipcRenderer.invoke('settings-set', { key, value }),
    themeGetSystem: () => ipcRenderer.invoke('theme-get-system'),

    vncConnect: (sessionId: string, vncHost: string, vncPort: number) => ipcRenderer.invoke('vnc-connect', { sessionId, vncHost, vncPort }),
    vncDisconnect: (sessionId: string) => ipcRenderer.invoke('vnc-disconnect', sessionId),

    ptyWrite: (id: string, data: string) => ipcRenderer.send('pty-write', { id, data }),
    ptyResize: (id: string, cols: number, rows: number) => ipcRenderer.send('pty-resize', { id, cols, rows }),
    ptyKill: (id: string) => ipcRenderer.send('pty-kill', id),
    onPtyData: (id: string, callback: (data: string) => void) => {
        const channel = `pty-data-${id}`
        const listener = (_event: any, data: string) => callback(data)
        ipcRenderer.on(channel, listener)
        return () => ipcRenderer.removeListener(channel, listener)
    },
    onPtyExit: (id: string, callback: (info: { exitCode: number; signal?: number }) => void) => {
        const channel = `pty-exit-${id}`
        const listener = (_event: any, info: any) => callback(info)
        ipcRenderer.on(channel, listener)
        return () => ipcRenderer.removeListener(channel, listener)
    },
    windowMinimize: () => ipcRenderer.send('window-minimize'),
    windowToggleMaximize: () => ipcRenderer.send('window-toggle-maximize'),
    windowClose: () => ipcRenderer.send('window-close')
})
