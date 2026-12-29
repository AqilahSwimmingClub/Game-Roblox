/**
 * 20 pembalap asli Djawas Racing. Urutannya tidak boleh diubah: nomornya yang dikirim antar-HP.
 * kart = [bentuk, warna cat, warna kedua]; wujud = bahan bangunan tubuh di dunia/pembalap3d.js.
 */
export const KELAS = {
  speed: { nama: 'Speed', ket: 'Paling kencang di jalan lurus', vmaks: 36.6, tarikan: 13, belok: 1.62, drift: 0.96 },
  acceleration: { nama: 'Acceleration', ket: 'Cepat melaju lagi setelah lambat', vmaks: 34.6, tarikan: 21, belok: 1.72, drift: 1 },
  handling: { nama: 'Handling', ket: 'Tikungan tajam dan drift mulus', vmaks: 34.4, tarikan: 15.5, belok: 2.02, drift: 1.22 },
  balanced: { nama: 'Balanced', ket: 'Seimbang di semua medan', vmaks: 35.4, tarikan: 16.5, belok: 1.8, drift: 1.08 },
};
const p = (nama, kelas, ket, wujud, kart) => ({ nama, kelas, ket, wujud, kart });
export const PEMBALAP = [
  p('Blaze', 'speed', 'Rubah api yang tak bisa diam', { jenis: 'rubah', bulu: '#f0702a', perut: '#fff1dd', topi: 'kacamata', baju: '#2a2f45' }, ['roket', '#e8281f', '#ffb21a']),
  p('Koda', 'speed', 'Beruang kutub berjaket balap', { jenis: 'beruang', bulu: '#eef3f8', perut: '#ffffff', topi: 'helm', helm: '#1f6fe0', baju: '#1f6fe0', besar: 1.14 }, ['otot', '#1a4fc4', '#e9eef5']),
  p('Rex', 'speed', 'Dino hijau pencinta kecepatan', { jenis: 'dino', bulu: '#49b04a', perut: '#e9f0a8', topi: 'tanpa', baju: '#7a3fb0', besar: 1.1 }, ['buggy', '#2f8f3a', '#ffd23c']),
  p('Nova', 'speed', 'Astronaut penjelajah bintang', { jenis: 'anak', kulit: '#e2aa7c', rambut: 'cepol', warnaRambut: '#5b2a86', topi: 'astronaut', helm: '#f4f6fb', baju: '#f4f6fb' }, ['jet', '#7a3df0', '#35e0ff']),
  p('Volt', 'speed', 'Robot listrik bermata cahaya', { jenis: 'robot', bulu: '#ffc21a', perut: '#2b303c', topi: 'tanpa', mata: '#35e0ff', baju: '#ffc21a' }, ['roket', '#ffc21a', '#22262f']),
  p('Piko', 'acceleration', 'Anak ayam bersemangat besar', { jenis: 'ayam', bulu: '#ffd83d', perut: '#fff3b0', topi: 'kacamata', baju: '#e94f64', besar: 0.88 }, ['mungil', '#ff5d73', '#fff0c2']),
  p('Miko', 'acceleration', 'Kucing oranye yang lincah', { jenis: 'kucing', bulu: '#f59a42', perut: '#fff2e0', topi: 'topi', helm: '#17a398', baju: '#17a398', besar: 0.95 }, ['klasik', '#12a594', '#ffe3b3']),
  p('Lilo', 'acceleration', 'Aksolotl merah muda periang', { jenis: 'aksolotl', bulu: '#ff9fc0', perut: '#ffe3ec', topi: 'tanpa', baju: '#4b9df0', besar: 0.92 }, ['mungil', '#4fb4ff', '#ff8fb8']),
  p('Zippy', 'acceleration', 'Kelinci pelompat tercepat', { jenis: 'kelinci', bulu: '#c9d2e4', perut: '#ffffff', topi: 'kacamata', baju: '#ff7a1a', besar: 0.94 }, ['buggy', '#ff7a1a', '#20304f']),
  p('Toby', 'acceleration', 'Kura-kura dengan mesin turbo', { jenis: 'kura', bulu: '#7cc35a', perut: '#f1e6b0', topi: 'helm', helm: '#c8452c', baju: '#8a5a2c' }, ['otot', '#4d8b31', '#f2a03a']),
  p('Aera', 'handling', 'Elang muda penunggang angin', { jenis: 'elang', bulu: '#7a4a2a', perut: '#fff8ea', topi: 'kacamata', baju: '#2aa6d8' }, ['jet', '#1fa7dd', '#ffffff']),
  p('Luna', 'handling', 'Burung hantu penjaga malam', { jenis: 'hantu', bulu: '#6d5aa8', perut: '#e6dcff', topi: 'tanpa', baju: '#ffcf4a', besar: 0.96 }, ['klasik', '#3b2f7d', '#ffcf4a']),
  p('Sora', 'handling', 'Anak langit berambut biru', { jenis: 'anak', kulit: '#f2c79c', rambut: 'jabrik', warnaRambut: '#2f7de0', topi: 'kacamata', baju: '#ffffff' }, ['roket', '#f4f7ff', '#2f7de0']),
  p('Kai', 'handling', 'Hiu kecil penakluk ombak', { jenis: 'hiu', bulu: '#4a86b8', perut: '#f2f8fc', topi: 'tanpa', baju: '#ffb02e' }, ['buggy', '#1577b8', '#ffdf5e']),
  p('Nori', 'handling', 'Panda tenang bertangan dingin', { jenis: 'panda', bulu: '#ffffff', perut: '#ffffff', topi: 'topi', helm: '#2fa866', baju: '#2fa866' }, ['mungil', '#23272f', '#3ecf7a']),
  p('Djay', 'balanced', 'Jagoan Djawas dengan headphone', { jenis: 'anak', kulit: '#d29a6b', rambut: 'pendek', warnaRambut: '#241a18', topi: 'headphone', helm: '#ff8a1e', baju: '#1757c2' }, ['klasik', '#ff7d12', '#1757c2']),
  p('Raka', 'balanced', 'Pembalap berblangkon batik', { jenis: 'anak', kulit: '#c98e5e', rambut: 'cepak', warnaRambut: '#1f1716', topi: 'blangkon', helm: '#6b3a1e', baju: '#b3282d' }, ['otot', '#b3282d', '#f0c26a']),
  p('Tara', 'balanced', 'Pembalap berhijab yang gigih', { jenis: 'anak', kulit: '#ebba90', rambut: 'hijab', warnaRambut: '#18a088', topi: 'tanpa', baju: '#f2f4f8' }, ['jet', '#12a088', '#ffd1e0']),
  p('Vino', 'balanced', 'Monyet jahil jago menyalip', { jenis: 'monyet', bulu: '#7b4a2b', perut: '#f0c79a', topi: 'topi', helm: '#e6353f', baju: '#ffd23c' }, ['buggy', '#ffd23c', '#7b3a1c']),
  p('Bima', 'balanced', 'Harimau Sumatra pemberani', { jenis: 'harimau', bulu: '#f28c28', perut: '#fff4e2', topi: 'helm', helm: '#16181d', baju: '#16181d', besar: 1.08 }, ['otot', '#16181d', '#ff8c1a']),
];
export const pembalapSah = (k) => Number.isInteger(k) && k >= 0 && k < PEMBALAP.length;
/** Belum memilih → mengikuti nomor absen. */
export const pembalapPeserta = (peserta, pilihan) => (pembalapSah(pilihan) ? pilihan : Math.max(0, (peserta?.absen ?? 1) - 1) % PEMBALAP.length);
export const statistik = (k) => KELAS[PEMBALAP[k].kelas];
