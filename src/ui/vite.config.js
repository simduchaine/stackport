import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'

export default defineConfig({
    root: __dirname,
    base: './',
    plugins: [vue()],
    build: {
        outDir: '../../out/renderer',
        emptyOutDir: true,
        target: 'esnext',
        rollupOptions: {
            input: {
                index: path.resolve(__dirname, 'index.html')
            }
        }
    },
    esbuild: {
        target: 'esnext'
    },
    optimizeDeps: {
        esbuildOptions: {
            target: 'esnext'
        }
    }
})
