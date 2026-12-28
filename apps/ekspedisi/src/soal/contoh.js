/** Soal contoh untuk Mode Demo dan templat unduhan. */
const s = (id, zona, teks, opsi, kunci, pembahasan, poin = 10) => ({ id, tipe: 'pg', teks, bacaan: '', opsi, kunci, pembahasan, poin, zona });
export const SOAL_CONTOH = [
  s('1', 'pantai', 'Hewan laut yang bernapas dengan paru-paru adalah …', ['Ikan tongkol', 'Lumba-lumba', 'Kepiting', 'Cumi-cumi'], 'B', 'Lumba-lumba adalah mamalia, jadi bernapas dengan paru-paru.'),
  s('2', 'pantai', 'Bagian pohon kelapa yang diolah menjadi santan adalah …', ['Daunnya', 'Batangnya', 'Daging buahnya', 'Akarnya'], 'C', 'Santan dibuat dari daging buah kelapa yang diparut dan diperas.'),
  s('3', 'pantai', 'Satu perahu memuat 6 orang. Berapa perahu untuk 42 orang?', ['6 perahu', '7 perahu', '8 perahu', '9 perahu'], 'B', '42 : 6 = 7 perahu.'),
  s('4', 'hutan', 'Tumbuhan membuat makanannya sendiri melalui proses …', ['Fotosintesis', 'Pernapasan', 'Penguapan', 'Penyerbukan'], 'A', 'Fotosintesis memakai cahaya matahari, air, dan karbon dioksida.'),
  s('5', 'hutan', 'Hewan berikut yang termasuk pemakan tumbuhan adalah …', ['Harimau', 'Elang', 'Rusa', 'Ular'], 'C', 'Rusa makan rumput dan daun, jadi termasuk herbivora.'),
  s('6', 'hutan', 'Sikap yang baik saat menjelajah hutan adalah …', ['Memetik semua bunga', 'Membuang sampah di sungai', 'Berteriak pada hewan', 'Membawa pulang sampah sendiri'], 'D', 'Dengan membawa pulang sampah, hutan tetap bersih.', 15),
  s('7', 'sungai', 'Air sungai mengalir dari …', ['Laut ke gunung', 'Tempat tinggi ke tempat rendah', 'Tempat rendah ke tempat tinggi', 'Muara ke hulu'], 'B', 'Air selalu mengalir ke tempat yang lebih rendah.'),
  s('8', 'sungai', 'Jembatan panjangnya 18 m. Papan dipasang setiap 2 m, termasuk di kedua ujung. Berapa banyak papannya?', ['8 papan', '9 papan', '10 papan', '11 papan'], 'C', '18 : 2 = 9 jarak, jadi papannya 9 + 1 = 10.', 20),
  s('9', 'candi', 'Candi Buddha terbesar di Indonesia adalah …', ['Candi Prambanan', 'Candi Borobudur', 'Candi Mendut', 'Candi Dieng'], 'B', 'Candi Borobudur berada di Magelang, Jawa Tengah.'),
  s('10', 'candi', 'Batu yang runcing menggantung di langit-langit gua disebut …', ['Stalagmit', 'Kristal', 'Stalaktit', 'Karang'], 'C', 'Stalaktit menggantung di atas, stalagmit tumbuh dari bawah.', 15),
];
