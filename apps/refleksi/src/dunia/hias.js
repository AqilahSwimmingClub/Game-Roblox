/** Benda hias bersama: rumah, ruko, batu, peti, dan pohon. Semuanya geometri berwarna yang bisa digabung. */
import * as THREE from 'three';
import { LAPIS } from '../../../racing/src/dunia/tekstur.js';
import { b, bola, gumpal, kapsul, kotak, kotakHalus, tabung, taruh } from '../../../racing/src/dunia/bahan.js';

export const lapis = (n, kasar = 0.92) => [0, kasar, 0, LAPIS[n]];
const C = (x) => new THREE.Color(x);
export const terang = (x, k) => C(x).multiplyScalar(k);
/** Atap pelana; bubungannya sepanjang z. */
export function pelana(l, t, p, warna, bahan = lapis('papan')) {
  const m = Math.hypot(l / 2, t);
  const a = Math.atan2(t, l / 2);
  return [
    ...[-1, 1].map((s) => b(kotak(m + 0.35, 0.16, p + 0.7), (_x, y) => terang(warna, 0.8 + 0.3 * (y / t)), bahan, { p: [(s * l) / 4, t / 2, 0], r: [0, 0, -s * a] })),
    ...[-1, 1].map((s) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(s > 0 ? [-l / 2, 0, 0, l / 2, 0, 0, 0, t, 0] : [l / 2, 0, 0, -l / 2, 0, 0, 0, t, 0], 3));
      g.computeVertexNormals();
      return b(g, terang('#f3e6cc', 0.95), 'kayu', { p: [0, 0, (s * p) / 2] });
    }),
  ];
}
/** Jendela dan etalase menyala: rumah terlihat berpenghuni saat senja. */
const NYALA = [0, 0.4, 1.7, -1];
const jendela = (x, y, z, r = 0, l = 0.9, t = 1) => [b(kotak(l + 0.2, t + 0.2, 0.1), '#d8c8ac', 'kayu', { p: [x, y, z], r: [0, r, 0] }), b(kotak(l, t, 0.14), '#ffb45c', NYALA, { p: [x, y, z], r: [0, r, 0] })];
/** Rumah kampung menghadap +x. */
export const rumah = (dinding, atap, { l = 5.4, p = 7, t = 2.7 } = {}) => [
  b(kotak(l + 0.6, 0.4, p + 0.6), '#a79a88', lapis('batu'), { p: [0, 0.2, 0] }),
  b(kotak(l, t, p), (_x, y) => terang(dinding, 0.86 + 0.06 * y), lapis('beton'), { p: [0, t / 2 + 0.4, 0] }),
  ...pelana(l + 1.3, 2, p + 0.8, atap).map((g) => g.translate(0, t + 0.4, 0)),
  b(kotak(0.12, 1.9, 1), '#7a4a28', 'kayu', { p: [l / 2 + 0.03, 1.35, 0] }),
  ...jendela(l / 2 + 0.02, 1.8, 2.1, Math.PI / 2), ...jendela(l / 2 + 0.02, 1.8, -2.1, Math.PI / 2),
  ...[-1, 1].map((s) => b(tabung(0.1, 0.12, t + 0.1, 8), '#8a5a34', 'kayu', { p: [l / 2 + 1, t / 2 + 0.35, s * 2.6] })),
  b(kotak(1.7, 0.12, p), terang(atap, 0.85), lapis('papan'), { p: [l / 2 + 0.6, t + 0.42, 0], r: [0, 0, -0.16] }),
];
/** Ruko warna-warni menghadap +x. */
export const ruko = (w, w2, tingkat = 2, p = 7) => {
  const t = 3.1 * tingkat + 0.6;
  return [
    b(kotak(6, t, p), (_x, y) => terang(w, 0.84 + 0.03 * y), lapis('beton'), { p: [0, t / 2, 0] }),
    b(kotak(6.4, 0.35, p + 0.3), '#f5efe2', lapis('beton'), { p: [0, t, 0] }),
    b(kotak(0.16, 2, p - 1.2), '#27414f', 'kaca', { p: [3, 1.25, 0] }),
    b(kotak(1.5, 0.12, p - 0.6), w2, 'kain', { p: [3.6, 2.7, 0], r: [0, 0, -0.22] }),
    b(kotak(0.2, 0.75, p - 1.4), w2, 'plastik', { p: [3.06, 3.35, 0] }),
    ...Array.from({ length: tingkat - 1 }, (_, i) => [-2, 0, 2].flatMap((z) => jendela(3.02, 5 + i * 3.1, z, Math.PI / 2, 1.1, 1.4))).flat(),
  ];
};
export const batu = (r, w = '#8f938c', n = 1) => b(gumpal(r, 2, 0.34, n), (_x, y) => terang(w, 0.78 + (0.25 * (y + r)) / r / 2), 'batu');
export const peti = (s, w = '#b9783c') => [
  b(kotak(s, s, s), w, 'kayu'),
  ...[-1, 1].flatMap((a) => [-1, 1].flatMap((c) => [b(kotak(s * 1.06, s * 0.13, s * 0.13), terang(w, 0.68), 'kayu', { p: [0, (a * s) / 2, (c * s) / 2] }), b(kotak(s * 0.13, s * 1.06, s * 0.13), terang(w, 0.68), 'kayu', { p: [(a * s) / 2, 0, (c * s) / 2] }), b(kotak(s * 0.13, s * 0.13, s * 1.06), terang(w, 0.68), 'kayu', { p: [(a * s) / 2, (c * s) / 2, 0] })])),
];
export const lampuJalan = () => [b(tabung(0.07, 0.11, 4.6, 8), '#2f3a44', 'baja', { p: [0, 2.3, 0] }), b(kotakHalus(1.1, 0.1, 0.16, 0.04), '#2f3a44', 'baja', { p: [0.5, 4.6, 0] }), b(kotakHalus(0.5, 0.12, 0.22, 0.05), '#ffd08a', [0, 0.5, 3.4, -1], { p: [0.9, 4.52, 0] })];
export const payung = (w) => [b(tabung(0.05, 0.05, 2.5, 6), '#f4efe2', 'kayu', { p: [0, 1.25, 0] }), b(new THREE.ConeGeometry(1.6, 0.7, 10), (x, _y, z) => (Math.floor((Math.atan2(z, x) / Math.PI) * 5 + 10) % 2 ? C(w) : C('#fff8ec')), 'kain', { p: [0, 2.5, 0] }), b(kotakHalus(0.7, 0.18, 1.7, 0.06), w, 'kain', { p: [1.3, 0.25, 0] })];
export const perahu = (w) => [b(kapsul(0.75, 3, 5, 10).rotateX(Math.PI / 2).scale(1, 0.55, 1), (_x, y) => C(y > 0.02 ? '#f6ecd8' : w), 'kayu', { p: [0, 0.35, 0] }), ...[-1, 1].map((s) => b(tabung(0.09, 0.09, 4, 6).rotateX(Math.PI / 2), '#e8dcc0', 'kayu', { p: [s * 1.7, 0.2, 0] })), b(kotak(3.4, 0.08, 0.1), '#cdb88c', 'kayu', { p: [0, 0.6, 0.7] }), b(kotak(3.4, 0.08, 0.1), '#cdb88c', 'kayu', { p: [0, 0.6, -0.7] })];
export const bonekaSalju = () => [b(bola(0.7, 14, 10), '#f7fbff', 'salju', { p: [0, 0.6, 0] }), b(bola(0.5, 14, 10), '#f7fbff', 'salju', { p: [0, 1.55, 0] }), b(new THREE.ConeGeometry(0.08, 0.4, 8).rotateZ(-Math.PI / 2), '#f08a24', 'plastik', { p: [0.6, 1.58, 0] }), b(tabung(0.3, 0.3, 0.4, 12), '#23303c', 'kain', { p: [0, 2.15, 0] }), b(tabung(0.48, 0.48, 0.06, 12), '#23303c', 'kain', { p: [0, 1.97, 0] }), ...[-1, 1].map((s) => b(bola(0.06, 6, 5), '#1b2229', 'plastik', { p: [0.45, 1.7, s * 0.17] }))];
export const bukit = (r, t, w, n) => b(gumpal(1, 3, 0.28, n).scale(r, t, r), (_x, y) => terang(w, 0.72 + (0.4 * Math.max(0, y)) / t), 'daun');
/** Penghuni pinggir jalan, menghadap +z, asalnya di tanah. */
export const ayam = (w = '#fff4e2') => [b(bola(0.24, 12, 9), w, 'bulu', { p: [0, 0.36, 0], s: [0.9, 0.95, 1.25] }), b(bola(0.14, 10, 8), w, 'bulu', { p: [0, 0.66, 0.24] }), b(new THREE.ConeGeometry(0.045, 0.14, 6).rotateX(Math.PI / 2), '#f2a11f', 'plastik', { p: [0, 0.64, 0.42] }), b(kotakHalus(0.05, 0.13, 0.16, 0.02), '#d8322a', 'kulit', { p: [0, 0.81, 0.22] }), b(new THREE.ConeGeometry(0.15, 0.36, 7).rotateX(-0.9), terang(w, 0.8), 'bulu', { p: [0, 0.55, -0.32] }), ...[-1, 1].flatMap((s) => [b(tabung(0.02, 0.02, 0.2, 5), '#f2a11f', 'plastik', { p: [s * 0.09, 0.1, 0] }), b(bola(0.022, 6, 5), '#1b2229', 'kaca', { p: [s * 0.1, 0.69, 0.33] })])];
export const kepiting = () => [b(bola(0.3, 14, 9), '#e8512f', 'sisik', { p: [0, 0.26, 0], s: [1.3, 0.6, 0.95] }), ...[-1, 1].flatMap((s) => [b(tabung(0.025, 0.025, 0.2, 5), '#e8512f', 'sisik', { p: [s * 0.12, 0.48, 0.16] }), b(bola(0.065, 8, 6), '#ffffff', 'plastik', { p: [s * 0.12, 0.6, 0.17] }), b(bola(0.035, 6, 5), '#1b2229', 'kaca', { p: [s * 0.12, 0.61, 0.22] }), b(bola(0.14, 10, 8), '#f26a45', 'sisik', { p: [s * 0.5, 0.4, 0.26], s: [0.9, 1, 1.3] }), ...[-0.18, 0, 0.18].map((z) => b(tabung(0.03, 0.02, 0.34, 5), '#c93f22', 'sisik', { p: [s * 0.42, 0.14, z], r: [0, 0, s * 0.85] }))])];
export const pinguin = () => [b(bola(0.3, 14, 11), (_x, y, z) => C(z > 0.13 && y < 0.72 ? '#f7fbff' : '#26303f'), 'bulu', { p: [0, 0.42, 0], s: [0.95, 1.35, 0.9] }), b(bola(0.21, 12, 10), '#26303f', 'bulu', { p: [0, 0.93, 0.02] }), b(new THREE.ConeGeometry(0.06, 0.2, 7).rotateX(Math.PI / 2), '#f5a11c', 'plastik', { p: [0, 0.9, 0.28] }), ...[-1, 1].flatMap((s) => [b(bola(0.05, 8, 6), '#ffffff', 'plastik', { p: [s * 0.09, 1, 0.18] }), b(bola(0.027, 6, 5), '#10151b', 'kaca', { p: [s * 0.09, 1, 0.22] }), b(kapsul(0.05, 0.4, 4, 7), '#26303f', 'bulu', { p: [s * 0.32, 0.52, 0], r: [0, 0, s * 0.35] }), b(kotakHalus(0.16, 0.06, 0.26, 0.03), '#f5a11c', 'plastik', { p: [s * 0.12, 0.03, 0.08] })])];
export const burung = () => [b(kapsul(0.09, 0.32, 4, 8).rotateX(Math.PI / 2), '#f7fafc', 'bulu'), b(new THREE.ConeGeometry(0.04, 0.12, 6).rotateX(Math.PI / 2), '#f2a11f', 'plastik', { p: [0, 0.02, 0.31] }), ...[-1, 1].map((s) => b(kotakHalus(0.72, 0.03, 0.2, 0.012), '#dfe7ee', 'bulu', { p: [s * 0.4, 0.09, 0], r: [0, s * 0.25, s * 0.28] }))];
export { taruh };
