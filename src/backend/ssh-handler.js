const { Client } = require('ssh2');

class SshSession {
    constructor(id, webContents) {
        this.id = id;
        this.webContents = webContents;
        this.conn = new Client();
        this.stream = null;
        this.sftp = null;
        this.connected = false;
    }

    connect(config) {
        console.log(`[SSH] Connecting to ${config.host}...`);
        return new Promise((resolve, reject) => {
            this.conn.on('ready', () => {
                console.log('[SSH] Connection ready, spawning shell...');
                this.connected = true;
                this.conn.shell({ term: 'xterm-256color' }, (err, stream) => {
                    if (err) {
                        console.error('[SSH] Shell error:', err);
                        this.connected = false;
                        return reject(err);
                    }
                    console.log('[SSH] Shell stream established.');
                    this.stream = stream;

                    stream.on('close', (code, signal) => {
                        console.log(`[SSH] Stream closed. Code: ${code}, Signal: ${signal}`);
                        this.webContents.send(`pty-exit-${this.id}`, { exitCode: code || 0, signal });
                        this.conn.end();
                        this.connected = false;
                    }).on('data', (data) => {
                        this.webContents.send(`pty-data-${this.id}`, data.toString());
                    }).stderr.on('data', (data) => {
                        this.webContents.send(`pty-data-${this.id}`, data.toString());
                    });

                    resolve();
                });
            }).on('error', (err) => {
                console.error('[SSH] Connection error:', err);
                this.connected = false;
                this.webContents.send(`pty-data-${this.id}`, `\r\nSSH Connection Error: ${err.message}\r\n`);
                reject(err);
            }).connect(config);
        });
    }

    write(data) {
        if (this.stream && this.connected) {
            this.stream.write(data);
        }
    }

    resize(cols, rows) {
        if (this.stream && this.connected) {
            // ssh2 stream.setWindow(rows, cols, height, width)
            // Height and width in pixels, can be 0 or calculated if needed, usually 0 is fine
            this.stream.setWindow(rows, cols, 0, 0);
        }
    }

    kill() {
        if (this.conn) {
            this.conn.end();
        }
        this.connected = false;
        this.stream = null;
    }

    getSftp() {
        return new Promise((resolve, reject) => {
            if (!this.connected) return reject(new Error('Not connected'));
            if (this.sftp) return resolve(this.sftp);

            this.conn.sftp((err, sftp) => {
                if (err) return reject(err);
                this.sftp = sftp;

                // Clear cache on close or error
                sftp.on('close', () => {
                    console.log('[SFTP] Channel closed');
                    this.sftp = null;
                }).on('error', (err) => {
                    console.error('[SFTP] Channel error:', err);
                    this.sftp = null;
                });

                resolve(sftp);
            });
        });
    }

    list(path) {
        console.log(`[SFTP] Listing directory: "${path}"`);
        return new Promise((resolve, reject) => {
            this.getSftp().then(sftp => {
                // Resolve path first (handles ~ and relative paths)
                const target = path === '~' ? '.' : path;
                sftp.realpath(target, (err, absPath) => {
                    if (err) return reject(err);

                    sftp.readdir(absPath, (err, list) => {
                        if (err) return reject(err);
                        const formatted = list.map(item => ({
                            name: item.filename,
                            isDirectory: item.attrs?.isDirectory() ?? false,
                            size: item.attrs?.size ?? 0,
                            mtime: item.attrs?.mtime ?? 0,
                            mode: item.attrs?.mode ?? 0
                        }));
                        resolve({
                            path: absPath,
                            files: formatted
                        });
                    });
                });
            }).catch(reject);
        });
    }

    readFile(path) {
        return new Promise((resolve, reject) => {
            this.getSftp().then(sftp => {
                sftp.readFile(path, 'utf8', (err, data) => {
                    if (err) return reject(err);
                    resolve(data);
                });
            }).catch(reject);
        });
    }

    writeFile(path, content) {
        return new Promise((resolve, reject) => {
            this.getSftp().then(sftp => {
                sftp.writeFile(path, content, 'utf8', (err) => {
                    if (err) return reject(err);
                    resolve();
                });
            }).catch(reject);
        });
    }

    download(remotePath, localPath) {
        return new Promise((resolve, reject) => {
            this.getSftp().then(sftp => {
                sftp.fastGet(remotePath, localPath, {}, (err) => {
                    if (err) return reject(err);
                    resolve();
                });
            }).catch(reject);
        });
    }

    upload(localPath, remotePath) {
        return new Promise((resolve, reject) => {
            this.getSftp().then(sftp => {
                sftp.fastPut(localPath, remotePath, {}, (err) => {
                    if (err) return reject(err);
                    resolve();
                });
            }).catch(reject);
        });
    }

    delete(path, isDirectory) {
        return new Promise((resolve, reject) => {
            this.getSftp().then(sftp => {
                if (isDirectory) {
                    sftp.rmdir(path, (err) => {
                        if (err) return reject(err);
                        resolve();
                    });
                } else {
                    sftp.unlink(path, (err) => {
                        if (err) return reject(err);
                        resolve();
                    });
                }
            }).catch(reject);
        });
    }

    static validate(config) {
        return new Promise((resolve, reject) => {
            const conn = new Client();
            conn.on('ready', () => {
                conn.end();
                resolve({ success: true });
            }).on('error', (err) => {
                resolve({ success: false, error: err.message });
            }).connect({
                ...config,
                readyTimeout: 10000 // Shorter timeout for validation
            });
        });
    }
}

module.exports = { SshSession };
