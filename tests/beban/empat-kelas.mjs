/**
 * Uji beban tiga game Firebase bersamaan: Ekspedisi Pulau + Jelajah Tata Surya (satu proyek) dan Djawas Racing (proyek sendiri), masing-masing satu kelas penuh.
 * Kelas keempat (EDUVERSE) dijalankan bersamaan lewat workflow "Uji Beban 33 Siswa".
 *   node tests/beban/empat-kelas.mjs            → proyek Firebase sungguhan; sesi dan akun ujinya dihapus di akhir
 *   EMULATOR=1 node tests/beban/empat-kelas.mjs → emulator lokal
 * Variabel: SISWA (33), DETIK (240), SOAL (12), GAME (dipisah koma), OUT (simpan JSON).
 * Firebase membatasi ± 100 akun baru per jam dari satu alamat internet untuk tiap proyek: satu kali jalan memakai 68 di proyek pertama.
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
let pw;
try {
  pw = createRequire('/opt/node22/lib/node_modules/')('playwright');
} catch {
  pw = await import('playwright');
}
const sini = path.dirname(fileURLToPath(import.meta.url));
const akar = path.join(sini, '../..');
const { SISWA = 33, DETIK = 240, SOAL = 12, GAME = 'ekspedisi,tata-surya,racing' } = process.env;
const config = (g) => {
  if (process.env.EMULATOR) return { apiKey: 'demo', projectId: 'demo-ekspedisi', databaseURL: 'http://127.0.0.1:9000?ns=demo-ekspedisi-default-rtdb', emulator: { host: '127.0.0.1', auth: 9099, database: 9000 } };
  const w = {};
  vm.runInNewContext(fs.readFileSync(path.join(akar, `apps/${g === 'racing' ? 'racing' : 'ekspedisi'}/public/firebase-config.js`), 'utf8'), { window: w });
  return w.EKSPEDISI_FIREBASE;
};
const keluar = path.join(akar, 'node_modules/.uji-beban');
await build({ root: path.join(akar, 'apps/ekspedisi'), configFile: false, logLevel: 'error', publicDir: false, build: { outDir: keluar, emptyOutDir: true, target: 'es2022', lib: { entry: path.join(sini, 'kelas.js'), formats: ['es'], fileName: () => 'kelas.js' } } });
const server = http.createServer((q, r) => (q.url === '/kelas.js' ? r.setHeader('content-type', 'text/javascript').end(fs.readFileSync(path.join(keluar, 'kelas.js'))) : r.setHeader('content-type', 'text/html').end('<script type="module" src="/kelas.js"></script>')));
await new Promise((r) => server.listen(0, r));
const alamat = `http://localhost:${server.address().port}/`;

const proxy = !process.env.EMULATOR && process.env.HTTPS_PROXY;
const kelas = GAME.split(',');
let gagal = 0;
const cek = (n, ok, info = '') => {
  if (!ok) gagal++;
  console.log(`${ok ? '✓' : '✗'} ${n}${ok ? '' : ` → ${JSON.stringify(info)}`}`);
};
// satu browser per kelas supaya tiap kelas memakai inti prosesornya sendiri
const buka = await Promise.all(kelas.map(async (g) => {
  const b = await pw.chromium.launch(proxy ? { proxy: { server: proxy, bypass: 'localhost,127.0.0.1' } } : {});
  const p = await b.newPage();
  await p.addInitScript(() => {
    const s = (window.__sambung = { buka: 0, puncak: 0, diterima: 0 });
    const Asli = window.WebSocket;
    window.WebSocket = class extends Asli {
      constructor(...a) {
        super(...a);
        let jadi = false;
        this.addEventListener('open', () => ((jadi = true), (s.puncak = Math.max(s.puncak, ++s.buka))));
        this.addEventListener('close', () => jadi && s.buka--);
        this.addEventListener('message', (e) => (s.diterima += e.data.length));
      }
    };
  });
  await p.goto(alamat);
  await p.waitForFunction(() => window.siapkan);
  return { g, b, p };
}));
const semua = (f) => Promise.all(buka.map(f));
const hasil = {};
try {
  const siap = await semua(({ g, p }) => p.evaluate((o) => siapkan(o), { config: config(g), game: g, n: +SISWA, soal: +SOAL, sebar: 25_000 }));
  siap.forEach((s, i) => cek(`${kelas[i]}: ${SISWA} siswa masuk (p95 ${s.masukP95} ms)`, s.masuk === +SISWA, s));
  console.log('MULAI', new Date().toISOString());
  const main = await semua(({ p }) => p.evaluate((o) => mainkan(o), { detik: +DETIK }));
  console.log('SELESAI', new Date().toISOString());
  main.forEach((m, i) => {
    const g = kelas[i];
    hasil[g] = { ...siap[i], ...m };
    console.log('  ', g, JSON.stringify(m));
    cek(`${g}: semua tetap tersambung`, m.hadir === +SISWA && m.papanLengkapDiHp === +SISWA, m);
    cek(`${g}: semua jawaban tercatat`, m.jawaban === SISWA * SOAL && !m.galatJawab.length, m);
    cek(`${g}: nilai di tablet guru cocok untuk semua siswa`, m.nilaiSalah === 0, m.nilaiSalah);
    cek(`${g}: tidak ada soal kelas lain`, m.soalKelasLain === 0, m.soalKelasLain);
    cek(`${g}: semua HP menerima akhir permainan`, m.menerimaAkhir === +SISWA, m.menerimaAkhir);
  });
} finally {
  console.log('akun uji dihapus:', (await semua(({ p }) => p.evaluate(() => bersihkan()).catch((e) => e.message))).join(', '));
  await semua(({ b }) => b.close());
  server.close();
}
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(hasil, null, 2));
console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS');
process.exit(gagal ? 1 : 0);
