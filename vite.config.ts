import { defineConfig } from 'vite';
export default defineConfig({ base: './', server: { port: 5194, host: '127.0.0.1', strictPort: true }, test: { environment: 'node', include: ['tests/**/*.test.ts'] } } as never);
