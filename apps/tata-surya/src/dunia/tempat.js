/**
 * Bentuk keempat tujuan sebagai angka murni (tanpa 3D): tinggi tanah, halangan, titik misi, kendaraan, dan pembagian soal.
 * Hasilnya sama di semua HP dan tablet guru, jadi yang dikirim lewat internet cukup posisi pemain.
 * Satuan meter. Roket di utara (−z), titik mulai di tengah menghadap roket.
 */
import { acakBenih } from '../../../ekspedisi/src/aturan.js';
import { acakTitik, campur, derau, halus } from '../../../ekspedisi/src/dunia/derau.js';

const { sin, cos, hypot, min, max, PI, atan2, floor, abs } = Math;
/** Tepi daerah jelajah, setengah lebar jaring tanah, dan ukuran petaknya. */
export const BATAS = 250;
export const LEBAR = 290;
export const PETAK = 2.5;
export const HAMPA = -60; // tidak ada pijakan (celah antar-platform Jupiter)
export const ROKET = { x: 0, z: -24, r: 7 };
export const MULAI = { x: 0, z: 3, arah: PI };
const TITIK_TIAP_PLANET = 25;
export const JUMLAH_KRISTAL = 20;

/** g = gravitasi di permainan (dibuat lebih besar dari aslinya supaya tetap enak dikendalikan), lompat = kecepatan awal. */
export const PLANET = [
  { id: 'bulan', nama: 'Bulan', julukan: 'Basecamp Awal', g: 2.7, lompat: 5, kendaraan: 'rover', warna: '#c9ced6', data: [['Gravitasi', '1/6 Bumi'], ['Suhu siang', '120 °C'], ['Jarak dari Bumi', '384.400 km']], fakta: ['Di Bulan tidak ada udara, jadi langitnya hitam walau siang hari.', 'Jejak kaki astronot di Bulan bisa bertahan jutaan tahun karena tidak ada angin.', 'Bulan mengelilingi Bumi sekali dalam kira-kira 27 hari.', 'Kawah Bulan terbentuk karena tertabrak batu angkasa.'] },
  { id: 'mars', nama: 'Mars', julukan: 'Lembah Merah', g: 5.6, lompat: 6.4, kendaraan: 'rover', warna: '#e2814a', data: [['Gravitasi', '1/3 Bumi'], ['Suhu rata-rata', '−63 °C'], ['Satu hari', '24 jam 37 menit']], fakta: ['Mars merah karena tanahnya mengandung besi berkarat.', 'Gunung tertinggi di Tata Surya, Olympus Mons, ada di Mars.', 'Mars punya dua bulan kecil: Phobos dan Deimos.', 'Angin di Mars bisa membawa badai debu yang menutupi seluruh planet.'] },
  { id: 'jupiter', nama: 'Jupiter', julukan: 'Stasiun Awan Raksasa', g: 11, lompat: 7, kendaraan: 'hover', warna: '#e6a869', data: [['Ukuran', '11 kali Bumi'], ['Satu hari', '10 jam'], ['Jumlah bulan', 'lebih dari 90']], fakta: ['Jupiter adalah planet gas, jadi tidak punya tanah untuk dipijak.', 'Bintik Merah Raksasa di Jupiter adalah badai yang lebih besar dari Bumi.', 'Jupiter adalah planet terbesar di Tata Surya.', 'Petir di Jupiter bisa jauh lebih kuat daripada petir di Bumi.'] },
  { id: 'saturnus', nama: 'Saturnus', julukan: 'Cincin Es', g: 3.6, lompat: 5.4, kendaraan: 'hover', warna: '#a9cdf0', data: [['Cincin', 'es dan batu'], ['Satu tahun', '29 tahun Bumi'], ['Suhu', '−140 °C']], fakta: ['Cincin Saturnus tersusun dari miliaran potongan es dan batu.', 'Kamu berdiri di bulan es Saturnus. Di bawah esnya ada lautan!', 'Saturnus sangat ringan: seandainya ada kolam raksasa, ia akan mengapung.', 'Semburan air di bulan Enceladus menyembur sampai ke luar angkasa.'] },
];
export const nomorPlanet = (id) => PLANET.findIndex((p) => p.id === id);

/**
 * Tempat bernama yang bisa ditemukan. r = jari-jari; y = tinggi pelatarannya, lereng = jarak sampai kembali ke tanah biasa
 * (tanpa y: tanahnya dibiarkan, misalnya dasar kawah). Di Jupiter setiap tempat adalah satu platform (diisi di bawah).
 */
export const LOKASI = {
  bulan: [
    { nama: 'Kota Bulan', x: -128, z: -96, r: 26, y: 0, fakta: 'Kelak manusia bisa tinggal di Bulan di dalam kubah yang diisi udara.' },
    { nama: 'Teleskop Kawah', x: 138, z: 82, r: 40, fakta: 'Sisi jauh Bulan sangat sunyi dari sinyal radio, cocok untuk teleskop.' },
    { nama: 'Situs Pendaratan', x: 30, z: 172, r: 20, y: 0, fakta: 'Manusia pertama mendarat di Bulan pada tahun 1969 dengan Apollo 11.' },
    { nama: 'Tambang Bulan', x: -150, z: 92, r: 24, y: -2, fakta: 'Di kawah kutub Bulan yang selalu gelap tersimpan es air.' },
    { nama: 'Gerbang Batu', x: 152, z: -92, r: 22, y: 1, fakta: 'Batuan Bulan yang dibawa ke Bumi berumur sampai 4 miliar tahun.' },
    { nama: 'Puncak Observatorium', x: -12, z: -186, r: 13, y: 23, lereng: 56, fakta: 'Tanpa udara, bintang di langit Bulan tidak berkelap-kelip.' },
  ],
  mars: [
    { nama: 'Gunung Olympus', x: -140, z: 134, r: 24, fakta: 'Olympus Mons tingginya kira-kira 2,5 kali Gunung Everest.' },
    { nama: 'Kota Merah', x: -140, z: -92, r: 28, y: 1, fakta: 'Rumah di Mars perlu dinding tebal untuk menahan radiasi.' },
    { nama: 'Kutub Es', x: 0, z: -186, r: 40, y: -1, fakta: 'Kutub Mars punya es air dan es karbon dioksida.' },
    { nama: 'Taman Lengkung', x: 162, z: 118, r: 26, y: 0, fakta: 'Angin dan pasir mengikis batuan selama jutaan tahun.' },
    { nama: 'Museum Rover', x: 156, z: -104, r: 22, y: 0, fakta: 'Rover Opportunity bekerja di Mars hampir 15 tahun.' },
    { nama: 'Dasar Ngarai', x: 78, z: 68, r: 13, fakta: 'Valles Marineris, ngarai di Mars, panjangnya lebih dari 4.000 km.' },
  ],
  jupiter: [],
  saturnus: [
    { nama: 'Ladang Geiser', x: -142, z: 62, r: 30, fakta: 'Geiser Enceladus menyemburkan uap air dan butiran es ke angkasa.' },
    { nama: 'Hutan Kristal', x: 132, z: 128, r: 34, y: 0, fakta: 'Pada suhu −140 °C, es sekeras batu.' },
    { nama: 'Danau Beku', x: -16, z: -178, r: 46, y: -2, fakta: 'Di bawah es Enceladus ada lautan asin yang hangat.' },
    { nama: 'Gerbang Es', x: 154, z: -72, r: 24, y: 1, fakta: 'Cincin Saturnus lebarnya ratusan ribu km, tetapi tebalnya hanya puluhan meter.' },
    { nama: 'Kota Es', x: -134, z: -108, r: 26, y: 0, fakta: 'Saturnus punya lebih dari 140 bulan.' },
    { nama: 'Puncak Cincin', x: 12, z: 186, r: 13, y: 25, lereng: 58, fakta: 'Galileo pertama kali melihat cincin Saturnus pada tahun 1610.' },
  ],
};
const ratakan = (id, x, z, y) => {
  for (const l of LOKASI[id]) {
    if (l.y === undefined) continue;
    const d = hypot(x - l.x, z - l.z);
    const luar = l.lereng ?? l.r * 1.7;
    if (d < luar) y = campur(l.y, y, halus(l.r, luar, d));
  }
  return y;
};
const datar = (x, z, r0 = 34, r1 = 54) => halus(r0, r1, hypot(x, z + 8));
const lapis = (x, z, s) => derau(x / s + 31, z / s + 17) - 0.5;
/** Perbukitan yang mengelilingi daerah jelajah. */
const pagar = (x, z, tinggi) => {
  const d = hypot(x, z);
  return halus(BATAS - 14, LEBAR, d) * tinggi * (0.55 + derau(x / 30 + 5, z / 30 + 60) * 0.9) + halus(LEBAR, 540, d) * tinggi * 1.5 * derau(x / 70 + 9, z / 70 + 3);
};

// ---------- Bulan ----------
const KAWAH = (() => {
  const r = acakBenih(1969);
  const l = [{ x: 58, z: 40, r: 24 }, { x: -62, z: 46, r: 19 }, { x: 66, z: -48, r: 17 }, { x: -72, z: -44, r: 21 }, { x: 138, z: 82, r: 47 }, { x: 60, z: 128, r: 27 }, { x: -92, z: 176, r: 30 }, { x: 82, z: -172, r: 28 }, { x: -208, z: 10, r: 26 }];
  for (let i = 0; i < 4000 && l.length < 150; i++) {
    const c = { x: (r() - 0.5) * 500, z: (r() - 0.5) * 500, r: 3.6 + r() ** 2.4 * 12 };
    if (hypot(c.x, c.z + 8) > 36 + c.r && LOKASI.bulan.every((k) => k.y === undefined || hypot(k.x - c.x, k.z - c.z) > (k.lereng ?? k.r * 1.3) * 0.8 + c.r) && l.every((k) => hypot(k.x - c.x, k.z - c.z) > (k.r + c.r) * 1.12)) l.push(c);
  }
  return l;
})();
function bulan(x, z) {
  let y = lapis(x, z, 34) * 7 + lapis(x, z, 13) * 1.7 + lapis(x, z, 5) * 0.32;
  for (const c of KAWAH) {
    const [dx, dz, luar] = [x - c.x, z - c.z, c.r * 1.9];
    if (dx > luar || dx < -luar || dz > luar || dz < -luar) continue;
    const d = hypot(dx, dz) / c.r;
    if (d > 1.9) continue;
    const bibir = Math.exp(-((d - 1) ** 2) * (d < 1 ? 26 : 7)) * c.r * 0.13;
    y = campur(y, (d < 1 ? (max(d, 0.32) ** 2 - 1) * c.r * 0.27 : 0) + bibir + y * 0.4, d < 1 ? 1 : max(0, 1 - (d - 1) / 0.9)) ;
  }
  return ratakan('bulan', x, z, y * datar(x, z)) + pagar(x, z, 34);
}

// ---------- Mars ----------
export const ngaraiX = (z) => 72 + sin(z / 31) * 12 + sin(z / 13 + 1) * 3.5;
const GUNUNG = LOKASI.mars[0];
/** 0..1: seberapa tertutup es tanah di sekitar kutub Mars. */
export const esMars = (x, z) => halus(66, 34, hypot(x - LOKASI.mars[2].x, z - LOKASI.mars[2].z) + (derau(x / 9, z / 9) - 0.5) * 22);
const MESA = [{ x: -78, z: 52, r: 17, t: 15 }, { x: -46, z: 84, r: 11, t: 11 }, { x: -84, z: -52, r: 14, t: 17 }, { x: 24, z: 88, r: 10, t: 9 }, { x: 34, z: -84, r: 13, t: 13 }, { x: 128, z: 24, r: 18, t: 18 }, { x: 206, z: 40, r: 16, t: 22 }, { x: -30, z: 176, r: 20, t: 17 }, { x: 120, z: 200, r: 15, t: 14 }, { x: -206, z: 20, r: 20, t: 24 }, { x: -70, z: -180, r: 17, t: 15 }, { x: 122, z: -190, r: 18, t: 19 }, { x: 214, z: -50, r: 12, t: 13 }];
const undak = (t, n) => (floor(t * n) + halus(0.35, 0.95, (t * n) % 1)) / n; // tebing berlapis
function mars(x, z) {
  const gumuk = sin((x * 0.55 + z + lapis(x, z, 40) * 46) / 9.5);
  let y = lapis(x, z, 42) * 10 + lapis(x, z, 15) * 2.4 + (gumuk * 0.5 + 0.5) ** 1.7 * 1.25 * halus(-0.15, 0.25, lapis(x, z, 55)) + lapis(x, z, 5) * 0.22;
  for (const m of MESA) {
    const d = hypot(x - m.x, z - m.z) * (0.86 + derau(x / 7, z / 7) * 0.32);
    y += undak(halus(m.r * 1.5, m.r * 0.72, d), 3) * m.t;
  }
  const d = abs(x - ngaraiX(z)) + (derau(x / 8 + 3, z / 8) - 0.5) * 6;
  y -= undak(halus(29, 7, d), 4) * 17 * halus(-150, -105, z) * halus(235, 180, z);
  // gunung berapi landai dengan kaldera di puncaknya
  const u = hypot(x - GUNUNG.x, z - GUNUNG.z);
  if (u < 100) {
    const b = halus(98, 20, u);
    y = campur(y, 38 * b ** 1.25 + lapis(x, z, 12) * 2.6 * (1 - b) - 8 * halus(17, 9, u), halus(100, 74, u));
  }
  return ratakan('mars', x, z, y * datar(x, z)) + pagar(x, z, 38) * halus(26, 44, abs(x - ngaraiX(z)));
}

// ---------- Saturnus (bulan es) ----------
const RETAK = [{ x: -56, z: 34, a: 0.5, p: 62 }, { x: 52, z: 58, a: -0.35, p: 56 }, { x: 60, z: -38, a: 1.0, p: 50 }, { x: -66, z: -42, a: -0.7, p: 48 }, { x: -142, z: 62, a: 0.2, p: 44 }, { x: -150, z: 78, a: -0.5, p: 40 }, { x: 60, z: 190, a: 0.4, p: 60 }, { x: 96, z: -160, a: -0.9, p: 64 }, { x: -200, z: -40, a: 1.2, p: 56 }, { x: 196, z: 40, a: 1.4, p: 60 }];
const keRetak = (x, z) => min(...RETAK.map((r) => {
  const dx = x - r.x, dz = z - r.z;
  const u = dx * cos(r.a) + dz * sin(r.a), v = -dx * sin(r.a) + dz * cos(r.a);
  return hypot(max(0, abs(u) - r.p / 2), v + sin(u / 6) * 1.8);
}));
export const SEMBUR = RETAK.flatMap((r) => [-0.3, 0.08, 0.38].map((k) => ({ x: r.x + cos(r.a) * r.p * k, z: r.z + sin(r.a) * r.p * k })));
function saturnus(x, z) {
  let y = lapis(x, z, 38) * 9 + lapis(x, z, 14) * 1.9;
  y = campur(y, floor(y / 1.5) * 1.5 + 0.7, 0.5); // lembaran es bertingkat
  y -= halus(3.4, 0.4, keRetak(x, z)) * 1.5;
  return ratakan('saturnus', x, z, y * datar(x, z)) + pagar(x, z, 40);
}

// ---------- Jupiter ----------
/** Platform melayang: tengah, lalu tiga lingkaran (6, 9, 12). `dari` = platform di lingkaran dalam yang menyambungnya. */
export const PLATFORM = [{ x: 0, z: -8, r: 28, y: 0 }];
for (const [n, jarak, r, geser, dalam] of [[6, 74, 15, 0.35, [0, 1]], [9, 144, 17, 0.1, [1, 7]], [12, 216, 18.5, 0.3, [7, 16]]])
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * PI + geser;
    const k = PLATFORM.length;
    const p = { x: sin(a) * jarak * (1 + (acakTitik(k, 3) - 0.5) * 0.07), z: -8 + cos(a) * jarak, r: r - (k % 3) * 1.2, y: (acakTitik(k, 8) - 0.5) * 9 };
    p.dari = PLATFORM.slice(...dalam).reduce((b, q, m) => (hypot(q.x - p.x, q.z - p.z) < hypot(PLATFORM[b].x - p.x, PLATFORM[b].z - p.z) ? m + dalam[0] : b), dalam[0]);
    PLATFORM.push(p);
  }
/** Tempat bernama di Jupiter: platform ke-p. */
for (const [p, nama, fakta] of [
  [16, 'Dermaga Kapal', 'Wahana Juno mengelilingi Jupiter sejak tahun 2016.'],
  [19, 'Ladang Kincir', 'Angin di Jupiter bisa bertiup lebih dari 400 km per jam.'],
  [21, 'Menara Petir', 'Petir Jupiter pertama kali terlihat oleh wahana Voyager 1.'],
  [24, 'Kebun Awan', 'Satu tahun di Jupiter sama dengan hampir 12 tahun di Bumi.'],
  [26, 'Pos Bintik Merah', 'Bintik Merah Raksasa sudah diamati lebih dari 150 tahun.'],
  [11, 'Kilang Gas', 'Jupiter hampir seluruhnya terdiri dari hidrogen dan helium.'],
]) LOKASI.jupiter.push({ nama, fakta, p, x: PLATFORM[p].x, z: PLATFORM[p].z, r: PLATFORM[p].r });
const sambung = (a, b) => {
  const [p, q] = [PLATFORM[a], PLATFORM[b]];
  const d = hypot(q.x - p.x, q.z - p.z);
  const [ux, uz] = [(q.x - p.x) / d, (q.z - p.z) / d];
  return { a, b, x0: p.x + ux * (p.r - 1.2), z0: p.z + uz * (p.r - 1.2), y0: p.y, x1: q.x - ux * (q.r - 1.2), z1: q.z - uz * (q.r - 1.2), y1: q.y, lebar: 3.1, ux, uz, panjang: d - p.r - q.r + 2.4 };
};
const lingkar = (a, n) => Array.from({ length: n }, (_, i) => sambung(a + i, a + ((i + 1) % n)));
export const JEMBATAN = [...PLATFORM.slice(1).map((p, i) => sambung(p.dari, i + 1)), ...lingkar(1, 6), ...lingkar(7, 9), ...lingkar(16, 12)];
export const platformDi = (x, z, longgar = 0) => PLATFORM.findIndex((p) => hypot(x - p.x, z - p.z) <= p.r + longgar);
function jupiter(x, z) {
  const i = platformDi(x, z);
  if (i >= 0) return PLATFORM[i].y;
  let y = HAMPA;
  for (const j of JEMBATAN) {
    const u = (x - j.x0) * j.ux + (z - j.z0) * j.uz;
    if (u < 0 || u > j.panjang || abs(-(x - j.x0) * j.uz + (z - j.z0) * j.ux) > j.lebar) continue;
    y = max(y, campur(j.y0, j.y1, u / j.panjang));
  }
  return y;
}

const RUMUS = { bulan, mars, jupiter, saturnus };
/** Jaring tanah yang sama persis dengan yang digambar, jadi kaki dan roda selalu menempel. */
const N = (LEBAR * 2) / PETAK + 1;
const jaring = {};
export function jaringTanah(id) {
  if (jaring[id]) return jaring[id];
  const t = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) t[j * N + i] = RUMUS[id](i * PETAK - LEBAR, j * PETAK - LEBAR);
  return (jaring[id] = t);
}
export const RUAS = N;
/** Tinggi pijakan di (x,z). Di luar jaring dipakai rumusnya langsung. */
export function tinggi(id, x, z) {
  if (id === 'jupiter') return jupiter(x, z);
  const a = (x + LEBAR) / PETAK;
  const b = (z + LEBAR) / PETAK;
  if (a < 0 || b < 0 || a >= N - 1 || b >= N - 1) return RUMUS[id](x, z);
  const t = jaringTanah(id);
  const i = floor(a);
  const j = floor(b);
  const [u, v] = [a - i, b - j];
  const [p, q, r, s] = [t[j * N + i], t[j * N + i + 1], t[(j + 1) * N + i], t[(j + 1) * N + i + 1]];
  return u + v <= 1 ? p + (q - p) * u + (r - p) * v : s + (r - s) * (1 - u) + (q - s) * (1 - v);
}

// ---------- bangunan & halangan ----------
/** Bangunan tetap; `r` = jari-jari yang tidak bisa ditembus, `t` = tingginya. */
export const KUBAH = { x: -37, z: -12, r: 13, pintu: 0 }; // pintu menghadap +x
export const BANGUNAN = {
  bulan: [{ j: 'modul', x: -26, z: -16, r: 4.6, t: 5 }, { j: 'modul', x: -36, z: -8, r: 4.6, t: 5 }, { j: 'parabola', x: -23, z: 4, r: 1.6, t: 6 }, { j: 'pendarat', x: 27, z: -14, r: 3.4, t: 7 }, { j: 'bendera', x: 7, z: -5, r: 0.25, t: 5 }, { j: 'surya', x: 25, z: 5, r: 1.5, t: 3, a: -0.4 }, { j: 'surya', x: 31, z: 3, r: 1.5, t: 3, a: -0.4 }],
  mars: [...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ j: 'surya', x: 24 + (i % 4) * 5.6, z: -18 + floor(i / 4) * 8, r: 1.5, t: 3, a: 0 })), { j: 'modul', x: -22, z: 9, r: 4.6, t: 5 }, { j: 'parabola', x: 21, z: 6, r: 1.6, t: 6 }, { j: 'bendera', x: 7, z: -5, r: 0.25, t: 5 }],
  jupiter: [{ j: 'menara', x: -19, z: -13, r: 3.6, t: 16 }, { j: 'reaktor', x: 19, z: -15, r: 3, t: 8 }, { j: 'parabola', x: 20, z: 3, r: 1.6, t: 6 }, { j: 'bendera', x: 7, z: -5, r: 0.25, t: 5 }, ...PLATFORM.slice(1).filter((_, i) => !LOKASI.jupiter.some((l) => l.p === i + 1)).map((p, i) => ({ j: i % 3 === 0 ? 'peti' : i % 3 === 1 ? 'antena' : 'reaktorKecil', x: p.x + sin(i * 2.3) * p.r * 0.45, z: p.z + cos(i * 2.3) * p.r * 0.45, r: 1.5, t: 3 }))],
  saturnus: [{ j: 'modul', x: -27, z: -15, r: 4.6, t: 5 }, { j: 'menara', x: 26, z: -15, r: 3.6, t: 16 }, { j: 'parabola', x: -21, z: 5, r: 1.6, t: 6 }, { j: 'bendera', x: 7, z: -5, r: 0.25, t: 5 }, { j: 'bor', x: 24, z: 5, r: 2.4, t: 8 }],
};
/** Isi tiap tempat: [prefab, geser x, geser z, r, tinggi, arah?, tiang?]. tiang = kaki-kaki yang menghalangi (bukan lingkaran penuh). */
const LENGKUNG = [[-5.6, 0, 1.9], [5.6, 0, 1.9]];
const kota = (menara) => [[menara, 0, -2, 3.6, 16], ['kubahKecil', -15, -9, 6.6, 7], ['kubahKecil', 15, -8, 6.6, 7], ['kubahKecil', 0, 17, 6.6, 7], ['modul', -16, 11, 4.6, 5], ['modul', 16, 12, 4.6, 5], ['antena', 6, -17, 1.2, 8], ['peti', -6, -16, 1.6, 2]];
const ISI = {
  bulan: [
    kota('menara'),
    [['teleskop', 0, 0, 3.2, 12], ['modul', -24, 12, 4.6, 5], ['antena', 19, -15, 1.2, 8]],
    [['pendarat', 0, 0, 3.4, 7], ['bendera', 8, 5, 0.25, 5], ['roverTua', -9, 7, 1.9, 3], ['peti', 10, -8, 1.6, 2]],
    [['bor', -8, -6, 2.4, 8], ['bor', 9, -9, 2.4, 8], ['tangki', 12, 8, 3, 7], ['peti', -3, 9, 1.6, 2], ['peti', -14, 6, 1.6, 2], ['antena', 0, -17, 1.2, 8]],
    [['lengkung', 0, 0, 0, 0, 0.3, LENGKUNG], ['lengkung', -13, 9, 0, 0, 1.4, LENGKUNG], ['lengkung', 12, -11, 0, 0, -0.7, LENGKUNG]],
    [['observatorium', 0, -3, 4.8, 8], ['surya', -9, 4, 1.5, 3], ['surya', 9, 4, 1.5, 3]],
  ],
  mars: [
    [['antena', 11, -17, 1.2, 8], ['bendera', -14, -14, 0.25, 5]],
    [...kota('menara'), ['surya', -26, 0, 1.5, 3], ['surya', 26, 0, 1.5, 3]],
    [['bor', 0, 0, 2.4, 8], ['modul', -16, -12, 4.6, 5], ['tangki', 17, -10, 3, 7], ['peti', 9, 12, 1.6, 2]],
    [['lengkung', 0, 0, 0, 0, 0.2, LENGKUNG], ['lengkung', -14, 12, 0, 0, 1.2, LENGKUNG], ['lengkung', 14, -10, 0, 0, -0.9, LENGKUNG], ['lengkung', 6, 19, 0, 0, 0.7, LENGKUNG]],
    [['roverTua', 0, 0, 1.9, 3], ['roverTua', -11, -6, 1.9, 3], ['pendarat', 11, -7, 3.4, 7], ['parabola', 9, 10, 1.6, 6], ['peti', -9, 10, 1.6, 2]],
    [['antena', 7, 4, 1.2, 8]],
  ],
  jupiter: [
    [['kapal', -5.5, -3, 3.6, 5, 0.3], ['kapal', 7, 2, 3.6, 5, -0.4], ['peti', -2, 11, 1.6, 2]],
    [['kincir', 0, -2, 1.3, 15], ['kincir', -10, 6, 1.3, 15], ['kincir', 10, 6, 1.3, 15]],
    [['menaraPetir', 0, 0, 3, 24], ['reaktorKecil', -9, 7, 1.5, 3], ['reaktorKecil', 9, -7, 1.5, 3]],
    [['kubahKecil', -6, -4, 6.6, 7], ['kubahKecil', 8, 5, 6.6, 7]],
    [['observatorium', 0, 0, 4.8, 8], ['parabola', 10, 6, 1.6, 6]],
    [['tangki', -6, -4, 3, 7], ['tangki', 6, -5, 3, 7], ['reaktor', 0, 7, 3, 8]],
  ],
  saturnus: [
    [['antena', -20, -16, 1.2, 8], ['peti', 21, -14, 1.6, 2]],
    [['antena', 0, -4, 1.2, 8]],
    [['bor', -34, 20, 2.4, 8], ['modul', 34, 22, 4.6, 5]],
    [['lengkung', 0, 0, 0, 0, 0.2, LENGKUNG], ['lengkung', -14, -10, 0, 0, -1, LENGKUNG], ['lengkung', 13, 11, 0, 0, 0.9, LENGKUNG]],
    kota('menara'),
    [['observatorium', 0, -3, 4.8, 8], ['parabola', 9, 5, 1.6, 6]],
  ],
};
for (const [id, l] of Object.entries(ISI)) l.forEach((isi, k) => isi.forEach(([j, x, z, r, t, a, tiang]) => BANGUNAN[id].push({ j, x: LOKASI[id][k].x + x, z: LOKASI[id][k].z + z, r, t, a, tiang, lokasi: k })));

const PARKIR = {
  bulan: [[10, 6], [-10, 6], [14, 9], [-44, 24], [44, 8], [6, 58]],
  mars: [[10, 6], [-10, 6], [14, 9], [-44, 26], [44, 14], [0, 60]],
  jupiter: [[10, 6], [-10, 6], [13, 1], ...PLATFORM.slice(1, 7).map((p) => [p.x * 0.97, p.z * 0.97 + 5])],
  saturnus: [[10, 6], [-10, 6], [14, 9], [-40, 14], [42, 16], [4, 60]],
};

const SEL = 16;
/** Halangan di sekitar (x,z), sampai 3 m di luar jari-jarinya. */
export const halangDekat = (id, x, z) => tempat(id).petak.get(floor(x / SEL) * 1000 + floor(z / SEL)) ?? [];
function susun(id) {
  const ke = nomorPlanet(id);
  const r = acakBenih(77 + ke * 13);
  const h = (x, z) => tinggi(id, x, z);
  const halang = BANGUNAN[id].flatMap((b) => (b.tiang ? b.tiang.map(([x, z, r]) => ({ x: b.x + x * cos(b.a) + z * sin(b.a), z: b.z - x * sin(b.a) + z * cos(b.a), r, t: h(b.x, b.z) + 8 })) : [{ x: b.x, z: b.z, r: b.r, t: h(b.x, b.z) + b.t }]));
  halang.push({ x: ROKET.x, z: ROKET.z, r: 2.2, t: h(ROKET.x, ROKET.z) + 14 });
  if (id === 'mars')
    for (let i = 2; i < 38; i++) {
      const a = KUBAH.pintu + (i / 40) * 2 * PI + 0.08; // dinding kubah dengan celah pintu
      halang.push({ x: KUBAH.x + cos(a) * KUBAH.r, z: KUBAH.z + sin(a) * KUBAH.r, r: 1.05, t: h(KUBAH.x, KUBAH.z) + 9 });
    }
  const parkir = PARKIR[id].map(([x, z], i) => ({ x, z, arah: atan2(-x, -30 - z) + i, jenis: PLANET[ke].kendaraan }));
  const jauh = (x, z, l, j) => l.every((p) => hypot(p.x - x, p.z - z) > j + (p.r ?? 0));
  const lega = (x, z, j) => jauh(x, z, halang, j) && (id !== 'jupiter' || JEMBATAN.every((b) => hypot(b.x0 - x, b.z0 - z) > 4.6 && hypot(b.x1 - x, b.z1 - z) > 4.6));
  /** Tempat kosong di sekitar (x,z) berjarak kira-kira `j`. */
  const cari = (l, j, sela, awal) => {
    for (let k = 0; k < 60; k++) {
      const a = awal + k * 0.6;
      const p = { x: l.x + cos(a) * j * (1 - (k % 5) * 0.06), z: l.z + sin(a) * j * (1 - (k % 5) * 0.06) };
      if (lega(p.x, p.z, sela) && jauh(p.x, p.z, parkir, 4) && jauh(p.x, p.z, bantal, 4)) return p;
    }
    return null;
  };
  const bantal = []; // bantalan loncat
  LOKASI[id].forEach((l, i) => {
    const p = cari(l, l.r * 0.78, 2.6, i * 1.7);
    if (p) parkir.push({ ...p, arah: i, jenis: PLANET[ke].kendaraan });
    const q = cari(l, l.r * 0.72, 1.6, i * 1.7 + 2.6);
    if (q) bantal.push(q);
  });
  if (id === 'jupiter') for (const i of [1, 3, 5, 8, 10, 12, 14]) bantal.push(cari(PLATFORM[i], PLATFORM[i].r * 0.7, 1.4, i));
  else for (let i = 0; i < 9; i++) bantal.push(cari({ x: 0, z: 0 }, i < 4 ? 40 : 110, 2, i * 2.4));
  for (const b of bantal) b.y = h(b.x, b.z);
  const landai = (x, z) => max(abs(h(x + 1.5, z) - h(x - 1.5, z)), abs(h(x, z + 1.5) - h(x, z - 1.5))) / 3;

  // titik misi: calon yang layak, lalu dipilih yang saling berjauhan
  const calon = [];
  if (id === 'jupiter') {
    for (const [i, p] of PLATFORM.entries())
      for (let k = 0; k < (i ? 7 : 12); k++) {
        const a = k * (i ? 0.898 : 0.524) + i;
        const j = p.r * (i ? 0.68 : 0.78);
        const [x, z] = [p.x + sin(a) * j, p.z + cos(a) * j];
        if (jauh(x, z, halang, 2.6) && jauh(x, z, parkir, 3) && jauh(x, z, bantal, 3.4) && hypot(x - ROKET.x, z - ROKET.z) > 12 && JEMBATAN.every((b) => hypot(b.x0 - x, b.z0 - z) > 4 && hypot(b.x1 - x, b.z1 - z) > 4)) calon.push({ x, z });
      }
  } else
    for (let i = 0; i < 9000 && calon.length < 900; i++) {
      const a = r() * 2 * PI;
      const d = 24 + Math.sqrt(r()) * (BATAS - 46);
      const [x, z] = [cos(a) * d, sin(a) * d];
      if (landai(x, z) < 0.3 && jauh(x, z, halang, 4) && jauh(x, z, parkir, 5) && jauh(x, z, bantal, 4) && hypot(x - ROKET.x, z - ROKET.z) > 16 && (id !== 'mars' || hypot(x - KUBAH.x, z - KUBAH.z) > KUBAH.r + 3) && (id !== 'saturnus' || SEMBUR.every((s) => hypot(s.x - x, s.z - z) > 6))) calon.push({ x, z });
    }
  const titik = [id === 'mars' ? { x: KUBAH.x - 4, z: KUBAH.z } : calon.reduce((a, b) => (abs(hypot(a.x - 14, a.z - 20)) < hypot(b.x - 14, b.z - 20) ? a : b))];
  while (titik.length < TITIK_TIAP_PLANET) {
    let baik = calon[0];
    let nilai = -1;
    for (const c of calon) {
      // tidak langsung ke ujung dunia: misi awal cukup dekat, sisanya makin jauh
      const batas = min(BATAS, 70 + titik.length * 38);
      const j = min(...titik.map((t) => hypot(t.x - c.x, t.z - c.z))) - max(0, hypot(c.x, c.z) - batas) * 3;
      if (j > nilai) [nilai, baik] = [j, c];
    }
    titik.push(baik);
  }
  for (const t of titik) Object.assign(t, { y: h(t.x, t.z), arah: atan2(MULAI.x - t.x, MULAI.z - t.z) });

  // batu besar menghalangi, batu kecil hanya hiasan
  const batu = [];
  if (id !== 'jupiter')
    for (let i = 0; i < 12000 && batu.length < 1500; i++) {
      const a = r() * 2 * PI;
      const d = 9 + Math.sqrt(r()) * (LEBAR - 20);
      const [x, z] = [cos(a) * d, sin(a) * d];
      const s = 0.13 + r() ** 5 * (hypot(x, z) > 40 ? 2.6 : 0.8);
      if (derau(x / 17 + 80, z / 17) < 0.36 || !jauh(x, z, titik, 1.6 + s) || !jauh(x, z, parkir, 3 + s) || !jauh(x, z, bantal, 2.4 + s) || LOKASI[id].some((l) => s > 0.5 && l.y !== undefined && hypot(l.x - x, l.z - z) < l.r) || !jauh(x, z, halang, 1 + s) || hypot(x - ROKET.x, z - ROKET.z) < 11 || hypot(x - MULAI.x, z - MULAI.z) < 5 || (id === 'mars' && hypot(x - KUBAH.x, z - KUBAH.z) < KUBAH.r + 7 && z > KUBAH.z - 16)) continue;
      batu.push({ x, z, y: h(x, z), s, a: r() * 6.3, b: r() * 0.7, j: floor(r() * 3), w: r() });
      if (s > 0.75) halang.push({ x, z, r: s * 0.85, t: h(x, z) + s * 1.1 });
    }
  // Hutan Kristal: batang es raksasa yang bisa dijelajahi di sela-selanya
  if (id === 'saturnus') {
    const l = LOKASI.saturnus[1];
    for (let i = 0, n = 0; i < 600 && n < 46; i++) {
      const a = r() * 2 * PI;
      const d = 6 + Math.sqrt(r()) * (l.r + 8);
      const [x, z, s] = [l.x + cos(a) * d, l.z + sin(a) * d, 1.5 + r() ** 2 * 3.4];
      if (!jauh(x, z, titik, 3 + s) || !jauh(x, z, parkir, 3.4 + s) || !jauh(x, z, bantal, 2 + s) || !jauh(x, z, halang, 2.4 + s * 0.7)) continue;
      n++;
      batu.push({ x, z, y: h(x, z), s, a: r() * 6.3, b: 0, j: floor(r() * 3), w: r(), kristal: true });
      halang.push({ x, z, r: s * 0.7, t: h(x, z) + s * 2.4 });
    }
  }
  // sampel kristal tersembunyi: hadiah menjelajah, tidak memengaruhi nilai
  const sampel = [];
  if (id === 'jupiter')
    for (const [i, p] of PLATFORM.entries()) {
      if (!i || sampel.length >= JUMLAH_KRISTAL) continue;
      const q = cari(p, p.r * 0.6, 1.2, i * 2.3);
      if (q && jauh(q.x, q.z, titik, 2.4)) sampel.push(q);
    }
  else
    for (let i = 0; i < 6000 && sampel.length < JUMLAH_KRISTAL; i++) {
      const a = r() * 2 * PI;
      const d = 34 + Math.sqrt(r()) * (BATAS - 50);
      const p = { x: cos(a) * d, z: sin(a) * d };
      if (jauh(p.x, p.z, sampel, 24) && jauh(p.x, p.z, titik, 6) && jauh(p.x, p.z, halang, 1.2)) sampel.push(p);
    }
  for (const p of sampel) p.y = h(p.x, p.z);
  // halangan dikelompokkan per petak supaya yang diperiksa hanya yang dekat
  const petak = new Map();
  for (const b of halang)
    for (let i = floor((b.x - b.r - 3) / SEL); i <= floor((b.x + b.r + 3) / SEL); i++)
      for (let j = floor((b.z - b.r - 3) / SEL); j <= floor((b.z + b.r + 3) / SEL); j++) {
        const k = i * 1000 + j;
        petak.get(k)?.push(b) ?? petak.set(k, [b]);
      }
  const uap = id === 'saturnus' ? SEMBUR.map((s) => ({ ...s, y: h(s.x, s.z), uap: true })) : [];
  return { id, ke, halang, petak, parkir, titik, batu, sampel, bantal: [...bantal, ...uap], lokasi: LOKASI[id].map((l) => ({ ...l, y: h(l.x, l.z) })) };
}
const jadi = {};
/** Susunan lengkap satu planet (dibuat sekali). */
export const tempat = (id) => (jadi[id] ??= susun(id));

/** Bagi rata soal ke planet menurut nomornya: soal pertama di Bulan, terakhir di Saturnus. */
export function letakMisi(soal) {
  const semua = Object.entries(soal).map(([id, s]) => ({ id, no: s.no, poin: s.poin })).sort((a, b) => a.no - b.no);
  const hitung = [0, 0, 0, 0];
  return semua.map((m, i) => {
    const ke = semua.length < 4 ? i : floor((i * 4) / semua.length);
    const n = hitung[ke]++;
    const p = tempat(PLANET[ke].id);
    return { ...m, planet: ke, jenis: n % 3, ...p.titik[n % p.titik.length] };
  });
}
/** Planet yang punya misi, berurutan. */
export const rutePlanet = (misi) => [...new Set(misi.map((m) => m.planet))].sort();

/**
 * Pindahkan o sejauh (dx,dz) tanpa menembus halangan, tepi peta, atau tepi platform. true = tidak terhalang.
 * `r` = jari-jari badan, `bebas` = sedang melompat (boleh keluar platform).
 */
export function gerakkan(id, o, dx, dz, r = 0.42, bebas = false) {
  let x = o.x + dx;
  let z = o.z + dz;
  let lolos = true;
  for (const h of halangDekat(id, x, z)) {
    if (o.y > h.t - 0.2) continue;
    const a = x - h.x;
    const b = z - h.z;
    const d = hypot(a, b);
    if (d >= h.r + r) continue;
    lolos = false;
    if (d < 0.01) return false;
    x = h.x + (a / d) * (h.r + r);
    z = h.z + (b / d) * (h.r + r);
  }
  const d = hypot(x, z);
  if (d > BATAS && id !== 'jupiter') [x, z, lolos] = [(x / d) * BATAS, (z / d) * BATAS, false];
  if (id === 'jupiter' && !bebas) {
    const pijak = (a, b) => tinggi(id, a, b) > o.y - 2.5;
    if (!pijak(x, z)) {
      if (pijak(x, o.z)) z = o.z;
      else if (pijak(o.x, z)) x = o.x;
      else {
        // menyusuri tepi platform yang melengkung
        const i = platformDi(o.x, o.z, 0.3);
        if (i < 0) return false;
        const p = PLATFORM[i];
        const e = hypot(x - p.x, z - p.z);
        [x, z] = [p.x + ((x - p.x) / e) * (p.r - 0.02), p.z + ((z - p.z) / e) * (p.r - 0.02)];
      }
      lolos = false;
    }
  }
  o.x = x;
  o.z = z;
  return lolos;
}

const diKubah = (p) => hypot(p.x - KUBAH.x, p.z - KUBAH.z) < KUBAH.r;
/** Jalan siswa simulasi: lurus, tetapi lewat pintu atau memutari kubah di Mars, dan lewat jembatan di Jupiter. */
export function rute(id, dari, ke) {
  if (id === 'mars') {
    const pintu = { x: KUBAH.x + KUBAH.r + 3, z: KUBAH.z };
    const [a, b] = [diKubah(dari), diKubah(ke)];
    if (a !== b) return a ? [pintu, ...rute(id, pintu, ke)] : [...rute(id, dari, pintu), { x: ke.x, z: ke.z }];
    const [dx, dz] = [ke.x - dari.x, ke.z - dari.z];
    const u = min(1, max(0, ((KUBAH.x - dari.x) * dx + (KUBAH.z - dari.z) * dz) / (dx * dx + dz * dz || 1)));
    if (!a && hypot(dari.x + dx * u - KUBAH.x, dari.z + dz * u - KUBAH.z) < KUBAH.r + 1.8) {
      const s = dari.z + dz * u > KUBAH.z ? 1 : -1;
      return [...[dari, ke].map((p) => ({ x: KUBAH.x + (p.x > KUBAH.x ? 1 : -1) * 13, z: KUBAH.z + s * 14 })), { x: ke.x, z: ke.z }];
    }
  }
  if (id !== 'jupiter') return [{ x: ke.x, z: ke.z }];
  const dekat = (p) => PLATFORM.reduce((b, q, i) => (hypot(q.x - p.x, q.z - p.z) - q.r < hypot(PLATFORM[b].x - p.x, PLATFORM[b].z - p.z) - PLATFORM[b].r ? i : b), 0);
  const [a, b] = [dekat(dari), dekat(ke)];
  const asal = new Map([[a, null]]);
  const antre = [a];
  while (antre.length && !asal.has(b)) {
    const s = antre.shift();
    for (const j of JEMBATAN) {
      const t = j.a === s ? j.b : j.b === s ? j.a : -1;
      if (t >= 0 && !asal.has(t)) asal.set(t, { s, j }), antre.push(t);
    }
  }
  const jalan = [{ x: ke.x, z: ke.z }];
  for (let l = asal.get(b); l; l = asal.get(l.s)) {
    const ujung = [{ x: l.j.x0, z: l.j.z0 }, { x: l.j.x1, z: l.j.z1 }];
    jalan.unshift(...(l.j.a === l.s ? ujung : ujung.reverse()));
  }
  return jalan;
}
