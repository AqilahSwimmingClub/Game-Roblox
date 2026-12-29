/**
 * Bentuk 20 pembalap dan kartnya, seluruhnya buatan sendiri dari kode (tanpa berkas model).
 * Setiap bagian yang bergerak (kepala, lengan, roda) satu geometri; yang jauh memakai satu gabungan ringan.
 */
import * as THREE from 'three';
import { PEMBALAP } from '../data/pembalap.js';
import { BAHAN, b, gabung, kotakHalus, serba, taruh } from './bahan.js';

const { PI, sin, cos, abs, sign, min, max } = Math;
const C = (x) => new THREE.Color(x);
let R = 1; // kerincian lekuk
const n = (x) => Math.max(5, Math.round(x * R));
const bola = (r, a = 20, c = 14) => new THREE.SphereGeometry(r, n(a), n(c));
const tabung = (r1, r2, t, a = 14) => new THREE.CylinderGeometry(r1, r2, t, n(a));
const kerucut = (r, t, a = 12) => new THREE.ConeGeometry(r, t, n(a));
const cincin = (r, k, busur = PI * 2, a = 20) => new THREE.TorusGeometry(r, k, n(8), n(a), busur);
const kapsul = (r, t) => new THREE.CapsuleGeometry(r, t, n(5), n(12));
const balok = (x, y, z, r = 0.05) => (R < 0.7 ? new THREE.BoxGeometry(x, y, z) : kotakHalus(x, y, z, min(r, x / 2.2, y / 2.2, z / 2.2)));
/** Badan mulus dari irisan: [z, setengah lebar, bawah, atas, kekotakan]. */
export function rakit(iris, ruas = 20) {
  const m = n(ruas);
  const p = [];
  const idx = [];
  iris.forEach(([z, w, y0, y1, e = 3], i) => {
    for (let k = 0; k <= m; k++) {
      const a = (k / m) * PI * 2;
      const [c, s] = [cos(a), sin(a)];
      p.push(w * sign(c) * abs(c) ** (2 / e), (y0 + y1) / 2 + ((y1 - y0) / 2) * sign(s) * abs(s) ** (2 / e), z);
      if (i && k) {
        const j = i * (m + 1) + k;
        idx.push(j - m - 2, j - m - 1, j, j - m - 2, j, j - 1);
      }
    }
  });
  const tutup = (i, balik) => {
    const [z, , y0, y1] = iris[i];
    const pusat = p.length / 3;
    p.push(0, (y0 + y1) / 2, z);
    for (let k = 0; k < m; k++) idx.push(pusat, ...(balik ? [i * (m + 1) + k, i * (m + 1) + k + 1] : [i * (m + 1) + k + 1, i * (m + 1) + k]));
  };
  tutup(0, false);
  tutup(iris.length - 1, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const kembar = (f) => [-1, 1].map(f);

// ---------- kepala ----------
const hitam = '#17181d';
function mata(x, y, z, u, iris = '#3b2a1e', raut = 'biasa', putar = 0.28) {
  return kembar((s) => {
    const o = (geo, w, sifat, dz, dy = 0, sk = 1) => b(geo, w, sifat, { p: [s * x + sin(s * putar) * dz, y + dy, z + cos(putar) * dz], r: [0, s * putar, 0], s: sk });
    if (raut === 'senang') return o(cincin(u * 0.85, u * 0.24, PI, 12), hitam, 'plastik', u * 0.35, -u * 0.25);
    const k = raut === 'kaget' ? 1.22 : 1;
    const i = raut === 'kaget' ? 0.72 : 1;
    return [
      o(bola(u * k, 14, 10), '#ffffff', 'plastik', 0, 0, [0.86, 1.12, 0.5]),
      o(bola(u * 0.62 * i, 12, 8), iris, 'plastik', u * 0.34 * k, 0, [0.9, 1.1, 0.4]),
      o(bola(u * 0.38 * i, 10, 7), '#0c0c10', 'plastik', u * 0.46 * k, 0, [0.9, 1.1, 0.4]),
      o(bola(u * 0.17, 8, 6), '#ffffff', 'redup', u * 0.62 * k, u * 0.3, 1),
    ];
  });
}
const mulut = (y, z, raut, l = 0.11, w = '#7a2630') => (raut === 'biasa' ? b(cincin(l, 0.014, PI * 0.8, 12), w, 'plastik', { p: [0, y + l * 0.7, z], r: [0.15, 0, PI * 1.1] }) : raut === 'senang' ? [b(bola(l * 1.05, 12, 8), w, 'plastik', { p: [0, y, z - 0.02], s: [1.15, 0.75, 0.4] }), b(bola(l * 0.6, 10, 6), '#ff8a94', 'plastik', { p: [0, y - l * 0.35, z + 0.012], s: [1, 0.45, 0.35] })] : b(bola(l * 0.72, 12, 8), w, 'plastik', { p: [0, y, z - 0.01], s: [0.85, 1.25, 0.4] }));
const telinga = (w, dalam, { x = 0.3, y = 0.42, r = 0.17, t = 0.42, miring = 0.35, bulat = false } = {}) => kembar((s) => (bulat ? [b(bola(r, 14, 10), w, 'bulu', { p: [s * x, y, -0.04], s: [1, 1, 0.55] }), b(bola(r * 0.66, 12, 8), dalam, 'bulu', { p: [s * x, y - 0.01, 0.04], s: [1, 1, 0.4] })] : [b(kerucut(r, t, 10), w, 'bulu', { p: [s * x, y, -0.02], r: [0, 0, -s * miring], s: [1, 1, 0.55] }), b(kerucut(r * 0.64, t * 0.72, 10), dalam, 'bulu', { p: [s * x, y - 0.025, 0.05], r: [0.06, 0, -s * miring], s: [1, 1, 0.4] })]));
const moncong = (w, hidung, { z = 0.44, y = -0.12, l = 0.22, t = 0.15, p = 0.2 } = {}) => [b(bola(l, 16, 12), w, 'bulu', { p: [0, y, z], s: [1, t / l, p / l] }), b(bola(0.07, 12, 8), hidung, 'plastik', { p: [0, y + t * 0.55, z + p * 0.86], s: [1.25, 0.8, 0.7] })];
const loreng = (dasar, garis, muka) => (x, y, z) => {
  if (z > 0.2 && y < -0.02 && abs(x) < 0.34) return C(muka);
  const v = sin(abs(x) * 5 + y * 21) + 0.35 * sin(z * 8);
  return C(v > 0.72 && (abs(x) > 0.2 || y > 0.24 || z < 0) ? garis : dasar);
};

function kepala(w, raut) {
  const { bulu, perut } = w;
  const dua = (z0 = 0.16, y0 = 0.02) => (x, y, z) => C(z > z0 && y < y0 + 0.1 - abs(x) * 0.25 ? perut : bulu);
  const K = bola(0.5, 26, 18);
  const g = [];
  switch (w.jenis) {
    case 'rubah':
      g.push(b(K, dua(0.1, 0), 'bulu', { s: [1.04, 0.92, 0.96] }), telinga(bulu, '#3a2320', { r: 0.2, t: 0.52, y: 0.5 }), kembar((s) => b(kerucut(0.09, 0.2, 8), '#33211f', 'bulu', { p: [s * 0.39, 0.68, -0.02], r: [0, 0, -s * 0.35], s: [1, 1, 0.55] })), kembar((s) => b(kerucut(0.17, 0.36, 9), perut, 'bulu', { p: [s * 0.46, -0.16, 0.08], r: [0, 0, s * 2.0], s: [1, 1, 0.6] })), b(kerucut(0.2, 0.4, 14), perut, 'bulu', { p: [0, -0.12, 0.54], r: [PI / 2, 0, 0] }), b(bola(0.065), hitam, 'plastik', { p: [0, -0.1, 0.74] }), mata(0.2, 0.08, 0.41, 0.105, '#4a8a2a', raut), mulut(-0.3, 0.46, raut, 0.08));
      break;
    case 'beruang':
    case 'panda': {
      const t = w.jenis === 'panda' ? '#1d1f25' : bulu;
      g.push(b(K, bulu, 'bulu', { s: [1.08, 0.96, 0.98] }), telinga(t, w.jenis === 'panda' ? '#33363f' : '#c9d6e4', { bulat: true, x: 0.38, y: 0.4, r: 0.17 }), w.jenis === 'panda' ? kembar((s) => b(bola(0.17), '#1d1f25', 'bulu', { p: [s * 0.215, 0.04, 0.38], r: [0, 0, s * 0.5], s: [0.85, 1.15, 0.45] })) : null, moncong(perut, hitam), mata(0.2, 0.08, w.jenis === 'panda' ? 0.44 : 0.42, 0.09, '#2a4a7a', raut), mulut(-0.27, 0.56, raut, 0.075));
      break;
    }
    case 'dino':
      g.push(b(K, dua(0.2, -0.08), 'sisik', { p: [0, 0.03, -0.08], s: [0.94, 0.92, 0.9] }), b(rakit([[0.05, 0.4, -0.3, 0.3, 2.4], [0.4, 0.36, -0.28, 0.14, 2.6], [0.66, 0.28, -0.24, 0.06, 2.6], [0.76, 0.12, -0.18, -0.02, 2.2]]), (_x, y) => C(y < -0.12 ? perut : bulu), 'sisik'), kembar((s) => b(bola(0.035), '#2a5a2c', 'plastik', { p: [s * 0.12, 0.03, 0.72] })), [0, 1, 2, 3].map((i) => b(kerucut(0.1 - i * 0.01, 0.22, 7), '#ffb52e', 'plastik', { p: [0, 0.44 - i * i * 0.075, -0.16 - i * 0.15], r: [-0.4 - i * 0.42, 0, 0], s: [0.55, 1, 1] })), mata(0.27, 0.19, 0.3, 0.12, '#e08a12', raut, 0.4), raut === 'biasa' ? kembar((s) => b(kerucut(0.03, 0.08, 6), '#ffffff', 'plastik', { p: [s * 0.17, -0.2, 0.68], r: [PI, 0, 0] })) : b(bola(0.17), '#8a2f38', 'plastik', { p: [0, -0.22, 0.62], s: [1.2, 0.5, 0.6] }));
      break;
    case 'kucing':
    case 'harimau': {
      const l = w.jenis === 'harimau' ? '#241a16' : '#c96a22';
      g.push(b(K, loreng(bulu, l, perut), 'bulu', { s: [1.06, 0.93, 0.95] }), w.jenis === 'harimau' ? telinga(bulu, '#ffffff', { bulat: true, x: 0.36, y: 0.38, r: 0.16 }) : telinga(bulu, '#ffc0b0', { r: 0.18, t: 0.36, y: 0.47 }), moncong(perut, w.jenis === 'harimau' ? '#d9707a' : '#e8788a', { l: 0.2, t: 0.12, p: 0.15 }), kembar((s) => [0, 1].map((i) => b(tabung(0.008, 0.004, 0.36, 5), '#ffffff', 'plastik', { p: [s * 0.36, -0.1 - i * 0.07, 0.46], r: [0, 0, PI / 2 + s * (0.15 - i * 0.25)] }))), mata(0.2, 0.09, 0.41, 0.108, w.jenis === 'harimau' ? '#e0a412' : '#2a9a6a', raut), mulut(-0.27, 0.52, raut, 0.07));
      break;
    }
    case 'kelinci':
      g.push(b(K, dua(0.22, -0.06), 'bulu', { s: [0.98, 0.95, 0.94] }), kembar((s) => [b(kapsul(0.115, 0.56), bulu, 'bulu', { p: [s * 0.2, 0.78, -0.08], r: [-0.18, 0, -s * 0.16], s: [1, 1, 0.55] }), b(kapsul(0.065, 0.46), '#ffb3c2', 'bulu', { p: [s * 0.2, 0.77, -0.025], r: [-0.18, 0, -s * 0.16], s: [1, 1, 0.4] })]), moncong(perut, '#ff8fa6', { l: 0.18, t: 0.12, p: 0.13 }), kembar((s) => b(balok(0.055, 0.1, 0.03, 0.01), '#ffffff', 'plastik', { p: [s * 0.03, -0.27, 0.53] })), mata(0.2, 0.08, 0.4, 0.11, '#6a3fb0', raut), raut === 'biasa' ? null : mulut(-0.3, 0.47, raut, 0.07));
      break;
    case 'aksolotl':
      g.push(b(K, dua(0.2, -0.1), 'kulit', { s: [1.18, 0.86, 0.92] }), kembar((s) => [0, 1, 2].map((i) => [b(kapsul(0.05, 0.3), bulu, 'plastik', { p: [s * 0.66, 0.26 - i * 0.2, -0.1], r: [0, 0, s * (-0.8 - i * 0.42)] }), [0, 1, 2].map((j) => b(bola(0.07, 8, 6), '#f0568a', 'bulu', { p: [s * (0.6 + j * 0.1), 0.3 - i * 0.22 + j * (0.09 - i * 0.06), -0.13], s: [0.9, 1.4, 0.7] }))])), mata(0.3, 0.06, 0.37, 0.09, '#1f1420', raut, 0.4), b(cincin(0.2, 0.016, PI * 0.8), '#b8456c', 'plastik', { p: [0, 0.0, 0.42], r: [0.15, 0, PI * 1.1] }), kembar((s) => b(bola(0.06), '#ff7fa4', 'plastik', { p: [s * 0.4, -0.1, 0.32], s: [1, 0.6, 0.4] })), raut === 'biasa' ? null : mulut(-0.17, 0.44, raut, 0.1));
      break;
    case 'kura':
      g.push(b(K, dua(0.24, -0.1), 'sisik', { s: [0.94, 0.92, 0.98] }), mata(0.2, 0.08, 0.4, 0.115, '#7a4a1a', raut), mulut(-0.22, 0.47, raut, 0.12, '#4a6a2a'), kembar((s) => b(bola(0.02), '#3f6a2a', 'plastik', { p: [s * 0.05, -0.05, 0.49] })));
      break;
    case 'ayam':
      g.push(b(K, bulu, 'bulu'), [0, 1, 2].map((i) => b(bola(0.1 - i * 0.012), '#e8352e', 'plastik', { p: [0, 0.52 - i * 0.03, 0.1 - i * 0.14], s: [0.6, 1.3, 1] })), b(kerucut(0.13, 0.26, 10), '#ff8a1e', 'plastik', { p: [0, -0.05, 0.58], r: [PI / 2, 0, 0], s: [1.1, 1, 0.7] }), raut === 'biasa' ? null : b(kerucut(0.1, 0.18, 10), '#e06a10', 'plastik', { p: [0, -0.17, 0.53], r: [PI / 2 + 0.5, 0, 0], s: [1, 1, 0.6] }), mata(0.21, 0.08, 0.41, 0.11, '#2b1a12', raut), kembar((s) => b(bola(0.07), '#ffab4a', 'bulu', { p: [s * 0.33, -0.1, 0.36], s: [1, 0.7, 0.4] })));
      break;
    case 'elang':
      g.push(b(K, (x, y, z) => C(y < -0.3 ? bulu : perut).multiplyScalar(0.94 + 0.06 * sin(x * 30 + y * 26 + z * 20)), 'bulu', { s: [0.98, 0.96, 1] }), [0, 1, 2, 3, 4].map((i) => b(kerucut(0.09, 0.34, 7), perut, 'bulu', { p: [(i - 2) * 0.11, 0.38 - abs(i - 2) * 0.05, -0.34], r: [-2.1, 0, (i - 2) * -0.2], s: [1, 1, 0.5] })), b(rakit([[0.36, 0.14, -0.16, 0.08, 2.2], [0.56, 0.11, -0.17, 0.05, 2.2], [0.68, 0.06, -0.24, -0.03, 2.2], [0.72, 0.02, -0.29, -0.16, 2]]), '#ffb21e', 'plastik'), mata(0.21, 0.1, 0.39, 0.1, '#d98a10', raut), kembar((s) => b(balok(0.2, 0.045, 0.08, 0.02), '#d8cdb8', 'bulu', { p: [s * 0.21, 0.22, 0.42], r: [0, s * 0.3, s * -0.22] })));
      break;
    case 'hantu':
      g.push(b(K, bulu, 'bulu', { s: [1.06, 0.96, 0.94] }), kembar((s) => [b(kerucut(0.13, 0.4, 8), bulu, 'bulu', { p: [s * 0.36, 0.42, 0.04], r: [0.1, 0, -s * 0.7], s: [1, 1, 0.5] }), b(bola(0.24, 18, 12), perut, 'bulu', { p: [s * 0.2, 0.04, 0.33], s: [1, 1.05, 0.45] })]), b(kerucut(0.07, 0.17, 8), '#ffa82e', 'plastik', { p: [0, -0.08, 0.5], r: [2.5, 0, 0] }), mata(0.2, 0.05, 0.43, 0.145, '#ffb81e', raut, 0.2));
      break;
    case 'hiu':
      g.push(b(rakit([[-0.42, 0.24, -0.26, 0.24, 2.3], [-0.2, 0.44, -0.4, 0.42, 2.3], [0.1, 0.5, -0.42, 0.42, 2.3], [0.42, 0.38, -0.3, 0.3, 2.3], [0.66, 0.2, -0.08, 0.2, 2.2], [0.78, 0.06, 0.02, 0.13, 2]], 26), (_x, y, z) => C(y < -0.02 - max(0, z) * -0.12 ? perut : bulu), 'kulit'), b(kerucut(0.2, 0.44, 10), bulu, 'plastik', { p: [0, 0.54, -0.14], r: [-0.5, 0, 0], s: [0.3, 1, 1] }), kembar((s) => [0, 1, 2].map((i) => b(balok(0.02, 0.18, 0.03, 0.008), '#35688f', 'plastik', { p: [s * (0.495 - i * 0.012), -0.04, -0.06 - i * 0.08], r: [0.2, 0, 0] }))), [0, 1, 2, 3, 4, 5, 6].map((i) => b(kerucut(0.032, 0.075, 5), '#ffffff', 'plastik', { p: [(i - 3) * 0.07, -0.13 - abs(i - 3) * 0.004, 0.52 - abs(i - 3) ** 2 * 0.013], r: [PI, 0, 0] })), b(bola(0.2), raut === 'biasa' ? '#7a3340' : '#a83a48', 'plastik', { p: [0, -0.2, 0.32], s: [1.1, raut === 'biasa' ? 0.3 : 0.62, 0.75] }), mata(0.34, 0.12, 0.31, 0.1, '#152a3c', raut, 0.6));
      break;
    case 'monyet':
      g.push(b(K, bulu, 'bulu'), kembar((s) => [b(bola(0.19), bulu, 'bulu', { p: [s * 0.52, 0.02, -0.02], s: [0.7, 1, 0.45] }), b(bola(0.13), perut, 'bulu', { p: [s * 0.54, 0.02, 0.03], s: [0.7, 1, 0.4] }), b(bola(0.23), perut, 'kain', { p: [s * 0.16, 0.08, 0.31], s: [1, 1.1, 0.62] })]), b(bola(0.29), perut, 'kain', { p: [0, -0.17, 0.32], s: [1.1, 0.75, 0.75] }), kembar((s) => b(bola(0.018), '#7a4a34', 'plastik', { p: [s * 0.04, -0.07, 0.53] })), b(kerucut(0.09, 0.26, 7), bulu, 'bulu', { p: [0, 0.56, 0.02], r: [0.5, 0, 0] }), mata(0.17, 0.08, 0.42, 0.1, '#3a2216', raut), mulut(-0.24, 0.53, raut, 0.12));
      break;
    case 'robot':
      g.push(b(balok(0.94, 0.76, 0.78, 0.16), bulu, 'cat'), b(balok(0.8, 0.46, 0.1, 0.05), perut, [0.3, 0.1, 0], { p: [0, 0.02, 0.37] }), kembar((s) => [raut === 'senang' ? b(cincin(0.1, 0.03, PI, 12), w.mata, 'pijar', { p: [s * 0.19, 0.01, 0.43] }) : b(balok(raut === 'kaget' ? 0.19 : 0.15, raut === 'kaget' ? 0.24 : 0.18, 0.04, 0.05), w.mata, 'pijar', { p: [s * 0.19, 0.05, 0.42] }), b(tabung(0.13, 0.13, 0.14, 16), '#8a93a3', 'krom', { p: [s * 0.5, 0, 0], r: [0, 0, PI / 2] }), b(tabung(0.07, 0.07, 0.17, 12), w.mata, 'pijar', { p: [s * 0.5, 0, 0], r: [0, 0, PI / 2] })]), [0, 1, 2].map((i) => b(balok(0.07, raut === 'biasa' ? 0.025 : 0.06, 0.03, 0.01), w.mata, 'pijar', { p: [(i - 1) * 0.1, -0.13, 0.425] })), b(tabung(0.025, 0.025, 0.26, 7), '#9aa3b3', 'krom', { p: [0, 0.5, 0] }), b(bola(0.08), '#ff5a3a', 'pijar', { p: [0, 0.66, 0] }), b(balok(0.6, 0.05, 0.5, 0.02), perut, 'baja', { p: [0, 0.385, -0.04] }));
      break;
    default: {
      // anak
      const { kulit, rambut, warnaRambut: h } = w;
      if (rambut === 'hijab') {
        g.push(b(bola(0.44, 24, 18), kulit, 'kulit', { p: [0, -0.02, 0.07], s: [0.96, 1, 0.94] }), b(new THREE.SphereGeometry(0.535, n(28), n(20), PI / 2 + 0.98, PI * 2 - 1.96), h, 'kain', { p: [0, 0.03, -0.01], s: [1, 1.04, 1] }), b(cincin(0.44, 0.05, PI * 2, 28), C(h).multiplyScalar(1.14), 'kain', { p: [0, 0.02, 0.2], s: [0.98, 1.06, 1.2] }), b(rakit([[-0.3, 0.3, -0.62, -0.3, 2.2], [-0.1, 0.42, -0.66, -0.26, 2.2], [0.16, 0.42, -0.66, -0.34, 2.2], [0.34, 0.26, -0.62, -0.42, 2.2]]), C(h).multiplyScalar(0.94), 'kain'), b(bola(0.045), '#ffd84a', 'krom', { p: [0.3, -0.36, 0.33] }));
      } else {
        g.push(b(bola(0.47, 26, 18), kulit, 'kulit', { s: [0.97, 1, 0.95] }), kembar((s) => b(bola(0.1), kulit, 'kulit', { p: [s * 0.46, -0.03, 0], s: [0.55, 1, 0.8] })));
        const tempurung = (r, y, ry = 0.98) => b(new THREE.SphereGeometry(r, n(26), n(14), 0, PI * 2, 0, PI * 0.56), h, 'rambut', { p: [0, y, -0.045], r: [-0.42, 0, 0], s: [1.03, ry, 1.02] });
        g.push(tempurung(0.5, 0.02));
        if (rambut === 'cepol') g.push(kembar((s) => [b(bola(0.19), h, 'rambut', { p: [s * 0.36, 0.46, -0.1] }), b(cincin(0.12, 0.035), '#35e0ff', 'plastik', { p: [s * 0.3, 0.37, -0.07], r: [PI / 2, s * 0.7, 0] })]), [0, 1, 2].map((i) => b(bola(0.16), h, 'rambut', { p: [(i - 1) * 0.2, 0.31, 0.33], s: [1.1, 0.5, 0.6], r: [0, 0, (1 - i) * 0.4] })));
        if (rambut === 'jabrik') g.push(Array.from({ length: 15 }, (_, i) => { const a = i * 2.4; const q = 0.1 + (i / 15) * 0.4; return b(kerucut(0.13, 0.36, 7), C(h).multiplyScalar(0.88 + (i % 3) * 0.12), 'rambut', { p: [cos(a) * q, 0.5 - q * q * 1.1, sin(a) * q - 0.1], r: [sin(a) * q * 2.2 - 0.25, 0, -cos(a) * q * 2.2] }); }), [0, 1, 2, 3].map((i) => b(kerucut(0.085, 0.26, 6), h, 'rambut', { p: [(i - 1.5) * 0.17, 0.25, 0.41], r: [2.6, 0, (i - 1.5) * 0.22] })));
        if (rambut === 'pendek') g.push([0, 1, 2, 3, 4].map((i) => b(bola(0.13), h, 'rambut', { p: [(i - 2) * 0.16, 0.33 - abs(i - 2) * 0.03, 0.33], s: [1.1, 0.7, 0.7], r: [0, 0, 0.4] })));
      }
      g.push(mata(0.17, 0.02, 0.4, 0.105, w.jenis === 'anak' && h === '#2f7de0' ? '#2f7de0' : '#4a2c1a', raut, 0.22), b(bola(0.04), C(kulit).multiplyScalar(0.92), 'kulit', { p: [0, -0.08, 0.47] }), kembar((s) => [b(bola(0.065), '#ff9a8a', [0, 0.7, 0], { p: [s * 0.28, -0.12, 0.365], s: [1, 0.6, 0.35] }), b(balok(0.14, 0.028, 0.03, 0.01), rambut === 'hijab' ? '#3a2620' : h, 'kain', { p: [s * 0.17, raut === 'kaget' ? 0.23 : 0.185, 0.43], r: [0, s * 0.25, s * (raut === 'kaget' ? -0.12 : 0.1)] })]), mulut(-0.22, 0.42, raut, 0.085));
    }
  }
  // penutup kepala
  const h = w.helm;
  if (w.topi === 'helm') g.push(b(new THREE.SphereGeometry(0.56, n(28), n(16), 0, PI * 2, 0, PI * 0.5), h, 'cat', { p: [0, 0.07, -0.05], r: [-0.16, 0, 0], s: [1.06, 1, 1.06] }), b(cincin(0.57, 0.022, PI * 0.96, 30), '#ffffff', 'cat', { p: [0, 0.07, -0.05], r: [-0.16 + 0.06, PI / 2, 0], s: [1.05, 1, 4.6] }), b(cincin(0.565, 0.035, PI * 2, 28), '#1d2028', 'karet', { p: [0, 0.07, -0.05], r: [PI / 2 - 0.16, 0, 0], s: [1.06, 1.06, 1] }), b(new THREE.SphereGeometry(0.59, n(24), n(6), 0.28, PI - 0.56, PI * 0.33, PI * 0.12), '#24344e', 'kaca', { p: [0, 0.06, -0.03], r: [-0.12, 0, 0], s: [1.04, 1, 1.06] }));
  if (w.topi === 'topi') g.push(b(new THREE.SphereGeometry(0.535, n(26), n(12), 0, PI * 2, 0, PI * 0.45), h, 'kain', { p: [0, 0.1, -0.03], r: [-0.1, 0, 0], s: [1.04, 0.94, 1.04] }), b(new THREE.CylinderGeometry(0.46, 0.46, 0.045, n(20), 1, false, -1.15, 2.3), C(h).multiplyScalar(0.75), 'kain', { p: [0, 0.2, 0.26], r: [0.12, 0, 0], s: [0.95, 1, 1.1] }), b(bola(0.05), '#ffffff', 'kain', { p: [0, 0.6, -0.08] }), b(balok(0.2, 0.16, 0.04, 0.04), '#ffffff', 'kain', { p: [0, 0.36, 0.46], r: [-0.5, 0, 0] }));
  if (w.topi === 'kacamata') g.push(b(cincin(0.445, 0.03, PI * 2, 28), '#2a2f3c', 'karet', { p: [0, 0.24, -0.02], r: [PI / 2 - 0.2, 0, 0], s: [1.02, 0.98, 2] }), kembar((s) => [b(cincin(0.125, 0.035), '#d9a441', 'krom', { p: [s * 0.15, 0.33, 0.42], r: [-0.55, s * 0.2, 0] }), b(bola(0.12, 14, 10), '#4fc4ff', 'kaca', { p: [s * 0.15, 0.33, 0.415], r: [-0.55, s * 0.2, 0], s: [1, 1, 0.35] })]));
  if (w.topi === 'headphone') g.push(b(cincin(0.53, 0.05, PI, 24), h, 'cat', { p: [0, 0.02, -0.02] }), kembar((s) => [b(tabung(0.17, 0.17, 0.13, 18), h, 'cat', { p: [s * 0.52, -0.02, -0.02], r: [0, 0, PI / 2] }), b(tabung(0.13, 0.13, 0.17, 16), '#20242e', 'karet', { p: [s * 0.52, -0.02, -0.02], r: [0, 0, PI / 2] }), b(tabung(0.07, 0.07, 0.19, 12), '#35e0ff', 'pijar', { p: [s * 0.52, -0.02, -0.02], r: [0, 0, PI / 2] })]));
  if (w.topi === 'blangkon') g.push(b(new THREE.SphereGeometry(0.53, n(28), n(14), 0, PI * 2, 0, PI * 0.45), (x, y, z) => C(sin(x * 22) * sin(z * 22 + y * 12) > 0.35 ? '#d9a55a' : h), 'kain', { p: [0, 0.1, -0.03], r: [-0.2, 0, 0], s: [1.03, 0.94, 1.03] }), b(cincin(0.52, 0.055, PI * 2, 28), '#4a2412', 'kain', { p: [0, 0.17, -0.02], r: [PI / 2 - 0.2, 0, 0] }), b(bola(0.15), h, 'kain', { p: [0, 0.06, -0.54], s: [1, 0.9, 0.7] }), kembar((s) => b(kerucut(0.06, 0.3, 7), h, 'kain', { p: [s * 0.09, -0.12, -0.55], r: [PI, 0, s * 0.3] })));
  if (w.topi === 'astronaut') g.push(b(new THREE.SphereGeometry(0.66, n(30), n(20), PI / 2 + 0.95, PI * 2 - 1.9), h, 'plastik', { p: [0, 0.05, -0.03] }), b(cincin(0.55, 0.06, PI * 2, 30), '#ffb23c', 'krom', { p: [0, 0.05, 0.31], s: [0.98, 1.08, 1] }), kembar((s) => b(tabung(0.12, 0.12, 0.12, 14), '#7a3df0', 'cat', { p: [s * 0.66, 0.03, -0.02], r: [0, 0, PI / 2] })), b(tabung(0.018, 0.018, 0.26, 6), '#c7cedb', 'krom', { p: [0.4, 0.68, -0.1], r: [0, 0, -0.3] }), b(bola(0.055), '#35e0ff', 'pijar', { p: [0.44, 0.82, -0.1] }));
  return gabung(g);
}

// ---------- badan ----------
function badan(w, [, cat, kedua], tegak = false) {
  const kulit = w.jenis === 'anak' ? w.baju : (w.bulu ?? w.baju);
  const j = w.jenis;
  const g = [
    b(rakit([[-0.22, 0.2, 0.5, 1.16, 2.4], [-0.08, 0.33, 0.44, 1.2, 2.5], [0.1, 0.33, 0.44, 1.14, 2.5], [0.24, 0.22, 0.5, 1.02, 2.3]]), (x, y, z) => C(z > 0.12 && abs(x) < 0.05 ? '#f2f4f8' : y > 1.05 ? C(w.baju).multiplyScalar(0.8) : w.baju), j === 'robot' ? 'cat' : 'kain', { p: [0, 0, -0.22] }),
    b(tabung(0.17, 0.2, 0.16), j === 'anak' && w.rambut !== 'hijab' ? w.kulit : kulit, 'kain', { p: [0, 1.17, -0.2] }),
    b(balok(0.36, 0.26, 0.04, 0.04), '#ffffff', 'kain', { p: [0, 0.9, -0.465] }), // nomor punggung
    b(balok(0.07, 0.17, 0.05, 0.02), cat, 'kain', { p: [0, 0.9, -0.475] }),
    tegak ? [] : kembar((s) => b(kapsul(0.12, 0.42), j === 'anak' ? '#2a3350' : C(kulit).multiplyScalar(0.92), 'kain', { p: [s * 0.17, 0.52, 0.12], r: [PI / 2 - 0.2, 0, 0] })),
  ];
  const ekor = (w1, w2, r = 0.17) => Array.from({ length: 6 }, (_, i) => b(bola(r * (0.6 + sin((i / 5) * 2.6) * 0.75), 14, 10), i === 5 ? w2 : w1, 'bulu', { p: [sin(i * 0.5) * 0.12, 0.72 + i * 0.13, -0.6 - sin(i * 0.55) * 0.32] }));
  const ekorTipis = (w1, w2) => Array.from({ length: 9 }, (_, i) => b(bola(0.062, 9, 7), i % 3 === 2 ? w2 : w1, 'bulu', { p: [sin(i * 0.45) * 0.2, 0.62 + i * 0.085, -0.62 - sin(i * 0.4) * 0.26], s: 1.15 }));
  if (j === 'rubah') g.push(ekor(w.bulu, w.perut, 0.2));
  if (j === 'kucing') g.push(ekorTipis(w.bulu, '#c96a22'));
  if (j === 'harimau') g.push(ekorTipis(w.bulu, '#241a16'));
  if (j === 'monyet') g.push(ekorTipis(w.bulu, w.bulu));
  if (j === 'kelinci' || j === 'panda' || j === 'beruang') g.push(b(bola(0.15), j === 'panda' ? '#1d1f25' : '#ffffff', 'bulu', { p: [0, 0.68, -0.6] }));
  if (j === 'dino') g.push(b(rakit([[-1.15, 0.03, 0.95, 1.02, 2], [-0.9, 0.12, 0.72, 0.96, 2], [-0.5, 0.24, 0.55, 0.95, 2.2]]), w.bulu, 'plastik'), [0, 1, 2].map((i) => b(kerucut(0.08, 0.2, 6), '#ffb52e', 'plastik', { p: [0, 1.06 - i * 0.02, -0.5 - i * 0.22], r: [-0.6, 0, 0], s: [0.5, 1, 1] })));
  if (j === 'kura') g.push(b(new THREE.SphereGeometry(0.5, n(20), n(12), 0, PI * 2, 0, PI * 0.55), (x, y, z) => C(sin(x * 13) * sin(z * 13) > 0.1 ? '#6a4a22' : '#a5773a'), 'plastik', { p: [0, 0.86, -0.42], r: [-PI / 2, 0, 0], s: [1, 0.62, 1.05] }), b(cincin(0.5, 0.055), '#e8cf8a', 'plastik', { p: [0, 0.86, -0.42] }));
  if (j === 'elang' || j === 'hantu' || j === 'ayam') g.push([0, 1, 2, 3, 4].map((i) => b(balok(0.13, 0.55, 0.04, 0.02), i % 2 ? w.perut : w.bulu, 'bulu', { p: [(i - 2) * 0.12, 0.75, -0.68], r: [-0.9, 0, (i - 2) * -0.16] })));
  if (j === 'hiu') g.push(b(kerucut(0.17, 0.42, 9), w.bulu, 'plastik', { p: [0, 0.98, -0.56], r: [-0.8, 0, 0], s: [0.3, 1, 1] }), kembar((s) => b(kerucut(0.12, 0.42, 9), w.bulu, 'plastik', { p: [0, 0.68 + s * 0.16, -0.78], r: [-PI / 2 - s * 0.75, 0, 0], s: [0.3, 1, 1] })));
  if (j === 'aksolotl') g.push(b(rakit([[-1.05, 0.02, 0.62, 0.98, 2], [-0.8, 0.06, 0.5, 0.98, 2], [-0.45, 0.16, 0.5, 0.85, 2]]), w.bulu, 'plastik'));
  if (w.topi === 'astronaut') g.push(b(balok(0.52, 0.56, 0.24, 0.07), '#e3e7ef', 'plastik', { p: [0, 0.88, -0.54] }), kembar((s) => b(tabung(0.08, 0.08, 0.44), '#7a3df0', 'cat', { p: [s * 0.15, 0.88, -0.68] })));
  if (w.rambut === 'hijab') g.push(b(rakit([[-0.5, 0.12, 0.72, 1.1, 2.2], [-0.36, 0.34, 0.72, 1.24, 2.2], [-0.1, 0.36, 0.86, 1.26, 2.2], [0.06, 0.24, 0.9, 1.16, 2.2]]), w.warnaRambut, 'kain'));
  if (w.topi === 'headphone' || w.jenis === 'robot') g.push(b(balok(0.4, 0.4, 0.16, 0.05), kedua, 'cat', { p: [0, 0.86, -0.5] }), kembar((s) => b(tabung(0.06, 0.06, 0.05), '#35e0ff', 'pijar', { p: [s * 0.1, 0.86, -0.59], r: [PI / 2, 0, 0] })));
  return gabung(g);
}
const LICIN = { dino: 'sisik', aksolotl: 'kulit', hiu: 'kulit', kura: 'sisik', robot: 'cat', anak: 'kain' };
const kulitHewan = (j) => LICIN[j] ?? 'bulu';
/** Lengan dari bahu (pusat putar) ke setir. s = −1 / 1. */
function lengan(w, s) {
  const j = w.jenis;
  const lapis = j === 'anak' || j === 'robot' ? w.baju : w.bulu;
  const tangan = j === 'anak' ? w.kulit : j === 'robot' ? '#9aa3b3' : j === 'panda' ? '#1d1f25' : C(w.bulu).multiplyScalar(0.9);
  if (j === 'panda') return gabung(b(kapsul(0.095, 0.4), '#1d1f25', 'bulu', { p: [-s * 0.05, -0.09, 0.26], r: [PI / 2 + 0.32, 0, s * 0.2] }), b(bola(0.125), '#23252c', 'bulu', { p: [-s * 0.1, -0.17, 0.53] }));
  return gabung(b(bola(0.125), lapis, kulitHewan(j)), b(kapsul(0.09, 0.38), lapis, kulitHewan(j), { p: [-s * 0.05, -0.09, 0.26], r: [PI / 2 + 0.32, 0, s * 0.2] }), b(cincin(0.09, 0.03), w.perut ?? '#ffffff', 'kain', { p: [-s * 0.09, -0.15, 0.45], r: [0.32, 0, 0] }), b(bola(0.12), tangan, j === 'anak' ? 'kulit' : kulitHewan(j), { p: [-s * 0.1, -0.17, 0.53] }));
}

// ---------- kart ----------
const RODA = { roket: [0.33, 0.42], otot: [0.36, 0.46], buggy: [0.44, 0.5], jet: [0.32, 0.38], mungil: [0.33, 0.36], klasik: [0.37, 0.43] };
export const roda = (bentuk) => RODA[bentuk];
export function gambarRoda(r, l, velg, kasar) {
  const c = l / 2;
  return gabung(
    b(cincin(r - c * 0.62, c * 0.72, PI * 2, 26), '#1b1c20', 'karet', { r: [0, PI / 2, 0], s: [1.45, 1, 1] }),
    b(tabung(r - 0.02, r - 0.02, l * 0.86, 24), '#222429', 'karet', { r: [0, 0, PI / 2] }),
    kasar ? Array.from({ length: 14 }, (_, i) => b(balok(l * 0.95, 0.05, 0.075, 0.01), '#2a2c32', 'karet', { p: [0, cos((i / 14) * PI * 2) * r, sin((i / 14) * PI * 2) * r], r: [(i / 14) * PI * 2, 0, 0] })) : null,
    b(tabung(r * 0.62, r * 0.62, l * 1.02, 22), '#c4cad4', 'krom', { r: [0, 0, PI / 2] }),
    kembar((s) => [b(tabung(r * 0.5, r * 0.5, 0.02, 20), '#2b2f38', 'baja', { p: [s * l * 0.515, 0, 0], r: [0, 0, PI / 2] }), [0, 1, 2, 3, 4].map((i) => b(balok(0.035, r * 0.5, r * 0.16, 0.012), velg, 'cat', { p: [s * l * 0.53, cos(i * 1.257) * r * 0.29, sin(i * 1.257) * r * 0.29], r: [i * 1.257, 0, 0] })), b(tabung(r * 0.15, r * 0.15, 0.05, 12), velg, 'krom', { p: [s * l * 0.54, 0, 0], r: [0, 0, PI / 2] })]),
  );
}
const lampuDepan = (x, y, z, r = 0.09) => kembar((s) => [b(tabung(r * 1.25, r, 0.1, 16), '#dfe4ec', 'krom', { p: [s * x, y, z], r: [PI / 2, 0, 0] }), b(bola(r, 12, 8), '#fff6d8', 'pijar', { p: [s * x, y, z + 0.045], s: [1, 1, 0.45] })]);
const lampuBelakang = (x, y, z, l = 0.2) => kembar((s) => b(balok(l, 0.075, 0.05, 0.02), '#ff2a2a', 'pijar', { p: [s * x, y, z] }));
const knalpot = (x, y, z, r = 0.085, p = 0.5) => kembar((s) => [b(tabung(r, r, p, 16), '#cfd5df', 'krom', { p: [s * x, y, z], r: [PI / 2, 0, 0] }), b(tabung(r * 0.74, r * 0.74, p + 0.012, 14), '#15161a', 'karet', { p: [s * x, y, z], r: [PI / 2, 0, 0] })]);
/** Badan kart; semburan = letak ujung knalpot. */
export const SEMBUR = { roket: [0.3, 0.52, -1.42], otot: [0.62, 0.36, -1.25], buggy: [0.26, 0.74, -1.18], jet: [0, 0.62, -1.42], mungil: [0.28, 0.4, -1.12], klasik: [0.34, 0.5, -1.3] };
function badanKart([bentuk, cat, kedua]) {
  const garis = (l) => (x, y, z) => C(abs(x) < l && y > 0.3 ? kedua : cat);
  const [r1, r2] = RODA[bentuk];
  const g = [
    // lantai, jok, setir, gandar: sama untuk semua kart
    b(balok(1.05, 0.1, 2.1, 0.04), '#23262e', 'baja', { p: [0, 0.24, 0] }),
    b(rakit([[-0.66, 0.26, 0.4, 1.1, 3], [-0.52, 0.36, 0.38, 1.08, 3.4], [-0.44, 0.33, 0.4, 0.98, 3.4]]), '#24272f', 'kain'),
    b(balok(0.66, 0.14, 0.62, 0.06), '#2c3038', 'kain', { p: [0, 0.42, -0.2] }),
    b(cincin(0.19, 0.035, PI * 2, 20), '#1d1f26', 'karet', { p: [0, 0.89, 0.34], r: [-0.55, 0, 0] }),
    b(tabung(0.03, 0.03, 0.42), '#aab2c0', 'krom', { p: [0, 0.74, 0.5], r: [-1.05, 0, 0] }),
    b(tabung(0.045, 0.045, 1.5), '#8b94a4', 'krom', { p: [0, r1, 0.86], r: [0, 0, PI / 2] }),
    b(tabung(0.055, 0.055, 1.5), '#8b94a4', 'krom', { p: [0, r2, -0.78], r: [0, 0, PI / 2] }),
  ];
  if (bentuk === 'roket')
    g.push(b(rakit([[-1.12, 0.34, 0.26, 0.62], [-0.8, 0.46, 0.2, 0.7], [-0.3, 0.52, 0.18, 0.56, 4], [0.3, 0.48, 0.18, 0.56, 4], [0.5, 0.42, 0.18, 0.72], [0.95, 0.32, 0.2, 0.62, 2.6], [1.35, 0.17, 0.26, 0.48, 2.2], [1.6, 0.03, 0.33, 0.38, 2]], 26), garis(0.1), 'cat'), kembar((s) => [b(rakit([[-0.62, 0.08, 0.24, 0.42], [-0.2, 0.17, 0.2, 0.5], [0.42, 0.13, 0.2, 0.46], [0.62, 0.03, 0.28, 0.36]]), kedua, 'cat', { p: [s * 0.63, 0, 0] }), b(balok(0.06, 0.52, 0.5, 0.03), cat, 'cat', { p: [s * 0.42, 0.88, -1.02], r: [-0.35, 0, s * -0.22] })]), b(balok(1.02, 0.055, 0.32, 0.02), kedua, 'cat', { p: [0, 1.12, -1.13], r: [-0.12, 0, 0] }), knalpot(0.3, 0.52, -1.16, 0.12), lampuDepan(0.26, 0.5, 1.02, 0.07), lampuBelakang(0.12, 0.72, -1.12, 0.16));
  if (bentuk === 'otot')
    g.push(b(rakit([[-1.18, 0.5, 0.24, 0.62, 5], [-1.02, 0.6, 0.2, 0.7, 5], [-0.6, 0.56, 0.2, 0.62, 5], [0.32, 0.54, 0.2, 0.58, 5], [0.5, 0.52, 0.2, 0.74, 5], [1.12, 0.48, 0.2, 0.64, 5], [1.26, 0.44, 0.24, 0.52, 4]], 28), garis(0.13), 'cat'), b(balok(0.34, 0.2, 0.44, 0.06), '#d7dde6', 'krom', { p: [0, 0.82, 0.78] }), [0, 1, 2].map((i) => b(tabung(0.05, 0.05, 0.16), '#e9edf3', 'krom', { p: [0, 0.94, 0.64 + i * 0.14] })), b(balok(0.86, 0.16, 0.06, 0.02), '#d9dee6', 'krom', { p: [0, 0.4, 1.27] }), [0, 1, 2, 3, 4, 5].map((i) => b(balok(0.03, 0.12, 0.075, 0.005), '#1d2027', 'karet', { p: [-0.3 + i * 0.12, 0.4, 1.28] })), kembar((s) => [b(tabung(0.065, 0.065, 1.2), '#d5dbe4', 'krom', { p: [s * 0.62, 0.34, -0.65], r: [PI / 2, 0, 0] }), b(rakit([[-1.22, 0.1, 0.62, 0.8, 4], [-0.78, 0.2, 0.86, 0.98, 3], [-0.34, 0.1, 0.6, 0.76, 4]]), cat, 'cat', { p: [s * 0.7, 0, 0] })]), b(balok(1.24, 0.06, 0.3, 0.02), kedua, 'cat', { p: [0, 0.86, -1.14], r: [-0.2, 0, 0] }), lampuDepan(0.33, 0.54, 1.22, 0.085), lampuBelakang(0.32, 0.56, -1.2, 0.26));
  if (bentuk === 'buggy')
    g.push(b(rakit([[-1, 0.4, 0.3, 0.6, 3], [-0.5, 0.5, 0.24, 0.62, 3.4], [0.35, 0.48, 0.24, 0.62, 3.4], [0.62, 0.36, 0.28, 0.74, 3], [1.1, 0.24, 0.36, 0.62, 2.6], [1.25, 0.12, 0.42, 0.54, 2.2]], 26), garis(0.09), 'cat'), kembar((s) => [b(tabung(0.04, 0.04, 1.25), '#e6eaf0', 'krom', { p: [s * 0.44, 1.12, -0.72], r: [0.12, 0, 0] }), b(tabung(0.035, 0.035, 0.95), '#e6eaf0', 'krom', { p: [s * 0.44, 0.92, -0.98], r: [0.62, 0, 0] }), b(balok(0.34, 0.05, 0.72, 0.02), cat, 'cat', { p: [s * 0.79, r1 * 2 + 0.13, 0.86], r: [0.06, 0, 0] }), b(balok(0.4, 0.05, 0.8, 0.02), cat, 'cat', { p: [s * 0.82, r2 * 2 + 0.13, -0.78], r: [-0.06, 0, 0] }), b(tabung(0.06, 0.06, 0.5), kedua, 'cat', { p: [s * 0.42, 0.72, -0.82], r: [0, 0, s * 0.7] })]), b(tabung(0.04, 0.04, 0.94), '#e6eaf0', 'krom', { p: [0, 1.74, -0.8], r: [0, 0, PI / 2] }), [-0.27, -0.09, 0.09, 0.27].map((x) => b(bola(0.075, 12, 8), '#fff2c8', 'pijar', { p: [x, 1.84, -0.77], s: [1, 1, 0.6] })), b(cincin(0.36, 0.13, PI * 2, 22), '#1e2026', 'karet', { p: [0, 0.98, -1.1], r: [0.5, 0, 0] }), b(tabung(0.2, 0.2, 0.14), kedua, 'cat', { p: [0, 0.98, -1.1], r: [PI / 2 + 0.5, 0, 0] }), knalpot(0.26, 0.72, -1, 0.07, 0.4), b(tabung(0.05, 0.05, 0.9), '#e6eaf0', 'krom', { p: [0, 0.42, 1.28], r: [0, 0, PI / 2] }), lampuDepan(0.2, 0.64, 1.1, 0.08), lampuBelakang(0.28, 0.6, -1.03, 0.14));
  if (bentuk === 'jet')
    g.push(b(rakit([[-1.1, 0.3, 0.28, 0.9, 2.3], [-0.72, 0.42, 0.22, 0.8, 2.6], [-0.3, 0.46, 0.2, 0.56, 3.6], [0.3, 0.42, 0.2, 0.56, 3.6], [0.52, 0.36, 0.2, 0.72, 2.6], [1.1, 0.22, 0.26, 0.56, 2.2], [1.5, 0.08, 0.34, 0.46, 2], [1.72, 0.015, 0.39, 0.42, 2]], 26), garis(0.08), 'cat'), kembar((s) => [b(rakit([[-0.98, 0.52, 0.42, 0.5, 6], [-0.3, 0.3, 0.41, 0.49, 6], [0.3, 0.05, 0.42, 0.47, 4]]), kedua, 'cat', { p: [s * 0.52, 0, 0], s: [0.9, 1, 1] }), b(balok(0.05, 0.5, 0.42, 0.02), cat, 'cat', { p: [s * 0.92, 0.66, -0.88], r: [-0.4, 0, s * 0.14] }), b(balok(0.03, 0.05, 0.5, 0.01), kedua, 'pijar', { p: [s * 0.47, 0.5, 0.1] })]), b(tabung(0.29, 0.33, 0.5, 22), '#c4cbd6', 'krom', { p: [0, 0.62, -1.14], r: [PI / 2, 0, 0] }), b(tabung(0.24, 0.24, 0.52, 20), '#131419', 'karet', { p: [0, 0.62, -1.15], r: [PI / 2, 0, 0] }), b(bola(0.17, 14, 10), '#ff9a3a', 'redup', { p: [0, 0.62, -1.34], s: [1, 1, 0.4] }), b(balok(0.05, 0.52, 0.5, 0.02), kedua, 'cat', { p: [0, 1.14, -1.06], r: [-0.5, 0, 0] }), lampuDepan(0.2, 0.44, 1.18, 0.055), lampuBelakang(0.36, 0.8, -1.06, 0.12));
  if (bentuk === 'mungil')
    g.push(b(rakit([[-1, 0.26, 0.32, 0.62, 2.3], [-0.76, 0.5, 0.22, 0.78, 2.5], [-0.35, 0.56, 0.2, 0.62, 3], [0.3, 0.56, 0.2, 0.62, 3], [0.52, 0.52, 0.2, 0.8, 2.6], [0.95, 0.42, 0.22, 0.74, 2.3], [1.2, 0.24, 0.3, 0.6, 2.1], [1.28, 0.06, 0.4, 0.5, 2]], 28), (x, y, z) => C(y < 0.36 ? kedua : cat), 'cat'), kembar((s) => [b(new THREE.SphereGeometry(0.42, n(18), n(9), 0, PI * 2, 0, PI / 2), cat, 'cat', { p: [s * 0.74, 0.36, 0.86], s: [0.5, 0.95, 1.15] }), b(new THREE.SphereGeometry(0.44, n(18), n(9), 0, PI * 2, 0, PI / 2), cat, 'cat', { p: [s * 0.74, 0.38, -0.78], s: [0.52, 0.95, 1.15] })]), b(cincin(0.36, 0.045, PI, 20), '#dfe4ec', 'krom', { p: [0, 0.66, -0.82] }), b(bola(0.09), kedua, 'cat', { p: [0, 0.79, 0.86] }), b(balok(0.7, 0.05, 0.24, 0.02), kedua, 'cat', { p: [0, 0.98, -0.98] }), knalpot(0.28, 0.4, -0.98, 0.075, 0.3), lampuDepan(0.27, 0.6, 1.08, 0.105), lampuBelakang(0.3, 0.62, -0.88, 0.15));
  if (bentuk === 'klasik')
    g.push(b(rakit([[-1.12, 0.26, 0.32, 0.66, 2.4], [-0.75, 0.42, 0.22, 0.74, 2.6], [-0.3, 0.47, 0.2, 0.58, 3.4], [0.3, 0.45, 0.2, 0.58, 3.4], [0.5, 0.42, 0.2, 0.78, 2.5], [1.05, 0.3, 0.22, 0.66, 2.4], [1.28, 0.27, 0.26, 0.6, 2.6]], 26), garis(0.11), 'cat'), b(cincin(0.24, 0.04), '#e2e7ee', 'krom', { p: [0, 0.43, 1.29], s: [1.1, 0.75, 1] }), [0, 1, 2, 3].map((i) => b(balok(0.45, 0.022, 0.02, 0.005), '#c9d0db', 'krom', { p: [0, 0.33 + i * 0.065, 1.29] })), kembar((s) => [b(tabung(0.075, 0.075, 1), '#d5dbe4', 'krom', { p: [s * 0.52, 0.42, -0.42], r: [PI / 2, 0, 0] }), b(balok(0.05, 0.3, 0.06, 0.02), '#d5dbe4', 'krom', { p: [s * 0.36, 0.86, -1.02] }), b(balok(0.32, 0.045, 0.6, 0.02), kedua, 'cat', { p: [s * 0.78, r1 * 2 + 0.11, 0.86], r: [0.05, 0, 0] })]), b(balok(1.16, 0.06, 0.34, 0.025), cat, 'cat', { p: [0, 1.04, -1.06], r: [-0.16, 0, 0] }), kembar((s) => b(balok(0.045, 0.2, 0.4, 0.02), kedua, 'cat', { p: [s * 0.58, 1.05, -1.06] })), b(rakit([[0.3, 0.3, 0.72, 0.76, 2], [0.42, 0.32, 0.74, 0.98, 2.4], [0.44, 0.32, 0.74, 0.98, 2.4]]), '#8fd4ff', 'kaca'), knalpot(0.34, 0.5, -1.06, 0.08, 0.46), lampuDepan(0.34, 0.62, 1.1, 0.1), lampuBelakang(0.24, 0.62, -1.1, 0.16));
  g.push(b(balok(0.3, 0.2, 0.03, 0.01), '#f6f7fa', 'plastik', { p: [0, 0.4, bentuk === 'jet' ? -0.95 : -1.19] }));
  return gabung(g);
}

const simpan = new Map();
/** Semua geometri satu pembalap; dibuat sekali lalu dipakai bersama. */
export function geometri(k, rinci = 1) {
  const kunci = `${k}:${rinci}`;
  if (simpan.has(kunci)) return simpan.get(kunci);
  R = rinci;
  const { wujud: w, kart } = PEMBALAP[k];
  const [r1, r2] = RODA[kart[0]];
  const depan = () => gambarRoda(r1, 0.32, kart[2], kart[0] === 'buggy');
  const belakang = () => gambarRoda(r2, 0.4, kart[2], kart[0] === 'buggy');
  const g = {
    kart: badanKart(kart),
    badan: badan(w, kart),
    kepala: { biasa: kepala(w, 'biasa'), senang: rinci < 0.6 ? null : kepala(w, 'senang'), kaget: rinci < 0.6 ? null : kepala(w, 'kaget') },
    lengan: [lengan(w, -1), lengan(w, 1)],
    rodaDepan: depan(),
    rodaBelakang: gabung(taruh(belakang(), -0.8, 0, 0), taruh(belakang(), 0.8, 0, 0)),
    r1, r2,
  };
  if (rinci < 0.6) {
    const s = w.besar ?? 1;
    g.utuh = gabung(g.kart, taruh(g.badan, 0, 0.42 * (1 - s), 0, 0, s), taruh(g.kepala.biasa, 0, KEPALA.y, KEPALA.z, 0, s), taruh(g.lengan[0], -0.32, 1.02, -0.2, 0, s), taruh(g.lengan[1], 0.32, 1.02, -0.2, 0, s), taruh(g.rodaDepan, -0.76, r1, 0.86), taruh(g.rodaDepan, 0.76, r1, 0.86), taruh(g.rodaBelakang, 0, r2, -0.78));
  }
  R = 1;
  for (const x of [g.kart, g.badan, ...Object.values(g.kepala), ...g.lengan, g.rodaDepan, g.rodaBelakang, g.utuh]) if (x) x.userData.tetap = true;
  simpan.set(kunci, g);
  return g;
}
/** Badan tanpa kaki duduk, untuk karakter yang berdiri (Djawas City Explorer). */
export function tubuhTegak(k, rinci = 1) {
  const kunci = `${k}:${rinci}:tegak`;
  if (!simpan.has(kunci)) {
    R = rinci;
    const g = badan(PEMBALAP[k].wujud, PEMBALAP[k].kart, true);
    R = 1;
    g.userData.tetap = true;
    simpan.set(kunci, g);
  }
  return simpan.get(kunci);
}
/** Bentuk jauh: titik-titik yang berdekatan (satu kubus kecil) disatukan, warnanya tetap. Dibuat sekali tiap pembalap. */
export function ringkas(k, sel = 0.17) {
  const kunci = `${k}:ringkas`;
  if (simpan.has(kunci)) return simpan.get(kunci);
  const x = padatkan(geometri(k, 0.5).utuh, sel);
  simpan.set(kunci, x);
  return x;
}
/** Satukan titik yang berdekatan menjadi satu; warna dan sifat permukaannya tetap. */
export function padatkan(g, sel = 0.17) {
  const { array: p, count } = g.attributes.position;
  const wakil = new Map();
  const ke = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    const s = `${Math.round(p[i * 3] / sel)},${Math.round(p[i * 3 + 1] / sel)},${Math.round(p[i * 3 + 2] / sel)}`;
    if (!wakil.has(s)) wakil.set(s, i);
    ke[i] = wakil.get(s);
  }
  const n = g.index ? g.index.count : count;
  const isi = [];
  const pernah = new Set();
  for (let i = 0; i < n; i += 3) {
    const [a, b, c] = [0, 1, 2].map((j) => ke[g.index ? g.index.array[i + j] : i + j]);
    const s = [a, b, c].sort().join();
    if (a === b || b === c || a === c || pernah.has(s)) continue;
    pernah.add(s);
    isi.push(a, b, c);
  }
  const x = new THREE.BufferGeometry();
  for (const nama in g.attributes) x.setAttribute(nama, g.attributes[nama]);
  x.setIndex(isi);
  x.userData.tetap = true;
  return x;
}
export const KEPALA = { y: 1.62, z: -0.16 };

const bahanGelembung = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { jam: { value: 0 }, w: { value: new THREE.Color('#4fd0ff') } },
  vertexShader: 'varying vec3 n; varying vec3 v; varying vec3 p; void main(){ p = position; vec4 q = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-q.xyz); gl_Position = projectionMatrix * q; }',
  fragmentShader: 'varying vec3 n; varying vec3 v; varying vec3 p; uniform float jam; uniform vec3 w; void main(){ float t = pow(1. - abs(dot(n, v)), 2.2); float g = .5 + .5 * sin(p.y * 6. + p.x * 3. + jam * 4.); gl_FragColor = vec4(w * (t * 1.5 + .1 + g * .08) + vec3(.6, .3, .8) * t * g * .5, 1.); }',
});
bahanGelembung.userData.tetap = true;
export const majukanGelembung = (t) => (bahanGelembung.uniforms.jam.value = t);
const geoGelembung = new THREE.SphereGeometry(1.95, 28, 18);
geoGelembung.userData.tetap = true;

/** Topeng Sakti: topeng kayu ukir bersinar yang melayang di atas pembalap. */
let topeng;
const geoTopeng = () => (topeng ??= Object.assign(gabung(b(new THREE.SphereGeometry(0.5, 22, 16), '#b8622e', 'kayu', { s: [0.86, 1.15, 0.42] }), kembar((s) => [b(new THREE.TorusGeometry(0.13, 0.04, 8, 18), '#ffd23c', 'krom', { p: [s * 0.18, 0.12, 0.19] }), b(new THREE.SphereGeometry(0.1, 12, 8), '#6affea', 'pijar', { p: [s * 0.18, 0.12, 0.17], s: [1, 1, 0.5] }), b(new THREE.ConeGeometry(0.13, 0.5, 8), '#ffd23c', 'krom', { p: [s * 0.32, 0.62, 0], r: [0, 0, -s * 0.5] })]), [0, 1, 2, 3, 4].map((i) => b(new THREE.ConeGeometry(0.09, 0.5 - Math.abs(i - 2) * 0.06, 7), ['#38c8ff', '#ff5a3a', '#4fd06a', '#ff5a3a', '#38c8ff'][i], 'bulu', { p: [(i - 2) * 0.13, 0.78 - Math.abs(i - 2) * 0.05, -0.04], r: [-0.15, 0, (2 - i) * 0.2] })), b(new THREE.TorusGeometry(0.16, 0.045, 8, 16, PI), '#ffd23c', 'krom', { p: [0, -0.18, 0.18], r: [0, 0, PI] }), b(kotakHalus(0.08, 0.26, 0.1, 0.03), '#ffd23c', 'krom', { p: [0, 0, 0.23] })), { userData: { tetap: true } }));

const bahanKart = serba({ envMapIntensity: 1.25 });
bahanKart.userData.tetap = true;
/** Bulu sungguhan: beberapa lapis tipis di atas kulit, hanya untuk pembalap yang sedang dilihat dari dekat. */
const selubung = new Map();
const bahanSelubung = (n) => {
  if (!selubung.has(n)) selubung.set(n, Object.assign(serba({ selubung: n }), { userData: { tetap: true } }));
  return selubung.get(n);
};
const berbulu = (g) => (g.userData.berbulu ??= g.attributes.sifat.array.some((x, i) => i % 4 === 3 && Math.abs(x - 12) < 0.1));
/** Bayangan sentuh di bawah kart: membuatnya menapak di jalan pada semua mutu gambar. */
let bayanganSentuh;
const bayang = () => (bayanganSentuh ??= (() => {
  const g = new THREE.PlaneGeometry(2.9, 3.7).rotateX(-PI / 2);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; void main(){ vec2 q = max(abs(u) - vec2(.42, .5), 0.) / vec2(.58, .5); gl_FragColor = vec4(0., 0., .01, .62 * pow(max(0., 1. - length(q)), 1.6)); }' });
  g.userData.tetap = m.userData.tetap = true;
  return [g, m];
})());
export class Kart3D {
  /** k = nomor pembalap; ringan: selalu satu gabungan (HP lemah, kart siswa lain). */
  constructor(k, { ringan = false, bayangan = true, rinci = 1, bulu = 0 } = {}) {
    this.k = k;
    const w = PEMBALAP[k].wujud;
    this.obj = new THREE.Group();
    this.obj.rotation.order = 'YXZ';
    this.miring = new THREE.Group();
    this.obj.add(this.miring);
    const s = w.besar ?? 1;
    const m = (g) => {
      const o = new THREE.Mesh(g, bahanKart);
      o.castShadow = bayangan;
      return o;
    };
    this.alas = new THREE.Mesh(...bayang());
    this.alas.position.y = 0.06;
    this.obj.add(this.alas);
    const lapisi = (o) => {
      if (!bulu || !berbulu(o.geometry)) return null;
      const x = new THREE.InstancedMesh(o.geometry, bahanSelubung(bulu), bulu);
      const e = new THREE.Matrix4();
      for (let i = 0; i < bulu; i++) x.setMatrixAt(i, e);
      x.frustumCulled = false;
      o.add(x);
      return x;
    };
    const jauh = geometri(k, 0.5);
    this.utuh = m(jauh.utuh);
    this.miring.add(this.utuh);
    this.kecil = null;
    this.ringan = ringan;
    if (!ringan) {
      const g = (this.g = geometri(k, rinci));
      this.dekat = new THREE.Group();
      this.dekat.add(m(g.kart));
      this.orang = new THREE.Group();
      this.orang.position.y = 0.42;
      this.orang.scale.setScalar(s);
      const badanM = m(g.badan);
      badanM.position.y = -0.42;
      this.kepala = m(g.kepala.biasa);
      this.kepala.position.set(0, KEPALA.y - 0.42, KEPALA.z);
      this.lengan = g.lengan.map((x, i) => {
        const o = m(x);
        o.position.set(i ? 0.32 : -0.32, 1.02 - 0.42, -0.2);
        o.rotation.order = 'ZXY';
        return o;
      });
      this.orang.add(badanM, this.kepala, ...this.lengan);
      this.buluKepala = lapisi(this.kepala);
      for (const o of [badanM, ...this.lengan]) lapisi(o);
      this.rodaDepan = [-1, 1].map((x) => {
        const p = new THREE.Group();
        p.position.set(x * 0.76, g.r1, 0.86);
        p.add(m(g.rodaDepan));
        return p;
      });
      this.rodaBelakang = m(g.rodaBelakang);
      this.rodaBelakang.position.set(0, g.r2, -0.78);
      this.dekat.add(this.orang, ...this.rodaDepan, this.rodaBelakang);
      this.miring.add(this.dekat);
      this.utuh.visible = false;
    }
    this.sembur = SEMBUR[PEMBALAP[k].kart[0]];
    this.t = Math.random() * 9;
    this.raut = 'biasa';
    this.lamaRaut = 0;
    this.sorak = 0;
    this.putar = 0;
  }
  /** 0 = lengkap, 1 = satu gabungan, 2 = bentuk ringkas untuk kart yang jauh atau di luar jatah HP. */
  jauhkan(j) {
    if (this.ringan) j ||= 1;
    if (j === 2 && !this.kecil) this.miring.add((this.kecil = new THREE.Mesh(ringkas(this.k), bahanKart)));
    if (this.dekat) this.dekat.visible = !j;
    this.utuh.visible = j === 1;
    if (this.kecil) this.kecil.visible = j === 2;
  }
  ekspresi(raut, lama = 1.6) {
    this.raut = raut;
    this.lamaRaut = lama;
    if (raut === 'senang') this.sorak = lama;
  }
  /** isi = { v, setir, drift, kena, perisai, topeng, turbo, getar } */
  gerak(dt, { v = 0, setir = 0, drift = 0, kena = 0, perisai = false, topeng: tp = false, turbo = 0 } = {}) {
    this.t += dt;
    const t = this.t;
    if (perisai && !this.gelembung) (this.gelembung = new THREE.Mesh(geoGelembung, bahanGelembung)), (this.gelembung.position.y = 0.95), this.obj.add(this.gelembung);
    if (this.gelembung) (this.gelembung.visible = perisai), this.gelembung.scale.setScalar(1 + sin(t * 3) * 0.025);
    if (tp && !this.topeng) (this.topeng = new THREE.Mesh(geoTopeng(), BAHAN.serba)), this.obj.add(this.topeng);
    if (this.topeng) {
      this.topeng.visible = tp;
      this.topeng.position.set(sin(t * 2.6) * 0.55, 2.95 + sin(t * 5) * 0.12, cos(t * 2.6) * 0.3 - 0.2);
      this.topeng.rotation.y = PI + sin(t * 2) * 0.5;
    }
    // kart miring saat berbelok, bergetar halus menurut kecepatan
    const m = this.miring;
    m.rotation.z += ((-setir * 0.055 - drift * 0.07) * min(1, v / 20) - m.rotation.z) * min(1, dt * 8);
    m.rotation.x += ((turbo > 0 ? -0.07 : 0) - m.rotation.x) * min(1, dt * 6);
    m.position.y = sin(t * 34) * 0.006 * min(1, v / 14);
    this.putar = kena > 0 ? this.putar + dt * 9 : this.putar + (0 - (this.putar % (PI * 2))) * min(1, dt * 7);
    m.rotation.y = this.putar % (PI * 2);
    if (this.ringan || !this.dekat.visible) return;
    this.lamaRaut -= dt;
    const raut = kena > 0 ? 'kaget' : this.lamaRaut > 0 ? this.raut : turbo > 0 ? 'senang' : 'biasa';
    const g = this.g.kepala[raut];
    if (this.kepala.geometry !== g) {
      this.kepala.geometry = g;
      if (this.buluKepala) this.buluKepala.geometry = g;
    }
    this.rodaBelakang.rotation.x += (v * dt) / this.g.r2;
    for (const r of this.rodaDepan) (r.rotation.y += (-setir * 0.42 + drift * 0.35 - r.rotation.y) * min(1, dt * 10)), (r.children[0].rotation.x += (v * dt) / this.g.r1);
    this.orang.rotation.z += (setir * 0.2 + drift * 0.12 - this.orang.rotation.z) * min(1, dt * 7);
    this.orang.rotation.x = turbo > 0 ? -0.1 : sin(t * 2.2) * 0.012;
    this.kepala.rotation.y += (-setir * 0.42 - drift * 0.2 - this.kepala.rotation.y) * min(1, dt * 7);
    this.kepala.rotation.z = sin(t * 7) * 0.02 * min(1, v / 12);
    this.sorak = max(0, this.sorak - dt);
    this.kepala.position.y = KEPALA.y - 0.42 + (this.sorak > 0 ? abs(sin(t * 11)) * 0.08 : 0);
    this.lengan.forEach((l, i) => {
      const s = i ? 1 : -1;
      const naik = this.sorak > 0 || kena > 0;
      const tuju = naik ? -1.9 + sin(t * 13 + i * 1.4) * 0.28 : -setir * s * 0.16;
      l.rotation.x += (tuju - l.rotation.x) * min(1, dt * 11);
      l.rotation.z += ((naik ? s * 0.3 : 0) - l.rotation.z) * min(1, dt * 11);
    });
  }
}
