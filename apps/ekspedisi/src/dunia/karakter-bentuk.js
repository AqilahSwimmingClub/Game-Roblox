/**
 * Bagian tubuh yang membedakan 33 karakter. Tiap bentuk dipakai bersama (warnanya diberikan per siswa),
 * jadi satu kelas dengan 33 karakter berbeda tetap ringan digambar.
 */
import * as THREE from 'three';
import { bagian, bola, kapsul, kotakHalus, satukan, tabung } from './alat.js';

const { sin, cos, PI, sqrt } = Math;
const PUTIH = 0xffffff;
const abu = (f) => new THREE.Color(f, f, f);
const Y = 1.5; // tengah kepala

/** Bola berongga: hanya segitiga yang lolos `pakai` (diukur dari tengah kepala) yang tersisa. */
function cangkang(r, pakai, a = 22, b = 16) {
  const g = bola(r, a, b).toNonIndexed();
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const P = [];
  const N = [];
  for (let i = 0; i < p.count; i += 3) {
    const t = [0, 1, 2].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]);
    const c = [0, 1, 2].map((k) => (t[0][k] + t[1][k] + t[2][k]) / 3);
    if (!pakai(...c)) continue;
    t.forEach((v, k) => (P.push(...v), N.push(n.getX(i + k), n.getY(i + k), n.getZ(i + k))));
  }
  const h = new THREE.BufferGeometry();
  h.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  h.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
  return h;
}
const pipa = (titik, r, tutup = false, ruas = 28, sisi = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(titik.map((t) => new THREE.Vector3(...t)), tutup), ruas, r, sisi, tutup);
const bulu = (_x, y, z) => abu(0.86 + 0.14 * sin(y * 46 + z * 20)); // helai rambut samar

// ---------- wajah ----------
const mata = (s, lentik) => [
  bagian(bola(0.052, 9, 6), PUTIH, { p: [s * 0.1, 1.53, 0.215], s: [0.95, 1.2, 0.5] }),
  bagian(bola(0.034, 8, 6), 0x2b1c14, { p: [s * 0.098, 1.528, 0.241], s: [1, 1.25, 0.5] }),
  bagian(bola(0.011, 5, 4), PUTIH, { p: [s * 0.098 + 0.014, 1.548, 0.258] }),
  ...(lentik ? [0, 1, 2].map((i) => bagian(kapsul(0.007, 0.034, 2, 4), 0x20140f, { p: [s * (0.118 + i * 0.018), 1.585 - i * 0.012, 0.226 - i * 0.012], r: [0, 0, -s * (0.35 + i * 0.4)] })) : []),
];
const alis = (s, tebal, miring) => bagian(kapsul(tebal, 0.055, 2, 5), 0x2e1c12, { p: [s * 0.1, 1.622, 0.222], r: [0, 0, PI / 2 + s * miring] });
const pipi = (s) => bagian(bola(0.045, 7, 4), 0xf08d7c, { p: [s * 0.165, 1.445, 0.19], s: [1, 0.7, 0.45] });
const senyum = (r = 0.062) => bagian(new THREE.TorusGeometry(r, 0.013, 5, 10, PI), 0x9b3f33, { p: [0, 1.425, 0.236], r: [0.15, 0, PI] });
const tawa = () => [bagian(bola(0.062, 12, 8), 0x8c2f2a, { p: [0, 1.405, 0.222], s: [1.1, 0.75, 0.4] }), bagian(kotakHalus(0.095, 0.026, 0.02, 0.008), PUTIH, { p: [0, 1.428, 0.244] })];
const pejam = (s) => bagian(new THREE.TorusGeometry(0.04, 0.012, 5, 10, PI), 0x2b1c14, { p: [s * 0.1, 1.515, 0.246], r: [-0.05, s * 0.3, 0] });
const dua = (f) => [-1, 1].map(f);

// ---------- rambut (di bawah topi) ----------
const dasar = (r = 0.281, bawah = -0.17) => bagian(cangkang(r, (x, y, z) => y > bawah && (z < 0.06 + y * 0.35 || y > 0.13)), bulu, { p: [0, Y + 0.005, -0.008] });
const poni = (dari, sampai, turun = 0.05, n = 7) =>
  Array.from({ length: n }, (_, i) => {
    const a = dari + ((sampai - dari) * i) / (n - 1);
    return bagian(kapsul(0.027, turun, 2, 5), abu(0.88 + (i % 2) * 0.12), { p: [sin(a) * 0.255, 1.652 - turun * 0.35, cos(a) * 0.25], r: [0, 0, (dari + sampai) * 0.35] });
  });
const gumpalan = (n, r, jari, y0, y1, dari = 0.95) =>
  Array.from({ length: n }, (_, i) => {
    const t = (i * 0.618) % 1;
    const a = dari + (i / (n - 1)) * (2 * PI - dari * 2);
    return bagian(bola(r * (0.85 + ((i * 7) % 5) * 0.07), 7, 5), abu(0.84 + ((i * 3) % 4) * 0.05), { p: [sin(a) * jari, y0 + (y1 - y0) * t, cos(a) * jari] });
  });
const helaian = (sudut, y1, r = 0.05, jari = 0.25) =>
  sudut.map((a, i) => bagian(pipa([[sin(a) * jari, 1.6, cos(a) * jari], [sin(a) * (jari + 0.035), (1.6 + y1) / 2, cos(a) * (jari + 0.03)], [sin(a) * (jari + 0.02), y1, cos(a) * (jari + 0.03)]], r, false, 4, 5), abu(0.86 + (i % 2) * 0.12)));
const ujung = (sudut, y1, r = 0.05, jari = 0.25) => sudut.map((a, i) => bagian(bola(r, 6, 4), abu(0.86 + (i % 2) * 0.12), { p: [sin(a) * (jari + 0.02), y1, cos(a) * (jari + 0.03)] }));
const juntai = (sudut, y1, r, jari) => [...helaian(sudut, y1, r, jari), ...ujung(sudut, y1, r, jari)];
const keliling = (n, dari = 1.25) => Array.from({ length: n }, (_, i) => dari + (i / (n - 1)) * (2 * PI - dari * 2));

// ---------- hijab ----------
const lipat = (x, y, z) => abu(0.9 + 0.1 * sin(Math.atan2(x, z) * 9 + y * 5));
const bukaan = (x, y) => (x / 0.198) ** 2 + ((y + 0.005) / 0.178) ** 2;
const kerudung = () => [
  bagian(cangkang(0.302, (x, y, z) => z < 0 || bukaan(x, y) > 1, 30, 24), lipat, { p: [0, Y, -0.004] }),
  bagian(pipa(Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * 2 * PI;
    const [x, y] = [cos(a) * 0.2, sin(a) * 0.18 - 0.005];
    return [x, Y + y, sqrt(0.302 ** 2 - x * x - y * y) - 0.004];
  }), 0.017, true, 40, 6), abu(0.82)),
];
/** Kain yang jatuh dari leher ke bahu; `titik` = [jari-jari, tinggi] dari atas ke bawah. */
const kain = (titik, pipih = 0.78) => bagian(new THREE.LatheGeometry(titik.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 26), lipat, { s: [1, 1, pipih] });

export const BENTUK = {
  // kulit (warnanya mengikuti karakter)
  kepala: () => [bagian(bola(0.27, 18, 14), PUTIH, { p: [0, Y, 0], s: [1, 1.02, 0.96] }), bagian(bola(0.03, 8, 6), abu(0.88), { p: [0, 1.478, 0.262] }), bagian(tabung(0.1, 0.11, 0.16, 10), abu(0.92), { p: [0, 1.23, 0] })],
  telinga: () => dua((s) => bagian(bola(0.058, 8, 6), abu(0.95), { p: [s * 0.265, 1.49, 0] })),
  lengan: () => [bagian(kapsul(0.058, 0.17, 3, 8), PUTIH, { p: [0, -0.28, 0.01] })],
  tangan: () => [bagian(bola(0.075, 9, 7), PUTIH, { p: [0, -0.42, 0.015] })],
  betis: () => [bagian(kapsul(0.07, 0.12, 4, 8), PUTIH, { p: [0, -0.35, 0] })],
  // wajah
  biasa: () => [...dua((s) => [...mata(s), alis(s, 0.012, 0.12), pipi(s)]), senyum()],
  tegas: () => [...dua((s) => [...mata(s), alis(s, 0.019, -0.16), pipi(s)]), senyum(0.05)],
  tawa: () => [...dua((s) => [...mata(s), alis(s, 0.013, 0.25), pipi(s)]), ...tawa()],
  riang: () => [...dua((s) => [pejam(s), alis(s, 0.012, 0.2), pipi(s)]), ...tawa()],
  lentik: () => [...dua((s) => [...mata(s, true), alis(s, 0.009, 0.16), pipi(s)]), senyum(0.055)],
  manis: () => [...dua((s) => [...mata(s, true), alis(s, 0.009, 0.22), pipi(s)]), ...tawa()],
  bintik: () => dua((s) => [[0.13, 1.475], [0.165, 1.482], [0.148, 1.452], [0.185, 1.457]].map(([x, y]) => bagian(bola(0.0085, 5, 4), 0x8a4f2e, { p: [s * x, y, sqrt(0.268 ** 2 - x * x) * 0.985] }))),
  bulat: () => [...dua((s) => [bagian(new THREE.TorusGeometry(0.078, 0.011, 6, 20), 0x2c2f3a, { p: [s * 0.1, 1.525, 0.272], r: [0, s * 0.16, 0] }), bagian(tabung(0.008, 0.008, 0.25, 5), 0x2c2f3a, { p: [s * 0.225, 1.53, 0.145], r: [PI / 2, 0, s * 0.36] })]), bagian(tabung(0.009, 0.009, 0.05, 5), 0x2c2f3a, { p: [0, 1.535, 0.283], r: [0, 0, PI / 2] })],
  kotak: () => [...dua((s) => [...[-1, 1].flatMap((t) => [bagian(kapsul(0.011, 0.125, 2, 5), 0xb3342f, { p: [s * 0.1, 1.525 + t * 0.06, 0.274], r: [0, s * 0.16, PI / 2] }), bagian(kapsul(0.011, 0.11, 2, 5), 0xb3342f, { p: [s * 0.1 + t * 0.072, 1.525, 0.272 - s * t * 0.012] })]), bagian(tabung(0.008, 0.008, 0.25, 5), 0xb3342f, { p: [s * 0.225, 1.53, 0.145], r: [PI / 2, 0, s * 0.36] })]), bagian(tabung(0.009, 0.009, 0.05, 5), 0xb3342f, { p: [0, 1.535, 0.283], r: [0, 0, PI / 2] })],
  // rambut laki-laki
  pendek: () => [dasar(), ...poni(-0.75, 0.75, 0.015, 8)],
  cepak: () => [dasar(0.276, -0.12)],
  poni: () => [dasar(), ...poni(-0.95, 0.55, 0.05, 10)],
  belah: () => [dasar(0.284, -0.16), ...dua((s) => [0.25, 0.5, 0.78, 1.05].map((a, i) => bagian(kapsul(0.034, 0.05 + i * 0.025, 3, 6), abu(0.88 + (i % 2) * 0.12), { p: [s * sin(a) * 0.262, 1.625 - i * 0.022, cos(a) * 0.256], r: [0, 0, s * 0.75] })))],
  jabrik: () => [dasar(), ...keliling(15, 0.2).map((a, i) => bagian(new THREE.ConeGeometry(0.05, 0.15, 6), abu(0.86 + (i % 2) * 0.14), { p: [sin(a) * 0.29, cos(a) > 0.5 ? 1.61 : 1.53 - (i % 3) * 0.05, cos(a) * 0.28], r: cos(a) > 0.5 ? [PI - 0.35, 0, -sin(a) * 0.5] : [-cos(a) * -1.9, 0, -sin(a) * 1.9] }))],
  keriting: () => [dasar(), ...gumpalan(22, 0.062, 0.265, 1.42, 1.62, 1.0), ...[-0.7, -0.42, -0.14, 0.14, 0.42, 0.7].map((a, i) => bagian(bola(0.042, 8, 6), abu(0.88 + (i % 2) * 0.1), { p: [sin(a) * 0.25, 1.632, cos(a) * 0.245] }))],
  kribo: () => [dasar(0.29), ...gumpalan(26, 0.105, 0.3, 1.4, 1.6, 0.98), ...gumpalan(9, 0.085, 0.27, 1.34, 1.38, 1.6)],
  gondrong: () => [dasar(), ...juntai(keliling(13), 1.32, 0.05, 0.245), ...poni(-0.95, 0.3, 0.06, 7)],
  // rambut perempuan
  kepang: () => [dasar(0.284, -0.16), ...poni(-0.8, 0.8, 0.045, 9), ...dua((s) => Array.from({ length: 7 }, (_, i) => bagian(bola(0.066 - i * 0.004, 9, 7), abu(0.84 + (i % 2) * 0.16), { p: [s * (0.285 + sin(i * 0.5) * 0.015), 1.39 - i * 0.072, 0.03 + i * 0.026], s: [1, 0.85, 1] }))), ...dua((s) => bagian(new THREE.ConeGeometry(0.04, 0.09, 7), abu(0.9), { p: [s * 0.27, 0.83, 0.2], r: [PI, 0, 0] }))],
  kuda: () => [dasar(0.284, -0.15), ...juntai([-1.32, -1.18, 1.18, 1.32], 1.33, 0.036, 0.262), ...poni(-0.85, 0.7, 0.04, 9), bagian(pipa([[0, 1.54, -0.26], [0, 1.56, -0.4], [0, 1.4, -0.5], [0, 1.16, -0.49], [0, 1.02, -0.45]], 0.085, false, 18, 9), bulu), bagian(new THREE.ConeGeometry(0.085, 0.16, 9), abu(0.92), { p: [0, 0.95, -0.44], r: [PI + 0.2, 0, 0] })],
  bob: () => [bagian(cangkang(0.31, (x, y, z) => y > -0.19 && (z < 0.09 || y > 0.13), 24, 16), bulu, { p: [0, Y, -0.012], s: [1.02, 1, 0.98] }), ...juntai(keliling(16, 1.12), 1.345, 0.045, 0.268), ...poni(-0.85, 0.85, 0.06, 11)],
  cepol: () => [dasar(0.284, -0.15), ...poni(-0.75, 0.75, 0.03, 8), ...dua((s) => [bagian(bola(0.12, 12, 9), bulu, { p: [s * 0.335, 1.5, -0.1] }), bagian(new THREE.TorusGeometry(0.07, 0.03, 6, 14), abu(0.82), { p: [s * 0.385, 1.5, -0.1], r: [0, PI / 2, 0] })])],
  panjang: () => [dasar(0.286, -0.16), ...juntai(keliling(17, 1.2), 1.14, 0.056, 0.255), ...poni(-0.9, 0.45, 0.06, 8)],
  ikal: () => [dasar(0.286, -0.16), ...gumpalan(24, 0.08, 0.285, 1.34, 1.6, 1.02), ...gumpalan(18, 0.078, 0.3, 1.08, 1.32, 1.12), ...[-0.7, -0.35, 0, 0.35, 0.7].map((a) => bagian(bola(0.045, 8, 6), abu(0.94), { p: [sin(a) * 0.25, 1.632, cos(a) * 0.245] }))],
  // hiasan rambut
  pitaKepang: () => dua((s) => [bagian(bola(0.055, 9, 7), PUTIH, { p: [s * 0.27, 0.9, 0.185], s: [1.1, 0.5, 1.1] }), ...[-1, 1].map((t) => bagian(bola(0.045, 8, 6), PUTIH, { p: [s * 0.27 + t * 0.05, 0.905, 0.225], s: [1.1, 0.8, 0.5] }))]),
  pitaKuda: () => [bagian(new THREE.TorusGeometry(0.075, 0.032, 7, 14), PUTIH, { p: [0, 1.555, -0.33] }), ...[-1, 1].map((t) => bagian(bola(0.075, 9, 7), PUTIH, { p: [t * 0.09, 1.6, -0.35], s: [1.1, 0.75, 0.5], r: [0, 0, t * 0.4] }))],
  pitaCepol: () => dua((s) => bagian(new THREE.TorusGeometry(0.1, 0.022, 6, 16), PUTIH, { p: [s * 0.27, 1.5, -0.085], r: [0, PI / 2 - s * 0.1, 0] })),
  // hijab
  hijabSegitiga: () => [...kerudung(), kain([[0.23, 1.37], [0.2, 1.3], [0.24, 1.24], [0.33, 1.17], [0.335, 1.12], [0.2, 1.1]]), bagian(new THREE.ConeGeometry(0.25, 0.36, 3, 1), lipat, { p: [0, 1.06, 0.125], r: [PI, 0, 0], s: [0.92, 1, 0.34] }), bagian(bola(0.024, 8, 6), abu(0.7), { p: [0, 1.285, 0.185] })],
  hijabPanjang: () => [...kerudung(), kain([[0.24, 1.37], [0.215, 1.31], [0.28, 1.23], [0.4, 1.14], [0.42, 0.98], [0.425, 0.86], [0.3, 0.85]], 0.72)],
  hijabPashmina: () => [...kerudung(), kain([[0.24, 1.38], [0.255, 1.31], [0.27, 1.25], [0.33, 1.18], [0.33, 1.13], [0.2, 1.11]], 0.82), bagian(pipa([[-0.2, 1.33, 0.06], [-0.1, 1.27, 0.2], [0.08, 1.25, 0.215], [0.22, 1.32, 0.08], [0.2, 1.36, -0.1]], 0.052, false, 22, 8), abu(0.9)), bagian(kotakHalus(0.15, 0.42, 0.045, 0.02), lipat, { p: [0.12, 1.07, 0.195], r: [-0.06, 0, 0.08] })],
};
export const buatBentuk = (nama) => satukan(BENTUK[nama]());

const LEGING = '#8d7146';
const w = (h) => new THREE.Color(h);
/** Daftar bagian yang dipakai satu karakter. Yang berhijab memakai manset dan legging di balik seragam yang sama. */
export function susunan(k) {
  const kulit = w(k.kulit);
  const tutup = k.jenis === 'hijab';
  const kain2 = w(k.warna);
  const putih = w('#fff');
  return {
    badan: [['kepala', kulit], ...(tutup || ['panjang', 'gondrong', 'bob', 'kribo'].includes(k.rambut) ? [] : [['telinga', kulit]]), [k.muka, putih], [k.rambut, kain2], ...(k.kacamata ? [[k.kacamata, putih]] : []), ...(k.bintik ? [['bintik', putih]] : []), ...(k.hias ? [[k.hias[0], w(k.hias[1])]] : [])],
    lengan: tutup ? kain2 : kulit,
    tangan: kulit,
    betis: tutup ? w(LEGING) : kulit,
  };
}
