/** Semua kendaraan beserta pengemudinya, dan karakter yang berjalan kaki. Yang dekat bergerak lengkap; yang jauh memakai bentuk padat. */
import * as THREE from 'three';
import { b, bola, gabung, kotak, kotakHalus, tabung, taruh } from '../../../racing/src/dunia/bahan.js';
import { padatkan, rakit } from '../../../racing/src/dunia/pembalap3d.js';
import { WARGA } from '../data/warga.js';
import { CAT } from '../data/toko.js';
import { diUdara } from '../gerak/kendaraan.js';
import { LAMPU, bahanKota } from './bentuk.js';
import { KACA_GELAP, MOBIL, bodiMobil, dalam, kacaKabin, kembar, mobilRingkas, pipa, rangkaKabin, rodaMobil } from './mobil3d.js';
import { Orang3D, TINGGI_PINGGUL, orangTegakPadat } from './orang3d.js';

const { PI, sin, cos, abs, min, max } = Math;
const lampu = (x, y, z, r = 0.12) => kembar((s) => [b(tabung(r * 1.25, r, 0.1, 14), '#dfe4ec', 'krom', { p: [s * x, y, z], r: [PI / 2, 0, 0] }), b(bola(r, 10, 8), '#fff6d8', 'pijar', { p: [s * x, y, z + 0.05], s: [1, 1, 0.45] })]);
const rem = (x, y, z, l = 0.3) => kembar((s) => b(kotakHalus(l, 0.1, 0.06, 0.02), '#ff2a2a', 'pijar', { p: [s * x, y, z] }));
const setir = (y, z) => [b(new THREE.TorusGeometry(0.19, 0.035, 8, 20), '#1d1f26', 'karet', { p: [0, y, z], r: [-0.55, 0, 0] }), b(tabung(0.03, 0.03, 0.42, 6), '#aab2c0', 'krom', { p: [0, y - 0.15, z + 0.16], r: [-1.05, 0, 0] })];
const jok = (x, y, z, w = '#24272f') => [b(kotakHalus(0.72, 0.16, 0.66, 0.07), w, 'kain', { p: [x, y, z] }), b(kotakHalus(0.72, 0.78, 0.17, 0.07), w, 'kain', { p: [x, y + 0.42, z - 0.36], r: [-0.12, 0, 0] })];

const lampuTengah = (y, z) => [b(tabung(0.11, 0.09, 0.1, 14), '#dfe4ec', 'krom', { p: [0, y, z], r: [PI / 2, 0, 0] }), b(bola(0.09, 10, 8), '#fff6d8', 'pijar', { p: [0, y, z + 0.05], s: [1, 1, 0.45] })];
const rangkaSepeda = (w, r, tinggi) => [pipa([0, 0.4, -0.62], [0, 0.42, -0.04], r * 0.8, w, 'cat'), pipa([0, 0.42, -0.04], [0, 0.94, -0.3], r, w, 'cat'), pipa([0, 0.42, -0.04], [0, 0.9, 0.5], r * 1.15, w, 'cat'), pipa([0, tinggi + 0.24, -0.24], [0, 0.94, 0.5], r, w, 'cat'), pipa([0, 0.4, -0.62], [0, 0.86, -0.28], r * 0.7, w, 'cat'), pipa([0, 0.4, 0.66], [0, 1.12, 0.42], r, '#cfd5df', 'krom'), pipa([-0.32, 1.18, 0.38], [0.32, 1.18, 0.38], 0.026), b(tabung(0.13, 0.13, 0.03, 18), '#aab2c0', 'krom', { p: [0.05, 0.42, -0.04], r: [0, 0, PI / 2] })];
/**
 * badan(c1, c2) = bentuk diam; kaca() = kaca kabin (tembus pandang saat dekat); roda = [x, z, jari, lebar, depan?, kasar?];
 * putar = bagian yang berputar sendiri; tegak = [tinggi pinggul, letak z, sikap, letak x] pengendaranya.
 */
const mobil = (nama, l, kasar = 0) => MOBIL[nama].roda.map(([x, z, r], i) => [x, z, r, l, i ? 0 : 1, kasar]);
const KABIN_BUS = { y0: 1.12, y1: 2.62, w0: 1.17, w1: 1.12, z: [-3.62, -3.58, 3.3, 3.62] };
const KABIN_PERAHU = { y0: 1.02, y1: 1.52, w0: 0.84, w1: 0.62, z: [0.1, 0.36, 0.62, 1.34] };
const KANOPI = [[0.42, 1.06, 1.24, 2.62, 3.2], [1, 1.04, 1.2, 2.56, 3], [1.7, 0.92, 1.14, 2.2, 2.6], [2.3, 0.62, 1.08, 1.66, 2.3], [2.62, 0.2, 1.06, 1.26, 2]];
const RANCANG = {
  sport: {
    cat: ['#c9242b', '#15171c'], tegak: [0.33, -0.42, 'duduk', 0.36], sembur: [0.55, 0.3, -2.3], panjang: 4.5, sempit: 2.3, roda: mobil('sport', 0.27),
    kaca: () => kacaKabin(MOBIL.sport.K),
    badan: (a, c) => [bodiMobil(MOBIL.sport, a, c), dalam(0.36, 0.72, -0.36), b(kotakHalus(1.5, 0.045, 0.3, 0.02), a, 'cat', { p: [0, 1.0, -2.05], r: [-0.1, 0, 0] }), kembar((s) => [b(kotakHalus(0.08, 0.14, 0.14, 0.02), '#15171c', 'plastik', { p: [s * 0.6, 0.93, -2.02] }), b(tabung(0.055, 0.055, 0.2, 12), '#cfd5df', 'krom', { p: [s * 0.55, 0.32, -2.2], r: [PI / 2, 0, 0] }), b(kotakHalus(0.16, 0.02, 0.5, 0.008), '#15171c', 'plastik', { p: [s * 0.42, 0.79, 1.3], r: [0.05, 0, 0] })])],
  },
  buggy: {
    cat: ['#3f5a4a', '#15171c'], tegak: [0.78, -0.1, 'duduk', 0.38], sembur: [0.6, 0.5, -2.3], panjang: 4.6, sempit: 2.3, roda: mobil('suv', 0.3, 1),
    kaca: () => kacaKabin(MOBIL.suv.K),
    badan: (a, c) => [bodiMobil(MOBIL.suv, a, c), dalam(0.38, 1.12, -0.06), rodaMobil(0.38, 0.24, { kasar: true }).rotateY(PI / 2).translate(0, 1.18, -2.36), kembar((s) => [pipa([s * 0.62, 1.98, -1.8], [s * 0.62, 1.98, 0.2], 0.028, '#22252b'), pipa([s * 0.4, 0.5, 2.24], [s * 0.4, 1.06, 2.28], 0.04, '#22252b'), b(kotakHalus(0.18, 0.05, 1.9, 0.02), '#22252b', 'plastik', { p: [s * 1, 0.42, 0] })]), [-1.7, -1.1, -0.5, 0.1].map((z) => pipa([-0.62, 1.98, z], [0.62, 1.98, z], 0.02, '#22252b')), pipa([-0.62, 0.92, 2.27], [0.62, 0.92, 2.27], 0.035, '#22252b'), pipa([-0.62, 0.62, 2.25], [0.62, 0.62, 2.25], 0.035, '#22252b')],
  },
  bus: {
    cat: ['#e9ecef', '#1f7f8f'], tegak: [1.02, 2.75, 'duduk', 0.55], sembur: [0.8, 0.45, -3.8], panjang: 7.6, sempit: 2.8,
    roda: [[1.08, 2.2, 0.46, 0.3, 1], [1.06, -2.1, 0.46, 0.34, 0]],
    kaca: () => kacaKabin(KABIN_BUS),
    badan: (a, c) => [b(rakit([[-3.72, 1.1, 0.42, 1.12, 9], [-3.62, 1.2, 0.36, 1.16, 10], [3.5, 1.2, 0.36, 1.16, 10], [3.7, 1.1, 0.4, 1.12, 9]], 30), c, 'cat'), rangkaKabin(KABIN_BUS, a, { tengah: [-2.4, -1.1, 0.2, 1.5, 2.5], tebal: 0.06, tinggi: 0.24 }), b(kotak(2.42, 0.14, 7.1), a, 'cat', { p: [0, 0.98, 0] }), b(kotakHalus(1.5, 0.22, 2, 0.08), '#dfe3e8', 'plastik', { p: [0, 2.96, -1] }), b(kotak(1.7, 0.2, 0.06), '#1a1d22', 'plastik', { p: [0, 2.68, 3.46] }), b(kotak(1.4, 0.11, 0.08), '#ffb52e', LAMPU, { p: [0, 2.68, 3.47] }),
      dalam(0.55, 1.28, 2.72), [-3, -2.1, -1.2, -0.3, 0.6].map((z) => kembar((s) => b(kotakHalus(0.8, 0.6, 0.12, 0.05), '#2b4f6e', 'kain', { p: [s * 0.62, 1.42, z], r: [-0.12, 0, 0] }))), kembar((s) => [b(tabung(0.54, 0.54, 0.02, 24), '#15171c', 'karet', { p: [s * 1.2, 0.47, 2.2], r: [0, 0, PI / 2] }), b(tabung(0.54, 0.54, 0.02, 24), '#15171c', 'karet', { p: [s * 1.2, 0.47, -2.1], r: [0, 0, PI / 2] }), b(kotakHalus(0.1, 0.36, 0.2, 0.04), '#15171c', 'plastik', { p: [s * 1.36, 2.1, 3.5] }), b(kotakHalus(0.34, 0.16, 0.08, 0.03), '#fff6dc', [0.1, 0.12, 0.75, -1], { p: [s * 0.84, 0.72, 3.69] }), b(kotakHalus(0.14, 0.34, 0.06, 0.02), '#e01b1b', [0, 0.15, 0.7, -1], { p: [s * 1, 0.84, -3.72] })]), b(kotakHalus(2.2, 0.18, 0.12, 0.04), '#15171c', 'plastik', { p: [0, 0.44, 3.7] }), b(kotak(0.03, 1.8, 0.9), '#2a3038', 'plastik', { p: [-1.19, 1.4, 2.85] })],
  },
  hover: {
    cat: ['#2b3038', '#2fc4c0'], tegak: [0.86, -0.3, 'motor'], sembur: [0.3, 0.6, -1.5], panjang: 3, sempit: 1.6, layang: 0.35, roda: [],
    badan: (a, c) => [b(rakit([[-1.35, 0.1, 0.72, 0.9, 2.4], [-0.9, 0.2, 0.52, 0.86, 3], [-0.2, 0.2, 0.42, 0.78, 3.2], [0.3, 0.24, 0.4, 0.96, 3], [0.8, 0.2, 0.44, 0.94, 2.6], [1.3, 0.07, 0.56, 0.74, 2]], 24), a, 'cat'), b(kotakHalus(0.32, 0.12, 0.8, 0.05), '#191b20', 'kain', { p: [0, 0.82, -0.5] }), pipa([-0.36, 1.12, 0.3], [0.36, 1.12, 0.3], 0.028, '#15171c'), pipa([0, 0.86, 0.5], [0, 1.12, 0.3], 0.04, '#cfd5df', 'krom'),
      [1.2, -1.05].map((z) => [b(new THREE.TorusGeometry(0.42, 0.055, 10, 28), '#cfd5df', 'krom', { p: [0, 0.3, z], r: [PI / 2, 0, 0] }), b(new THREE.TorusGeometry(0.34, 0.025, 6, 28), c, 'pijar', { p: [0, 0.25, z], r: [PI / 2, 0, 0] }), b(tabung(0.1, 0.14, 0.14, 12), '#22252b', 'baja', { p: [0, 0.3, z] }), [0, 1, 2].map((i) => b(kotak(0.8, 0.02, 0.07), '#3a3f48', 'baja', { p: [0, 0.3, z], r: [0, (i * PI) / 3, 0] })), kembar((s) => pipa([s * 0.4, 0.3, z], [s * 0.12, 0.56, z * 0.6], 0.035, '#22252b'))]), kembar((s) => [b(kotakHalus(0.16, 0.05, 0.4, 0.02), '#22252b', 'karet', { p: [s * 0.24, 0.42, 0.06] }), b(kotakHalus(0.03, 0.05, 0.9, 0.01), c, 'pijar', { p: [s * 0.215, 0.62, 0.1] })]), b(kotakHalus(0.4, 0.26, 0.03, 0.01), KACA_GELAP, 'kaca', { p: [0, 1.06, 0.58], r: [-0.8, 0, 0] }), lampuTengah(0.74, 1.12), rem(0.06, 0.82, -1.32, 0.1)],
  },
  amfibi: {
    cat: ['#f3f5f7', '#16466f'], tegak: [0.84, -0.2, 'duduk', 0.36], sembur: [0.4, 0.5, -2.8], panjang: 5.8, sempit: 2.5,
    roda: [[1, 1.2, 0.34, 0.22, 1, 1], [1.06, -1.5, 0.34, 0.24, 0, 1]],
    kaca: () => kacaKabin(KABIN_PERAHU),
    badan: (a, c) => [b(rakit([[-2.65, 0.98, 0.44, 0.96, 6], [-1.6, 1.06, 0.26, 1, 5], [0.3, 1.04, 0.24, 1.03, 4], [1.5, 0.78, 0.34, 1.12, 3], [2.4, 0.36, 0.6, 1.2, 2.4], [2.95, 0.05, 0.98, 1.24, 2]], 28), (x, y) => new THREE.Color(y < 0.62 ? c : a), 'cat'), b(kotak(1.66, 0.03, 2.3), '#b98a57', 'kayu', { p: [0, 1.02, -1.35] }), b(kotak(1.5, 0.03, 1.1), '#15171c', 'kain', { p: [0, 1.035, -0.3] }), kembar((s) => [pipa([s * 0.84, 1.02, 1.34], [s * 0.62, 1.52, 0.62], 0.028, '#cfd5df', 'krom'), pipa([s * 0.84, 1.02, 0.1], [s * 0.62, 1.52, 0.36], 0.028, '#cfd5df', 'krom')]), pipa([-0.62, 1.52, 0.5], [0.62, 1.52, 0.5], 0.03, '#cfd5df', 'krom'), dalam(0.36, 0.98, -0.14),
      b(kotakHalus(1.6, 0.36, 0.5, 0.1), '#e8e2d6', 'kain', { p: [0, 1.16, -1.5] }), b(kotakHalus(1.6, 0.4, 0.14, 0.06), '#e8e2d6', 'kain', { p: [0, 1.36, -1.78], r: [-0.14, 0, 0] }), kembar((s) => [pipa([s * 0.72, 1.24, 1.5], [s * 0.2, 1.38, 2.5], 0.022, '#cfd5df', 'krom'), pipa([s * 0.72, 1.06, 1.5], [s * 0.72, 1.24, 1.5], 0.02, '#cfd5df', 'krom'), pipa([s * 0.2, 1.2, 2.5], [s * 0.2, 1.38, 2.5], 0.02, '#cfd5df', 'krom'), b(kotakHalus(0.36, 0.62, 0.42, 0.12), '#22252b', 'cat', { p: [s * 0.36, 1.12, -2.72] }), b(kotakHalus(0.14, 0.6, 0.2, 0.05), '#22252b', 'baja', { p: [s * 0.36, 0.56, -2.76] })]), lampu(0.34, 1.0, 2.3, 0.07), rem(0.8, 0.82, -2.66, 0.18)],
  },
  heli: {
    cat: ['#f0f2f4', '#c9242b'], tegak: [1.12, 1.05, 'duduk', 0.36], sembur: [0, 1.6, -1.6], panjang: 9, roda: [],
    kaca: () => rakit(KANOPI, 26),
    badan: (a, c) => [b(rakit([[-1.8, 0.36, 1.5, 2.3, 2.6], [-1.2, 0.94, 0.86, 2.6, 3.2], [-0.2, 1.08, 0.66, 2.68, 3.4], [0.42, 1.08, 0.64, 2.66, 3.4], [0.44, 1.08, 0.64, 1.22, 3.4], [1.7, 0.94, 0.68, 1.16, 3], [2.4, 0.6, 0.8, 1.08, 2.4], [2.68, 0.18, 0.92, 1.06, 2]], 28), (x, y) => new THREE.Color(y < 1.2 ? c : a), 'cat'), b(rakit([[-6.4, 0.12, 2.08, 2.34, 2.2], [-1.5, 0.32, 1.72, 2.4, 2.4]], 18), a, 'cat'), b(kotakHalus(0.1, 1.5, 0.7, 0.04), c, 'cat', { p: [0, 2.86, -6.4], r: [-0.4, 0, 0] }), b(kotakHalus(1.9, 0.07, 0.42, 0.03), c, 'cat', { p: [0, 2.24, -5.3] }), dalam(0.36, 1.46, 1.1), b(kotak(1.7, 0.02, 1.4), '#15171c', 'kain', { p: [0, 1.235, 1.1] }),
      kembar((s) => [pipa([s * 0.95, 1.2, 1.75], [s * 0.74, 2.58, 0.8], 0.04, c, 'cat'), pipa([s * 1, 0.1, 1.9], [s * 1, 0.1, -1.4], 0.05, '#3a3f48', 'baja'), pipa([s * 1, 0.1, 1.9], [s * 1, 0.3, 2.25], 0.05, '#3a3f48', 'baja'), [1, -0.7].map((z) => pipa([s * 1, 0.1, z], [s * 0.72, 0.84, z], 0.045, '#3a3f48')), b(kotakHalus(0.04, 0.62, 0.86, 0.02), KACA_GELAP, 'kaca', { p: [s * 1.07, 1.95, -0.42] }), b(kotak(0.03, 0.02, 1.1), '#15171c', 'karet', { p: [s * 1.075, 1.5, -0.42] })]),
      b(kotakHalus(0.86, 0.5, 1.9, 0.16), a, 'cat', { p: [0, 2.82, -0.6] }), b(tabung(0.12, 0.12, 0.4, 10), '#3a3f48', 'baja', { p: [0.3, 2.86, -1.6], r: [PI / 2, 0, 0] }), b(tabung(0.08, 0.1, 0.8, 10), '#3a3f48', 'baja', { p: [0, 3.36, -0.3] }), lampu(0.3, 0.86, 2.42, 0.09), b(bola(0.09), '#ff3b3b', 'pijar', { p: [0, 3.6, -6.62] })],
    putar: [{ g: () => gabung(b(tabung(0.2, 0.2, 0.16, 12), '#3a3f48', 'baja'), [0, 1, 2, 3].map((i) => b(kotak(0.22, 0.035, 4.3), i % 2 ? '#22252b' : '#2b2f36', 'plastik', { p: [sin((i * PI) / 2) * 2.2, 0.04, Math.cos((i * PI) / 2) * 2.2], r: [0, (i * PI) / 2, 0] }))), p: [0, 3.76, -0.3], sumbu: 'y', cepat: 26 }, { g: () => gabung([0, 1].map((i) => b(kotak(0.04, 1.4, 0.13), '#22252b', 'plastik', { r: [(i * PI) / 2, 0, 0] }))), p: [0.18, 2.7, -6.4], sumbu: 'x', cepat: 34 }],
  },
  vtol: {
    cat: ['#dfe3e8', '#26405e'], tegak: [1.16, 1.3, 'duduk', 0], sembur: [0, 1.3, -4.4], panjang: 10,
    roda: [[0.9, -0.8, 0.32, 0.2, 0], [0.12, 2.7, 0.28, 0.16, 1]],
    kaca: () => rakit([[0.4, 0.8, 1.34, 2.1, 3], [1, 0.76, 1.32, 2.12, 2.6], [1.9, 0.6, 1.3, 1.9, 2.4], [2.7, 0.3, 1.28, 1.52, 2.2], [2.9, 0.12, 1.28, 1.36, 2]], 24),
    badan: (a, c) => [b(rakit([[-4.6, 0.16, 1.5, 1.95, 2.2], [-3, 0.55, 1.05, 2, 2.4], [-0.6, 0.92, 0.72, 2.14, 2.8], [0.4, 0.92, 0.64, 2.06, 3], [0.42, 0.92, 0.62, 1.36, 3.2], [1.9, 0.84, 0.62, 1.34, 3], [2.7, 0.7, 0.68, 1.34, 2.5], [3.8, 0.36, 0.86, 1.2, 2.2], [4.4, 0.05, 1, 1.1, 2]], 28), (x, y) => new THREE.Color(y < 1.12 ? c : a), 'cat'), b(rakit([[-0.95, 0.1, -4.4, 4.4, 2.2], [-0.5, 0.13, -4.4, 4.4, 2.2], [0.5, 0.05, -4.4, 4.4, 2.2]], 20).rotateZ(PI / 2), a, 'cat', { p: [0, 2.12, -0.4], s: [1, 1, 0.95] }), kembar((s) => [b(kotakHalus(0.1, 1.2, 0.8, 0.04), c, 'cat', { p: [s * 1.35, 2.3, -4.25], r: [-0.35, 0, 0] }), pipa([s * 0.5, 0.8, -0.8], [s * 0.9, 0.34, -0.8], 0.05), Array.from({ length: 3 }, (_, i) => b(kotakHalus(0.03, 0.26, 0.34, 0.02), KACA_GELAP, 'kaca', { p: [s * (0.9 - i * 0.05), 1.62, -0.1 - i * 0.72] }))]), b(kotakHalus(3, 0.09, 0.7, 0.04), a, 'cat', { p: [0, 1.85, -4.25] }), pipa([0, 0.8, 2.7], [0, 0.3, 2.7], 0.05), b(kotak(1.3, 0.02, 1.5), '#15171c', 'kain', { p: [0, 1.36, 1.3] }), dalam(0, 1.42, 1.4),
      lampu(0.22, 0.95, 3.8, 0.07), b(bola(0.08), '#ff3b3b', 'pijar', { p: [4.45, 2.12, -0.4] }), b(bola(0.08), '#3bff7a', 'pijar', { p: [-4.45, 2.12, -0.4] })],
    // baling-baling menghadap ke atas saat pelan, ke depan saat melaju
    miring: [-1, 1].map((s) => ({ p: [s * 4.1, 2.15, -0.1], g: (a, c) => gabung(b(rakit([[-1, 0.12, -0.16, 0.16, 2.2], [-0.2, 0.32, -0.34, 0.34, 2.4], [0.7, 0.28, -0.28, 0.28, 2.2], [0.95, 0.1, -0.1, 0.1, 2]], 16), c, 'cat')), baling: () => gabung(b(bola(0.16, 12, 8), '#3a3f48', 'baja'), [0, 1, 2].map((i) => b(kotak(0.2, 1.6, 0.04), i ? '#22252b' : '#2b2f36', 'plastik', { p: [sin(i * 2.094) * 0.85, Math.cos(i * 2.094) * 0.85, 0], r: [0, 0.35, -i * 2.094] }))) })),
  },
  sepeda: {
    cat: ['#a8322a', '#22252b'], tegak: [0.98, -0.28, 'kayuh'], sembur: [0, 0.3, -1], panjang: 1.9, sempit: 0.8,
    roda: [[0, 0.66, 0.4, 0.07, 1], [0, -0.62, 0.4, 0.07, 0]],
    badan: (a, c) => [rangkaSepeda(a, 0.03, 0.46), b(kotakHalus(0.26, 0.08, 0.34, 0.03), '#5a3a22', 'karet', { p: [0, 0.95, -0.32] }), b(kotakHalus(0.42, 0.26, 0.3, 0.04), '#c79a63', 'kayu', { p: [0, 1, 0.78] }), kembar((s) => b(kotakHalus(0.26, 0.05, 0.05, 0.02), '#5a3a22', 'karet', { p: [s * 0.3, 1.18, 0.32] })), [-0.62, 0.66].map((z) => b(new THREE.TorusGeometry(0.46, 0.035, 6, 18, PI * 0.8), c, 'cat', { p: [0, 0.4, z], r: [0, PI / 2, 0.3] })), b(kotakHalus(0.24, 0.05, 0.4, 0.02), c, 'cat', { p: [0, 0.9, -0.72] }), lampuTengah(0.88, 0.96)],
  },
  mtb: {
    cat: ['#2f7a4f', '#1d2430'], tegak: [1.02, -0.3, 'kayuh'], sembur: [0, 0.3, -1], panjang: 1.95, sempit: 0.8,
    roda: [[0, 0.7, 0.43, 0.12, 1, 1], [0, -0.64, 0.43, 0.12, 0, 1]],
    badan: (a, c) => [rangkaSepeda(a, 0.05, 0.6), b(kotakHalus(0.2, 0.07, 0.36, 0.03), c, 'karet', { p: [0, 1, -0.34] }), pipa([-0.42, 1.16, 0.4], [0.42, 1.16, 0.4], 0.03, c), kembar((s) => pipa([s * 0.07, 0.95, 0.52], [s * 0.07, 0.43, 0.7], 0.035, '#ffb71c', 'cat')), b(kotakHalus(0.12, 0.03, 0.5, 0.01), c, 'plastik', { p: [0, 0.96, 0.78], r: [-0.3, 0, 0] })],
  },
  skuter: {
    cat: ['#7fb7c4', '#f1efe9'], tegak: [0.98, -0.42, 'motor'], sembur: [0.22, 0.36, -1.1], panjang: 2.3, sempit: 1.1,
    roda: [[0, 0.82, 0.32, 0.18, 1], [0, -0.78, 0.32, 0.2, 0]],
    badan: (a, c) => [b(rakit([[-1.12, 0.16, 0.5, 0.78, 2.6], [-0.8, 0.27, 0.36, 0.88, 3], [-0.2, 0.26, 0.34, 0.86, 3], [0.05, 0.2, 0.3, 0.5, 4]], 18), a, 'cat'), b(kotakHalus(0.46, 0.08, 0.62, 0.03), '#39424f', 'karet', { p: [0, 0.32, 0.26] }), b(kotakHalus(0.5, 0.78, 0.1, 0.05), a, 'cat', { p: [0, 0.72, 0.6], r: [-0.28, 0, 0] }), b(kotakHalus(0.4, 0.14, 0.9, 0.06), '#3a2a22', 'karet', { p: [0, 0.94, -0.5] }), b(rakit([[-0.2, 0.05, 0.5, 0.62, 2.2], [0.05, 0.14, 0.46, 0.72, 2.4], [0.3, 0.05, 0.42, 0.56, 2.2]].map(([z, ...q]) => [z + 0.8, ...q]), 14), c, 'cat'), pipa([0, 0.4, 0.8], [0, 1.24, 0.46], 0.05, '#cfd5df', 'krom'), pipa([-0.38, 1.24, 0.42], [0.38, 1.24, 0.42], 0.035), b(kotakHalus(0.3, 0.2, 0.18, 0.07), c, 'cat', { p: [0, 1.22, 0.5] }), kembar((s) => [pipa([s * 0.3, 1.24, 0.44], [s * 0.42, 1.44, 0.4], 0.015), b(kotakHalus(0.16, 0.12, 0.03, 0.02), '#cfd5df', 'krom', { p: [s * 0.44, 1.48, 0.4] })]), b(kotakHalus(0.44, 0.34, 0.4, 0.06), c, 'cat', { p: [0, 1.12, -1.08] }), lampuTengah(1.23, 0.6), b(kotakHalus(0.24, 0.08, 0.05, 0.02), '#ff2a2a', 'pijar', { p: [0, 0.74, -1.14] })],
  },
  trail: {
    cat: ['#d8641c', '#1d2430'], tegak: [1.12, -0.32, 'motor'], sembur: [0.2, 0.75, -1.1], panjang: 2.4, sempit: 1.1,
    roda: [[0, 0.88, 0.44, 0.15, 1, 1], [0, -0.78, 0.42, 0.2, 0, 1]],
    badan: (a, c) => [b(kotakHalus(0.34, 0.4, 0.5, 0.08), '#39424f', 'baja', { p: [0, 0.6, 0.02] }), b(rakit([[-0.25, 0.1, 0.9, 1.1, 2.6], [0.05, 0.2, 0.84, 1.16, 3], [0.4, 0.13, 0.92, 1.14, 2.6]], 14), a, 'cat'), b(kotakHalus(0.24, 0.1, 0.95, 0.04), c, 'karet', { p: [0, 1.06, -0.5], r: [0.07, 0, 0] }), b(kotakHalus(0.2, 0.05, 0.6, 0.02), a, 'plastik', { p: [0, 1.1, -1.02], r: [0.28, 0, 0] }), b(kotakHalus(0.2, 0.05, 0.7, 0.02), a, 'plastik', { p: [0, 1.02, 0.98], r: [-0.12, 0, 0] }), kembar((s) => [pipa([s * 0.11, 0.44, 0.88], [s * 0.11, 1.2, 0.54], 0.04, '#ffd23c', 'cat'), pipa([s * 0.09, 0.42, -0.78], [s * 0.12, 0.56, -0.1], 0.045, '#aab2c0', 'krom'), b(kotakHalus(0.03, 0.3, 0.42, 0.02), '#ffffff', 'cat', { p: [s * 0.2, 0.9, -0.5] })]), pipa([-0.42, 1.3, 0.44], [0.42, 1.3, 0.44], 0.032), pipa([0.2, 0.6, -0.1], [0.24, 0.9, -1], 0.065, '#cfd5df', 'krom'), pipa([0, 0.7, -0.45], [0, 0.98, -0.25], 0.06, '#e8432e', 'cat'), b(kotakHalus(0.28, 0.32, 0.06, 0.04), '#ffffff', 'cat', { p: [0, 1.18, 0.68], r: [-0.3, 0, 0] }), lampuTengah(1.14, 0.73)],
  },
  jalan: { cat: ['#ffffff', '#ffffff'], tegak: [0, 0, 'jalan'], jet: true, sembur: [0, 0.5, -0.6], panjang: 1.1, sempit: 1, roda: [], badan: () => [] },
};
export const DAFTAR = Object.keys(RANCANG);
export const ukuran = (kd) => RANCANG[DAFTAR[kd]];
let bahan;
const bahanArmada = () => (bahan ??= bahanKota({ envMapIntensity: 1.2 }));
// kaca kabin yang dekat tembus pandang, jadi pengemudinya terlihat
let bahanKaca;
const kacaBening = () => (bahanKaca ??= Object.assign(new THREE.MeshStandardMaterial({ color: '#33475a', metalness: 0.75, roughness: 0.06, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }), { userData: { tetap: true } }));
const simpan = new Map();
const sekali = (kunci, f) => {
  if (!simpan.has(kunci)) {
    const g = f();
    for (const x of Array.isArray(g) ? g : [g]) x.userData.tetap = true;
    simpan.set(kunci, g);
  }
  return simpan.get(kunci);
};
/** Roda di tengah (x = 0) hanya satu; selainnya sepasang. */
const letakRoda = (q, f) => (q[0] ? kembar((s) => f(s * q[0])) : [f(0)]);
const warna = (kd, cat) => CAT[cat]?.w ?? ukuran(kd).cat;
const badan = (kd, cat) => sekali(`b${kd}:${CAT[cat]?.w ? cat : 0}`, () => gabung(ukuran(kd).badan(...warna(kd, cat))));
/** Roda sepeda dan motor: ban ramping, pelek, dan jari-jari. */
function rodaTipis(r, l, kasar) {
  const c = l / 2;
  const n = l < 0.13 ? 9 : 6;
  return gabung(
    b(new THREE.TorusGeometry(r - c, c, 8, 26), '#1f2126', 'karet', { r: [0, PI / 2, 0] }),
    kasar ? Array.from({ length: 16 }, (_, i) => b(kotakHalus(l * 0.9, 0.035, 0.05, 0.01), '#2a2c32', 'karet', { p: [0, cos((i / 16) * PI * 2) * r, sin((i / 16) * PI * 2) * r], r: [(i / 16) * PI * 2, 0, 0] })) : null,
    b(new THREE.TorusGeometry(r - l * 1.02, 0.022, 6, 24), '#c4cad4', 'krom', { r: [0, PI / 2, 0] }),
    Array.from({ length: n }, (_, i) => b(kotakHalus(0.016 + l * 0.1, (r - l) * 2, 0.012 + l * 0.14, 0.004), '#dfe4ec', 'krom', { r: [(i / n) * PI, 0, 0] })),
    b(tabung(0.05 + c * 0.35, 0.05 + c * 0.35, l * 1.1, 12), '#8b94a3', 'krom', { r: [0, 0, PI / 2] }),
  );
}
const roda = ([x, , r, l, , kasar]) => !x ? sekali(`t${r}:${l}:${kasar ?? 0}`, () => rodaTipis(r, l, !!kasar)) : sekali(`r${r}:${l}:${kasar ?? 0}`, () => rodaMobil(r, l, { kasar: !!kasar }));
/** Kendaraan utuh satu gabungan yang sudah dipadatkan, untuk teman yang jauh. */
const padat = (kd, cat) => sekali(`p${kd}:${CAT[cat]?.w ? cat : 0}`, () => {
  const R = ukuran(kd);
  const g = padatkan(gabung(badan(kd, cat), R.roda.flatMap((q) => letakRoda(q, (x) => taruh(roda(q), x, q[2], q[1]))), (R.putar ?? []).map((q) => taruh(q.g(), ...q.p)), (R.miring ?? []).map((q) => taruh(q.g(...warna(kd, cat)), ...q.p))), diUdara(kd) ? 0.26 : R.sempit < 1.7 ? 0.07 : 0.13);
  // kacanya disusulkan supaya warnanya tidak berbaur dengan badan
  return R.kaca ? gabung(g.index ? g.toNonIndexed() : g, b(R.kaca().scale(1.012, 1.006, 1.004), KACA_GELAP, 'kaca')) : g;
});
/** Kendaraan parkir untuk InstancedMesh: cat badannya putih supaya ikut warna tiap mobil. */
export const bentukParkir = (kd) => sekali(`parkir${kd}`, () => {
  const nama = { 0: 'sport', 1: 'suv' }[kd];
  if (nama) return mobilRingkas(nama);
  const R = ukuran(kd);
  return padatkan(gabung(R.badan('#ffffff', R.cat[1]), R.roda.flatMap((q) => letakRoda(q, (x) => taruh(roda(q), x, q[2], q[1])))), 0.06);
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
    this.udara = diUdara(kd);
    this.tegak = null;
    this.dekat = this.kecil = null;
    const l = DAFTAR[kd] === 'heli' ? 3.4 : DAFTAR[kd] === 'vtol' ? 5 : this.R.sempit;
    this.alas.scale.set(l * 1.12, 1, this.R.panjang + 0.3);
    const j = this.jauh;
    this.jauh = -1;
    this.jauhkan(max(0, j));
  }
  #bangunDekat() {
    const { R, kd, cat, k } = this;
    const d = (this.dekat = new THREE.Group());
    if (R.roda.length || !R.jet) d.add(this.#m(badan(kd, cat)));
    if (R.kaca) {
      const k2 = new THREE.Mesh(sekali(`k${kd}`, R.kaca), kacaBening());
      k2.renderOrder = 2;
      d.add(k2);
    }
    const o = (this.tegak = new Orang3D(k, (g) => this.#m(g), { rinci: this.rinci, pakaiJet: !!R.jet }));
    if (!R.jet) o.obj.position.set(R.tegak[3] ?? 0, R.tegak[0] - TINGGI_PINGGUL * o.s, R.tegak[1]);
    d.add(o.obj);
    this.roda = R.roda.flatMap((q) => letakRoda(q, (x) => {
      const p = new THREE.Group();
      p.position.set(x, q[2], q[1]);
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
  /** Kendaraan yang diparkir: pengemudinya disembunyikan. */
  kosongkan() {
    if (this.tegak) this.tegak.obj.visible = false;
  }
  /** 0 = lengkap, 1 = bentuk padat (dua gambar). */
  jauhkan(j) {
    if (this.ringan) j = 1;
    if (j === this.jauh) return;
    this.jauh = j;
    if (!j && !this.dekat) this.#bangunDekat();
    if (j && !this.kecil) {
      this.kecil = new THREE.Group();
      const { tegak: g, jet } = this.R;
      const o = this.#m(orangTegakPadat(this.k, g[2], !!jet));
      if (!jet) o.position.set(g[3] ?? 0, g[0] - TINGGI_PINGGUL * (WARGA[this.k].wujud.besar ?? 1), g[1]), this.kecil.add(this.#m(padat(this.kd, this.cat)));
      this.kecil.add(o);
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
  gerak(dt, { v = 0, setir = 0, drift = 0, kena = 0, turbo = 0, miring = 0, dongak = 0, tinggi = 0, gas = 0, jet = false, luncur = false, renang = false } = {}) {
    const t = (this.t += dt);
    const { udara } = this;
    const m = this.miring;
    const putar = kena > 0 && !udara ? sin(t * 9) * 0.35 : 0;
    m.rotation.set(dongak, putar, miring + (kena > 0 ? sin(t * 15) * 0.08 : 0));
    m.position.y = (this.R.layang ? this.R.layang + sin(t * 2.3) * 0.06 : 0) + (udara && tinggi > 1 ? sin(t * 1.7) * 0.12 : sin(t * 34) * 0.006 * min(1, abs(v) / 14));
    this.alas.position.y = 0.06 - tinggi;
    this.alas.visible = tinggi < 30;
    if (this.jauh) {
      if (this.R.jet) this.miring.position.y = tinggi > 0.5 ? 0 : abs(sin(t * 9)) * 0.07 * min(1, abs(v) / 3);
      return;
    }
    for (const r of this.roda) {
      if (r.userData.depan) r.rotation.y += (-setir * (this.R.sempit < 1.7 ? 0.25 : 0.42) + drift * 0.35 - r.rotation.y) * min(1, dt * 10);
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
    this.sorak = max(0, this.sorak - dt);
    // di dalam kabin tidak mengangkat tangan
    const jenis = !this.R.jet ? this.R.tegak[2] : renang ? 'renang' : jet || luncur ? 'jet' : tinggi > 0.6 ? 'lompat' : 'jalan';
    this.tegak.gerak(dt, jenis, { v: abs(v), sorak: jenis === 'duduk' ? 0 : this.sorak || (kena > 0 ? 1 : 0), toleh: -setir * 0.4, sayap: luncur });
  }
}
