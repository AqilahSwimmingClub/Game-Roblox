/** Alat bersama uji browser Djawas Racing. BASE bawaan http://localhost:4182/racing/ (npx vite preview --port 4182). */
import { createRequire } from 'node:module';
import fs from 'node:fs';
let pw;
try {
  pw = createRequire('/opt/node22/lib/node_modules/')('playwright');
} catch {
  pw = await import('playwright');
}
export const BASE = process.env.BASE ?? 'http://localhost:4182/racing/';
const FOTO = process.env.FOTO;
if (FOTO) fs.mkdirSync(FOTO, { recursive: true });
let gagal = 0;
export const cek = (n, ok, info = '') => {
  if (!ok) gagal++;
  console.log(`${ok ? '✓' : '✗'} ${n}${ok ? '' : ` → ${JSON.stringify(info)}`}`);
};
export const galat = [];
export const b = await pw.chromium.launch({ ...(process.env.NYATA && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost' } } : {}), args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
export const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
ctx.setDefaultTimeout(15_000);
export const halaman = async (nama, ukuran) => {
  const p = await ctx.newPage();
  await p.setViewportSize(ukuran);
  p.on('pageerror', (e) => galat.push(`${nama}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && galat.push(`${nama}: ${m.text()}`));
  return p;
};
export const foto = (p, n) => (FOTO ? p.screenshot({ path: `${FOTO}/${n}.png` }).catch(() => {}) : null);
/** Simpan paket soal (12 soal: jawaban selalu B) lewat tempel teks. */
export const siapkanSoal = async (g, n, nama = 'Balap') => {
  await g.goto(`${BASE}guru.html?demo#soal`);
  await g.getByRole('button', { name: 'Tambah paket soal' }).click();
  await g.getByRole('tab', { name: 'Tempel teks' }).click();
  await g.fill('[data-field=nama]', nama);
  await g.fill('[data-field=tempel]', Array.from({ length: n }, (_, i) => `${i + 1}. Soal nomor ${i + 1}: ${i} + 1 = ....\nA. ${i}\nB. ${i + 1}\nC. ${i + 2}\nD. ${i + 3}\nKunci: B`).join('\n\n'));
  await g.getByRole('button', { name: 'Periksa soal' }).click();
  await g.waitForSelector(`text=${n} soal siap`);
  await g.getByRole('button', { name: 'Simpan paket' }).click();
  await g.locator('.baris', { hasText: nama }).getByRole('button', { name: 'Mainkan' }).click();
};
/** Masuk dari tautan guru sampai garis start (pemanasan). */
export const masuk = async (alamat, nama, absen, pembalap, { tim, ukuran = { width: 844, height: 390 } } = {}) => {
  const s = await halaman(nama, ukuran);
  await s.goto(`${alamat}&uji&grafis=rendah`);
  await s.fill('#nama', nama);
  await s.fill('#absen', String(absen));
  if (tim) await s.getByRole('radio', { name: tim }).click();
  await s.getByRole('button', { name: 'MASUK', exact: true }).click();
  await s.locator(`[data-pembalap="${pembalap}"]`).click({ timeout: 40_000 });
  await foto(s, `garasi-${nama}`);
  await s.getByRole('button', { name: 'BALAPAN', exact: true }).click();
  await fase(s, 'latihan');
  return s;
};
export const fase = (s, f) => s.waitForFunction((x) => window.__racing?.main?.fase === x, f, { timeout: 40_000 });
/** Taruh kart tepat sebelum baris kotak berikutnya supaya menabraknya. */
export const keKotak = async (s) => {
  await s.evaluate(async () => {
    const b = __racing.main.balap;
    const k = b.L.benda.kotak.find((x) => !((b.pecah.get(`${x.no}:1`) ?? -99) > b.t - 3));
    b.loncat(Math.floor(b.k.d / b.L.panjang) * b.L.panjang + k.d - 14, { l: (1 - (k.jumlah - 1) / 2) * 3.3, v: 26, kena: 0 });
    b.efek.aman = 9;
  });
  await s.waitForSelector('.kuis');
};
export const jawab = async (s, h) => {
  await s.locator(`.kuis .pilihan[data-huruf=${h}]`).click();
  await s.locator('.kuis').getByRole('button', { name: 'JAWAB' }).click();
  await s.waitForSelector('.kuis', { state: 'detached' });
};
/** Loncat ke depan garis finis arena ini, lalu tunggu arena berikutnya (atau Babak Ekstra / selesai). */
export const finis = async (s) => {
  await s.evaluate(() => {
    const b = __racing.main.balap;
    b.loncat(b.total - 12, { v: 26 });
  });
  await s.waitForFunction(() => __racing.main.fase !== 'balap');
};
export const akhiri = async () => {
  cek('tanpa galat JavaScript', !galat.length, galat);
  await b.close();
  console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS');
  process.exit(gagal ? 1 : 0);
};
