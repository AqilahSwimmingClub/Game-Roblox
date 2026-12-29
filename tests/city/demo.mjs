/** Satu siswa di demo: 30 misi = 30 soal, nilai 100%/50%, uang, garasi, bus kilat, muat ulang, jeda, podium. */
import { FOTO, HP, catatGalat, harus, jawab, keTujuan, mulaiDemo, peramban } from './alat.mjs';

const b = await peramban();
const p = await (await b.newContext(HP)).newPage();
const galat = [];
catatGalat(p, galat);
const foto = (n) => FOTO && p.screenshot({ path: `${FOTO}/city-${n}.png` });
const keadaan = () => p.evaluate(() => {
  const { main } = window.__kota;
  return { ...main.nilai, uang: main.kota.uang, teks: main.kota.tulis(), kd: main.kota.k.kd, item: main.item.length, misi: main.misi?.no, x: main.kota.k.x, z: main.kota.k.z, saldo: Number(document.querySelector('#uang').textContent) };
});
/** Nilai yang seharusnya, dihitung terpisah dari bobot tiap soal; salah = daftar nomor urut soal yang dijawab salah. */
const harap = (dijawab, salah) => p.evaluate(([n, s]) => {
  const { antrean, poin } = window.__kota.main;
  const semua = antrean.reduce((a, id) => a + poin[id], 0);
  return Math.round((antrean.slice(0, n).reduce((a, id, i) => a + poin[id] * (s.includes(i + 1) ? 0.5 : 1), 0) / semua) * 1000) / 10;
}, [dijawab, salah]);
await mulaiDemo(p, { zona: 'pantai' });
harus((await p.evaluate(() => window.__kota.main.daftarMisi.length)) === 30, '30 soal menjadi 30 misi');
harus((await p.evaluate(() => window.__kota.main.kota.zona)) === 'pantai', 'mulai di zona pilihan');
await p.waitForSelector('.kartu-tugas:not([hidden])');

// mulai berjalan kaki di samping mobil sendiri, lalu naik
harus(await p.evaluate(() => window.__kota.main.kota.k.kaki && window.__kota.main.kota.naikApa[0] === 'masuk'), 'mulai berjalan kaki di samping mobil sendiri');
await foto('awal');
await p.click('.aksi-kota .kecil[aria-label^=Naik]');
await p.waitForFunction(() => window.__kota.main.kota.k.kd === 0);

// gas dan joystick
const a0 = await keadaan();
await p.keyboard.down('KeyW');
await p.waitForTimeout(2500);
await p.keyboard.up('KeyW');
const a1 = await keadaan();
harus(Math.hypot(a1.x - a0.x, a1.z - a0.z) > 5, 'mobil melaju dengan gas');
await foto('jalan');

await keTujuan(p);
await foto('kuis');
await jawab(p, true);
await p.waitForSelector('.hasil-misi.lulus');
harus((await p.textContent('.hasil-misi')).includes('MISSION PASSED!'), 'tulisan MISSION PASSED');
let k = await keadaan();
harus(k.benar === 1 && k.nilai === (await harap(1, [])) && k.item === 1, `benar mendapat bobot penuh dan dapat gadget (${k.nilai})`);
harus(k.skor >= 150, 'uang bertambah 150');
await keTujuan(p);
await jawab(p, false);
await p.waitForSelector('.hasil-misi.separuh');
harus(/MISI SELESAI \(50%\).*Jawaban yang benar/s.test(await p.textContent('.hasil-misi')), 'tulisan 50% dan kunci jawaban');
k = await keadaan();
harus(k.salah === 1 && k.nilai === (await harap(2, [2])) && k.item === 1, `salah mendapat separuh bobot, tanpa gadget (${k.nilai})`);
harus((await p.textContent('#misi')) === '2/30', 'progres 2/30');

// garasi: ganti kendaraan dan belanja; skor tidak berkurang
await p.waitForFunction(() => window.__kota.main.misi?.no === 3, null, { timeout: 20_000 });
await p.waitForSelector('.spanduk', { state: 'detached' });
await p.click('#garasi');
await p.click('[data-kd=heli]');
await p.click('[data-tab=cat]');
await foto('garasi');
await p.click('[data-cat="1"]');
const belanja = await keadaan();
harus(belanja.kd === 5 && (await p.evaluate(() => window.__kota.main.milik.cat)) === 1, 'ganti helikopter dan beli cat');
harus(belanja.skor - 150 === Number(await p.textContent('#saldo')), 'saldo berkurang, skor podium tetap');
await p.click('[data-cat="7"]');
harus(/kurang/.test(await p.textContent('.garasi-kota .pesan-toko')), 'uang kurang ditolak dengan jelas');
await p.click('#tutup-garasi');

// terbang: naik lalu mendarat pelan
await p.keyboard.down('Space');
await p.waitForFunction(() => window.__kota.main.kota.k.y > window.__kota.main.kota.peta.tanah(window.__kota.main.kota.k.x, window.__kota.main.kota.k.z) + 8, null, { timeout: 30_000 });
await p.keyboard.up('Space');
await foto('terbang');
await p.click('#garasi');
harus((await p.locator('.garasi-kota').count()) === 0, 'tidak bisa ganti kendaraan di udara');
await p.keyboard.down('KeyC');
await p.waitForFunction(() => !window.__kota.main.kota.k.terbang, null, { timeout: 30_000 });
await p.keyboard.up('KeyC');

// bus kilat lewat peta besar
await p.click('.minimap');
await p.waitForSelector('.peta-besar');
await foto('peta');
await p.click('.daftar-halte button:has-text("Pos Salju")');
await p.waitForFunction(() => window.__kota.main.kota.zona === 'salju');
harus(true, 'bus kilat sampai di zona salju');

// turun dari kendaraan dengan jari: jalan, jetpack, lalu naik lagi
await p.evaluate(() => (window.__kota.main.kota.k.v = 0));
const letak = () => p.evaluate(() => { const { k } = window.__kota.main.kota; return { x: k.x, y: k.y, z: k.z, kaki: k.kaki, kd: k.kd, bahan: k.bahan }; });
const kdTadi = (await letak()).kd;
await p.click('.aksi-kota .kecil[aria-label^=Turun]');
await p.waitForFunction(() => window.__kota.main.kota.k.kaki);
const pusat = async (s) => { const b = await p.locator(s).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2, b.height]; };
const j0 = await letak();
const [jx, jy, jt] = await pusat('.tongkat');
await p.mouse.move(jx, jy);
await p.mouse.down();
await p.mouse.move(jx, jy - jt * 0.4, { steps: 4 });
await p.waitForFunction(([x, z]) => Math.hypot(window.__kota.main.kota.k.x - x, window.__kota.main.kota.k.z - z) > 3, [j0.x, j0.z], { timeout: 20_000 });
await foto('jalan-kaki');
await p.mouse.up();
harus(true, 'turun dari kendaraan dan berjalan dengan tongkat');
const [gx, gy] = await pusat('.aksi-kota .gas');
const y0 = (await letak()).y;
await p.mouse.move(gx, gy);
await p.mouse.down();
await p.waitForFunction((y) => window.__kota.main.kota.k.y > y + 6, y0, { timeout: 20_000 });
await foto('jetpack');
await p.mouse.up();
harus((await letak()).bahan < 1, 'tombol Jetpack ditahan: terbang dan bahan bakarnya berkurang');
await p.waitForFunction(() => !window.__kota.main.kota.k.terbang, null, { timeout: 30_000 });
await p.click('.aksi-kota .kecil[aria-label^=Naik]');
await p.waitForFunction((kd) => window.__kota.main.kota.k.kd === kd, kdTadi, { timeout: 10_000 });
harus(true, 'mendarat meluncur, lalu naik kendaraan yang sama');

// pinjam mobil yang diparkir, lalu kembalikan dengan mengganti kendaraan
const pinjam = await p.evaluate(() => {
  const { kota } = window.__kota.main;
  const m = kota.parkiran.isi.find((q) => q.kd === 1);
  const lama = { x: kota.k.x, z: kota.k.z, a: kota.k.a, y: kota.k.y };
  kota.keluar();
  kota.k.taruh(m.x + Math.cos(m.a) * 2.4, m.z - Math.sin(m.a) * 2.4, m.a, m.y);
  return { i: m.i, lama };
});
await p.waitForSelector('.aksi-kota .kecil[aria-label="Naik mobil pinjaman"]', { timeout: 10_000 });
await foto('pinjam');
await p.click('.aksi-kota .kecil[aria-label="Naik mobil pinjaman"]');
harus(await p.evaluate((i) => window.__kota.main.kota.k.kd === 1 && window.__kota.main.kota.hilang.has(i), pinjam.i), 'mobil parkir bisa dipinjam');
await p.evaluate(({ lama }) => {
  const { kota } = window.__kota.main;
  kota.ganti(5);
  kota.taruh(lama);
}, pinjam);
harus(await p.evaluate(() => window.__kota.main.kota.hilang.size === 0 && window.__kota.main.kota.catKini === window.__kota.main.milik.cat), 'mobil pinjaman kembali ke tempat parkirnya');

// muat ulang di tengah permainan
await p.evaluate(() => window.__kota.main.simpan());
const sebelum = await keadaan();
await p.reload();
await p.waitForFunction(() => window.__kota?.main.fase === 'main' && window.__kota.main.misi, null, { timeout: 60_000 });
const sesudah = await keadaan();
harus(sesudah.selesai === 2 && sesudah.nilai === k.nilai && sesudah.misi === 3 && sesudah.skor >= sebelum.skor && sesudah.kd === 5, 'muat ulang: progres, nilai, uang, dan kendaraan tetap');
harus(Math.hypot(sesudah.x - sebelum.x, sesudah.z - sebelum.z) < 40, 'muat ulang: di tempat yang sama');

// soal tidak pernah berulang sampai habis; sisanya dijawab langsung ke penyimpanan supaya cepat
const urutan = await p.evaluate(() => window.__kota.main.antrean);
harus(new Set(urutan).size === 30, 'antrean 30 soal tanpa pengulangan');
await p.evaluate(async () => {
  const { main } = window.__kota;
  for (const id of main.antrean.slice(2, 29)) await main.sesi.jawab(id, (await main.sesi.toko.baca(`${main.sesi.akar}/kunci/${id}`)).k, false);
  main.misi = null;
  main.kota.aturMisi(main.daftarMisi[29]);
  main.misi = main.daftarMisi[29];
});
await keTujuan(p);
harus(/Misi 30 dari 30/.test(await p.textContent('.kuis header')), 'misi terakhir = soal ke-30');
await jawab(p, true);
await p.waitForSelector('#nilai-ujian', { timeout: 20_000 });
const akhir = `Nilai ujian ${String(await harap(30, [2])).replace('.', ',')}`;
harus((await p.textContent('#nilai-ujian')) === akhir, `29 benar + 1 salah = ${akhir}`);
await foto('selesai');
await p.click('#jelajah');
await p.waitForFunction(() => window.__kota.main.kota.mode === 'main');
harus((await p.evaluate(() => window.__kota.main.misi)) === null, 'jelajah bebas tanpa misi baru');
await p.click('#menu');
await p.click('.kotak-menu .tbl.hijau');
await p.waitForSelector('#nilai-akhir', { timeout: 60_000 });
await p.waitForTimeout(2500);
await foto('podium');
harus((await p.textContent('#nilai-akhir')).startsWith(akhir), 'podium menampilkan nilai yang sama');
harus(galat.length === 0, `tanpa galat (${galat.slice(0, 3).join(' | ')})`);
await b.close();
