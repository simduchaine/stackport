const { WebSocketServer } = require('ws');
const net = require('net');

/**
 * VNC WebSocket Proxy
 * 
 * Creates a local WebSocket server that bridges noVNC (WebSocket) 
 * to a VNC server (raw TCP). Supports both direct TCP and SSH-tunneled connections.
 */
class VncProxy {
    constructor() {
        /** @type {Map<string, { wss: WebSocketServer, cleanup: Function }>} */
        this.sessions = new Map();
    }

    /**
     * Start a VNC proxy session.
     * 
     * For SSH connections: uses ssh2 client's forwardOut to tunnel through SSH.
     * For direct connections: connects directly via TCP.
     * 
     * @param {string} sessionId - Unique session identifier
     * @param {object} options
     * @param {string} options.vncHost - VNC server host (default: 'localhost' for SSH tunnel)
     * @param {number} options.vncPort - VNC server port (default: 5900)
     * @param {object} [options.sshClient] - ssh2 Client instance for tunneled connections
     * @returns {Promise<{ wsPort: number, wsUrl: string }>}
     */
    async start(sessionId, { vncHost = 'localhost', vncPort = 5900, sshClient = null }) {
        // Clean up any existing session with this ID
        if (this.sessions.has(sessionId)) {
            await this.stop(sessionId);
        }

        return new Promise((resolve, reject) => {
            const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' }, () => {
                const wsPort = wss.address().port;
                console.log(`[VNC Proxy] WebSocket server started on port ${wsPort} for session ${sessionId}`);

                wss.on('connection', (ws) => {
                    console.log(`[VNC Proxy] noVNC client connected (session ${sessionId})`);

                    if (sshClient) {
                        this._handleSshTunnel(ws, sshClient, vncHost, vncPort, sessionId);
                    } else {
                        this._handleDirectTcp(ws, vncHost, vncPort, sessionId);
                    }
                });

                const cleanup = () => {
                    wss.clients.forEach(client => client.close());
                    wss.close();
                };

                this.sessions.set(sessionId, { wss, cleanup });

                resolve({
                    wsPort,
                    wsUrl: `ws://127.0.0.1:${wsPort}`
                });
            });

            wss.on('error', (err) => {
                console.error(`[VNC Proxy] WSS error for session ${sessionId}:`, err);
                reject(err);
            });
        });
    }

    /**
     * Handle a direct TCP connection to the VNC server
     */
    _handleDirectTcp(ws, host, port, sessionId) {
        const tcp = net.createConnection({ host, port }, () => {
            console.log(`[VNC Proxy] Direct TCP connected to ${host}:${port}`);
        });

        // WebSocket (binary from noVNC) → TCP (VNC server)
        ws.on('message', (data) => {
            if (tcp.writable) {
                tcp.write(Buffer.isBuffer(data) ? data : Buffer.from(data));
            }
        });

        // TCP (VNC server) → WebSocket (noVNC)
        tcp.on('data', (data) => {
            if (ws.readyState === ws.OPEN) {
                ws.send(data);
            }
        });

        tcp.on('error', (err) => {
            console.error(`[VNC Proxy] TCP error (session ${sessionId}):`, err.message);
            ws.close(1011, `VNC connection error: ${err.message}`);
        });

        tcp.on('close', () => {
            console.log(`[VNC Proxy] TCP closed (session ${sessionId})`);
            ws.close(1000, 'VNC server disconnected');
        });

        ws.on('close', () => {
            console.log(`[VNC Proxy] WebSocket closed (session ${sessionId})`);
            tcp.destroy();
        });

        ws.on('error', (err) => {
            console.error(`[VNC Proxy] WebSocket error (session ${sessionId}):`, err.message);
            tcp.destroy();
        });
    }

    /**
     * Handle an SSH-tunneled connection to the VNC server
     */
    _handleSshTunnel(ws, sshClient, vncHost, vncPort, sessionId) {
        // Use ssh2 forwardOut to create a tunnel: local → SSH → remote VNC
        sshClient.forwardOut(
            '127.0.0.1', 0,           // source (local side, port 0 = any)
            vncHost, vncPort,          // destination (remote VNC server)
            (err, stream) => {
                if (err) {
                    console.error(`[VNC Proxy] SSH tunnel error (session ${sessionId}):`, err.message);
                    ws.close(1011, `SSH tunnel failed: ${err.message}`);
                    return;
                }

                console.log(`[VNC Proxy] SSH tunnel established to ${vncHost}:${vncPort}`);

                // WebSocket (noVNC) → SSH Stream → VNC server
                ws.on('message', (data) => {
                    if (stream.writable) {
                        stream.write(Buffer.isBuffer(data) ? data : Buffer.from(data));
                    }
                });

                // SSH Stream (VNC server) → WebSocket (noVNC)
                stream.on('data', (data) => {
                    if (ws.readyState === ws.OPEN) {
                        ws.send(data);
                    }
                });

                stream.on('close', () => {
                    console.log(`[VNC Proxy] SSH stream closed (session ${sessionId})`);
                    ws.close(1000, 'VNC tunnel closed');
                });

                stream.on('error', (err) => {
                    console.error(`[VNC Proxy] SSH stream error (session ${sessionId}):`, err.message);
                    ws.close(1011, `VNC tunnel error: ${err.message}`);
                });

                ws.on('close', () => {
                    console.log(`[VNC Proxy] WebSocket closed, destroying SSH stream (session ${sessionId})`);
                    stream.destroy();
                });

                ws.on('error', (err) => {
                    console.error(`[VNC Proxy] WebSocket error (session ${sessionId}):`, err.message);
                    stream.destroy();
                });
            }
        );
    }

    /**
     * Stop a VNC proxy session
     */
    async stop(sessionId) {
        const session = this.sessions.get(sessionId);
        if (session) {
            console.log(`[VNC Proxy] Stopping session ${sessionId}`);
            session.cleanup();
            this.sessions.delete(sessionId);
        }
    }

    /**
     * Stop all VNC proxy sessions
     */
    async stopAll() {
        for (const [sessionId] of this.sessions) {
            await this.stop(sessionId);
        }
    }
}

module.exports = { VncProxy };
