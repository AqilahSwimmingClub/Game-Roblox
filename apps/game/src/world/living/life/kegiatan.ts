/**
 * Jadwal kegiatan warga di keempat dunia. Mengikuti jam dunia (sama untuk satu kelas): pagi senam & berangkat sekolah,
 * siang bekerja & berbelanja, sore bermain, malam berkumpul. Lokasi dicari di tanah kosong terdekat saat dunia dimuat.
 */
import type { WorldId } from '@eduverse/shared';
import { baris, benda, bolakBalik, bulat, gabung, geser, hewan, kejar, kerja, layangan, letak, lingkar, lompatTali, mainBola, raket, type Buat } from './adegan.js';

type Jam = [number, number];
const PAGI: Jam = [0, 0.16];
const SIANG: Jam = [0.16, 0.42];
const SORE: Jam = [0.42, 0.6];
const MALAM: Jam = [0.6, 1];

export interface Ikut {
  /** Tulisan tombol, mis. "Ikut Senam". */
  label: string;
  /** Nomor emote kegiatan (lihat GAYA_EMOTE). */
  emote: number;
  selesai: string;
  /** Tempat siswa ikut serta, relatif terhadap adegan. */
  di: [number, number];
}
export interface Kegiatan {
  id: string;
  x: number;
  z: number;
  y?: number;
  ry?: number;
  /** Jari-jari tanah kosong yang dibutuhkan (0 = pasang tepat di titiknya). */
  r: number;
  jam?: Jam[];
  buat: Buat;
  kata: string[];
  ikut?: Ikut;
}

const SD = { sd: true };
const ANAK = { anak: true };

/** Umbul-umbul segitiga warna-warni. */
const umbul = benda((p, k, t) => {
  for (const s of [-1, 1]) letak(p, k, s * 3, 1.6, 5, 0.12, 3.2, 0.12, 0xf4f8ff);
  for (let i = 0; i < 9; i++) {
    const u = (i - 4) / 4;
    letak(p, k, u * 2.7, 2.7 + u * u * 0.35, 5, 0.4, 0.4, 0.04, [0xe74c3c, 0xffc93c, 0x3ba7ff, 0x2fbf71][i % 4]!, Math.sin(t * 3 + i) * 0.25, 0, Math.PI / 4);
  }
});
const bendera = (x: number, z: number, tinggi = 6) => benda((p, c, t) => {
  letak(p, c, x, tinggi / 2, z, 0.12, tinggi, 0.12, 0xe2e8f0);
  for (let i = 0; i < 4; i++) {
    const g = Math.sin(t * 4 - i * 0.9) * 0.1 * i;
    letak(p, c, x + 0.3 + i * 0.4, tinggi - 0.32, z + g, 0.42, 0.42, 0.04, 0xe3342f);
    letak(p, c, x + 0.3 + i * 0.4, tinggi - 0.74, z + g, 0.42, 0.42, 0.04, 0xffffff);
  }
});
const tikar = (c: number, w = 3.6) => benda((p, k) => {
  letak(p, k, 0, 0.04, 0, w, 0.06, w, c);
  letak(p, k, 0, 0.05, 0, w * 0.7, 0.07, w * 0.7, 0xffffff);
  letak(p, k, 0.3, 0.25, 0.2, 0.7, 0.4, 0.5, 0xc98a4b);
  bulat(p, k, -0.4, 0.2, 0.1, 0.16, 0xff6b6b);
  bulat(p, k, -0.2, 0.2, -0.35, 0.16, 0xffd93d);
});
const api = benda((p, c, t) => {
  for (let i = 0; i < 4; i++) letak(p, c, 0, 0.15, 0, 1.3, 0.18, 0.18, 0x7a4e2d, 0, (i * Math.PI) / 4);
  for (let i = 0; i < 6; i++) {
    const u = (t * 1.1 + i / 6) % 1;
    bulat(p, c, Math.sin(i * 2.4 + t) * 0.22, 0.3 + u * 1.5, Math.cos(i * 2.4) * 0.22, 0.3 * (1 - u) + 0.03, u < 0.45 ? 0xffd23f : 0xff6b2c);
  }
});
const jemuran = benda((p, c, t) => {
  for (const s of [-1, 1]) letak(p, c, s * 3, 1.1, 0, 0.12, 2.2, 0.12, 0x7c5c3b);
  letak(p, c, 0, 2.1, 0, 6, 0.04, 0.04, 0xffffff);
  [0xe74c3c, 0xffffff, 0x3ba7ff, 0xffc93c, 0x8b5cf6].forEach((w, i) => letak(p, c, -2.3 + i * 1.15, 1.62, Math.sin(t * 2 + i) * 0.1, 0.8, 0.95, 0.05, w, Math.sin(t * 2 + i) * 0.16));
});
const kebunSayur = benda((p, c) => {
  for (let i = 0; i < 3; i++) {
    letak(p, c, (i - 1) * 2, 0.1, 1.2, 1.2, 0.2, 5, 0x7a5230);
    for (let n = 0; n < 5; n++) bulat(p, c, (i - 1) * 2, 0.34, -0.8 + n, 0.24, [0x43c97f, 0x2fbf71, 0x8fd14f][i]!);
  }
});
const layarTancap = benda((p, c, t) => {
  for (const s of [-1, 1]) letak(p, c, s * 3.4, 2.2, 6, 0.16, 4.4, 0.16, 0x596273);
  letak(p, c, 0, 2.9, 6, 6.6, 3.2, 0.1, 0xf4f8ff);
  // film sederhana: perahu di laut saat matahari terbit
  letak(p, c, 0, 2.1, 5.93, 6.4, 1.4, 0.04, 0x37b6e6);
  bulat(p, c, 1.6, 3.2 + Math.sin(t * 0.2) * 0.5, 5.95, 0.5, 0xffc93c);
  const x = ((t * 0.4) % 5) - 2.5;
  letak(p, c, x, 2.85 + Math.sin(t * 2) * 0.06, 5.88, 1.2, 0.3, 0.05, 0xe74c3c);
  letak(p, c, x, 3.4, 5.88, 0.7, 0.8, 0.04, 0xff8a3d);
});
const motorRusak = (c: number) => benda((p, k) => {
  letak(p, k, 0, 0.62, 0, 0.42, 0.4, 1.3, c);
  letak(p, k, 0, 0.95, -0.35, 0.4, 0.14, 0.8, 0x20252f);
  letak(p, k, 0, 1.15, 0.6, 0.8, 0.07, 0.07, 0x20252f);
  for (const s of [-1, 1]) letak(p, k, 0, 0.34, s * 0.78, 0.16, 0.66, 0.66, 0x23262d, 0.78);
  letak(p, k, 1.4, 0.25, 0.4, 0.8, 0.5, 0.45, 0xe74c3c);
});
const tembokBata = benda((p, c) => {
  for (let y = 0; y < 4; y++) for (let i = 0; i < 6 - (y === 3 ? 3 : 0); i++) letak(p, c, -2.4 + i * 0.86 + (y % 2) * 0.4, 0.2 + y * 0.4, 1.3, 0.8, 0.36, 0.4, y % 2 ? 0xd9694a : 0xc8583b);
  for (let i = 0; i < 5; i++) letak(p, c, 3.2, 0.2 + i * 0.12, -0.6 + (i % 2) * 0.2, 0.8, 0.12, 0.4, 0xc8583b, 0, i);
});
const engklek = benda((p, c) => {
  for (let i = 0; i < 6; i++) for (const s of i % 2 ? [-0.5, 0.5] : [0]) letak(p, c, s, 0.05, i * 0.95 - 2.4, 0.86, 0.04, 0.86, [0xffc93c, 0x3ba7ff, 0xe86fa8][i % 3]!);
});
const orangTua = [{ baju: 0x8b5cf6 }, { baju: 0x1fb6d9 }, ANAK, ANAK, ANAK];

const KOTA: Kegiatan[] = [
  // ── Alun-alun (tempat semua siswa mulai) ──
  { id: 'senam', x: 11, z: 12, r: 4.6, jam: [PAGI], buat: gabung(baris({ n: 9, kolom: 3, g: 'senam', pemimpin: 'senam', rupaPemimpin: { baju: 0xff8a3d } }), umbul), kata: ['Satu, dua, tiga, empat!', 'Badan sehat, pikiran segar!', 'Ayo ikut senam pagi!'], ikut: { label: 'Ikut Senam', emote: 6, selesai: 'Badanmu segar setelah senam bersama warga!', di: [3.8, -1] } },
  { id: 'bola', x: 13, z: 11, r: 6.4, jam: [SIANG, SORE], buat: mainBola({ n: 6, r: 6, gawang: true }), kata: ['Oper ke sini!', 'Goool!', 'Ayo, kejar bolanya!', 'Main bareng yuk!'], ikut: { label: 'Ikut Main Bola', emote: 12, selesai: 'Tendanganmu hebat! Teman-teman senang bermain denganmu.', di: [-6, 0] } },
  { id: 'layartancap', x: 12, z: 11, ry: Math.PI, r: 5.5, jam: [MALAM], buat: gabung(layarTancap, geser(0, 1, 0, baris({ n: 9, kolom: 3, jarak: 1.7, g: 'tepuk', rupa: ANAK })), geser(5, 1.5, -0.6, kerja([{ x: 0, z: 0, g: 'layani', rupa: { baju: 0xe74c3c } }]))), kata: ['Filmnya seru sekali!', 'Ssst… kapalnya mau berlabuh.', 'Duduk sini, nonton bareng!'], ikut: { label: 'Ikut Menonton', emote: 11, selesai: 'Seru menonton layar tancap bersama tetangga!', di: [-4, 1] } },
  { id: 'sapu', x: -5, z: 13, r: 3, jam: [PAGI, SIANG, SORE], buat: kerja([{ x: -1.5, z: 0, g: 'sapu', alat: 'sapu', geser: 2, rupa: { baju: 0xff8a3d, caping: true } }, { x: 2, z: 1.6, g: 'sapu', alat: 'sapu', geser: 1.6, h: 2.6, rupa: { baju: 0xff8a3d, topi: 0xffc93c } }]), kata: ['Alun-alun bersih, hati senang!', 'Buang sampah di tempatnya ya.', 'Terima kasih sudah menjaga kebersihan.'], ikut: { label: 'Bantu Menyapu', emote: 7, selesai: 'Alun-alun jadi bersih berkat bantuanmu!', di: [0, -1.6] } },
  { id: 'kejar', x: 2, z: -24, r: 7, jam: [PAGI, SIANG, SORE], buat: kejar({ n: 6, r: 7 }), kata: ['Kamu yang jaga!', 'Hahaha, tidak kena!', 'Lari, lari!', 'Curang, kamu cepat sekali!'] },
  { id: 'piknik', x: -12, z: 14, r: 3.4, jam: [PAGI, SIANG, SORE], buat: gabung(tikar(0xe74c3c), lingkar({ n: 5, r: 1.9, g: ['makan', 'ngobrol', 'makan', 'tepuk', 'makan'], duduk: 0, alat: ['piring'], rupa: orangTua })), kata: ['Ayo makan dulu, Nak.', 'Nasinya masih hangat.', 'Enaknya makan bersama keluarga!', 'Mau cicip? Sini duduk.'], ikut: { label: 'Makan Bersama', emote: 10, selesai: 'Kenyang! Terima kasih, keluarga baik hati.', di: [2.6, 1.4] } },
  { id: 'gitar', x: -12, z: 14, r: 3.4, jam: [MALAM], buat: gabung(tikar(0x3ba7ff), lingkar({ n: 5, r: 2, g: ['gitar', 'tepuk', 'tepuk', 'tepuk', 'ngobrol'], duduk: 0, alat: [undefined as never] })), kata: ['♪ Naik, naik ke puncak gunung… ♪', '♪ Tinggi, tinggi sekali… ♪', 'Nyanyi bareng yuk!'], ikut: { label: 'Ikut Bernyanyi', emote: 11, selesai: 'Suaramu merdu! Semua warga bertepuk tangan.', di: [2.6, 1.4] } },
  { id: 'layangan', x: -30, z: -28, r: 5, jam: [SIANG, SORE], buat: layangan({ n: 3 }), kata: ['Anginnya kencang, ulur talinya!', 'Lihat, layanganku paling tinggi!', 'Awas putus!'] },
  { id: 'anjing', x: 0, z: 10, r: 2.5, buat: bolakBalik({ n: 3, titik: [[-9, 0], [0, 1.5], [9, 0], [0, 3]], henti: ['lambai', null, 'ngobrol', null], anjing: true }), kata: ['Bruno, jangan lari-lari!', 'Guk! Guk!', 'Selamat pagi, Tetangga!'] },
  { id: 'foto', x: 9, z: 9, r: 2, jam: [SIANG, SORE], ry: Math.PI, buat: kerja([{ x: 0, z: -1.8, g: 'foto', alat: 'kamera', rupa: { topi: 0xffc93c } }, { x: -0.7, z: 1.6, h: Math.PI, g: 'lambai' }, { x: 0.6, z: 1.6, h: Math.PI, g: 'sorak', rupa: ANAK }]), kata: ['Satu, dua, senyum!', 'Cekrek! Bagus sekali.', 'Foto bareng Menara Kota!'] },
  // ── Sekolah ──
  { id: 'upacara', x: 122, z: -112, r: 7, jam: [PAGI], buat: gabung(bendera(0, 5.5), baris({ n: 12, kolom: 4, jarak: 1.7, g: 'hormat', pemimpin: 'hormat', rupa: SD, rupaPemimpin: { baju: 0xc9a46a, celana: 0x7c5c3b } })), kata: ['Hormat, grak!', 'Indonesia Raya, merdeka, merdeka…', 'Tegak, grak!'] },
  { id: 'lompattali', x: 122, z: -112, r: 4, jam: [SIANG, SORE], buat: lompatTali(SD), kata: ['Satu, dua, tiga… lompat!', 'Giliranku setelah ini!', 'Yang kena tali gantian!'], ikut: { label: 'Ikut Lompat Tali', emote: 6, selesai: 'Lompatanmu lincah sekali!', di: [3, 3] } },
  { id: 'berangkat', x: 75, z: -84, r: 2, jam: [PAGI, SORE], buat: bolakBalik({ n: 6, laju: 1.7, titik: [[-16, 0], [20, 0], [20, 2], [-16, 2]], henti: [null, 'lambai', null, 'lambai'], lama: 2, bawa: ['tas'], rupa: [SD, SD, { baju: 0x8b5cf6 }] }), kata: ['Ayo cepat, nanti terlambat!', 'Dadah, Ibu!', 'PR-mu sudah selesai?', 'Hari ini pelajaran olahraga!'] },
  { id: 'engklek', x: 96, z: -128, r: 3.5, jam: [SIANG], buat: gabung(engklek, bolakBalik({ n: 2, laju: 1.1, titik: [[0, -3], [0, 3], [2.4, 3], [2.4, -3]], henti: ['tepuk', null, null, null], lama: 2, jalan: 'lompat', rupa: [SD] })), kata: ['Jangan injak garis!', 'Hop, hop, hop!'] },
  // ── Pasar ──
  { id: 'kuli', x: -108, z: -78, r: 3, jam: [PAGI, SIANG, SORE], buat: bolakBalik({ n: 4, titik: [[-7, 0], [8, 0]], henti: ['jongkok', 'layani'], lama: 3, bawa: ['peti', null], rupa: [{ caping: true }, { topi: 0x3ba7ff }] }), kata: ['Permisi, barang berat!', 'Sayur segar baru datang!', 'Awas, awas, numpang lewat!'] },
  { id: 'belanja', x: -78, z: -112, r: 3, jam: [PAGI, SIANG, SORE], buat: bolakBalik({ n: 5, titik: [[-9, -1], [0, 2], [9, 0], [0, -3]], henti: ['ngobrol', null, 'ngobrol', null], lama: 4, bawa: ['belanja'] }), kata: ['Cabainya sekilo berapa, Bu?', 'Boleh kurang sedikit?', 'Hari ini mau masak sayur asem.'] },
  // ── Perpustakaan & museum ──
  { id: 'dongeng', x: 172, z: -285, r: 3.4, jam: [PAGI, SIANG, SORE], buat: gabung(tikar(0x2fbf71, 4), lingkar({ n: 6, r: 2.2, g: ['baca', 'tepuk', 'diam', 'tepuk', 'baca', 'diam'], duduk: 0, alat: ['buku', undefined as never, undefined as never, undefined as never, 'buku', undefined as never], rupa: [{ baju: 0xe86fa8 }, ANAK, ANAK, ANAK, ANAK, ANAK] })), kata: ['Pada zaman dahulu kala…', 'Lalu si Kancil melompat!', 'Ceritanya seru, lagi dong, Kak!'], ikut: { label: 'Baca Bersama', emote: 14, selesai: 'Kamu membaca satu cerita bersama teman-teman!', di: [2.8, 1.6] } },
  { id: 'tukang', x: 176, z: 104, r: 4, jam: [PAGI, SIANG, SORE], buat: gabung(tembokBata, kerja([{ x: -1.8, z: 0.3, g: 'palu', alat: 'palu', rupa: { topi: 0xffc93c, baju: 0xff8a3d } }, { x: 1, z: 0.3, g: 'palu', alat: 'palu', rupa: { topi: 0xffc93c } }]), geser(0, -1.5, 0, bolakBalik({ n: 2, titik: [[3, 0], [-3, 0]], henti: ['jongkok', 'layani'], lama: 3, bawa: ['peti', null], rupa: [{ topi: 0xffc93c }] }))), kata: ['Bata lagi, Bang!', 'Pelan-pelan, yang penting kuat.', 'Hati-hati, pakai helm ya.'], ikut: { label: 'Bantu Tukang', emote: 13, selesai: 'Temboknya makin tinggi berkat bantuanmu!', di: [-3.4, 0.4] } },
  // ── Taman ──
  { id: 'joging', x: 330, z: -60, r: 6, jam: [PAGI, SORE], buat: bolakBalik({ n: 5, laju: 3, jalan: 'lari', titik: [[-9, -5], [9, -5], [9, 5], [-9, 5]] }), kata: ['Satu putaran lagi!', 'Huh, hah… sehat!', 'Jangan lupa minum air.'] },
  { id: 'siram', x: 350, z: 10, r: 3.5, jam: [PAGI, SORE], buat: gabung(kebunSayur, kerja([{ x: -1, z: -2.6, g: 'siram', alat: 'siram', geser: 1.6, rupa: { caping: true } }, { x: 3.4, z: 1, h: -1.5, g: 'cangkul', alat: 'cangkul', rupa: { caping: true } }])), kata: ['Tanaman juga butuh minum.', 'Sebentar lagi panen!', 'Tumbuh subur ya, sawi.'], ikut: { label: 'Siram Tanaman', emote: 8, selesai: 'Tanaman jadi segar setelah kamu siram!', di: [-3.4, -2] } },
  { id: 'badminton', x: 306, z: -30, r: 4.6, jam: [PAGI, SIANG, SORE], buat: raket({ pasangan: 2 }), kata: ['Smes!', 'Masuk! Satu kosong.', 'Bagus, kembalikan!'] },
  // ── Perumahan & terminal ──
  { id: 'jemur', x: -385, z: 22, r: 3.6, jam: [PAGI, SIANG], buat: gabung(jemuran, kerja([{ x: -1, z: -1, g: 'pukul', rupa: { baju: 0xe86fa8 } }, { x: 1.8, z: -1.2, g: 'jongkok' }, { x: 3.4, z: -2, h: -1, g: 'ngobrol' }])), kata: ['Mumpung panas, jemur dulu.', 'Hari ini cerah ya, Bu.', 'Semoga tidak hujan.'] },
  { id: 'kerjabakti', x: -330, z: -150, r: 5, jam: [PAGI, SIANG], buat: kerja([{ x: -3, z: 0, g: 'sapu', alat: 'sapu', geser: 1.5 }, { x: 0, z: 2, g: 'cangkul', alat: 'cangkul' }, { x: 3, z: 0, g: 'sapu', alat: 'sapu', geser: 1.5, rupa: ANAK }, { x: 1, z: -2.4, g: 'layani' }]), kata: ['Gotong royong membuat ringan!', 'Selokannya sudah bersih.', 'Istirahat dulu, ada teh hangat.'], ikut: { label: 'Ikut Kerja Bakti', emote: 7, selesai: 'Kampung bersih karena kita gotong royong!', di: [-1, -2] } },
  { id: 'bengkel', x: -132, z: 96, r: 3.4, jam: [PAGI, SIANG, SORE], buat: gabung(motorRusak(0x3ba7ff), kerja([{ x: 1.1, z: 0, h: -1.57, g: 'jongkok', rupa: { baju: 0x3ba7ff } }, { x: -1.2, z: 0.3, h: 1.57, g: 'palu', alat: 'palu', rupa: { baju: 0x3ba7ff, topi: 0xe74c3c } }, { x: -2.6, z: -1.6, h: 0.9, g: 'ngobrol' }])), kata: ['Olinya harus diganti, Pak.', 'Sebentar lagi selesai.', 'Kunci nomor sepuluh, tolong.'], ikut: { label: 'Bantu Montir', emote: 13, selesai: 'Motornya menyala lagi. Hebat!', di: [2.4, -1] } },
  { id: 'penumpang', x: -160, z: 128, r: 3, buat: bolakBalik({ n: 5, titik: [[-9, 0], [6, 0], [6, 2.4], [-9, 2.4]], henti: ['ngobrol', 'lambai', null, null], lama: 5, bawa: ['koper', null, 'tas', 'koper'] }), kata: ['Bus ke kampung berangkat jam berapa?', 'Hati-hati di jalan!', 'Akhirnya sampai juga.'] },
  // ── Bandara & kawasan gedung ──
  { id: 'koper', x: 772, z: 84, r: 3, buat: bolakBalik({ n: 6, laju: 1.5, titik: [[-14, 0], [12, 0], [12, 2.4], [-14, 2.4]], henti: ['lambai', 'ngobrol', null, null], lama: 4, bawa: ['koper'] }), kata: ['Pesawatnya sudah siap?', 'Paspor jangan sampai hilang.', 'Selamat berlibur!'] },
  { id: 'kantor', x: -800, z: 24, r: 3, jam: [PAGI, SIANG, SORE], buat: gabung(lingkar({ n: 4, r: 1.3, g: ['ngobrol', 'ngobrol', 'tepuk', 'ngobrol'], rupa: [{ baju: 0xf4f8ff, celana: 0x1e2a4a }] }), geser(0, 4, 0, bolakBalik({ n: 4, laju: 1.8, titik: [[-12, 0], [12, 0], [12, 2], [-12, 2]], bawa: ['koper'], rupa: [{ baju: 0xf4f8ff, celana: 0x1e2a4a }] }))), kata: ['Rapatnya jam sepuluh, ya.', 'Robotnya sudah bisa berjalan!', 'Ide bagus!'] },
];

const HUTAN: Kegiatan[] = [
  { id: 'apiunggun', x: 0, z: -238, r: 0, buat: lingkar({ n: 6, r: 4.5, g: ['gitar', 'tepuk', 'tepuk', 'ngobrol', 'tepuk', 'makan'], duduk: 0.45, rupa: [{ pramuka: true }] }), kata: ['♪ Api unggun sudah menyala… ♪', 'Jagung bakarnya matang!', 'Salam Pramuka!', 'Siapa mau cerita?'], ikut: { label: 'Ikut Bernyanyi', emote: 11, selesai: 'Hangatnya bernyanyi di dekat api unggun!', di: [3.2, 5.6] } },
  { id: 'tenda', x: -32, z: -232, r: 3.6, jam: [PAGI, SIANG, SORE], buat: gabung(benda((p, c) => { for (const s of [-1, 1]) letak(p, c, s * 0.9, 0.9, 1.2, 0.1, 2.3, 3, 0xffc93c, 0, 0, s * 0.72); letak(p, c, 0, 0.05, 1.2, 3, 0.06, 3, 0x8b7355); }), kerja([{ x: -2.4, z: 0.4, h: 1.2, g: 'palu', alat: 'palu', rupa: { pramuka: true } }, { x: 2.4, z: 0.6, h: -1.4, g: 'tarik', rupa: { pramuka: true } }, { x: 0, z: -1.6, g: 'layani', rupa: { pramuka: true } }])), kata: ['Tarik talinya yang kencang!', 'Pasaknya kurang dalam.', 'Tenda kita paling rapi!'], ikut: { label: 'Bantu Pasang Tenda', emote: 13, selesai: 'Tendanya berdiri kokoh. Kerja sama yang bagus!', di: [-2.6, -1.6] } },
  { id: 'pramuka', x: 40, z: -205, ry: Math.PI, r: 5, jam: [PAGI, SIANG, SORE], buat: baris({ n: 8, kolom: 4, jarak: 1.6, g: 'jalan', pemimpin: 'atur', rupa: { pramuka: true }, rupaPemimpin: { baju: 0xb98a55, celana: 0x6b4527 } }), kata: ['Jalan di tempat, grak!', 'Kiri, kanan, kiri, kanan!', 'Siap, Kak!'] },
  { id: 'kayu', x: -8, z: -196, r: 2.4, buat: bolakBalik({ n: 3, titik: [[-10, -2], [10, 2]], henti: ['jongkok', 'jongkok'], lama: 3, bawa: ['kayu', null], rupa: [{ pramuka: true }, { topi: 0x2fbf71 }] }), kata: ['Kumpulkan ranting yang kering saja.', 'Jangan menebang pohon ya!', 'Cukup untuk api unggun.'] },
  { id: 'tanam', x: 14, z: -150, r: 4, jam: [PAGI, SIANG, SORE], buat: gabung(benda((p, c) => { for (let i = 0; i < 6; i++) { const x = (i % 3) * 2 - 2; const z = floor3(i) * 2 + 0.6; letak(p, c, x, 0.1, z, 0.8, 0.16, 0.8, 0x7a5230); letak(p, c, x, 0.5, z, 0.08, 0.8, 0.08, 0x8b5a3c); bulat(p, c, x, 1, z, 0.34, 0x43c97f); } }), kerja([{ x: -1, z: -1, g: 'cangkul', alat: 'cangkul', rupa: { caping: true } }, { x: 2.6, z: -0.6, h: -0.6, g: 'siram', alat: 'siram', rupa: { pramuka: true } }, { x: -3, z: 1, h: 1.5, g: 'jongkok', rupa: { pramuka: true } }])), kata: ['Satu pohon, seribu manfaat.', 'Tanam yang tegak ya.', 'Hutan harus kita jaga bersama.'], ikut: { label: 'Tanam Pohon', emote: 15, selesai: 'Kamu menanam satu pohon untuk hutan!', di: [0.8, -1.4] } },
  { id: 'panen', x: 26, z: -108, r: 4, jam: [PAGI, SIANG, SORE], buat: gabung(kebunSayur, geser(0, -3, 0, bolakBalik({ n: 3, titik: [[-4, 0], [6, 0]], henti: ['jongkok', 'layani'], lama: 3, bawa: ['peti', null], rupa: [{ caping: true }] }))), kata: ['Panen kita melimpah!', 'Petik yang sudah matang.', 'Bawa ke pasar kota sore ini.'] },
  { id: 'peneliti', x: -90, z: -70, r: 3.6, jam: [PAGI, SIANG, SORE], buat: gabung(kerja([{ x: 0, z: -2.4, g: 'foto', alat: 'kamera', rupa: { topi: 0x2fbf71, baju: 0xc9a46a } }, { x: 1.5, z: -2.8, g: 'baca', alat: 'buku', rupa: { topi: 0x2fbf71 } }]), benda((p, c, t) => { hewan(p, c.x + Math.sin(t * 0.3) * 1.4, c.y, c.z + 2.2, Math.cos(t * 0.3) > 0 ? 1.57 : -1.57, t * 0.5, 0xc98a4b, 1.6); })), kata: ['Ssst… rusanya sedang makan.', 'Catat: sehat dan lincah.', 'Jangan ganggu hewan liar ya.'] },
  { id: 'mancing', x: 12, z: 106, r: 2.4, buat: kerja([{ x: -2, z: 0, g: 'pancing', alat: 'pancing', rupa: { caping: true } }, { x: 0.6, z: 0, g: 'pancing', alat: 'pancing', rupa: ANAK }]), kata: ['Sabar, sebentar lagi dimakan.', 'Dapat! Besar sekali!', 'Yang kecil kita lepas lagi.'], ikut: { label: 'Ikut Memancing', emote: 9, selesai: 'Kamu dapat ikan! Yang kecil kamu lepaskan lagi.', di: [3, 0] } },
  { id: 'mancingdanau', x: -112, z: 214, ry: -1.57, r: 2.4, buat: kerja([{ x: -1.6, z: 0, g: 'pancing', alat: 'pancing' }, { x: 1.2, z: 0, g: 'pancing', alat: 'pancing', rupa: { caping: true } }]), kata: ['Air danaunya jernih.', 'Umpannya habis lagi!'], ikut: { label: 'Ikut Memancing', emote: 9, selesai: 'Seekor ikan nila tertangkap!', di: [3.2, 0] } },
  { id: 'mainhutan', x: 160, z: -80, r: 5, jam: [PAGI, SIANG, SORE], buat: kejar({ n: 5, r: 5 }), kata: ['Main petak umpet yuk!', 'Tidak kena, wek!'] },
];
function floor3(i: number) {
  return Math.floor(i / 3);
}

const TL = 1; // tinggi permukaan pulau
const LAUT: Kegiatan[] = [
  { id: 'jala', x: -4, z: -37, y: TL, ry: Math.PI, r: 2.6, buat: gabung(kerja([{ x: -1.5, z: 0, g: 'tarik', rupa: { caping: true } }, { x: 0, z: -0.8, g: 'tarik', rupa: { baju: 0x3ba7ff } }, { x: 1.5, z: 0, g: 'tarik', rupa: { caping: true } }]), benda((p, c, t) => { const u = Math.sin(t * 2) * 0.25; for (let i = 0; i < 5; i++) letak(p, c, -1.6 + i * 0.8, 0.75 - 0.2 * Math.abs(i - 2), 1.6 + u, 0.05, 0.05, 2.6, 0xf4f8ff, 0.35); for (let i = 0; i < 4; i++) letak(p, c, 0, 0.7 - i * 0.22, 0.7 + i * 0.6 + u, 3.4, 0.05, 0.05, 0xf4f8ff); for (let i = 0; i < 5; i++) letak(p, c, -1 + i * 0.5, 0.2 + Math.abs(Math.sin(t * 6 + i)) * 0.25, 2.4 + u, 0.16, 0.2, 0.42, [0xffa94d, 0x8fd0ff, 0xe2e8f0][i % 3]!, 0, i); })), kata: ['Tarik… satu, dua, tiga!', 'Ikannya banyak hari ini!', 'Yang kecil kita kembalikan ke laut.'], ikut: { label: 'Bantu Menarik Jala', emote: 9, selesai: 'Jalanya penuh ikan. Nelayan berterima kasih!', di: [3, -0.4] } },
  { id: 'istanapasir', x: 20, z: -31, y: TL, r: 2.6, jam: [PAGI, SIANG, SORE], buat: gabung(benda((p, c) => { letak(p, c, 0, 0.35, 0, 1.6, 0.7, 1.6, 0xe8c77e); for (const a of [-1, 1]) for (const b of [-1, 1]) { letak(p, c, a * 0.8, 0.55, b * 0.8, 0.5, 1.1, 0.5, 0xf0d28c); letak(p, c, a * 0.8, 1.2, b * 0.8, 0.3, 0.3, 0.3, 0xe8c77e, 0, 0.78); } letak(p, c, 0, 1.2, 0, 0.6, 1, 0.6, 0xf0d28c); letak(p, c, 0.2, 2, 0, 0.45, 0.28, 0.04, 0xe74c3c); letak(p, c, 0, 1.95, 0, 0.05, 0.6, 0.05, 0x7c5c3b); }), lingkar({ n: 4, r: 1.9, g: ['jongkok', 'jongkok', 'tepuk', 'jongkok'], rupa: [ANAK] })), kata: ['Istananya harus paling tinggi!', 'Tambah pasir di sini.', 'Awas ombaknya datang!'], ikut: { label: 'Bangun Istana Pasir', emote: 15, selesai: 'Istana pasirmu megah sekali!', di: [2.4, -1.4] } },
  { id: 'voli', x: -22, z: -6, y: TL, r: 4.4, buat: raket({ pasangan: 2, voli: true }), kata: ['Oper, oper… smes!', 'Bola masuk!', 'Main satu set lagi!'] },
  { id: 'jemurikan', x: 30, z: 4, y: TL, r: 2.8, jam: [PAGI, SIANG, SORE], buat: gabung(benda((p, c) => { for (const z of [-0.2, 1.4]) { letak(p, c, 0, 0.8, z, 3.6, 0.08, 1, 0xd9b777); for (const s of [-1, 1]) letak(p, c, s * 1.6, 0.4, z, 0.1, 0.8, 0.8, 0x8b5a3c); for (let i = 0; i < 6; i++) letak(p, c, -1.4 + i * 0.56, 0.88, z, 0.2, 0.06, 0.6, i % 2 ? 0xb8c4d6 : 0xd6a15c); } }), kerja([{ x: -1, z: -1.4, g: 'layani', rupa: { caping: true } }, { x: 1.2, z: -1.4, g: 'layani' }])), kata: ['Ikan asin buatan sendiri.', 'Balik ikannya biar kering merata.', 'Mataharinya bagus hari ini.'] },
  { id: 'perahu', x: 10, z: 30, y: TL, r: 3, jam: [PAGI, SIANG, SORE], buat: gabung(benda((p, c) => { letak(p, c, 0, 0.7, 0, 1.5, 0.7, 4, 0x3ba7ff); letak(p, c, 0, 1.08, 0, 1.6, 0.12, 4.1, 0xffffff); letak(p, c, 0, 1.12, 0, 1.1, 0.12, 3.4, 0xb07a45); for (const z of [-1.2, 1.2]) letak(p, c, 0, 0.2, z, 2, 0.35, 0.3, 0x7c5c3b); }), kerja([{ x: 1.8, z: 0.8, h: -1.57, g: 'palu', alat: 'palu' }, { x: -1.9, z: -0.6, h: 1.57, g: 'layani', rupa: { baju: 0xffc93c } }])), kata: ['Lambungnya sudah tidak bocor.', 'Tinggal dicat ulang.', 'Besok kita melaut lagi.'], ikut: { label: 'Bantu Perbaiki Perahu', emote: 13, selesai: 'Perahunya siap berlayar lagi!', di: [2, -1.4] } },
  { id: 'anakpantai', x: 0, z: -4, y: TL, r: 4, jam: [SIANG, SORE], buat: kejar({ n: 5, r: 4.5 }), kata: ['Ombaknya datang, lari!', 'Hahaha, kena kamu!'] },
  { id: 'kelapaunggun', x: 0, z: -4, y: TL, r: 3.6, jam: [MALAM], buat: gabung(api, lingkar({ n: 6, r: 2.8, g: ['gitar', 'tepuk', 'makan', 'tepuk', 'ngobrol', 'tepuk'], duduk: 0 })), kata: ['♪ Nenek moyangku seorang pelaut… ♪', 'Ikan bakarnya sudah matang!', 'Bintangnya banyak sekali.'], ikut: { label: 'Ikut Bernyanyi', emote: 11, selesai: 'Malam di pantai jadi meriah!', di: [2.8, 2.6] } },
  { id: 'penyu', x: -176, z: 146, y: TL, r: 3.4, buat: gabung(kerja([{ x: -1.6, z: -1.6, g: 'jongkok', rupa: { baju: 0x2fbf71 } }, { x: 1.8, z: -1.4, g: 'layani', rupa: { baju: 0x2fbf71 } }, { x: 0.2, z: -2.4, g: 'foto', alat: 'kamera' }]), benda((p, c, t) => { for (let i = 0; i < 5; i++) { const u = ((t * 0.25 + i * 0.9) % 4.5) - 1; const x = -1.8 + i * 0.9; letak(p, c, x, 0.16, u, 0.42, 0.2, 0.5, 0x3d8b4f); letak(p, c, x, 0.16, u + 0.34, 0.16, 0.14, 0.2, 0x8fd14f); for (const s of [-1, 1]) letak(p, c, x + s * 0.28, 0.1, u + 0.1, 0.26, 0.05, 0.14, 0x8fd14f, 0, Math.sin(t * 7 + i) * 0.5); } })), kata: ['Ayo, tukik, ke laut!', 'Dari seribu tukik, sedikit yang dewasa.', 'Jangan disentuh ya, cukup dilihat.'] },
];

const ANGKASA: Kegiatan[] = [
  { id: 'rover', x: 14, z: -166, r: 3.8, buat: gabung(benda((p, c, t) => { letak(p, c, 0, 0.9, 0, 1.6, 0.5, 2.6, 0xf4f8ff); letak(p, c, 0, 1.6, -0.3, 1.9, 0.08, 1.4, 0x17356f, -0.25); letak(p, c, 0.5, 1.7, 0.9, 0.12, 1.2, 0.12, 0xc7d0dd); letak(p, c, 0.5, 2.35, 0.9, 0.5, 0.26, 0.26, 0x20252f, 0, Math.sin(t * 0.7) * 0.9); for (const s of [-1, 1]) for (const z of [-1, 0, 1]) bulat(p, c, s * 0.95, 0.4, z, 0.38, 0x39435a); }), kerja([{ x: 2.2, z: 0.4, h: -1.57, g: 'layani', alat: 'las' }, { x: -2.2, z: -0.4, h: 1.57, g: 'layani', alat: 'las' }, { x: 1.4, z: -2.6, h: -0.5, g: 'baca', alat: 'buku' }])), kata: ['Baterai rover 80 persen.', 'Rodanya sudah kuat lagi.', 'Pusat kendali, rover siap jalan!'], ikut: { label: 'Bantu Teknisi Rover', emote: 13, selesai: 'Rover berjalan lagi. Terima kasih, teknisi cilik!', di: [-1.6, -2.4] } },
  { id: 'benderabulan', x: -14, z: -164, r: 3.4, buat: gabung(bendera(0, 1.6, 4.4), kerja([{ x: -1.2, z: -0.4, g: 'hormat' }, { x: 0.4, z: -0.8, g: 'hormat' }, { x: 2, z: -1.4, h: -0.5, g: 'foto', alat: 'kamera' }])), kata: ['Merah Putih berkibar di Bulan!', 'Satu langkah kecil…', 'Foto dulu untuk teman di Bumi.'] },
  { id: 'sampel', x: -34, z: -160, r: 4, buat: gabung(kerja([{ x: -2, z: 0, g: 'cangkul', alat: 'cangkul' }, { x: 2.4, z: 1.6, h: 2.6, g: 'jongkok' }]), geser(0, -2.4, 0, bolakBalik({ n: 2, titik: [[-4, 0], [5, 0]], henti: ['jongkok', 'layani'], lama: 3, bawa: ['peti', null], laju: 1 }))), kata: ['Batu ini umurnya miliaran tahun!', 'Masukkan ke kotak sampel.', 'Jejak kaki kita tidak hilang di sini.'], ikut: { label: 'Kumpulkan Batu Bulan', emote: 15, selesai: 'Sampel batu Bulan tersimpan untuk diteliti!', di: [-0.4, 1.4] } },
  { id: 'bolabulan', x: 26, z: -148, r: 6, buat: mainBola({ n: 4, r: 6, ringan: true }), kata: ['Bolanya melayang tinggi!', 'Gravitasinya kecil, lompat pelan!', 'Tangkap!'], ikut: { label: 'Main Bola di Bulan', emote: 12, selesai: 'Tendanganmu melayang jauh. Itu karena gravitasi kecil!', di: [-6.5, 0] } },
  { id: 'patroli', x: -4, z: -212, r: 2.4, buat: bolakBalik({ n: 4, laju: 1, titik: [[-16, 0], [16, 0], [16, 2.2], [-16, 2.2]], henti: ['ngobrol', 'layani', null, null], bawa: ['peti', null, 'koper', null] }), kata: ['Pasokan oksigen aman.', 'Makan malam: nasi goreng luar angkasa!', 'Kapsul tiba lima menit lagi.'] },
  { id: 'panenangkasa', x: 72, z: -124, r: 0, buat: kerja([{ x: 0, z: -4, g: 'siram', alat: 'siram', geser: 1 }, { x: 1, z: 3, h: 2.4, g: 'layani' }]), kata: ['Selada tumbuh tanpa tanah!', 'Tanaman memberi kita oksigen.'], ikut: { label: 'Siram Kebun Antariksa', emote: 8, selesai: 'Kebun antariksa segar kembali!', di: [-1, 0] } },
  { id: 'teknisiroket', x: 150, z: -66, r: 4, buat: kerja([{ x: -2, z: 0, h: 0.6, g: 'layani', alat: 'las' }, { x: 1.6, z: 0, h: -0.4, g: 'atur' }, { x: 0, z: -2, g: 'baca', alat: 'buku' }]), kata: ['Sepuluh, sembilan, delapan…', 'Tangki bahan bakar penuh.', 'Cuaca antariksa cerah!'] },
  { id: 'lompatbulan', x: 0, z: -140, r: 4, buat: lingkar({ n: 5, r: 3.2, g: ['lompat', 'sorak', 'lompat', 'lompat', 'sorak'], rupa: [ANAK] }), kata: ['Aku lompat setinggi rumah!', 'Beratku di sini cuma seperenam!', 'Ayo lomba lompat!'] },
];

export const KEGIATAN: Record<WorldId, Kegiatan[]> = { kota: KOTA, hutan: HUTAN, laut: LAUT, angkasa: ANGKASA };
