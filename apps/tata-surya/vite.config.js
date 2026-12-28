import fs from 'node:fs';
import { defineConfig } from 'vite';

/** Pengaturan Firebase, alamat server, dan logo cukup satu salinan: milik Ekspedisi Pulau. */
const BERSAMA = new URL('../ekspedisi/public/', import.meta.url);
const daftar = ['firebase-config.js', 'eduverse-config.js', ...fs.readdirSync(new URL('merek/', BERSAMA)).map((f) => `merek/${f}`)];
const bersama = {
  name: 'berkas-bersama',
  configureServer(s) {
    s.middlewares.use((req, res, next) => {
      const f = daftar.find((x) => req.url.split('?')[0].endsWith(`/${x}`));
      if (!f) return next();
      res.setHeader('content-type', { js: 'text/javascript', png: 'image/png', webp: 'image/webp' }[f.split('.').pop()] ?? 'application/octet-stream');
      res.end(fs.readFileSync(new URL(f, BERSAMA)));
    });
  },
  // berkasnya tidak ada di folder public sendiri, jadi Vite tidak menambahkan awalan alamatnya
  transformIndexHtml: { order: 'post', handler: (html) => html.replace(/(src|href)="\/(merek\/|firebase-config|eduverse-config)/g, '$1="/tata-surya/$2') },
  generateBundle() {
    for (const f of daftar) this.emitFile({ type: 'asset', fileName: f, source: fs.readFileSync(new URL(f, BERSAMA)) });
  },
};

// Jelajah Tata Surya disajikan di /tata-surya/ (siswa) dan /tata-surya/guru.html (guru).
export default defineConfig({
  base: '/tata-surya/',
  plugins: [bersama],
  server: { port: 5176, host: true, proxy: { '/api': 'http://localhost:3000' } },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 700,
    rollupOptions: { input: { siswa: 'index.html', guru: 'guru.html' }, output: { manualChunks: { three: ['three'] } } },
  },
});
