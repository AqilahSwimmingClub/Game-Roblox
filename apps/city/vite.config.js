import fs from 'node:fs';
import { defineConfig } from 'vite';

/** Berkas yang cukup satu salinan: alamat server dan logo milik Ekspedisi Pulau, tekstur dan gambar karakter milik Djawas Racing. */
const EKSPEDISI = new URL('../ekspedisi/public/', import.meta.url);
const RACING = new URL('../racing/public/', import.meta.url);
const isi = (dasar, map) => fs.readdirSync(new URL(map, dasar)).map((f) => [`${map}${f}`, new URL(map + f, dasar)]);
const daftar = new Map([['eduverse-config.js', new URL('eduverse-config.js', EKSPEDISI)], ...isi(EKSPEDISI, 'merek/'), ...isi(RACING, 'tekstur/'), ['pembalap.webp', new URL('pembalap.webp', RACING)]]);
const JENIS = { js: 'text/javascript', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg' };
const bersama = {
  name: 'berkas-bersama',
  configureServer(s) {
    s.middlewares.use((req, res, next) => {
      const url = req.url.split('?')[0];
      const f = [...daftar.keys()].find((x) => url.endsWith(`/${x}`));
      if (!f) return next();
      res.setHeader('content-type', JENIS[f.split('.').pop()] ?? 'application/octet-stream');
      res.end(fs.readFileSync(daftar.get(f)));
    });
  },
  // berkasnya tidak ada di folder public sendiri, jadi Vite tidak menambahkan awalan alamatnya
  transformIndexHtml: { order: 'post', handler: (html) => html.replace(/(src|href)="\/(merek\/|eduverse-config)/g, '$1="/city/$2') },
  generateBundle() {
    for (const [f, url] of daftar) this.emitFile({ type: 'asset', fileName: f, source: fs.readFileSync(url) });
  },
};

// Djawas City Explorer disajikan di /city/ (siswa) dan /city/guru.html (guru).
export default defineConfig({
  base: '/city/',
  plugins: [bersama],
  server: { port: 5178, host: true, proxy: { '/api': 'http://localhost:3000' } },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 700,
    rollupOptions: { input: { siswa: 'index.html', guru: 'guru.html' }, output: { manualChunks: { three: ['three'] } } },
  },
});
