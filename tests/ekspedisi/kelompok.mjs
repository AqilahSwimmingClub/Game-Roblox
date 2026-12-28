/** Mode kelompok di Mode Demo: misi milik tim, teman membantu, poin langsung ke tim, podium dan unduhan. BASE bawaan http://localhost:4180/ekspedisi/. */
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
const ctx = await b.newContext({ viewport: { width: 640, height: 320 }, hasTouch: true });
ctx.setDefaultTimeout(15_000);
const galat = [];
const buka = async (nama) => {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => galat.push(`${nama}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && galat.push(`${nama}: ${m.text()}`));
  return p;
};
const foto = (p, n) => (FOTO ? p.screenshot({ path: `${FOTO}/${n}.png` }) : null);

const g = await buka('guru');
await g.setViewportSize({ width: 1180, height: 820 });
await g.goto(`${BASE}guru.html?demo#soal`);
await g.getByRole('button', { name: 'Pakai 10 soal contoh' }).click();
await g.getByRole('button', { name: 'Mainkan' }).click();
await g.selectOption('[data-field=mode]', 'kelompok');
await g.selectOption('[data-field=tim]', '2');
await g.getByRole('button', { name: 'Buat sesi' }).click();
const alamat = await g.getAttribute('.undang a', 'href');

const masuk = async (nama, absen, tim) => {
  const s = await buka(nama);
  await s.goto(`${alamat}&uji&grafis=rendah`);
  await s.waitForSelector('.pilih-tim button');
  await s.fill('#nama', nama);
  await s.fill('#absen', String(absen));
  if (absen === 1) {
    await s.getByRole('button', { name: 'MASUK', exact: true }).click();
    cek('tim wajib dipilih', await s.waitForFunction(() => /Pilih timmu/.test(document.querySelector('.galat')?.textContent)).then(() => true, () => false));
  }
  await s.getByRole('radio', { name: tim }).click();
  await s.getByRole('button', { name: 'MASUK', exact: true }).click();
  await s.locator(`[data-karakter="${20 + absen}"]`).click();
  await s.getByRole('button', { name: 'MAIN', exact: true }).click();
  await s.waitForFunction(() => window.__ekspedisi?.main?.meta, null, { timeout: 40_000 });
  // catat semua pemberitahuan, karena masing-masing hanya tampil sebentar
  await s.evaluate(() => {
    window.kabar = [];
    const m = __ekspedisi.main;
    const asli = m.kabarkan.bind(m);
    m.kabarkan = (t, k) => (window.kabar.push(t), asli(t, k));
  });
  return s;
};
const ana = await masuk('Ana', 1, 'Tim Merah');
const beni = await masuk('Beni', 2, 'Tim Merah');
const caca = await masuk('Caca', 3, 'Tim Biru');
await g.getByRole('button', { name: 'Mulai permainan' }).click();
for (const s of [ana, beni, caca]) await s.waitForFunction(() => __ekspedisi.main.misi);

const bukaMisi = async (s, no) => {
  await s.bringToFront();
  await s.evaluate((n) => {
    const m = __ekspedisi.main;
    const t = m.misi.daftar.find((x) => x.no === n);
    m.pemain.pindah(t.x + 1.8, t.z + 0.6);
  }, no);
  await s.waitForSelector('.periksa:not([hidden])');
  await s.locator('.periksa').dispatchEvent('click');
  await s.waitForSelector('.kuis');
};
const pilih = async (s, h) => {
  await s.locator(`.pilihan[data-huruf=${h}]`).click();
  await s.getByRole('button', { name: 'JAWAB' }).click();
};
const lanjut = (s) => s.getByRole('button', { name: 'LANJUT MENJELAJAH' }).click();
const kabar = (s, t) => s.waitForFunction((t) => window.kabar.some((x) => x.includes(t)), t).then(() => true, () => false);
const status = (s, no) => s.evaluate((n) => __ekspedisi.main.misi.daftar.find((x) => x.no === n).status, no);
const angka = async (s) => [await s.textContent('#skor'), await s.textContent('#artefak')];

// ---------- Beni membuka soal yang sama; Ana lebih dulu benar ----------
await bukaMisi(beni, 1);
await bukaMisi(ana, 1);
await pilih(ana, 'B');
await ana.waitForSelector('.kuis.benar');
cek('penjawab melihat poin masuk ke tim', /\+10 POIN UNTUK TIM MERAH/.test(await ana.textContent('.hasil h2')), await ana.textContent('.hasil h2'));
await foto(ana, 'kelompok-1-benar');
await lanjut(ana);
cek('teman setim diberi tahu', await kabar(beni, 'Ana menyelesaikan misi 1! +10 untuk Tim Merah'));
cek('soal yang sedang dibuka teman tertutup sendiri', (await beni.locator('.kuis').count()) === 0);
cek('misi selesai dan poin sama di HP teman setim', (await status(beni, 1)) === 'benar' && `${await angka(beni)}` === '10,1/10', await angka(beni));
cek('tim lain tidak terpengaruh', (await status(caca, 1)) === 'aktif' && `${await angka(caca)}` === '0,0/10', await angka(caca));

// ---------- Beni salah sekali, Ana membantu ----------
await bukaMisi(beni, 2);
await pilih(beni, 'A');
await beni.waitForSelector('text=Ayo coba sekali lagi');
await beni.getByRole('button', { name: 'Nanti saja' }).click();
cek('teman diminta membantu, lengkap dengan tempatnya', await kabar(ana, 'Beni butuh bantuan di misi 2, '));
await bukaMisi(ana, 2);
cek('Ana tahu ini kesempatan terakhir dan pilihan Beni dimatikan', /Beni sudah mencoba/.test(await ana.textContent('.kuis-pesan')) && (await ana.locator('.pilihan[data-huruf=A]').isDisabled()));
await foto(ana, 'kelompok-2-bantu');
await pilih(ana, 'C');
await ana.waitForSelector('.kuis.benar');
cek('bantuan bernilai separuh', /\+5 POIN/.test(await ana.textContent('.hasil h2')), await ana.textContent('.hasil h2'));
await lanjut(ana);
cek('poin tim 15 di HP Beni', await beni.waitForFunction(() => document.querySelector('#skor').textContent === '15').then(() => true, () => false), await angka(beni));

// ---------- dua anggota sama-sama salah: soal tertutup ----------
const tanya4 = await ana.evaluate(() => Object.values(__ekspedisi.main.soal).find((q) => q.no === 4).tipe);
const kunci4 = await ana.evaluate(() => JSON.parse(localStorage.getItem('ekspedisi.demo') ?? '{}').sesi?.[__ekspedisi.main.sesi.kode]?.kunci?.q4?.k ?? __ekspedisi.main.sesi.toko.ambil(`${__ekspedisi.main.sesi.akar}/kunci/q4`).k);
const [x, y] = ['A', 'B', 'C', 'D'].filter((h) => h !== kunci4);
cek('soal 4 pilihan ganda', tanya4 === 'pg');
await bukaMisi(ana, 4);
await pilih(ana, x);
await ana.waitForSelector('text=Ayo coba sekali lagi');
await ana.getByRole('button', { name: 'Nanti saja' }).click();
await kabar(beni, 'Ana butuh bantuan di misi 4');
await bukaMisi(beni, 4);
await pilih(beni, y);
await beni.waitForSelector('.kuis.salah');
await lanjut(beni);
cek('salah dua kali dalam satu tim: misi tertutup, poin tetap', (await ana.waitForFunction(() => __ekspedisi.main.misi.daftar.find((m) => m.no === 4).status === 'salah').then(() => true, () => false)) && `${await angka(ana)}` === '15,3/10', await angka(ana));

// ---------- muat ulang ----------
await beni.reload();
await beni.waitForFunction(() => window.__ekspedisi?.main?.misi && document.querySelector('#artefak')?.textContent === '3/10', null, { timeout: 40_000 });
cek('HP dimuat ulang: hasil tim kembali', (await angka(beni))[0] === '15', await angka(beni));
await g.bringToFront();
await g.reload();
await g.waitForSelector('#peringkat [data-uid=merah]');
await g.waitForTimeout(800);
cek('guru dimuat ulang: hasil tim tidak hilang', /15/.test(await g.textContent('#peringkat [data-uid=merah] .nilai')) && /3\/10/.test(await g.textContent('#peringkat [data-uid=merah]')) && `${await angka(ana)}` === '15,3/10', await angka(ana));

// ---------- teman simulasi ikut, lalu akhir ----------
await g.getByRole('button', { name: 'Tambah 32 siswa simulasi' }).click();
await g.waitForTimeout(9000);
await foto(g, 'kelompok-3-guru');
await Promise.all([beni.close(), caca.close()]); // cukup satu HP dan tablet guru untuk podium 3D
await g.getByRole('button', { name: 'Akhiri sesi' }).click();
await g.getByRole('button', { name: 'Akhiri', exact: true }).click();
await g.waitForSelector('.podium-layar');
await ana.waitForSelector('.akhir', { timeout: 20_000 });
cek('seluruh anggota tim juara naik podium, sekali saja, tanpa bertumpuk', await ana.waitForFunction(() => {
  const { mesin, main } = __ekspedisi;
  if (!main.podium) return false;
  const tim = [...new Set(main.papan.filter((b) => b.selesai).map((b) => b.tim))];
  const anggota = main.papan.filter((b) => tim.includes(b.tim)).map((b) => mesin.rombongan.orang.get(b.uid));
  return anggota.length > 25 && anggota.every((o) => o?.sorot && o.gerak === 'm') && new Set(anggota.map((o) => `${o.x.toFixed(2)},${o.z.toFixed(2)}`)).size === anggota.length;
}, null, { timeout: 15_000 }).then(() => true, () => false));
await g.waitForTimeout(6000);
await foto(g, 'kelompok-5-podium');
cek('Ana melihat hasil tim dan sumbangannya', /Tim Merah peringkat [12] dari 2/.test(await ana.textContent('.ringkas')) && /Sumbanganmu 15 poin dari 2/.test(await ana.textContent('.ringkas')), await ana.textContent('.ringkas'));
await foto(ana, 'kelompok-4-akhir');
await g.locator('.podium-layar').getByRole('button', { name: 'Tutup' }).click();
const [u] = await Promise.all([g.waitForEvent('download'), g.getByRole('button', { name: 'Unduh nilai (CSV)' }).click()]);
const csv = fs.readFileSync(await u.path(), 'utf8').split('\r\n');
cek('unduhan memuat sumbangan, poin tim, nilai tim', /sumbangan_poin","skor_tim","nilai_tim_0_100/.test(csv[0]) && csv.some((l) => /"Ana","Tim Merah","15",/.test(l)), csv.slice(0, 4));
cek('tanpa galat JavaScript', !galat.length, galat);
await b.close();
console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS');
process.exit(gagal ? 1 : 0);
