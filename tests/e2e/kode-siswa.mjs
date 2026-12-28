/**
 * Uji lewat layar: guru mengimpor daftar siswa dari Excel → kode & kartu cetak → buat ujian → siswa mengetik kodenya di HP → langsung masuk.
 * Variabel: BASE_URL, WEB_URL, TEACHER_REGISTRATION_CODE, SHOTS (opsional).
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';

const ExcelJS = createRequire(new URL('../../apps/server/package.json', import.meta.url))('exceljs');
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const WEB = process.env.WEB_URL ?? BASE;
const SHOTS = process.env.SHOTS ?? '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const shot = (page, n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png` });
const must = (c, m) => {
  if (!c) throw new Error(m);
};
let total = 0;
let passed = 0;
const step = async (name, fn) => {
  total++;
  const t0 = Date.now();
  try {
    const v = await fn();
    passed++;
    console.log(`  ✔ ${name} (${Date.now() - t0} ms)`);
    return v;
  } catch (e) {
    console.log(`  ✘ ${name}: ${String(e.message).split('\n').slice(0, 4).join(' ')}`);
    throw e;
  }
};
const browsers = [];
let code = 0;
try {
  console.log(`EDUVERSE uji kode siswa lewat layar → frontend ${WEB} · backend ${BASE}`);
  const email = `guru-kartu-${Date.now()}@sekolah.id`;
  const post = async (path, body, token) => (await fetch(`${BASE}/api${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) })).json();
  await post('/auth/register', { email, password: 'kartu-pass-1', name: 'Pak Kartu', registrationCode: process.env.TEACHER_REGISTRATION_CODE || undefined });
  const { token } = await post('/auth/login', { email, password: 'kartu-pass-1' });
  await post('/questions/import/commit', { filename: 'x', duplicateMode: 'lewati', questions: [1, 2, 3].map((i) => ({ subject: 'IPAS', grade: 5, phase: 'C', topic: 'Kuis', learningOutcome: '', type: 'pg', prompt: `Soal ${i}`, options: ['a', 'b'], right: [], key: { type: 'pg', index: 0 }, explanation: '', difficulty: 'sedang', points: 10, world: 'semua' })) }, token);

  const tb = await chromium.launch();
  browsers.push(tb);
  const teacher = await (await tb.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true })).newPage();
  const errors = [];
  teacher.on('pageerror', (e) => errors.push(e.message));
  const kode = await step('Peserta → impor daftar dari Excel → 33 siswa langsung muncul dengan kodenya', async () => {
    await teacher.goto(`${WEB}/guru/#/masuk`);
    await teacher.getByPlaceholder('nama@sekolah.sch.id').fill(email);
    await teacher.getByPlaceholder('Minimal 8 karakter').fill('kartu-pass-1');
    await teacher.getByRole('button', { name: 'Masuk', exact: true }).click();
    await teacher.getByRole('heading', { name: 'Ujian', exact: true }).waitFor({ timeout: 15000 });
    await teacher.getByRole('link', { name: 'Peserta', exact: true }).first().click();
    await teacher.getByRole('button', { name: 'Impor dari Excel' }).click();
    // bentuk berkas e-Rapor: baris judul sekolah di atas, tanpa kolom Kelas (ditebak dari nama berkasnya)
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Data Siswa');
    ws.addRow(['DAFTAR PESERTA DIDIK']);
    ws.addRow([]);
    ws.addRow(['No', 'Nama Peserta Didik', 'NISN', 'JK']);
    for (let i = 0; i < 33; i++) ws.addRow([i + 1, i ? `Siswa ${i + 1}` : 'Dewi Lestari', 31000000 + i, 'P']);
    await teacher.locator('.modal [data-field=berkas]').setInputFiles({ name: 'data-siswa-5B.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(await wb.xlsx.writeBuffer()) });
    await teacher.getByText('33 siswa terbaca, mulai dari Dewi Lestari (5B).').waitFor({ timeout: 15000 });
    await shot(teacher, 'k0-impor');
    await teacher.locator('.modal').getByRole('button', { name: 'Impor', exact: true }).click();
    await teacher.getByText('33 siswa, 1 kelas').waitFor({ timeout: 10000 });
    must((await teacher.locator('[data-absen="1"]').innerText()).includes('0031000000'), 'NISN tidak dilengkapi nol di depan');
    await teacher.waitForTimeout(400);
    await shot(teacher, 'k1-siswa');
    return (await teacher.locator('[data-absen="1"] .kode-siswa').innerText()).trim();
  });
  await step('Kartu cetak: 33 kartu dengan kode & QR, PDF hanya berisi kartu', async () => {
    await teacher.getByRole('button', { name: 'Cetak kartu' }).click();
    await teacher.locator('.kartu-siswa').nth(32).waitFor({ timeout: 10000 });
    must((await teacher.locator('.kartu-siswa').first().innerText()).includes(kode), 'kode tidak ada di kartu');
    await shot(teacher, 'k2-kartu');
    const pdf = await teacher.pdf({ format: 'A4', margin: { top: '10mm', bottom: '10mm', left: '10mm', right: '10mm' } });
    if (SHOTS) fs.writeFileSync(`${SHOTS}/kartu.pdf`, pdf);
    const hal = (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length;
    must(hal >= 2 && hal <= 5, `jumlah halaman ${hal}`);
    await teacher.getByRole('button', { name: 'Tutup' }).click();
  });
  await step('Ujian → Buat ujian → kelas 5B sudah tercentang; halaman pantau tidak meminta kode kelas', async () => {
    await teacher.getByRole('link', { name: 'Ujian', exact: true }).click();
    await teacher.getByRole('button', { name: 'Buat ujian' }).click();
    must(await teacher.locator('.modal [data-field="kelas-5B"]').isChecked(), 'kelas tidak tercentang');
    await teacher.getByText('3 soal = 3 titik misi').waitFor({ timeout: 10000 });
    await shot(teacher, 'k3-form');
    await teacher.locator('.modal').getByRole('button', { name: 'Buat ujian' }).click();
    await teacher.locator('[data-kode-pribadi]').waitFor({ timeout: 15000 });
    must((await teacher.locator('.kode').count()) === 1, 'kode kelas masih tampil'); // sisa waktu saja
    await shot(teacher, 'k4-sesi');
  });
  const sb = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  browsers.push(sb);
  const page = await (await sb.newContext({ ...devices['Pixel 7 landscape'] })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await step('Siswa mengetik kodenya → "Halo, Dewi Lestari!" → pilih karakter → ruang tunggu', async () => {
    await page.goto(`${WEB}/?debug=1`);
    await page.getByRole('button', { name: 'MAIN', exact: true }).click({ force: true, timeout: 30000 });
    await page.getByLabel('Kode masuk').fill(kode.toLowerCase());
    await page.getByRole('button', { name: 'MASUK', exact: true }).click();
    await page.getByText('Halo, Dewi Lestari!').waitFor({ timeout: 10000 });
    await shot(page, 'k5-halo');
    must((await page.getByPlaceholder('mis. Raka').count()) === 0, 'masih diminta mengisi nama');
    await page.getByRole('button', { name: 'YA, INI AKU' }).click();
    await page.locator('.char-card').first().click();
    await page.getByRole('button', { name: 'SIAP!' }).click();
    await page.getByText('Ruang Tunggu').waitFor({ timeout: 30000 });
    await teacher.locator('tr', { hasText: 'Dewi Lestari' }).getByText('Sudah masuk').waitFor({ timeout: 10000 });
  });
  await step('Muat ulang halaman → langsung kembali tanpa pertanyaan apa pun', async () => {
    await page.goto(`${WEB}/?kode=${kode}&debug=1`);
    await page.getByRole('button', { name: 'MAIN', exact: true }).click({ force: true, timeout: 30000 });
    await page.getByText('Ruang Tunggu').waitFor({ timeout: 30000 });
  });
  await step('Putus lalu tersambung lagi saat bermain → tetap Dewi di Dunia Kota', async () => {
    await page.getByRole('button', { name: 'SIAP', exact: true }).click();
    await teacher.getByRole('button', { name: 'Mulai permainan' }).click();
    await page.waitForFunction(() => window.__edu?.scene === 'kota', null, { timeout: 40000 });
    await page.context().setOffline(true);
    await teacher.locator('tr', { hasText: 'Dewi Lestari' }).getByText('Terputus').waitFor({ timeout: 60000 });
    await page.context().setOffline(false);
    await teacher.locator('tr', { hasText: 'Dewi Lestari' }).getByText('Mengerjakan').waitFor({ timeout: 30000 });
    must((await page.evaluate(() => window.__edu.scene)) === 'kota', 'keluar dari kota');
  });
  must(!errors.length, `galat halaman: ${errors.join(' | ')}`);
} catch (e) {
  code = 1;
  console.log(`    ${String(e.message).split('\n')[0]}`);
} finally {
  for (const b of browsers) await b.close().catch(() => undefined);
  console.log(`\n${code ? 'GAGAL' : 'LULUS'} — ${passed}/${total} langkah kode siswa`);
  process.exit(code);
}
