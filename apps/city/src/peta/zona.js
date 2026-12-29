/** Denah kota: 6 zona dalam satu pulau 3 × 3 km, simpang, ruas jalan, dan tempat bernama. x = timur, z = selatan, satuan meter. */
export const SETENGAH = 1500;

export const ZONA = [
  { id: 'kota', nama: 'Pusat Kota & Sekolah', pendek: 'Pusat Kota', warna: '#ff9f43', pusat: [0, 0], ket: 'Bundaran, taman, gedung warna-warni' },
  { id: 'pantai', nama: 'Pesisir & Kepulauan', pendek: 'Pantai', warna: '#2ec4f1', pusat: [-900, 260], ket: 'Dermaga, jembatan laut, empat pulau' },
  { id: 'hutan', nama: 'Hutan Tropis & Lembah Sungai', pendek: 'Hutan', warna: '#3fbf5f', pusat: [-690, -880], ket: 'Jalur tanah, air terjun, jembatan kayu' },
  { id: 'bandara', nama: 'Bandara & Kontainer', pendek: 'Bandara', warna: '#ffd23c', pusat: [330, 1060], ket: 'Landasan pacu, hanggar, derek pelabuhan' },
  { id: 'salju', nama: 'Pegunungan Salju & Gua Es', pendek: 'Salju', warna: '#a9d8ff', pusat: [800, -980], ket: 'Tanjakan berkelok, jalan licin, terowongan es' },
  { id: 'masa', nama: 'Distrik Futuristik & Observatorium', pendek: 'Futuristik', warna: '#b07bff', pusat: [980, 180], ket: 'Jalan layang bercahaya, stasiun surya' },
];
export const zonaDari = (id) => ZONA.find((z) => z.id === id) ?? ZONA[0];
/** Zona terdekat; jarak dibagi jangkauan supaya zona besar tidak termakan kota. */
const JANGKAU = { kota: 1, pantai: 1.15, hutan: 1.15, bandara: 1.15, salju: 1.25, masa: 1 };
export function zonaDi(x, z) {
  let [m, i] = [1e9, 0];
  ZONA.forEach((q, n) => {
    const d = Math.hypot(x - q.pusat[0], z - q.pusat[1]) / JANGKAU[q.id];
    if (d < m) (m = d), (i = n);
  });
  return ZONA[i];
}

export const PUNCAK = [800, -1000];
/** Sungai dari danau air terjun ke laut. */
export const SUNGAI = [[-620, -1130], [-690, -960], [-735, -800], [-820, -640], [-795, -480], [-800, -330], [-780, -180]];
export const PULAU = [[-1050, 240, 215], [-1170, 640, 135], [-830, 660, 120], [-1240, -90, 115]];
export const TEBING = [-620, -1232];

/** Simpang: [x, z, tinggi?]. Simpang tanpa tinggi mengikuti tanah. */
export const SIMPANG = {
  // timur laut: gunung
  s1: [300, -480], s2: [430, -640, 30], s3: [600, -690, 50], s4: [860, -590, 52], s5: [1130, -740], s6: [1260, -1010], s7: [1110, -1270], s8: [790, -1340], s9: [530, -1210, 60], s10: [420, -950, 46], s15: [-40, -1110], puncak: [800, -1000, 158],
  // barat laut: hutan
  f1: [-250, -460], f2: [-400, -610], f3: [-540, -780], f4: [-930, -830], f5: [-1090, -670], f6: [-1000, -480], f7: [-620, -470], f8: [-440, -1000], f9: [-390, -1240], f10: [-640, -1345, 12], f11: [-940, -1190, 16],
  // pantai dan pulau
  p0: [-470, -250], p1: [-490, 180], p2: [-430, 520], p3: [-320, 790], i1: [-900, 235], i2: [-1050, 375], i3: [-1190, 235], i4: [-1050, 105], i5: [-1150, 610], i6: [-850, 640], i7: [-1215, -85],
  // timur: futuristik
  u1: [520, 0], u2: [700, 50], u3: [900, -90], u4: [1120, 10], u5: [1190, 270], u6: [980, 430], u7: [740, 300], u8: [540, 390], ob: [1290, -190],
  // selatan: bandara dan pelabuhan
  a1: [30, 530], a2: [150, 820], a3: [600, 840], a5: [1070, 930], a6: [430, 1290], a7: [1060, 1260], a8: [1130, 680], c1: [-200, 870], c2: [-190, 1270], q1: [40, 1100], q2: [600, 1100], q3: [980, 1100],
};
const GX = [-330, -175, 0, 175, 330];
const GZ = [-300, -155, 0, 155, 300];
const kisi = (i, j) => (i === 2 && j === 2 ? null : `k${i}${j}`);
for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if (kisi(i, j)) SIMPANG[kisi(i, j)] = [GX[i], GZ[j]];
export const BUNDARAN = 38;
Object.assign(SIMPANG, { rn: [0, -BUNDARAN], re: [BUNDARAN, 0], rs: [0, BUNDARAN], rw: [-BUNDARAN, 0] });

/** lebar jalan, kesat (1 = aspal), kecepatan */
export const JENIS = {
  jalan: { lebar: 13, kesat: 1 }, bulevar: { lebar: 19, kesat: 1 }, tanah: { lebar: 10, kesat: 0.78 }, salju: { lebar: 12, kesat: 0.55 }, jembatan: { lebar: 14, kesat: 1 }, kayu: { lebar: 9, kesat: 0.85 }, layang: { lebar: 14, kesat: 1.05 }, landasan: { lebar: 44, kesat: 1 },
};
const lengkung = (a, s) => [Math.sin(a) * BUNDARAN * s, -Math.cos(a) * BUNDARAN * s];
const busur = (n) => [1, 2, 3].map((k) => lengkung(((n + k / 4) * Math.PI) / 2, 1));
/** [dari, ke, jenis, titik antara, { tepi: 'gedung' = deretan bangunan, naik: tinggi lengkung jembatan }] */
export const RUAS = [
  ['rn', 're', 'jalan', busur(0)], ['re', 'rs', 'jalan', busur(1)], ['rs', 'rw', 'jalan', busur(2)], ['rw', 'rn', 'jalan', busur(3)],
  ['k21', 'rn', 'bulevar'], ['rs', 'k23', 'bulevar'], ['k12', 'rw', 'bulevar'], ['re', 'k32', 'bulevar'],
  ...[0, 1, 2, 3].flatMap((i) => [0, 1, 2, 3, 4].flatMap((j) => (j === 2 && (i === 1 || i === 2) ? [] : [[kisi(i, j), kisi(i + 1, j), j === 2 ? 'bulevar' : 'jalan', [], { tepi: 'gedung' }]]))),
  ...[0, 1, 2, 3].flatMap((j) => [0, 1, 2, 3, 4].flatMap((i) => (i === 2 && (j === 1 || j === 2) ? [] : [[kisi(i, j), kisi(i, j + 1), i === 2 ? 'bulevar' : 'jalan', [], { tepi: 'gedung' }]]))),
  // pantai
  ['k02', 'p1', 'bulevar', [[-420, 60]]], ['p0', 'p1', 'jalan', [[-505, -120], [-520, 40]]], ['p1', 'p2', 'jalan', [[-485, 350]]], ['p2', 'p3', 'jalan', [[-400, 670]]], ['k01', 'p0', 'jalan', [[-400, -180]]], ['k04', 'p2', 'jalan', [[-370, 420]]],
  ['p1', 'i1', 'jembatan', [[-690, 215]], { naik: 13 }],
  ['i1', 'i2', 'jalan', [[-960, 340]]], ['i2', 'i3', 'jalan', [[-1150, 330]]], ['i3', 'i4', 'jalan', [[-1145, 140]]], ['i4', 'i1', 'jalan', [[-950, 130]]],
  ['i2', 'i5', 'jembatan', [[-1105, 490]], { naik: 7 }], ['i2', 'i6', 'jembatan', [[-950, 510]], { naik: 7 }], ['i4', 'i7', 'jembatan', [[-1140, 10]], { naik: 7 }], ['i5', 'i6', 'jembatan', [[-1000, 690]], { naik: 9 }],
  // hutan
  ['k10', 'f1', 'jalan', [[-200, -380]]], ['f1', 'f2', 'tanah', [[-340, -530]]], ['f2', 'f3', 'tanah', [[-450, -710]]], ['f3', 'f4', 'kayu', [[-735, -815]], { naik: 3 }], ['f4', 'f5', 'tanah', [[-1040, -780]]], ['f5', 'f6', 'tanah', [[-1080, -560]]], ['f7', 'f6', 'kayu', [[-800, -490]], { naik: 3 }], ['f2', 'f7', 'tanah', [[-520, -560]]], ['p0', 'f7', 'jalan', [[-540, -360]]],
  ['f3', 'f8', 'tanah', [[-470, -890]]], ['f8', 'f9', 'tanah', [[-360, -1120]]], ['f9', 'f10', 'tanah', [[-500, -1330]]], ['f10', 'f11', 'tanah', [[-820, -1310]]], ['f11', 'f4', 'tanah', [[-990, -1000]]],
  // gunung
  ['k30', 's1', 'jalan', [[230, -390]]], ['s1', 's2', 'jalan', [[370, -570]]], ['s2', 's3', 'salju', [[510, -690]]], ['s3', 's4', 'salju', [[730, -640]]], ['s4', 's5', 'salju', [[1010, -640]]], ['s5', 's6', 'salju', [[1230, -870]]], ['s6', 's7', 'salju', [[1220, -1150]]], ['s7', 's8', 'salju', [[960, -1350]]], ['s8', 's9', 'salju', [[640, -1310]]], ['s9', 's10', 'salju', [[450, -1090]]], ['s10', 's2', 'salju', [[400, -800]]],
  ['s9', 'puncak', 'salju', [[680, -1240], [860, -1230], [1000, -1130], [1010, -970], [900, -845], [740, -840], [645, -950], [670, -1090], [790, -1145], [900, -1070], [895, -960]], { rata: true }],
  ['f9', 's15', 'tanah', [[-220, -1200]]], ['s15', 's10', 'jalan', [[200, -1010]]], ['f1', 's1', 'jalan', [[20, -540]]],
  // futuristik
  ['k42', 'u1', 'bulevar', [], { tepi: 'gedung' }], ['u1', 'u2', 'bulevar', [], { tepi: 'gedung' }], ['u2', 'u3', 'jalan', [[790, -40]], { tepi: 'gedung' }], ['u3', 'u4', 'jalan', [[1010, -70]], { tepi: 'gedung' }], ['u4', 'u5', 'jalan', [[1200, 130]], { tepi: 'gedung' }], ['u5', 'u6', 'jalan', [[1110, 390]], { tepi: 'gedung' }], ['u6', 'u7', 'jalan', [[850, 400]], { tepi: 'gedung' }], ['u7', 'u2', 'jalan', [[690, 180]], { tepi: 'gedung' }], ['u7', 'u8', 'jalan', [[640, 360]]], ['k44', 'u8', 'jalan', [[430, 360]]], ['u4', 'ob', 'jalan', [[1230, -70]]], ['s4', 'u3', 'jalan', [[830, -340]]],
  ['u2', 'u5', 'layang', [[860, 130], [1030, 150]], { naik: 15 }], ['u6', 'a3', 'layang', [[930, 600], [760, 720]], { naik: 19 }],
  // bandara dan pelabuhan
  ['k24', 'a1', 'bulevar', [[0, 410]]], ['a1', 'a2', 'jalan', [[90, 680]]], ['a1', 'u8', 'jalan', [[300, 500]]], ['a1', 'p2', 'jalan', [[-200, 560]]], ['p3', 'c1', 'jalan', [[-270, 840]]], ['c1', 'a2', 'jalan'], ['a2', 'a3', 'jalan'], ['a3', 'a5', 'jalan', [[850, 850]]], ['u6', 'a8', 'jalan', [[1080, 540]]], ['a8', 'a5', 'jalan', [[1130, 810]]], ['a5', 'a7', 'jalan', [[1120, 1100]]], ['a7', 'a6', 'jalan', [[760, 1300]]], ['a6', 'c2', 'jalan', [[120, 1300]]], ['c1', 'c2', 'jalan', [[-190, 1070]]],
  ['q1', 'q2', 'landasan'], ['q2', 'q3', 'landasan'], ['a3', 'q2', 'jalan'], ['c1', 'q1', 'jalan', [[-60, 1010]]], ['q3', 'a7', 'jalan', [[1040, 1160]]],
];

/** Halte (perjalanan cepat): simpang, nama, dan zonanya. Yang pertama di tiap zona = tempat mulai bila guru memilih zona itu. */
export const HALTE = [
  { id: 'k23', nama: 'Halte Sekolah', zona: 'kota' }, { id: 'k11', nama: 'Halte Pasar', zona: 'kota' }, { id: 'k33', nama: 'Halte Balai Kota', zona: 'kota' },
  { id: 'p1', nama: 'Dermaga Pantai', zona: 'pantai' }, { id: 'i3', nama: 'Pulau Mercusuar', zona: 'pantai' }, { id: 'i6', nama: 'Pulau Karang', zona: 'pantai' },
  { id: 'f2', nama: 'Gerbang Hutan', zona: 'hutan' }, { id: 'f9', nama: 'Air Terjun', zona: 'hutan' }, { id: 'f5', nama: 'Kemah Lembah', zona: 'hutan' },
  { id: 'a2', nama: 'Terminal Bandara', zona: 'bandara', bandara: true }, { id: 'c1', nama: 'Pelabuhan Kontainer', zona: 'bandara' }, { id: 'a7', nama: 'Hanggar Timur', zona: 'bandara', bandara: true },
  { id: 's3', nama: 'Pos Salju', zona: 'salju' }, { id: 's7', nama: 'Terowongan Es', zona: 'salju' }, { id: 'puncak', nama: 'Puncak Djawas', zona: 'salju' },
  { id: 'u2', nama: 'Stasiun Surya', zona: 'masa' }, { id: 'ob', nama: 'Observatorium', zona: 'masa' }, { id: 'u6', nama: 'Terminal Layang', zona: 'masa' },
];
/** Tanjakan lompat di ruas jalan: [dari, ke, letak 0–1]. */
export const TANJAKAN = [['k02', 'p1', 0.55], ['p1', 'p2', 0.5], ['i2', 'i3', 0.5], ['f1', 'f2', 0.5], ['f8', 'f9', 0.5], ['f5', 'f6', 0.5], ['a2', 'a3', 0.5], ['q1', 'q2', 0.5], ['a7', 'a6', 0.5], ['s1', 's2', 0.5], ['s4', 's5', 0.5], ['s15', 's10', 0.5], ['u6', 'a8', 0.5], ['s4', 'u3', 0.6], ['a1', 'u8', 0.5], ['f1', 's1', 0.5]];
/** Bantalan mendarat di samping simpang: [simpang, geser x, geser z]. */
export const BANTALAN = [['k33', 34, 34], ['p2', 48, 10], ['i3', 40, -6], ['i6', 0, -42], ['f2', 34, -26], ['f5', 44, 0], ['f9', 40, 6], ['a2', 60, 52], ['a7', -90, -60], ['c1', -60, 70], ['s3', 0, 46], ['s7', -46, 10], ['ob', 44, 30], ['u8', 40, 40], ['u6', 40, 48], ['s15', 0, 46]];
