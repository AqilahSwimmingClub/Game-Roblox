/**
 * Alur lengkap Mode Demo di browser: guru mengunggah CSV → sesi kelompok → siswa masuk (layar HP) + 32 siswa simulasi →
 * kendali, kuis benar/salah, jeda, muat ulang, akhir & podium. BASE bawaan http://localhost:4180/ekspedisi/ (npx vite preview --port 4180).
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
let pw;
try {
  pw = createRequire('/opt/node22/lib/node_modules/')('playwright');
} catch {
  pw = await import('playwright');
}
const BASE = process.env.BASE ?? 'http://localhost:4180/ekspedisi/';
const FOTO = process.env.FOTO;
if (FOTO) fs.mkdirSync(FOTO, { recursive: true });
let gagal = 0;
const cek = (n, ok, info = '') => {
  if (!ok) gagal++;
  console.log(`${ok ? '✓' : '✗'} ${n}${ok ? '' : ` → ${JSON.stringify(info)}`}`);
};
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
ctx.setDefaultTimeout(12_000);
const galat = [];
const halaman = async (nama, ukuran) => {
  const p = await ctx.newPage();
  await p.setViewportSize(ukuran);
  p.on('pageerror', (e) => galat.push(`${nama}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && galat.push(`${nama}: ${m.text()}`));
  return p;
};
const foto = (p, n) => (FOTO ? p.screenshot({ path: `${FOTO}/${n}.png` }).catch(() => {}) : null);

// ---------- guru: unggah soal ----------
const g = await halaman('guru', { width: 1180, height: 820 });
await g.goto(`${BASE}guru.html?demo`);
cek('tanpa paket, guru diarahkan menyiapkan soal', await g.waitForSelector('text=Siapkan soalnya dulu').then(() => true, () => false));
await g.goto(`${BASE}guru.html?demo#soal`);
await g.getByRole('button', { name: 'Tambah paket soal' }).click();
const csv = ['id_soal,pertanyaan,opsi_a,opsi_b,opsi_c,opsi_d,jawaban_benar,poin,zona', '1,Hewan bertelur?,Kucing,Ayam,Sapi,Kambing,B,10,pantai', '2,7 x 8 = …,54,56,63,64,B,20,hutan', '3,Planet tempat kita tinggal?,Mars,Venus,Bumi,Saturnus,C,10,sungai', '4,Candi terbesar di Indonesia?,Prambanan,Mendut,Dieng,Borobudur,D,10,candi', '5,Soal tanpa kunci,a,b,c,d,,10,'].join('\n');
await g.setInputFiles('[data-field=berkas]', { name: 'ulangan-ipas.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
await g.waitForSelector('text=4 soal siap');
cek('baris rusak ditunjukkan, yang lain siap', await g.getByText('1 soal perlu diperbaiki').isVisible());
cek('nama paket diambil dari nama berkas', (await g.inputValue('[data-field=nama]')) === 'ulangan ipas', await g.inputValue('[data-field=nama]'));
await foto(g, 'guru-1-periksa');
await g.getByRole('button', { name: 'Simpan paket' }).click();
await g.getByRole('button', { name: 'Tambah paket soal' }).click();
await g.getByRole('tab', { name: 'Tempel teks' }).click();
await g.fill('[data-field=nama]', 'Tempelan');
await g.fill('[data-field=tempel]', '1. 2 + 2 = ....\nA. 3\nB. 4\nKunci: B\n\n2. Pilih bilangan genap!\nA. 2\nB. 3\nC. 4\nKunci: A, C');
await g.getByRole('button', { name: 'Periksa soal' }).click();
await g.waitForSelector('text=2 soal siap');
await g.getByRole('button', { name: 'Simpan paket' }).click();
await g.waitForSelector('text=Tempelan');
await g.getByRole('button', { name: 'Tambah paket soal' }).click();
await g.getByRole('tab', { name: 'Buat dengan AI' }).click();
await g.selectOption('[data-field=mapel]', { index: 1 });
await g.selectOption('[data-field=kelas]', '5');
await g.fill('[data-field=materi]', 'rantai makanan');
cek('perintah AI memuat materi dan kelas', /rantai makanan/.test(await g.inputValue('[data-field=perintah]')) && /\b5\b/.test(await g.inputValue('[data-field=perintah]')));
await foto(g, 'guru-2-ai');
await g.getByRole('button', { name: 'Kembali' }).click();

// ---------- sesi kelompok ----------
await g.locator('.baris', { hasText: 'ulangan ipas' }).getByRole('button', { name: 'Mainkan' }).click();
await g.selectOption('[data-field=mode]', 'kelompok');
await g.fill('[data-field=durasi]', '5');
await foto(g, 'guru-3-sesi');
await g.getByRole('button', { name: 'Buat sesi' }).click();
const kode = (await g.textContent('#kode')).trim();
cek('kode ruang otomatis', /^[A-Z2-9]{6}$/.test(kode), kode);

const s = await halaman('siswa', { width: 740, height: 360 });
const alamat = await g.getAttribute('.undang a', 'href');
await s.goto(`${alamat}&uji&grafis=rendah`);
await s.waitForSelector('.pilih-tim button');
cek('4 tim bisa dipilih', (await s.locator('.pilih-tim button').count()) === 4);
await s.fill('#nama', 'Sinta Dewi');
await s.fill('#absen', '33');
await s.getByRole('button', { name: 'MASUK', exact: true }).click();
await s.waitForFunction(() => /Pilih timmu/.test(document.querySelector('.galat')?.textContent));
await foto(s, 'siswa-1-lobi');
await s.getByRole('radio', { name: 'Tim Hijau' }).click();
await s.getByRole('button', { name: 'MASUK', exact: true }).click();
await s.waitForFunction(() => window.__ekspedisi?.main?.meta, null, { timeout: 40000 });
cek('menunggu guru', /Menunggu guru/.test(await s.textContent('.petunjuk')));
await g.getByRole('button', { name: 'Tambah 32 siswa simulasi' }).click();
await g.waitForFunction(() => document.querySelectorAll('#peringkat [data-uid]').length === 4 || document.querySelector('#jumlah').textContent.startsWith('33'));
cek('33 siswa masuk', (await g.textContent('#jumlah')).startsWith('33 siswa'), await g.textContent('#jumlah'));
await g.getByRole('tab', { name: 'Individu' }).click();
await foto(g, 'guru-4-lobi');
await g.getByRole('button', { name: 'Mulai permainan' }).click();
await s.waitForFunction(() => window.__ekspedisi.main.misi, null, { timeout: 15000 });
cek('jumlah titik misi = jumlah soal', (await s.evaluate(() => __ekspedisi.main.misi.daftar.length)) === 4 && (await s.textContent('#artefak')) === '0/4');

// ---------- kendali ----------
const posisi = () => s.evaluate(() => ({ x: __ekspedisi.main.saya.x, y: __ekspedisi.main.saya.y, z: __ekspedisi.main.saya.z, g: __ekspedisi.main.saya.gerak }));
const p0 = await posisi();
const st = await s.locator('.stik').boundingBox();
await s.mouse.move(st.x + st.width / 2, st.y + st.height / 2);
await s.mouse.down();
await s.mouse.move(st.x + st.width / 2, st.y + 6, { steps: 3 });
await s.waitForTimeout(1500);
const p1 = await posisi();
await s.mouse.up();
cek('joystick menggerakkan pemain', Math.hypot(p1.x - p0.x, p1.z - p0.z) > 1.5 && ['j', 'l'].includes(p1.g), [p0, p1]);
await s.waitForTimeout(400);
const melompat = s.waitForFunction(() => __ekspedisi.main.saya.gerak === 'a', null, { timeout: 5000 }).then(() => true, () => false);
await s.locator('.bulat.lompat').dispatchEvent('pointerdown');
cek('tombol lompat', await melompat);
await s.evaluate(() => {
  const m = __ekspedisi.main;
  const j = m.pemain.kendaraan.find((x) => x.jenis === 'jip');
  m.pemain.pindah(j.x + 1.9, j.z);
});
await s.waitForSelector('.bulat.jip:not([hidden])');
await s.locator('.bulat.jip').dispatchEvent('pointerdown');
const j0 = await posisi();
await s.keyboard.down('KeyW');
await s.waitForTimeout(2200);
await s.keyboard.up('KeyW');
const j1 = await posisi();
await foto(s, 'siswa-2-jip');
cek('jip bisa dikendarai', j1.g === 'k' && Math.hypot(j1.x - j0.x, j1.z - j0.z) > 4, [j0, j1]);
await s.locator('.bulat.jip').dispatchEvent('pointerdown');
await s.waitForTimeout(500);
cek('turun dari jip', (await posisi()).g !== 'k');

// ---------- kuis ----------
const keMisi = async (no) => {
  await s.evaluate((n) => {
    const m = __ekspedisi.main;
    const t = m.misi.daftar.find((x) => x.no === n);
    m.pemain.pindah(t.x + 1.8, t.z + 0.6);
  }, no);
  await s.waitForSelector('.periksa:not([hidden])', { timeout: 10000 });
  await s.waitForTimeout(900);
  if (no === 1) await foto(s, 'siswa-3-periksa');
  const k = await s.locator('.periksa').boundingBox(); // tombolnya berdenyut, jadi ditekan di titik tengahnya
  await s.mouse.click(k.x + k.width / 2, k.y + k.height / 2);
  await s.waitForSelector('.kuis');
};
const jawab = async (h) => {
  await s.locator(`.pilihan[data-huruf=${h}]`).click();
  await s.getByRole('button', { name: 'JAWAB' }).click();
};
const lanjut = () => s.getByRole('button', { name: 'LANJUT MENJELAJAH' }).click();
await keMisi(1);
await foto(s, 'siswa-4-kuis');
await jawab('B');
await s.waitForSelector('.kuis.benar');
cek('notifikasi artefak ditemukan', (await s.textContent('.hasil h2')) === 'ARTEFAK DITEMUKAN! +10 POIN', await s.textContent('.hasil h2'));
await s.waitForTimeout(300);
await foto(s, 'siswa-5-benar');
await lanjut();
await keMisi(2);
await jawab('A');
await s.waitForSelector('text=Ayo coba sekali lagi');
cek('kunci tidak bocor setelah percobaan pertama', !/56/.test(await s.textContent('.kuis-pesan')));
await jawab('C');
await s.waitForSelector('.kuis.salah');
cek('salah dua kali: jawaban benar dijelaskan', /56/.test(await s.textContent('.kunci')), await s.textContent('.hasil'));
await s.waitForTimeout(300);
await foto(s, 'siswa-6-salah');
await lanjut();
await s.waitForFunction(() => document.querySelector('#artefak').textContent === '2/4');
cek('skor siswa 10', (await s.textContent('#skor')) === '10');
await g.waitForFunction(() => [...document.querySelectorAll('#peringkat li')].some((l) => /Sinta Dewi/.test(l.textContent) && l.querySelector('.nilai').textContent === '10'), null, { timeout: 8000 });
cek('skor sampai ke tablet guru', true);

// ---------- jeda & muat ulang ----------
await g.getByRole('button', { name: 'Jeda' }).click();
await s.waitForSelector('.jeda');
const w1 = await s.textContent('#waktu');
await s.waitForTimeout(1600);
cek('jeda membekukan waktu', w1 === (await s.textContent('#waktu')));
await g.getByRole('button', { name: 'Lanjutkan' }).click();
await s.waitForSelector('.jeda', { state: 'detached' });
await s.reload();
await s.waitForFunction(() => window.__ekspedisi?.main?.misi && document.querySelector('#artefak')?.textContent === '2/4', null, { timeout: 40000 });
cek('muat ulang: skor dan misi kembali', (await s.textContent('#skor')) === '10' && (await s.evaluate(() => __ekspedisi.main.misi.daftar.filter((m) => m.status !== 'aktif').length)) === 2);
await g.reload();
await g.waitForSelector('#kode');
cek('guru memuat ulang: sesi berlanjut', (await g.textContent('#kode')).trim() === kode && (await g.textContent('#status')) === 'Sedang bermain');
await g.waitForTimeout(6000);
await g.getByRole('tab', { name: 'Kelompok' }).click();
await foto(g, 'guru-5-main');
const n1 = await g.locator('#peringkat').textContent();
cek('peringkat tim tampil', /Tim Hijau/.test(n1) && /Tim Merah/.test(n1), n1);

// ---------- akhir ----------
await g.getByRole('button', { name: 'Akhiri sesi' }).click();
await g.getByRole('button', { name: 'Akhiri', exact: true }).click();
await g.waitForSelector('.podium-layar', { timeout: 10000 });
await s.waitForSelector('.akhir', { timeout: 20000 });
cek('siswa melihat hasil akhir', /peringkat \d+ dari 33/.test(await s.textContent('.ringkas')), await s.textContent('.ringkas'));
await s.waitForTimeout(2500);
await foto(s, 'siswa-7-podium');
await g.waitForTimeout(3500);
await foto(g, 'guru-6-podium');
await g.locator('.podium-layar').getByRole('button', { name: 'Tutup' }).click();
const [unduhan] = await Promise.all([g.waitForEvent('download'), g.getByRole('button', { name: 'Unduh nilai (CSV)' }).click()]);
const isi = fs.readFileSync(await unduhan.path(), 'utf8');
cek('unduhan nilai berisi 33 siswa', isi.trim().split('\n').length === 34 && /Sinta Dewi/.test(isi));
await g.getByRole('button', { name: 'Sesi baru' }).click();
await g.waitForSelector('text=Buat sesi');
cek('tanpa galat JavaScript', !galat.length, galat);
await b.close();
console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS');
process.exit(gagal ? 1 : 0);
