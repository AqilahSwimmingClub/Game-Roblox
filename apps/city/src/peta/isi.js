/** Isi pulau: bangunan, pohon, dan benda lain, dihitung sekali dan sama di semua HP. Tanpa Three.js; dipakai gambar dan tabrakan. */
import { acakTitik, derau, halus } from '../../../ekspedisi/src/dunia/derau.js';
import { peta } from './peta.js';
import { BANTALAN, HALTE, SETENGAH, TEBING, zonaDi } from './zona.js';

const { abs, cos, sin, hypot, floor, max, min, PI } = Math;
export const SEKTOR = 250;
export const kunciSektor = (x, z) => floor((x + SETENGAH) / SEKTOR) + floor((z + SETENGAH) / SEKTOR) * 12;

/** Bangunan khas yang terlihat dari jauh. r = jari-jari tabrakan, t = tinggi, bebas = lahan yang dikosongkan. */
export const TENGARA = [
  { id: 'air-mancur', nama: 'Bundaran Djawas', x: 0, z: 0, r: 13, t: 16, bebas: 26 },
  { id: 'sekolah', nama: 'Sekolah Djawas', x: 87, z: 228, a: -PI / 2, kotak: [21, 34], t: 17, bebas: 50 },
  { id: 'balaikota', nama: 'Menara Jam Balai Kota', x: -87, z: -228, r: 13, t: 62, bebas: 36 },
  { id: 'bianglala', nama: 'Bianglala Taman', x: 88, z: -78, a: 0.6, r: 7, t: 48, bebas: 44 },
  { id: 'mercusuar', nama: 'Mercusuar', x: -1050, z: 240, r: 7, t: 58, bebas: 26 },
  { id: 'dermaga', nama: 'Dermaga Kapal', x: -600, z: 262, a: -PI / 2, t: 5, bebas: 34 },
  { id: 'airterjun', nama: 'Air Terjun Lembah', x: TEBING[0], z: TEBING[1] + 34, t: 44, bebas: 60 },
  { id: 'pohonraksasa', nama: 'Pohon Raksasa', x: -855, z: -985, r: 8, t: 58, bebas: 30 },
  { id: 'menarabandara', nama: 'Menara Bandara', x: 245, z: 985, r: 8, t: 52, bebas: 22 },
  { id: 'terminal', nama: 'Terminal Bandara', x: 380, z: 925, kotak: [70, 17], t: 18, bebas: 84 },
  ...[0, 1, 2].map((i) => ({ id: 'hanggar', nama: 'Hanggar', x: 745 + i * 74, z: 940 + i * 6, kotak: [27, 22], t: 19, bebas: 40, terbuka: true })),
  ...[0, 1, 2].map((i) => ({ id: 'derek', nama: 'Derek Pelabuhan', x: -352, z: 960 + i * 110, a: -PI / 2, kotak: [11, 14], t: 58, bebas: 22, terbuka: true })),
  { id: 'pondok', nama: 'Pondok Salju', x: 640, z: -770, a: 0.4, kotak: [11, 9], t: 13, bebas: 22 },
  { id: 'guaes', nama: 'Gua Es', x: 1310, z: -870, a: -0.5, r: 3, t: 34, bebas: 42, terbuka: true },
  { id: 'menaramasa', nama: 'Menara Cahaya', x: 950, z: 262, r: 15, t: 150, bebas: 42 },
  { id: 'observatorium', nama: 'Observatorium', x: 1335, z: -228, a: -0.8, r: 19, t: 38, bebas: 32 },
  ...[0, 1, 2, 3].map((i) => ({ id: 'turbin', nama: 'Kincir Angin', x: 1330 - (i % 2) * 40, z: 420 + i * 115, a: 1.9, r: 2.4, t: 74, bebas: 12 })),
];
/** Pelataran beton: [x0, z0, x1, z1]. Kendaraan melaju di sini seperti di aspal. */
export const PELATARAN = [[130, 940, 560, 1072], [705, 912, 930, 1042], [-325, 900, -250, 1244], [-52, 184, -20, 222]].map((r) => r.map((v) => Math.round(v / 6.25) * 6.25));
const CAT = ['#ff8a5c', '#ffc145', '#5bc0eb', '#7bd389', '#f28fad', '#b79ced', '#f6f1e5', '#4aa8a0', '#e8615a', '#8fb8de'];
const CAT_MASA = ['#dfe7f5', '#c3cff0', '#9fb4e8', '#e8e1fa', '#b5e3ea'];
const PETI = ['#d94f3d', '#2f7fc1', '#e8a33d', '#3f9b6b', '#8d99a6', '#6a4c93'];

class Isi {
  constructor() {
    const P = (this.peta = peta());
    this.sektor = new Map();
    this.halang = new Map();
    this.bebas = [...TENGARA.map((t) => [t.x, t.z, t.bebas]), ...BANTALAN.map(([s, dx, dz]) => [P.simpang[s].x + dx, P.simpang[s].z + dz, 17]), ...HALTE.map((h) => [P.simpang[h.id].x, P.simpang[h.id].z, 24])];
    for (const t of TENGARA) if (!t.terbuka && (t.r || t.kotak)) this.#halangi({ ...t, a: t.a ?? 0, atas: this.#alas(t.x, t.z) + t.t });
    this.gedung = [];
    this.#bangunan();
    this.#dalamBlok();
    this.#khusus();
    this.#lampu();
    this.#tumbuhan();
  }
  #alas(x, z) {
    return this.peta.tanah(x, z);
  }
  #tambah(j, x, z, o = {}) {
    const b = { j, x, y: o.y ?? this.#alas(x, z), z, a: 0, s: 1, w: null, ...o };
    const k = kunciSektor(x, z);
    if (!this.sektor.has(k)) this.sektor.set(k, []);
    this.sektor.get(k).push(b);
    if (o.r || o.kotak) this.#halangi({ ...b, atas: b.y + (o.t ?? 6) });
    return b;
  }
  #halangi(b) {
    const j = b.r ?? hypot(...b.kotak);
    for (let i = floor((b.x - j) / 25); i <= floor((b.x + j) / 25); i++)
      for (let k = floor((b.z - j) / 25); k <= floor((b.z + j) / 25); k++) {
        const q = i * 1000 + k;
        if (!this.halang.has(q)) this.halang.set(q, []);
        this.halang.get(q).push(b);
      }
  }
  #kosong(x, z, r, jalan = 3) {
    if (this.peta.jalanDi(x, z, 1e9, r + jalan, (this.t ??= {}))) return false;
    return !this.bebas.some(([a, b, c]) => hypot(x - a, z - b) < c + r);
  }
  /** Deretan bangunan menghadap jalan. */
  #bangunan() {
    const P = this.peta;
    for (const e of P.ruas) {
      if (e.tepi !== 'gedung') continue;
      const masa = zonaDi(e.x[e.n >> 1], e.z[e.n >> 1]).id === 'masa';
      for (const sisi of [-1, 1])
        for (let s = 26, n = 0; s < e.total - 22; n++) {
          const q = (k) => acakTitik(e.i * 7.3 + n * 3.1 + k, sisi * 5 + s * 0.01);
          const lebar = 17 + floor(q(1) * 4) * 4;
          const dalam = 15 + floor(q(2) * 3) * 4;
          const p = P.titik(e, s + lebar / 2, sisi * (e.lebar / 2 + 6.5 + dalam / 2));
          s += lebar + 3 + (q(3) > 0.8 ? 14 : 0);
          const a = p.a - (sisi * PI) / 2;
          const sudut = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [p.x + (cos(a) * u * lebar + sin(a) * v * dalam) / 2, p.z + (-sin(a) * u * lebar + cos(a) * v * dalam) / 2]);
          if (sudut.some(([x, z]) => !this.#kosong(x, z, 0.5, 4))) continue;
          if (this.gedung.some((g) => hypot(g.x - p.x, g.z - p.z) < (g.rr + hypot(lebar, dalam) / 2) * 0.86)) continue;
          const tengah = halus(420, 60, hypot(p.x, p.z));
          const h = masa ? 16 + q(4) ** 2 * 62 : 8 + floor(q(4) * 3) * 3 + (q(5) > 0.45 ? tengah * q(6) * 38 : 0);
          const w = masa ? CAT_MASA[floor(q(7) * 5)] : CAT[floor(q(7) * 10)];
          const y = min(...sudut.map(([x, z]) => P.tanah(x, z))) - 0.3;
          const rendah = !masa && h < 15;
          this.gedung.push({ x: p.x, z: p.z, rr: hypot(lebar, dalam) / 2 });
          const t = rendah ? 7.2 : h;
          this.#tambah(masa ? 'menara' : rendah ? (q(8) > 0.42 ? 'toko' : 'rumah') : 'gedung', p.x, p.z, { y, a, s: rendah ? [lebar / 16, 1, dalam / 14] : [lebar, h, dalam], w, kotak: [lebar / 2, dalam / 2], t });
        }
    }
  }
  /** Bagian dalam blok kota dan distrik futuristik: gedung tambahan supaya kotanya padat. */
  #dalamBlok() {
    const P = this.peta;
    for (const [x0, z0, x1, z1, masa] of [[-345, -345, 345, 345, false], [700, 60, 1260, 560, true]])
      for (let x = x0; x <= x1; x += 27)
        for (let z = z0; z <= z1; z += 27) {
          const q = (k) => acakTitik(x * 0.31 + k * 5.7, z * 0.17 + k);
          if (q(1) > (masa ? 0.34 : 0.62)) continue;
          const [u, v] = [x + (q(2) - 0.5) * 8, z + (q(3) - 0.5) * 8];
          const lebar = 15 + floor(q(4) * 3) * 4;
          const rr = lebar * 0.71;
          if (zonaDi(u, v).id !== (masa ? 'masa' : 'kota') || !this.#kosong(u, v, rr, 5) || this.gedung.some((g) => hypot(g.x - u, g.z - v) < (g.rr + rr) * 0.94)) continue;
          const tengah = halus(420, 40, hypot(u, v));
          const h = masa ? 22 + q(5) * 58 : 14 + q(5) * (10 + tengah * 34);
          this.gedung.push({ x: u, z: v, rr });
          this.#tambah(masa ? 'menara' : 'gedung', u, v, { y: min(...[-1, 1].flatMap((a) => [-1, 1].map((b) => P.tanah(u + (a * lebar) / 2, v + (b * lebar) / 2)))) - 0.3, a: 0, s: [lebar, h, lebar], w: masa ? CAT_MASA[floor(q(6) * 5)] : CAT[floor(q(6) * 10)], kotak: [lebar / 2, lebar / 2], t: h });
        }
  }
  /** Apakah titik ini pelataran beton. */
  keras(x, z) {
    return PELATARAN.some(([a, b, c, d]) => x > a && x < c && z > b && z < d);
  }
  #khusus() {
    const T = (...a) => this.#tambah(...a);
    // peti kemas bertumpuk
    for (let i = 0; i < 4; i++)
      for (let k = 0; k < 9; k++) {
        const [x, z] = [-305 + i * 17, 925 + k * 36];
        if (x > -262 || (k === 4 && i > 1)) continue;
        const n = 1 + floor(acakTitik(i * 3, k * 7) * 3.4);
        for (let l = 0; l < n; l++) T('kontainer', x, z, { y: this.#alas(x, z) + l * 2.9, a: PI / 2 + (acakTitik(i, k + l) - 0.5) * 0.04, w: PETI[floor(acakTitik(i + l * 5, k) * 6)], ...(l ? {} : { kotak: [6.1, 1.4], t: n * 2.9 }) });
      }
    for (let k = 0; k < 4; k++) T('pesawat', 180 + k * 95, 1034, { a: PI + 0.15, w: ['#ff8a3d', '#3aa0ff', '#4fc27a', '#b07bff'][k] });
    // ladang panel surya
    for (let i = 0; i < 5; i++) for (let k = 0; k < 7; k++) if (this.#kosong(1185 + i * 15, 402 + k * 17, 6)) T('surya', 1185 + i * 15, 402 + k * 17, { a: 0.3, r: 3.4, t: 3 });
    for (let i = 0; i < 6; i++) if (this.#kosong(560 + i * 24, 150 + (i % 2) * 46, 11)) T('kubah', 560 + i * 24, 150 + (i % 2) * 46, { s: 0.8 + (i % 3) * 0.2, r: 9, t: 8, w: CAT_MASA[i % 5] });
    // pantai: payung, gubuk, perahu
    for (let i = 0; i < 260; i++) {
      const [x, z] = [-640 + acakTitik(i, 3) * 160, -230 + acakTitik(i, 9) * 900];
      const h = this.#alas(x, z);
      if (h > 0.9 && h < 3.8 && this.#kosong(x, z, 3)) T(i % 7 === 0 ? 'gubuk' : 'payung', x, z, { a: acakTitik(i, 1) * 6, w: CAT[i % 10], ...(i % 7 ? {} : { r: 2.6, t: 5 }) });
      if (h < -2.2 && h > -9 && i % 5 === 0) T('perahu', x - 40, z, { y: 0, a: acakTitik(i, 2) * 6, w: CAT[(i * 3) % 10], r: 2.5, t: 2 });
    }
    for (const [x, z, n] of [[-1050, 240, 12], [-1170, 640, 8], [-830, 660, 8], [-1240, -90, 6]]) for (let i = 0; i < n; i++) {
      const [u, v] = [x + sin(i * 2.4) * (40 + i * 4), z + cos(i * 2.4) * (40 + i * 4)];
      if (this.#kosong(u, v, 5)) T('gubuk', u, v, { a: i, w: CAT[i % 10], r: 2.6, t: 5 });
    }
    // kristal es di zona salju, tenda di kemah hutan
    for (let i = 0; i < 90; i++) {
      const [d, a] = [230 + acakTitik(i, 4) * 270, acakTitik(i, 6) * PI * 2];
      const [x, z] = [800 + sin(a) * d, -1000 + cos(a) * d];
      if (this.#alas(x, z) > 24 && this.#kosong(x, z, 3)) T(i % 3 ? 'batusalju' : 'kristal', x, z, { a: i, s: 0.7 + acakTitik(i, 8) * 1.2, r: 1.8, t: 4 });
    }
    for (let i = 0; i < 7; i++) if (this.#kosong(-1060 + sin(i) * 30, -610 + cos(i) * 30, 3)) T('tenda', -1060 + sin(i) * 30, -610 + cos(i) * 30, { a: i, w: CAT[i], r: 2, t: 3 });
    for (const h of HALTE) {
      const s = this.peta.simpang[h.id];
      const e = s.ruas[0];
      for (const jauh of [18, 26, 34, 42]) {
        const p = this.peta.titik(e, e.a === h.id ? jauh : e.total - jauh, e.lebar / 2 + 3.6);
        if (this.peta.jalanDi(p.x, p.z, 1e9, 1.4, {})) continue;
        T('halte', p.x, p.z, { a: p.a + PI / 2, y: p.y - 0.15 });
        break;
      }
    }
  }
  #lampu() {
    for (const e of this.peta.ruas) {
      if (['tanah', 'landasan', 'salju', 'kayu'].includes(e.jenis)) continue;
      const masa = e.jenis === 'layang' || zonaDi(e.x[e.n >> 1], e.z[e.n >> 1]).id === 'masa';
      for (let s = 20, n = 0; s < e.total - 14; s += 38, n++) {
        const sisi = n % 2 ? 1 : -1;
        const p = this.peta.titik(e, s, sisi * (e.lebar / 2 + (e.melayang ? -0.5 : 1.2)));
        if (!e.melayang && this.peta.jalanDi(p.x, p.z, 1e9, 0.4, {})) continue;
        this.#tambah(masa ? 'lampumasa' : 'lampu', p.x, p.z, { y: p.y - 0.2, a: p.a + (sisi * PI) / 2 + PI });
      }
    }
  }
  #tumbuhan() {
    const P = this.peta;
    for (let j = 0; j < 214; j++)
      for (let i = 0; i < 214; i++) {
        const [q1, q2, q3] = [acakTitik(i, j), acakTitik(i + 300, j), acakTitik(i, j + 300)];
        const [x, z] = [-1494 + (i + q1) * 14, -1494 + (j + q2) * 14];
        const h = P.tanah(x, z);
        if (h < 1.6) continue;
        const zona = zonaDi(x, z).id;
        const rapat = derau(x / 90 + 20, z / 90 + 4);
        const lebat = { kota: 0.42, pantai: 0.22, hutan: 0.86, bandara: 0.1, salju: 0.34, masa: 0.14 }[zona] * (0.35 + rapat * 1.25);
        if (q3 > lebat) continue;
        if ((zona === 'bandara' && z > 860) || this.keras(x, z)) continue;
        if (!this.#kosong(x, z, 1.4, 3) || this.gedung.some((g) => abs(g.x - x) < g.rr + 1.5 && abs(g.z - z) < g.rr + 1.5)) continue;
        const curam = max(abs(P.tanah(x + 4, z) - h), abs(P.tanah(x, z + 4) - h)) / 4;
        const s = 0.75 + acakTitik(i + 7, j + 7) * 0.6;
        const o = { a: q1 * 6.3, s };
        if (curam > 0.75) this.#tambah(h > 58 ? 'batusalju' : 'batu', x, z, { ...o, r: 1.5 * s, t: 2.4 * s });
        else if (zona === 'salju' && h > 26) this.#tambah(q2 > 0.12 ? 'pinussalju' : 'batusalju', x, z, { ...o, r: 0.6, t: 9 });
        else if (h < 4.4 && (zona === 'pantai' || x < -430)) this.#tambah('palem', x, z, { ...o, r: 0.45, t: 8 });
        else if (zona === 'hutan') this.#tambah(q2 < 0.5 ? 'pohonhutan' : q2 < 0.66 ? 'palem' : q2 < 0.9 ? 'pakis' : 'batu', x, z, { ...o, s: q2 < 0.5 ? s * 1.25 : s, ...(q2 >= 0.66 && q2 < 0.9 ? {} : { r: 0.7, t: 8 }) });
        else if (zona === 'salju') this.#tambah('cemara', x, z, { ...o, r: 0.6, t: 9 });
        else this.#tambah(q2 < 0.62 ? 'pohon' : q2 < 0.74 ? 'pohonbunga' : 'semak', x, z, { ...o, ...(q2 < 0.74 ? { r: 0.55, t: 7 } : {}) });
      }
  }
  /** Dorongan keluar dari benda padat: { x, z, nx, nz, b } atau null. Di atas atapnya tidak dianggap menabrak. */
  tabrak(x, z, r, y, hasil = {}) {
    const isi = this.halang.get(floor(x / 25) * 1000 + floor(z / 25));
    if (!isi) return null;
    let kena = null;
    for (const b of isi) {
      if (y > b.atas - 0.6 || y < b.y - 8) continue;
      let [dx, dz] = [x - b.x, z - b.z];
      if (b.kotak) {
        const [c, s] = [cos(b.a), sin(b.a)];
        const u = dx * c - dz * s;
        const v = dx * s + dz * c;
        const [hu, hv] = [b.kotak[0] + r, b.kotak[1] + r];
        if (abs(u) >= hu || abs(v) >= hv) continue;
        const [pu, pv] = [hu - abs(u), hv - abs(v)];
        const [nu, nv] = pu < pv ? [Math.sign(u) || 1, 0] : [0, Math.sign(v) || 1];
        const d = min(pu, pv);
        [dx, dz] = [nu * c + nv * s, -nu * s + nv * c];
        kena = Object.assign(hasil, { x: x + dx * d, z: z + dz * d, nx: dx, nz: dz, b });
      } else {
        const d = hypot(dx, dz);
        if (d >= b.r + r) continue;
        const p = d || 1;
        kena = Object.assign(hasil, { x: b.x + (dx / p) * (b.r + r), z: b.z + (dz / p) * (b.r + r), nx: dx / p, nz: dz / p, b });
      }
      x = kena.x;
      z = kena.z;
    }
    return kena;
  }
  /** Tinggi atap tepat di bawah y (tempat helikopter bisa mendarat), atau −∞. */
  atap(x, z, y) {
    let t = -1e9;
    for (const b of this.halang.get(floor(x / 25) * 1000 + floor(z / 25)) ?? []) {
      if (b.atas > y + 0.7 || b.atas < t || b.t < 5 || !b.kotak) continue;
      const [dx, dz] = [x - b.x, z - b.z];
      if (abs(dx * cos(b.a) - dz * sin(b.a)) < b.kotak[0] && abs(dx * sin(b.a) + dz * cos(b.a)) < b.kotak[1]) t = b.atas;
    }
    return t;
  }
}
let satu = null;
export const isiPulau = () => (satu ??= new Isi());
