/** Dua puluh karakter manusia dengan satu kerangka (pinggul, lutut, bahu, siku), dipakai berjalan, bersepeda, naik motor, dan duduk. */
import * as THREE from 'three';
import { WARGA } from '../data/warga.js';
import { b, bola, gabung, kotak, kotakHalus, tabung } from '../../../racing/src/dunia/bahan.js';

const { sin, cos, abs, min, max, sign, PI } = Math;
const PAHA = 0.44;
const BETIS = 0.42;
const LENGAN = 0.27;
export const TINGGI_PINGGUL = PAHA + BETIS + 0.07;
const LEHER = 0.6;
const simpan = new Map();
const sekali = (kunci, f) => {
  if (!simpan.has(kunci)) {
    const g = f();
    g.userData.tetap = true;
    simpan.set(kunci, g);
  }
  return simpan.get(kunci);
};
/** Selongsong tegak; iris = [y, lebar, tebal, geser z, kotak]. */
export function selongsong(iris, ruas = 14) {
  const v = [];
  const f = [];
  iris.forEach(([y, rx, rz, cz = 0, e = 2.3], i) => {
    for (let k = 0; k < ruas; k++) {
      const a = (k / ruas) * PI * 2;
      const [c, s] = [cos(a), sin(a)];
      v.push(rx * sign(c) * abs(c) ** (2 / e), y, cz + rz * sign(s) * abs(s) ** (2 / e));
      if (!i) continue;
      const [p, q] = [(i - 1) * ruas, (k + 1) % ruas];
      f.push(p + k, p + ruas + k, p + q, p + q, p + ruas + k, p + ruas + q);
    }
  });
  for (const [i, balik] of [[0, 0], [iris.length - 1, 1]]) {
    const n = v.length / 3;
    v.push(0, iris[i][0], iris[i][3] ?? 0);
    for (let k = 0; k < ruas; k++) f.push(n, ...(balik ? [i * ruas + ((k + 1) % ruas), i * ruas + k] : [i * ruas + k, i * ruas + ((k + 1) % ruas)]));
  }
  // urutan titik dibuat menghadap ke luar, baik iris naik maupun turun
  if (iris[0][0] > iris[iris.length - 1][0]) for (let i = 0; i < f.length; i += 3) [f[i], f[i + 1]] = [f[i + 1], f[i]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(f);
  g.computeVertexNormals();
  return g;
}
const W = (x) => new THREE.Color(x);
const gelap = (x, k = 0.78) => W(x).multiplyScalar(k);
/** Corak bertepi tajam: warna dipilih per segitiga, bukan dibaurkan antartitik. */
function corak(g, warna, sifat, letak) {
  const h = g.toNonIndexed();
  const p = h.attributes.position;
  let i = 0;
  const pusat = [0, 0, 0];
  return b(h, () => {
    // dua segitiga berurutan = satu petak
    if (i % 6 === 0) for (let k = 0; k < 3; k++) for (let j = (pusat[k] = 0); j < 6; j++) pusat[k] += (p.array[(i + j) * 3 + k] ?? 0) / 6;
    i++;
    return warna(...pusat);
  }, sifat, letak);
}
const panjang = (w) => ['jaket', 'hoodie', 'tunik', 'batik'].includes(w.baju) || w.rambut === 'hijab';
const KULIT = [0, 0.56, 0, -1];
const n = (r, x) => (r < 0.7 ? Math.max(8, Math.round(x * 0.65)) : x);

function badan(w, r) {
  const f = w.wanita;
  const [bahu, dada, ping, pgl] = f ? [0.182, 0.158, 0.13, 0.166] : [0.212, 0.182, 0.158, 0.16];
  const longgar = w.baju === 'hoodie' || w.baju === 'jaket' ? 1.07 : 1;
  const L = longgar;
  const buka = w.baju === 'jaket' || w.baju === 'rompi' || w.baju === 'pantai';
  const motif = w.baju === 'batik' || w.baju === 'pantai';
  const kain = (x, y, z) => {
    if (z > 0.02 && buka && abs(x) < 0.04 + max(0, y - 0.34) * 0.2) return W(w.dalam);
    if (w.baju === 'jersey' && (abs(x) > dada * 0.86 || (y > 0.24 && y < 0.3))) return W(w.dalam);
    if (w.baju === 'batik') return abs(x) > 0.012 && (Math.floor(x * 38 + 50) + Math.floor(y * 34 + z * 30 + 50)) % 3 === 0 ? W(w.dalam) : W(w.w);
    if (w.baju === 'pantai') return sin(x * 46 + y * 17 + z * 20) * cos(y * 43 + x * 9) > 0.5 ? W(w.dalam) : W(w.w);
    return W(w.w);
  };
  const P = w.baju === 'tunik' ? [[-0.36, pgl * 1.42, 0.17, 0, 2], [-0.16, pgl * 1.2, 0.145, 0, 2]] : [[-0.075, pgl * 1.03 * L, 0.12 * L], [-0.03, pgl * 1.04 * L, 0.121 * L]];
  const garis = [...P, [0.05, pgl * 0.99 * L, 0.115 * L], [0.17, ping * L, 0.101 * L], [0.3, dada * L, 0.12 * L, f ? 0.012 : 0.006], [0.38, bahu * 0.93 * L, 0.119 * L, f ? 0.008 : 0.003], [0.44, bahu * 0.93 * L, 0.108 * L, -0.003], [0.485, bahu * 0.8 * L, 0.09, -0.008], [0.52, bahu * 0.52, 0.074, -0.01], [0.552, 0.066, 0.064, -0.006]];
  // kain bermotif butuh jaring lebih rapat
  const rapat = r < 0.7 || !(motif || buka || w.baju === 'jersey') ? garis : garis.flatMap((q, i) => (i ? [0.34, 0.67, 1].map((t) => garis[i - 1].slice(0, 4).map((x, k) => x + ((q[k] ?? 0) - x) * t)) : [q])).map((q) => q.map((x) => x || 0));
  const isi = [
    corak(selongsong(rapat, n(r, motif ? 40 : rapat === garis ? 20 : 32)), kain, 'kain'),
    b(selongsong([[-0.1, 0.15, 0.108], [0, pgl * 0.99, 0.112], [0.06, pgl * 0.96, 0.108]], n(r, 16)), w.celana, 'kain'),
    b(selongsong([[0.51, 0.056, 0.056, -0.006], [0.64, 0.05, 0.053, 0.004]], n(r, 12)), w.kulit, KULIT),
  ];
  if (w.baju === 'hoodie') isi.push(b(selongsong([[0.44, 0.1, 0.05, -0.09], [0.51, 0.12, 0.075, -0.085], [0.58, 0.105, 0.05, -0.095]], n(r, 14)), gelap(w.w, 0.9), 'kain'), [-1, 1].map((s) => b(tabung(0.005, 0.005, 0.14, 5), '#f2f2f2', 'kain', { p: [s * 0.035, 0.42, 0.122] })));
  if (['jaket', 'kemeja', 'pantai', 'batik'].includes(w.baju)) isi.push([-1, 1].map((s) => b(kotakHalus(0.075, 0.05, 0.022, 0.008), gelap(w.w, 0.88), 'kain', { p: [s * 0.045, 0.525, 0.072], r: [-0.5, s * 0.35, s * 0.5] })));
  if (w.baju === 'kemeja') isi.push([0.42, 0.33, 0.24, 0.15, 0.06].map((y) => b(bola(0.007, 6, 4), '#f4f0e6', 'plastik', { p: [0, y, y > 0.36 ? 0.115 : y > 0.2 ? 0.12 : 0.112] })), b(kotakHalus(0.055, 0.06, 0.012, 0.005), gelap(w.w, 0.9), 'kain', { p: [0.075, 0.36, 0.115] }));
  if (w.baju === 'rompi') isi.push([-1, 1].map((s) => [b(kotakHalus(0.075, 0.075, 0.03, 0.01), gelap(w.w, 0.85), 'kain', { p: [s * 0.095, 0.14, 0.108] }), b(kotakHalus(0.06, 0.055, 0.026, 0.01), gelap(w.w, 0.85), 'kain', { p: [s * 0.1, 0.36, 0.112] })]));
  return gabung(isi);
}
/** Titik asal kepala = pangkal leher; dagu di sekitar y 0,03. */
function kepala(w, r) {
  const k = w.kulit;
  const halus = n(r, 18);
  const f = w.wanita;
  const tengkorak = selongsong([[0.012, 0.03, 0.032, 0.05], [0.035, f ? 0.05 : 0.058, 0.066, 0.032, 2.2], [0.075, f ? 0.07 : 0.075, 0.09, 0.012], [0.13, 0.08, 0.1, 0], [0.18, 0.082, 0.102, -0.004], [0.225, 0.072, 0.09, -0.006], [0.255, 0.045, 0.058, -0.008], [0.266, 0.012, 0.016, -0.008]], halus);
  const isi = [b(tengkorak, k, KULIT), b(bola(0.0165, 8, 6), k, KULIT, { p: [0, 0.112, 0.1], s: [0.8, 0.85, 1] }), b(kotakHalus(0.016, 0.045, 0.02, 0.007), k, KULIT, { p: [0, 0.135, 0.095], r: [-0.25, 0, 0] })];
  isi.push(b(selongsong([[0.07, 0.021, 0.009, 0.0935], [0.0745, 0.025, 0.0115, 0.0935], [0.0795, 0.019, 0.009, 0.0935]].map((q, i) => [q[0], q[1] * 0.95, q[2], q[3]]), 10), f ? '#b3504c' : gelap(k, 0.72), KULIT));
  for (const s of [-1, 1]) isi.push(b(bola(0.006, 6, 5), gelap(k, 0.7), KULIT, { p: [s * 0.026, 0.079, 0.0935], s: [1.3, 0.55, 0.6], r: [0, 0, s * 0.6] })); // sudut bibir naik: tersenyum tipis
  for (const s of [-1, 1]) {
    isi.push(b(bola(0.0145, 12, 8), '#f7f5f0', [0, 0.2, 0, -1], { p: [s * 0.033, 0.147, 0.086], s: [1.15, 0.8, 0.62] }), b(bola(0.0095, 10, 6), '#2a1a12', [0, 0.12, 0, -1], { p: [s * 0.032, 0.147, 0.0925], s: [0.9, 1, 0.5] }));
    isi.push(b(kotakHalus(0.034, f ? 0.0055 : 0.008, 0.008, 0.002), w.wr && w.rambut !== 'hijab' ? gelap(w.wr, 0.8) : '#1c1310', 'rambut', { p: [s * 0.034, 0.17, 0.094], r: [0, s * 0.25, s * 0.06] }));
    if (w.rambut !== 'hijab') isi.push(b(bola(0.02, 8, 6), k, KULIT, { p: [s * 0.083, 0.132, -0.004], s: [0.42, 1.15, 0.8] }));
    if (w.kacamata) isi.push(b(new THREE.TorusGeometry(0.021, 0.0028, 6, 16), '#1b1b20', 'plastik', { p: [s * 0.034, 0.147, 0.101] }), b(kotakHalus(0.004, 0.005, 0.1, 0.001), '#1b1b20', 'plastik', { p: [s * 0.08, 0.15, 0.052] }));
  }
  const wr = w.wr ?? '#1a1311';
  // batok rambut: y dahi, mengikuti tengkorak sedikit lebih besar
  const batok = (t = 1.07, dahi = 0.19, tepi = 0.1) => {
    const g = selongsong([[tepi, 0.081 * t, 0.088 * t, -0.016], [0.14, 0.083 * t, 0.095 * t, -0.012], [0.185, 0.084 * t, 0.1 * t, -0.008], [0.23, 0.074 * t, 0.092 * t, -0.007], [0.262, 0.046 * t, 0.06 * t, -0.009], [0.276, 0.012, 0.016, -0.01]], halus);
    // bagian depan ditarik ke garis rambut
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) if (q.getZ(i) > 0.03 && q.getY(i) < dahi) q.setXYZ(i, q.getX(i) * 0.97, dahi, q.getZ(i) * 0.94);
    g.computeVertexNormals();
    return b(g, wr, 'rambut');
  };
  const R = w.rambut;
  if (R === 'cepak') isi.push(batok(1.025, 0.2, 0.125));
  if (R === 'pendek') isi.push(batok(1.06), b(selongsong([[0.212, 0.058, 0.026, 0.066, 2], [0.236, 0.068, 0.046, 0.046, 2], [0.266, 0.06, 0.056, 0.026, 2], [0.284, 0.034, 0.036, 0.014, 2], [0.29, 0.01, 0.012, 0.01, 2]], n(r, 14)), wr, 'rambut'));
  if (R === 'jabrik') isi.push(batok(1.05), Array.from({ length: 11 }, (_, i) => b(new THREE.ConeGeometry(0.03, 0.085, 5), wr, 'rambut', { p: [sin(i * 2.4) * 0.05, 0.262 + cos(i * 1.7) * 0.01, 0.045 - (i % 4) * 0.032], r: [0.5 - (i % 4) * 0.32, 0, -sin(i * 2.4) * 0.6] })));
  if (R === 'gondrong') isi.push(batok(1.1, 0.195, 0.05), b(selongsong([[0, 0.07, 0.034, -0.075], [0.06, 0.088, 0.05, -0.06], [0.16, 0.09, 0.07, -0.04]], n(r, 14)), wr, 'rambut'));
  if (R === 'bob') isi.push(batok(1.1, 0.192, 0.055), b(selongsong([[0.035, 0.094, 0.07, -0.032], [0.09, 0.099, 0.078, -0.03], [0.17, 0.092, 0.08, -0.024]], n(r, 16)), wr, 'rambut'));
  if (R === 'panjang') isi.push(batok(1.09, 0.194, 0.06), b(selongsong([[-0.2, 0.05, 0.022, -0.105], [-0.1, 0.085, 0.034, -0.105], [0.03, 0.094, 0.048, -0.075], [0.16, 0.09, 0.075, -0.035]], n(r, 16)), wr, 'rambut'));
  if (R === 'kuncir') isi.push(batok(1.055, 0.196, 0.09), b(bola(0.024, 8, 6), '#e8432e', 'kain', { p: [0, 0.2, -0.11] }), b(selongsong([[-0.06, 0.008, 0.008, -0.15], [0.02, 0.026, 0.024, -0.155], [0.13, 0.034, 0.03, -0.145], [0.2, 0.022, 0.02, -0.115]], 10), wr, 'rambut'));
  if (R === 'topi' || R === 'kupluk') {
    isi.push(batok(1.04, 0.2, 0.1));
    const t = w.topi;
    isi.push(b(selongsong(R === 'topi' ? [[0.182, 0.092, 0.11, -0.004], [0.225, 0.09, 0.106, -0.006], [0.262, 0.066, 0.078, -0.008], [0.284, 0.02, 0.024, -0.008]] : [[0.175, 0.094, 0.112, -0.006], [0.205, 0.096, 0.114, -0.006], [0.212, 0.09, 0.108, -0.008], [0.265, 0.07, 0.086, -0.012], [0.305, 0.022, 0.028, -0.016]], halus), (x, y) => (R === 'kupluk' && y < 0.207 ? gelap(t, 0.82) : W(t)), 'kain'));
    if (R === 'topi') isi.push(b(kotakHalus(0.15, 0.012, 0.1, 0.006), gelap(t, 0.9), 'kain', { p: [0, 0.184, 0.13], r: [0.16, 0, 0] }));
  }
  if (R === 'blangkon') isi.push(corak(selongsong([[0.165, 0.09, 0.108, -0.006], [0.215, 0.093, 0.111, -0.008], [0.262, 0.07, 0.085, -0.012], [0.28, 0.02, 0.025, -0.012]], halus), (x, y, z) => (abs(sin(x * 70)) * abs(cos(y * 95)) > 0.62 ? W('#e2b25c') : W(w.topi)), 'kain'), b(bola(0.03, 8, 6), w.topi, 'kain', { p: [0, 0.18, -0.12] }));
  if (R === 'hijab') {
    const g = selongsong([[-0.16, 0.2, 0.135, 0.005, 2], [-0.09, 0.165, 0.128, 0.002, 2], [-0.03, 0.105, 0.1, 0], [0.03, 0.088, 0.1, -0.004], [0.1, 0.097, 0.112, -0.01], [0.17, 0.1, 0.118, -0.012], [0.225, 0.088, 0.108, -0.012], [0.265, 0.055, 0.07, -0.014], [0.28, 0.014, 0.018, -0.014]], n(r, 24));
    // lubang wajah: titik di depan muka didorong ke belakang garis pipi
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)];
      if (y > 0.02 && y < 0.2 && z > 0.035) q.setZ(i, abs(x) > 0.055 ? 0.05 : 0.02);
    }
    g.computeVertexNormals();
    isi.push(b(g, w.wr, 'kain'), b(selongsong([[0.196, 0.08, 0.05, 0.052], [0.214, 0.083, 0.055, 0.047], [0.232, 0.076, 0.05, 0.04]], n(r, 16)), gelap(w.wr, 0.94), 'kain'), b(selongsong([[-0.035, 0.085, 0.05, 0.05], [0, 0.07, 0.046, 0.05], [0.022, 0.05, 0.034, 0.056]], n(r, 14)), gelap(w.wr, 0.94), 'kain'));
  }
  return gabung(isi);
}
function lenganAtas(w, r) {
  const lengan = panjang(w) || w.baju === 'kemeja';
  const rompi = w.baju === 'rompi';
  const t = w.wanita ? 0.86 : 1;
  const L = ['jaket', 'hoodie'].includes(w.baju) ? 1.12 : 1;
  const batas = w.baju === 'jersey' ? -0.02 : -0.15;
  return gabung(corak(selongsong([[0.052, 0.012 * t, 0.016 * t], [0.043, 0.032 * t * L, 0.036 * t * L], [0.022, 0.046 * t * L, 0.051 * t * L], [-0.012, 0.053 * t * L, 0.058 * t * L], [-0.06, 0.052 * t * L, 0.055 * t * L], [-0.15, 0.047 * t * L, 0.048 * t * L], [-0.151, (lengan ? 0.047 : 0.041) * t * L, (lengan ? 0.048 : 0.042) * t * L], [-LENGAN, 0.038 * t * L, 0.039 * t * L]], n(r, 12)), (x, y) => (lengan || y > batas ? W(rompi ? w.dalam : w.w) : W(w.kulit)), lengan ? 'kain' : KULIT));
}
function lenganBawah(w, r) {
  const lengan = panjang(w);
  const t = w.wanita ? 0.86 : 1;
  const L = lengan ? (['jaket', 'hoodie'].includes(w.baju) ? 1.18 : 1.1) : 1;
  return gabung(
    b(selongsong([[0.02, 0.036 * t * L, 0.037 * t * L], [-0.06, 0.039 * t * L, 0.04 * t * L], [-0.2, 0.028 * t * L, 0.029 * t * L], [-0.23, 0.026 * t * L, 0.029 * t * L]], n(r, 12)), lengan ? w.w : w.kulit, lengan ? 'kain' : KULIT),
    b(selongsong([[-0.22, 0.02, 0.026], [-0.26, 0.018, 0.036, 0.004], [-0.31, 0.016, 0.034, 0.008], [-0.335, 0.01, 0.022, 0.01]], 10), w.kulit, KULIT),
    b(kotakHalus(0.016, 0.05, 0.018, 0.007), w.kulit, KULIT, { p: [0, -0.262, 0.042], r: [-0.5, 0, 0] }),
  );
}
const paha = (w, r) => gabung(corak(selongsong([[0.03, 0.07, 0.085], [-0.03, 0.086, 0.094], [-0.16, 0.078, 0.084], [-0.3, 0.064, 0.068], [-PAHA, 0.053, 0.056]], n(r, 14)), (x, y) => (w.pendek && y < -0.33 ? W(w.kulit) : W(w.celana)), 'kain'));
const betis = (w, r) => gabung(
  corak(selongsong(w.pendek ? [[0.02, 0.05, 0.053], [-0.09, 0.052, 0.058, -0.008], [-0.25, 0.037, 0.04, -0.004], [-0.38, 0.033, 0.037]] : [[0.02, 0.053, 0.056], [-0.1, 0.056, 0.062, -0.006], [-0.28, 0.048, 0.054], [-0.385, 0.05, 0.058]], n(r, 12)), (x, y) => (w.pendek ? (y < -0.3 ? W('#f2f2f2') : W(w.kulit)) : W(w.celana)), w.pendek ? KULIT : 'kain'),
  b(selongsong([[-0.462, 0.043, 0.125, 0.045, 2.8], [-0.43, 0.043, 0.122, 0.044, 2.8], [-0.4, 0.04, 0.085, 0.015, 2.5], [-0.36, 0.038, 0.048, -0.008]], n(r, 14)), w.sepatu, 'kulit'),
  b(selongsong([[-0.488, 0.046, 0.132, 0.045, 3], [-0.462, 0.046, 0.13, 0.045, 3]], n(r, 14)), '#f1efe9', 'karet'),
);
const jetpack = () => sekali('jetpack', () => gabung(b(kotakHalus(0.2, 0.3, 0.08, 0.03), '#2c333d', 'baja', { p: [0, 0.32, -0.15] }), [-1, 1].map((s) => [b(selongsong([[0.14, 0.05, 0.05], [0.18, 0.056, 0.056], [0.42, 0.056, 0.056], [0.5, 0.024, 0.024]], 14), '#e9ecf0', 'cat', { p: [s * 0.09, 0, -0.21] }), b(tabung(0.034, 0.05, 0.08, 12), '#3a3f48', 'krom', { p: [s * 0.09, 0.11, -0.21] }), b(kotakHalus(0.03, 0.42, 0.02, 0.006), '#20242b', 'kain', { p: [s * 0.1, 0.3, 0.122], r: [-0.05, 0, s * 0.08] })])));
const sayap = () => sekali('sayap', () => gabung([-1, 1].map((s) => b(kotakHalus(0.95, 0.022, 0.3, 0.01), '#d9dde3', 'cat', { p: [s * 0.62, 0.4, -0.2], r: [0, s * 0.2, s * 0.08] }))));

/** Sudut tiap sendi untuk satu sikap. Minus = ke depan. */
export function sikap(jenis, t, v = 0) {
  if (jenis === 'jalan') {
    if (v < 0.25) return { paha: [0.02, -0.03], betis: [0.04, 0.05], lengan: [0.05 + sin(t * 0.5) * 0.02, 0.05 - sin(t * 0.5) * 0.02], siku: [-0.18, -0.2], condong: sin(t * 0.5) * 0.008, naik: 0, buka: 0.1 };
    const lari = max(0, min(1, (v - 5) / 3.5));
    const a = min(1, 0.45 + v / 9) * (0.6 + lari * 0.35);
    const [s, c] = [sin(t), cos(t)];
    return { paha: [-s * a - lari * 0.2, s * a - lari * 0.2], betis: [0.12 + max(0, c) * (0.8 + lari * 0.9), 0.12 + max(0, -c) * (0.8 + lari * 0.9)], lengan: [s * a * 0.8, -s * a * 0.8], siku: [-0.3 - lari * 1.2, -0.3 - lari * 1.2], condong: 0.03 + lari * 0.16, naik: abs(c) * (0.03 + lari * 0.04) - 0.02, buka: 0.09, putar: s * 0.1 };
  }
  if (jenis === 'lompat') return { paha: [-0.85, 0.2], betis: [1.1, 0.7], lengan: [-0.9, -0.5], siku: [-0.7, -0.7], condong: 0.08, naik: 0, buka: 0.4 };
  if (jenis === 'jet') return { paha: [0.18 + sin(t * 0.7) * 0.06, -0.12 - sin(t * 0.7) * 0.06], betis: [0.35, 0.55], lengan: [0.15, 0.15], siku: [-0.5, -0.5], condong: 0.05, naik: 0, buka: 0.42 };
  if (jenis === 'renang') return { paha: [0.1 + sin(t) * 0.35, 0.1 - sin(t) * 0.35], betis: [0.3, 0.3], lengan: [-1.6 + sin(t) * 1.3, -1.6 - sin(t) * 1.3], siku: [-0.35, -0.35], condong: 1.15, naik: 0.12 + sin(t * 0.5) * 0.03, buka: 0.15, datar: 1 };
  if (jenis === 'kayuh') {
    const [s, c] = [sin(t), cos(t)];
    return { paha: [-1.02 + s * 0.4, -1.02 - s * 0.4], betis: [1.12 + c * 0.36, 1.12 - c * 0.36], lengan: [-0.92, -0.92], siku: [-0.32, -0.32], condong: 0.42, naik: 0, buka: 0.07 };
  }
  if (jenis === 'duduk') return { paha: [-1.42, -1.42], betis: [1.25, 1.25], lengan: [-0.75, -0.75], siku: [-0.65, -0.65], condong: -0.05, naik: 0, buka: 0.06 };
  return { paha: [-1.12, -1.12], betis: [1.3, 1.3], lengan: [-0.95, -0.95], siku: [-0.38, -0.38], condong: 0.32, naik: 0, buka: 0.12, kangkang: 0.2 }; // motor
}

export class Orang3D {
  /** buat(geometri) → Mesh; pakaiJet = ransel jetpack di punggung (tampak saat dipakai). */
  constructor(k, buat, { rinci = 1, pakaiJet = false } = {}) {
    this.k = k;
    const w = WARGA[k].wujud;
    const r = rinci;
    const S = (nama, f) => sekali(`${nama}:${k}:${r < 0.7 ? 0 : 1}`, () => f(w, r));
    this.s = w.besar ?? 1;
    this.obj = new THREE.Group();
    this.obj.scale.setScalar(this.s);
    const a = (this.atas = new THREE.Group()); // berputar di pinggul
    a.position.y = TINGGI_PINGGUL;
    this.kepala = buat(S('kepala', kepala));
    this.kepala.position.set(0, LEHER - 0.01, 0.004);
    a.add(buat(S('badan', badan)), this.kepala);
    const ruas = (x, y, atas, bawah, turun) => {
      const p = buat(atas);
      p.position.set(x, y, 0);
      p.rotation.order = 'ZXY';
      const q = buat(bawah);
      q.position.y = -turun;
      p.add(q);
      return [p, q];
    };
    const bahu = w.wanita ? 0.165 : 0.194;
    this.lengan = [-1, 1].map((s) => ruas(s * bahu, 0.44, S('lenganA', lenganAtas), S('lenganB', lenganBawah), LENGAN));
    for (const [p] of this.lengan) a.add(p);
    this.kaki = [-1, 1].map((s) => ruas(s * 0.088, TINGGI_PINGGUL, S('paha', paha), S('betis', betis), PAHA));
    for (const [p] of this.kaki) this.obj.add(p);
    if (pakaiJet) {
      this.ransel = buat(jetpack());
      this.sayap = buat(sayap());
      this.ransel.visible = this.sayap.visible = false;
      a.add(this.ransel, this.sayap);
    }
    this.obj.add(a);
    this.t = k;
  }
  /** Sendi bergerak halus ke sikap yang diminta. v = laju langkah atau kayuhan. */
  gerak(dt, jenis, { v = 0, sorak = 0, toleh = 0, sayap: buka = false } = {}) {
    this.t += dt * (jenis === 'jalan' ? (v < 0.25 ? 3 : 4.2 + v * 0.95) : jenis === 'kayuh' ? min(10, v * 0.7) : jenis === 'renang' ? 3 + v : 4);
    const S = sikap(jenis, this.t, v);
    const f = min(1, dt * 13);
    const L = (o, x) => (o.rotation.x += (x - o.rotation.x) * f);
    this.kaki.forEach(([p, q], i) => {
      const s = i ? 1 : -1;
      L(p, S.paha[i] + (S.datar ? S.condong : 0));
      L(q, S.betis[i]);
      p.rotation.z += (s * (S.kangkang ?? 0) - p.rotation.z) * f;
    });
    this.lengan.forEach(([p, q], i) => {
      const s = i ? 1 : -1;
      // bersorak: satu tangan melambai, tangan lain mengepal
      L(p, sorak > 0 ? (i ? -2.75 : -0.35) : S.lengan[i]);
      L(q, sorak > 0 ? (i ? -0.35 + sin(this.t * 2.6) * 0.3 : -1.2) : S.siku[i]);
      p.rotation.z += (s * (sorak > 0 && i ? 0.3 + sin(this.t * 2.6) * 0.22 : S.buka) - p.rotation.z) * f;
    });
    L(this.atas, S.condong);
    this.atas.rotation.y += ((S.putar ?? 0) - this.atas.rotation.y) * f;
    const y = TINGGI_PINGGUL + S.naik;
    this.atas.position.y = y;
    for (const [p] of this.kaki) p.position.y = y;
    this.kepala.rotation.y += (toleh - (S.putar ?? 0) - this.kepala.rotation.y) * f;
    this.kepala.rotation.x = -S.condong * 0.85;
    if (this.ransel) (this.ransel.visible = jenis === 'jet'), (this.sayap.visible = buka);
  }
}
/** Seluruh badan dalam satu sikap, digabung menjadi satu bentuk: untuk teman yang jauh dan pejalan kaki. */
export const orangTegakPadat = (k, jenis, jet) => sekali(`padat${k}${jenis}${jet}`, () => {
  const o = new Orang3D(k, (g) => new THREE.Mesh(g), { rinci: 0.5, pakaiJet: jet });
  o.t = 0.9;
  o.gerak(1, jenis, { v: jenis === 'jalan' ? 1.4 : 0 });
  o.obj.updateMatrixWorld(true);
  const isi = [];
  o.obj.traverse((m) => m.isMesh && m.visible && isi.push(m.geometry.clone().applyMatrix4(m.matrixWorld)));
  return gabung(isi);
});
/**
 * Pejalan kaki untuk InstancedMesh: badan berdiri dengan atribut sendi (jenis, sisi), diayunkan di kartu grafis,
 * jadi satu jenis warga cukup satu kali gambar.
 */
export const pejalanPadat = (k) => sekali(`pejalan${k}`, () => {
  const o = new Orang3D(k, (g) => new THREE.Mesh(g), { rinci: 0.5 });
  for (const [p] of o.lengan) p.rotation.z = Math.sign(p.position.x) * 0.09;
  o.obj.updateMatrixWorld(true);
  const isi = [];
  const ambil = (m, sendi, sisi) => {
    const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
    const n2 = g.attributes.position.count;
    const a = new Float32Array(n2 * 2);
    for (let i = 0; i < n2; i++) (a[i * 2] = sendi), (a[i * 2 + 1] = sisi);
    g.setAttribute('sendi', new THREE.BufferAttribute(a, 2));
    isi.push(g);
  };
  for (const m of o.atas.children) if (m === o.kepala || !o.lengan.some(([p]) => p === m)) ambil(m, 0, 0);
  o.lengan.forEach(([p, q], i) => (ambil(p, 3, i ? 1 : -1), ambil(q, 4, i ? 1 : -1)));
  o.kaki.forEach(([p, q], i) => (ambil(p, 1, i ? 1 : -1), ambil(q, 2, i ? 1 : -1)));
  return gabung(isi);
});
/** Warga untuk jarak agak jauh: siluet, warna baju, dan sendinya sama, segitiganya sekitar sepersepuluh. */
export const pejalanRingan = (k) => sekali(`ringan${k}`, () => {
  const w = WARGA[k].wujud;
  const [P, L, B] = [TINGGI_PINGGUL, TINGGI_PINGGUL - PAHA, TINGGI_PINGGUL + 0.44];
  const baju = w.w;
  const celana = w.celana;
  const rambut = w.wr ?? '#1a1210';
  const isi = [];
  const pakai = (g, sendi, sisi) => {
    const n = g.attributes.position.count;
    const a = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) (a[i * 2] = sendi), (a[i * 2 + 1] = sisi);
    g.setAttribute('sendi', new THREE.BufferAttribute(a, 2));
    isi.push(g);
  };
  const T = (r1, r2, y1, y2, warna, x = 0, z = 0, sz = 1, n = 6) => b(tabung(r1, r2, y1 - y2, n), warna, 'kain', { p: [x, (y1 + y2) / 2, z], s: [1, 1, sz] });
  pakai(T(0.185, 0.15, P + 0.47, P + 0.1, baju, 0, 0, 0.62, 8), 0, 0);
  pakai(T(0.15, 0.165, P + 0.1, P - 0.08, w.baju === 'tunik' || w.baju === 'batik' ? baju : celana, 0, 0, 0.72, 8), 0, 0);
  if (w.baju === 'tunik') pakai(T(0.17, 0.2, P + 0.02, P - 0.3, baju, 0, 0, 0.8, 8), 0, 0);
  if (w.dalam && w.baju !== 'jersey') pakai(b(kotak(0.09, 0.32, 0.02), w.dalam, 'kain', { p: [0, P + 0.3, 0.108] }), 0, 0);
  pakai(T(0.05, 0.055, P + 0.56, P + 0.44, w.rambut === 'hijab' ? w.wr : w.kulit), 0, 0);
  const y = P + LEHER + 0.1;
  pakai(b(bola(0.108, 10, 8), w.kulit, 'kulit', { p: [0, y, 0.008], s: [0.88, 1.12, 0.98] }), 0, 0);
  for (const s of [-1, 1]) pakai(b(bola(0.014, 5, 4), '#15110f', 'plastik', { p: [s * 0.037, y + 0.012, 0.108] }), 0, 0);
  if (w.rambut === 'hijab') pakai(gabung([b(bola(0.125, 10, 8), w.wr, 'kain', { p: [0, y + 0.02, -0.028], s: [0.98, 1.12, 0.98] }), b(tabung(0.1, 0.19, 0.2, 8), w.wr, 'kain', { p: [0, P + 0.47, 0.01], s: [1, 1, 0.72] })]), 0, 0);
  else {
    pakai(b(bola(0.116, 10, 7), ['topi', 'kupluk', 'blangkon'].includes(w.rambut) ? w.topi : rambut, 'kain', { p: [0, y + 0.036, -0.022], s: [0.96, 1.02, 1] }), 0, 0);
    if (w.rambut === 'topi') pakai(b(kotak(0.15, 0.014, 0.11), w.topi, 'kain', { p: [0, y + 0.07, 0.13] }), 0, 0);
    if (['panjang', 'kuncir', 'bob', 'gondrong'].includes(w.rambut)) pakai(b(bola(0.09, 8, 6), rambut, 'kain', { p: [0, y - 0.09, -0.075], s: [w.rambut === 'kuncir' ? 0.45 : 1.1, w.rambut === 'panjang' ? 1.9 : 1.3, 0.55] }), 0, 0);
  }
  const lengan = ['jersey', 'kaos', 'pantai', 'rompi'].includes(w.baju) ? w.kulit : baju;
  for (const s of [-1, 1]) {
    const x = s * (w.wanita ? 0.19 : 0.215);
    pakai(T(0.052, 0.045, B + 0.02, B - LENGAN * 0.55, baju, x), 3, s);
    pakai(T(0.043, 0.04, B - LENGAN * 0.5, B - LENGAN, lengan, x), 3, s);
    pakai(gabung([T(0.04, 0.033, B - LENGAN + 0.01, B - LENGAN - 0.22, lengan, x), b(bola(0.043, 6, 5), w.kulit, 'kulit', { p: [x, B - LENGAN - 0.26, 0], s: [0.7, 1.2, 1] })]), 4, s);
    const q = s * 0.09;
    pakai(T(0.082, 0.062, P + 0.02, L, celana, q, 0, 1, 7), 1, s);
    pakai(gabung([T(0.058, 0.043, L + 0.02, 0.07, w.pendek ? w.kulit : celana, q), b(kotak(0.095, 0.08, 0.25), w.sepatu, 'kain', { p: [q, 0.045, 0.045] })]), 2, s);
  }
  return gabung(isi).scale(w.besar ?? 1, w.besar ?? 1, w.besar ?? 1);
});
export const SENDI = { pinggul: TINGGI_PINGGUL, lutut: TINGGI_PINGGUL - PAHA, bahu: TINGGI_PINGGUL + 0.44, siku: TINGGI_PINGGUL + 0.44 - LENGAN };
