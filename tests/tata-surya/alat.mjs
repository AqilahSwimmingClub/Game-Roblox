/** Alat bersama uji browser Jelajah Tata Surya. BASE bawaan http://localhost:4181/tata-surya/ (npx vite preview --port 4181). */
import { createRequire } from 'node:module';
import fs from 'node:fs';
let pw;
try {
  pw = createRequire('/opt/node22/lib/node_modules/')('playwright');
} catch {
  pw = await import('playwright');
}
export const BASE = process.env.BASE ?? 'http://localhost:4181/tata-surya/';
const FOTO = process.env.FOTO;
if (FOTO) fs.mkdirSync(FOTO, { recursive: true });
let gagal = 0;
export const cek = (n, ok, info = '') => {
  if (!ok) gagal++;
  console.log(`${ok ? '✓' : '✗'} ${n}${ok ? '' : ` → ${JSON.stringify(info)}`}`);
};
export const galat = [];
export const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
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
export const siapkanSoal = async (g, n, nama = 'Tata Surya') => {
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
export const keMisi = async (s, no) => {
  await s.evaluate((n) => {
    const m = __tatasurya.main;
    const t = m.misi.daftar.find((x) => x.no === n);
    m.pemain.pindah(t.x + Math.sin(t.arah) * 2, t.z + Math.cos(t.arah) * 2, t.arah + Math.PI);
  }, no);
  await s.waitForSelector('.periksa.kuning:not([hidden])');
  await s.waitForTimeout(500);
  await s.locator('.periksa.kuning').dispatchEvent('click');
  await s.waitForSelector('.kuis');
};
export const jawab = async (s, h) => {
  await s.locator(`.pilihan[data-huruf=${h}]`).click();
  await s.getByRole('button', { name: 'JAWAB' }).click();
};
export const lanjut = (s) => s.getByRole('button', { name: 'LANJUT MENJELAJAH' }).click();
/** Masuk roket dan terbang; menunggu sampai mendarat. */
export const terbang = async (s, planet, saat = async () => {}) => {
  await s.evaluate(() => __tatasurya.main.pemain.pindah(0, -19));
  await s.waitForSelector('.periksa.hijau:not([hidden])');
  await s.locator('.periksa.hijau').dispatchEvent('click');
  await s.waitForSelector('.peta-bintang');
  await saat('peta');
  await s.locator(`.kartu-planet[data-planet=${planet}]`).click();
  await s.waitForTimeout(1500);
  await saat('naik');
  await s.waitForFunction(() => __tatasurya.main.warp?.diTerowongan, null, { timeout: 40000 });
  await s.waitForTimeout(700);
  await saat('warp');
  await s.waitForSelector('.tiba', { timeout: 40000 });
  await s.waitForTimeout(1800);
  await saat('tiba');
  await s.waitForFunction(() => !__tatasurya.main.warp, null, { timeout: 40000 });
};
export const akhiri = async () => {
  cek('tanpa galat JavaScript', !galat.length, galat);
  await b.close();
  console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS');
  process.exit(gagal ? 1 : 0);
};
