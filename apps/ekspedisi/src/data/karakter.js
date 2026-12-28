/**
 * 33 penjelajah yang bisa dipilih siswa. Seragamnya sama; yang berbeda warna kulit, wajah, rambut atau hijab, dan hiasannya.
 * Urutannya tidak boleh diubah: nomornya yang dikirim antar-HP, dan letaknya di gambar public/karakter.webp mengikuti urutan ini.
 * Setelah mengubah bentuk atau warna, buat ulang gambarnya: node apps/ekspedisi/alat/gambar-karakter.mjs
 */
const TERANG = '#f6d3b0';
const LANGSAT = '#ebba90';
const SAWO = '#d29a6b';
const COKELAT = '#b0764b';
const GELAP = '#855337';
const HITAM = '#2a2020';
const TUA = '#46291b';
const PIRANG = '#7a4a28';

const putra = (kulit, muka, rambut, warna = HITAM, lain = {}) => ({ jenis: 'putra', kulit, muka, rambut, warna, ...lain });
const putri = (kulit, muka, rambut, warna = HITAM, lain = {}) => ({ jenis: 'putri', kulit, muka, rambut, warna, ...lain });
const hijab = (kulit, muka, rambut, warna, lain = {}) => ({ jenis: 'hijab', kulit, muka, rambut, warna, ...lain });

export const KARAKTER = [
  putra(LANGSAT, 'biasa', 'pendek', TUA),
  putra(SAWO, 'tegas', 'poni'),
  putra(COKELAT, 'tawa', 'keriting'),
  putra(TERANG, 'biasa', 'belah', TUA, { kacamata: 'bulat' }),
  putra(GELAP, 'biasa', 'kribo'),
  putra(SAWO, 'riang', 'cepak'),
  putra(LANGSAT, 'tawa', 'jabrik'),
  putra(COKELAT, 'tegas', 'pendek', HITAM, { kacamata: 'kotak' }),
  putra(TERANG, 'riang', 'poni', PIRANG, { bintik: true }),
  putra(GELAP, 'tawa', 'cepak'),
  putra(SAWO, 'biasa', 'gondrong', TUA),
  putra(LANGSAT, 'tegas', 'keriting', PIRANG, { kacamata: 'bulat' }),
  putra(COKELAT, 'riang', 'jabrik', TUA),
  putra(TERANG, 'tawa', 'gondrong'),
  putra(SAWO, 'tawa', 'belah', HITAM, { bintik: true }),
  putra(LANGSAT, 'riang', 'kribo', TUA, { kacamata: 'kotak' }),

  putri(LANGSAT, 'lentik', 'kepang', TUA, { hias: ['pitaKepang', '#ff6fa3'] }),
  putri(SAWO, 'lentik', 'kuda', HITAM, { hias: ['pitaKuda', '#ffd23f'] }),
  putri(COKELAT, 'manis', 'ikal'),
  putri(TERANG, 'manis', 'bob', HITAM, { kacamata: 'bulat' }),
  putri(GELAP, 'lentik', 'cepol', HITAM, { hias: ['pitaCepol', '#ff8a3d'] }),
  putri(LANGSAT, 'riang', 'panjang', TUA),
  putri(SAWO, 'manis', 'kepang', HITAM, { kacamata: 'kotak', hias: ['pitaKepang', '#5fd0ff'] }),
  putri(TERANG, 'lentik', 'kuda', PIRANG, { bintik: true, hias: ['pitaKuda', '#b57bee'] }),

  hijab(LANGSAT, 'lentik', 'hijabSegitiga', '#f3a6c0'),
  hijab(SAWO, 'manis', 'hijabPanjang', '#3f6fb5'),
  hijab(TERANG, 'lentik', 'hijabPashmina', '#8a6bbf', { kacamata: 'bulat' }),
  hijab(COKELAT, 'riang', 'hijabSegitiga', '#f4efe3'),
  hijab(LANGSAT, 'manis', 'hijabPanjang', '#1f8a7a'),
  hijab(GELAP, 'lentik', 'hijabPashmina', '#f2b134'),
  hijab(SAWO, 'riang', 'hijabSegitiga', '#a8324a', { kacamata: 'kotak' }),
  hijab(TERANG, 'manis', 'hijabPashmina', '#7fc6e8', { bintik: true }),
  hijab(COKELAT, 'lentik', 'hijabPanjang', '#3a3f4c'),
];
export const JENIS = { putra: 'Laki-laki', putri: 'Perempuan', hijab: 'Perempuan berhijab' };

export const karakterSah = (k) => Number.isInteger(k) && k >= 0 && k < KARAKTER.length;
/** Belum memilih → mengikuti nomor absen, jadi 33 siswa tetap berbeda-beda. */
export const karakterPeserta = (p, pilihan) => (karakterSah(pilihan) ? pilihan : Math.max(0, (p?.absen ?? 1) - 1) % KARAKTER.length);

/** Posisi satu siswa di database: "x,z,arah,gerak,y,karakter,planet" (paling panjang 40 huruf). y kosong = berpijak; planet hanya di Jelajah Tata Surya. */
export const tulisPosisi = ({ x, z, arah, gerak, y, karakter, planet }) => `${x.toFixed(1)},${z.toFixed(1)},${arah.toFixed(1)},${gerak},${y === undefined ? '' : y.toFixed(1)}${karakterSah(karakter) ? `,${karakter}` : planet === undefined ? '' : ','}${planet === undefined ? '' : `,${planet}`}`;
export function bacaPosisi(teks) {
  const [x, z, arah, gerak, y, k, p] = teks.split(',');
  return { x: +x, z: +z, arah: +arah, gerak, y: y ? +y : null, karakter: k ? +k : undefined, ...(p ? { planet: +p } : {}) };
}
