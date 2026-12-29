/** Guru di tablet: unggah CSV berbobot, buat ruang, siswa simulasi, jeda, pantauan x/N, nilai, ekspor, waktu habis, podium. */
import fs from 'node:fs';
import { BASE, FOTO, HP, catatGalat, harus, jawab, keTujuan, peramban } from './alat.mjs';

const b = await peramban();
const c = await b.newContext({ ...HP, viewport: { width: 1180, height: 820 }, acceptDownloads: true });
c.setDefaultTimeout(30_000);
const galat = [];
const foto = (p, n) => FOTO && p.screenshot({ path: `${FOTO}/city-${n}.png` });
const g = await c.newPage();
catatGalat(g, galat);

// CSV dengan kolom baku; bobot 30/10/10/10 supaya nilai menurut bobot ikut teruji
const csv = ['id_soal,pertanyaan,opsi_a,opsi_b,opsi_c,opsi_d,jawaban_benar,poin', 'K1,Berapa 6 x 7?,36,42,48,54,B,30', 'K2,"Ibu kota Indonesia, sekarang ...",Bandung,Medan,Jakarta,Surabaya,C,10', 'K3,Planet terbesar?,Jupiter,Bumi,Mars,Venus,A,10', 'K4,Hewan pemakan tumbuhan?,Karnivora,Omnivora,Insektivora,Herbivora,D,10'].join('\n');
await g.goto(`${BASE}guru.html?demo#soal`);
await g.getByRole('button', { name: 'Tambah paket soal' }).click();
await g.setInputFiles('[data-field=berkas]', { name: 'soal-kota.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
await g.fill('[data-field=nama]', 'Uji Kota');
await g.waitForSelector('text=4 soal siap');
harus(true, 'CSV id_soal…poin: 4 soal terdeteksi');
await g.getByRole('button', { name: 'Simpan paket' }).click();
await g.locator('.baris', { hasText: 'Uji Kota' }).getByRole('button', { name: 'Mainkan' }).click();
harus((await g.locator('[data-field=mode]').count()) === 0 || !(await g.locator('[data-field=mode]').isVisible()), 'tidak ada pilihan kelompok');
await g.locator('[data-field=zona]').selectOption({ label: 'Hutan Tropis & Lembah Sungai' });
await g.locator('[data-field=bebas]').selectOption({ label: 'Langsung selesai' });
await foto(g, 'guru-buat');
await g.getByRole('button', { name: 'Buat sesi' }).click();
const alamat = await g.getAttribute('.undang a', 'href');
await g.getByRole('button', { name: /siswa simulasi/ }).click();

const s = await c.newPage();
catatGalat(s, galat);
await s.setViewportSize(HP.viewport);
await s.goto(`${alamat}&uji&grafis=rendah`);
await s.fill('#nama', 'Budi');
await s.fill('#absen', '33');
await s.getByRole('button', { name: 'MASUK', exact: true }).click();
await s.locator('[data-pembalap="3"]').click({ timeout: 40_000 });
harus(await s.evaluate(() => { const g = getComputedStyle(document.querySelector('.garasi')); return g.backgroundImage === 'none' && g.backgroundColor === 'rgba(0, 0, 0, 0)'; }), 'karakter 3D terlihat di layar pilih karakter');
await foto(s, 'pilih');
await s.getByRole('button', { name: 'MASUK KOTA', exact: true }).click();
await s.waitForFunction(() => window.__kota?.main.fase === 'latihan', null, { timeout: 40_000 });
harus(true, 'pemanasan selama menunggu guru');
await g.bringToFront();
await g.getByRole('button', { name: 'Mulai permainan' }).click();
await s.bringToFront();
await s.waitForFunction(() => window.__kota.main.fase === 'main', null, { timeout: 40_000 });
harus((await s.evaluate(() => window.__kota.main.kota.zona)) === 'hutan', 'mulai di zona pilihan guru');

// jeda membekukan permainan
await g.getByRole('button', { name: 'Jeda' }).click();
await s.waitForSelector('.jeda');
const posisi = () => s.evaluate(() => [window.__kota.main.kota.k.x, window.__kota.main.kota.k.z].join());
await s.waitForTimeout(400);
const tetap = await posisi();
await s.keyboard.down('KeyW');
await s.waitForTimeout(1200);
harus((await posisi()) === tetap, 'jeda guru membekukan HP siswa, gas tidak berpengaruh');
await s.keyboard.up('KeyW');
await g.getByRole('button', { name: 'Lanjutkan' }).click();
await s.waitForFunction(() => window.__kota.main.meta.status === 'berjalan' && !document.querySelector('.jeda'));

// salah di soal berbobot 30, benar di sisanya: (15 + 30) / 60 = 75
for (let i = 0; i < 4; i++) {
  await keTujuan(s);
  await jawab(s, !(await s.evaluate(() => window.__kota.main.poin[window.__kota.main.kuis.id] === 30)));
}
await s.waitForSelector('#nilai-ujian');
harus((await s.textContent('#nilai-ujian')) === 'Nilai ujian 75', 'salah di soal berbobot 30 dari 60 = 75');
harus((await s.locator('#jelajah').count()) === 0, 'jelajah bebas dimatikan guru');

await g.bringToFront();
const baris = g.locator('.rekap tbody tr', { hasText: 'Budi' });
await g.waitForFunction(() => [...document.querySelectorAll('.rekap tbody tr')].some((r) => /Budi.*4\/4/.test(r.textContent)));
harus(/4\/4\s*3\s*1\s*75/.test((await baris.locator('td').allTextContents()).join(' ')), 'tablet guru: 4/4, benar 3, salah 1, nilai 75');
await foto(g, 'guru-pantau');
const [unduhan] = await Promise.all([g.waitForEvent('download'), g.getByRole('button', { name: 'Unduh CSV' }).click()]);
const isi = fs.readFileSync(await unduhan.path(), 'utf8');
harus(/"No. Absen","Nama","Progres","Benar","Salah","Nilai Ujian \(0-100\)","Uang Kota"/.test(isi) && /"33","Budi","4\/4","3","1","75"/.test(isi), 'CSV rekap berisi kolom yang diminta');
const [excel] = await Promise.all([g.waitForEvent('download'), g.getByRole('button', { name: 'Unduh Excel' }).click()]);
harus(/\.xlsx$/.test(excel.suggestedFilename()), 'Excel rekap terunduh');

await g.getByRole('button', { name: 'Akhiri sesi' }).click();
await g.getByRole('button', { name: 'Akhiri', exact: true }).click();
await g.waitForSelector('.podium-layar', { timeout: 40_000 });
await g.waitForTimeout(2500);
await foto(g, 'guru-podium');
await s.bringToFront();
await s.waitForSelector('#nilai-akhir', { timeout: 60_000 });
harus((await s.textContent('#nilai-akhir')).startsWith('Nilai ujian 75'), 'podium siswa: nilai tetap 75');
harus(galat.length === 0, `tanpa galat (${galat.slice(0, 3).join(' | ')})`);
await b.close();
