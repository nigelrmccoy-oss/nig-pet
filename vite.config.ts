import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 800, rollupOptions: { output: { manualChunks: { three: ['three'] } } } }, server: { port: 5194, host: '127.0.0.1', strictPort: true }, test: { environment: 'node', include: ['tests/**/*.test.ts'] } } as never);
