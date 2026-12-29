/** Tujuh kendaraan beserta pengemudinya. Yang dekat bergerak lengkap; yang jauh memakai bentuk padat. */
import * as THREE from 'three';
import { PEMBALAP } from '../../../racing/src/data/pembalap.js';
import { b, bola, gabung, kotak, kotakHalus, tabung, taruh } from '../../../racing/src/dunia/bahan.js';
import { KEPALA, gambarRoda, geometri, padatkan, rakit } from '../../../racing/src/dunia/pembalap3d.js';
import { CAT } from '../data/toko.js';
import { LAMPU, bahanKota } from './bentuk.js';

const { PI, sin, abs, min, max } = Math;
const kembar = (f) => [-1, 1].map(f);
const pipa = (a, c, r, w = '#2a2f3a', s = 'baja') => {
  const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...c)];
  const g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), 8);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()));
  return b(g, w, s, { p: p.add(q).multiplyScalar(0.5).toArray() });
};
const lampu = (x, y, z, r = 0.12) => kembar((s) => [b(tabung(r * 1.25, r, 0.1, 14), '#dfe4ec', 'krom', { p: [s * x, y, z], r: [PI / 2, 0, 0] }), b(bola(r, 10, 8), '#fff6d8', 'pijar', { p: [s * x, y, z + 0.05], s: [1, 1, 0.45] })]);
const rem = (x, y, z, l = 0.3) => kembar((s) => b(kotakHalus(l, 0.1, 0.06, 0.02), '#ff2a2a', 'pijar', { p: [s * x, y, z] }));
const setir = (y, z) => [b(new THREE.TorusGeometry(0.19, 0.035, 8, 20), '#1d1f26', 'karet', { p: [0, y, z], r: [-0.55, 0, 0] }), b(tabung(0.03, 0.03, 0.42, 6), '#aab2c0', 'krom', { p: [0, y - 0.15, z + 0.16], r: [-1.05, 0, 0] })];
const jok = (x, y, z, w = '#24272f') => [b(kotakHalus(0.72, 0.16, 0.66, 0.07), w, 'kain', { p: [x, y, z] }), b(kotakHalus(0.72, 0.78, 0.17, 0.07), w, 'kain', { p: [x, y + 0.42, z - 0.36], r: [-0.12, 0, 0] })];

/** badan(c1, c2) = bentuk diam; roda = [x, z, jari, lebar, depan?]; putar = bagian yang berputar sendiri. kursi = letak pengemudi. */
const RANCANG = {
  sport: {
    cat: ['#ff5a1f', '#ffffff'], kursi: [0, 0.02, -0.15], sembur: [0.55, 0.42, -2.25], panjang: 4.6,
    roda: [[0.94, 1.36, 0.42, 0.34, 1], [0.95, -1.34, 0.45, 0.4, 0]],
    badan: (a, c) => [b(rakit([[-2.2, 0.72, 0.34, 0.86, 4], [-2.05, 0.92, 0.24, 0.98, 4.5], [-1.4, 0.98, 0.2, 1, 4], [-0.86, 0.96, 0.2, 0.78, 4], [0.36, 0.92, 0.2, 0.72, 4], [0.62, 0.92, 0.2, 0.92, 3.4], [1.35, 0.94, 0.2, 0.84, 3.2], [1.95, 0.82, 0.24, 0.66, 3], [2.25, 0.5, 0.3, 0.5, 2.6]], 30), (x, y) => new THREE.Color(abs(abs(x) - 0.24) < 0.1 && y > 0.6 ? c : a), 'cat'),
      jok(0, 0.42, -0.35), setir(0.9, 0.3), b(kotakHalus(1.5, 0.42, 0.06, 0.03), '#22384f', 'kaca', { p: [0, 1.02, 0.66], r: [-0.75, 0, 0] }), pipa([-0.78, 0.86, 0.6], [-0.7, 1.24, 0.44], 0.035), pipa([0.78, 0.86, 0.6], [0.7, 1.24, 0.44], 0.035), pipa([-0.7, 1.24, 0.44], [0.7, 1.24, 0.44], 0.035),
      kembar((s) => [b(kotakHalus(0.14, 0.3, 1.2, 0.06), a, 'cat', { p: [s * 0.86, 0.82, -0.22] }), b(kotakHalus(0.3, 0.12, 0.6, 0.05), '#1c1f27', 'plastik', { p: [s * 0.5, 0.92, 1.3] }), pipa([s * 0.6, 0.95, -1.85], [s * 0.66, 1.3, -1.98], 0.045), b(tabung(0.1, 0.1, 0.4, 14), '#cfd5df', 'krom', { p: [s * 0.55, 0.38, -2.15], r: [PI / 2, 0, 0] })]),
      b(kotakHalus(1.9, 0.07, 0.44, 0.03), c, 'cat', { p: [0, 1.33, -2] }), b(kotakHalus(1.2, 0.3, 0.8, 0.08), '#20242e', 'baja', { p: [0, 0.98, -1.35] }), lampu(0.62, 0.62, 1.98, 0.13), rem(0.62, 0.76, -2.2), b(kotakHalus(1.7, 0.08, 0.5, 0.03), '#1c1f27', 'plastik', { p: [0, 0.24, 2] })],
  },
  buggy: {
    cat: ['#ffc21a', '#1d2430'], kursi: [0, 0.34, -0.15], sembur: [0.35, 0.95, -1.7], panjang: 4,
    roda: [[1.05, 1.28, 0.55, 0.42, 1, 1], [1.08, -1.2, 0.62, 0.5, 0, 1]],
    badan: (a, c) => [b(rakit([[-1.5, 0.5, 0.6, 1.05, 4], [-1, 0.66, 0.5, 1.02, 4], [0.4, 0.66, 0.5, 1, 4], [0.7, 0.56, 0.55, 1.18, 3.4], [1.5, 0.4, 0.66, 1.02, 3], [1.85, 0.2, 0.74, 0.9, 2.6]], 26), (x, y) => new THREE.Color(abs(x) < 0.14 && y > 0.9 ? c : a), 'cat'), jok(0, 0.76, -0.35), setir(1.22, 0.3),
      kembar((s) => [pipa([s * 0.62, 1, 0.66], [s * 0.6, 2.5, 0.1], 0.06, c), pipa([s * 0.6, 2.5, 0.1], [s * 0.58, 2.5, -0.85], 0.06, c), pipa([s * 0.58, 2.5, -0.85], [s * 0.56, 0.95, -1.5], 0.06, c), pipa([s * 0.6, 0.62, 1.28], [s * 1, 0.55, 1.28], 0.06), pipa([s * 0.6, 0.66, -1.2], [s * 1, 0.62, -1.2], 0.07), pipa([s * 0.5, 1.02, 1], [s * 0.9, 0.62, 1.25], 0.07, '#e8432e', 'cat'), pipa([s * 0.5, 1.3, -1], [s * 0.95, 0.72, -1.2], 0.08, '#e8432e', 'cat'), b(kotakHalus(0.5, 0.08, 1, 0.03), c, 'plastik', { p: [s * 1.05, 1.2, 1.28] }), b(tabung(0.09, 0.09, 0.9, 12), '#cfd5df', 'krom', { p: [s * 0.35, 1, -1.45], r: [PI / 2 - 0.5, 0, 0] })]),
      pipa([-0.6, 2.5, 0.1], [0.6, 2.5, 0.1], 0.06, c), pipa([-0.58, 2.5, -0.85], [0.58, 2.5, -0.85], 0.06, c), [-0.42, -0.14, 0.14, 0.42].map((x) => [b(tabung(0.13, 0.1, 0.12, 12), '#20242e', 'plastik', { p: [x, 2.64, 0.12], r: [PI / 2, 0, 0] }), b(tabung(0.1, 0.1, 0.14, 12), '#fff6d8', 'pijar', { p: [x, 2.64, 0.13], r: [PI / 2, 0, 0] })]), b(kotakHalus(0.8, 0.5, 0.7, 0.08), '#2a2f3a', 'baja', { p: [0, 1.2, -1.2] }), b(new THREE.TorusGeometry(0.34, 0.16, 8, 18), '#1b1c20', 'karet', { p: [0, 1.78, -1.22], r: [0.9, 0, 0] }), pipa([-0.7, 0.62, 1.95], [0.7, 0.62, 1.95], 0.07, c), lampu(0.34, 0.95, 1.62, 0.11), rem(0.36, 0.9, -1.56, 0.2)],
  },
  bus: {
    cat: ['#ffb71c', '#ffffff'], kursi: [0, 0.68, 1.55], sembur: [0.8, 0.5, -3.2], panjang: 6.6,
    roda: [[1.12, 2, 0.5, 0.36, 1], [1.12, -1.95, 0.5, 0.4, 0]],
    badan: (a, c) => [b(rakit([[-3.15, 1.05, 0.5, 1.6, 6], [-3, 1.2, 0.42, 1.72, 7], [2.6, 1.2, 0.42, 1.72, 7], [3, 1.12, 0.45, 1.62, 5], [3.2, 0.9, 0.55, 1.3, 4]], 28), (x, y) => new THREE.Color(y > 1.1 && y < 1.36 ? c : a), 'cat'), b(kotakHalus(2.5, 0.2, 6.1, 0.09), a, 'cat', { p: [0, 3.55, -0.1] }), b(kotakHalus(2.2, 0.16, 5.7, 0.07), c, 'cat', { p: [0, 3.68, -0.1] }),
      [2.75, 0.85, -1.1, -3].map((z) => kembar((s) => pipa([s * 1.12, 1.6, z], [s * 1.12, 3.5, z - (z > 2 ? 0.3 : 0)], 0.07, a, 'cat'))), [-2.4, -1.4, -0.4].map((z) => kembar((s) => jok(s * 0.62, 1.86, z, '#2f7fc1'))), jok(0, 1.1, 1.3), setir(1.56, 1.98), b(kotak(2.2, 0.08, 5.8), '#5a6070', 'karet', { p: [0, 1.7, -0.6] }), kembar((s) => [pipa([s * 1.16, 2.15, 0.8], [s * 1.16, 2.15, -3], 0.045, '#e9eef5', 'krom'), b(kotakHalus(0.12, 0.42, 0.24, 0.05), '#20242e', 'plastik', { p: [s * 1.4, 2.3, 2.75] })]),
      b(kotakHalus(1.7, 0.4, 0.12, 0.05), '#1c2742', 'plastik', { p: [0, 3.86, 2.6] }), b(kotak(1.4, 0.2, 0.16), '#ffd34d', LAMPU, { p: [0, 3.86, 2.62] }), lampu(0.78, 0.9, 3.08, 0.16), rem(0.85, 1.1, -3.16), b(kotakHalus(2.2, 0.24, 0.2, 0.08), '#39424f', 'plastik', { p: [0, 0.52, 3.14] })],
  },
  hover: {
    cat: ['#12c2b8', '#ff5df0'], kursi: [0, 0.32, -0.2], sembur: [0.3, 0.6, -1.7], panjang: 3.6, layang: 0.4, roda: [],
    badan: (a, c) => [b(rakit([[-1.6, 0.24, 0.5, 0.96, 2.6], [-1.1, 0.4, 0.36, 1, 3], [-0.4, 0.42, 0.3, 0.72, 3.4], [0.35, 0.4, 0.3, 0.74, 3.2], [0.6, 0.38, 0.32, 1.04, 2.6], [1.3, 0.26, 0.4, 0.86, 2.3], [1.75, 0.08, 0.52, 0.68, 2]], 26), (x, y) => new THREE.Color(abs(x) < 0.1 && y > 0.6 ? c : a), 'cat'), jok(0, 0.72, -0.45), kembar((s) => [pipa([s * 0.05, 1.16, 0.42], [s * 0.42, 1.14, 0.24], 0.04, '#20242e'), b(kotakHalus(0.5, 0.09, 1.7, 0.04), a, 'cat', { p: [s * 0.62, 0.36, 0], r: [0, 0, s * 0.2] }), b(tabung(0.14, 0.18, 0.7, 14), '#39424f', 'baja', { p: [s * 0.32, 0.6, -1.45], r: [PI / 2, 0, 0] }), b(tabung(0.12, 0.12, 0.72, 14), '#5fe3ff', 'pijar', { p: [s * 0.32, 0.6, -1.47], r: [PI / 2, 0, 0] })]),
      [1.25, -1.05].map((z) => [b(new THREE.TorusGeometry(0.62, 0.1, 10, 30), '#e9eef8', 'krom', { p: [0, 0.28, z], r: [PI / 2, 0, 0] }), b(new THREE.TorusGeometry(0.5, 0.06, 8, 30), '#5fe3ff', 'pijar', { p: [0, 0.22, z], r: [PI / 2, 0, 0] }), b(tabung(0.2, 0.3, 0.2, 16), '#2a2f3a', 'baja', { p: [0, 0.28, z] })]), b(kotakHalus(0.62, 0.42, 0.05, 0.02), '#22384f', 'kaca', { p: [0, 1.24, 0.72], r: [-0.8, 0, 0] }), lampu(0.17, 0.66, 1.56, 0.08), rem(0.12, 0.8, -1.62, 0.16)],
  },
  amfibi: {
    cat: ['#ffffff', '#1f8fe0'], kursi: [0, 0.5, 0.15], sembur: [0.4, 0.6, -2.5], panjang: 5.4,
    roda: [[1.12, 1.3, 0.46, 0.36, 1, 1], [1.16, -1.35, 0.46, 0.4, 0, 1]],
    badan: (a, c) => [b(rakit([[-2.45, 0.98, 0.42, 1.06, 5], [-1.6, 1.08, 0.22, 1.06, 4.4], [0.4, 1.08, 0.2, 1.06, 4], [1.5, 0.8, 0.3, 1.16, 3], [2.3, 0.4, 0.55, 1.26, 2.4], [2.75, 0.06, 0.92, 1.3, 2]], 28), (x, y) => new THREE.Color(y > 0.74 && y < 0.98 ? c : y < 0.44 ? '#2a3a55' : a), 'cat'), b(kotak(1.7, 0.06, 2.7), '#c79a63', 'kayu', { p: [0, 1.04, -0.5] }), jok(0, 0.92, -0.05), jok(-0.5, 1.12, -1.15, '#ff7a59'), jok(0.5, 1.12, -1.15, '#ff7a59'), setir(1.4, 0.48), b(kotakHalus(1.6, 0.56, 0.06, 0.03), '#22384f', 'kaca', { p: [0, 1.42, 1], r: [-0.6, 0, 0] }),
      kembar((s) => [pipa([s * 0.92, 1.4, -2], [s * 0.88, 1.4, 1], 0.045, '#e9eef5', 'krom'), [-2, -0.6, 0.6].map((z) => pipa([s * 0.92, 1.02, z], [s * 0.92, 1.4, z], 0.04, '#e9eef5', 'krom')), pipa([s * 0.62, 1.05, -2.15], [s * 0.05, 1.7, -2.1], 0.06), b(new THREE.TorusGeometry(0.28, 0.09, 8, 18), '#ff6a2a', 'plastik', { p: [s * 1.1, 0.95, -0.3], r: [0, PI / 2, 0] })]), b(new THREE.TorusGeometry(0.78, 0.07, 8, 28), c, 'cat', { p: [0, 1.75, -2.2] }), lampu(0.42, 1.12, 2.05, 0.11), rem(0.75, 0.86, -2.46)],
    putar: [{ g: () => gabung(b(bola(0.14, 10, 8), '#ffc531', 'krom'), [0, 1, 2].map((i) => b(kotak(0.16, 0.7, 0.05), '#39424f', 'plastik', { p: [sin(i * 2.094) * 0.38, Math.cos(i * 2.094) * 0.38, 0], r: [0, 0.4, -i * 2.094] }))), p: [0, 1.75, -2.2], sumbu: 'z', cepat: 26, gas: true }],
  },
  heli: {
    cat: ['#ff5a2a', '#ffffff'], kursi: [0, 0.72, 1], sembur: [0, 1.6, -1.6], panjang: 9, roda: [],
    badan: (a, c) => [b(rakit([[-1.7, 0.42, 1.3, 2.3, 2.6], [-1, 1.05, 0.72, 2.62, 3.2], [0, 1.18, 0.6, 2.7, 3.4], [0.35, 1.18, 0.6, 1.36, 4], [1.6, 1.08, 0.62, 1.32, 3.4], [2.3, 0.72, 0.74, 1.24, 2.6], [2.7, 0.2, 0.9, 1.08, 2]], 28), (x, y) => new THREE.Color(y > 1.55 && y < 1.95 ? c : a), 'cat'), b(rakit([[-6.3, 0.12, 2.05, 2.3, 2.2], [-1.4, 0.36, 1.5, 2.24, 2.4]], 18), c, 'cat'), b(kotakHalus(0.12, 1.7, 0.9, 0.05), a, 'cat', { p: [0, 2.9, -6.2], r: [-0.35, 0, 0] }), b(kotakHalus(1.9, 0.09, 0.5, 0.04), a, 'cat', { p: [0, 2.2, -5.4] }),
      kembar((s) => [pipa([s * 1.05, 1.3, 1.7], [s * 0.7, 2.95, 0.5], 0.06, c, 'cat'), pipa([s * 1.05, 0.12, 2], [s * 1.05, 0.12, -1.3], 0.075, '#dfe4ec', 'krom'), pipa([s * 1.05, 0.12, 2], [s * 1.05, 0.34, 2.4], 0.075, '#dfe4ec', 'krom'), [1.1, -0.6].map((z) => pipa([s * 1.05, 0.12, z], [s * 0.7, 0.9, z], 0.06, '#8893a3')), b(kotak(0.05, 0.62, 0.9), '#22384f', 'kaca', { p: [s * 1.14, 1.95, -0.55] }), b(kotak(0.05, 0.5, 0.5), '#2fa866', 'plastik', { p: [s * 0.75, 1.95, -1.25] })]),
      b(kotakHalus(1.6, 0.12, 1.5, 0.05), a, 'cat', { p: [0, 2.98, 0.2] }), b(kotakHalus(1, 0.55, 1.6, 0.16), '#39424f', 'baja', { p: [0, 2.95, -0.6] }), b(tabung(0.1, 0.12, 0.8, 10), '#cfd5df', 'krom', { p: [0, 3.5, -0.3] }), jok(0, 1.14, 0.8), setir(1.6, 1.42), lampu(0.4, 0.98, 2.4, 0.13), b(bola(0.12), '#ff3b3b', 'pijar', { p: [0, 3.75, -6.4] })],
    putar: [{ g: () => gabung(b(tabung(0.24, 0.24, 0.18, 12), '#39424f', 'baja'), [0, 1, 2, 3].map((i) => b(kotak(0.26, 0.05, 4.3), i % 2 ? '#2a2f3a' : '#3a4150', 'plastik', { p: [sin((i * PI) / 2) * 2.2, 0.04, Math.cos((i * PI) / 2) * 2.2], r: [0, (i * PI) / 2, 0] }))), p: [0, 3.9, -0.3], sumbu: 'y', cepat: 26 }, { g: () => gabung([0, 1].map((i) => b(kotak(0.05, 1.5, 0.16), '#2a2f3a', 'plastik', { r: [(i * PI) / 2, 0, 0] }))), p: [0.2, 3.1, -6.35], sumbu: 'x', cepat: 34 }],
  },
  vtol: {
    cat: ['#2f6df0', '#ffd23c'], kursi: [0, 0.62, 1.2], sembur: [0, 1.3, -4.4], panjang: 10,
    roda: [[0.9, -0.8, 0.34, 0.24, 0], [0.12, 2.7, 0.3, 0.2, 1]],
    badan: (a, c) => [b(rakit([[-4.6, 0.16, 1.5, 1.95, 2.2], [-3, 0.55, 1.05, 2, 2.4], [-0.6, 0.92, 0.72, 2.1, 2.8], [0.35, 0.94, 0.64, 1.9, 3], [0.5, 0.94, 0.62, 1.36, 3.4], [1.9, 0.86, 0.62, 1.34, 3], [2.6, 0.72, 0.68, 1.4, 2.5], [3.7, 0.36, 0.86, 1.22, 2.2], [4.3, 0.05, 1, 1.1, 2]], 28), (x, y) => new THREE.Color(y > 1.16 && y < 1.34 ? c : a), 'cat'), b(kotakHalus(8.8, 0.2, 1.7, 0.09), a, 'cat', { p: [0, 2.1, -0.4] }), kembar((s) => [b(kotakHalus(1.1, 0.22, 1.74, 0.09), c, 'cat', { p: [s * 3.6, 2.1, -0.4] }), b(kotakHalus(0.12, 1.3, 1, 0.05), a, 'cat', { p: [s * 1.35, 2.35, -4.2], r: [-0.3, 0, 0] }), pipa([s * 0.5, 0.8, -0.8], [s * 0.9, 0.34, -0.8], 0.06)]), b(kotakHalus(3, 0.12, 0.9, 0.05), c, 'cat', { p: [0, 1.85, -4.2] }), pipa([0, 0.8, 2.7], [0, 0.3, 2.7], 0.06),
      jok(0, 1.04, 1), setir(1.5, 1.66), b(kotakHalus(1.3, 0.5, 0.06, 0.03), '#22384f', 'kaca', { p: [0, 1.6, 2.2], r: [-0.8, 0, 0] }), lampu(0.3, 1, 3.76, 0.1), b(bola(0.1), '#ff3b3b', 'pijar', { p: [4.45, 2.1, -0.4] }), b(bola(0.1), '#3bff7a', 'pijar', { p: [-4.45, 2.1, -0.4] })],
    // baling-baling menghadap ke atas saat pelan, ke depan saat melaju
    miring: [-1, 1].map((s) => ({ p: [s * 4.1, 2.15, -0.1], g: (a, c) => gabung(b(rakit([[-0.7, 0.2, -0.24, 0.24, 2.2], [0, 0.38, -0.38, 0.38, 2.4], [0.9, 0.3, -0.3, 0.3, 2.2]], 16), c, 'cat'), b(new THREE.TorusGeometry(1.42, 0.07, 8, 34), a, 'cat', { p: [0, 0, 1] })), baling: () => gabung(b(bola(0.2, 12, 8), '#ffffff', 'krom'), [0, 1, 2].map((i) => b(kotak(0.2, 1.3, 0.05), '#2a2f3a', 'plastik', { p: [sin(i * 2.094) * 0.7, Math.cos(i * 2.094) * 0.7, 0], r: [0, 0.35, -i * 2.094] }))) })),
  },
};
export const DAFTAR = Object.keys(RANCANG);
export const ukuran = (kd) => RANCANG[DAFTAR[kd]];
let bahan;
const bahanArmada = () => (bahan ??= bahanKota({ envMapIntensity: 1.2 }));
const simpan = new Map();
const sekali = (kunci, f) => {
  if (!simpan.has(kunci)) {
    const g = f();
    for (const x of Array.isArray(g) ? g : [g]) x.userData.tetap = true;
    simpan.set(kunci, g);
  }
  return simpan.get(kunci);
};
const warna = (kd, cat) => CAT[cat]?.w ?? ukuran(kd).cat;
const badan = (kd, cat) => sekali(`b${kd}:${CAT[cat]?.w ? cat : 0}`, () => gabung(ukuran(kd).badan(...warna(kd, cat))));
const roda = ([, , r, l, , kasar]) => sekali(`r${r}:${l}:${kasar ?? 0}`, () => gambarRoda(r, l, '#e9eef8', !!kasar));
/** Kendaraan utuh satu gabungan yang sudah dipadatkan, untuk teman yang jauh. */
const padat = (kd, cat) => sekali(`p${kd}:${CAT[cat]?.w ? cat : 0}`, () => {
  const R = ukuran(kd);
  return padatkan(gabung(badan(kd, cat), R.roda.flatMap((q) => kembar((s) => taruh(roda(q), s * q[0], q[2], q[1]))), (R.putar ?? []).map((q) => taruh(q.g(), ...q.p)), (R.miring ?? []).map((q) => taruh(q.g(...warna(kd, cat)), ...q.p))), kd >= 5 ? 0.26 : 0.18);
});
const orangPadat = (k) => sekali(`o${k}`, () => {
  const g = geometri(k, 0.5);
  const s = PEMBALAP[k].wujud.besar ?? 1;
  return padatkan(gabung(taruh(g.badan, 0, 0.42 * (1 - s), 0, 0, s), taruh(g.kepala.biasa, 0, KEPALA.y, KEPALA.z, 0, s), taruh(g.lengan[0], -0.32, 1.02, -0.2, 0, s), taruh(g.lengan[1], 0.32, 1.02, -0.2, 0, s)), 0.11);
});
const geoBayang = Object.assign(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), { userData: { tetap: true } });
const bahanBayang = Object.assign(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; void main(){ vec2 q = abs(u); float d = length(max(q - .45, 0.)) / .55; gl_FragColor = vec4(0., 0., 0., (1. - smoothstep(0., 1., d)) * .5); }' }), { userData: { tetap: true } });

export class Armada3D {
  constructor(k, kd = 0, cat = 0, { ringan = false, bayangan = true, rinci = 1 } = {}) {
    Object.assign(this, { k, ringan, bayangan, rinci, t: (k * 1.7) % 9, raut: 'biasa', lamaRaut: 0, sorak: 0, jauh: -1 });
    this.obj = new THREE.Group();
    this.obj.userData.kart = true;
    this.miring = new THREE.Group();
    this.miring.rotation.order = 'YXZ';
    this.obj.rotation.order = 'YXZ';
    this.alas = new THREE.Mesh(geoBayang, bahanBayang);
    this.obj.add(this.miring, this.alas);
    this.ganti(kd, cat);
  }
  #m(g) {
    const o = new THREE.Mesh(g, bahanArmada());
    o.castShadow = this.bayangan;
    return o;
  }
  ganti(kd, cat = 0, k = this.k) {
    if (this.kd === kd && this.cat === cat && this.k === k) return;
    Object.assign(this, { kd, cat, k });
    this.miring.clear();
    this.R = ukuran(kd);
    this.dekat = this.kecil = null;
    const l = DAFTAR[kd] === 'heli' ? 3.4 : DAFTAR[kd] === 'vtol' ? 5 : 2.9;
    this.alas.scale.set(l, 1, this.R.panjang + 0.9);
    const j = this.jauh;
    this.jauh = -1;
    this.jauhkan(max(0, j));
  }
  #bangunDekat() {
    const { R, kd, cat, k } = this;
    const d = (this.dekat = new THREE.Group());
    d.add(this.#m(badan(kd, cat)));
    const g = (this.g = geometri(k, this.rinci));
    const s = PEMBALAP[k].wujud.besar ?? 1;
    const o = (this.orang = new THREE.Group());
    o.position.set(R.kursi[0], R.kursi[1] + 0.42, R.kursi[2]);
    o.scale.setScalar(s);
    const tubuh = this.#m(g.badan);
    tubuh.position.y = -0.42;
    this.kepala = this.#m(g.kepala.biasa);
    this.kepala.position.set(0, KEPALA.y - 0.42, KEPALA.z);
    this.lengan = g.lengan.map((x, i) => {
      const q = this.#m(x);
      q.position.set(i ? 0.32 : -0.32, 0.6, -0.2);
      q.rotation.order = 'ZXY';
      return q;
    });
    o.add(tubuh, this.kepala, ...this.lengan);
    d.add(o);
    this.roda = R.roda.flatMap((q) => kembar((s) => {
      const p = new THREE.Group();
      p.position.set(s * q[0], q[2], q[1]);
      p.add(this.#m(roda(q)));
      p.userData = { r: q[2], depan: q[4] };
      d.add(p);
      return p;
    }));
    this.putar = (R.putar ?? []).map((q, i) => {
      const m = this.#m(sekali(`x${kd}:${i}`, q.g));
      m.position.set(...q.p);
      d.add(m);
      return { m, ...q };
    });
    this.nasel = (R.miring ?? []).map((q, i) => {
      const p = new THREE.Group();
      p.position.set(...q.p);
      p.add(this.#m(sekali(`n${kd}:${CAT[cat]?.w ? cat : 0}`, () => q.g(...warna(kd, cat)))));
      const m = this.#m(sekali(`v${kd}`, q.baling));
      m.position.z = 1;
      p.add(m);
      d.add(p);
      return { p, m, arah: i ? 1 : -1 };
    });
    this.miring.add(d);
  }
  /** 0 = lengkap, 1 = bentuk padat (dua gambar). */
  jauhkan(j) {
    if (this.ringan) j = 1;
    if (j === this.jauh) return;
    this.jauh = j;
    if (!j && !this.dekat) this.#bangunDekat();
    if (j && !this.kecil) {
      this.kecil = new THREE.Group();
      const o = this.#m(orangPadat(this.k));
      o.position.set(...this.R.kursi);
      this.kecil.add(this.#m(padat(this.kd, this.cat)), o);
      this.miring.add(this.kecil);
    }
    if (this.dekat) this.dekat.visible = !j;
    if (this.kecil) this.kecil.visible = !!j;
  }
  ekspresi(raut, lama = 1.8) {
    this.raut = raut;
    this.lamaRaut = lama;
    if (raut === 'senang') this.sorak = lama;
  }
  /** isi = { v, setir, drift, kena, turbo, miring, dongak, naik, tinggi (di atas tanah), gas } */
  gerak(dt, { v = 0, setir = 0, drift = 0, kena = 0, turbo = 0, miring = 0, dongak = 0, tinggi = 0, gas = 0 } = {}) {
    const t = (this.t += dt);
    const udara = this.kd >= 5;
    const m = this.miring;
    const putar = kena > 0 && !udara ? sin(t * 9) * 0.35 : 0;
    m.rotation.set(dongak, putar, miring + (kena > 0 ? sin(t * 15) * 0.08 : 0));
    m.position.y = (this.R.layang ? this.R.layang + sin(t * 2.3) * 0.06 : 0) + (udara && tinggi > 1 ? sin(t * 1.7) * 0.12 : sin(t * 34) * 0.006 * min(1, abs(v) / 14));
    this.alas.position.y = 0.06 - tinggi;
    this.alas.visible = tinggi < 30;
    if (this.jauh) return;
    for (const r of this.roda) {
      if (r.userData.depan) r.rotation.y += (-setir * 0.42 + drift * 0.35 - r.rotation.y) * min(1, dt * 10);
      r.children[0].rotation.x += (v * dt) / r.userData.r;
    }
    const mesin = udara ? (this.mesin = (this.mesin ?? 0) + ((tinggi > 0.3 || gas > 0 || abs(v) > 1 ? 1 : 0.35) - (this.mesin ?? 0)) * min(1, dt * 1.6)) : 1;
    for (const q of this.putar) q.m.rotation[q.sumbu] += dt * q.cepat * (q.gas ? 0.15 + min(1, abs(v) / 14) : mesin);
    if (this.nasel.length) {
      const datar = min(1, max(0, (abs(v) - 9) / 16));
      this.condong = (this.condong ?? 0) + (datar - (this.condong ?? 0)) * min(1, dt * 1.8);
      for (const q of this.nasel) (q.p.rotation.x = -(1 - this.condong) * PI * 0.5), (q.m.rotation.z += dt * 24 * mesin * q.arah);
    }
    this.lamaRaut -= dt;
    const raut = kena > 0 ? 'kaget' : this.lamaRaut > 0 ? this.raut : turbo > 0 ? 'senang' : 'biasa';
    const kep = this.g.kepala[raut] ?? this.g.kepala.biasa;
    if (this.kepala.geometry !== kep) this.kepala.geometry = kep;
    const L = (o, n, a, k) => (o.rotation[n] += (a - o.rotation[n]) * min(1, dt * k));
    L(this.orang, 'z', setir * 0.2 + drift * 0.12, 7);
    this.orang.rotation.x = turbo > 0 ? -0.1 : sin(t * 2.2) * 0.012;
    L(this.kepala, 'y', -setir * 0.42 - drift * 0.2, 7);
    this.sorak = max(0, this.sorak - dt);
    this.kepala.position.y = KEPALA.y - 0.42 + (this.sorak > 0 ? abs(sin(t * 11)) * 0.08 : 0);
    this.lengan.forEach((l, i) => {
      const s = i ? 1 : -1;
      const naik = this.sorak > 0 || kena > 0;
      L(l, 'x', naik ? -1.9 + sin(t * 13 + i * 1.4) * 0.28 : -setir * s * 0.16, 11);
      L(l, 'z', naik ? s * 0.3 : 0, 11);
    });
  }
}
