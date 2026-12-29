/** Pengaturan khas Djawas Racing yang dipakai halaman siswa dan guru. */
export const NAMA = 'Djawas Racing';
/** Warna untuk peserta tanpa tim. */
export { warnaPeserta } from '../../ekspedisi/src/data/bot-dasar.js';

/** Urutan balapan: yang sudah menamatkan arena terjauh lebih dulu, lalu arena dan jarak. o = { a, d, fin }. */
export function lebihDepan(x, y) {
  if (x.a !== y.a) return y.a - x.a;
  const [p, q] = [x.fin?.[x.a], y.fin?.[y.a]];
  if (p || q) return p && q ? p - q : p ? -1 : 1;
  return y.d - x.d;
}
/** Tempat di garis start menurut urutan (0 = paling depan): dua-dua berselang-seling. */
export const grid = (i) => ({ d: -5 - Math.floor(i / 4) * 4.6 - (i % 2) * 1.6, l: [-2.2, 2.2, -6.2, 6.2][i % 4] });

/**
 * Soal dibagi rata sepanjang 4 arena supaya tidak habis di arena pertama. maju = 0..1 di arena ini.
 * waktu = 0..1 waktu ujian yang sudah terpakai: siswa yang balapannya lambat tidak kehabisan waktu sebelum mendapat semua soal.
 */
export const jatahSoal = (jumlah, arena, maju, waktu = 0) => Math.min(jumlah, Math.ceil(jumlah * Math.max((arena + Math.min(1, maju + 0.12)) / 4, Math.min(1, waktu * 1.2))));
