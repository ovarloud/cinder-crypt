import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    host: false,
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    sourcemap: false,
  },
  test: {
    environment: 'node',
    globals: true,
    include: ['src/**/*.test.ts'],
  },
});
