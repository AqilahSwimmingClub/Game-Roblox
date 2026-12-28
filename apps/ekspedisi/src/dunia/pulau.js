/**
 * Bentuk pulau sebagai angka murni (tanpa 3D): tinggi tanah, jalan setapak, jembatan, letak misi, tanaman, dan halangan.
 * Hasilnya sama di semua HP, jadi yang dikirim lewat internet cukup posisi pemain.
 *
 * Selatan (+z) pantai & dermaga → barat laut hutan → jurang sungai (z ≈ -34) dengan jembatan gantung → utara puncak candi & gua.
 * Barat: Gunung Api. Timur: Desa Nelayan. Selatan: laguna untuk menyelam, Pulau Mercusuar, dan Pulau Harta Karun (naik perahu).
 */
import { ZONA, acakBenih } from '../aturan.js';

const { sin, cos, hypot, abs, min, max, floor, PI } = Math;
export const LUAS = 560;
export const BATAS = 264; // tepi laut yang bisa dijelajahi
export const MULAI = { x: 0, z: 66, arah: Math.PI };
export const DERMAGA = { x: 6, z0: 84, z1: 116, lebar: 3.4, y: 1.15 };
/** darat = ujung yang menempel di pantai. */
export const SEMUA_DERMAGA = [DERMAGA, { x: 150, z0: 113, z1: 141, lebar: 3, y: 1.15 }, { x: -92, z0: 162, z1: 190, lebar: 2.6, y: 1.15, utara: true }, { x: 100, z0: 160, z1: 189, lebar: 2.6, y: 1.15, utara: true }];
export const GUNUNG = { x: -138, z: 44, kawah: 7.5 };
export const DESA = { x: 138, z: 50, y: 3.4 };
export const MERCUSUAR = { x: -92, z: 212, y: 3.6 };
export const HARTA = { x: 104, z: 216, y: 3.2 };
export const LAGUNA = { x: 22, z: 160 };
/** Kapal karam di dasar laguna dan kuil tenggelam. */
export const KARAM = { x: 44, z: 164, y: -9.5, arah: 0.7 };
export const KUIL = { x: -26, z: 162, y: -8.5 };
export const CANDI = { x: 0, z: -86, y: 11 };
export const GUA = { x: -44, z: -72, y: 9.5 };
export const JEMBATAN_X = 10;
export const PARKIR = [
  { x: 14, z: 62, arah: 2.4 },
  { x: -30, z: 38, arah: 2.2 },
  { x: 34, z: 20, arah: -1.2 },
  { x: -92, z: 30, arah: -1.8 },
  { x: 118, z: 48, arah: 1.7 },
  { x: 156, z: 96, arah: 3 },
];
/** Perahu yang bisa dikemudikan, tertambat di tiap dermaga. */
export const TAMBAT = [
  { x: 9.3, z: 111, arah: 0 },
  { x: 2.7, z: 107, arah: 0 },
  { x: 153, z: 136, arah: 0 },
  { x: -89.2, z: 168, arah: PI },
  { x: 102.8, z: 166, arah: PI },
];
/** Rak alat selam: cukup didekati. */
export const RAK_SELAM = [{ x: 9.6, z: 82.5 }, { x: 146.4, z: 111 }, { x: -88.4, z: 191.5 }, { x: 96.4, z: 191 }];

const halus = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const campur = (a, b, t) => a + (b - a) * t;
const acakTitik = (i, j) => {
  const s = sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - floor(s);
};
export function derau(x, z) {
  const i = floor(x);
  const j = floor(z);
  const u = x - i;
  const v = z - j;
  const a = u * u * (3 - 2 * u);
  const b = v * v * (3 - 2 * v);
  return campur(campur(acakTitik(i, j), acakTitik(i + 1, j), a), campur(acakTitik(i, j + 1), acakTitik(i + 1, j + 1), a), b);
}
const bukit = (x, z) => derau(x / 26, z / 26) * 0.62 + derau(x / 11 + 9, z / 11) * 0.28 + derau(x / 5, z / 5 + 7) * 0.1;

/** Jarak ke garis pantai; positif = di darat. */
export function kePantai(x, z) {
  const a = Math.atan2(z, x);
  let d = 101 + 7 * sin(a * 3 + 0.6) + 5 * sin(a * 5 + 2) + 3 * cos(a * 8) - hypot(x, z);
  for (const p of GUMPAL) {
    const dx = x - p.x;
    const dz = z - p.z;
    const b = Math.atan2(dz, dx);
    const e = p.r * (1 + 0.06 * sin(b * 3 + p.x) + 0.035 * sin(b * 7 + p.z)) - hypot(dx, dz);
    const k = max(0, p.sambung - abs(d - e)); // pertemuan dua daratan dibuat mulus
    d = max(d, e) + (p.sambung ? (k * k) / (4 * p.sambung) : 0);
  }
  return d;
}
const GUMPAL = [
  { x: 134, z: 50, r: 74, sambung: 26 },
  { x: -138, z: 48, r: 76, sambung: 26 },
  { ...MERCUSUAR, r: 29, sambung: 0 },
  { ...HARTA, r: 36, sambung: 0 },
];
export const diPulauKecil = (x, z) => hypot(x - MERCUSUAR.x, z - MERCUSUAR.z) < 48 || hypot(x - HARTA.x, z - HARTA.z) < 54;
export const garisSungai = (x) => -34 + 4.5 * sin(x * 0.045) - 4.5 * sin(JEMBATAN_X * 0.045);
export const keSungai = (x, z) => abs(z - garisSungai(x));

export const JALUR = [
  [[6, 84], [0, 66], [-13, 50], [-30, 33], [-34, 12], [-18, -4], [4, -13], [10, -22]],
  [[10, -46], [6, -54], [0, -62], [0, -74]],
  [[6, -54], [-14, -60], [-34, -64]],
  [[-13, 50], [12, 38], [34, 24], [44, 6], [28, -8], [4, -13]],
  // gunung api: naik melingkar sampai bibir kawah
  [[-34, 12], [-58, 20], [-84, 30], [-100, 44], [-108, 66], [-128, 82], [-152, 76], [-168, 56], [-164, 32], [-146, 20], [-126, 26], [-120, 42], [-128, 54]],
  // desa nelayan dan dermaganya
  [[44, 6], [66, 16], [92, 32], [118, 44], [138, 50], [148, 72], [151, 96], [150, 113]],
  [[138, 50], [160, 40], [176, 24]],
  // pulau kecil
  [[-92, 190], [-92, 204]],
  [[100, 189], [104, 206], [114, 220]],
];
/** Jalur laut siswa simulasi (tidak digambar). */
export const JALUR_LAUT = [
  [[6, 84], [6, 116], [12, 132], [22, 150], [60, 146], [100, 160], [100, 189]],
  [[12, 132], [-24, 146], [-60, 150], [-92, 162], [-92, 190]],
  [[60, 146], [110, 146], [150, 141], [150, 113]],
];
const RUAS = JALUR.flatMap((j) => j.slice(1).map((b, i) => [j[i], b]));
export function keJalur(x, z) {
  let d = 1e9;
  for (const [[ax, az], [bx, bz]] of RUAS) {
    const ux = bx - ax;
    const uz = bz - az;
    const t = min(1, max(0, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
    d = min(d, hypot(x - ax - ux * t, z - az - uz * t));
  }
  return d;
}

const DATAR = [
  { x: 0, z: 66, r: 11, y: 2.4 },
  { ...CANDI, z: CANDI.z + 6, r: 21 },
  { ...GUA, r: 13 },
  { x: JEMBATAN_X, z: garisSungai(JEMBATAN_X) + 13, r: 4.5, y: 7.2 },
  { x: JEMBATAN_X, z: garisSungai(JEMBATAN_X) - 13, r: 4.5, y: 7.2 },
  { ...DESA, r: 25 },
  { ...MERCUSUAR, r: 7 },
  { ...HARTA, r: 9 },
  { ...KARAM, r: 12 },
  { ...KUIL, r: 11 },
];

export function tinggiTanah(x, z) {
  const d = kePantai(x, z);
  if (d < 0) {
    // dasar laut: landai dari pantai, lalu bergelombang dan makin dalam
    let h = max(-6, d * 0.14) - min(7, max(0, -d - 43) * 0.07) + (bukit(x, z) - 0.5) * 5 * halus(-26, -60, d);
    for (const p of DATAR) if (p.y < 0) h = campur(h, p.y, halus(p.r + 9, p.r, hypot(x - p.x, z - p.z)));
    return keSungai(x, z) < 8.6 && d > -12 ? min(h, -1.6) : h;
  }
  const dalam = halus(10, 46, d);
  let h = min(d * 0.085, 2.3) + bukit(x, z) * 5 * dalam;
  h += halus(-44, -66, z) * 6.2 * halus(8, 34, d); // dataran tinggi utara
  const kg = hypot(x - GUNUNG.x, z - GUNUNG.z);
  if (kg < 56) {
    h += 25 * Math.pow(1 - max(kg, GUNUNG.kawah) / 56, 1.25) * halus(4, 24, d);
    h -= 3 * halus(GUNUNG.kawah, GUNUNG.kawah - 3, kg);
  }
  for (const p of DATAR) if (p.y > 0) h = campur(h, p.y, halus(p.r + 9, p.r, hypot(x - p.x, z - p.z)));
  const s = keSungai(x, z);
  if (s < 30) {
    const darat = halus(4, 30, d);
    const tepi = halus(30, 10, s) * darat;
    h = campur(h, max(h, 7.2), tepi); // kedua tebing dibuat tinggi
    h = campur(-2.6, h, halus(6.4, 8.6, s)); // lalu dipotong jurang
  }
  return h;
}

export const JEMBATAN = { x: JEMBATAN_X, z0: garisSungai(JEMBATAN_X) + 10.5, z1: garisSungai(JEMBATAN_X) - 10.5, y: 7.2, lebar: 2.6 };
export function tinggiJembatan(z) {
  const t = (z - JEMBATAN.z1) / (JEMBATAN.z0 - JEMBATAN.z1);
  return JEMBATAN.y + 0.12 - sin(PI * min(1, max(0, t))) * 1.1;
}

/** Pijakan tertinggi yang bisa diinjak dari ketinggian y. */
export function pijakan(x, z, y = 99) {
  let h = tinggiTanah(x, z);
  if (abs(x - JEMBATAN.x) < JEMBATAN.lebar / 2 && z < JEMBATAN.z0 && z > JEMBATAN.z1) {
    const b = tinggiJembatan(z);
    if (y > b - 1.2) h = max(h, b);
  }
  for (const p of SEMUA_DERMAGA) if (abs(x - p.x) < p.lebar / 2 && z > p.z0 && z < p.z1 && y > p.y - 1.3) h = max(h, p.y);
  for (const j of JAMUR) if (hypot(x - j.x, z - j.z) < 0.95 * j.s && y > j.y - 0.4) h = max(h, j.y);
  for (const t of TANGGA) if (abs(x - t.x) < t.lx && abs(z - t.z) < t.lz && y > t.y - 1.1) h = max(h, t.y);
  return h;
}

/** Undakan candi (tiap tingkat 0,8 m, bisa dinaiki). */
export const TINGKAT = 5;
export const TANGGA = Array.from({ length: TINGKAT }, (_, i) => ({ x: CANDI.x, z: CANDI.z - 3, lx: 11 - i * 1.9, lz: 9 - i * 1.6, y: CANDI.y + (i + 1) * 0.8 }));
// anak tangga setengah tingkat di sisi depan dan belakang
for (const t of TANGGA.slice()) TANGGA.push({ x: t.x, z: t.z, lx: 1.7, lz: t.lz + 0.75, y: t.y - 0.4 });

export function zonaDi(x, z) {
  if (diPulauKecil(x, z)) return 'pulau';
  if (keSungai(x, z) < 19 && kePantai(x, z) > 6) return 'sungai';
  if (x > 88) return 'desa';
  if (x < -88) return 'gunung';
  if (z < -52) return 'candi';
  if (kePantai(x, z) < 27) return 'pantai';
  return 'hutan';
}
const curam = (x, z) => max(abs(tinggiTanah(x + 1, z) - tinggiTanah(x - 1, z)), abs(tinggiTanah(x, z + 1) - tinggiTanah(x, z - 1))) / 2;

/** Halangan tetap (lingkaran di tanah): bangunan candi, tiang jembatan, batu gua. */
const TETAP = [];
for (const s of [-1, 1]) {
  TETAP.push({ x: s * 3.6, z: CANDI.z + 13, r: 1.1, h: 7 }); // gerbang batu
  for (const z of [JEMBATAN.z0 + 0.3, JEMBATAN.z1 - 0.3]) TETAP.push({ x: JEMBATAN.x + s * 1.75, z, r: 0.35, h: 3 });
}
/** Dinding gua: busur batu yang terbuka ke arah jalan setapak (timur laut). */
export const BATU_GUA = Array.from({ length: 11 }, (_, i) => {
  const a = 0.95 + (i / 10) * 4.5;
  return { x: GUA.x + cos(a) * 9.5, z: GUA.z + sin(a) * 9.5, r: 2.5, h: 7 + (i % 3) * 1.6 };
});
TETAP.push(...BATU_GUA);
/** Rumah panggung desa: menghadap alun-alun. */
export const RUMAH = [[0, 25], [0.75, 23], [2.55, 24], [3.35, 25], [4.1, 24], [4.75, 26], [5.55, 23]].map(([a, r], i) => ({ x: DESA.x + cos(a) * r, z: DESA.z + sin(a) * r, arah: Math.atan2(-cos(a), -sin(a)), jenis: i % 3 }));
for (const t of RUMAH) TETAP.push({ x: t.x, z: t.z, r: 3, h: 6 });
TETAP.push({ x: DESA.x, z: DESA.z - 6, r: 1.3, h: 2.6 }, { x: MERCUSUAR.x, z: MERCUSUAR.z + 2, r: 2.9, h: 22 }, { x: GUNUNG.x, z: GUNUNG.z, r: 5.4, h: 6 });
/** Kapal bajak laut terdampar di Pulau Harta Karun. */
export const KAPAL = { x: HARTA.x - 15, z: HARTA.z + 8, arah: 0.5 };
for (const k of [-4.5, -1.5, 1.5, 4.5]) {
  TETAP.push({ x: KAPAL.x + sin(KAPAL.arah) * k, z: KAPAL.z + cos(KAPAL.arah) * k, r: 2.1, h: 5 });
  TETAP.push({ x: KARAM.x + sin(KARAM.arah) * k, z: KARAM.z + cos(KARAM.arah) * k, r: 1.9, h: 3.2 });
}
/** Tiang kuil tenggelam. */
export const TIANG_KUIL = Array.from({ length: 8 }, (_, i) => ({ x: KUIL.x + cos(i * 0.785) * 7, z: KUIL.z + sin(i * 0.785) * 7, r: 0.6, h: i % 3 ? 4.4 : 2 }));
TETAP.push(...TIANG_KUIL);
/** Tali luncur dari bibir kawah ke pantai tempat mulai. */
export const LUNCUR = { dari: { x: -127, z: 54 }, ke: { x: -34, z: 66 } };
for (const p of Object.values(LUNCUR)) p.y = tinggiTanah(p.x, p.z);
export const titikLuncur = (t) => ({ x: campur(LUNCUR.dari.x, LUNCUR.ke.x, t), z: campur(LUNCUR.dari.z, LUNCUR.ke.z, t), y: campur(LUNCUR.dari.y, LUNCUR.ke.y, t) + 3.4 - sin(PI * t) * 2.2 });
const keTali = (x, z) => {
  const ux = LUNCUR.ke.x - LUNCUR.dari.x;
  const uz = LUNCUR.ke.z - LUNCUR.dari.z;
  const t = min(1, max(0, ((x - LUNCUR.dari.x) * ux + (z - LUNCUR.dari.z) * uz) / (ux * ux + uz * uz)));
  return titikLuncur(t).y - tinggiTanah(x, z) < 9 ? hypot(x - LUNCUR.dari.x - ux * t, z - LUNCUR.dari.z - uz * t) : 99;
};
/** Jamur raksasa: diinjak, langsung memantul tinggi. */
export const JAMUR = [[-26, 27], [-41, 3], [-52, 27], [22, 24], [40, -9], [-22, -58], [122, 34], [154, 60], [-104, 30], [92, 214], [-104, 206]].map(([x, z], i) => ({ x, z, y: tinggiTanah(x, z) + 0.62, s: 1 + (i % 3) * 0.2 }));

/**
 * Titik misi per zona, sudah diurutkan agar soal-soal awal tersebar rata (titik berikutnya selalu yang terjauh dari yang sudah ada).
 */
const KOTAK_ZONA = { desa: [88, 206, -22, 122], gunung: [-212, -88, -26, 122], laut: [-52, 84, 124, 190], pulau: [-124, 142, 180, 252] };
function titikMisi() {
  const r = acakBenih(20261);
  const hasil = {};
  const semua = [];
  for (const zona of ZONA) {
    const calon = [];
    const [x0, x1, z0, z1] = KOTAK_ZONA[zona] ?? [-110, 110, -110, 110];
    const laut = zona === 'laut';
    for (let k = 0; k < 9000 && calon.length < 420; k++) {
      const x = x0 + r() * (x1 - x0);
      const z = z0 + r() * (z1 - z0);
      const d = kePantai(x, z);
      if (laut) {
        if (d > -22 || tinggiTanah(x, z) > -4.6 || curam(x, z) > 0.4 || TETAP.some((t) => hypot(x - t.x, z - t.z) < t.r + 1.8)) continue;
        calon.push({ x, z, dekat: 1e9 });
        continue;
      }
      if (d < 6 || zonaDi(x, z) !== zona) continue;
      const j = keJalur(x, z);
      if (j < 2.4 || j > (zona === 'pantai' ? 60 : 24) || curam(x, z) > 0.42 || tinggiTanah(x, z) < 0.6) continue;
      if (zona === 'pantai' && z < 0) continue; // pantai yang mudah dicapai dari tempat mulai
      if (zona === 'sungai' && (keSungai(x, z) < 10.5 || abs(x - JEMBATAN_X) < 4)) continue;
      if (hypot(x - MULAI.x, z - MULAI.z) < 9 || PARKIR.some((p) => hypot(x - p.x, z - p.z) < 5) || RAK_SELAM.some((p) => hypot(x - p.x, z - p.z) < 4) || JAMUR.some((p) => hypot(x - p.x, z - p.z) < 3) || Object.values(LUNCUR).some((p) => hypot(x - p.x, z - p.z) < 5)) continue;
      if (TANGGA.some((t) => abs(x - t.x) < t.lx + 2 && abs(z - t.z) < t.lz + 2) || TETAP.some((t) => hypot(x - t.x, z - t.z) < t.r + 2.2)) continue;
      calon.push({ x, z, dekat: 1e9 });
    }
    const pilih = [];
    const pasang = (p) => {
      pilih.push(p);
      for (const c of calon) c.dekat = min(c.dekat, hypot(p.x - c.x, p.z - c.z));
    };
    for (const p of semua) for (const c of calon) c.dekat = min(c.dekat, hypot(p.x - c.x, p.z - c.z));
    for (const p of { candi: [{ x: 0, z: CANDI.z + 10 }, { x: GUA.x, z: GUA.z }], laut: [{ x: 14, z: 146 }, { x: KUIL.x, z: KUIL.z }], desa: [{ x: DESA.x, z: DESA.z + 7 }], gunung: [{ x: -118, z: 48 }], pulau: [{ x: HARTA.x + 3, z: HARTA.z + 3 }, { x: MERCUSUAR.x + 5, z: MERCUSUAR.z - 5 }] }[zona] ?? []) pasang(p);
    while (pilih.length < 40 && calon.length) {
      let baik = 0;
      calon.forEach((c, i) => c.dekat > calon[baik].dekat && (baik = i));
      if (calon[baik].dekat < 4) break;
      const [c] = calon.splice(baik, 1);
      pasang({ x: c.x, z: c.z });
    }
    hasil[zona] = pilih.map((p) => ({ ...p, y: pijakan(p.x, p.z), zona, arah: Math.atan2(MULAI.x - p.x, MULAI.z - p.z) }));
    semua.push(...pilih);
  }
  return hasil;
}
export const TITIK = titikMisi();

/** Pasangkan soal dengan titik misi: zona dari guru dipakai; yang kosong disebar bergiliran. */
export function letakMisi(soal) {
  const pakai = Object.fromEntries(ZONA.map((z) => [z, 0]));
  const daftar = Object.entries(soal).sort((a, b) => a[1].no - b[1].no);
  const jatah = new Map();
  let giliran = 0;
  const ambil = (zona) => (pakai[zona] < TITIK[zona].length ? TITIK[zona][pakai[zona]++] : null);
  for (const [id, s] of daftar) if (ZONA.includes(s.zona)) jatah.set(id, ambil(s.zona));
  for (const [id] of daftar) {
    let t = jatah.get(id) ?? null;
    for (let i = 0; !t && i < ZONA.length; i++) t = ambil(ZONA[giliran++ % ZONA.length]);
    jatah.set(id, t);
  }
  return daftar.map(([id, s]) => ({ id, no: s.no, poin: s.poin, ...jatah.get(id) })).filter((m) => m.x !== undefined);
}

/** Tanaman, batu, dan bunga; jumlahnya dikurangi di kualitas rendah dengan mengambil bagian depannya saja. */
function tanam() {
  const r = acakBenih(77);
  const out = { kelapa: [], pohon: [], pakis: [], batu: [], rumput: [], bunga: [] };
  const misi = Object.values(TITIK).flat();
  const besar = [];
  const bebas = (x, z, jarak, jalur) =>
    keJalur(x, z) > jalur && misi.every((m) => hypot(m.x - x, m.z - z) > jarak) && hypot(x - MULAI.x, z - MULAI.z) > 5 + jarak && PARKIR.every((p) => hypot(p.x - x, p.z - z) > 3 + jarak) && !TANGGA.some((t) => abs(x - t.x) < t.lx + jarak && abs(z - t.z) < t.lz + jarak) && TETAP.every((t) => hypot(x - t.x, z - t.z) > t.r + jarak) && SEMUA_DERMAGA.every((p) => abs(x - p.x) > 5 || z < p.z0 - 8 || z > p.z1 + 8) && RAK_SELAM.every((p) => hypot(p.x - x, p.z - z) > 2 + jarak) && JAMUR.every((p) => hypot(p.x - x, p.z - z) > 1 + jarak) && keTali(x, z) > jarak && hypot(x - DESA.x, z - DESA.z) > 13 && !(abs(x - JEMBATAN_X) < 4 && keSungai(x, z) < 20) && !(hypot(x - GUA.x, z - GUA.z) < 12);
  const sebar = (jenis, n, uji, jarak, jalur, antar, skala) => {
    for (let k = 0, ada = 0; k < n * 40 && ada < n; k++) {
      const x = -214 + r() * 428;
      const z = -112 + r() * 364;
      if (!uji(x, z) || !bebas(x, z, jarak, jalur)) continue;
      if (antar && besar.some((b) => hypot(b.x - x, b.z - z) < antar)) continue;
      const t = { x, z, y: tinggiTanah(x, z) - 0.08, s: skala[0] + r() * (skala[1] - skala[0]), a: r() * PI * 2, w: r() };
      out[jenis].push(t);
      if (antar) besar.push(t);
      ada++;
    }
  };
  const darat = (x, z, a, b) => {
    const d = kePantai(x, z);
    return d > a && d < b;
  };
  const gunung = (x, z) => hypot(x - GUNUNG.x, z - GUNUNG.z);
  const subur = (x, z) => gunung(x, z) > 27; // lereng atas gunung hanya batu
  sebar('kelapa', 190, (x, z) => (darat(x, z, 7, 24) || (diPulauKecil(x, z) && darat(x, z, 7, 60))) && tinggiTanah(x, z) > 0.7 && curam(x, z) < 0.6 && keSungai(x, z) > 9, 2.4, 2.2, 4.6, [0.85, 1.25]);
  sebar('pohon', 215, (x, z) => darat(x, z, 24, 200) && abs(x) < 92 && curam(x, z) < 0.75 && keSungai(x, z) > 10 && z > -66, 2.6, 2.8, 4.6, [0.8, 1.35]);
  sebar('pohon', 120, (x, z) => darat(x, z, 20, 200) && abs(x) >= 92 && subur(x, z) && curam(x, z) < 0.8 && keSungai(x, z) > 10, 2.6, 2.8, 5.4, [0.8, 1.25]);
  sebar('pohon', 26, (x, z) => darat(x, z, 14, 60) && z < -66 && curam(x, z) < 0.75, 2.6, 2.8, 4.6, [0.8, 1.2]);
  sebar('batu', 170, (x, z) => darat(x, z, 3, 200) && curam(x, z) < 1.4 && keSungai(x, z) > 8.8, 2.4, 2.2, 3, [0.5, 1.5]);
  sebar('batu', 46, (x, z) => gunung(x, z) < 34 && gunung(x, z) > 11, 2.4, 2.2, 3, [0.5, 1.3]);
  sebar('pakis', 820, (x, z) => darat(x, z, 22, 200) && subur(x, z) && curam(x, z) < 0.9 && keSungai(x, z) > 9.4, 1.2, 1.5, 0, [0.7, 1.4]);
  sebar('rumput', 2900, (x, z) => darat(x, z, 15, 200) && subur(x, z) && curam(x, z) < 0.8 && keSungai(x, z) > 9.4, 0.5, 1.2, 0, [0.7, 1.5]);
  sebar('bunga', 520, (x, z) => darat(x, z, 18, 200) && subur(x, z) && curam(x, z) < 0.6 && keSungai(x, z) > 9.4, 0.6, 1.4, 0, [0.8, 1.3]);
  return out;
}
export const TANAMAN = tanam();

/** Karang dan rumput laut di laguna. */
export const KARANG = (() => {
  const r = acakBenih(404);
  const out = { karang: [], ganggang: [] };
  for (let k = 0; k < 9000 && (out.karang.length < 230 || out.ganggang.length < 260); k++) {
    const x = -112 + r() * 270;
    const z = 104 + r() * 100;
    if (derau(x / 13 + 30, z / 13) < 0.44) continue; // berkelompok
    const y = tinggiTanah(x, z);
    if (y > -2.6 || kePantai(x, z) > -14 || TITIK.laut.some((m) => hypot(m.x - x, m.z - z) < 2) || TETAP.some((t) => hypot(t.x - x, t.z - z) < t.r + 1) || SEMUA_DERMAGA.some((p) => abs(p.x - x) < 4 && z > p.z0 && z < p.z1 + 4)) continue;
    const l = k % 2 ? out.karang : out.ganggang;
    if (l.length < 260) l.push({ x, z, y: y - 0.05, s: 0.6 + r() * 0.9, a: r() * PI * 2, w: r(), j: floor(r() * 4) });
  }
  return out;
})();
/** Mutiara tersembunyi: bonus menjelajah, tidak memengaruhi nilai. Yang di laut sedikit di atas dasar. */
export const MUTIARA = [[-138, 53.5], [0, -89], [-46, -76], [104, 224], [-92, 221], [176, 24], [196, 60], [-198, 60], [-60, -46], [66, -52], [10, -34], [150, 139], [-20, 84], [84, 6], [KARAM.x + 5, KARAM.z - 4], [KUIL.x + 2.5, KUIL.z + 2.5], [6, 128], [70, 152], [-60, 158], [20, 184], [-120, 156], [128, 160], [60, 196], [-10, 142]].map(([x, z]) => ({ x, z, y: pijakan(x, z) + (tinggiTanah(x, z) < -1 && pijakan(x, z) < 0 ? 0.7 : 0.9) }));

// ---------- tabrakan ----------
const KOTAK = 6;
const petak = new Map();
const kunciPetak = (x, z) => floor(x / KOTAK) * 1000 + floor(z / KOTAK);
for (const h of [...TETAP, ...RAK_SELAM.map((p) => ({ ...p, r: 0.5, h: 2 })), ...TANAMAN.kelapa.map((t) => ({ x: t.x, z: t.z, r: 0.3, h: 6 })), ...TANAMAN.pohon.map((t) => ({ x: t.x, z: t.z, r: 0.5 * t.s, h: 6 })), ...TANAMAN.batu.filter((t) => t.s > 0.75).map((t) => ({ x: t.x, z: t.z, r: 0.85 * t.s, h: 1 * t.s }))]) {
  h.dasar = tinggiTanah(h.x, h.z);
  for (let i = floor((h.x - h.r - 1.4) / KOTAK); i <= floor((h.x + h.r + 1.4) / KOTAK); i++)
    for (let j = floor((h.z - h.r - 1.4) / KOTAK); j <= floor((h.z + h.r + 1.4) / KOTAK); j++) {
      const k = i * 1000 + j;
      petak.has(k) ? petak.get(k).push(h) : petak.set(k, [h]);
    }
}

const diDermaga = (x, z, t) => SEMUA_DERMAGA.some((p) => abs(x - p.x) < p.lebar / 2 + t && z > p.z0 - t && z < p.z1 + t);
/** Muara sungai: airnya deras, tidak bisa direnangi. */
const muara = (x, z) => keSungai(x, z) < 9.5 && kePantai(x, z) > 0;
/**
 * Geser badan b {x,y,z} sejauh (dx,dz) dengan menghormati tebing, air, dan halangan. Mengembalikan true bila bergerak.
 * cara: 'jalan' | 'jip' (badan besar, hanya di tanah) | 'perahu' (hanya di air) | 'air' (berenang & menyelam).
 */
export function gerakkan(b, dx, dz, cara = 'jalan') {
  const x0 = b.x;
  const z0 = b.z;
  const boleh = (x, z) => {
    if (abs(x) > BATAS || abs(z) > BATAS) return false;
    if (cara === 'perahu') return tinggiTanah(x, z) < -0.85 && !muara(x, z) && !diDermaga(x, z, 1.05);
    if (cara === 'air') return !muara(x, z);
    const jip = cara === 'jip';
    const h = jip ? tinggiTanah(x, z) : pijakan(x, z, b.y + 0.3);
    if (jip) {
      if (h < -0.35 || (keSungai(x, z) < 11 && kePantai(x, z) > 4)) return false;
      if (TANGGA.some((t) => abs(x - t.x) < t.lx + 1 && abs(z - t.z) < t.lz + 1)) return false;
      if (diDermaga(x, z, 1)) return false;
    }
    const naik = h - b.y;
    const jarak = hypot(x - b.x, z - b.z) || 0.001;
    // undakan ≤ 0,85 m bisa dinaiki; tebing (lebih terjal dari ±54°) tidak
    if (naik > 0.85) return false;
    return naik <= 0.25 || naik / jarak < 1.4 || h - tinggiTanah(x, z) > 0.05;
  };
  if (boleh(b.x + dx, b.z + dz)) {
    b.x += dx;
    b.z += dz;
  } else if (boleh(b.x + dx, b.z)) b.x += dx;
  else if (boleh(b.x, b.z + dz)) b.z += dz;
  const badan = cara === 'jip' || cara === 'perahu' ? 1.25 : 0.38;
  for (const h of petak.get(kunciPetak(b.x, b.z)) ?? []) {
    if (b.y > h.dasar + h.h || (cara === 'perahu' && h.dasar + h.h < -0.6)) continue;
    const ex = b.x - h.x;
    const ez = b.z - h.z;
    const d = hypot(ex, ez) || 0.001;
    const batas = h.r + badan;
    if (d < batas) {
      const nx = h.x + (ex / d) * batas;
      const nz = h.z + (ez / d) * batas;
      if (boleh(nx, nz)) [b.x, b.z] = [nx, nz];
      else [b.x, b.z] = [x0, z0];
    }
  }
  return hypot(b.x - x0, b.z - z0) > 0.0005;
}
/** Halangan yang menutupi titik (x,y,z), untuk kamera. */
export const penghalang = (x, y, z, tepi = 0.5) => (petak.get(kunciPetak(x, z)) ?? []).find((h) => y < h.dasar + h.h && hypot(x - h.x, z - h.z) < h.r + tepi);
/** Jatuh ke sungai di jurang? */
export const diSungai = (x, y, z) => y < -0.3 && keSungai(x, z) < 9 && kePantai(x, z) > 2;
