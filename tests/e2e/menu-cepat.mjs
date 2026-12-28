/**
 * Menu dashboard tampil seketika dari ingatan halaman, tetapi tidak pernah tertinggal menampilkan data lama.
 *   BASE_URL=… WEB_URL=… TEACHER_EMAIL=… TEACHER_PASSWORD=… node tests/e2e/menu-cepat.mjs
 */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let pw;
try {
  pw = require('playwright');
} catch {
  pw = require('/opt/node22/lib/node_modules/playwright');
}
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const WEB = process.env.WEB_URL ?? BASE;
const tag = Date.now().toString(36).slice(-5).toUpperCase();
const KELAS = `C${tag}`;
let gagal = 0;
const cek = (nama, ok, ket = '') => {
  if (!ok) gagal++;
  console.log(`${ok ? '✓' : '✗'} ${nama}${ok ? '' : ` → ${ket}`}`);
};
const post = async (path, json, token) => {
  const r = await fetch(`${BASE}/api${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(json) });
  if (!r.ok) throw new Error(`${path} ${r.status} ${await r.text()}`);
  return r.json();
};
const { token } = await post('/auth/login', { email: process.env.TEACHER_EMAIL ?? 'guru@sekolah.id', password: process.env.TEACHER_PASSWORD ?? 'rahasia123' });
const tambah = (nama) => post('/siswa/impor', { baris: [{ nama, kelas: KELAS }] }, token);
await tambah(`Ani ${tag}`);

const browser = await pw.chromium.launch({ args: ['--no-sandbox'] });
const ids = [];
try {
  const t = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const galat = [];
  t.on('pageerror', (e) => galat.push(e.message));
  t.on('dialog', (d) => d.accept());
  // server jauh: setiap panggilan ditunda 700 ms
  await t.route('**/api/**', async (r) => {
    await new Promise((x) => setTimeout(x, 700));
    await r.continue().catch(() => undefined);
  });
  await t.addInitScript((x) => sessionStorage.getItem('uji') ?? (sessionStorage.setItem('uji', '1'), localStorage.setItem('eduverse.guru.token', x)), token);
  await t.goto(`${WEB}/guru/`);
  await t.locator('main h1', { hasText: 'Ujian' }).waitFor();
  await t.waitForTimeout(2500);
  const buka = (nama, judul) =>
    t.evaluate(
      async ([nama, judul]) => {
        const t0 = performance.now();
        [...document.querySelectorAll('.menu a')].find((a) => a.textContent === nama).click();
        while (!document.querySelector('main h1')?.textContent.startsWith(judul) && performance.now() - t0 < 8000) await new Promise((r) => setTimeout(r, 5));
        return Math.round(performance.now() - t0);
      },
      [nama, judul],
    );
  for (const [m, j] of [['Bank Soal', 'Bank Soal'], ['Peserta', 'Peserta'], ['Arsip Nilai', 'Arsip'], ['Ujian', 'Ujian']]) {
    const ms = await buka(m, j);
    cek(`${m} tampil tanpa menunggu server (${ms} ms)`, ms < 400, `${ms} ms`);
  }

  // data berubah dari perangkat lain → menyusul sendiri
  await tambah(`Budi ${tag}`);
  await buka('Peserta', 'Peserta');
  const ada = (x, timeout = 5000) => t.locator('main').getByText(x, { exact: true }).waitFor({ timeout }).then(() => true, () => false);
  cek('siswa baru dari perangkat lain muncul sendiri', await ada(`Budi ${tag}`));

  // selagi mengisi formulir, halaman tidak digambar ulang; setelah ditutup baru menyusul
  await buka('Ujian', 'Ujian');
  await tambah(`Caca ${tag}`);
  await buka('Peserta', 'Peserta');
  await t.getByRole('button', { name: 'Tambah siswa', exact: true }).click();
  await t.locator('.modal [data-field=nama]').fill(`Dodi ${tag}`);
  await t.waitForTimeout(1800);
  cek('isian yang sedang diketik tidak hilang', (await t.locator('.modal [data-field=nama]').inputValue().catch(() => '')) === `Dodi ${tag}`);
  await t.locator('.modal [data-field=kelas]').fill(KELAS);
  await t.locator('.modal').getByRole('button', { name: 'Simpan', exact: true }).click();
  await t.locator('.modal').waitFor({ state: 'detached' });
  cek('hasil simpan langsung terlihat', await ada(`Dodi ${tag}`));
  cek('perubahan yang tertunda ikut terlihat', await ada(`Caca ${tag}`));

  // tepat setelah menyimpan, menu lain juga sudah memakai data baru
  await buka('Ujian', 'Ujian');
  await buka('Peserta', 'Peserta');
  cek('data lama tidak muncul lagi', await ada(`Dodi ${tag}`, 1500));

  // beranda: kotak cari membuka Bank Soal, saringan hanya menampilkan ujian yang cocok
  await buka('Ujian', 'Ujian');
  const { items: ujian } = await (await fetch(`${BASE}/api/sessions`, { headers: { authorization: `Bearer ${token}` } })).json();
  const { items: soal } = await (await fetch(`${BASE}/api/questions?pageSize=1`, { headers: { authorization: `Bearer ${token}` } })).json();
  const selesai = ujian.filter((u) => u.status === 'selesai').length;
  if (ujian.length) {
    await t.locator('.pilah button', { hasText: 'Selesai' }).click();
    cek('saringan Selesai hanya menampilkan ujian selesai', (await t.locator('[data-ujian]').count()) === selesai && (await t.locator('[data-ujian] .status:not(.selesai)').count()) === 0);
    await t.locator('.pilah button', { hasText: 'Semua' }).click();
    cek('saringan Semua mengembalikan semuanya', (await t.locator('[data-ujian]').count()) === ujian.length);
  }
  const kata = soal[0]?.topic || 'soal';
  await t.getByRole('searchbox', { name: 'Cari di bank soal' }).fill(kata);
  await t.keyboard.press('Enter');
  await t.locator('main h1', { hasText: 'Bank Soal' }).waitFor();
  cek('kotak cari di beranda mencari di Bank Soal', (await t.locator('main input[type=search]').inputValue()) === kata && (await t.getByText(soal.length ? /soal ditemukan/ : /Tidak ada soal/).waitFor({ timeout: 5000 }).then(() => true, () => false)));

  await t.getByRole('button', { name: 'Keluar', exact: true }).click();
  await t.getByPlaceholder('Minimal 8 karakter').waitFor();
  await t.goto(`${WEB}/guru/#/peserta`);
  await t.waitForTimeout(1500);
  cek('setelah keluar, data siswa tidak bisa dibuka lagi', !(await t.locator('body').innerText()).includes(tag) && t.url().endsWith('#/masuk'), t.url());
  cek('tanpa galat JavaScript', !galat.length, JSON.stringify(galat));
} finally {
  await browser.close();
  // bersihkan siswa uji (token halaman sudah keluar; masuk ulang)
  const lagi = await post('/auth/login', { email: process.env.TEACHER_EMAIL ?? 'guru@sekolah.id', password: process.env.TEACHER_PASSWORD ?? 'rahasia123' });
  const { items } = await (await fetch(`${BASE}/api/siswa`, { headers: { authorization: `Bearer ${lagi.token}` } })).json();
  ids.push(...items.filter((s) => s.className === KELAS).map((s) => s.id));
  if (ids.length) await post('/siswa/hapus', { ids }, lagi.token);
}
console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS');
process.exit(gagal ? 1 : 0);
