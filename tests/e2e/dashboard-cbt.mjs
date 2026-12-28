/**
 * Dashboard dengan menu & fungsi seperti aplikasi CBT, lewat UI di tablet lalu HP:
 * Pengaturan → Guru → Peserta (tempel) → Bank Soal (paket baru, soal, bobot) → Ujian → siswa bermain → Hasil → Arsip Nilai → Buka lagi.
 *   BASE_URL=… WEB_URL=… TEACHER_EMAIL=… TEACHER_PASSWORD=… (guru pertama = admin) [SHOTS=dir] node tests/e2e/dashboard-cbt.mjs
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { io } from 'socket.io-client';

const require = createRequire(import.meta.url);
let pw;
try {
  pw = require('playwright');
} catch {
  pw = require('/opt/node22/lib/node_modules/playwright');
}
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const WEB = process.env.WEB_URL ?? BASE;
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const tag = Date.now().toString(36).slice(-4).toUpperCase();
const KELAS = `5${tag}`;
const PAKET = `Ulangan ${tag}`;
const must = (c, m) => {
  if (!c) throw new Error(m);
};
let n = 0;
const step = async (name, fn) => {
  await fn();
  n++;
  console.log(`  ✔ ${name}`);
};
const browser = await pw.chromium.launch({ args: ['--no-sandbox'] });
const errors = [];
let t;
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, hasTouch: true, acceptDownloads: true });
  t = await ctx.newPage();
  t.on('pageerror', (e) => errors.push(e.message));
  t.on('dialog', (d) => d.accept());
  const shot = async (name) => SHOTS && (await t.waitForTimeout(350), await t.screenshot({ path: `${SHOTS}/${name}.png` }));
  const menu = (m) => t.locator('nav, header').getByRole('link', { name: m, exact: true }).first().click();
  const dlg = t.locator('.modal');
  const isi = (k, v) => dlg.locator(`[data-field="${k}"]`).fill(v);
  const klik = (b) => t.getByRole('button', { name: b, exact: true }).first().click();
  const simpan = async (b) => {
    await dlg.getByRole('button', { name: b, exact: true }).click();
    await dlg.waitFor({ state: 'detached', timeout: 10000 });
  };

  await step('Admin masuk → halaman pertama Ujian dengan enam menu seperti CBT', async () => {
    await t.goto(`${WEB}/guru/#/masuk`);
    await t.getByPlaceholder('nama@sekolah.sch.id').fill(process.env.TEACHER_EMAIL ?? 'guru@sekolah.id');
    await t.getByPlaceholder('Minimal 8 karakter').fill(process.env.TEACHER_PASSWORD ?? 'rahasia123');
    await klik('Masuk');
    await t.getByRole('heading', { name: 'Ujian', exact: true }).waitFor({ timeout: 15000 });
    for (const m of ['Ujian', 'Bank Soal', 'Peserta', 'Arsip Nilai', 'Guru', 'Pengaturan']) must(await t.getByRole('link', { name: m, exact: true }).first().isVisible(), `menu ${m} tidak ada`);
    await t.getByText('Alamat untuk siswa').waitFor();
  });
  await step('Pengaturan: nama sekolah tampil di kepala halaman', async () => {
    await menu('Pengaturan');
    await t.locator('[data-field=sekolah]').fill('SD Negeri Contoh 01');
    await klik('Simpan');
    await t.getByText('SD Negeri Contoh 01 · Admin').waitFor({ timeout: 10000 });
    await t.getByText(/ MB terpakai dari 500 MB/).waitFor();
    await shot('c1-pengaturan');
  });
  await step('Guru: tambah, ubah kelas, hapus', async () => {
    await menu('Guru');
    await klik('Tambah guru');
    await isi('nama', `Bu Uji ${tag}`);
    await isi('kelas', '5A, 5B');
    await isi('username', `uji.${tag}`);
    await isi('password', 'pendek');
    await dlg.getByRole('button', { name: 'Simpan' }).click();
    await dlg.locator('.err').filter({ hasText: /8/ }).waitFor({ timeout: 10000 });
    await isi('password', 'panjang-123');
    await simpan('Simpan');
    const row = t.locator(`[data-guru="Bu Uji ${tag}"]`);
    await row.getByText('5A, 5B').waitFor();
    await shot('c2-guru');
    await row.getByRole('button', { name: 'Hapus' }).click();
    await row.waitFor({ state: 'detached', timeout: 10000 });
  });
  let kode;
  await step('Peserta: tempel daftar → siswa langsung muncul; ubah nama', async () => {
    await menu('Peserta');
    await klik('Impor dari Excel');
    await isi('daftar', 'Dewi Lestari\nRaka Pratama\nSinta Ayu');
    await dlg.getByText('Daftar ini tidak punya kolom Kelas').waitFor();
    must(await dlg.getByRole('button', { name: 'Impor', exact: true }).isDisabled(), 'Impor aktif tanpa kelas');
    await isi('kelas', KELAS);
    await dlg.getByText(`3 siswa terbaca, mulai dari Dewi Lestari (${KELAS}).`).waitFor();
    await simpan('Impor');
    await t.locator('[data-field=saring]').selectOption(KELAS);
    must((await t.locator('[data-absen]').count()) === 3, 'jumlah siswa');
    await t.locator('[data-absen="3"]').getByRole('button', { name: 'Ubah' }).click();
    await isi('nama', 'Sinta Ayu Lestari');
    await simpan('Simpan');
    await t.getByText('Sinta Ayu Lestari').waitFor();
    kode = await t.locator('.kode-siswa').allInnerTexts();
    await shot('c3-peserta');
  });
  await step('Bank Soal: paket kosong tersimpan, tambah soal, naik/turun, atur bobot', async () => {
    await menu('Bank Soal');
    await klik('Buat paket soal');
    await isi('title', PAKET);
    await isi('duration', '15');
    await simpan('Buat paket');
    await t.getByRole('heading', { name: PAKET }).waitFor({ timeout: 10000 });
    // soal lewat API (dialog tambah soal sudah diuji di unggah-soal.mjs)
    const r = await t.evaluate(
      async ({ base, topic }) => {
        const token = Object.values({ ...localStorage, ...sessionStorage }).find((v) => /^ey[\w-]+\./.test(v));
        const questions = [1, 2, 3].map((i) => ({ subject: 'Matematika', grade: 5, phase: 'C', topic, learningOutcome: '', type: 'pg', prompt: `Hasil dari ${i} + ${i} adalah`, options: [String(i * 2), '99'], right: [], key: { type: 'pg', index: 0 }, explanation: '', difficulty: 'sedang', points: 10, world: 'semua' }));
        return (await fetch(`${base}/api/questions/import/commit`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ filename: 'x', questions, duplicateMode: 'tambah' }) })).status;
      },
      { base: BASE, topic: PAKET },
    );
    must(r === 200, `simpan soal ${r}`);
    await menu('Bank Soal');
    await t.locator(`[data-paket="${PAKET}"]`).filter({ hasText: '3 soal' }).getByRole('link').first().click();
    await t.getByRole('heading', { name: PAKET }).waitFor({ timeout: 10000 });
    await t.getByRole('button', { name: 'Naik', exact: true }).nth(1).click();
    await t.waitForFunction(() => document.body.innerText.indexOf('2 + 2') < document.body.innerText.indexOf('1 + 1'), null, { timeout: 10000 });
    await klik('Atur bobot');
    await isi('semua', '20');
    await dlg.getByText('Jumlah bobot 60').waitFor();
    await shot('c4-bobot');
    await simpan('Simpan');
    await t.getByText('Jumlah bobot 60').waitFor({ timeout: 10000 });
    await shot('c5-paket');
  });
  await step('Ujian: Buat ujian dari paket → pantau → mulai permainan', async () => {
    await t.getByRole('button', { name: 'Buat ujian', exact: true }).click();
    await dlg.getByText('3 soal = 3 titik misi').waitFor({ timeout: 10000 });
    must((await dlg.locator('[data-field=judul]').inputValue()) === PAKET, 'nama ujian');
    await dlg.locator(`[data-field="kelas-${KELAS}"]`).check();
    await shot('c6-buat-ujian');
    await dlg.getByRole('button', { name: 'Buat ujian' }).click();
    await t.locator('[data-kode-pribadi]').waitFor({ timeout: 15000 });
  });
  const main = async (code) => {
    const s = io(`${BASE}/play`, { transports: ['websocket'], forceNew: true });
    const emit = (ev, d) => new Promise((res) => s.timeout(8000).emit(ev, d, (e, r) => res(e ? { ok: false, error: 'timeout' } : r)));
    must((await emit('join', { code })).ok, 'siswa tidak bisa masuk');
    return { s, emit };
  };
  const siswa = await main(kode[0]);
  await step('Siswa masuk dengan kode kartu, mengerjakan satu misi, permainan diakhiri', async () => {
    await t.getByRole('button', { name: 'Mulai permainan' }).click();
    await t.waitForTimeout(3800);
    const e = await siswa.emit('world:enter', { scene: 'kota' });
    must(e.ok, e.error);
    const pos = { ...e.spawn };
    const p = [...e.points].sort((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) - Math.hypot(b.x - pos.x, b.z - pos.z))[0];
    while (Math.hypot(p.x - pos.x, p.z - pos.z) > 1.5 || Math.abs(p.y - pos.y) > 2) {
      const k = Math.min(1, 2 / (Math.hypot(p.x - pos.x, p.z - pos.z) || 1));
      pos.x += (p.x - pos.x) * k;
      pos.z += (p.z - pos.z) * k;
      pos.y += Math.max(-1.5, Math.min(1.5, p.y - pos.y));
      siswa.s.emit('player:state', { scene: 'kota', ...pos, ry: 0, anim: 1, riding: false });
      await new Promise((r) => setTimeout(r, 100));
    }
    const q = await siswa.emit('point:interact', { pointId: p.id });
    must(q.ok, q.error);
    must((await siswa.emit('answer:submit', { token: q.question.token, answer: { type: 'pg', index: q.question.options.findIndex((o) => o !== '99') } })).ok, 'jawab');
    await t.waitForTimeout(800);
    await shot('c7-pantau');
    await t.getByRole('button', { name: 'Akhiri permainan' }).click();
    await t.getByRole('heading', { name: 'Hasil Akhir' }).waitFor({ timeout: 15000 });
  });
  await step('Hasil: nilai 0–100, analisis soal, lihat jawaban, unduh Excel & PDF', async () => {
    await t.getByRole('link', { name: 'Hasil', exact: true }).click();
    await t.getByRole('heading', { name: `Hasil ${PAKET}` }).waitFor({ timeout: 10000 });
    const row = t.locator('[data-nilai="Dewi Lestari"]');
    must(/33,3/.test(await row.innerText()), await row.innerText());
    await t.getByText('1 siswa ikut, 2 belum ikut').waitFor();
    await shot('c8-hasil');
    await row.getByRole('button', { name: 'Lihat jawaban' }).click();
    await dlg.getByText('Dewi Lestari, nilai 33,3').waitFor();
    await dlg.getByRole('button', { name: 'Tutup' }).click();
    const [x] = await Promise.all([t.waitForEvent('download'), klik('Unduh Excel')]);
    must(x.suggestedFilename() === `Hasil ${PAKET}.xlsx`, x.suggestedFilename());
    await klik('PDF untuk orang tua');
    const [f] = await Promise.all([t.waitForEvent('download'), dlg.getByRole('button', { name: 'Unduh PDF' }).click()]);
    must(f.suggestedFilename() === `Hasil ${PAKET} ${KELAS}.pdf`, f.suggestedFilename());
    await klik('Perbarui kunci dan bobot');
    await t.getByText('3 soal diperbarui.').waitFor({ timeout: 10000 });
  });
  await step('Arsip Nilai: satu kolom per ujian dan rata-rata', async () => {
    await menu('Arsip Nilai');
    await t.locator('[data-field=mapel]').selectOption('Matematika');
    await t.locator('[data-field=kelas]').selectOption(KELAS);
    await t.locator('tr', { hasText: 'Dewi Lestari' }).getByText('33,3').first().waitFor({ timeout: 10000 });
    await shot('c9-arsip');
  });
  await step('Ujian: Buka lagi dengan waktu tambahan → sedang dimainkan', async () => {
    await menu('Ujian');
    const u = t.locator('[data-ujian]', { hasText: PAKET });
    await u.getByRole('button', { name: 'Buka lagi' }).click();
    await isi('menit', '5');
    await simpan('Buka lagi');
    await u.getByText('Sedang dimainkan').waitFor({ timeout: 10000 });
    await shot('c10-ujian');
    await u.getByRole('button', { name: 'Akhiri permainan' }).click();
    await u.getByText('Selesai').waitFor({ timeout: 10000 });
  });
  await step('Di HP (360×740): tidak ada halaman yang melebar ke samping', async () => {
    await t.setViewportSize({ width: 360, height: 740 });
    for (const [m, sel] of [['Ujian', '[data-ujian]'], ['Bank Soal', '[data-paket]'], ['Peserta', '[data-absen]'], ['Arsip Nilai', 'table'], ['Guru', 'h1'], ['Pengaturan', '[data-field=sekolah]']]) {
      await menu(m);
      await t.getByRole('heading', { name: m, exact: true }).waitFor({ timeout: 10000 });
      await t.locator(sel).first().waitFor({ timeout: 10000 });
      const w = await t.evaluate(() => document.documentElement.scrollWidth);
      must(w <= 361, `${m} melebar ${w}px`);
      await shot(`h-${m.toLowerCase().replace(' ', '-')}`);
    }
  });
  await step('Bersih-bersih: hapus ujian, paket, dan siswa uji', async () => {
    await t.setViewportSize({ width: 1280, height: 800 });
    await menu('Ujian');
    await t.locator('[data-ujian]', { hasText: PAKET }).getByRole('link', { name: 'Pantau' }).click();
    await klik('Hapus ujian');
    await t.getByRole('heading', { name: 'Ujian', exact: true }).waitFor({ timeout: 10000 });
    await menu('Bank Soal');
    await t.locator(`[data-paket="${PAKET}"]`).getByRole('button', { name: 'Hapus' }).click();
    await t.locator(`[data-paket="${PAKET}"]`).waitFor({ state: 'detached', timeout: 10000 });
    await menu('Peserta');
    await t.locator('[data-field=saring]').selectOption(KELAS);
    await klik(`Hapus kelas ${KELAS}`);
    await t.locator('tr', { hasText: KELAS }).first().waitFor({ state: 'detached', timeout: 10000 });
  });
  siswa.s.disconnect();
  must(!errors.length, `galat halaman: ${errors.join(' | ')}`);
  console.log(`LULUS — ${n} langkah dashboard seperti CBT`);
} catch (e) {
  if (SHOTS && t) await t.screenshot({ path: `${SHOTS}/GAGAL.png` }).catch(() => {});
  console.error('GAGAL —', e.message, errors.join(' | '));
  process.exitCode = 1;
}
await browser.close();
process.exit(process.exitCode ?? 0);
