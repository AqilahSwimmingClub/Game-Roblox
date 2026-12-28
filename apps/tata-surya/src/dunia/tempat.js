/**
 * Bentuk keempat tujuan sebagai angka murni (tanpa 3D): tinggi tanah, halangan, titik misi, kendaraan, dan pembagian soal.
 * Hasilnya sama di semua HP dan tablet guru, jadi yang dikirim lewat internet cukup posisi pemain.
 * Satuan meter. Roket di utara (−z), titik mulai di tengah menghadap roket.
 */
import { acakBenih } from '../../../ekspedisi/src/aturan.js';
import { campur, derau, halus } from '../../../ekspedisi/src/dunia/derau.js';

const { sin, cos, hypot, min, max, PI, atan2, floor, abs } = Math;
/** Tepi daerah jelajah, setengah lebar jaring tanah, dan ukuran petaknya. */
export const BATAS = 114;
export const LEBAR = 150;
export const PETAK = 2;
export const HAMPA = -60; // tidak ada pijakan (celah antar-platform Jupiter)
export const ROKET = { x: 0, z: -24, r: 7 };
export const MULAI = { x: 0, z: 3, arah: PI };
const TITIK_TIAP_PLANET = 25;

/** g = gravitasi di permainan (dibuat lebih besar dari aslinya supaya tetap enak dikendalikan), lompat = kecepatan awal. */
export const PLANET = [
  { id: 'bulan', nama: 'Bulan', julukan: 'Basecamp Awal', g: 2.7, lompat: 5, kendaraan: 'rover', warna: '#c9ced6', data: [['Gravitasi', '1/6 Bumi'], ['Suhu siang', '120 °C'], ['Jarak dari Bumi', '384.400 km']], fakta: ['Di Bulan tidak ada udara, jadi langitnya hitam walau siang hari.', 'Jejak kaki astronot di Bulan bisa bertahan jutaan tahun karena tidak ada angin.', 'Bulan mengelilingi Bumi sekali dalam kira-kira 27 hari.', 'Kawah Bulan terbentuk karena tertabrak batu angkasa.'] },
  { id: 'mars', nama: 'Mars', julukan: 'Lembah Merah', g: 5.6, lompat: 6.4, kendaraan: 'rover', warna: '#e2814a', data: [['Gravitasi', '1/3 Bumi'], ['Suhu rata-rata', '−63 °C'], ['Satu hari', '24 jam 37 menit']], fakta: ['Mars merah karena tanahnya mengandung besi berkarat.', 'Gunung tertinggi di Tata Surya, Olympus Mons, ada di Mars.', 'Mars punya dua bulan kecil: Phobos dan Deimos.', 'Angin di Mars bisa membawa badai debu yang menutupi seluruh planet.'] },
  { id: 'jupiter', nama: 'Jupiter', julukan: 'Stasiun Awan Raksasa', g: 11, lompat: 7, kendaraan: 'hover', warna: '#e6a869', data: [['Ukuran', '11 kali Bumi'], ['Satu hari', '10 jam'], ['Jumlah bulan', 'lebih dari 90']], fakta: ['Jupiter adalah planet gas, jadi tidak punya tanah untuk dipijak.', 'Bintik Merah Raksasa di Jupiter adalah badai yang lebih besar dari Bumi.', 'Jupiter adalah planet terbesar di Tata Surya.', 'Petir di Jupiter bisa jauh lebih kuat daripada petir di Bumi.'] },
  { id: 'saturnus', nama: 'Saturnus', julukan: 'Cincin Es', g: 3.6, lompat: 5.4, kendaraan: 'hover', warna: '#a9cdf0', data: [['Cincin', 'es dan batu'], ['Satu tahun', '29 tahun Bumi'], ['Suhu', '−140 °C']], fakta: ['Cincin Saturnus tersusun dari miliaran potongan es dan batu.', 'Kamu berdiri di bulan es Saturnus. Di bawah esnya ada lautan!', 'Saturnus sangat ringan: seandainya ada kolam raksasa, ia akan mengapung.', 'Semburan air di bulan Enceladus menyembur sampai ke luar angkasa.'] },
];
export const nomorPlanet = (id) => PLANET.findIndex((p) => p.id === id);

const datar = (x, z, r0 = 34, r1 = 54) => halus(r0, r1, hypot(x, z + 8));
const lapis = (x, z, s) => derau(x / s + 31, z / s + 17) - 0.5;
/** Perbukitan yang mengelilingi daerah jelajah. */
const pagar = (x, z, tinggi) => {
  const d = hypot(x, z);
  return halus(98, 150, d) * tinggi * (0.55 + derau(x / 30 + 5, z / 30 + 60) * 0.9) + halus(150, 380, d) * tinggi * 1.5 * derau(x / 70 + 9, z / 70 + 3);
};

// ---------- Bulan ----------
const KAWAH = (() => {
  const r = acakBenih(1969);
  const l = [{ x: 58, z: 40, r: 24 }, { x: -62, z: 46, r: 19 }, { x: 66, z: -48, r: 17 }, { x: -72, z: -44, r: 21 }];
  for (let i = 0; i < 900 && l.length < 44; i++) {
    const c = { x: (r() - 0.5) * 230, z: (r() - 0.5) * 230, r: 3.6 + r() ** 2.4 * 12 };
    if (hypot(c.x, c.z + 8) > 36 + c.r && l.every((k) => hypot(k.x - c.x, k.z - c.z) > (k.r + c.r) * 1.12)) l.push(c);
  }
  return l;
})();
function bulan(x, z) {
  let y = lapis(x, z, 34) * 7 + lapis(x, z, 13) * 1.7 + lapis(x, z, 5) * 0.32;
  for (const c of KAWAH) {
    const d = hypot(x - c.x, z - c.z) / c.r;
    if (d > 1.9) continue;
    const bibir = Math.exp(-((d - 1) ** 2) * (d < 1 ? 26 : 7)) * c.r * 0.13;
    y = campur(y, (d < 1 ? (max(d, 0.32) ** 2 - 1) * c.r * 0.27 : 0) + bibir + y * 0.4, d < 1 ? 1 : max(0, 1 - (d - 1) / 0.9)) ;
  }
  return y * datar(x, z) + pagar(x, z, 30);
}

// ---------- Mars ----------
const ngaraiX = (z) => 72 + sin(z / 31) * 12 + sin(z / 13 + 1) * 3.5;
const MESA = [{ x: -78, z: 52, r: 17, t: 15 }, { x: -46, z: 84, r: 11, t: 11 }, { x: -84, z: -52, r: 14, t: 17 }, { x: 24, z: 88, r: 10, t: 9 }, { x: 34, z: -84, r: 13, t: 13 }];
const undak = (t, n) => (floor(t * n) + halus(0.35, 0.95, (t * n) % 1)) / n; // tebing berlapis
function mars(x, z) {
  const gumuk = sin((x * 0.55 + z + lapis(x, z, 40) * 46) / 9.5);
  let y = lapis(x, z, 42) * 10 + lapis(x, z, 15) * 2.4 + (gumuk * 0.5 + 0.5) ** 1.7 * 1.25 * halus(-0.15, 0.25, lapis(x, z, 55)) + lapis(x, z, 5) * 0.22;
  for (const m of MESA) {
    const d = hypot(x - m.x, z - m.z) * (0.86 + derau(x / 7, z / 7) * 0.32);
    y += undak(halus(m.r * 1.5, m.r * 0.72, d), 3) * m.t;
  }
  const d = abs(x - ngaraiX(z)) + (derau(x / 8 + 3, z / 8) - 0.5) * 6;
  y -= undak(halus(29, 7, d), 4) * 17 * halus(-125, -80, z) * halus(125, 80, z);
  return y * datar(x, z) + pagar(x, z, 34) * halus(26, 44, abs(x - ngaraiX(z)));
}

// ---------- Saturnus (bulan es) ----------
const RETAK = [{ x: -56, z: 34, a: 0.5, p: 62 }, { x: 52, z: 58, a: -0.35, p: 56 }, { x: 60, z: -38, a: 1.0, p: 50 }, { x: -66, z: -42, a: -0.7, p: 48 }];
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
  return y * datar(x, z) + pagar(x, z, 36);
}

// ---------- Jupiter ----------
/** Platform melayang: tengah, enam di lingkar dalam, lima di lingkar luar. */
export const PLATFORM = [{ x: 0, z: -8, r: 28, y: 0 }];
for (let i = 0; i < 6; i++) PLATFORM.push({ x: sin(i * 1.0472 + 0.35) * 60, z: -8 + cos(i * 1.0472 + 0.35) * 57, r: 13.5, y: [2.5, -2, 4, 1, 3.5, -1.5][i] });
for (let i = 0; i < 5; i++) {
  const p = PLATFORM[[1, 2, 4, 5, 6][i]];
  const a = atan2(p.x, p.z + 8);
  PLATFORM.push({ x: p.x + sin(a) * 37, z: p.z + cos(a) * 37, r: 11.5, y: p.y + [3, -2, 2.5, -2.5, 3][i], dari: [1, 2, 4, 5, 6][i] });
}
const sambung = (a, b) => {
  const [p, q] = [PLATFORM[a], PLATFORM[b]];
  const d = hypot(q.x - p.x, q.z - p.z);
  const [ux, uz] = [(q.x - p.x) / d, (q.z - p.z) / d];
  return { a, b, x0: p.x + ux * (p.r - 1.2), z0: p.z + uz * (p.r - 1.2), y0: p.y, x1: q.x - ux * (q.r - 1.2), z1: q.z - uz * (q.r - 1.2), y1: q.y, lebar: 2.7, ux, uz, panjang: d - p.r - q.r + 2.4 };
};
export const JEMBATAN = [...[1, 2, 3, 4, 5, 6].map((i) => sambung(0, i)), ...[1, 2, 3, 4, 5, 6].map((i) => sambung(i, (i % 6) + 1)), ...[7, 8, 9, 10, 11].map((i) => sambung(PLATFORM[i].dari, i))];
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
  jupiter: [{ j: 'menara', x: -19, z: -13, r: 3.6, t: 16 }, { j: 'reaktor', x: 19, z: -15, r: 3, t: 8 }, { j: 'parabola', x: 20, z: 3, r: 1.6, t: 6 }, { j: 'bendera', x: 7, z: -5, r: 0.25, t: 5 }, ...PLATFORM.slice(1).map((p, i) => ({ j: i % 3 === 0 ? 'peti' : i % 3 === 1 ? 'antena' : 'reaktorKecil', x: p.x + sin(i * 2.3) * p.r * 0.45, z: p.z + cos(i * 2.3) * p.r * 0.45, r: 1.5, t: 3 }))],
  saturnus: [{ j: 'modul', x: -27, z: -15, r: 4.6, t: 5 }, { j: 'menara', x: 26, z: -15, r: 3.6, t: 16 }, { j: 'parabola', x: -21, z: 5, r: 1.6, t: 6 }, { j: 'bendera', x: 7, z: -5, r: 0.25, t: 5 }, { j: 'bor', x: 24, z: 5, r: 2.4, t: 8 }],
};
const PARKIR = {
  bulan: [[10, 6], [-10, 6], [14, 9], [-44, 24], [44, 8], [6, 58]],
  mars: [[10, 6], [-10, 6], [14, 9], [-44, 26], [44, 14], [0, 60]],
  jupiter: [[10, 6], [-10, 6], [13, 1], ...PLATFORM.slice(1, 7).map((p) => [p.x * 0.97, p.z * 0.97 + 5])],
  saturnus: [[10, 6], [-10, 6], [14, 9], [-40, 14], [42, 16], [4, 60]],
};

function susun(id) {
  const ke = nomorPlanet(id);
  const r = acakBenih(77 + ke * 13);
  const h = (x, z) => tinggi(id, x, z);
  const halang = BANGUNAN[id].map((b) => ({ x: b.x, z: b.z, r: b.r, t: h(b.x, b.z) + b.t }));
  halang.push({ x: ROKET.x, z: ROKET.z, r: 2.2, t: h(ROKET.x, ROKET.z) + 14 });
  if (id === 'mars')
    for (let i = 2; i < 38; i++) {
      const a = KUBAH.pintu + (i / 40) * 2 * PI + 0.08; // dinding kubah dengan celah pintu
      halang.push({ x: KUBAH.x + cos(a) * KUBAH.r, z: KUBAH.z + sin(a) * KUBAH.r, r: 1.05, t: h(KUBAH.x, KUBAH.z) + 9 });
    }
  const parkir = PARKIR[id].map(([x, z], i) => ({ x, z, arah: atan2(-x, -30 - z) + i, jenis: PLANET[ke].kendaraan }));
  const jauh = (x, z, l, j) => l.every((p) => hypot(p.x - x, p.z - z) > j + (p.r ?? 0));
  const landai = (x, z) => max(abs(h(x + 1.5, z) - h(x - 1.5, z)), abs(h(x, z + 1.5) - h(x, z - 1.5))) / 3;

  // titik misi: calon yang layak, lalu dipilih yang saling berjauhan
  const calon = [];
  if (id === 'jupiter') {
    for (const [i, p] of PLATFORM.entries())
      for (let k = 0; k < (i ? 7 : 12); k++) {
        const a = k * (i ? 0.898 : 0.524) + i;
        const j = p.r * (i ? 0.68 : 0.78);
        const [x, z] = [p.x + sin(a) * j, p.z + cos(a) * j];
        if (jauh(x, z, halang, 2.6) && jauh(x, z, parkir, 3) && hypot(x - ROKET.x, z - ROKET.z) > 12 && JEMBATAN.every((b) => hypot(b.x0 - x, b.z0 - z) > 4 && hypot(b.x1 - x, b.z1 - z) > 4)) calon.push({ x, z });
      }
  } else
    for (let i = 0; i < 4000 && calon.length < 420; i++) {
      const a = r() * 2 * PI;
      const d = 24 + Math.sqrt(r()) * 72;
      const [x, z] = [cos(a) * d, sin(a) * d];
      if (landai(x, z) < 0.3 && jauh(x, z, halang, 4) && jauh(x, z, parkir, 5) && hypot(x - ROKET.x, z - ROKET.z) > 16 && (id !== 'mars' || hypot(x - KUBAH.x, z - KUBAH.z) > KUBAH.r + 3) && (id !== 'saturnus' || SEMBUR.every((s) => hypot(s.x - x, s.z - z) > 6))) calon.push({ x, z });
    }
  const titik = [id === 'mars' ? { x: KUBAH.x - 4, z: KUBAH.z } : calon.reduce((a, b) => (abs(hypot(a.x - 14, a.z - 20)) < hypot(b.x - 14, b.z - 20) ? a : b))];
  while (titik.length < TITIK_TIAP_PLANET) {
    let baik = calon[0];
    let nilai = -1;
    for (const c of calon) {
      // tidak langsung ke ujung dunia: misi awal cukup dekat, sisanya makin jauh
      const batas = 48 + titik.length * 9;
      const j = min(...titik.map((t) => hypot(t.x - c.x, t.z - c.z))) - max(0, hypot(c.x, c.z) - batas) * 3;
      if (j > nilai) [nilai, baik] = [j, c];
    }
    titik.push(baik);
  }
  for (const t of titik) Object.assign(t, { y: h(t.x, t.z), arah: atan2(MULAI.x - t.x, MULAI.z - t.z) });

  // batu besar menghalangi, batu kecil hanya hiasan
  const batu = [];
  if (id !== 'jupiter')
    for (let i = 0; i < 5000 && batu.length < 620; i++) {
      const a = r() * 2 * PI;
      const d = 9 + Math.sqrt(r()) * 128;
      const [x, z] = [cos(a) * d, sin(a) * d];
      const s = 0.13 + r() ** 5 * (hypot(x, z) > 40 ? 2.6 : 0.8);
      if (derau(x / 17 + 80, z / 17) < 0.36 || !jauh(x, z, titik, 1.6 + s) || !jauh(x, z, parkir, 3 + s) || !jauh(x, z, halang, 1 + s) || hypot(x - ROKET.x, z - ROKET.z) < 11 || hypot(x - MULAI.x, z - MULAI.z) < 5 || (id === 'mars' && hypot(x - KUBAH.x, z - KUBAH.z) < KUBAH.r + 7 && z > KUBAH.z - 16)) continue;
      batu.push({ x, z, y: h(x, z), s, a: r() * 6.3, b: r() * 0.7, j: floor(r() * 3), w: r() });
      if (s > 0.75) halang.push({ x, z, r: s * 0.85, t: h(x, z) + s * 1.1 });
    }
  // sampel kristal tersembunyi: hadiah menjelajah, tidak memengaruhi nilai
  const sampel = [];
  if (id === 'jupiter') for (const [i, p] of PLATFORM.entries()) i && sampel.length < 10 && sampel.push({ x: p.x + sin(i * 2.3 + PI) * p.r * 0.62, z: p.z + cos(i * 2.3 + PI) * p.r * 0.62 });
  else
    for (let i = 0; i < 2000 && sampel.length < 10; i++) {
      const a = r() * 2 * PI;
      const d = 34 + r() * 66;
      const p = { x: cos(a) * d, z: sin(a) * d };
      if (jauh(p.x, p.z, sampel, 24) && jauh(p.x, p.z, titik, 6) && jauh(p.x, p.z, halang, 1.2)) sampel.push(p);
    }
  for (const p of sampel) p.y = h(p.x, p.z);
  return { id, ke, halang, parkir, titik, batu, sampel };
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
  for (const h of tempat(id).halang) {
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
