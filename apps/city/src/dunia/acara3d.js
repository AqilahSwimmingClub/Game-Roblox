/** Benda kegiatan warga: net voli, tikar piknik, istana pasir, layang-layang, gerobak, api unggun, dan boneka salju. */
import * as THREE from 'three';
import { b, bola, gabung, gumpal, kotak, kotakHalus, tabung } from '../../../racing/src/dunia/bahan.js';

const { PI, sin, cos } = Math;
const dua = (f) => [-1, 1].map(f);
const kerucut = (r, t, n = 10) => new THREE.ConeGeometry(r, t, n);
const BUAT = {
  net: () => [dua((s) => b(tabung(0.05, 0.05, 2.5, 7), '#e9eef5', 'baja', { p: [0, 1.25, s * 3.4] })), b(kotak(0.02, 0.05, 6.8), '#ffffff', 'kain', { p: [0, 2.35, 0] }), b(kotak(0.02, 0.05, 6.8), '#ffffff', 'kain', { p: [0, 1.5, 0] }), Array.from({ length: 23 }, (_, i) => b(kotak(0.014, 0.82, 0.014), '#27333f', 'kain', { p: [0, 1.93, -3.3 + i * 0.3] })), [1.7, 1.92, 2.14].map((y) => b(kotak(0.014, 0.014, 6.8), '#27333f', 'kain', { p: [0, y, 0] })),
    dua((s) => [b(kotak(9.4, 0.02, 0.07), '#f7f7f2', 'kain', { p: [0, 0.03, s * 3.2] }), b(kotak(0.07, 0.02, 6.4), '#f7f7f2', 'kain', { p: [s * 4.7, 0.03, 0] })])],
  bola: () => [b(bola(0.14, 14, 10), (x, y, z) => new THREE.Color(Math.sin(Math.atan2(z, x) * 3) > 0 ? '#ffffff' : '#f2b632'), 'plastik')],
  bolasalju: () => [b(bola(0.09, 8, 6), '#ffffff', 'kain')],
  tikar: () => [b(kotak(2.5, 0.035, 2.2), (x, y, z) => new THREE.Color((Math.floor((x + 5) * 2.4) + Math.floor((z + 5) * 2.4)) % 2 ? '#d8432e' : '#fdf3e4'), 'kain', { p: [0, 0.03, 0.05] }), b(kotakHalus(0.42, 0.26, 0.3, 0.04), '#a97c50', 'kayu', { p: [0, 0.18, 0.85] }), b(new THREE.TorusGeometry(0.17, 0.016, 6, 12, PI), '#8a5f39', 'kayu', { p: [0, 0.3, 0.85] }), b(tabung(0.13, 0.1, 0.05, 12), '#f7f7f2', 'plastik', { p: [-0.12, 0.07, 0.25] }), [0, 1, 2].map((i) => b(bola(0.05, 8, 6), ['#e8432e', '#ffb52e', '#6cbf3c'][i], 'plastik', { p: [-0.12 + sin(i * 2.1) * 0.05, 0.12, 0.25 + cos(i * 2.1) * 0.05] })), b(tabung(0.05, 0.05, 0.2, 9), '#3fa7d6', 'plastik', { p: [0.32, 0.14, 0.4] })],
  istana: () => [b(tabung(0.62, 0.8, 0.24, 14), '#dcbc80', 'cadas', { p: [0, 0.12, 0] }), [[-0.4, -0.3], [0.4, -0.3], [-0.4, 0.35], [0.4, 0.35]].map(([x, z]) => [b(tabung(0.13, 0.16, 0.5, 9), '#e2c48a', 'cadas', { p: [x, 0.42, z] }), b(kerucut(0.16, 0.2, 9), '#d2ae6c', 'cadas', { p: [x, 0.76, z] })]), b(tabung(0.2, 0.25, 0.72, 10), '#e2c48a', 'cadas', { p: [0, 0.52, 0] }), b(kerucut(0.24, 0.3, 10), '#d2ae6c', 'cadas', { p: [0, 1.02, 0] }), b(tabung(0.01, 0.01, 0.3, 5), '#8a5f39', 'kayu', { p: [0, 1.28, 0] }), b(kotak(0.16, 0.1, 0.01), '#e8432e', 'kain', { p: [0.08, 1.38, 0] }), b(tabung(0.12, 0.09, 0.2, 10), '#2ea3e0', 'plastik', { p: [0.95, 0.1, -0.6] })],
  layangan: () => {
    const p = [0, 13, 9];
    const ekor = [0, 1, 2, 3, 4].map((i) => b(kotak(0.26, 0.09, 0.02), i % 2 ? '#ffd23c' : '#2ea3e0', 'kain', { p: [sin(i * 1.2) * 0.2, p[1] - 1.1 - i * 0.4, p[2] - 0.3 - i * 0.12] }));
    const [dy, dz] = [p[1] - 1.75, p[2] - 0.4];
    return [b(kotak(1.25, 1.25, 0.02), (x, y) => new THREE.Color(x > 0 === y > 0 ? '#e8432e' : '#ffd23c'), 'kain', { p: [0, 0, 0], r: [0, 0, 0] }).rotateZ(PI / 4).rotateX(0.5).translate(...p), ekor, b(tabung(0.008, 0.008, Math.hypot(dy, dz), 4), '#f7f7f2', 'kain', { p: [0, 1.75 + dy / 2, 0.4 + dz / 2], r: [Math.atan2(dz, dy), 0, 0] })];
  },
  gerobak: () => [b(kotakHalus(1.7, 0.75, 0.85, 0.05), '#2f8f6a', 'cat', { p: [0, 0.78, 0] }), b(kotakHalus(1.8, 0.06, 0.95, 0.02), '#f7f3e8', 'kayu', { p: [0, 1.18, 0] }), dua((s) => [b(tabung(0.03, 0.03, 1.15, 7), '#e9eef5', 'krom', { p: [s * 0.82, 1.75, -0.36] }), b(tabung(0.03, 0.03, 1.15, 7), '#e9eef5', 'krom', { p: [s * 0.82, 1.75, 0.36] }), b(new THREE.TorusGeometry(0.29, 0.045, 7, 18), '#22262f', 'karet', { p: [s * 0.55, 0.33, 0.5] }), b(new THREE.TorusGeometry(0.29, 0.045, 7, 18), '#22262f', 'karet', { p: [s * 0.55, 0.33, -0.5] })]),
    [0, 1, 2, 3, 4, 5].map((i) => b(kotak(0.36, 0.05, 1.35), i % 2 ? '#fdf6e6' : '#e8432e', 'kain', { p: [-0.9 + i * 0.36, 2.36, 0], r: [0, 0, 0] })), b(kotak(1.2, 0.3, 0.03), '#ffd23c', 'plastik', { p: [0, 0.82, 0.45] }), [0, 1, 2, 3].map((i) => b(tabung(0.07, 0.05, 0.22, 9), ['#ff9ec4', '#ffd23c', '#7fd1ff', '#8fd66b'][i], 'plastik', { p: [-0.55 + i * 0.36, 1.32, 0.15] })), b(kotakHalus(0.7, 0.26, 0.4, 0.04), '#dfe6ee', 'krom', { p: [0.4, 1.34, -0.2] })],
  pelampung: () => [b(new THREE.TorusGeometry(0.42, 0.13, 9, 20), (x, y) => new THREE.Color(Math.sin(Math.atan2(y, x) * 4) > 0 ? '#ffffff' : '#ff5a4d'), 'plastik', { p: [0, 0.05, 0], r: [PI / 2, 0, 0] })],
  api: () => [[0, 1, 2, 3, 4].map((i) => b(tabung(0.05, 0.06, 0.8, 7), '#6d4a2c', 'kayu', { p: [sin(i * 1.26) * 0.16, 0.24, cos(i * 1.26) * 0.16], r: [cos(i * 1.26) * -0.8, 0, sin(i * 1.26) * 0.8] })), Array.from({ length: 9 }, (_, i) => b(gumpal(0.13, 1, 0.5, i), '#7d8088', 'cadas', { p: [sin(i * 0.7) * 0.58, 0.05, cos(i * 0.7) * 0.58] })), b(kerucut(0.24, 0.8, 7), '#ff7a1a', 'pijar', { p: [0, 0.62, 0] }), b(kerucut(0.13, 0.55, 6), '#ffd24a', 'pijar', { p: [0.07, 0.6, 0.06] })],
  boneka: () => [b(bola(0.52, 16, 12), '#fbfdff', 'kain', { p: [0, 0.44, 0] }), b(bola(0.37, 14, 11), '#fbfdff', 'kain', { p: [0, 1.12, 0] }), b(bola(0.26, 14, 11), '#ffffff', 'kain', { p: [0, 1.62, 0] }), b(kerucut(0.045, 0.28, 8), '#f08a24', 'plastik', { p: [0, 1.62, 0.36], r: [PI / 2, 0, 0] }), dua((s) => [b(bola(0.032, 7, 6), '#1b1e24', 'plastik', { p: [s * 0.09, 1.71, 0.22] }), b(tabung(0.022, 0.028, 0.75, 6), '#6d4a2c', 'kayu', { p: [s * 0.62, 1.28, 0], r: [0, 0, s * -1] })]), [1.02, 1.18, 1.32].map((y) => b(bola(0.03, 7, 6), '#1b1e24', 'plastik', { p: [0, y, 0.35] })), b(new THREE.TorusGeometry(0.23, 0.065, 8, 18), '#d8432e', 'kain', { p: [0, 1.42, 0], r: [PI / 2, 0, 0] }), b(kotak(0.12, 0.42, 0.05), '#d8432e', 'kain', { p: [0.16, 1.22, 0.32], r: [-0.2, 0, 0.1] }), b(tabung(0.34, 0.34, 0.04, 14), '#20262f', 'kain', { p: [0, 1.82, 0] }), b(tabung(0.21, 0.22, 0.3, 14), '#20262f', 'kain', { p: [0, 1.98, 0] })],
  jerami: () => [b(tabung(0.6, 0.6, 1.1, 14), '#d9b24c', 'kain', { p: [0, 0.58, 0], r: [0, 0, PI / 2] })],
  karang: () => [b(gumpal(0.5, 1, 0.5, 2), '#8a7466', 'cadas', { p: [0, 0.15, 0] }), [0, 1, 2, 3, 4].map((i) => [b(tabung(0.05, 0.09, 0.9, 6), '#ff6f7d', 'kain', { p: [sin(i * 1.3) * 0.3, 0.6, cos(i * 1.3) * 0.3], r: [cos(i * 1.3) * 0.4, 0, -sin(i * 1.3) * 0.4] }), b(bola(0.12, 7, 6), '#ffa1a8', 'kain', { p: [sin(i * 1.3) * 0.48, 1.03, cos(i * 1.3) * 0.48] })]), b(bola(0.32, 9, 7), '#b783e0', 'kain', { p: [0.7, 0.2, 0.3], s: [1, 0.7, 1] })],
};
const simpan = new Map();
export function bentukAcara(j) {
  if (!simpan.has(j)) {
    const g = gabung(BUAT[j]());
    g.userData.tetap = true;
    simpan.set(j, g);
  }
  return simpan.get(j);
}
