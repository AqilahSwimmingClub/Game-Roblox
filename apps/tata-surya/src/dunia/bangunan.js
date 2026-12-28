/** Bangunan dan benda besar: modul hunian, roket, menara, kubah, panel surya, dan titik misi. Semuanya dirakit dari bentuk sederhana. */
import * as THREE from 'three';
import { bagian, bola, helai, kapsul, kotak, kotakHalus, tabung } from '../../../ekspedisi/src/dunia/alat.js';

const { sin, cos, PI } = Math;
const PUTIH = 0xeef1f4;
const BAJA = 0xb9c2cc;
const GELAP = 0x39424d;
const EMAS = 0xe0a53a;
const BIRU = 0x5fe0ff;
const JINGGA = 0xf08a2c;
const keliling = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * PI * 2, i));
/** Batang lurus dari a ke b. */
export function batang(a, b, r, w, n = 7) {
  const p = new THREE.Vector3(...a);
  const q = new THREE.Vector3(...b);
  const g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), n);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()));
  return bagian(g, w, { p: p.add(q).multiplyScalar(0.5).toArray() });
}

export const PRA = {
  /** Modul hunian silinder di atas kaki, dengan pintu udara dan jendela. */
  modul: () => ({
    cat: [
      bagian(kapsul(2.3, 4.4, 8, 26), PUTIH, { p: [0, 3, 0], r: [0, 0, PI / 2] }),
      bagian(kotakHalus(1.9, 2.6, 0.5, 0.12), PUTIH, { p: [0, 2.2, 2.25] }),
      bagian(kotakHalus(1.35, 2.05, 0.2, 0.08), JINGGA, { p: [0, 2.05, 2.48] }),
      ...[-2.6, 2.6].map((x) => bagian(new THREE.TorusGeometry(2.33, 0.09, 6, 30), JINGGA, { p: [x, 3, 0], r: [0, PI / 2, 0] })),
    ],
    logam: [
      ...[-1.3, 0, 1.3].map((x) => bagian(new THREE.TorusGeometry(2.35, 0.13, 8, 34), BAJA, { p: [x, 3, 0], r: [0, PI / 2, 0] })),
      ...[-2, 2].flatMap((x) => [-1.5, 1.5].flatMap((z) => [batang([x, 1.7, z * 0.8], [x * 1.12, 0, z * 1.25], 0.13, BAJA), bagian(tabung(0.42, 0.5, 0.14, 12), GELAP, { p: [x * 1.12, 0.06, z * 1.25] })])),
      bagian(kotakHalus(1.8, 0.2, 1.5, 0.06), BAJA, { p: [0, 0.72, 3.2] }),
      bagian(kotakHalus(1.8, 0.2, 0.7, 0.06), GELAP, { p: [0, 0.34, 4.1] }),
      ...[-1.6, 1.4].map((x) => bagian(tabung(0.4, 0.4, 0.5, 12), GELAP, { p: [x, 5.4, 0] })),
      batang([1.4, 5.3, -0.6], [1.4, 7.6, -0.6], 0.045, BAJA),
    ],
    pijar: [...[-2, 2].map((x) => bagian(bola(0.44, 16, 10), 0xffe6a8, { p: [x, 3.35, 2.08], s: [1, 1, 0.32] })), bagian(kotak(1.1, 0.09, 0.06), BIRU, { p: [0, 3.3, 2.54] }), bagian(bola(0.1, 8, 6), 0xff4b3a, { p: [1.4, 7.65, -0.6] })],
  }),
  parabola: () => ({
    logam: [bagian(tabung(0.7, 1.15, 0.7, 12), GELAP, { p: [0, 0.35, 0] }), bagian(tabung(0.2, 0.32, 2.6, 10), BAJA, { p: [0, 1.9, 0] }), ...[0, 2.1, 4.2].map((a) => batang([cos(a) * 1.5, 4.3 + sin(a) * 1.2, 0.9 + sin(a) * 1.1], [0, 4.85, 1.95], 0.035, BAJA)), bagian(kotakHalus(0.7, 0.7, 0.8, 0.1), GELAP, { p: [0, 3.2, -0.1] })],
    cat: [bagian(new THREE.LatheGeometry(Array.from({ length: 9 }, (_, i) => new THREE.Vector2((i / 8) * 2.5, (i / 8) ** 2 * 0.95)), 32), PUTIH, { p: [0, 3.9, 0.35], r: [0.75, 0, 0] }), bagian(new THREE.LatheGeometry(Array.from({ length: 9 }, (_, i) => new THREE.Vector2((1 - i / 8) * 2.5, (1 - i / 8) ** 2 * 0.95 - 0.05)), 32), 0xc4ccd4, { p: [0, 3.9, 0.35], r: [0.75, 0, 0] })],
    pijar: [bagian(bola(0.13, 8, 6), 0xff5a44, { p: [0, 4.9, 2] })],
  }),
  /** Panel surya dengan sel biru mengilap. */
  surya: () => ({
    logam: [
      bagian(tabung(0.09, 0.12, 1.9, 8), BAJA, { p: [0, 0.95, 0] }),
      bagian(tabung(0.5, 0.6, 0.12, 10), GELAP, { p: [0, 0.06, 0] }),
      bagian(kotakHalus(4.5, 0.08, 2.5, 0.03), BAJA, { p: [0, 2, 0], r: [0.55, 0, 0] }),
      ...[-1.65, -0.55, 0.55, 1.65].flatMap((x) => [-0.58, 0.58].map((z) => bagian(kotak(1.02, 0.03, 1.06), (_x, y) => new THREE.Color(0x16357e).lerp(new THREE.Color(0x2f62c9), Math.max(0, Math.min(1, y - 1.4))), { p: [x, 2.05 - z * sin(0.55), z * cos(0.55) + 0.02], r: [0.55, 0, 0] }))),
    ],
  }),
  bendera: () => ({
    logam: [batang([0, 0, 0], [0, 4.6, 0], 0.045, 0xe5e9ee, 10), batang([0, 4.45, 0], [2.3, 4.45, 0], 0.03, 0xe5e9ee), bagian(bola(0.09, 10, 8), EMAS, { p: [0, 4.65, 0] })],
    // bendera Merah Putih, tegak karena ada batang di atasnya
    cat: [0, 1].map((i) => {
      const g = new THREE.PlaneGeometry(2.2, 0.72, 16, 2);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) p.setZ(k, sin(p.getX(k) * 4) * 0.07);
      g.computeVertexNormals();
      const b = g.clone().scale(1, 1, 1).toNonIndexed();
      const n = b.attributes.position;
      for (let k = 0; k < n.count; k += 3) { const [x, y, z] = [n.getX(k), n.getY(k), n.getZ(k)]; n.setXYZ(k, n.getX(k + 1), n.getY(k + 1), n.getZ(k + 1)); n.setXYZ(k + 1, x, y, z); }
      b.computeVertexNormals();
      return [g, b].map((x) => bagian(x, i ? 0xf6f6f6 : 0xd8182b, { p: [1.15, 4.08 - i * 0.72, 0] }));
    }),
  }),
  /** Pendarat Bulan berkaki empat dengan lapisan emas. */
  pendarat: () => ({
    logam: [
      bagian(tabung(2.1, 2.1, 1.3, 8), EMAS, { p: [0, 2.1, 0] }),
      bagian(tabung(0.45, 0.95, 0.9, 16), GELAP, { p: [0, 1.05, 0] }),
      ...keliling(4, (a) => { const [c, s] = [cos(a + PI / 4), sin(a + PI / 4)]; return [batang([c * 1.9, 2.5, s * 1.9], [c * 3.5, 0.15, s * 3.5], 0.11, EMAS), batang([c * 1.7, 1.6, s * 1.7], [c * 3.1, 0.75, s * 3.1], 0.07, BAJA), bagian(tabung(0.55, 0.62, 0.14, 14), EMAS, { p: [c * 3.5, 0.08, s * 3.5] })]; }),
      ...[0, 1, 2, 3, 4, 5].map((i) => batang([-0.32, 0.4 + i * 0.36, 2.5 - i * 0.07], [0.32, 0.4 + i * 0.36, 2.5 - i * 0.07], 0.035, BAJA)),
    ],
    cat: [bagian(kotakHalus(2.5, 2, 2.3, 0.4), 0xd9dde2, { p: [0, 3.8, 0] }), bagian(tabung(0.7, 0.8, 0.5, 14), 0xc2c9d1, { p: [0, 5, 0] }), bagian(kotakHalus(1.1, 1.2, 0.4, 0.12), GELAP, { p: [0, 3.5, 1.1] }), ...[-1, 1].map((s) => bagian(bola(0.62, 14, 10), 0xcfd5db, { p: [s * 1.45, 3.5, -0.2] }))],
    pijar: [...[-1, 1].map((s) => bagian(new THREE.CircleGeometry(0.3, 3), 0xffe9b5, { p: [s * 0.75, 4.25, 1.2], r: [0, 0, s * 0.5] })), bagian(bola(0.09, 8, 6), 0xff4b3a, { p: [0, 5.6, 0] })],
  }),
  /** Menara kendali: badan ramping, ruang pantau berkaca, cincin lampu. */
  menara: () => ({
    cat: [bagian(tabung(1.4, 2.7, 9, 20), PUTIH, { p: [0, 4.5, 0] }), bagian(tabung(3.4, 1.5, 1.3, 26), PUTIH, { p: [0, 9.6, 0] }), bagian(tabung(2.4, 3.3, 0.8, 26), PUTIH, { p: [0, 12.3, 0] }), ...[2.4, 6].map((y) => bagian(tabung(2.72 - y * 0.144, 2.78 - y * 0.144, 0.34, 20), JINGGA, { p: [0, y, 0] }))],
    logam: [bagian(tabung(3, 3.3, 0.5, 20), GELAP, { p: [0, 0.25, 0] }), ...keliling(10, (a) => batang([cos(a) * 3.28, 10.2, sin(a) * 3.28], [cos(a) * 3.2, 12, sin(a) * 3.2], 0.06, BAJA)), batang([0, 12.6, 0], [0, 16, 0], 0.07, BAJA), ...[13.6, 14.6].map((y) => bagian(new THREE.TorusGeometry(0.5 - (y - 13.6) * 0.18, 0.04, 6, 16), BAJA, { p: [0, y, 0], r: [PI / 2, 0, 0] }))],
    kaca: [bagian(new THREE.CylinderGeometry(3.24, 3.3, 1.75, 30, 1, true), 0x7fd8ff, { p: [0, 11.1, 0] })],
    pijar: [bagian(new THREE.TorusGeometry(3.42, 0.07, 6, 36), BIRU, { p: [0, 10.2, 0], r: [PI / 2, 0, 0] }), bagian(tabung(2.4, 2.4, 0.06, 20), 0x4b8fb8, { p: [0, 10.3, 0] }), bagian(bola(0.16, 8, 6), 0xff4b3a, { p: [0, 16.1, 0] }), bagian(kotak(1, 1.9, 0.05), 0xffe6a8, { p: [0, 1.5, 2.62], r: [-0.14, 0, 0] })],
  }),
  /** Reaktor: inti cahaya biru di dalam tabung kaca. */
  reaktor: () => ({
    logam: [bagian(tabung(2.6, 2.9, 0.9, 10), GELAP, { p: [0, 0.45, 0] }), bagian(tabung(1.9, 2.2, 0.7, 16), BAJA, { p: [0, 6.1, 0] }), bagian(tabung(0.7, 1.7, 0.9, 16), BAJA, { p: [0, 6.8, 0] }), ...keliling(5, (a) => batang([cos(a) * 1.95, 0.8, sin(a) * 1.95], [cos(a) * 1.95, 5.9, sin(a) * 1.95], 0.11, BAJA))],
    kaca: [bagian(new THREE.CylinderGeometry(1.7, 1.7, 4.8, 24, 1, true), 0x7fd8ff, { p: [0, 3.35, 0] })],
    pijar: [bagian(tabung(0.42, 0.42, 4.8, 14), 0x9ff0ff, { p: [0, 3.35, 0] }), ...[1.9, 3.35, 4.8].map((y) => bagian(new THREE.TorusGeometry(0.85, 0.06, 6, 24), 0x38b8ff, { p: [0, y, 0], r: [PI / 2, 0, 0] }))],
  }),
  reaktorKecil: () => ({ logam: [bagian(tabung(1.1, 1.3, 0.5, 10), GELAP, { p: [0, 0.25, 0] }), bagian(tabung(0.8, 1, 0.4, 12), BAJA, { p: [0, 2.5, 0] })], kaca: [bagian(new THREE.CylinderGeometry(0.78, 0.78, 1.9, 18, 1, true), 0x7fd8ff, { p: [0, 1.4, 0] })], pijar: [bagian(bola(0.44, 14, 10), 0x9ff0ff, { p: [0, 1.4, 0] })] }),
  peti: () => ({
    cat: [[0, 0.62, 0, 1.5, 0xe8a33a], [1, 0.45, 1.05, 0.95, 0xcfd6dd], [-1, 0.4, 0.85, 0.85, 0x3f7fb0]].map(([x, y, z, s, w]) => bagian(kotakHalus(s, y * 2, s, 0.09), w, { p: [x, y, z], r: [0, x * 0.4, 0] })),
    logam: [[0, 0.62, 0, 1.54], [1, 0.45, 1.05, 0.99]].map(([x, y, z, s]) => bagian(kotakHalus(s, 0.14, s, 0.04), GELAP, { p: [x, y, z], r: [0, x * 0.4, 0] })),
    pijar: [bagian(kotak(0.4, 0.12, 0.02), BIRU, { p: [0, 0.95, 0.77] })],
  }),
  antena: () => ({ logam: [bagian(tabung(0.9, 1.2, 0.5, 8), GELAP, { p: [0, 0.25, 0] }), ...keliling(3, (a) => batang([cos(a) * 0.85, 0.4, sin(a) * 0.85], [0, 7.5, 0], 0.06, BAJA)), ...[1.8, 3.4, 5].map((y) => bagian(new THREE.TorusGeometry(0.85 * (1 - y / 7.7), 0.04, 5, 3), BAJA, { p: [0, y, 0], r: [PI / 2, 0, 0] }))], pijar: [bagian(bola(0.16, 8, 6), 0xff4b3a, { p: [0, 7.6, 0] })] }),
  /** Mesin bor es. */
  bor: () => ({
    logam: [...keliling(4, (a) => { const [c, s] = [cos(a + PI / 4), sin(a + PI / 4)]; return [batang([c * 2, 0, s * 2], [c * 0.5, 6.4, s * 0.5], 0.1, BAJA), batang([c * 1.5, 2.1, s * 1.5], [-s * 1.5, 2.1, c * 1.5], 0.06, BAJA)]; }), bagian(tabung(0.22, 0.22, 6.6, 10), GELAP, { p: [0, 3.4, 0] }), ...Array.from({ length: 9 }, (_, i) => bagian(new THREE.TorusGeometry(0.34, 0.06, 5, 14), BAJA, { p: [0, 0.3 + i * 0.35, 0], r: [PI / 2 - 0.25, 0, 0] }))],
    cat: [bagian(kotakHalus(1.4, 1.1, 1.4, 0.16), JINGGA, { p: [0, 6.6, 0] }), bagian(kotakHalus(1.5, 1.3, 1, 0.14), PUTIH, { p: [2.3, 0.7, 0] })],
    pijar: [bagian(kotak(0.03, 0.5, 0.6), BIRU, { p: [1.54, 0.9, 0] }), bagian(bola(0.12, 8, 6), 0xff4b3a, { p: [0, 7.3, 0] })],
  }),
};

/** Roket penjelajah: putih, garis merah-putih, sirip, tiga jendela. Alas di y 0. */
export const roket = () => ({
  cat: [
    bagian(new THREE.LatheGeometry([[0.95, 1.5], [1.42, 2.6], [1.58, 4.6], [1.5, 7], [1.18, 9.2], [0.98, 10]].map((p) => new THREE.Vector2(...p)), 32), PUTIH),
    bagian(new THREE.LatheGeometry([[0.98, 10], [0.72, 11], [0.38, 11.9], [0.1, 12.4], [0, 12.5]].map((p) => new THREE.Vector2(...p)), 28), 0xd8283a),
    bagian(tabung(1.565, 1.6, 0.5, 32), 0xd8283a, { p: [0, 5.15, 0] }),
    ...keliling(4, (a) => {
      const s = new THREE.Shape([[0, 0], [1.75, -1.75], [1.85, -0.35], [0.1, 2.6]].map((p) => new THREE.Vector2(...p)));
      return bagian(new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }).translate(1.28, 1.95, -0.08).rotateY(a + PI / 4), 0xd8283a);
    }),
  ],
  logam: [
    bagian(new THREE.CylinderGeometry(0.62, 1.02, 1.1, 24, 1, true), 0x5a636e, { p: [0, 1.05, 0] }),
    bagian(new THREE.CylinderGeometry(0.55, 0.95, 1.08, 24, 1, true).scale(-1, 1, 1), 0x20252b, { p: [0, 1.05, 0] }),
    ...[2.7, 9.9].map((y) => bagian(new THREE.TorusGeometry(y > 5 ? 1.0 : 1.45, 0.06, 6, 32), BAJA, { p: [0, y, 0], r: [PI / 2, 0, 0] })),
    ...[6.3, 7.5, 8.6].map((y, i) => bagian(new THREE.TorusGeometry(0.42 - i * 0.05, 0.075, 8, 22), BAJA, { p: [0, y, 1.5 - i * 0.13] })),
  ],
  pijar: [6.3, 7.5, 8.6].map((y, i) => bagian(bola(0.38 - i * 0.05, 16, 10), 0xbfeeff, { p: [0, y, 1.47 - i * 0.13], s: [1, 1, 0.25] })),
});
export const landasan = () => ({
  logam: [bagian(tabung(7, 7.4, 0.36, 40), 0x8d97a3, { p: [0, 0.1, 0] }), bagian(tabung(2.6, 2.9, 0.5, 24), GELAP, { p: [0, 0.3, 0] }), ...[-1, 1].map((s) => batang([s * 3.4, 0.2, -2.4], [s * 3.4, 9.5, -2.4], 0.16, BAJA)), ...[1.5, 3.5, 5.5, 7.5, 9.4].flatMap((y, i) => [batang([-3.4, y, -2.4], [3.4, y, -2.4], 0.1, BAJA), ...(i < 4 ? [batang([i % 2 ? 3.4 : -3.4, y, -2.4], [i % 2 ? -3.4 : 3.4, y + 2, -2.4], 0.07, BAJA)] : [])]), ...[4.6, 7.4].map((y) => batang([0, y, -2.4], [0, y, -1.3], 0.16, GELAP))],
  cat: keliling(24, (a, i) => bagian(kotak(1.16, 0.03, 0.52), i % 2 ? 0x1f252c : 0xf3c02b, { p: [cos(a) * 6.45, 0.295, sin(a) * 6.45], r: [0, -a + PI / 2, 0] })),
});

/** Titik misi: 0 satelit jatuh, 1 suar (beacon), 2 terminal. `lampu` diwarnai merah → hijau saat selesai. */
export const TITIK_MISI = [
  {
    tinggi: 2.1,
    benda: () => ({
      logam: [bagian(kotakHalus(1, 1, 1.25, 0.08), EMAS, { p: [0, 0.62, 0], r: [0.25, 0.3, 0.32] }), ...[[-1.55, 0.95, 0.42], [1.5, 0.3, -0.25]].map(([x, y, r]) => bagian(kotak(1.9, 0.06, 0.95), 0x2450a8, { p: [x, y, 0], r: [0.35, 0, r] })), batang([-1.1, 0.8, 0], [1.1, 0.45, 0], 0.06, BAJA), batang([0.1, 1, 0.1], [0.35, 1.85, 0.2], 0.035, BAJA)],
      cat: [bagian(new THREE.LatheGeometry(Array.from({ length: 6 }, (_, i) => new THREE.Vector2((i / 5) * 0.6, (i / 5) ** 2 * 0.22)), 20), PUTIH, { p: [-0.1, 1.05, 0.55], r: [0.9, 0, -0.3] })],
    }),
    lampu: () => [bagian(bola(0.16, 12, 9), 0xffffff, { p: [0.36, 1.92, 0.2] }), bagian(kotak(0.5, 0.1, 0.04), 0xffffff, { p: [0.12, 0.62, 0.72], r: [0.25, 0.3, 0.32] })],
  },
  {
    tinggi: 2.8,
    benda: () => ({ logam: [...keliling(3, (a) => [batang([cos(a) * 0.85, 0, sin(a) * 0.85], [cos(a) * 0.14, 2, sin(a) * 0.14], 0.06, BAJA), bagian(tabung(0.17, 0.2, 0.08, 8), GELAP, { p: [cos(a) * 0.85, 0.04, sin(a) * 0.85] })]), bagian(tabung(0.34, 0.26, 0.3, 12), GELAP, { p: [0, 2.05, 0] }), bagian(tabung(0.12, 0.34, 0.14, 12), GELAP, { p: [0, 2.82, 0] })], cat: [bagian(kotakHalus(0.62, 0.72, 0.4, 0.07), JINGGA, { p: [0, 1.05, 0] })] }),
    lampu: () => [bagian(tabung(0.24, 0.24, 0.55, 16), 0xffffff, { p: [0, 2.48, 0] }), bagian(kotak(0.38, 0.3, 0.02), 0xffffff, { p: [0, 1.12, 0.21] })],
  },
  {
    tinggi: 1.95,
    benda: () => ({ cat: [bagian(kotakHalus(1.5, 1, 0.72, 0.12), PUTIH, { p: [0, 0.5, 0] }), bagian(kotakHalus(1.4, 0.95, 0.16, 0.07), 0x2a323c, { p: [0, 1.42, -0.12], r: [-0.28, 0, 0] })], logam: [bagian(kotakHalus(1.34, 0.08, 0.5, 0.03), BAJA, { p: [0, 1.03, 0.1], r: [0.22, 0, 0] }), batang([0.6, 1.6, -0.25], [0.6, 2.35, -0.25], 0.03, BAJA)], pijar: [bagian(kotak(1.2, 0.02, 0.05), 0xffb52e, { p: [0, 0.75, 0.365] }), ...[0, 1, 2, 3, 4].map((i) => bagian(kotak(0.13, 0.03, 0.09), [0xff7a5c, 0xffd25c, 0x7fe9a8, 0x6fd0ff, 0xc99cff][i], { p: [-0.42 + i * 0.21, 1.075, 0.14], r: [0.22, 0, 0] }))] }),
    lampu: () => [bagian(kotak(1.2, 0.74, 0.02), 0xffffff, { p: [0, 1.44, -0.025], r: [-0.28, 0, 0] }), bagian(bola(0.09, 10, 8), 0xffffff, { p: [0.6, 2.4, -0.25] })],
  },
];

/** Tanaman di kubah Mars: pohon pisang kecil, sawi, dan tomat. */
export const POHON = () => [bagian(tabung(0.1, 0.17, 1.9, 8), 0x8a9a4c, { p: [0, 0.95, 0] }), ...keliling(8, (a, i) => bagian(helai(1.5 + (i % 3) * 0.25, 0.34, 0.85, 5, 0.2), (_x, y) => new THREE.Color(0x3f8f3a).lerp(new THREE.Color(0x8fd05a), Math.min(1, Math.max(0, y - 1.7))), { p: [0, 1.85, 0], r: [0, a, 0.25] }))];
export const SAYUR = () => [...keliling(7, (a, i) => bagian(helai(0.38, 0.13, 0.55, 3, 0.2), i % 2 ? 0x5fb544 : 0x82cf55, { r: [0, a, 0.5] })), bagian(bola(0.07, 8, 6), 0xe5412f, { p: [0.12, 0.16, 0.06] })];
