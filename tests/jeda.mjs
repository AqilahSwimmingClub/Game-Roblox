/**
 * Jeda guru yang datang pada saat sulit, di keempat game Firebase (Mode Demo). GAME=ekspedisi|tata-surya|racing|city, BASE alamatnya.
 *   racing, city          HP kehilangan sinyal saat guru menekan Mulai lalu Jeda: setelah dilanjutkan siswa tetap ikut bermain
 *   city                  jeda saat jawaban sedang dikirim: soal yang sudah dijawab tidak ditanyakan lagi
 *   ekspedisi, tata-surya jeda saat soal masih dimuat: layar JEDA tetap tampil
 */
import { createRequire } from 'node:module';
let pw;
try {
  pw = createRequire('/opt/node22/lib/node_modules/')('playwright');
} catch {
  pw = await import('playwright');
}
const GAME = process.env.GAME ?? 'city';
const PORT = { ekspedisi: 4180, 'tata-surya': 4181, racing: 4182, city: 4183 }[GAME];
const BASE = process.env.BASE ?? `http://localhost:${PORT}/${GAME}/`;
const W = { ekspedisi: '__ekspedisi', 'tata-surya': '__tatasurya', racing: '__racing', city: '__kota' }[GAME];
let gagal = 0;
const cek = (n, ok, info = '') => {
  if (!ok) gagal++;
  console.log(`${ok ? '✓' : '✗'} ${GAME}: ${n}${ok ? '' : ` → ${JSON.stringify(info)}`}`);
};
const b = await pw.chromium.launch({ ...(process.env.NYATA && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost' } } : {}), args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const s = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, bypassCSP: true });
s.setDefaultTimeout(30_000);
const galat = [];
s.on('pageerror', (e) => galat.push(e.message));
await s.goto(`${BASE}?demo&uji&grafis=rendah`);
await s.click('#coba');
if (GAME === 'city') await s.click('[data-zona=kota]');
if (GAME === 'racing') await s.locator('[data-cup]').first().click();
if (GAME === 'ekspedisi' || GAME === 'tata-surya') await s.locator('[data-karakter="26"]').click({ timeout: 90_000 });
await s.locator('.garasi .tbl.kuning, .pilih-karakter .tbl.kuning').first().click({ timeout: 90_000 });
await s.waitForFunction((w) => window[w]?.main?.meta?.status === 'berjalan', W, { timeout: 90_000 });
const status = (v) => s.evaluate(([w, v]) => { const { sesi } = window[w].main; return sesi.toko.tulis(`${sesi.akar}/meta/status`, v); }, [W, v]);
const main = (f, a) => s.evaluate(`((main, a) => (${f})(main, a))(window.${W}.main, ${JSON.stringify(a ?? null)})`);
const tunggu = (f, ms = 15_000) => s.waitForFunction(`((main) => (${f})(main))(window.${W}.main)`, null, { timeout: ms }).then(() => true, () => false);

if (GAME === 'racing' || GAME === 'city') {
  const siap = GAME === 'city' ? 'main' : 'balap';
  cek('permainan berjalan', await tunggu(`(m) => m.fase === '${siap}'`, 60_000));
  // keadaan HP yang masih di ruang tunggu ketika kabar pertamanya langsung "jeda"
  await main("(m) => { m.fase = 'latihan'; m.meta = { ...m.meta, status: 'lobi' }; }");
  await status('jeda');
  await s.waitForSelector('.tirai.jeda');
  await status('berjalan');
  cek('kabar Mulai yang terlewat: siswa tetap ikut bermain setelah jeda', await tunggu(`(m) => m.fase === '${siap}'`), await main('(m) => m.fase'));
} else {
  cek('soal termuat', await tunggu('(m) => !!m.misi', 60_000));
  await main(`(m) => {
    m.misi.buang?.(); m.misi = null; m.semua = null;
    m.asliBaca = m.sesi.toko.baca.bind(m.sesi.toko);
    m.sesi.toko.baca = async (p) => { if (p.endsWith('/soal')) { m.memuat = true; await new Promise((r) => (m.lepas = r)); } return m.asliBaca(p); };
    m.sesi.toko.tulis(m.sesi.akar + '/meta/uji', 1);
  }`);
  await tunggu('(m) => m.memuat');
  await status('jeda');
  await s.waitForSelector('.tirai.jeda');
  await main('(m) => void m.lepas()');
  cek('soal tetap terpasang', await tunggu('(m) => !!m.misi'));
  await s.waitForTimeout(400);
  cek('layar JEDA tetap tampil selama dijeda', await s.locator('.tirai.jeda').count() === 1);
  await status('berjalan');
  await s.waitForSelector('.tirai.jeda', { state: 'detached' });
  cek('setelah dilanjutkan bisa bermain lagi', await main('(m) => m.boleh'));
}
if (GAME === 'city') {
  const { keTujuan } = await import('./city/alat.mjs');
  await keTujuan(s);
  const id = await main('(m) => m.kuis.id');
  await main(`(m) => { const asli = m.sesi.jawab.bind(m.sesi); m.sesi.jawab = async (...a) => { await new Promise((r) => (m.lepas = r)); return asli(...a); }; }`);
  await s.locator('.kuis .pilihan, .kuis .bs').first().click();
  for (const x of await s.locator('.kuis .pernyataan').all()) await x.locator('.bs').first().click();
  await s.click('.kuis footer .tbl.kuning');
  await tunggu('(m) => !!m.lepas');
  await status('jeda');
  await s.waitForSelector('.kuis', { state: 'detached' });
  await main('(m) => void m.lepas()');
  await tunggu(`(m) => typeof m.jawab['${id}']?.h1 === 'boolean'`);
  await status('berjalan');
  cek('misi berikutnya datang', await tunggu('(m) => !!m.misi || !!m.kuis'));
  cek('soal yang sudah dijawab tidak ditanyakan lagi', (await main('(m) => m.kuis?.id ?? null')) !== id);
  cek('siswa bisa bergerak lagi', await tunggu("(m) => m.kota.mode === 'main'", 5000), await main('(m) => m.kota.mode'));
}
cek('tanpa galat', !galat.length, galat);
await b.close();
process.exit(gagal ? 1 : 0);
