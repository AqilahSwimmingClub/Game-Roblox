/**
 * Rintangan dinamis tiap arena. Letaknya dihitung dari jam permainan, jadi semua HP melihat rintangan di tempat yang sama
 * tanpa mengirim data apa pun. Aturan: tidak ada yang mengulang dari awal, paling berat melambat sekitar satu detik.
 *   gelinding  batu, tong, bola salju bolak-balik melintang jalan
 *   gerbang    palang laser yang menutup kiri dan kanan bergantian; selalu ada separuh jalan yang terbuka
 *   derek      peti kemas yang diayun pelan melintang jalan
 *   lewat      kendaraan lambat yang berjalan searah
 *   sembur     semburan uap, lava, atau debu berkala; ada gelembung peringatan sebelumnya
 *   lumpur     petak lumpur atau pasir hisap: kart melambat selama di atasnya
 *   licin      ruas es: ban kurang mencengkeram
 *   angin      angin samping ringan
 */
import { bungkusJarak } from '../dunia/lintasan.js';
const { abs, sin, cos, PI, floor, min, max } = Math;
const pecah = (x) => x - floor(x);
export const BENDA = ['gelinding', 'gerbang', 'derek', 'lewat', 'sembur'];

/** Definisi arena (pecahan putaran) menjadi jarak meter. */
export const siapkan = (daftar = [], p) =>
  daftar.map((r, no) => ({ kala: { gelinding: 5.2, gerbang: 5, derek: 9, sembur: 4.6 }[r.j] ?? 5, ...r, no, d: (r.f ?? r.f0) * p, d1: (r.f1 ?? r.f ?? r.f0) * p }));

/** Semua bagian satu rintangan pada detik T: { d, l, h, w (setengah lebar), t (setengah panjang), aktif, awas 0..1, putar, besar }. */
export function bagian(r, T, p) {
  if (r.j === 'gelinding') {
    const n = r.n ?? 2;
    return Array.from({ length: n }, (_, i) => {
      const s = (T / r.kala + i / n) * 2 * PI;
      const l = 8.6 * sin(s);
      return { d: r.d + (i - (n - 1) / 2) * 8, l, h: 0, w: 1.5, t: 1.4, aktif: true, awas: 0, putar: -l / 1.35, besar: 1, laju: cos(s) };
    });
  }
  if (r.j === 'gerbang') {
    const f = pecah(T / r.kala) * 2;
    const sisi = f < 1 ? -1 : 1;
    const u = f % 1; // separuh putaran: menutup 0–0,8, terbuka 0,8–1
    const tutup = min(1, u * 8, max(0, (0.86 - u) * 16));
    return [-1, 1].map((s) => ({ d: r.d, l: s * 5.7, h: 0, w: 5.1, t: 0.5, aktif: s === sisi && tutup > 0.7, awas: s === sisi ? tutup : u > 0.7 ? (u - 0.7) * 3 : 0, putar: 0, besar: s === sisi ? tutup : 0, sisi: s }));
  }
  if (r.j === 'derek') {
    const s = (T / r.kala) * 2 * PI;
    return [{ d: r.d, l: 6.4 * sin(s), h: 0.5, w: 2.5, t: 1.5, aktif: true, awas: 0, putar: 0.1 * cos(s), besar: 1 }];
  }
  if (r.j === 'lewat') {
    const n = r.n ?? 3;
    const pj = r.d1 - r.d;
    return Array.from({ length: n }, (_, i) => {
      const s = pecah((T * (r.laju ?? 9)) / pj + i / n) * pj;
      return { d: r.d + s, l: (i % 2 ? -1 : 1) * 4.6, h: 0, w: 1.45, t: 2.5, aktif: s > 8 && s < pj - 8, awas: 0, putar: 0, besar: min(1, s / 8, (pj - s) / 8), i };
    });
  }
  if (r.j === 'sembur')
    return r.l.map((l, i) => {
      const f = pecah(T / r.kala + i / r.l.length);
      return { d: r.d + (i % 2) * 5, l, h: 0, w: 1.7, t: 1.6, aktif: f < 0.24, awas: f > 0.72 ? (f - 0.72) / 0.28 : 0, putar: 0, besar: f < 0.24 ? min(1, f * 25, (0.27 - f) * 12) : 0 };
    });
  return [];
}

/** Benda yang disentuh kart saat ini; null bila aman. Kart yang sedang melompat tinggi melewatinya. */
export function sentuh(daftar, k, T, p) {
  for (const r of daftar) {
    if (!BENDA.includes(r.j)) continue;
    if (r.j !== 'lewat' && abs(bungkusJarak(r.d - k.d, p)) > 14) continue;
    for (const b of bagian(r, T, p)) {
      if (!b.aktif || k.h > (r.j === 'gerbang' || r.j === 'sembur' ? 2.6 : 1.7)) continue;
      if (abs(bungkusJarak(b.d - k.d, p)) < b.t + 1.1 && abs(b.l - k.l) < b.w + 0.7) return { r, b };
    }
  }
  return null;
}
/** Pengaruh permukaan dan angin di bawah kart: { lambat (pengali kecepatan), cengkeram (pengali), angin (m/dtk ke kanan), jenis }. */
export function permukaan(daftar, k, T, p) {
  const o = { lambat: 1, cengkeram: 1, angin: 0, jenis: null };
  for (const r of daftar) {
    if (r.j === 'lumpur' && k.h <= 0) {
      const x = bungkusJarak(r.d - k.d, p) / (r.p ?? 7);
      const y = (r.l - k.l) / (r.w ?? 3.4);
      if (x * x + y * y < 1) (o.lambat = 0.55), (o.jenis = 'lumpur');
    } else if (r.j === 'licin' || r.j === 'angin') {
      const s = (((k.d - r.d) % p) + p) % p;
      if (s >= r.d1 - r.d) continue;
      if (r.j === 'angin') (o.angin = r.kuat * (0.65 + 0.35 * sin(T * 1.3)) * min(1, s / 12)), (o.jenis ??= 'angin');
      else if (k.h <= 0) (o.cengkeram = 0.5), (o.jenis ??= 'licin');
    }
  }
  return o;
}
