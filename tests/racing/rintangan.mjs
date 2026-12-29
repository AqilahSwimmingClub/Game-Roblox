/** Uji browser: rintangan, perisai, salah arah, drone penyelamat, validasi putaran, jalan pintas, dan kotak palsu. */
import { akhiri, b as _b, cek, foto, halaman } from './alat.mjs';
void _b;
const BASE = process.env.BASE ?? 'http://localhost:4182/racing/';
const s = await halaman('siswa', { width: 844, height: 390 });
await s.goto(`${BASE}?demo&uji&grafis=${process.env.GRAFIS ?? 'rendah'}`);
await s.click('#coba');
await s.click('[data-cup=nature]');
await s.waitForSelector('.garasi', { timeout: 40_000 });
await s.click('[data-pembalap="0"]');
await s.click('text=BALAPAN');
await s.waitForFunction(() => window.__racing?.main?.fase === 'balap', null, { timeout: 60_000 });
const B = (f, x) => s.evaluate(`(${f})(__racing.main.balap, ${JSON.stringify(x ?? null)})`);
// diperiksa berkala dari luar halaman: CSP server melarang waitForFunction dengan teks
const tunggu = async (f, ms = 12_000) => {
  for (const t = Date.now(); Date.now() - t < ms; await s.waitForTimeout(60)) if (await B(f)) return true;
  return false;
};
/** Beberapa detik permainan tanpa menunggu gambar, dengan masukan tetap. */
const maju = (detik, m) => s.evaluate(([n, m]) => { const b = __racing.main.balap; const e = []; const asli = b.saat.kabar; b.saat.kabar = (j, i) => (e.push(j), asli(j, i)); for (let i = 0; i < n * 60; i++) b.langkah(1 / 60, m, 'main'); b.saat.kabar = asli; return e; }, [detik, m]);
const LURUS = { belok: 0, gas: true, drift: false };

// kotak soal dikosongkan supaya kuis tidak menyela
await s.evaluate(() => { __racing.main.antrean = []; });
// rintangan: tersentuh = melambat sebentar, perisai = tembus
const tabrak = (kebal) => s.evaluate(async (kebal) => {
  const b = __racing.main.balap;
  const jam = b.saat.jam;
  const r = b.L.rintangan.find((x) => x.j === 'gelinding');
  // hentikan waktu saat bola berada di tengah jalan, lalu melaju lurus ke arahnya
  b.saat.jam = () => 1000 * r.kala;
  b.loncat(r.d - 4 - 16, { l: 0, v: 28 });
  b.efek = { perisai: kebal ? 5 : 0, topeng: 0, aman: 0 };
  let lambat = 0;
  let kabar = 0;
  const asli = b.saat.kabar;
  b.saat.kabar = (j, i) => (j === 'rintangan' && kabar++, asli(j, i));
  for (let i = 0; i < 240; i++) b.langkah(1 / 60, { belok: 0, gas: true, drift: false }, 'main'), b.k.v < 18 && (lambat += 1 / 60), i === 45 && (b.saat.jam = jam);
  b.saat.kabar = asli;
  return { lambat, kabar, v: b.k.v, perisai: b.efek.perisai };
}, kebal);
const t1 = await tabrak(false);
cek('batu menggelinding: kart terpental dan melambat 0,3–2 detik lalu melaju lagi', t1.kabar === 1 && t1.lambat > 0.3 && t1.lambat < 2 && t1.v > 24, t1);
await foto(s, 'rintangan-kena');
const t2 = await tabrak(true);
cek('dengan Perisai kart menembus dan Perisai tidak habis terpakai', t2.kabar === 0 && t2.lambat === 0 && t2.perisai > 0, t2);

// salah arah: peringatan di layar, lalu dijemput drone
await B((b) => (b.loncat(b.L.panjang * 0.4, { psi: Math.PI, v: 14, balik: true }), (b.efek.aman = 0)));
const t0 = Date.now();
await s.keyboard.down('ArrowUp');
const awas = await s.waitForSelector('.salah-arah:not([hidden])', { timeout: 20_000 }).then(() => true, () => false);
cek('SALAH ARAH! muncul di layar', awas && (await s.locator('.salah-arah').innerText()).includes('SALAH ARAH'));
await foto(s, 'salah-arah');
cek('drone datang menjemput', await tunggu((b) => !!b.tolong, 20_000), Date.now() - t0);
await foto(s, 'drone');
cek('kart kembali menghadap arah yang benar di tengah jalan', await tunggu((b) => !b.tolong && Math.abs(b.k.psi) < 0.6 && b.k.maju > 5 && Math.abs(b.k.l) < 9, 20_000), await B((b) => ({ ...b.k })));
await s.keyboard.up('ArrowUp');
cek('peringatan hilang', await s.locator('.salah-arah').isHidden());

// lama peringatan dan penjemputan dalam detik permainan
const lama = await s.evaluate(() => { const b = __racing.main.balap; b.loncat(b.L.panjang * 0.4, { psi: Math.PI, v: 14 }); b.efek.aman = 0; const e = {}; for (let i = 0; i < 400 && !e.pulih; i++) { b.langkah(1 / 60, { belok: 0, gas: true }, 'main'); if (b.salah.tampil) e.awas ??= i / 60; if (b.tolong) e.jemput ??= i / 60; else if (e.jemput) e.pulih = i / 60; } return e; });
cek('peringatan ±2 detik, dijemput 3–4 detik, pulih ±1 detik kemudian', lama.awas > 1.9 && lama.awas < 2.3 && lama.jemput > 3 && lama.jemput < 4 && lama.pulih - lama.jemput < 1.4, lama);

// putaran hanya sah lewat tiga gerbang
const lap = await s.evaluate(() => {
  const b = __racing.main.balap;
  const p = b.L.panjang;
  const hasil = {};
  const jalan = (d0, d1) => { for (let d = d0; d < d1; d += 5) { b.k.d = d; b.k.l = 0; const s = b.sah.langkah(d, d + 5); if (s === 'putaran') hasil.sah = (hasil.sah ?? 0) + 1; if (s === 'taksah') hasil.taksah = (hasil.taksah ?? 0) + 1; } };
  b.loncat(5);
  hasil.awal = b.putaran;
  for (let i = 0; i < 4; i++) b.sah.langkah(5, -30), jalan(-30, 5);
  hasil.bolakBalik = b.putaran;
  b.loncat(5);
  b.sah.langkah(p - 3, p + 3) === 'taksah' && (hasil.potong = true);
  b.loncat(5);
  jalan(5, p + 10);
  hasil.penuh = b.putaran;
  b.loncat(p * 0.4, { v: 26 });
  return hasil;
});
cek('bolak-balik di garis start tidak menambah putaran; satu putaran penuh menambah satu', lap.awal === 1 && lap.bolakBalik === 1 && lap.potong && lap.penuh === 2 && lap.sah === 1, lap);

// jalan pintas: terlalu pelan jatuh ke air lalu diselamatkan
const jatuh = await s.evaluate(() => { const b = __racing.main.balap; const c = b.L.pintas; b.loncat(c.bibir - 3, { l: b.L.pintasDi(c.bibir - 3).l, v: 9 }); b.efek.aman = 9; let e = null; for (let i = 0; i < 200 && !e; i++) b.langkah(1 / 60, { belok: 0, gas: false }, 'main'), (e = b.tolong?.sebab); return { e, cocok: !!c.jurang }; });
cek('jatuh ke jurang jalan pintas: dijemput, bukan mengulang dari awal', jatuh.e === 'jatuh', jatuh);
await s.waitForTimeout(500);
await foto(s, 'jatuh');
cek('diturunkan lagi di jalan utama', await tunggu((b) => !b.tolong && Math.abs(b.k.l) < 11 && b.k.d > b.L.panjang * 0.08, 20_000), await B((b) => ({ ...b.k })));

// kotak palsu
await B((b) => { b.loncat(b.L.panjang * 0.4, { v: 0 }); b.efek = { perisai: 0, topeng: 0, aman: 0 }; b.jeli = [{ dari: 'uid-lain', tim: null, a: b.a, d: b.k.d + 11, l: 0, sisa: 40 }]; });
await s.waitForTimeout(300);
await foto(s, 'kotak-palsu');
await B((b) => { b.loncat(b.L.panjang * 0.4, { v: 26 }); b.efek.aman = 0; });
await maju(1, LURUS);
cek('menabrak kotak palsu: kart kehilangan laju dan kotaknya habis', await B((b) => !b.jeli.length && b.kenal != null && b.k.d > b.L.panjang * 0.4 + 5));
// setir dan rem di layar sentuh
cek('tombol Rem ada dan cukup besar untuk jari', await s.locator('.bulat.rem').boundingBox().then((x) => x && x.width >= 44 && x.height >= 44));
await akhiri();
