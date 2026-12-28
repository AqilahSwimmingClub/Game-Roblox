/**
 * Bentuk pulau sebagai angka murni (tanpa 3D): tinggi tanah, jalan setapak, jembatan, letak misi, tanaman, dan halangan.
 * Hasilnya sama di semua HP, jadi yang dikirim lewat internet cukup posisi pemain.
 *
 * Selatan (+z) pantai & dermaga → barat laut hutan → jurang sungai (z ≈ -34) dengan jembatan gantung → utara puncak candi & gua.
 */
import { ZONA, acakBenih } from '../aturan.js';

export const LUAS = 260;
export const MULAI = { x: 0, z: 66, arah: Math.PI };
export const DERMAGA = { x: 6, z0: 84, z1: 116, lebar: 3.4, y: 1.15 };
export const CANDI = { x: 0, z: -86, y: 11 };
export const GUA = { x: -44, z: -72, y: 9.5 };
export const JEMBATAN_X = 10;
export const PARKIR = [
  { x: 14, z: 62, arah: 2.4 },
  { x: -30, z: 38, arah: 2.2 },
  { x: 34, z: 20, arah: -1.2 },
];

const { sin, cos, hypot, abs, min, max, floor, PI } = Math;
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
  const r = 101 + 7 * sin(a * 3 + 0.6) + 5 * sin(a * 5 + 2) + 3 * cos(a * 8);
  return r - hypot(x, z);
}
export const garisSungai = (x) => -34 + 4.5 * sin(x * 0.045) - 4.5 * sin(JEMBATAN_X * 0.045);
export const keSungai = (x, z) => abs(z - garisSungai(x));

export const JALUR = [
  [[6, 84], [0, 66], [-13, 50], [-30, 33], [-34, 12], [-18, -4], [4, -13], [10, -22]],
  [[10, -46], [6, -54], [0, -62], [0, -74]],
  [[6, -54], [-14, -60], [-34, -64]],
  [[-13, 50], [12, 38], [34, 24], [44, 6], [28, -8], [4, -13]],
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
];

export function tinggiTanah(x, z) {
  const d = kePantai(x, z);
  if (d < 0) return max(-7, d * 0.14);
  const dalam = halus(10, 46, d);
  let h = min(d * 0.085, 2.3) + bukit(x, z) * 5 * dalam;
  h += halus(-44, -66, z) * 6.2 * halus(8, 34, d); // dataran tinggi utara
  for (const p of DATAR) h = campur(h, p.y, halus(p.r + 9, p.r, hypot(x - p.x, z - p.z)));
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
  if (abs(x - DERMAGA.x) < DERMAGA.lebar / 2 && z > DERMAGA.z0 && z < DERMAGA.z1 && y > DERMAGA.y - 1.3) h = max(h, DERMAGA.y);
  for (const t of TANGGA) if (abs(x - t.x) < t.lx && abs(z - t.z) < t.lz && y > t.y - 1.1) h = max(h, t.y);
  return h;
}

/** Undakan candi (tiap tingkat 0,8 m, bisa dinaiki). */
export const TINGKAT = 5;
export const TANGGA = Array.from({ length: TINGKAT }, (_, i) => ({ x: CANDI.x, z: CANDI.z - 3, lx: 11 - i * 1.9, lz: 9 - i * 1.6, y: CANDI.y + (i + 1) * 0.8 }));
// anak tangga setengah tingkat di sisi depan dan belakang
for (const t of TANGGA.slice()) TANGGA.push({ x: t.x, z: t.z, lx: 1.7, lz: t.lz + 0.75, y: t.y - 0.4 });

export function zonaDi(x, z) {
  if (keSungai(x, z) < 19 && kePantai(x, z) > 6) return 'sungai';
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

/**
 * Titik misi per zona, sudah diurutkan agar soal-soal awal tersebar rata (titik berikutnya selalu yang terjauh dari yang sudah ada).
 */
function titikMisi() {
  const r = acakBenih(20261);
  const hasil = {};
  const semua = [];
  for (const zona of ZONA) {
    const calon = [];
    for (let k = 0; k < 9000 && calon.length < 420; k++) {
      const x = (r() - 0.5) * 220;
      const z = (r() - 0.5) * 220;
      if (zonaDi(x, z) !== zona) continue;
      const j = keJalur(x, z);
      const d = kePantai(x, z);
      if (d < 6 || j < 2.4 || j > (zona === 'pantai' ? 60 : 24) || curam(x, z) > 0.42 || tinggiTanah(x, z) < 0.6) continue;
      if (zona === 'pantai' && z < 0) continue; // pantai yang mudah dicapai dari tempat mulai
      if (zona === 'sungai' && (keSungai(x, z) < 10.5 || abs(x - JEMBATAN_X) < 4)) continue;
      if (hypot(x - MULAI.x, z - MULAI.z) < 9 || PARKIR.some((p) => hypot(x - p.x, z - p.z) < 5)) continue;
      if (TANGGA.some((t) => abs(x - t.x) < t.lx + 2 && abs(z - t.z) < t.lz + 2) || TETAP.some((t) => hypot(x - t.x, z - t.z) < t.r + 2.2)) continue;
      calon.push({ x, z });
    }
    const pilih = [];
    if (zona === 'candi') pilih.push({ x: 0, z: CANDI.z + 10 }, { x: GUA.x, z: GUA.z });
    while (pilih.length < 40 && calon.length) {
      let baik = -1;
      let jauh = -1;
      calon.forEach((c, i) => {
        let dekat = 1e9;
        for (const p of [...semua, ...pilih]) dekat = min(dekat, hypot(p.x - c.x, p.z - c.z));
        if (dekat > jauh) [jauh, baik] = [dekat, i];
      });
      if (jauh < 4) break;
      pilih.push(calon.splice(baik, 1)[0]);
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
    keJalur(x, z) > jalur && misi.every((m) => hypot(m.x - x, m.z - z) > jarak) && hypot(x - MULAI.x, z - MULAI.z) > 5 + jarak && PARKIR.every((p) => hypot(p.x - x, p.z - z) > 3 + jarak) && !TANGGA.some((t) => abs(x - t.x) < t.lx + jarak && abs(z - t.z) < t.lz + jarak) && TETAP.every((t) => hypot(x - t.x, z - t.z) > t.r + jarak) && !(abs(x - DERMAGA.x) < 5 && z > 76) && !(abs(x - JEMBATAN_X) < 4 && keSungai(x, z) < 20) && !(hypot(x - GUA.x, z - GUA.z) < 12);
  const sebar = (jenis, n, uji, jarak, jalur, antar, skala) => {
    for (let k = 0, ada = 0; k < n * 40 && ada < n; k++) {
      const x = (r() - 0.5) * 212;
      const z = (r() - 0.5) * 212;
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
  sebar('kelapa', 74, (x, z) => darat(x, z, 7, 24) && tinggiTanah(x, z) > 0.7 && curam(x, z) < 0.6, 2.4, 2.2, 4.2, [0.85, 1.25]);
  sebar('pohon', 190, (x, z) => darat(x, z, 24, 200) && curam(x, z) < 0.75 && keSungai(x, z) > 10 && z > -66, 2.6, 2.8, 4.6, [0.8, 1.35]);
  sebar('pohon', 26, (x, z) => darat(x, z, 14, 60) && z < -66 && curam(x, z) < 0.75, 2.6, 2.8, 4.6, [0.8, 1.2]);
  sebar('batu', 90, (x, z) => darat(x, z, 3, 200) && curam(x, z) < 1.4 && keSungai(x, z) > 8.8, 2.4, 2.2, 3, [0.5, 1.5]);
  sebar('pakis', 520, (x, z) => darat(x, z, 22, 200) && curam(x, z) < 0.9 && keSungai(x, z) > 9.4, 1.2, 1.5, 0, [0.7, 1.4]);
  sebar('rumput', 1500, (x, z) => darat(x, z, 15, 200) && curam(x, z) < 0.8 && keSungai(x, z) > 9.4, 0.5, 1.2, 0, [0.7, 1.5]);
  sebar('bunga', 260, (x, z) => darat(x, z, 18, 200) && curam(x, z) < 0.6 && keSungai(x, z) > 9.4, 0.6, 1.4, 0, [0.8, 1.3]);
  return out;
}
export const TANAMAN = tanam();

// ---------- tabrakan ----------
const KOTAK = 6;
const petak = new Map();
const kunciPetak = (x, z) => floor(x / KOTAK) * 1000 + floor(z / KOTAK);
for (const h of [...TETAP, ...TANAMAN.kelapa.map((t) => ({ x: t.x, z: t.z, r: 0.3, h: 6 })), ...TANAMAN.pohon.map((t) => ({ x: t.x, z: t.z, r: 0.5 * t.s, h: 6 })), ...TANAMAN.batu.filter((t) => t.s > 0.75).map((t) => ({ x: t.x, z: t.z, r: 0.85 * t.s, h: 1 * t.s }))]) {
  h.dasar = tinggiTanah(h.x, h.z);
  for (let i = floor((h.x - h.r - 1.4) / KOTAK); i <= floor((h.x + h.r + 1.4) / KOTAK); i++)
    for (let j = floor((h.z - h.r - 1.4) / KOTAK); j <= floor((h.z + h.r + 1.4) / KOTAK); j++) {
      const k = i * 1000 + j;
      petak.has(k) ? petak.get(k).push(h) : petak.set(k, [h]);
    }
}

const DALAM = -0.75; // lebih dalam dari ini tidak bisa dilewati
/**
 * Geser badan b {x,y,z} sejauh (dx,dz) dengan menghormati air dalam, tebing, dan halangan. Mengembalikan true bila bergerak.
 * jip = badan lebih besar dan tidak boleh naik jembatan, dermaga, atau undakan.
 */
export function gerakkan(b, dx, dz, jip = false) {
  const x0 = b.x;
  const z0 = b.z;
  const boleh = (x, z) => {
    if (jip && (abs(x) > 125 || abs(z) > 125)) return false;
    const h = jip ? tinggiTanah(x, z) : pijakan(x, z, b.y + 0.3);
    if (jip) {
      if (h < -0.35 || (keSungai(x, z) < 11 && kePantai(x, z) > 4)) return false;
      if (TANGGA.some((t) => abs(x - t.x) < t.lx + 1 && abs(z - t.z) < t.lz + 1)) return false;
      if (abs(x - DERMAGA.x) < 3 && z > DERMAGA.z0 - 1) return false;
    } else if (h < DALAM && kePantai(x, z) < 6) return false;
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
  const badan = jip ? 1.25 : 0.38;
  for (const h of petak.get(kunciPetak(b.x, b.z)) ?? []) {
    if (b.y > h.dasar + h.h) continue;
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
