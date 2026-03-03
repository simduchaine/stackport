import { createServer } from 'vite';
import { spawn } from 'child_process';

async function startDev() {
    console.log('🚀 Starting Preload Watcher...');
    const preloadWatcher = spawn('npx', [
        'esbuild', 'src/preload/index.ts',
        '--bundle', '--platform=node', '--target=node20',
        '--external:electron', '--outfile=out/preload/index.js',
        '--format=cjs', '--watch'
    ], {
        stdio: 'inherit',
        shell: process.platform === 'win32'
    });

    console.log('⚡ Starting Vite Dev Server...');
    const server = await createServer({
        configFile: 'src/ui/vite.config.js',
        server: { port: 5173 },
    });

    await server.listen();
    server.printUrls();

    const url = `http://localhost:${server.config.server.port}/`;
    console.log(`\n🪐 Starting Electron pointing to ${url} ...`);

    const electronProcess = spawn('npx', ['electron', '.'], {
        env: { ...process.env, VITE_DEV_SERVER_URL: url },
        stdio: 'inherit',
        shell: process.platform === 'win32'
    });

    electronProcess.on('exit', () => {
        console.log('👋 Electron exited. Shutting down dev server...');
        preloadWatcher.kill();
        process.exit();
    });
}

startDev();
