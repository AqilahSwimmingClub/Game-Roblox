/** Lintasan tertutup dari titik kendali: letak, arah, lengkungan, dan benda di jalan. Murni hitungan, tanpa Three.js. */
import { siapkan } from '../balap/rintangan.js';
const { abs, floor, hypot, atan2, sin, cos, PI, max, min, sqrt } = Math;
const LANGKAH = 2;
const mod = (x, n) => ((x % n) + n) % n;
const catmull = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** Ukuran jalan pintas (m): jarak tengah jalur dari tengah jalan utama, setengah lebar, panjang peralihan. */
export const PINTAS = { jauh: 17.6, lebar: 3.8, awal: 6, naik: 46 };
const JARI = 23; // jari-jari tikungan paling tajam (m)
/** Titik berjarak sama di sepanjang garis tertutup. */
function bagiRata(garis) {
  const m = garis.length;
  const jarak = [0];
  for (let i = 1; i <= m; i++) jarak.push(jarak[i - 1] + hypot(garis[i % m][0] - garis[i - 1][0], garis[i % m][2] - garis[i - 1][2]));
  const n = Math.round(jarak[m] / LANGKAH);
  const P = [];
  for (let i = 0, j = 0; i < n; i++) {
    const s = (i * jarak[m]) / n;
    while (jarak[j + 1] < s) j++;
    const f = (s - jarak[j]) / (jarak[j + 1] - jarak[j]);
    const [p, q] = [garis[j], garis[(j + 1) % m]];
    P.push([0, 1, 2].map((k) => p[k] + (q[k] - p[k]) * f));
  }
  return P;
}

export class Lintasan {
  /** arena = { titik: [[x, z, y?], …], kotak, lompat, dorong, jembatan } — bagian jalan ditulis sebagai pecahan putaran 0–1. */
  constructor(arena) {
    this.arena = arena;
    const T = arena.titik.map(([x, z, y = 0]) => [x, y, z]);
    const kasar = [];
    for (let i = 0; i < T.length; i++) {
      const [a, b, c, d] = [-1, 0, 1, 2].map((k) => T[mod(i + k, T.length)]);
      for (let s = 0; s < 40; s++) kasar.push([0, 1, 2].map((k) => catmull(a[k], b[k], c[k], d[k], s / 40)));
    }
    // tikungan yang terlalu tajam dilonggarkan sampai kart bisa melewatinya tanpa mengerem
    let P = bagiRata(kasar);
    for (let u = 0; u < 400; u++) {
      const n = P.length;
      const tajam = P.map((p, i) => {
        const [a, b] = [P[mod(i - 6, n)], P[(i + 6) % n]];
        const belok = abs(bungkus(atan2(b[0] - p[0], b[2] - p[2]) - atan2(p[0] - a[0], p[2] - a[2])));
        return belok / hypot(p[0] - a[0], p[2] - a[2]) > 1 / JARI ? i : -1;
      }).filter((i) => i >= 0);
      if (!tajam.length) break;
      const ubah = new Set(tajam.flatMap((i) => [-3, -2, -1, 0, 1, 2, 3].map((k) => mod(i + k, n))));
      const baru = P.map((p, i) => (ubah.has(i) ? [0, 1, 2].map((k) => p[k] * 0.4 + (P[mod(i - 5, n)][k] + P[(i + 5) % n][k]) * 0.3) : p));
      P = u % 10 === 9 ? bagiRata(baru) : baru;
    }
    for (let u = 0; u < 60; u++) P = P.map((p, i) => [0, 1, 2].map((k) => p[k] * 0.5 + (P[mod(i - 1, P.length)][k] + P[(i + 1) % P.length][k]) * 0.25));
    P = bagiRata(P);
    // garis start digeser ke bagian paling lurus di dekat titik pertama
    const lurus = (i) => {
      let j = 0;
      for (let k = -8; k < 14; k++) {
        const [a, b, c] = [-2, 0, 2].map((q) => P[mod(i + k + q, P.length)]);
        j += abs(bungkus(atan2(c[0] - b[0], c[2] - b[2]) - atan2(b[0] - a[0], b[2] - a[2])));
      }
      return j;
    };
    let mulai = 0;
    for (let i = 0; i < P.length * 0.16; i++) if (lurus(i) < lurus(mulai) - 1e-3) mulai = i;
    P = [...P.slice(mulai), ...P.slice(0, mulai)];
    const n = (this.n = P.length);
    this.panjang = P.reduce((j, p, i) => j + hypot(P[(i + 1) % n][0] - p[0], P[(i + 1) % n][2] - p[2]), 0);
    this.langkah = this.panjang / n;
    // tinggi dihaluskan supaya tanjakan tidak menyentak
    for (let u = 0; u < 4; u++) {
      const y = P.map((_, i) => (P[mod(i - 2, n)][1] + P[mod(i - 1, n)][1] + P[i][1] + P[(i + 1) % n][1] + P[(i + 2) % n][1]) / 5);
      y.forEach((v, i) => (P[i][1] = v));
    }
    this.P = P;
    this.arah = P.map((_, i) => atan2(P[(i + 1) % n][0] - P[mod(i - 1, n)][0], P[(i + 1) % n][2] - P[mod(i - 1, n)][2]));
    // positif = berbelok ke kanan (x kanan, z ke belakang layar; kanan dari arah a adalah −cos a, sin a)
    const mentah = this.arah.map((_, i) => -bungkus(this.arah[(i + 1) % n] - this.arah[mod(i - 1, n)]) / (2 * this.langkah));
    this.K = mentah.map((_, i) => [-3, -2, -1, 0, 1, 2, 3].reduce((a, k) => a + mentah[mod(i + k, n)], 0) / 7);
    this.miring = this.K.map((_, i) => [-6, -4, -2, 0, 2, 4, 6].reduce((a, k) => a + this.K[mod(i + k, n)], 0) / 7).map((k) => max(-0.17, min(0.17, k * 5)));
    const d = (f) => f * this.panjang;
    this.benda = {
      kotak: arena.kotak.map((f, i) => ({ d: d(f), no: i, jumlah: i % 2 ? 4 : 5, emas: i === (arena.emas ?? 1) })),
      lompat: (arena.lompat ?? []).map(([f, l = 0, kuat = 1]) => ({ d: d(f), l, lebar: l ? 3.4 : 5.2, kuat })),
      dorong: (arena.dorong ?? []).map(([f, l = 0]) => ({ d: d(f), l, lebar: 2.4 })),
    };
    this.rintangan = siapkan(arena.rintangan, this.panjang);
    this.#pasangPintas(arena.pintas);
  }
  /**
   * Jalan pintas di sisi dalam tikungan: jalur kedua yang terpisah pulau, tetap memakai koordinat (d, l) lintasan utama.
   * Karena letaknya di sisi dalam, tiap meter di sana memajukan kart lebih jauh. pintas = [f0, f1, sisi, 'lompat' | 'nitro'].
   */
  #pasangPintas(x) {
    if (!x) return;
    const [f0, f1, sisi, jenis] = x;
    const c = (this.pintas = { d0: f0 * this.panjang, d1: f1 * this.panjang, sisi, jenis });
    if (jenis === 'lompat') {
      c.bibir = c.d0 + 46;
      c.jurang = [c.bibir + 2, c.bibir + 13];
      this.benda.lompat.push({ d: c.bibir, l: sisi * PINTAS.jauh, lebar: PINTAS.lebar - 0.3, kuat: 1, pintas: true });
    } else {
      c.peti = c.d0 + 50;
      this.benda.dorong.push({ d: c.peti + 14, l: sisi * PINTAS.jauh, lebar: 2.4, pintas: true });
    }
  }
  /** Jalur pintas pada jarak d: { l (tengah jalur), dl (kemiringan arah), pisah (sudah terpisah pulau) } atau null. */
  pintasDi(d) {
    const c = this.pintas;
    if (!c) return null;
    const s = mod(d, this.panjang);
    if (s <= c.d0 || s >= c.d1) return null;
    const { jauh, awal, naik, lebar } = PINTAS;
    const [a, z] = [min(1, (s - c.d0) / naik), min(1, (c.d1 - s) / naik)];
    const h = (t) => t * t * (3 - 2 * t);
    const x = awal + (jauh - awal) * h(a) * h(z);
    const dx = (jauh - awal) * ((6 * a * (1 - a)) / naik - (6 * z * (1 - z)) / naik);
    return { l: c.sisi * x, dl: c.sisi * dx, pisah: x - lebar > 11.4, dalam: x - lebar, luar: x + lebar, s };
  }
  /** Batas geser kart [kiri, kanan] di jarak d. diPintas = kart sedang di jalur pintas. */
  batas(d, l, diPintas) {
    const q = this.pintasDi(d);
    if (!q) return { kiri: -11, kanan: 11, pintas: false, q };
    const s = this.pintas.sisi;
    const pintas = q.pisah ? (diPintas ?? s * l > (11 + q.dalam) / 2) : s * l > 11;
    const [a, z] = q.pisah && pintas ? [q.dalam, q.luar] : q.pisah ? [-11, 11] : [-11, max(11, q.luar)];
    return { kiri: s > 0 ? a : -z, kanan: s > 0 ? z : -a, pintas, q };
  }
  /** Letak (x, z) terhadap jalan pintas memakai titik terdekat dk: null, atau { q, l } dengan l = geser searah sisi pintas. */
  dekatPintas(x, z, { i }) {
    const q = this.pintasDi(i * this.langkah);
    if (!q) return null;
    const a = this.arah[i];
    const l = this.pintas.sisi * (-(x - this.P[i][0]) * cos(a) + (z - this.P[i][2]) * sin(a));
    return { q, l };
  }
  /** Letak pada jarak s: { x, y, z, a (arah), miring }. */
  di(s, isi = {}) {
    const f = mod(s, this.panjang) / this.langkah;
    const i = floor(f) % this.n;
    const j = (i + 1) % this.n;
    const t = f - floor(f);
    const [p, q] = [this.P[i], this.P[j]];
    isi.x = p[0] + (q[0] - p[0]) * t;
    isi.y = p[1] + (q[1] - p[1]) * t;
    isi.z = p[2] + (q[2] - p[2]) * t;
    isi.a = this.arah[i] + bungkus(this.arah[j] - this.arah[i]) * t;
    isi.miring = this.miring[i] + (this.miring[j] - this.miring[i]) * t;
    return isi;
  }
  /** Titik dunia pada (jarak s, geser l ke kanan, tinggi h) di atas permukaan jalan yang miring. */
  titik(s, l = 0, h = 0, isi = {}) {
    this.di(s, isi);
    const c = cos(isi.miring);
    isi.x += -cos(isi.a) * l * c;
    isi.z += sin(isi.a) * l * c;
    isi.y += h - sin(isi.miring) * l;
    return isi;
  }
  lengkung(s) {
    const f = mod(s, this.panjang) / this.langkah;
    const i = floor(f) % this.n;
    return this.K[i] + (this.K[(i + 1) % this.n] - this.K[i]) * (f - floor(f));
  }
  /** Kemiringan jalan naik/turun (radian). */
  tanjak(s) {
    const i = floor(mod(s, this.panjang) / this.langkah) % this.n;
    return atan2(this.P[(i + 2) % this.n][1] - this.P[mod(i - 2, this.n)][1], 4 * this.langkah);
  }
  /** Benda yang dilewati saat maju dari s0 ke s1 (jarak total, boleh lebih dari satu putaran). */
  *lewat(jenis, s0, s1) {
    if (s1 <= s0) return;
    const p = this.panjang;
    for (const b of this.benda[jenis]) if (floor((s1 - b.d) / p) > floor((s0 - b.d) / p)) yield b;
  }
  /** Titik jalan terdekat dari (x, z): { i, r }. */
  dekat(x, z, loncat = 2) {
    let [r2, i] = [Infinity, 0];
    for (let k = 0; k < this.n; k += loncat) {
      const q = (this.P[k][0] - x) ** 2 + (this.P[k][2] - z) ** 2;
      if (q < r2) [r2, i] = [q, k];
    }
    return { i, r: sqrt(r2) };
  }
}
/** Selisih jarak terpendek di lintasan tertutup, −p/2 … p/2. */
export const bungkusJarak = (x, p) => mod(x + p / 2, p) - p / 2;
export const bungkus = (a) => atan2(sin(a), cos(a));
export { PI };
