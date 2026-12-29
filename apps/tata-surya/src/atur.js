/** Pengaturan khas Jelajah Tata Surya yang dipakai halaman siswa dan guru. */
import { namaiTim } from '../../ekspedisi/src/aturan.js';
import { PLANET } from './dunia/tempat.js';

// tanda di database tetap merah/biru/hijau/kuning, jadi aturan Firebase tidak perlu diubah
namaiTim({
  merah: { nama: 'Tim Apollo', warna: '#ff5a52' },
  biru: { nama: 'Tim Voyager', warna: '#3d8bff' },
  hijau: { nama: 'Tim Orion', warna: '#2fbf71' },
  kuning: { nama: 'Tim Nova', warna: '#ffc02e' },
});
export const NAMA = 'Jelajah Tata Surya';
/** Planet yang boleh didatangi: semua misi di planet sebelumnya sudah ditutup. sisa = [misi aktif per planet]. */
export const terbuka = (sisa) => PLANET.map((_, i) => sisa.slice(0, i).every((n) => !n));
/** Tujuan yang disarankan: planet pertama yang masih punya misi. */
export const tujuanBerikut = (sisa) => sisa.findIndex((n) => n > 0);

/**
 * Misi yang ditunjuk panah untuk seorang siswa. Dipilih salah satu dari empat terdekat, berbeda tiap siswa, supaya sekelas menyebar;
 * misi yang sudah di dekatnya tetap didahulukan. Siswa bebas mengerjakan misi mana pun.
 */
export function misiUntuk(uid, misi, { x, z }) {
  let n = 7;
  for (const c of String(uid)) n = (n * 31 + c.charCodeAt(0)) % 9973;
  const jauh = (m) => Math.hypot(m.x - x, m.z - z);
  const urut = [...misi].sort((a, b) => jauh(a) - jauh(b));
  if (!urut.length || jauh(urut[0]) < 12) return urut[0] ?? null;
  return urut[n % Math.min(4, urut.length)];
}
