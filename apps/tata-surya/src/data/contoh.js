/** Soal contoh untuk Mode Demo: tiga soal per planet. */
const s = (id, teks, opsi, kunci, pembahasan, poin = 10) => ({ id, tipe: 'pg', teks, bacaan: '', opsi, kunci, pembahasan, poin });
export const SOAL_CONTOH = [
  s('1', 'Bulan adalah satelit alami dari planet …', ['Mars', 'Bumi', 'Venus', 'Jupiter'], 'B', 'Bulan mengelilingi Bumi, jadi disebut satelit alami Bumi.'),
  s('2', 'Mengapa langit di Bulan selalu tampak hitam?', ['Karena Bulan tidak punya udara', 'Karena Matahari tidak bersinar', 'Karena Bulan tertutup awan', 'Karena Bulan sangat panas'], 'A', 'Tanpa udara, cahaya Matahari tidak dihamburkan sehingga langitnya hitam.'),
  s('3', 'Cahaya Bulan yang kita lihat berasal dari …', ['Bulan itu sendiri', 'Bintang-bintang', 'Pantulan cahaya Matahari', 'Lampu di Bumi'], 'C', 'Bulan memantulkan cahaya Matahari.'),
  s('4', 'Mars disebut Planet Merah karena …', ['Sangat panas', 'Tanahnya mengandung besi berkarat', 'Banyak gunung api menyala', 'Dekat dengan Matahari'], 'B', 'Karat besi di tanahnya membuat Mars tampak merah.'),
  s('5', 'Urutan planet dari Matahari yang benar adalah …', ['Venus, Merkurius, Bumi, Mars', 'Merkurius, Venus, Bumi, Mars', 'Merkurius, Bumi, Venus, Mars', 'Bumi, Venus, Merkurius, Mars'], 'B', 'Merkurius paling dekat, lalu Venus, Bumi, dan Mars.', 15),
  s('6', 'Sebuah rover menempuh 12 km setiap hari. Berapa jauhnya setelah 7 hari?', ['74 km', '82 km', '84 km', '94 km'], 'C', '12 × 7 = 84 km.'),
  s('7', 'Planet terbesar di Tata Surya adalah …', ['Saturnus', 'Bumi', 'Neptunus', 'Jupiter'], 'D', 'Jupiter paling besar, garis tengahnya sekitar 11 kali Bumi.'),
  s('8', 'Bintik Merah Raksasa di Jupiter adalah …', ['Gunung api', 'Badai yang sangat besar', 'Lautan merah', 'Kawah'], 'B', 'Bintik itu adalah badai yang sudah berlangsung ratusan tahun.'),
  s('9', 'Gerak planet mengelilingi Matahari disebut …', ['Rotasi', 'Gerhana', 'Revolusi', 'Gravitasi'], 'C', 'Revolusi = mengelilingi Matahari. Rotasi = berputar pada porosnya.', 15),
  s('10', 'Cincin Saturnus tersusun dari …', ['Es dan batu', 'Api', 'Awan air', 'Logam emas'], 'A', 'Cincinnya terdiri dari miliaran potongan es dan batu.'),
  s('11', 'Pusat Tata Surya kita adalah …', ['Bumi', 'Bulan', 'Matahari', 'Jupiter'], 'C', 'Semua planet mengelilingi Matahari.'),
  s('12', 'Gaya yang membuat planet tetap mengelilingi Matahari adalah …', ['Gaya gesek', 'Gaya magnet', 'Gaya otot', 'Gaya gravitasi'], 'D', 'Gravitasi Matahari menarik planet sehingga tetap pada jalurnya.', 20),
];
