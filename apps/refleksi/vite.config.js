import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { defineConfig } from 'vite';

/** Berkas yang cukup satu salinan: alamat server dan logo milik Ekspedisi Pulau, tekstur milik Djawas Racing, wajah milik City. */
const dari = (app, f) => [f, new URL(`../${app}/public/${f}`, import.meta.url)];
const daftar = new Map([dari('ekspedisi', 'eduverse-config.js'), ...['ikon-64.png', 'ikon-192.png', 'ikon-512.png', 'logo.webp', 'maskot.webp'].map((f) => dari('ekspedisi', `merek/${f}`)), dari('racing', 'tekstur/detail.webp'), dari('racing', 'tekstur/daun.webp'), dari('city', 'warga.webp')]);
const JENIS = { js: 'text/javascript', png: 'image/png', webp: 'image/webp' };
const PUBLIK = new URL('public/', import.meta.url);
const isiPublik = (map = '') => fs.readdirSync(new URL(map, PUBLIK), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? isiPublik(`${map}${f.name}/`) : [map + f.name]));

const bersama = {
  name: 'berkas-bersama',
  configureServer(s) {
    s.middlewares.use((req, res, next) => {
      const url = req.url.split('?')[0];
      const f = [...daftar.keys()].find((x) => url.endsWith(`/${x}`));
      if (!f) return next();
      res.setHeader('content-type', JENIS[f.split('.').pop()]);
      res.end(fs.readFileSync(daftar.get(f)));
    });
  },
  transformIndexHtml: { order: 'post', handler: (html) => html.replace(/(src|href)="\/(merek\/|eduverse-config)/g, '$1="/refleksi/$2') },
  generateBundle() {
    for (const [f, url] of daftar) this.emitFile({ type: 'asset', fileName: f, source: fs.readFileSync(url) });
  },
};
/** sw.js menyimpan semua berkas hasil build di HP, supaya game terbuka tanpa internet. Versinya = sidik isi berkas. */
const offline = {
  name: 'offline',
  enforce: 'post',
  generateBundle(_, bundel) {
    const sidik = createHash('sha256');
    const berkas = new Set();
    // gambar planet ikut terbawa dari modul langit, tetapi tidak dipakai di sini
    for (const [f, x] of Object.entries(bundel).sort(([a], [b]) => (a < b ? -1 : 1))) if (!/assets\/(bumi|jupiter|saturnus)-/.test(f)) berkas.add(f), sidik.update(f).update(x.type === 'chunk' ? x.code : x.source);
    for (const f of isiPublik().sort()) berkas.add(f), sidik.update(f).update(fs.readFileSync(new URL(f, PUBLIK)));
    berkas.delete('index.html');
    const isi = fs.readFileSync(new URL('src/sw.js', import.meta.url), 'utf8');
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: isi.replace("'__VERSI__'", JSON.stringify(sidik.digest('hex').slice(0, 12))).replace("['__BERKAS__']", JSON.stringify(['', ...berkas])) });
  },
};

// Game Offline Djawas EduPlay disajikan di /refleksi/.
export default defineConfig({
  base: '/refleksi/',
  plugins: [bersama, offline],
  server: { port: 5179, host: true, proxy: { '/api': 'http://localhost:3000' } },
  build: { target: 'es2020', chunkSizeWarningLimit: 700, rollupOptions: { output: { manualChunks: { three: ['three'] } } } },
});
