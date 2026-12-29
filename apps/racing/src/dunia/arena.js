/**
 * 4 Cup × 4 arena. Tiap arena: bentuk jalan, tinggi, benda di jalan, dan suasananya.
 * titik = [x, z, tinggi]; kotak/lompat/dorong/jembatan = pecahan putaran (0–1). Bentuk baru diperiksa lintasan.test.js (tikungan tidak terlalu tajam, jalan tidak bertumpuk).
 * pintas = [mulai, selesai, sisi, 'lompat' | 'nitro'] (lintasan.js); rintangan: balap/rintangan.js.
 * alam: 'tanah' (bukit mengikuti jalan), 'layang' (jalan melayang), 'air' / 'lava' = permukaan cair pada ketinggian tertentu.
 */
const A = (id, nama, ket, isi) => ({ id, nama, ket, cengkeram: 9, gravitasi: 26, laju: 1, ...isi });
const gelinding = (f, rupa) => ({ j: 'gelinding', f, rupa });
const gerbang = (f) => ({ j: 'gerbang', f });
const sembur = (f, rupa, l) => ({ j: 'sembur', f, rupa, l });
const lumpur = (f, l, rupa) => ({ j: 'lumpur', f, l, rupa });
const angin = (f0, f1, kuat) => ({ j: 'angin', f0, f1, kuat });
export const CUP = [
  { id: 'nature', nama: 'Nature Cup', julukan: 'Piala Nusantara', warna: '#2fbf71', arena: ['pantai', 'hutan', 'sawah', 'gunung'] },
  { id: 'urban', nama: 'Urban Cup', julukan: 'Piala Metropolitan', warna: '#ff5da2', arena: ['neon', 'tol', 'lampion', 'pelabuhan'] },
  { id: 'climate', nama: 'Climate Cup', julukan: 'Piala Cuaca Ekstrem', warna: '#ff9a3c', arena: ['gurun', 'salju', 'rawa', 'ngarai'] },
  { id: 'cosmic', nama: 'Cosmic Cup', julukan: 'Piala Galaksi', warna: '#8f7bff', arena: ['bulan', 'jupiter', 'saturnus', 'inti'] },
];
export const cupDari = (id) => CUP.find((c) => c.id === id) ?? CUP[0];

export const ARENA = Object.fromEntries(
  [
    // ---------- Nature Cup ----------
    A('pantai', 'Pantai Karibia', 'Siang cerah, laut toska, pasir basah', {
      titik: [[-60, -120, 2], [30, -128, 2], [118, -104, 3], [150, -40, 5], [112, 18, 8], [122, 86, 6], [64, 132, 3], [-14, 108, 2], [-50, 44, 2], [-112, 40, 2], [-152, -18, 1.6], [-128, -92, 1.6]],
      kotak: [0.1, 0.36, 0.62, 0.86], lompat: [[0.47, 0, 1]], dorong: [[0.05, -3], [0.56, 3], [0.76, 0]],
      pintas: [0.159, 0.324, 1, 'lompat'],
      rintangan: [lumpur(0.24, -3, 'pasir'), lumpur(0.665, 4, 'pasir'), gelinding(0.8, 'bola'), lumpur(0.91, -5, 'pasir')],
      jalan: { pola: 'aspal', warna: '#8b8375', kedua: '#b9aa8c', bahu: '#e8d3a0', kasar: 0.82, basah: 0.18, tepi: ['#ffffff', '#ff6b4a'] },
      pagar: 'kayu', alam: 'tanah', cair: { jenis: 'air', y: -1.4, warna: '#19c6c4', dalam: '#0a7fb0' }, tanah: { dekat: '#ecd9a6', jauh: '#7fc15a', batu: '#c9b48a', ombak: 5, turun: 9 },
      langit: { atas: '#1f7fe0', tengah: '#69bdf5', bawah: '#d8f1fb', surya: [0.55, 0.72, 0.35], cahaya: '#fff3d6', kuat: 3.6, awan: 0.42, warnaAwan: '#ffffff' },
      kabut: ['#cbeaf5', 0.0016], pajanan: 1.02, hemi: ['#cfeaff', '#d8c08a', 1.1], cuaca: null, hias: 'pantai',
    }),
    A('hutan', 'Hutan Hujan Tropis', 'Berkabut dan gerimis, aspal mengkilap', {
      titik: [[-20, -96, 4], [58, -110, 7], [122, -72, 12], [104, -8, 15], [38, 6, 11], [30, 62, 7], [84, 104, 4], [40, 154, 3], [-44, 138, 3], [-62, 72, 6], [-128, 50, 10], [-146, -20, 9], [-96, -62, 6]],
      kotak: [0.12, 0.34, 0.58, 0.83], lompat: [[0.3, 0, 1], [0.9, 4, 1]], dorong: [[0.2, 2], [0.64, -3], [0.95, -3]], jembatan: [[0.52, 0.6, 9]],
      pintas: [0.135, 0.282, 1, 'lompat'],
      rintangan: [gelinding(0.235, 'batu'), gelinding(0.44, 'tong'), lumpur(0.69, -4, 'lumpur'), gelinding(0.765, 'batu')],
      jalan: { pola: 'aspal', warna: '#343a38', kedua: '#4a504a', bahu: '#4c4a2c', kasar: 0.5, basah: 0.75, tepi: ['#d9e4c8', '#3f7a3a'] },
      pagar: 'kayu', alam: 'tanah', cair: { jenis: 'air', y: -4.5, warna: '#3c6b52', dalam: '#1c3b30' }, tanah: { dekat: '#4c5a2a', jauh: '#2f5b2c', batu: '#5a5648', ombak: 13, turun: 2 },
      langit: { atas: '#7d9a93', tengah: '#a4bab0', bawah: '#c0d0c3', surya: [0.2, 0.8, -0.4], cahaya: '#e6f2dc', kuat: 1.5, awan: 0.9, warnaAwan: '#d5dfd8' },
      kabut: ['#a9bfb1', 0.0085], pajanan: 1.0, hemi: ['#c9dccf', '#38452c', 1.5], cuaca: { jenis: 'hujan', kuat: 0.35 }, hias: 'hutan',
    }),
    A('sawah', 'Sawah Terasering', 'Senja keemasan, angin sepoi', {
      titik: [[-100, -76, 4], [-30, -104, 5], [44, -92, 9], [76, -36, 14], [136, -14, 19], [152, 54, 22], [98, 96, 19], [34, 70, 14], [-10, 116, 10], [-82, 128, 7], [-132, 78, 5], [-104, 18, 4], [-146, -28, 3]],
      kotak: [0.09, 0.33, 0.57, 0.8], lompat: [[0.44, 0, 1.05], [0.88, 0, 0.9]], dorong: [[0.18, -3], [0.38, 3], [0.7, 0]], jembatan: [[0.5, 0.58, 10], [0.92, 0.98, 6]],
      pintas: [0.63, 0.785, 1, 'nitro'],
      rintangan: [lumpur(0.14, 3, 'lumpur'), gelinding(0.25, 'jerami'), { j: 'lewat', f0: 0.1, f1: 0.97, rupa: 'traktor', n: 3, laju: 7 }, gelinding(0.67, 'jerami')],
      jalan: { pola: 'aspal', warna: '#6d5f52', kedua: '#83705c', bahu: '#8a7a3e', kasar: 0.85, basah: 0.08, tepi: ['#fff3d2', '#c4502e'] },
      pagar: 'bambu', alam: 'tanah', cair: { jenis: 'air', y: -5.5, warna: '#c98a55', dalam: '#6b5a48' }, tanah: { dekat: '#8fa33c', jauh: '#b3b045', batu: '#8c7440', ombak: 16, turun: 2, teras: 2.6 },
      langit: { atas: '#4a5fa8', tengah: '#f29a5c', bawah: '#ffd28a', surya: [-0.85, 0.2, 0.42], cahaya: '#ffb565', kuat: 4.2, awan: 0.5, warnaAwan: '#ffb488' },
      kabut: ['#f3b67d', 0.0034], pajanan: 0.98, hemi: ['#ffd2a0', '#6a5a30', 0.95], cuaca: { jenis: 'daun', kuat: 0.18, warna: ['#d9c24a', '#b9a63a'] }, hias: 'sawah',
    }),
    A('gunung', 'Kawah Gunung Berapi', 'Malam, abu beterbangan, lava bercahaya', {
      titik: [[0, -132, 6], [84, -122, 8], [140, -66, 12], [118, 6, 17], [146, 72, 14], [92, 130, 9], [14, 116, 7], [2, 52, 11], [-52, 26, 15], [-60, 92, 10], [-118, 128, 6], [-158, 64, 6], [-128, -10, 8], [-140, -86, 7], [-72, -98, 6]],
      kotak: [0.08, 0.3, 0.55, 0.79], lompat: [[0.2, 0, 1.15], [0.68, 0, 1.05]], dorong: [[0.16, 0], [0.42, -3], [0.64, 0], [0.92, 3]], jembatan: [[0.2, 0.27, 12], [0.68, 0.75, 9]],
      pintas: [0.308, 0.448, 1, 'lompat'],
      rintangan: [sembur(0.12, 'lava', [-4.5, 0, 4.5]), gelinding(0.385, 'bara'), sembur(0.5, 'lava', [4.5, -4.5]), gelinding(0.86, 'bara')],
      jalan: { pola: 'aspal', warna: '#3a363b', kedua: '#514749', bahu: '#231a1a', kasar: 0.88, basah: 0, tepi: ['#ffb02e', '#2a2226'], retak: '#ff5a12' },
      pagar: 'batu', alam: 'tanah', cair: { jenis: 'lava', y: -1.5 }, tanah: { dekat: '#4a3d3b', jauh: '#372d30', batu: '#6a524a', ombak: 18, turun: 9 },
      langit: { atas: '#0b0812', tengah: '#2a1218', bawah: '#7a2a16', surya: [-0.4, 0.55, -0.5], cahaya: '#ff9a5c', kuat: 1.9, awan: 0.55, warnaAwan: '#4a2320', bintang: 0.5 },
      kabut: ['#43201a', 0.0052], pajanan: 1.25, hemi: ['#e0b09a', '#ff6a30', 2.1], cuaca: { jenis: 'abu', kuat: 0.7 }, hias: 'gunung', malam: true,
    }),
    // ---------- Urban Cup ----------
    A('neon', 'Kota Neon Hujan', 'Malam hujan deras, neon memantul di genangan', {
      titik: [[-110, -118, 0], [-20, -124, 0], [64, -118, 1], [104, -74, 3], [96, -14, 5], [142, 26, 5], [138, 96, 3], [78, 120, 1], [28, 84, 0], [-24, 42, 0], [-46, 100, 0], [-104, 122, 0], [-146, 74, 0], [-112, 12, 0], [-148, -52, 0]],
      kotak: [0.08, 0.31, 0.54, 0.78], lompat: [[0.4, 0, 0.95]], dorong: [[0.04, 0], [0.24, 3], [0.46, -3], [0.7, 0], [0.94, 3]],
      pintas: [0.582, 0.733, 1, 'nitro'],
      rintangan: [gerbang(0.17), sembur(0.36, 'uap', [-4, 1, 5]), gerbang(0.645), sembur(0.86, 'uap', [4, -4])],
      jalan: { pola: 'aspal', warna: '#1b1e28', kedua: '#2b2f3c', bahu: '#343845', kasar: 0.42, basah: 1, tepi: ['#ff3fa4', '#25e3ff'], pijar: 0.9 },
      pagar: 'neon', alam: 'tanah', tanah: { dekat: '#232631', jauh: '#1b1e27', batu: '#2a2d38', ombak: 0, turun: 0 },
      langit: { atas: '#05060f', tengah: '#141432', bawah: '#3a2156', surya: [0.3, 0.8, -0.3], cahaya: '#8fa4ff', kuat: 0.9, awan: 0.7, warnaAwan: '#241c42' },
      kabut: ['#22183c', 0.0058], pajanan: 1.25, hemi: ['#a9aaff', '#ff6fc0', 1.7], cuaca: { jenis: 'hujan', kuat: 1 }, hias: 'neon', malam: true, pantulNeon: true,
    }),
    A('tol', 'Jalan Tol Layang', 'Pagi berkabut di atas awan, lurus dan cepat', {
      titik: [[-190, -70, 14], [-100, -86, 14], [10, -88, 15], [120, -80, 18], [194, -38, 22], [190, 34, 24], [122, 62, 22], [30, 58, 18], [-40, 84, 20], [-130, 92, 24], [-206, 58, 20], [-228, -8, 16]],
      kotak: [0.09, 0.32, 0.56, 0.82], lompat: [[0.22, 0, 1.1], [0.72, 0, 1.1]], dorong: [[0.05, -3], [0.16, 0], [0.4, 3], [0.62, 0], [0.9, 0]],
      pintas: [0.33, 0.459, 1, 'lompat'],
      rintangan: [{ j: 'lewat', f0: 0.1, f1: 0.97, rupa: 'mobil', n: 6, laju: 13 }, angin(0.47, 0.535, 2.4), angin(0.64, 0.7, -2.4)],
      jalan: { pola: 'aspal', warna: '#6f757e', kedua: '#858b94', bahu: '#9aa0a8', kasar: 0.7, basah: 0.2, tepi: ['#ffffff', '#2f7fe6'] },
      pagar: 'beton', alam: 'layang', cair: { jenis: 'awan', y: -6, warna: '#fff4ea', dalam: '#c9d6ea' }, laju: 1.06,
      langit: { atas: '#4f86cf', tengah: '#a9cbee', bawah: '#ffe3c8', surya: [0.85, 0.28, 0.3], cahaya: '#ffe0b8', kuat: 3.4, awan: 0.3, warnaAwan: '#fff1e2' },
      kabut: ['#f3e3da', 0.0036], pajanan: 1.0, hemi: ['#d8e8ff', '#f5e6da', 1.35], cuaca: null, hias: 'tol',
    }),
    A('lampion', 'Pasar Malam Lampion', 'Malam hangat, lentera melayang', {
      titik: [[-40, -110, 0], [36, -116, 0], [84, -80, 1], [64, -30, 2], [112, 2, 3], [128, 62, 3], [80, 96, 2], [36, 58, 2], [-6, 30, 2], [-22, 84, 1], [-78, 112, 0], [-124, 74, 0], [-92, 22, 1], [-116, -34, 1], [-104, -88, 0]],
      kotak: [0.1, 0.35, 0.6, 0.85], lompat: [[0.5, 0, 0.9]], dorong: [[0.04, 0], [0.27, -3], [0.72, 3]],
      pintas: [0.236, 0.345, 1, 'nitro'],
      rintangan: [{ j: 'lewat', f0: 0.12, f1: 0.97, rupa: 'becak', n: 4, laju: 7 }, gelinding(0.19, 'tong'), gelinding(0.66, 'tong'), sembur(0.79, 'uap', [-4, 4])],
      jalan: { pola: 'batu', warna: '#6a5a55', kedua: '#8a7468', bahu: '#5a3e34', kasar: 0.68, basah: 0.22, tepi: ['#ffcf5a', '#d3322f'], pijar: 0.25 },
      pagar: 'lampion', alam: 'tanah', tanah: { dekat: '#5a4338', jauh: '#33403a', batu: '#5d4a40', ombak: 5, turun: 0 }, laju: 0.97,
      langit: { atas: '#0c1030', tengah: '#2b2150', bawah: '#8a4a4a', surya: [-0.3, 0.7, 0.4], cahaya: '#ffc78a', kuat: 1.5, awan: 0.25, warnaAwan: '#43305c', bintang: 0.9, bulan: true },
      kabut: ['#4a2c40', 0.0046], pajanan: 1.22, hemi: ['#ffb27a', '#7a4030', 1.3], cuaca: { jenis: 'kunang', kuat: 0.35 }, hias: 'lampion', malam: true,
    }),
    A('pelabuhan', 'Pelabuhan Kontainer', 'Sore mendung berangin, derek raksasa', {
      titik: [[-130, -104, 1], [-40, -108, 1], [56, -106, 1], [134, -96, 1], [156, -34, 1], [102, -2, 5], [40, -32, 9], [-28, -36, 9], [-52, 20, 5], [6, 52, 2], [92, 50, 1], [138, 92, 1], [88, 134, 1], [-20, 122, 1], [-110, 126, 1], [-156, 74, 1], [-118, 10, 1], [-160, -46, 1]],
      kotak: [0.08, 0.32, 0.56, 0.8], lompat: [[0.5, 0, 1.15], [0.93, 0, 0.9]], dorong: [[0.05, 3], [0.2, 0], [0.45, 0], [0.7, -3], [0.88, 0]],
      pintas: [0.685, 0.79, 1, 'lompat'],
      rintangan: [{ j: 'derek', f: 0.15 }, { j: 'lewat', f0: 0.1, f1: 0.97, rupa: 'forklift', n: 4, laju: 8 }, { j: 'derek', f: 0.4 }, gelinding(0.635, 'tong'), { j: 'derek', f: 0.74 }],
      jalan: { pola: 'beton', warna: '#8b8d8c', kedua: '#a3a4a0', bahu: '#777b7c', kasar: 0.66, basah: 0.55, tepi: ['#ffd21f', '#20242a'] },
      pagar: 'beton', alam: 'tanah', cair: { jenis: 'air', y: -1.6, warna: '#5a7a84', dalam: '#2a4450' }, tanah: { dekat: '#85898a', jauh: '#6d7273', batu: '#7a7e80', ombak: 0, turun: 7 },
      langit: { atas: '#5f7486', tengah: '#93a4ae', bawah: '#d9cdbb', surya: [-0.7, 0.4, -0.35], cahaya: '#ffe2bd', kuat: 2.1, awan: 0.95, warnaAwan: '#b9c0c4' },
      kabut: ['#b3b8b6', 0.0042], pajanan: 1.02, hemi: ['#ccd8e0', '#7d7a70', 1.3], cuaca: { jenis: 'percik', kuat: 0.4 }, hias: 'pelabuhan',
    }),
    // ---------- Climate Cup ----------
    A('gurun', 'Gurun Badai Pasir', 'Siang terik, debu oranye, reruntuhan kuno', {
      titik: [[-60, -140, 3], [40, -132, 4], [92, -84, 8], [156, -58, 12], [170, 12, 9], [112, 44, 4], [120, 112, 3], [52, 146, 5], [-22, 112, 10], [-88, 138, 7], [-152, 96, 3], [-136, 24, 3], [-72, -8, 7], [-104, -74, 5]],
      kotak: [0.09, 0.34, 0.58, 0.82], lompat: [[0.24, 0, 1.15], [0.66, 0, 1.2]], dorong: [[0.05, 0], [0.42, -3], [0.74, 3]],
      pintas: [0.345, 0.479, 1, 'nitro'],
      rintangan: [gelinding(0.16, 'batu'), lumpur(0.4, -3, 'pasir'), gelinding(0.52, 'batu'), lumpur(0.72, -4, 'pasir'), lumpur(0.9, 3.5, 'pasir')],
      jalan: { pola: 'pasir', warna: '#c48f52', kedua: '#dcae6d', bahu: '#d9a75f', kasar: 0.95, basah: 0, tepi: ['#fbe9c4', '#b5492a'] }, cengkeram: 6.5,
      pagar: 'batu', alam: 'tanah', tanah: { dekat: '#dba963', jauh: '#e0a452', batu: '#b8743a', ombak: 20, turun: 0, gumuk: true },
      langit: { atas: '#c98a45', tengah: '#e8b06a', bawah: '#f6cd90', surya: [0.25, 0.85, 0.3], cahaya: '#ffe3b0', kuat: 3.5, awan: 0.65, warnaAwan: '#e9b774' },
      kabut: ['#e5a964', 0.0062], pajanan: 0.95, hemi: ['#ffdca8', '#c98a48', 1.2], cuaca: { jenis: 'debu', kuat: 1 }, hias: 'gurun',
    }),
    A('salju', 'Puncak Salju Badai', 'Badai lebat, jalan es licin, gua gletser', {
      titik: [[-110, -90, 6], [-30, -112, 10], [54, -100, 17], [100, -48, 24], [84, 16, 28], [136, 56, 26], [116, 122, 19], [38, 132, 13], [0, 74, 12], [-58, 58, 14], [-84, 116, 10], [-150, 104, 6], [-162, 32, 4], [-112, -18, 4], [-156, -56, 5]],
      kotak: [0.1, 0.35, 0.6, 0.84], lompat: [[0.42, 0, 1.1], [0.78, 0, 1]], dorong: [[0.18, 0], [0.5, 3], [0.9, -3]], gua: [0.52, 0.6],
      pintas: [0.112, 0.254, 1, 'lompat'],
      rintangan: [{ j: 'licin', f0: 0.21, f1: 0.3 }, gelinding(0.465, 'salju'), { j: 'licin', f0: 0.64, f1: 0.72 }, gelinding(0.94, 'salju')],
      jalan: { pola: 'es', warna: '#a9cfe6', kedua: '#e6f4fc', bahu: '#f3f8fd', kasar: 0.22, basah: 0.5, tepi: ['#ff5a4a', '#ffffff'] }, cengkeram: 3.4,
      pagar: 'salju', alam: 'tanah', tanah: { dekat: '#eef5fb', jauh: '#dfeaf5', batu: '#8fa6bb', ombak: 26, turun: 0 },
      langit: { atas: '#8ea9c4', tengah: '#bccddd', bawah: '#e2ebf3', surya: [0.4, 0.5, -0.5], cahaya: '#eaf3ff', kuat: 1.9, awan: 1, warnaAwan: '#dfe8f0' },
      kabut: ['#cfdce8', 0.0088], pajanan: 0.92, hemi: ['#e2eeff', '#b7cbe0', 1.35], cuaca: { jenis: 'salju', kuat: 1 }, hias: 'salju',
    }),
    A('rawa', 'Rawa Berpetir', 'Gelap, hujan deras, kilat sesekali', {
      titik: [[20, -120, 1.5], [100, -128, 1.5], [146, -72, 2], [98, -28, 2.5], [44, -48, 3], [0, -6, 3], [58, 34, 2], [130, 40, 1.5], [142, 108, 1.5], [62, 124, 2], [-10, 92, 2.5], [-84, 122, 2], [-146, 78, 1.5], [-104, 22, 2], [-64, -34, 2.5], [-122, -76, 2], [-66, -124, 1.5]],
      kotak: [0.07, 0.29, 0.53, 0.78], lompat: [[0.38, 0, 0.95], [0.86, 0, 1]], dorong: [[0.14, 3], [0.46, 0], [0.66, -3], [0.94, 0]], jembatan: [[0.23, 0.33, 4], [0.68, 0.78, 4]],
      pintas: [0.105, 0.2, 1, 'lompat'],
      rintangan: [lumpur(0.175, -3.5, 'lumpur'), lumpur(0.43, 3, 'lumpur'), sembur(0.575, 'gas', [-4, 0, 4]), lumpur(0.63, -3, 'lumpur'), gelinding(0.92, 'kayu')],
      jalan: { pola: 'kayu', warna: '#5a4634', kedua: '#7a614a', bahu: '#33402c', kasar: 0.6, basah: 0.85, tepi: ['#b9d38a', '#3a3a2a'] }, cengkeram: 7.5,
      pagar: 'kayu', alam: 'tanah', cair: { jenis: 'air', y: -0.6, warna: '#33463a', dalam: '#141f1c' }, tanah: { dekat: '#39452b', jauh: '#28342a', batu: '#3c3a2e', ombak: 3, turun: 4 },
      langit: { atas: '#10161f', tengah: '#26313a', bawah: '#48565a', surya: [0.3, 0.7, 0.4], cahaya: '#a9c2d6', kuat: 1.15, awan: 1, warnaAwan: '#2f3a44' },
      kabut: ['#2f3c40', 0.0078], pajanan: 1.3, hemi: ['#a9c4d4', '#5a7050', 1.9], cuaca: { jenis: 'hujan', kuat: 0.9, petir: true }, hias: 'rawa', malam: true,
    }),
    A('ngarai', 'Ngarai Musim Gugur', 'Angin kencang membawa daun maple', {
      titik: [[-70, -136, 6], [16, -120, 8], [58, -66, 13], [128, -72, 18], [168, -14, 22], [128, 44, 20], [148, 112, 14], [80, 148, 10], [22, 98, 12], [-34, 60, 15], [-46, 128, 9], [-112, 146, 6], [-156, 90, 5], [-122, 28, 7], [-150, -36, 6], [-134, -108, 5]],
      kotak: [0.08, 0.32, 0.57, 0.81], lompat: [[0.21, 0, 1.05], [0.72, 0, 1.15]], dorong: [[0.14, -3], [0.4, 0], [0.64, 3], [0.94, 0]], jembatan: [[0.26, 0.34, 16], [0.72, 0.78, 11]],
      pintas: [0.585, 0.709, 1, 'lompat'],
      rintangan: [angin(0.26, 0.31, 2.6), gelinding(0.46, 'batu'), angin(0.745, 0.79, -2.6), gelinding(0.89, 'batu')],
      jalan: { pola: 'aspal', warna: '#5b4f49', kedua: '#74645a', bahu: '#a5622a', kasar: 0.86, basah: 0.05, tepi: ['#fff0d8', '#b83a1e'] },
      pagar: 'kayu', alam: 'tanah', cair: { jenis: 'air', y: -9, warna: '#3f8aa0', dalam: '#1d5566' }, tanah: { dekat: '#b06a2c', jauh: '#a8552a', batu: '#9c5a3c', ombak: 30, turun: 3 },
      langit: { atas: '#3d79c2', tengah: '#8db9de', bawah: '#f5dcb4', surya: [-0.6, 0.5, 0.45], cahaya: '#ffe0a6', kuat: 3.6, awan: 0.35, warnaAwan: '#fff3e0' },
      kabut: ['#e7cfae', 0.0028], pajanan: 1.0, hemi: ['#d6e6f8', '#a8683a', 1.05], cuaca: { jenis: 'daun', kuat: 1, warna: ['#e8481c', '#f59a22', '#c92a1a', '#f2c230'] }, hias: 'ngarai',
    }),
    // ---------- Cosmic Cup ----------
    A('bulan', 'Kubah Bulan', 'Gravitasi ringan, Bumi besar di langit', {
      titik: [[-90, -118, 3], [4, -134, 5], [92, -112, 9], [138, -46, 7], [100, 14, 3], [128, 78, 5], [78, 134, 9], [-6, 122, 6], [-32, 56, 3], [-94, 58, 5], [-142, 108, 7], [-178, 44, 5], [-150, -30, 3], [-160, -88, 3]],
      kotak: [0.09, 0.33, 0.57, 0.81], lompat: [[0.18, 0, 1], [0.45, 0, 1.05], [0.72, 0, 1]], dorong: [[0.13, 0], [0.4, 0], [0.67, 0], [0.92, 3]], gravitasi: 9,
      pintas: [0.343, 0.44, 1, 'nitro'],
      rintangan: [gelinding(0.26, 'batu'), { j: 'lewat', f0: 0.1, f1: 0.97, rupa: 'rover', n: 3, laju: 7 }, sembur(0.62, 'debu', [-4, 0, 4]), gelinding(0.87, 'batu')],
      jalan: { pola: 'pasir', warna: '#777a82', kedua: '#8f929a', bahu: '#8a8c92', kasar: 0.92, basah: 0, tepi: ['#f4f6fb', '#ff7a1a'] }, cengkeram: 7,
      pagar: 'neon', alam: 'tanah', tanah: { dekat: '#8d8f96', jauh: '#a2a4aa', batu: '#6e7078', ombak: 15, turun: 0, kawah: true },
      langit: { atas: '#000003', tengah: '#02030a', bawah: '#05060e', surya: [0.7, 0.42, 0.35], cahaya: '#fff8ea', kuat: 4.6, awan: 0, warnaAwan: '#000000', bintang: 1.6, benda: 'bumi' },
      kabut: ['#0a0c14', 0.0008], pajanan: 1.0, hemi: ['#7f93c4', '#4c4c52', 0.75], cuaca: null, hias: 'bulan', malam: true,
    }),
    A('jupiter', 'Kota Awan Jupiter', 'Senja di atas awan gas, jalan kaca dan energi', {
      titik: [[-120, -96, 10], [-34, -124, 13], [60, -112, 18], [122, -62, 24], [96, 2, 28], [30, 20, 24], [18, 84, 18], [78, 124, 14], [38, 182, 12], [-50, 174, 14], [-86, 108, 18], [-62, 44, 14], [-112, 2, 11], [-172, -34, 10]],
      kotak: [0.08, 0.32, 0.56, 0.8], lompat: [[0.24, 0, 1.15], [0.7, 0, 1.2]], dorong: [[0.05, 0], [0.18, -3], [0.38, 3], [0.62, 0], [0.88, 0]],
      pintas: [0.095, 0.238, 1, 'lompat'],
      rintangan: [gerbang(0.15), angin(0.4, 0.47, 2.4), sembur(0.655, 'uap', [-4, 0, 4]), gerbang(0.845)],
      jalan: { pola: 'kaca', warna: '#2a4a78', kedua: '#ffb86a', bahu: '#3a4668', kasar: 0.12, basah: 0, tepi: ['#ffd08a', '#7a5cff'], pijar: 1 }, cengkeram: 7.5, laju: 1.03,
      pagar: 'neon', alam: 'layang', cair: { jenis: 'awan', y: -14, warna: '#f7c08c', dalam: '#a4583c' },
      langit: { atas: '#3a2350', tengah: '#c4684e', bawah: '#ffcf96', surya: [-0.8, 0.22, -0.4], cahaya: '#ffc48a', kuat: 3.6, awan: 0.75, warnaAwan: '#eda271', bintang: 0.35, benda: 'jupiter' },
      kabut: ['#e9a271', 0.0034], pajanan: 1.0, hemi: ['#ffc9a0', '#a85a48', 1.1], cuaca: { jenis: 'kunang', kuat: 0.4 }, hias: 'jupiter',
    }),
    A('saturnus', 'Cincin Es Saturnus', 'Kristal es berkilau di bawah cincin raksasa', {
      titik: [[-60, -150, 8], [36, -146, 10], [112, -108, 15], [142, -34, 20], [92, 22, 22], [130, 84, 17], [86, 146, 11], [4, 132, 9], [-22, 70, 14], [-84, 46, 19], [-78, 116, 13], [-140, 152, 9], [-194, 96, 7], [-168, 20, 9], [-126, -44, 12], [-148, -114, 9]],
      kotak: [0.08, 0.31, 0.55, 0.79], lompat: [[0.2, 0, 1.05], [0.47, 0, 1], [0.86, 0, 1.05]], dorong: [[0.05, 3], [0.26, 0], [0.62, -3], [0.92, 0]], gravitasi: 15,
      pintas: [0.579, 0.708, 1, 'lompat'],
      rintangan: [{ j: 'licin', f0: 0.11, f1: 0.18 }, gelinding(0.38, 'es'), { j: 'licin', f0: 0.64, f1: 0.71 }, gelinding(0.745, 'es')],
      jalan: { pola: 'es', warna: '#8fa8d8', kedua: '#dfe9ff', bahu: '#c6d3f2', kasar: 0.16, basah: 0.4, tepi: ['#fff0c8', '#6a7de0'], pijar: 0.35 }, cengkeram: 4,
      pagar: 'es', alam: 'layang',
      langit: { atas: '#05061a', tengah: '#141a42', bawah: '#4a4a86', surya: [0.6, 0.45, -0.5], cahaya: '#fff0d2', kuat: 3.2, awan: 0.12, warnaAwan: '#5a5a96', bintang: 1.4, benda: 'saturnus' },
      kabut: ['#2a2f62', 0.0021], pajanan: 1.12, hemi: ['#a9bcff', '#5a5a90', 1.15], cuaca: { jenis: 'kristal', kuat: 0.9 }, hias: 'saturnus', malam: true,
    }),
    A('inti', 'Stasiun Hyper-Core', 'Trek logam dan LED, kecepatan maksimum', {
      titik: [[-170, -70, 6], [-70, -104, 8], [40, -100, 13], [132, -66, 20], [178, 6, 22], [140, 82, 17], [50, 104, 11], [-26, 62, 8], [-100, 40, 13], [-112, 112, 18], [-184, 142, 14], [-242, 82, 8], [-240, -8, 6]],
      kotak: [0.08, 0.32, 0.57, 0.82], lompat: [[0.2, 0, 1.1], [0.66, 0, 1.15]], dorong: [[0.04, 0], [0.13, -3], [0.26, 3], [0.39, 0], [0.52, -3], [0.63, 0], [0.76, 3], [0.92, 0]],
      pintas: [0.088, 0.194, 1, 'nitro'],
      rintangan: [gerbang(0.165), sembur(0.36, 'uap', [-4, 1, 5]), gerbang(0.45), gerbang(0.71), gerbang(0.87)],
      jalan: { pola: 'logam', warna: '#3a4152', kedua: '#59637a', bahu: '#242a38', kasar: 0.3, basah: 0, tepi: ['#25f0ff', '#ff3fd0'], pijar: 1.2 }, laju: 1.12,
      pagar: 'neon', alam: 'layang',
      langit: { atas: '#04040c', tengah: '#0f0b2c', bawah: '#2a1656', surya: [0.2, 0.8, 0.5], cahaya: '#cfd6ff', kuat: 1.9, awan: 0.3, warnaAwan: '#371f6e', bintang: 1.2, benda: 'inti' },
      kabut: ['#1a1040', 0.0026], pajanan: 1.2, hemi: ['#8f9cff', '#ff4fc0', 1.05], cuaca: { jenis: 'kunang', kuat: 0.5, warna: ['#25f0ff', '#ff5ad8'] }, hias: 'inti', malam: true,
    }),
  ].map((a) => [a.id, a]),
);
export const arenaCup = (cup, i) => ARENA[cupDari(cup).arena[i]];
