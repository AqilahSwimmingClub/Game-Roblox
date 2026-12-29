/** Toko Garasi: warna cat dan peningkatan yang dibeli dengan Uang Kota. Tidak ada hubungannya dengan Nilai Ujian. */
export const CAT = [
  { nama: 'Bawaan', w: null, harga: 0 },
  { nama: 'Merah Ceri', w: ['#e0263a', '#ffd9a0'], harga: 150 },
  { nama: 'Biru Laut', w: ['#1f6fe0', '#ffffff'], harga: 150 },
  { nama: 'Hijau Daun', w: ['#2fa84f', '#fff2a8'], harga: 150 },
  { nama: 'Ungu Galaksi', w: ['#7438e0', '#5fe3ff'], harga: 250 },
  { nama: 'Merah Muda', w: ['#ff6fae', '#ffffff'], harga: 250 },
  { nama: 'Hitam Malam', w: ['#20242e', '#ffb800'], harga: 300 },
  { nama: 'Emas Juara', w: ['#f2b01e', '#7a2be0'], harga: 500 },
];
export const NAIK = [
  { id: 'mesin', nama: 'Mesin', ket: 'Lebih kencang dan lebih cepat melaju', harga: [150, 300, 450] },
  { id: 'ban', nama: 'Ban', ket: 'Belok lebih tajam', harga: [120, 240, 360] },
  { id: 'nitro', nama: 'Tabung Nitro', ket: 'Nitro lebih awet, drift lebih kuat', harga: [120, 240, 360] },
];
/** Sisa uang yang bisa dibelanjakan; skor podium tetap memakai seluruh uang yang pernah didapat. */
export const sisaUang = (didapat, belanja) => Math.max(0, didapat - belanja);
