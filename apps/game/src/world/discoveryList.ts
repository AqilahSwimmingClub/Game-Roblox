/** Daftar tempat istimewa Jurnal Penjelajah + pencari titik berdiri (tanpa DOM, supaya bisa diuji unit). */
import type { WorldId } from '@eduverse/shared';
import { circleBlocked, type CollisionWorld } from '../engine/collision.js';

export interface Discovery {
  id: string;
  nama: string;
  fakta: string;
  /** Petunjuk di jurnal selama belum ditemukan. */
  petunjuk: string;
  x: number;
  y: number;
  z: number;
}
const d = (id: string, nama: string, x: number, y: number, z: number, petunjuk: string, fakta: string): Discovery => ({ id, nama, x, y, z, petunjuk, fakta });

export const DISCOVERIES: Record<WorldId, Discovery[]> = {
  kota: [
    d('menara-jam', 'Puncak Menara Jam', -2, 54, -2, 'Naiki tangga kuning di dalam menara Alun-alun.', 'Satu jam terdiri dari 60 menit, dan satu menit terdiri dari 60 detik.'),
    d('jembatan', 'Jembatan Pelangi', 3, 0, -465, 'Seberangi sungai di utara kota.', 'Pelangi muncul saat cahaya matahari dibiaskan dan dipantulkan oleh butiran air hujan.'),
    d('air-mancur', 'Air Mancur Taman', 396, 0, -46, 'Dengarkan gemericik air di Taman Kota, sebelah timur.', 'Air selalu mengalir dari tempat tinggi ke tempat rendah karena gravitasi Bumi.'),
    d('stadion', 'Lapangan Stadion Mini', 426, 0.1, -218, 'Cari lapangan hijau bergaris putih.', 'Satu tim sepak bola terdiri dari 11 pemain di lapangan.'),
    d('perpustakaan', 'Halaman Perpustakaan', 180, 0, -290, 'Gedung tumpukan buku di utara.', 'Membaca setiap hari menambah kosakata dan melatih daya ingat.'),
    d('bukit', 'Bukit Pemandangan', -182, 16, -334, 'Tempat tinggi di barat laut kota.', 'Semakin tinggi suatu tempat, umumnya semakin dingin suhunya.'),
    d('bandara', 'Landasan Bandara', 900, 0, 40, 'Jauh di timur, tempat pesawat lepas landas.', 'Sayap pesawat menghasilkan gaya angkat ketika udara mengalir melewatinya.'),
    d('pulau-langit', 'Pulau Langit', -860, 150, -380, 'Terbang setinggi mungkin di barat, atau cari lubang dimensi rahasia.', 'Awan terbentuk dari uap air yang mendingin menjadi butiran air yang sangat kecil.'),
  ],
  hutan: [
    d('pohon-purba', 'Puncak Pohon Purba', -208, 22.5, -128, 'Lompati tangga jamur di pohon terbesar rimba.', 'Umur sebuah pohon dapat diperkirakan dari jumlah lingkaran tahun di batangnya.'),
    d('air-terjun', 'Air Terjun Pelangi', -218, 13, 248, 'Naiki tebing batu di tepi barat danau.', 'Aliran air dapat memutar turbin untuk menghasilkan listrik (PLTA).'),
    d('gua', 'Jantung Gua Kristal', 170, 0, 226, 'Masuklah ke gua di tenggara.', 'Stalaktit menggantung di langit-langit gua, sedangkan stalagmit tumbuh dari lantainya.'),
    d('desa-pohon', 'Rumah Pohon Tertinggi', 237, 6, -13, 'Susuri jembatan gantung sampai ujung.', 'Hutan menyerap karbon dioksida dan menghasilkan oksigen.'),
    d('teratai', 'Dermaga Teratai', -121, 0.25, 240, 'Dermaga kecil di Danau Teratai.', 'Daun teratai mengapung karena memiliki rongga-rongga udara.'),
    d('jembatan-kayu', 'Jembatan Kayu Tua', 160, 0.25, 125, 'Jembatan sungai di sebelah timur.', 'Sungai membawa air dari hulu di pegunungan menuju hilir di laut.'),
    d('api-unggun', 'Lingkaran Api Unggun', 0, 0, -243, 'Dekat tenda-tenda ranger.', 'Api memerlukan tiga hal: bahan bakar, oksigen, dan panas.'),
    d('musim-gugur', 'Rimba Jingga', 60, 0, 275, 'Hutan berdaun jingga di seberang sungai.', 'Daun berubah warna saat klorofil, zat hijau daunnya, berkurang.'),
  ],
  laut: [
    d('istana', 'Istana Karang', 75, -13, -79, 'Menyelam di antara Pelabuhan dan Mercusuar.', 'Terumbu karang dibangun oleh hewan-hewan kecil bernama polip.'),
    d('kapal-karam', 'Bangkai Kapal Karam', -124, -14, -92, 'Di dasar laut sebelah barat pelabuhan.', 'Benda mengapung jika massa jenisnya lebih kecil daripada air.'),
    d('palung', 'Gua Palung Biru', 0, -14, 217, 'Menyelam jauh di selatan pelabuhan… bawa napas panjang!', 'Semakin dalam laut, semakin besar tekanan airnya.'),
    d('mercusuar', 'Kaki Mercusuar', 180, 1, -140, 'Ikuti menara merah putih.', 'Cahaya mercusuar memandu kapal agar tidak menabrak karang.'),
    d('penyu', 'Pantai Penyu', -168, 1, 158, 'Pulau tempat penyu bertelur.', 'Suhu pasir sarang memengaruhi jenis kelamin tukik penyu.'),
    d('kelapa', 'Pulau Kelapa', -180, 1, -180, 'Pulau kecil yang penuh pohon kelapa.', 'Buah kelapa dapat mengapung di laut dan tumbuh di pulau lain.'),
    d('dermaga', 'Ujung Dermaga', 0, 0.8, -68, 'Berjalanlah sampai ujung dermaga kayu.', 'Air laut terasa asin karena mengandung garam mineral terlarut.'),
    d('taman-karang', 'Taman Terumbu Karang', 140, -14, 140, 'Karang warna-warni di tenggara peta.', 'Indonesia berada di Segitiga Terumbu Karang, pusat keanekaragaman hayati laut dunia.'),
  ],
  angkasa: [
    d('kebun', 'Kebun Antariksa', 72, 0.1, -122, 'Rumah kaca hijau dekat stasiun.', 'Astronaut pernah menanam dan memakan selada di Stasiun Luar Angkasa Internasional.'),
    d('observatorium', 'Observatorium Bintang', 70, 32, 68, 'Lompati sabuk asteroid sampai ke atas.', 'Cahaya Matahari memerlukan sekitar 8 menit untuk sampai ke Bumi.'),
    d('kawah', 'Dasar Kawah Bulan', -170, 0, -48, 'Di tengah kawah terbesar.', 'Kawah Bulan terbentuk akibat tumbukan meteorit.'),
    d('roket', 'Landasan Roket', 156, 0.3, -28, 'Dekat roket setinggi gedung.', 'Roket melaju karena gas panas disemburkan ke arah berlawanan.'),
    d('saturnus', 'Model Saturnus', 164, 0, 224, 'Di Taman Planet, cari yang bercincin.', 'Cincin Saturnus sebagian besar terdiri dari bongkahan es dan batu.'),
    d('meteor', 'Lembah Meteor', -200, 0, 222, 'Batu berkilau di barat daya peta.', 'Meteor yang terlihat menyala di langit sering disebut bintang jatuh.'),
    d('atap-stasiun', 'Atap Stasiun', 6, 10.3, -232, 'Naik tangga sampai atap stasiun.', 'Stasiun Luar Angkasa Internasional mengelilingi Bumi kira-kira setiap 90 menit.'),
    d('batu-pertama', 'Batu Melayang Pertama', -100, 3, 90, 'Awal jalan menuju observatorium.', 'Sebagian besar asteroid berada di antara orbit Mars dan Jupiter.'),
  ],
};

/** Titik berdiri bebas terdekat dari koordinat yang diinginkan (ada lantai, tidak di dalam benda). */
export function settle(c: CollisionWorld, p: { x: number; y: number; z: number }): { x: number; y: number; z: number } | null {
  for (let r = 0; r <= 14; r += 0.7) {
    const n = Math.max(1, Math.round(r * 5));
    for (let i = 0; i < n; i++) {
      const x = p.x + Math.cos((i / n) * 6.2832) * r;
      const z = p.z + Math.sin((i / n) * 6.2832) * r;
      let y = -Infinity;
      for (const a of c.query(x - 0.1, x + 0.1, z - 0.1, z + 0.1, [])) if (x > a.x0 && x < a.x1 && z > a.z0 && z < a.z1 && a.y1 > y && a.y1 <= p.y + 1.3) y = a.y1;
      if (y < p.y - 2.5) continue;
      if (!circleBlocked(c, x, z, 0.55, y + 0.05, y + 2)) return { x, y, z };
    }
  }
  return null;
}
