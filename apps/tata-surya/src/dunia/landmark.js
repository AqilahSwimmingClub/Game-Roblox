/** Bangunan khas tempat-tempat bernama. Menambah PRA; dipanggil PRA[nama](planet). */
import * as THREE from 'three';
import { bagian, bola, kapsul, kotak, kotakHalus, tabung } from '../../../ekspedisi/src/dunia/alat.js';
import { derau } from '../../../ekspedisi/src/dunia/derau.js';
import { PRA, batang } from './bangunan.js';

const { sin, cos, PI } = Math;
const [PUTIH, BAJA, GELAP, EMAS, BIRU, JINGGA] = [0xeef1f4, 0xb9c2cc, 0x39424d, 0xe0a53a, 0x5fe0ff, 0xf08a2c];
const keliling = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * PI * 2, i));
const mangkuk = (r, dalam, n = 10) => new THREE.LatheGeometry(Array.from({ length: n + 1 }, (_, i) => new THREE.Vector2((i / n) * r, (i / n) ** 2 * dalam)), 40);
const balik = (r, dalam, n = 10) => new THREE.LatheGeometry(Array.from({ length: n + 1 }, (_, i) => new THREE.Vector2((1 - i / n) * r, (1 - i / n) ** 2 * dalam - 0.06)), 40);
const BATU = { bulan: [0x3f3e40, 0x757372], mars: [0x5e2612, 0xb45f33], saturnus: [0x5f8fc8, 0xc4def6], jupiter: [0x999999, 0xcccccc] };

Object.assign(PRA, {
  /** Rumah kubah kaca berisi taman kecil dan lampu hangat. */
  kubahKecil: () => ({
    kaca: [bagian(new THREE.SphereGeometry(6, 30, 12, 0, PI * 2, 0, PI / 2), 0x8fe0ff, { p: [0, 0.9, 0] })],
    cat: [bagian(tabung(6.4, 6.7, 1, 32), PUTIH, { p: [0, 0.5, 0] }), bagian(kotakHalus(2.2, 2.6, 1.4, 0.2), PUTIH, { p: [0, 1.3, 6.2] }), bagian(kotakHalus(1.4, 2, 0.2, 0.08), JINGGA, { p: [0, 1.1, 6.92] }), bagian(kotakHalus(2.6, 2.2, 2.2, 0.2), 0xd9e2ea, { p: [-1.6, 2, -1.8] })],
    logam: [...keliling(8, (a) => bagian(new THREE.TorusGeometry(6.02, 0.07, 5, 14, PI / 2), 0xe9edf0, { p: [0, 0.9, 0], r: [0, a, 0] })), bagian(new THREE.TorusGeometry(6.05, 0.16, 6, 44), BAJA, { p: [0, 1, 0], r: [PI / 2, 0, 0] })],
    kain: [bagian(tabung(5.9, 5.9, 0.08, 30), 0x57813f, { p: [0, 1.02, 0] }), ...keliling(5, (a, i) => [bagian(tabung(0.12, 0.17, 1.3, 7), 0x7a5a3c, { p: [cos(a) * 3.6, 1.6, sin(a) * 3.6] }), bagian(bola(0.95 + (i % 2) * 0.25, 12, 9), i % 2 ? 0x4fa23f : 0x7cc24f, { p: [cos(a) * 3.6, 2.8, sin(a) * 3.6] })])],
    pijar: [bagian(new THREE.TorusGeometry(6.55, 0.06, 5, 44), BIRU, { p: [0, 0.85, 0], r: [PI / 2, 0, 0] }), bagian(kotak(1.7, 0.7, 0.05), 0xffe2a0, { p: [-1.6, 2.2, -0.68] }), bagian(bola(0.3, 10, 7), 0xfff0c8, { p: [0, 5.9, 0] })],
  }),
  /** Teleskop radio raksasa: piringan 26 m di dasar kawah. */
  teleskop: () => ({
    logam: [bagian(tabung(2.6, 3.4, 1.2, 14), GELAP, { p: [0, 0.6, 0] }), bagian(tabung(1, 1.8, 5.6, 14), BAJA, { p: [0, 3.6, 0] }), ...keliling(12, (a) => batang([cos(a) * 1, 6.3, sin(a) * 1], [cos(a) * 12.4, 9.7, sin(a) * 12.4], 0.1, BAJA, 5)), ...keliling(3, (a) => batang([cos(a) * 12.2, 10.1, sin(a) * 12.2], [0, 17.5, 0], 0.12, BAJA)), bagian(tabung(0.9, 0.6, 1.4, 12), GELAP, { p: [0, 17.2, 0] }), bagian(new THREE.TorusGeometry(13, 0.2, 6, 60), BAJA, { p: [0, 10.4, 0], r: [PI / 2, 0, 0] })],
    cat: [bagian(mangkuk(13, 4), PUTIH, { p: [0, 6.4, 0] }), bagian(balik(13, 4), 0xb7c0c9, { p: [0, 6.4, 0] })],
    pijar: [bagian(bola(0.4, 10, 8), 0xff4b3a, { p: [0, 18.2, 0] }), bagian(new THREE.TorusGeometry(3, 0.09, 6, 30), BIRU, { p: [0, 1.25, 0], r: [PI / 2, 0, 0] })],
  }),
  observatorium: () => ({
    cat: [bagian(tabung(4.4, 4.7, 3.4, 30), PUTIH, { p: [0, 1.7, 0] }), bagian(new THREE.SphereGeometry(4.4, 30, 12, 0.35, PI * 2 - 0.7, 0, PI / 2), 0xdfe6ec, { p: [0, 3.4, 0], r: [0, PI, 0] }), bagian(kotakHalus(1.5, 2.3, 0.3, 0.1), JINGGA, { p: [2.4, 1.2, 4], r: [0, 0.54, 0] })],
    logam: [bagian(new THREE.TorusGeometry(4.45, 0.16, 6, 40), BAJA, { p: [0, 3.4, 0], r: [PI / 2, 0, 0] }), bagian(tabung(0.75, 0.75, 6.4, 18), 0x59636e, { p: [2.2, 5.6, 0], r: [0, 0, -0.95] }), bagian(new THREE.TorusGeometry(0.78, 0.1, 6, 20), EMAS, { p: [4.75, 7.42, 0], r: [0, PI / 2, 0.62] })],
    pijar: [bagian(new THREE.TorusGeometry(4.62, 0.06, 5, 40), BIRU, { p: [0, 0.8, 0], r: [PI / 2, 0, 0] })],
  }),
  /** Gerbang batu alami setinggi 9 meter. */
  lengkung: (id) => {
    const g = new THREE.TorusGeometry(5.6, 1.7, 18, 54, PI);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      // digeser dari poros lengkungnya: bongkah besar, retakan kecil, dan lapisan mendatar yang terkikis
      const s = Math.hypot(x, y) || 1;
      const [ax, ay] = [(x / s) * 5.6, (y / s) * 5.6];
      const lapis = Math.abs(((y * 1.32 * 0.85 + derau(x * 0.4, z + 9) * 0.8) % 1) - 0.5) * 2;
      const f = 0.72 + derau(x * 0.45 + 20, y * 0.45 + z * 0.5 + 20) * 0.62 + (derau(x * 1.9 + 40, y * 1.9 + z * 1.5 + 40) - 0.5) * 0.34 - (lapis > 0.72 ? 0.1 : 0);
      p.setXYZ(i, ax + (x - ax) * f, (ay + (y - ay) * f) * 1.32 - 0.6, z * f * 1.25);
    }
    g.computeVertexNormals();
    const [a, b] = BATU[id].map((w) => new THREE.Color(w));
    const w = (x, y, z) => a.clone().lerp(b, Math.min(1, Math.max(0, 0.5 + 0.3 * sin(y * 5.6 + derau(x * 0.6, z) * 3) + (derau(x * 2.3 + 9, y * 2.3 + z) - 0.5) * 0.9)));
    return { kain: [bagian(g, w), ...[-5.6, 5.6].flatMap((x, i) => [bagian(new THREE.DodecahedronGeometry(2.3, 1), w, { p: [x, 0.2, 0.3], s: [1, 0.7, 1] }), bagian(new THREE.DodecahedronGeometry(1.1, 1), w, { p: [x * 1.42, 0.1, 1.6 - i * 3] })])] };
  },
  tangki: () => ({
    cat: [bagian(kapsul(2, 3.4, 8, 24), PUTIH, { p: [0, 3.9, 0] }), ...[2.8, 5].map((y) => bagian(tabung(2.05, 2.05, 0.3, 28), JINGGA, { p: [0, y, 0] }))],
    logam: [bagian(tabung(2.4, 2.7, 0.6, 18), GELAP, { p: [0, 0.3, 0] }), ...keliling(4, (a) => batang([cos(a) * 2.2, 0.4, sin(a) * 2.2], [cos(a) * 2, 3, sin(a) * 2], 0.14, BAJA)), batang([2.3, 0.5, 0.9], [2.1, 6.4, 0.9], 0.05, BAJA), batang([2.3, 0.5, 1.4], [2.1, 6.4, 1.4], 0.05, BAJA), ...Array.from({ length: 9 }, (_, i) => batang([2.27 - i * 0.02, 0.9 + i * 0.6, 0.9], [2.27 - i * 0.02, 0.9 + i * 0.6, 1.4], 0.03, BAJA, 5))],
    pijar: [bagian(kotak(0.06, 0.5, 1), 0x7dffb0, { p: [-2.03, 3.9, 0] }), bagian(bola(0.16, 8, 6), 0xff4b3a, { p: [0, 7.7, 0] })],
  }),
  /** Rover penjelajah tua, seperti yang pernah dikirim ke Mars. */
  roverTua: () => ({
    cat: [bagian(kotakHalus(1.9, 0.5, 2.5, 0.1), 0xd7d2c6, { p: [0, 1.15, 0] }), bagian(kotakHalus(0.62, 0.4, 0.4, 0.08), PUTIH, { p: [0.6, 2.75, 1] })],
    logam: [...[-1, 1].flatMap((s) => [1.15, 0, -1.15].map((z) => bagian(tabung(0.42, 0.42, 0.34, 16), 0x4a525b, { p: [s * 1.3, 0.42, z], r: [0, 0, PI / 2] }))), ...[-1, 1].flatMap((s) => [batang([s * 1.15, 0.5, 1.15], [s * 0.95, 1.1, 0], 0.06, BAJA), batang([s * 1.15, 0.5, -1.15], [s * 0.95, 1.1, 0], 0.06, BAJA)]), batang([0.6, 1.4, 1], [0.6, 2.6, 1], 0.07, BAJA), bagian(tabung(0.24, 0.24, 1, 12), EMAS, { p: [0, 1.6, -1.3], r: [0.9, 0, 0] }), batang([-0.6, 1.2, 1.2], [-1, 1.5, 2.1], 0.06, BAJA), batang([-1, 1.5, 2.1], [-0.9, 0.8, 2.6], 0.06, BAJA), bagian(kotak(1.5, 0.04, 1.4), 0x2450a8, { p: [0, 1.43, 0.1] })],
    pijar: [...[-0.13, 0.13].map((x) => bagian(bola(0.085, 8, 6), BIRU, { p: [0.6 + x, 2.77, 1.21] }))],
  }),
  /** Pesawat ulang-alik; hidung ke +z. */
  kapal: () => ({
    cat: [bagian(kapsul(1.55, 6, 8, 24), PUTIH, { p: [0, 2.4, 0], r: [PI / 2, 0, 0], s: [1, 0.86, 1] }), bagian(new THREE.ConeGeometry(1.45, 2.4, 24), JINGGA, { p: [0, 2.35, 4.9], r: [PI / 2, 0, 0], s: [1, 1, 0.84] }), ...[-1, 1].flatMap((s) => [bagian(kotakHalus(3.4, 0.2, 2.6, 0.08), 0x2f6fd0, { p: [s * 2.8, 2, -1.6], r: [0, s * 0.35, 0] }), bagian(kotakHalus(0.2, 1.9, 1.7, 0.07), JINGGA, { p: [s * 1.05, 4, -3.3], r: [-0.3, 0, s * -0.25] })])],
    logam: [...[-1, 1].map((s) => bagian(new THREE.CylinderGeometry(0.62, 0.48, 1.5, 20), 0x6d7781, { p: [s * 0.85, 2.3, -4.3], r: [PI / 2, 0, 0] })), ...[[-1.5, -2], [1.5, -2], [0, 3]].map(([x, z]) => batang([x * 0.7, 1.4, z], [x, 0, z], 0.12, GELAP))],
    pijar: [...[-1, 1].map((s) => bagian(tabung(0.45, 0.45, 0.06, 18), 0x8fe9ff, { p: [s * 0.85, 2.3, -5.06], r: [PI / 2, 0, 0] })), bagian(bola(0.95, 16, 10), 0x4bb4e6, { p: [0, 3.05, 2.9], s: [0.9, 0.62, 1.3] })],
  }),
  /** Tiang kincir; bilahnya dipasang terpisah supaya berputar. */
  kincir: () => ({ cat: [bagian(tabung(0.32, 0.75, 13, 14), PUTIH, { p: [0, 6.5, 0] }), bagian(kotakHalus(1.1, 1.1, 2.4, 0.3), PUTIH, { p: [0, 13.2, 0] })], logam: [bagian(tabung(1.1, 1.4, 0.4, 16), GELAP, { p: [0, 0.2, 0] })], pijar: [bagian(bola(0.13, 8, 6), 0xff4b3a, { p: [0, 13.9, -0.6] })] }),
  menaraPetir: () => ({
    logam: [bagian(tabung(2.6, 3, 1.2, 16), GELAP, { p: [0, 0.6, 0] }), ...keliling(4, (a) => batang([cos(a) * 2.3, 1, sin(a) * 2.3], [cos(a) * 0.5, 21, sin(a) * 0.5], 0.17, BAJA)), ...[5, 9, 13, 17].map((y) => bagian(new THREE.TorusGeometry(2.35 - y * 0.088, 0.1, 6, 24), BAJA, { p: [0, y, 0], r: [PI / 2, 0, 0] })), bagian(tabung(0.3, 0.3, 20, 10), GELAP, { p: [0, 11, 0] }), bagian(new THREE.TorusGeometry(1.8, 0.5, 12, 30), BAJA, { p: [0, 21.6, 0], r: [PI / 2, 0, 0] })],
    pijar: [bagian(bola(0.85, 16, 12), 0xc9d8ff, { p: [0, 22.4, 0] }), ...[3, 7, 11, 15, 19].map((y) => bagian(new THREE.TorusGeometry(0.62, 0.09, 6, 20), 0x8f9dff, { p: [0, y, 0], r: [PI / 2, 0, 0] }))],
  }),
  /** Tiang batu berpayung (hoodoo): lehernya terkikis angin, batu keras di puncaknya bertahan. */
  tiang: () => {
    const profil = [[1.75, -0.6], [1.5, 0.4], [1.15, 2], [1.3, 3.2], [0.95, 4.6], [1.1, 5.8], [0.72, 7.4], [0.66, 8.6], [1.15, 8.9], [1.5, 9.3], [1.35, 9.9], [0.7, 10.3], [0, 10.35]];
    const g = new THREE.LatheGeometry(profil.map(([x, y]) => new THREE.Vector2(x, y)), 11);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const f = 0.84 + derau(p.getX(i) * 0.9 + 20, p.getZ(i) * 0.9 + p.getY(i) * 0.7 + 20) * 0.5;
      p.setX(i, p.getX(i) * f);
      p.setZ(i, p.getZ(i) * f);
    }
    g.computeVertexNormals();
    const [a, b] = BATU.mars.map((w) => new THREE.Color(w));
    return { kain: [bagian(g, (x, y, z) => a.clone().lerp(b, y > 8.75 ? 0.25 + derau(x * 2, z * 2) * 0.35 : 0.6 + 0.35 * sin(y * 2.7 + derau(x, z) * 2)))] };
  },
  /** Helikopter kecil Mars, seperti Ingenuity. */
  heli: () => ({
    cat: [bagian(kotakHalus(0.55, 0.6, 0.55, 0.08), 0xd9c9a4, { p: [0, 1.1, 0] })],
    logam: [...keliling(4, (a) => batang([cos(a + 0.78) * 0.2, 1, sin(a + 0.78) * 0.2], [cos(a + 0.78) * 1.1, 0, sin(a + 0.78) * 1.1], 0.03, BAJA, 5)), batang([0, 1.3, 0], [0, 2.3, 0], 0.045, GELAP), bagian(kotakHalus(0.7, 0.03, 0.5, 0.01), 0x2450a8, { p: [0, 2.35, 0] }), ...[[1.65, 0.4], [1.95, 1.9]].map(([y, a]) => bagian(kotakHalus(3.4, 0.03, 0.24, 0.01), GELAP, { p: [0, y, 0], r: [0, a, 0.03] }))],
    pijar: [bagian(bola(0.06, 8, 6), BIRU, { p: [0, 1, 0.3] })],
  }),
  /** Paviliun di puncak taman Jupiter. */
  paviliun: () => ({
    cat: [...[[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]].map(([x, z]) => bagian(tabung(0.2, 0.26, 3.6, 12), PUTIH, { p: [x, 1.8, z] })), bagian(new THREE.ConeGeometry(4.4, 1.7, 4), 0x2f8fd0, { p: [0, 4.5, 0], r: [0, PI / 4, 0] }), bagian(kotakHalus(5.8, 0.24, 5.8, 0.08), PUTIH, { p: [0, 3.65, 0] })],
    pijar: [bagian(bola(0.34, 14, 10), 0xfff0c0, { p: [0, 3.2, 0] }), bagian(bola(0.2, 10, 8), BIRU, { p: [0, 5.5, 0] })],
  }),
  /** Balon riset yang tertambat. */
  balon: () => {
    const garis = (w1, w2) => (x, _y, z) => new THREE.Color(Math.floor(((Math.atan2(z, x) + PI) / PI) * 6) % 2 ? w1 : w2);
    return {
      cat: [bagian(new THREE.SphereGeometry(4.4, 48, 20), garis(0xf4f6f8, 0xf0632c), { p: [0, 12.5, 0], s: [1, 1.12, 1] }), bagian(kotakHalus(1.9, 1.2, 1.9, 0.2), 0x8a5a34, { p: [0, 4.6, 0] })],
      logam: [bagian(tabung(1.2, 1.4, 0.4, 14), GELAP, { p: [0, 0.2, 0] }), batang([0, 0.3, 0], [0, 4, 0], 0.05, BAJA), ...keliling(4, (a) => batang([cos(a) * 0.9, 5.1, sin(a) * 0.9], [cos(a) * 2.5, 8.6, sin(a) * 2.5], 0.035, BAJA, 4))],
      pijar: [bagian(bola(0.24, 8, 6), 0xffc060, { p: [0, 6, 0] })],
    };
  },
  /** Menara turbin; bilah tegaknya dipasang terpisah supaya berputar. */
  turbin: () => ({
    cat: [bagian(tabung(1.1, 2.4, 9, 20), PUTIH, { p: [0, 4.5, 0] })],
    logam: [bagian(tabung(2.6, 3, 0.8, 18), GELAP, { p: [0, 0.4, 0] }), bagian(tabung(0.4, 0.5, 17, 12), BAJA, { p: [0, 17, 0] })],
    pijar: [bagian(new THREE.TorusGeometry(1.25, 0.12, 6, 30), BIRU, { p: [0, 9, 0], r: [PI / 2, 0, 0] }), bagian(bola(0.3, 10, 8), 0xff4b3a, { p: [0, 25.8, 0] })],
  }),
});
export const BILAH_TEGAK = () => [...keliling(3, (a) => [bagian(kotakHalus(0.3, 13, 1.5, 0.1), 0xf08a2c, { p: [cos(a) * 5.2, 17.5, sin(a) * 5.2], r: [0, -a, 0] }), ...[12.5, 22.5].map((y) => batang([0, y, 0], [cos(a) * 5.2, y, sin(a) * 5.2], 0.14, BAJA))])];
/** Bantalan loncat: cakram dengan cincin cahaya. */
export const BANTALAN = () => ({ logam: [bagian(tabung(1.5, 1.75, 0.22, 28), GELAP, { p: [0, 0.08, 0] })], cat: [bagian(tabung(1.25, 1.25, 0.06, 28), 0x24507a, { p: [0, 0.2, 0] })], pijar: [bagian(new THREE.TorusGeometry(1.36, 0.08, 6, 34), 0x7dffb0, { p: [0, 0.22, 0], r: [PI / 2, 0, 0] }), ...[0, 1].map((k) => bagian(new THREE.ConeGeometry(0.55 - k * 0.12, 0.03, 3), 0xd9ffe8, { p: [0, 0.25, 0.28 - k * 0.62] }))] });
export const BILAH = () => [bagian(bola(0.4, 12, 9), 0xd5dce2), ...keliling(3, (a) => bagian(kotakHalus(0.55, 5.6, 0.12, 0.05), PUTIH, { p: [-sin(a) * 3, cos(a) * 3, 0], r: [0, 0, a] }))];
/** Robot kecil yang berkeliling. Depan = +z. */
export const ROBOT = () => ({
  cat: [bagian(kapsul(0.36, 0.34, 6, 16), PUTIH, { p: [0, 0.82, 0] }), bagian(kotakHalus(0.62, 0.42, 0.46, 0.14), PUTIH, { p: [0, 1.52, 0] }), bagian(kotakHalus(0.52, 0.28, 0.06, 0.04), 0x14212f, { p: [0, 1.53, 0.23] }), ...[-1, 1].map((s) => bagian(kapsul(0.08, 0.3, 4, 8), JINGGA, { p: [s * 0.46, 0.85, 0.06], r: [-0.3, 0, s * 0.15] }))],
  logam: [...[-1, 1].map((s) => bagian(tabung(0.27, 0.27, 0.15, 16), GELAP, { p: [s * 0.32, 0.27, 0], r: [0, 0, PI / 2] })), batang([0, 1.7, 0], [0, 2, 0], 0.025, BAJA)],
  pijar: [...[-0.12, 0.12].map((x) => bagian(bola(0.055, 8, 6), 0x7df0ff, { p: [x, 1.55, 0.265] })), bagian(bola(0.06, 8, 6), 0xffb52e, { p: [0, 2.03, 0] })],
});
