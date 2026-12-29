/**
 * Denah kota: satu pulau memanjang utara–selatan (± 3 × 5,5 km) dengan enam wilayah berjauhan, jalan lingkar, pantai timur, dan rantai pulau
 * di selatan. Susunan wilayah, jaringan jalan, dan jaraknya mengacu pada sketsa peta dari guru; gambar dan namanya dibuat sendiri.
 * x = timur, z = selatan, satuan meter. Pusat Kota ada di (0, 0).
 */
export const X0 = -2250;
export const X1 = 1500;
export const Z0 = -3000;
export const Z1 = 2750;
export const LEBAR = X1 - X0;
export const PANJANG = Z1 - Z0;
export const didalam = (x, z, tepi = 0) => x > X0 + tepi && x < X1 - tepi && z > Z0 + tepi && z < Z1 - tepi;

export const ZONA = [
  { id: 'kota', nama: 'Pusat Kota & Sekolah', pendek: 'Pusat Kota', warna: '#ff9f43', pusat: [0, 0], ket: 'Kabupaten Vidara: bundaran, gedung tinggi, pantai timur' },
  { id: 'pantai', nama: 'Pesisir & Kepulauan', pendek: 'Kepulauan', warna: '#2ec4f1', pusat: [-900, 2130], ket: 'Rantai pulau selatan: jembatan laut dan mercusuar' },
  { id: 'hutan', nama: 'Hutan Tropis & Lembah Sungai', pendek: 'Hutan', warna: '#3fbf5f', pusat: [-1140, -1000], ket: 'Kabupaten Kelana: jalur tanah, air terjun, jembatan kayu' },
  { id: 'bandara', nama: 'Bandara & Kontainer', pendek: 'Bandara', warna: '#ffd23c', pusat: [-930, 800], ket: 'Kabupaten Marina: landasan pacu, hanggar, derek pelabuhan' },
  { id: 'salju', nama: 'Pegunungan Salju & Gua Es', pendek: 'Salju', warna: '#a9d8ff', pusat: [-350, -2150], ket: 'Kabupaten Lumora: tanjakan berkelok, jalan licin, gua es' },
  { id: 'masa', nama: 'Distrik Futuristik & Observatorium', pendek: 'Futuristik', warna: '#b07bff', pusat: [340, -1240], ket: 'Kabupaten Leonara: danau, jalan layang bercahaya, stasiun surya' },
];
export const zonaDari = (id) => ZONA.find((z) => z.id === id) ?? ZONA[0];
/** Titik-titik wilayah: [zona, x, z, jangkauan]. Satu titik di peta milik titik wilayah terdekat. */
const WILAYAH = [
  [0, 0, 0, 1], [0, 1010, 0, 1], [0, 330, 640, 0.8],
  [1, -260, 1900, 1], [1, -900, 2130, 1.15], [1, -1700, 2080, 1],
  [2, -1140, -1000, 1.15], [2, -1650, -480, 1], [2, -900, -460, 0.8],
  [3, -930, 800, 1.2], [3, -1350, 120, 1], [3, -260, 1050, 0.9],
  [4, -350, -2150, 1.25], [4, 330, -2300, 0.9], [4, -1260, -2050, 0.9],
  [5, 340, -1240, 1.05], [5, -180, -1230, 0.9], [5, 560, -640, 0.7],
];
export function zonaDi(x, z) {
  let [m, i] = [1e18, 0];
  for (const [n, a, b, j] of WILAYAH) {
    const d = ((x - a) ** 2 + (z - b) ** 2) / (j * j);
    if (d < m) (m = d), (i = n);
  }
  return ZONA[i];
}

/** Garis pantai pulau utama dan pulau pantai timur, searah jarum jam. */
export const DARATAN = [
  [[-1150, -2560], [-800, -2770], [-350, -2830], [60, -2750], [330, -2600], [520, -2330], [640, -2000], [900, -1820], [960, -1450], [880, -1100], [820, -800], [660, -520], [560, -300], [520, 0], [560, 340], [510, 640], [380, 930], [90, 1200], [-120, 1400], [-330, 1430], [-520, 1300], [-900, 1310], [-1350, 1330], [-1700, 1190], [-1745, 700], [-1820, 350], [-1790, 60], [-1800, -250], [-1920, -600], [-1880, -1000], [-1780, -1400], [-1640, -1720], [-1500, -2050], [-1370, -2350]],
  [[930, -560], [1060, -590], [1130, -300], [1150, 100], [1120, 420], [1000, 520], [900, 380], [890, 0], [880, -320]],
];
export const PUNCAK = [-350, -2150];
/** Sungai dari danau air terjun ke laut barat. */
export const SUNGAI = [[-1040, -1280], [-1110, -1110], [-1155, -950], [-1240, -790], [-1215, -630], [-1230, -470], [-1330, -270], [-1530, -120], [-1720, -60], [-1900, -40]];
export const DANAU = [[-330, -1270, 135]];
/** Pulau-pulau: rantai selatan (berjembatan), lalu pulau kecil di utara dan barat yang hanya terjangkau lewat laut atau udara. */
export const PULAU = [
  [-250, 1650, 95], [-300, 2080, 165], [-900, 2090, 215], [-1020, 2490, 135], [-680, 2510, 120], [-1090, 1760, 115], [-1420, 2110, 90], [-1740, 2100, 235],
  [620, -2650, 95], [860, -2420, 80], [-1620, -2500, 105], [-1830, -2130, 85], [-2050, 420, 80], [760, 900, 90], [40, 1900, 70],
];
export const TEBING = [-1040, -1382];

/** Bagian peta yang disusun di sekitar pusatnya sendiri, lalu digeser ke tempatnya: [geser x, geser z]. */
const GESER = { hutan: [-420, -150], salju: [-1150, -1150], masa: [-620, -1400], bandara: [-1350, -180], pulau: [150, 1850] };
const pindah = (g, isi) => Object.fromEntries(Object.entries(isi).map(([id, [x, z, ...h]]) => [id, [x + GESER[g][0], z + GESER[g][1], ...h]]));
const ruas = (g, isi) => isi.map(([a, b, j, antara = [], o]) => [a, b, j, antara.map(([x, z]) => [x + GESER[g][0], z + GESER[g][1]]), o]);

/** Simpang: [x, z, tinggi?]. Simpang tanpa tinggi mengikuti tanah. */
export const SIMPANG = {
  ...pindah('salju', { s1: [300, -480], s2: [430, -640, 30], s3: [600, -690, 50], s4: [860, -590, 52], s5: [1130, -740], s6: [1260, -1010], s7: [1110, -1270], s8: [790, -1340], s9: [530, -1210, 60], s10: [420, -950, 46], puncak: [800, -1000, 158] }),
  ...pindah('hutan', { f1: [-250, -460], f2: [-400, -610], f3: [-540, -780], f4: [-930, -830], f5: [-1090, -670], f6: [-1000, -480], f7: [-620, -470], f8: [-440, -1000], f9: [-390, -1240], f10: [-640, -1345, 12], f11: [-940, -1190, 16] }),
  ...pindah('masa', { u1: [520, 0], u2: [700, 50], u3: [900, -90], u4: [1120, 10], u5: [1190, 270], u6: [980, 430], u7: [740, 300], u8: [540, 390], ob: [1290, -190] }),
  ...pindah('bandara', { a1: [30, 530], a2: [150, 820], a3: [600, 840], a5: [1070, 930], a6: [430, 1290], a7: [1060, 1260], a8: [1130, 680], c1: [-200, 870], c2: [-190, 1270], q1: [40, 1100], q2: [600, 1100], q3: [980, 1100] }),
  ...pindah('pulau', { i1: [-900, 235], i2: [-1050, 375], i3: [-1190, 235], i4: [-1050, 105], i5: [-1150, 610], i6: [-850, 640], i7: [-1215, -85] }),
  // pulau rantai menuju kota pulau dan pangkalan udara
  j0: [-262, 1300], j1: [-250, 1650], p1: [-330, 2040], p2: [-230, 2150], j2: [-1420, 2110], jb: [-1590, 2120], q4: [-1880, 2010], q5: [-1640, 2210],
  // jalan lingkar: timur laut, barat laut, pantai barat
  n1: [330, -2200], n2: [250, -2430, 22], w1: [-1150, -2260], w2: [-1400, -1800], s15: [-1040, -1950], w3: [-1640, -1240], w4: [-1730, -760], w5: [-1690, -540], w6: [-1650, -260], w7: [-1640, 70], w8: [-1590, 330],
  // ladang tengah, kota selatan, pantai timur
  m1: [-830, -40], m2: [-1250, 110], m3: [-560, 260], v1: [270, 740], v2: [80, 960], r2: [520, -600], b1: [1005, -400], b2: [1010, -150], b3: [1015, 150], b4: [1005, 380],
};
const GX = [-330, -175, 0, 175, 330];
const GZ = [-300, -155, 0, 155, 300];
const kisi = (i, j) => (i === 2 && j === 2 ? null : `k${i}${j}`);
for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if (kisi(i, j)) SIMPANG[kisi(i, j)] = [GX[i], GZ[j]];
export const BUNDARAN = 38;
Object.assign(SIMPANG, { rn: [0, -BUNDARAN], re: [BUNDARAN, 0], rs: [0, BUNDARAN], rw: [-BUNDARAN, 0] });

/** lebar jalan dan kesat (1 = aspal). raya = jalan antar-wilayah. */
export const JENIS = {
  jalan: { lebar: 13, kesat: 1 }, bulevar: { lebar: 19, kesat: 1 }, raya: { lebar: 19, kesat: 1 }, tanah: { lebar: 10, kesat: 0.78 }, salju: { lebar: 12, kesat: 0.55 }, jembatan: { lebar: 14, kesat: 1 }, kayu: { lebar: 9, kesat: 0.85 }, layang: { lebar: 14, kesat: 1.05 }, landasan: { lebar: 44, kesat: 1 },
};
const lengkung = (a, s) => [Math.sin(a) * BUNDARAN * s, -Math.cos(a) * BUNDARAN * s];
const busur = (n) => [1, 2, 3].map((k) => lengkung(((n + k / 4) * Math.PI) / 2, 1));
const G = { tepi: 'gedung' };
/** [dari, ke, jenis, titik antara, { tepi: 'gedung' = deretan bangunan, naik: tinggi lengkung jembatan }] */
export const RUAS = [
  ['rn', 're', 'jalan', busur(0)], ['re', 'rs', 'jalan', busur(1)], ['rs', 'rw', 'jalan', busur(2)], ['rw', 'rn', 'jalan', busur(3)],
  ['k21', 'rn', 'bulevar'], ['rs', 'k23', 'bulevar'], ['k12', 'rw', 'bulevar'], ['re', 'k32', 'bulevar'],
  ...[0, 1, 2, 3].flatMap((i) => [0, 1, 2, 3, 4].flatMap((j) => (j === 2 && (i === 1 || i === 2) ? [] : [[kisi(i, j), kisi(i + 1, j), j === 2 ? 'bulevar' : 'jalan', [], G]]))),
  ...[0, 1, 2, 3].flatMap((j) => [0, 1, 2, 3, 4].flatMap((i) => (i === 2 && (j === 1 || j === 2) ? [] : [[kisi(i, j), kisi(i, j + 1), i === 2 ? 'bulevar' : 'jalan', [], G]]))),
  // pantai timur: dua jembatan panjang dan jalan hotel
  ['k41', 'b2', 'jembatan', [[520, -165], [760, -160]], { naik: 14 }], ['k43', 'b3', 'jembatan', [[520, 165], [760, 160]], { naik: 14 }],
  ['b1', 'b2', 'jalan', [], G], ['b2', 'b3', 'bulevar', [], G], ['b3', 'b4', 'jalan', [], G],
  // kepulauan
  ['j0', 'j1', 'jembatan', [[-256, 1480]], { naik: 8 }], ['j1', 'p1', 'jembatan', [[-270, 1840]], { naik: 9 }], ['p1', 'p2', 'jalan', [], G], ['p1', 'i1', 'jembatan', [[-540, 2065]], { naik: 13 }],
  ...ruas('pulau', [['i1', 'i2', 'jalan', [[-960, 340]]], ['i2', 'i3', 'jalan', [[-1150, 330]]], ['i3', 'i4', 'jalan', [[-1145, 140]]], ['i4', 'i1', 'jalan', [[-950, 130]]], ['i2', 'i5', 'jembatan', [[-1105, 490]], { naik: 7 }], ['i2', 'i6', 'jembatan', [[-950, 510]], { naik: 7 }], ['i4', 'i7', 'jembatan', [[-1140, 10]], { naik: 7 }], ['i5', 'i6', 'jembatan', [[-1000, 690]], { naik: 9 }]]),
  ['i3', 'j2', 'jembatan', [[-1230, 2090]], { naik: 9 }], ['j2', 'jb', 'jembatan', [[-1505, 2118]], { naik: 5 }], ['jb', 'q5', 'jalan', [[-1590, 2170]]], ['q4', 'q5', 'landasan'],
  // hutan
  ...ruas('hutan', [['f1', 'f2', 'tanah', [[-340, -530]]], ['f2', 'f3', 'tanah', [[-450, -710]]], ['f3', 'f4', 'kayu', [[-735, -815]], { naik: 3 }], ['f4', 'f5', 'tanah', [[-1040, -780]]], ['f5', 'f6', 'tanah', [[-1080, -560]]], ['f7', 'f6', 'kayu', [[-800, -490]], { naik: 3 }], ['f2', 'f7', 'tanah', [[-520, -560]]], ['f3', 'f8', 'tanah', [[-470, -890]]], ['f8', 'f9', 'tanah', [[-360, -1120]]], ['f9', 'f10', 'tanah', [[-500, -1330]]], ['f10', 'f11', 'tanah', [[-820, -1310]]], ['f11', 'f4', 'tanah', [[-990, -1000]]]]),
  // gunung
  ...ruas('salju', [['s1', 's2', 'jalan', [[370, -570]]], ['s2', 's3', 'salju', [[510, -690]]], ['s3', 's4', 'salju', [[730, -640]]], ['s4', 's5', 'salju', [[1010, -640]]], ['s5', 's6', 'salju', [[1230, -870]]], ['s6', 's7', 'salju', [[1220, -1150]]], ['s7', 's8', 'salju', [[960, -1350]]], ['s8', 's9', 'salju', [[640, -1310]]], ['s9', 's10', 'salju', [[450, -1090]]], ['s10', 's2', 'salju', [[400, -800]]],
    ['s9', 'puncak', 'salju', [[680, -1240], [860, -1230], [1000, -1130], [1010, -970], [900, -845], [740, -840], [645, -950], [670, -1090], [790, -1145], [900, -1070], [895, -960]], { rata: true }]]),
  // futuristik
  ...ruas('masa', [['u1', 'u2', 'bulevar', [], G], ['u2', 'u3', 'jalan', [[790, -40]], G], ['u3', 'u4', 'jalan', [[1010, -70]], G], ['u4', 'u5', 'jalan', [[1200, 130]], G], ['u5', 'u6', 'jalan', [[1110, 390]], G], ['u6', 'u7', 'jalan', [[850, 400]], G], ['u7', 'u2', 'jalan', [[690, 180]], G], ['u7', 'u8', 'jalan', [[640, 360]]], ['u4', 'ob', 'jalan', [[1230, -70]]], ['u2', 'u5', 'layang', [[860, 130], [1030, 150]], { naik: 15 }]]),
  ['u1', 'u8', 'jalan', [[-150, -1200]]], ['u7', 'r2', 'layang', [[230, -930], [400, -760]], { naik: 17 }],
  // bandara dan pelabuhan
  ...ruas('bandara', [['a1', 'a2', 'jalan', [[90, 680]]], ['c1', 'a2', 'jalan'], ['a2', 'a3', 'jalan'], ['a3', 'a5', 'jalan', [[850, 850]]], ['a8', 'a5', 'jalan', [[1130, 810]]], ['a5', 'a7', 'jalan', [[1120, 1100]]], ['a7', 'a6', 'jalan', [[760, 1300]]], ['a6', 'c2', 'jalan', [[120, 1300]]], ['c1', 'c2', 'jalan', [[-190, 1070]]], ['q1', 'q2', 'landasan'], ['q2', 'q3', 'landasan'], ['a3', 'q2', 'jalan'], ['c1', 'q1', 'jalan', [[-60, 1010]]], ['q3', 'a7', 'jalan', [[1040, 1160]]]]),
  // jalan raya: lingkar timur
  ['k40', 'r2', 'raya', [[390, -400], [450, -510]]], ['r2', 'u5', 'raya', [[640, -780], [640, -960]]], ['k30', 'u6', 'raya', [[200, -460], [330, -660], [380, -820]]], ['ob', 'n1', 'raya', [[615, -1690], [640, -1850], [560, -2000], [440, -2110]]],
  // lingkar utara
  ['n1', 'n2', 'jalan', [], G], ['n2', 's7', 'jalan', [[110, -2470]]], ['n1', 's6', 'jalan', [[220, -2150]]], ['s8', 'w1', 'raya', [[-600, -2600], [-900, -2480]]], ['s9', 'w1', 'jalan', [[-850, -2330]]], ['w1', 'w2', 'raya', [[-1290, -2060]], G], ['w1', 's15', 'jalan', [[-1060, -2110]]], ['s15', 's10', 'jalan', [[-880, -2060]]], ['s15', 's1', 'jalan', [[-960, -1780]]],
  // lingkar barat
  ['w2', 'w3', 'raya', [[-1560, -1560]]], ['w2', 'f11', 'jalan', [[-1420, -1560]]], ['w3', 'w4', 'raya', [[-1720, -1000]]], ['w3', 'f5', 'jalan', [[-1540, -1020]]], ['w4', 'w5', 'raya', [], G], ['w4', 'f5', 'jalan', [[-1610, -820]]], ['w5', 'w6', 'raya', [], G], ['w5', 'f6', 'jalan', [[-1550, -580]]], ['w6', 'w7', 'jembatan', [[-1650, -95]], { naik: 6 }], ['w7', 'w8', 'raya', [[-1630, 200]]], ['w8', 'c1', 'raya', [[-1590, 520]]],
  // lintas tengah
  ['s1', 'f9', 'tanah', [[-830, -1510]]], ['s1', 'u1', 'raya', [[-680, -1560], [-420, -1500], [-230, -1440]]], ['s4', 'u3', 'jalan', [[0, -1660], [180, -1590]]], ['u8', 'f1', 'raya', [[-260, -930], [-470, -740]]], ['k10', 'f1', 'raya', [[-220, -410], [-450, -540]]], ['f1', 'f7', 'jalan', [[-850, -590]]],
  ['k02', 'm1', 'raya', [[-560, -30]]], ['m1', 'm2', 'raya', [[-1050, 20]]], ['m2', 'w7', 'raya', [[-1460, 120]]], ['m1', 'f7', 'jalan', [[-900, -330]]], ['m2', 'a1', 'raya', [[-1290, 230]]], ['k03', 'm3', 'jalan', [[-450, 200]]], ['m1', 'm3', 'tanah', [[-720, 130]]], ['m3', 'a3', 'tanah', [[-660, 440]]], ['w8', 'a1', 'jalan', [[-1450, 330]]],
  // selatan
  ['k24', 'a8', 'raya', [[-20, 390], [-110, 460]]], ['k44', 'v1', 'raya', [[340, 460], [320, 620]], G], ['v1', 'v2', 'raya', [[190, 870]], G], ['v2', 'j0', 'raya', [[-60, 1150]]], ['v2', 'a5', 'jalan', [[-120, 850]]], ['a7', 'j0', 'raya', [[-280, 1190]]], ['m3', 'a8', 'jalan', [[-420, 390]]],
];

/** Halte (perjalanan cepat): simpang, nama, dan zonanya. Yang pertama di tiap zona = tempat mulai bila guru memilih zona itu. */
export const HALTE = [
  { id: 'k23', nama: 'Halte Sekolah', zona: 'kota' }, { id: 'k11', nama: 'Halte Pasar', zona: 'kota' }, { id: 'k33', nama: 'Halte Balai Kota', zona: 'kota' }, { id: 'b3', nama: 'Pantai Timur', zona: 'kota' },
  { id: 'p1', nama: 'Kota Pulau', zona: 'pantai' }, { id: 'i3', nama: 'Pulau Mercusuar', zona: 'pantai' }, { id: 'i6', nama: 'Pulau Karang', zona: 'pantai' }, { id: 'jb', nama: 'Pangkalan Laut', zona: 'pantai' },
  { id: 'f2', nama: 'Gerbang Hutan', zona: 'hutan' }, { id: 'f9', nama: 'Air Terjun', zona: 'hutan' }, { id: 'f5', nama: 'Kemah Lembah', zona: 'hutan' }, { id: 'w4', nama: 'Kota Pantai Barat', zona: 'hutan' },
  { id: 'a2', nama: 'Terminal Bandara', zona: 'bandara', bandara: true }, { id: 'c1', nama: 'Pelabuhan Kontainer', zona: 'bandara' }, { id: 'a7', nama: 'Hanggar Timur', zona: 'bandara', bandara: true }, { id: 'm2', nama: 'Simpang Ladang', zona: 'bandara' },
  { id: 's3', nama: 'Pos Salju', zona: 'salju' }, { id: 's7', nama: 'Gua Es', zona: 'salju' }, { id: 'puncak', nama: 'Puncak Djawas', zona: 'salju' }, { id: 'n1', nama: 'Kota Utara', zona: 'salju' },
  { id: 'u2', nama: 'Stasiun Surya', zona: 'masa' }, { id: 'ob', nama: 'Observatorium', zona: 'masa' }, { id: 'u6', nama: 'Terminal Layang', zona: 'masa' }, { id: 'u8', nama: 'Tepi Danau', zona: 'masa' },
];
/** Tanjakan lompat di ruas jalan: [dari, ke, letak 0–1]. */
export const TANJAKAN = [['k02', 'm1', 0.5], ['k44', 'v1', 0.55], ['i2', 'i3', 0.5], ['i1', 'i2', 0.5], ['f1', 'f2', 0.5], ['f8', 'f9', 0.5], ['f5', 'f6', 0.5], ['w3', 'w4', 0.5], ['a2', 'a3', 0.5], ['q1', 'q2', 0.5], ['a7', 'a6', 0.5], ['m2', 'w7', 0.5], ['m1', 'm3', 0.5], ['s1', 's2', 0.5], ['s4', 's5', 0.5], ['w1', 'w2', 0.5], ['ob', 'n1', 0.7], ['r2', 'u5', 0.6], ['s1', 'u1', 0.7], ['u8', 'f1', 0.3], ['k30', 'u6', 0.5]];
/** Bantalan mendarat di samping simpang: [simpang, geser x, geser z]. */
export const BANTALAN = [['k33', 34, 34], ['b4', -44, 10], ['i3', 40, -6], ['i6', 0, -42], ['jb', 10, -44], ['f2', 34, -26], ['f5', 44, 0], ['f9', 40, 6], ['w4', 46, 6], ['a2', 60, 52], ['a7', -90, -60], ['c1', -60, 70], ['m2', 0, -46], ['s3', 0, 46], ['s7', -46, 10], ['w1', -46, 30], ['ob', 44, 30], ['u8', 0, 44], ['u6', 40, 48], ['v1', 48, 0]];
export const geserZona = GESER;
