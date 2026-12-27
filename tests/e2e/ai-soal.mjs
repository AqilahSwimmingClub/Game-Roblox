/**
 * Uji "Buat soal dengan AI" lewat layar guru (alur sama dengan aplikasi CBT): isi kebutuhan → salin perintah / templat Word
 * → masukkan jawaban AI → gambar digambar otomatis → ilustrasi dilukis (pelukis dipalsukan) → simpan ke bank.
 * Variabel: BASE_URL, WEB_URL, TEACHER_REGISTRATION_CODE, SHOTS (opsional).
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const WEB = process.env.WEB_URL ?? BASE;
const SHOTS = process.env.SHOTS ?? '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let gagal = 0;
const must = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
const step = async (name, fn) => {
  try {
    await fn();
    console.log(`  ✔ ${name}`);
  } catch (e) {
    gagal++;
    console.log(`  ✘ ${name}: ${String(e.message).split('\n').slice(0, 3).join(' ')}`);
  }
};
const JAWABAN = `Tentu, ini soalnya:
\`\`\`
=== MULAI SOAL ===
1. Lihat gambar. Sudut apakah itu?
[gambar: sudut; besar=60; titik=A,B,C]
A. lancip
B. siku-siku
C. tumpul
D. lurus
Kunci: A
Pembahasan: Besarnya kurang dari 90°.

2. Jam mana yang menunjukkan pukul 3?
A. [gambar: jam; pukul=03.00]
B. [gambar: jam; pukul=04.00]
C. [gambar: jam; pukul=06.00]
D. [gambar: jam; pukul=09.00]
Kunci: A

Bacaan untuk soal nomor 3-4
Ani pergi ke pasar. Ia membeli jeruk.
[ilustrasi: Ani membeli jeruk di pasar | A girl buys oranges at the market]

3. Ke mana Ani pergi?
A. pasar
B. sawah
Kunci: A

4. Apa yang dibeli Ani?
A. apel
B. jeruk
Kunci: B

5. Rumah adat apakah itu?
[foto: rumah gadang Sumatera Barat]
A. gadang
B. joglo
Kunci: A
=== SELESAI SOAL ===
\`\`\``;
let browser;
try {
  console.log(`EDUVERSE uji Buat soal dengan AI → frontend ${WEB} · backend ${BASE}`);
  const email = `guru-ai-${Date.now()}@sekolah.id`;
  const call = async (path, body, token) => {
    const r = await fetch(`${BASE}/api${path}`, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  await call('/auth/register', { email, password: 'ai-pass-123', name: 'Bu AI', registrationCode: process.env.TEACHER_REGISTRATION_CODE || undefined });
  const { token } = (await call('/auth/login', { email, password: 'ai-pass-123' })).body;
  await step('Ilustrasi hanya untuk guru yang masuk, dan jujur bila belum diaktifkan', async () => {
    must((await call('/questions/gambar-ai', { isi: 'kucing' })).status === 401, 'tanpa login');
    if (!(await call('/questions/gambar-ai', null, token)).body.aktif) must((await call('/questions/gambar-ai', { isi: 'kucing' }, token)).status === 503, 'harus 503');
  });

  browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 }, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Pelukis ilustrasi dipalsukan: uji tidak memanggil layanan luar
  let dilukis = [];
  await page.route('**/api/questions/gambar-ai', async (route) => {
    const headers = { 'access-control-allow-origin': WEB, 'access-control-allow-credentials': 'true', 'access-control-allow-headers': '*, authorization, content-type' };
    if (route.request().method() === 'GET') return route.fulfill({ json: { aktif: true }, headers });
    if (route.request().method() !== 'POST') return route.fulfill({ status: 204, headers });
    dilukis.push(route.request().postDataJSON());
    await new Promise((r) => setTimeout(r, 400));
    const gambar = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = '#ffa94d';
      g.fillRect(0, 0, 256, 256);
      return c.toDataURL('image/jpeg');
    });
    return route.fulfill({ json: { gambar }, headers });
  });
  await page.goto(`${WEB}/guru/#/masuk`);
  await page.getByPlaceholder('nama@sekolah.sch.id').fill(email);
  await page.getByPlaceholder('Minimal 8 karakter').fill('ai-pass-123');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await page.getByRole('heading', { name: 'Ujian', exact: true }).waitFor({ timeout: 15000 });
  await page.goto(`${WEB}/guru/#/soal`);
  await page.getByRole('button', { name: 'Buat dengan AI' }).click();
  const m = page.locator('.modal');
  const f = (n) => m.locator(`[data-field=${n}]`);

  await step('Isi kebutuhan → perintah lengkap tersalin; tanpa mapel/kelas/materi ditolak', async () => {
    await m.getByRole('button', { name: 'Salin perintah' }).click();
    await page.getByText('Isi mata pelajaran dahulu').waitFor();
    await f('subject').selectOption('Matematika');
    await f('grade').selectOption('2');
    await f('materi').fill('Mengenal sudut dan jam');
    await f('count').fill('5');
    await f('level').selectOption('mudah');
    await m.getByRole('button', { name: 'Salin perintah' }).click();
    await m.getByText('Perintah tersalin').waitFor();
    const p = await page.evaluate(() => navigator.clipboard.readText());
    for (const t of ['Buatkan 5 soal pilihan ganda', 'Kelas: 2', 'Materi: Mengenal sudut dan jam', 'Tingkat kesulitan: mudah', 'paling banyak 8 kata', '[gambar: jam', 'CARA 1, ilustrasi', '=== SELESAI SOAL ===']) must(p.includes(t), `perintah tanpa "${t}"`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/ai1-isi.png` });
    await f('images').uncheck();
    must(!(await f('prompt').inputValue()).includes('[gambar:'), 'gambar tetap diminta');
    await f('images').check();
  });
  await step('Templat Word untuk AI terunduh', async () => {
    const [d] = await Promise.all([page.waitForEvent('download'), m.getByRole('button', { name: 'Unduh templat Word' }).click()]);
    must(d.suggestedFilename().endsWith('.docx') && fs.statSync(await d.path()).size > 1500, d.suggestedFilename());
  });
  await step('Tempel jawaban AI → sudut & jam digambar tepat, bacaan dilukis sekali untuk dua soal, foto diberi tombol cari', async () => {
    await f('paste').fill(JAWABAN);
    await m.getByRole('button', { name: 'Periksa soal' }).click();
    await m.getByText('5 siap disimpan').waitFor({ timeout: 15000 });
    await m.getByText('Sedang membuat gambar').first().waitFor({ timeout: 3000 });
    must(await m.getByRole('button', { name: 'Simpan 5 soal' }).isDisabled(), 'bisa disimpan sebelum gambarnya jadi');
    await page.waitForFunction(() => ![...document.querySelectorAll('.modal button')].find((b) => /Simpan 5 soal/.test(b.textContent)).disabled, null, { timeout: 10000 });
    must(dilukis.length === 1 && dilukis[0].inggris === 'A girl buys oranges at the market', dilukis);
    must((await m.locator('.kartu-soal img[alt="Gambar soal"]').count()) === 3, 'gambar soal bukan 3');
    must((await m.locator('.kartu-soal').nth(1).locator('img').count()) === 4, 'gambar jam bukan 4');
    const foto = m.locator('.kartu-soal').nth(4);
    must((await foto.innerText()).includes('Perlu gambar: rumah gadang'), 'pengingat foto');
    must((await foto.getByRole('link', { name: 'Cari foto' }).getAttribute('href')).includes('rumah%20gadang'), 'tautan cari foto');
    await page.waitForTimeout(500);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/ai2-periksa.png` });
    if (SHOTS) await m.locator('.daftar-kartu').screenshot({ path: `${SHOTS}/ai3-kartu.png` });
  });
  await step('Tersimpan ke bank beserta gambarnya', async () => {
    await m.getByRole('button', { name: 'Simpan 5 soal' }).click();
    await page.getByRole('heading', { name: 'Mengenal sudut dan jam' }).waitFor({ timeout: 15000 });
    const items = (await call('/questions?limit=50', null, token)).body.items;
    must(items.length === 5, `${items.length} soal`);
    must(items.every((q) => q.difficulty === 'mudah'), 'tingkat tidak ikut tersimpan');
    must(!items.some((q) => /gambar:|\[|perlu gambar/i.test(q.prompt + (q.stimulus ?? ''))), 'sisa perintah gambar di soal');
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/ai4-paket.png` });
  });
  await step('Berkas teks dari AI langsung diperiksa tanpa menempel', async () => {
    await page.getByRole('button', { name: 'Buat dengan AI' }).first().click();
    await f('grade').selectOption('2').catch(() => undefined);
    await f('ai-file').setInputFiles({ name: 'jawaban.txt', mimeType: 'text/plain', buffer: Buffer.from(JAWABAN) });
    await m.getByText('5 sudah ada', { exact: true }).waitFor({ timeout: 15000 });
  });
  must(!errors.length, errors);
} catch (e) {
  gagal++;
  console.log(`  ✘ alur: ${String(e.message).split('\n').slice(0, 3).join(' ')}`);
} finally {
  await browser?.close();
  console.log(gagal ? `\nGAGAL — ${gagal} langkah` : '\nLULUS — buat soal dengan AI');
  process.exit(gagal ? 1 : 0);
}
