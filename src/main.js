const { app, BrowserWindow, ipcMain, shell, dialog, nativeTheme, nativeImage } = require('electron')
const path = require('path')
const os = require('os')
const pty = require('node-pty')
const { SshSession } = require('./backend/ssh-handler')
const Security = require('./backend/security')
const { VncProxy } = require('./backend/vnc-proxy')

const vncProxy = new VncProxy();

let store;

async function initStore() {
    const { default: Store } = await import('electron-store');
    store = new Store();
}

let masterPassword = null;

function createWindow() {
    const win = new BrowserWindow({
        width: 1200,
        height: 800,
        titleBarStyle: 'hidden',
        trafficLightPosition: { x: 15, y: 15 },
        icon: nativeImage.createFromPath(path.join(__dirname, '../build/icon.png')),
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, '../out/preload/index.js')
        }
    })

    // Load the manually built renderer or dev server
    if (process.env.VITE_DEV_SERVER_URL) {
        win.loadURL(process.env.VITE_DEV_SERVER_URL);
        // Automatically open dev tools in development
        win.webContents.openDevTools({ mode: 'right' });
    } else {
        const indexPath = path.join(__dirname, '../out/renderer/index.html');
        win.loadFile(indexPath).catch(() => {
            // Fallback if build not ready
            win.loadURL('data:text/html,<h1>StackPort Main Process Alive</h1>');
        });
    }
}

app.whenReady().then(async () => {
    if (process.platform === 'win32') {
        app.setAppUserModelId(app.name || 'stackport')
    }
    await initStore()
    createWindow()
})

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit()
    }
})

const ptys = {}

ipcMain.handle('spawn-pty', (event, { id, shell: shellProc, cols, rows }) => {
    const shellPath = shellProc || (process.platform === 'win32' ? 'powershell.exe' : 'bash')

    const ptyProcess = pty.spawn(shellPath, [], {
        name: 'xterm-color',
        cols: cols || 80,
        rows: rows || 24,
        cwd: os.homedir(),
        env: process.env
    })

    ptys[id] = ptyProcess

    const win = BrowserWindow.getAllWindows()[0]

    ptyProcess.onData((data) => {
        win?.webContents.send(`pty-data-${id}`, data)
    })

    ptyProcess.onExit(({ exitCode, signal }) => {
        win?.webContents.send(`pty-exit-${id}`, { exitCode, signal })
        delete ptys[id]
    })

    return true
})

ipcMain.handle('validate-ssh', async (event, config) => {
    return await SshSession.validate(config);
})

ipcMain.handle('sftp-list', async (event, { sessionId, path }) => {
    const session = ptys[sessionId];
    if (!session || !(session instanceof SshSession)) {
        throw new Error('Valid SSH session not found');
    }
    return await session.list(path);
})

ipcMain.handle('sftp-read', async (event, { sessionId, path }) => {
    const session = ptys[sessionId];
    if (!session || !(session instanceof SshSession)) {
        throw new Error('Valid SSH session not found');
    }
    return await session.readFile(path);
})

ipcMain.handle('sftp-write', async (event, { sessionId, path, content }) => {
    const session = ptys[sessionId];
    if (!session || !(session instanceof SshSession)) {
        throw new Error('Valid SSH session not found');
    }
    return await session.writeFile(path, content);
})

ipcMain.handle('sftp-download-dialog', async (event, filename) => {
    const { filePath } = await dialog.showSaveDialog({
        defaultPath: filename,
        title: 'Download File'
    });
    return filePath;
})

ipcMain.handle('sftp-upload-dialog', async () => {
    const { filePaths } = await dialog.showOpenDialog({
        properties: ['openFile'],
        title: 'Upload File'
    });
    return filePaths[0];
})

ipcMain.handle('sftp-download', async (event, { sessionId, remotePath, localPath }) => {
    const session = ptys[sessionId];
    if (!session || !(session instanceof SshSession)) {
        throw new Error('Valid SSH session not found');
    }
    return await session.download(remotePath, localPath);
})

ipcMain.handle('sftp-upload', async (event, { sessionId, localPath, remotePath }) => {
    const session = ptys[sessionId];
    if (!session || !(session instanceof SshSession)) {
        throw new Error('Valid SSH session not found');
    }
    return await session.upload(localPath, remotePath);
})

ipcMain.handle('sftp-delete', async (event, { sessionId, path, isDirectory }) => {
    const session = ptys[sessionId];
    if (!session || !(session instanceof SshSession)) {
        throw new Error('Valid SSH session not found');
    }
    return await session.delete(path, isDirectory);
})

ipcMain.handle('spawn-ssh', async (event, { id, host, port, username, password, privateKey, cols, rows }) => {
    console.log(`[Main] spawn-ssh request for session ${id} to ${host}`);
    const win = BrowserWindow.getAllWindows()[0]
    if (!win) return false

    const session = new SshSession(id, win.webContents)
    ptys[id] = session

    try {
        await session.connect({
            host,
            port: port || 22,
            username,
            password,
            privateKey,
            readyTimeout: 20000
        })
        console.log(`[Main] SSH session ${id} connected successfully.`);
        return true
    } catch (err) {
        console.error(`[Main] SSH connection failed for ${id}:`, err);
        if (ptys[id]) {
            delete ptys[id]
        }
        return false // Or return error object
    }
})

ipcMain.on('pty-write', (event, { id, data }) => {
    ptys[id]?.write(data)
})

ipcMain.on('pty-resize', (event, { id, cols, rows }) => {
    ptys[id]?.resize(cols, rows)
})

ipcMain.on('pty-kill', (event, id) => {
    ptys[id]?.kill()
    delete ptys[id]
})

// Persistence / Vault Handlers
ipcMain.handle('vault-is-setup', async () => {
    return !!store.get('master_hash')
})

ipcMain.handle('vault-setup', async (event, password) => {
    const hash = Security.hashPassword(password)
    store.set('master_hash', hash)
    masterPassword = password
    return true
})

ipcMain.handle('vault-is-locked', async () => {
    return !masterPassword
})

ipcMain.handle('vault-unlock', async (event, password) => {
    const hash = store.get('master_hash')
    if (!hash) throw new Error('Vault not setup')

    if (Security.verifyPassword(password, hash)) {
        masterPassword = password
        return true
    } else {
        throw new Error('Invalid master password')
    }
})

ipcMain.handle('vault-lock', async () => {
    masterPassword = null
    return true
})

ipcMain.handle('settings-get', async (event, key) => {
    return store.get(key)
})

ipcMain.handle('settings-set', async (event, { key, value }) => {
    store.set(key, value)
    return true
})

ipcMain.handle('theme-get-system', () => {
    return nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
})

ipcMain.handle('vault-list', async () => {
    const connections = store.get('connections', [])
    // Return sanitized list (hostnames are visible, passwords are not decrypted here)
    return connections.map(c => ({
        id: c.id,
        name: c.name,
        host: c.host,
        username: c.username,
        type: c.type,
        port: c.port
    }))
})

ipcMain.handle('vault-save', async (event, connection) => {
    if (!masterPassword) throw new Error('Vault is locked')

    const connections = store.get('connections', [])

    // Encrypt sensitive fields
    const encryptedConn = { ...connection }
    if (connection.password) {
        encryptedConn.password = await Security.encrypt(connection.password, masterPassword)
    }
    if (connection.privateKey) {
        encryptedConn.privateKey = await Security.encrypt(connection.privateKey, masterPassword)
    }

    const index = connections.findIndex(c => c.id === connection.id)
    if (index !== -1) {
        connections[index] = encryptedConn
    } else {
        connections.push(encryptedConn)
    }

    store.set('connections', connections)
    return true
})

ipcMain.handle('vault-delete', async (event, id) => {
    const connections = store.get('connections', [])
    const filtered = connections.filter(c => c.id !== id)
    store.set('connections', filtered)
    return true
})

ipcMain.handle('vault-get-decrypted', async (event, id) => {
    if (!masterPassword) throw new Error('Vault is locked')

    const connections = store.get('connections', [])
    const connection = connections.find(c => c.id === id)
    if (!connection) throw new Error('Connection not found')

    const decrypted = { ...connection }
    if (connection.password) {
        decrypted.password = await Security.decrypt(connection.password, masterPassword)
    }
    if (connection.privateKey) {
        decrypted.privateKey = await Security.decrypt(connection.privateKey, masterPassword)
    }

    return decrypted
})

// VNC Proxy Handlers
ipcMain.handle('vnc-connect', async (event, { sessionId, vncHost, vncPort }) => {
    const session = ptys[sessionId];
    let sshClient = null;

    // If the session is an SSH session, use its underlying ssh2 client for tunneling
    if (session && session instanceof SshSession && session.connected) {
        sshClient = session.conn;
    }

    try {
        const result = await vncProxy.start(sessionId, {
            vncHost: vncHost || 'localhost',
            vncPort: vncPort || 5900,
            sshClient
        });
        return { success: true, ...result };
    } catch (err) {
        console.error('[Main] VNC proxy start failed:', err);
        return { success: false, error: err.message };
    }
})

ipcMain.handle('vnc-disconnect', async (event, sessionId) => {
    await vncProxy.stop(sessionId);
    return { success: true };
})

// Window Management
ipcMain.on('window-minimize', () => {
    const win = BrowserWindow.getAllWindows()[0]
    if (win) win.minimize()
})

ipcMain.on('window-toggle-maximize', () => {
    const win = BrowserWindow.getAllWindows()[0]
    if (win) {
        if (win.isMaximized()) {
            win.unmaximize()
        } else {
            win.maximize()
        }
    }
})

ipcMain.on('window-close', () => {
    const win = BrowserWindow.getAllWindows()[0]
    if (win) win.close()
})
