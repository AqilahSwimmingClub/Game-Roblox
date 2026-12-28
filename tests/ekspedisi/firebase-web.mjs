/**
 * Guru dan dua siswa di tiga browser terpisah lewat Firebase (emulator), seperti di kelas.
 * Butuh emulator (lihat firebase.mjs) dan halaman di BASE (bawaan http://localhost:4180/ekspedisi/).
 * NYATA=1: pakai firebase-config.js yang terpasang (proyek sungguhan) alih-alih emulator; datanya dihapus di akhir.
 */
import { createRequire } from 'node:module';
let pw;
try {
  pw = createRequire('/opt/node22/lib/node_modules/')('playwright');
} catch {
  pw = await import('playwright');
}
const BASE = process.env.BASE ?? 'http://localhost:4180/ekspedisi/';
const KONFIG = `window.EKSPEDISI_FIREBASE=${JSON.stringify({ apiKey: 'demo', projectId: 'demo-ekspedisi', databaseURL: 'http://127.0.0.1:9000?ns=demo-ekspedisi-default-rtdb', emulator: { host: '127.0.0.1', auth: 9099, database: 9000 } })}`;
let gagal = 0;
const cek = (n, ok, info = '') => {
  if (!ok) gagal++;
  console.log(`${ok ? '✓' : '✗'} ${n}${ok ? '' : ` → ${JSON.stringify(info)}`}`);
};
const b = await pw.chromium.launch({ ...(process.env.NYATA && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost' } } : {}), args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const galat = [];
const buka = async (nama, lebar, tinggi) => {
  const c = await b.newContext({ viewport: { width: lebar, height: tinggi }, hasTouch: true });
  c.setDefaultTimeout(15_000);
  if (!process.env.NYATA) await c.route('**/firebase-config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: KONFIG }));
  const p = await c.newPage();
  if (process.env.DEBUG) p.on('console', (m) => console.log(nama, m.text().slice(0, 400)));
  p.on('pageerror', (e) => galat.push(`${nama}: ${e.message}`));
  return p;
};
const g = await buka('guru', 1100, 760);
await g.goto(`${BASE}guru.html?mandiri#soal`);
await g.getByRole('button', { name: 'Pakai 10 soal contoh' }).click();
await g.getByRole('button', { name: 'Mainkan' }).click();
await g.selectOption('[data-field=ulang]', '0');
await g.getByRole('button', { name: 'Buat sesi' }).click();
const kode = (await g.textContent('#kode')).trim();
cek('sesi dibuat di Firebase', /^[A-Z2-9]{6}$/.test(kode));
cek('tombol siswa simulasi tidak ada di kelas sungguhan', (await g.getByText('siswa simulasi').count()) === 0);

const masuk = async (nama, absen) => {
  const s = await buka(nama, 640, 320);
  await s.goto(`${BASE}?kode=${kode.toLowerCase()}&uji&grafis=rendah`);
  await s.fill('#nama', nama);
  await s.fill('#absen', String(absen));
  await s.getByRole('button', { name: 'MASUK', exact: true }).click();
  return s;
};
const pilih = async (s, k) => {
  await s.locator(`[data-karakter="${k}"]`).click();
  await s.getByRole('button', { name: 'MAIN', exact: true }).click();
  return s;
};
const [a, c] = await Promise.all([masuk('Ayu', 1).then((s) => pilih(s, 24)), masuk('Bima', 2).then((s) => pilih(s, 4))]);
const siap = (s, f) => s.waitForFunction(f, null, { timeout: 15_000 });
await Promise.all([a, c].map((s) => siap(s, () => window.__ekspedisi?.main?.meta)));
const d = await masuk('Cici', 1);
await d.waitForFunction(() => /sudah dipakai/.test(document.querySelector('.galat').textContent));
cek('nomor absen kembar ditolak dengan pesan', true);
await d.close();
await g.waitForFunction(() => document.querySelector('#jumlah').textContent.startsWith('2 siswa'));
await g.getByRole('button', { name: 'Mulai permainan' }).click();
await Promise.all([a, c].map((s) => siap(s, () => window.__ekspedisi.main.misi)));
await a.evaluate(() => __ekspedisi.main.pemain.pindah(12, 70));
cek('gerak Ayu terlihat di HP Bima', await siap(c, () => [...__ekspedisi.mesin.rombongan.orang.values()].some((o) => o.nama === 'Ayu' && Math.hypot(o.x - 12, o.z - 70) < 1)).then(() => true, () => false));
await a.evaluate(() => {
  const m = __ekspedisi.main;
  m.pemain.alat = m.saya.alat = true;
  m.pemain.pindah(20, 150);
  m.kendali.turun = true;
});
cek('Ayu menyelam terlihat di kedalaman yang sama di HP Bima', await siap(c, () => [...__ekspedisi.mesin.rombongan.orang.values()].some((o) => o.nama === 'Ayu' && o.gerak === 's' && o.y < -3)).then(() => true, () => false));
await a.evaluate(() => (__ekspedisi.main.kendali.turun = false));
const main = async (s, no, huruf) => {
  await s.evaluate((n) => {
    const m = __ekspedisi.main;
    const t = m.misi.daftar.find((x) => x.no === n);
    m.pemain.alat ||= t.zona === 'laut';
    m.pemain.pindah(t.x + 1.8, t.z + 0.6);
    m.kendali.turun = t.zona === 'laut'; // peti di dasar laguna: menyelam dulu
  }, no);
  await s.waitForSelector('.periksa:not([hidden])');
  await s.evaluate(() => (__ekspedisi.main.kendali.turun = false));
  await s.locator('.periksa').dispatchEvent('click');
  await s.locator(`.pilihan[data-huruf=${huruf}]`).click();
  await s.getByRole('button', { name: 'JAWAB' }).click();
  await s.waitForSelector('.hasil');
  const t = await s.textContent('.hasil');
  await s.getByRole('button', { name: 'LANJUT MENJELAJAH' }).click();
  return t;
};
const [ta] = await Promise.all([
  (async () => {
    await main(a, 1, 'B');
    await main(a, 2, 'C');
    return main(a, 3, 'B');
  })(),
  main(c, 1, 'A').then((t) => cek('jawaban salah langsung selesai (tanpa ulang)', /Belum tepat/.test(t) && /Lumba-lumba/.test(t), t)),
]);
cek('tiga benar beruntun memberi bonus', /Bonus \+5 poin/.test(ta), ta);
await g.waitForFunction(() => /Ayu/.test(document.querySelector('#peringkat li')?.textContent) && document.querySelector('#peringkat .nilai').textContent === '35');
cek('peringkat guru: Ayu 35 poin', true);
await a.reload();
if (process.env.DEBUG) await a.waitForTimeout(5000).then(async () => console.log(await a.evaluate(() => JSON.stringify([sessionStorage, window.__ekspedisi?.main?.meta, document.querySelector('#app').innerText, document.querySelector('.galat')?.textContent]))));
await siap(a, () => window.__ekspedisi?.main?.misi && document.querySelector('#skor')?.textContent === '35');
cek('HP Ayu dimuat ulang: masuk lagi otomatis, skor tetap', true);
cek('aturan Firebase menerima karakter; Bima melihat karakter Ayu', await c.waitForFunction(() => [...__ekspedisi.mesin.rombongan.orang.values()].some((o) => o.nama === 'Ayu' && o.karakter === 24), null, { timeout: 15000 }).then(() => true, () => false));
await c.context().setOffline(true);
await g.getByRole('button', { name: 'Akhiri sesi' }).click();
await g.getByRole('button', { name: 'Akhiri', exact: true }).click();
await a.waitForSelector('.akhir', { timeout: 20_000 });
cek('podium di HP siswa', /Ayu/.test(await a.textContent('.kartu-juara.j1')));
await c.context().setOffline(false);
cek('tanpa galat JavaScript', !galat.length, galat);
if (process.env.NYATA) {
  console.log('kode', kode);
  await g.getByRole('button', { name: 'Tutup' }).click();
  await g.getByRole('button', { name: 'Sesi baru' }).click();
  await g.waitForTimeout(2500);
}
await b.close();
console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS');
process.exit(gagal ? 1 : 0);
