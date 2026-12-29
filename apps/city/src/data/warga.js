/**
 * 20 karakter Djawas City Explorer: remaja dan dewasa muda, semuanya manusia berproporsi wajar.
 * Urutannya tidak boleh diubah: nomornya yang dikirim antar-HP.
 * wujud dibaca dunia/orang3d.js.
 */
export { pembalapPeserta, pembalapSah } from '../../../racing/src/data/pembalap.js';

const KULIT = ['#f0c8a0', '#e0ac7e', '#c98e5e', '#a86f45', '#7d4e30'];
const p = (nama, ket, kulit, wujud) => ({ nama, ket, wujud: { kulit: KULIT[kulit], ...wujud } });
export const WARGA = [
  p('Arga', 'Kurir kota yang tak pernah telat', 2, { rambut: 'pendek', baju: 'jaket', w: '#b3262e', dalam: '#f2f2f2', celana: '#26303f', sepatu: '#f4f4f4' }),
  p('Bagas', 'Atlet basket dari pusat kota', 3, { rambut: 'cepak', baju: 'jersey', w: '#1f55b5', dalam: '#ffffff', celana: '#1b2230', pendek: true, sepatu: '#e8e8e8', besar: 1.05 }),
  p('Satria', 'Penjelajah hutan yang tangguh', 2, { rambut: 'topi', wr: '#2a1d16', topi: '#4b5a34', baju: 'rompi', w: '#5d6b3c', dalam: '#d8cdb4', celana: '#6b5a41', sepatu: '#5a3d26' }),
  p('Nadia', 'Calon pilot yang tenang', 1, { wanita: true, rambut: 'kuncir', wr: '#2b1a14', baju: 'jaket', w: '#2c3a55', dalam: '#e9e4d8', celana: '#1f2430', sepatu: '#3a2a20' }),
  p('Dimas', 'Teknisi serba bisa', 1, { rambut: 'pendek', wr: '#1a1412', kacamata: true, baju: 'kemeja', w: '#e0a22c', celana: '#30476b', sepatu: '#2a2a2e' }),
  p('Sekar', 'Pelari pagi tercepat', 2, { wanita: true, rambut: 'kuncir', wr: '#1d1412', baju: 'jersey', w: '#e24f7a', dalam: '#ffffff', celana: '#22252e', sepatu: '#8fe04a', besar: 0.96 }),
  p('Rizky', 'Anak skate yang santai', 1, { rambut: 'kupluk', wr: '#2a1d16', topi: '#d97b1e', baju: 'hoodie', w: '#5b6470', celana: '#2e3a4e', sepatu: '#c43d3d' }),
  p('Amira', 'Fotografer jalanan', 1, { wanita: true, rambut: 'hijab', wr: '#c98f86', baju: 'tunik', w: '#f0e6da', celana: '#4a4038', sepatu: '#b98a5e', besar: 0.97 }),
  p('Yoga', 'Peselancar dari kepulauan', 3, { rambut: 'gondrong', wr: '#3a2416', baju: 'pantai', w: '#17a2a0', dalam: '#ffe08a', celana: '#d9cbb0', pendek: true, sepatu: '#7a5234' }),
  p('Farel', 'Montir motor kesayangan warga', 2, { rambut: 'cepak', baju: 'kemeja', w: '#3c5a7d', celana: '#2b2b30', sepatu: '#1e1e22' }),
  p('Kirana', 'Desainer dengan banyak ide', 0, { wanita: true, rambut: 'bob', wr: '#5b2d1c', baju: 'jaket', w: '#7a3fa0', dalam: '#1f1f25', celana: '#24242c', sepatu: '#efefef' }),
  p('Zahra', 'Peneliti muda observatorium', 1, { wanita: true, rambut: 'hijab', wr: '#23456f', baju: 'tunik', w: '#7ea6c9', celana: '#23304a', sepatu: '#e6e6ea' }),
  p('Kenji', 'Pembuat gim yang suka malam', 0, { rambut: 'jabrik', wr: '#17171c', baju: 'hoodie', w: '#1c2330', dalam: '#36d0c0', celana: '#3a3f4c', sepatu: '#36d0c0' }),
  p('Bayu', 'Penjaga pantai yang sigap', 3, { rambut: 'pendek', wr: '#1a1210', baju: 'kaos', w: '#e8432e', celana: '#f0c23a', pendek: true, sepatu: '#e9e2d0' }),
  p('Melati', 'Dokter hewan keliling', 1, { wanita: true, rambut: 'panjang', wr: '#241612', baju: 'kemeja', w: '#8cc3b0', celana: '#e6e0d4', sepatu: '#8d5b3a' }),
  p('Djay', 'Jagoan Djawas, ramah ke semua orang', 2, { rambut: 'pendek', wr: '#17110f', baju: 'jaket', w: '#1757c2', dalam: '#ff8a1e', celana: '#22262f', sepatu: '#ffffff' }),
  p('Raka', 'Pemandu budaya berblangkon', 2, { rambut: 'blangkon', topi: '#5a3018', baju: 'batik', w: '#6e2a1c', dalam: '#e2b25c', celana: '#241d1a', sepatu: '#3a2418' }),
  p('Tara', 'Pilot drone yang teliti', 0, { wanita: true, rambut: 'hijab', wr: '#1b8a78', baju: 'jaket', w: '#eceff2', dalam: '#1b8a78', celana: '#39424f', sepatu: '#f2f2f2' }),
  p('Vino', 'Barista yang hafal semua jalan', 1, { rambut: 'topi', wr: '#2a1a12', topi: '#1f1f24', baju: 'kaos', w: '#f2efe8', celana: '#3d5a80', sepatu: '#c9a26b' }),
  p('Bima', 'Petugas pemadam pemberani', 3, { rambut: 'cepak', baju: 'kaos', w: '#1d2738', celana: '#8c7a4e', sepatu: '#1a1a1d', besar: 1.06 }),
];
