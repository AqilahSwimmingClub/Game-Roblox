import { defineConfig } from 'vite';

// Ekspedisi Pulau disajikan di /ekspedisi/ (siswa) dan /ekspedisi/guru.html (guru).
export default defineConfig({
  base: '/ekspedisi/',
  server: { port: 5175, host: true, proxy: { '/api': 'http://localhost:3000' } },
  build: {
    target: 'es2020',
    rollupOptions: { input: { siswa: 'index.html', guru: 'guru.html' }, output: { manualChunks: { three: ['three'] } } },
  },
});
