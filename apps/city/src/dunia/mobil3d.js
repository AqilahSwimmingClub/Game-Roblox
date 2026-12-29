/** Bodi mobil tertutup: badan, kabin berkaca, roda, dan lampu dari ukuran saja. Dipakai mobil pemain, mobil parkir, dan lalu lintas. */
import * as THREE from 'three';
import { b, bola, gabung, kotak, kotakHalus, tabung } from '../../../racing/src/dunia/bahan.js';
import { rakit } from '../../../racing/src/dunia/pembalap3d.js';

const { PI, sin, cos, max } = Math;
export const kembar = (f) => [-1, 1].map(f);
export const pipa = (a, c, r, w = '#2a2f3a', s = 'baja', n = 8) => {
  const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...c)];
  const g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), n);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()));
  return b(g, w, s, { p: p.add(q).multiplyScalar(0.5).toArray() });
};
const GELAP = '#15171c';
const LAMPU_DEPAN = [0.1, 0.12, 0.75, -1];
/** Bidang datar dari titik-titik yang berurutan. */
function bidang(...q) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(q.flatMap(([a, c, d, e]) => [...a, ...c, ...d, ...a, ...d, ...e]), 3));
  g.computeVertexNormals();
  return g;
}
/** Kaca kabin; K = { y0, y1, w0, w1, z: [belakang bawah, belakang atas, depan atas, depan bawah] }. */
export function kacaKabin({ y0, y1, w0, w1, z: [a, c, d, e] }) {
  const s = (x) => (x < 0 ? [[x * w0, y0, a], [x * w0, y0, e], [x * w1, y1, d], [x * w1, y1, c]] : [[x * w0, y0, e], [x * w0, y0, a], [x * w1, y1, c], [x * w1, y1, d]]);
  return bidang(s(-1), s(1), [[-w0, y0, e], [w0, y0, e], [w1, y1, d], [-w1, y1, d]], [[w0, y0, a], [-w0, y0, a], [-w1, y1, c], [w1, y1, c]]);
}
/** Tiang, atap, dan alas gelap kabin. */
export function rangkaKabin(K, cat, { tengah = [], atap = cat, tebal = 0.045, tinggi = 0.07 } = {}) {
  const { y0, y1, w0, w1, z: [a, c, d, e] } = K;
  const di = (z) => (z - a) / (e - a); // tiang tengah tegak lurus
  return [
    kembar((s) => [pipa([s * w0, y0, e], [s * w1, y1, d], tebal, cat, 'cat', 6), pipa([s * w0, y0, a], [s * w1, y1, c], tebal * 1.5, cat, 'cat', 6), pipa([s * w1, y1, c], [s * w1, y1, d], tebal, cat, 'cat', 6), pipa([s * w0, y0, a], [s * w0, y0, e], tebal * 0.7, GELAP, 'plastik', 6), tengah.map((z) => pipa([s * w0, y0, a + (e - a) * di(z)], [s * w1, y1, max(c, Math.min(d, z))], tebal * 1.1, GELAP, 'plastik', 6))]),
    b(kotakHalus(w1 * 2.06, tinggi, d - c + 0.12, tinggi * 0.45), atap, 'cat', { p: [0, y1 + tinggi * 0.35, (c + d) / 2] }),
    b(kotak(w0 * 1.94, 0.02, e - a - 0.06), GELAP, 'kain', { p: [0, y0 + 0.012, (a + e) / 2] }),
  ];
}
/** Roda mobil: ban, pelek palang, cakram. murah = untuk lalu lintas. */
export function rodaMobil(r, l, { murah = false, palang = 5, pelek = '#c9ced6', kasar = false } = {}) {
  const n = murah ? 12 : 26;
  const datar = { r: [0, 0, PI / 2] };
  if (murah) return gabung(b(tabung(r, r, l, n), '#1c1d21', 'karet', datar), b(tabung(r * 0.62, r * 0.62, l * 1.03, 10), pelek, 'krom', datar), b(tabung(r * 0.2, r * 0.2, l * 1.06, 6), '#3a3f48', 'baja', datar));
  const ban = new THREE.LatheGeometry([[r * 0.66, -l / 2], [r * 0.9, -l / 2], [r * 0.985, -l * 0.38], [r, -l * 0.25], [r, l * 0.25], [r * 0.985, l * 0.38], [r * 0.9, l / 2], [r * 0.66, l / 2]].map(([x, y]) => new THREE.Vector2(x, y)), n);
  return gabung(
    b(ban, '#1d1e22', 'karet', datar),
    kasar ? Array.from({ length: 18 }, (_, i) => b(kotak(l * 0.96, 0.03, 0.05), '#25262b', 'karet', { p: [0, cos((i / 18) * PI * 2) * r, sin((i / 18) * PI * 2) * r], r: [(i / 18) * PI * 2, 0, 0] })) : null,
    b(tabung(r * 0.66, r * 0.66, l * 0.7, n), '#24272d', 'baja', datar),
    kembar((s) => [b(new THREE.TorusGeometry(r * 0.64, r * 0.035, 6, n), pelek, 'krom', { p: [s * l * 0.47, 0, 0], r: [0, PI / 2, 0] }), Array.from({ length: palang }, (_, i) => { const a = (i / palang) * PI * 2; return b(kotakHalus(0.035, r * 0.6, r * 0.13, 0.012), pelek, 'krom', { p: [s * l * 0.45, cos(a) * r * 0.33, sin(a) * r * 0.33], r: [a, 0, 0] }); }), b(tabung(r * 0.13, r * 0.13, 0.05, 10), pelek, 'krom', { p: [s * l * 0.46, 0, 0], ...datar })]),
  );
}
/**
 * Badan mobil. B = { iris (lihat rakit), K (kabin), roda: [[x, z, r]…], lampu: [x, y, z, lebar], rem: [x, y, z, lebar], tengah, plat }
 * cat = warna badan, c = warna aksen.
 */
export function bodiMobil(B, cat, c, { murah = false } = {}) {
  const { iris, K, roda, lampu: [lx, ly, lz, ll = 0.34], rem: [rx, ry, rz, rl = 0.36] } = B;
  const w = Math.max(...iris.map((q) => q[1]));
  const [belakang, depan] = [iris[0][0], iris[iris.length - 1][0]];
  const isi = [b(rakit(iris, murah ? 14 : 30), cat, 'cat'), rangkaKabin(K, cat, { tengah: B.tengah, atap: B.atap ?? cat })];
  // rumah roda gelap dan bibir spatbor
  for (const [, z, r] of roda) for (const s of [-1, 1]) {
    isi.push(b(tabung(r * 1.16, r * 1.16, 0.02, murah ? 12 : 24), GELAP, 'karet', { p: [s * (w * 0.985 + 0.004), r * 1.02, z], r: [0, 0, PI / 2] }));
    if (!murah) isi.push(b(new THREE.TorusGeometry(r * 1.17, 0.035, 6, 20, PI), B.spatbor ?? cat, B.spatbor ? 'plastik' : 'cat', { p: [s * w * 0.985, r * 1.02, z], r: [0, PI / 2, 0] }));
  }
  isi.push(kembar((s) => [b(kotakHalus(ll, 0.12, 0.12, 0.04), '#fff6dc', LAMPU_DEPAN, { p: [s * lx, ly, lz], r: [0, s * 0.28, 0] }), b(kotakHalus(rl, 0.1, 0.08, 0.03), '#e01b1b', [0, 0.15, 0.7, -1], { p: [s * rx, ry, rz], r: [0, -s * 0.2, 0] })]));
  if (murah) return isi;
  const sisi = (K.z[0] + K.z[3]) / 2;
  isi.push(
    b(kotakHalus(lx * 1.5, 0.16, 0.06, 0.02), GELAP, 'plastik', { p: [0, ly - 0.02, depan - 0.02] }), b(kotakHalus(w * 1.5, 0.14, 0.2, 0.05), GELAP, 'plastik', { p: [0, iris[0][2] + 0.06, depan - 0.12] }), b(kotakHalus(w * 1.75, 0.16, 0.2, 0.05), GELAP, 'plastik', { p: [0, iris[0][2] + 0.08, belakang + 0.1] }),
    b(kotak(0.46, 0.12, 0.02), '#f2f2ee', 'plastik', { p: [0, iris[0][2] + 0.14, depan + 0.02] }), b(kotak(0.46, 0.12, 0.02), '#f2f2ee', 'plastik', { p: [0, ry - 0.14, belakang - 0.02] }),
    kembar((s) => [
      b(kotakHalus(0.2, 0.13, 0.1, 0.04), cat, 'cat', { p: [s * (K.w0 + 0.13), K.y0 + 0.1, K.z[3] - 0.28] }), b(kotak(0.16, 0.09, 0.01), '#9fb4c4', 'krom', { p: [s * (K.w0 + 0.13), K.y0 + 0.1, K.z[3] - 0.335] }),
      // sambungan pintu, gagang, dan lis bawah
      b(kotakHalus(0.03, 0.09, K.z[3] - K.z[0] + 0.5, 0.012), c === cat ? GELAP : c, 'plastik', { p: [s * w, iris[0][2] + 0.12, sisi] }), (B.tengah ?? [sisi]).map((z) => [b(kotak(0.012, K.y0 - iris[0][2] - 0.22, 0.012), GELAP, 'karet', { p: [s * w, (K.y0 + iris[0][2]) / 2 + 0.05, z] }), b(kotakHalus(0.03, 0.03, 0.16, 0.01), '#cfd5df', 'krom', { p: [s * w, K.y0 - 0.14, z + 0.18] })]),
    ]),
  );
  return isi;
}
/** Kursi dan setir di dalam kabin; y = tinggi alas kabin. */
export const dalam = (x, y, z) => [b(kotakHalus(0.46, 0.56, 0.12, 0.05), '#33302e', 'kain', { p: [x, y + 0.24, z - 0.3], r: [-0.18, 0, 0] }), b(kotakHalus(0.46, 0.56, 0.12, 0.05), '#33302e', 'kain', { p: [-x, y + 0.24, z - 0.3], r: [-0.18, 0, 0] }), b(new THREE.TorusGeometry(0.17, 0.022, 6, 18), GELAP, 'karet', { p: [x, y + 0.14, z + 0.42], r: [-0.4, 0, 0] })];

/** Ukuran tiap mobil. */
export const MOBIL = {
  sport: {
    iris: [[-2.2, 0.8, 0.34, 0.8, 4], [-2.1, 0.92, 0.26, 0.88, 5], [-1.3, 0.98, 0.18, 0.86, 5], [0.5, 0.96, 0.16, 0.82, 5], [1.35, 0.97, 0.18, 0.74, 4.4], [1.95, 0.9, 0.22, 0.6, 4], [2.25, 0.72, 0.28, 0.48, 3.4]],
    K: { y0: 0.86, y1: 1.25, w0: 0.8, w1: 0.6, z: [-1.62, -0.62, 0.12, 0.98] },
    roda: [[0.86, 1.36, 0.35], [0.86, -1.34, 0.36]], lampu: [0.66, 0.55, 1.98, 0.4], rem: [0.6, 0.76, -2.17, 0.5], tengah: [-0.42],
  },
  suv: {
    iris: [[-2.2, 0.86, 0.5, 1.12, 7], [-2.1, 0.95, 0.44, 1.16, 8], [0.95, 0.96, 0.42, 1.14, 8], [1.3, 0.95, 0.44, 1.12, 7], [2, 0.92, 0.48, 1.08, 7], [2.15, 0.84, 0.54, 1, 6]],
    K: { y0: 1.14, y1: 1.84, w0: 0.86, w1: 0.76, z: [-2.1, -1.94, 0.35, 0.86] },
    roda: [[0.86, 1.36, 0.43], [0.86, -1.34, 0.43]], lampu: [0.66, 0.88, 2.1, 0.26], rem: [0.8, 0.98, -2.17, 0.16], tengah: [-1.25, -0.28], spatbor: '#22252b',
  },
  sedan: {
    iris: [[-2.25, 0.78, 0.36, 0.88, 5], [-2.1, 0.9, 0.28, 0.96, 6], [-1.2, 0.92, 0.24, 0.96, 6], [1, 0.92, 0.24, 0.92, 6], [1.9, 0.88, 0.28, 0.8, 5], [2.2, 0.72, 0.34, 0.66, 4]],
    K: { y0: 0.93, y1: 1.42, w0: 0.78, w1: 0.6, z: [-1.72, -1.02, 0.3, 1.02] },
    roda: [[0.82, 1.36, 0.34], [0.82, -1.36, 0.34]], lampu: [0.62, 0.68, 2.02, 0.36], rem: [0.6, 0.78, -2.2, 0.4], tengah: [-0.35],
  },
  van: {
    iris: [[-2.3, 0.86, 0.38, 1.02, 7], [-2.2, 0.94, 0.3, 1.08, 8], [1.3, 0.94, 0.28, 1.06, 7], [2, 0.88, 0.32, 0.94, 5], [2.2, 0.76, 0.4, 0.8, 4]],
    K: { y0: 1.05, y1: 1.72, w0: 0.84, w1: 0.72, z: [-2.22, -2.02, 0.5, 1.4] },
    roda: [[0.84, 1.4, 0.36], [0.84, -1.42, 0.36]], lampu: [0.64, 0.8, 2.04, 0.34], rem: [0.76, 0.94, -2.26, 0.18], tengah: [-1.1, 0.05],
  },
  angkot: {
    iris: [[-2.15, 0.8, 0.4, 1, 8], [-2.05, 0.88, 0.34, 1.06, 9], [1.7, 0.88, 0.34, 1.04, 8], [2.05, 0.8, 0.4, 0.96, 6]],
    K: { y0: 1.04, y1: 1.88, w0: 0.84, w1: 0.76, z: [-2.08, -2, 1.1, 1.72] },
    roda: [[0.78, 1.25, 0.32], [0.78, -1.3, 0.32]], lampu: [0.62, 0.72, 2, 0.24], rem: [0.72, 0.86, -2.12, 0.16], tengah: [-1, 0.2],
  },
};
/** Mobil utuh satu gabungan ringan dengan kaca gelap, warna badan mengikuti warna tiap benda. */
export function mobilRingkas(nama, lain = null) {
  const B = MOBIL[nama];
  return gabung(bodiMobil(B, '#ffffff', '#ffffff', { murah: true }), b(kacaKabin(B.K), '#18222c', 'kaca'), B.roda.flatMap(([x, z, r]) => kembar((s) => rodaMobil(r, 0.24, { murah: true }).translate(s * x, r, z))), lain);
}
export const KACA_GELAP = '#1a2530';
export { bola };
