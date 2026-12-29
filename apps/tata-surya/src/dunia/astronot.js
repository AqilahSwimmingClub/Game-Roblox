/** Baju astronot untuk 33 karakter, rover roda enam, dan hover-bike. Digambar oleh Rombongan yang sama dengan Ekspedisi. */
import * as THREE from 'three';
import { bagian, bola, kapsul, kotak, kotakHalus, satukan, tabung } from '../../../ekspedisi/src/dunia/alat.js';
import { BENTUK } from '../../../ekspedisi/src/dunia/karakter-bentuk.js';
import { BAHAN } from './bahan.js';
import { batang } from './bangunan.js';

const { PI, cos, sin, hypot } = Math;
const KAIN = 0xe9ecef;
const ABU = 0x8d979f;
const GELAP = 0x2c343d;
const HELM = { y: 1.53, r: 0.415 };
const BUKA = 1.18; // lebar kaca depan, radian dari arah hadap

/** Balik permukaan supaya terlihat dari dalam. */
function dalam(g) {
  for (const a of Object.values(g.attributes))
    for (let i = 0; i < a.count; i += 3)
      for (let k = 0; k < 3; k++) {
        const t = a.array[i * 3 + 3 + k];
        a.array[i * 3 + 3 + k] = a.array[i * 3 + 6 + k];
        a.array[i * 3 + 6 + k] = t;
      }
  for (let i = 0; i < g.attributes.normal.array.length; i++) g.attributes.normal.array[i] *= -1;
  return g;
}

function pakaian() {
  const badan = satukan([
    bagian(kotakHalus(0.52, 0.5, 0.36, 0.13), KAIN, { p: [0, 0.98, 0] }),
    bagian(kotakHalus(0.47, 0.2, 0.33, 0.08), KAIN, { p: [0, 0.69, 0] }),
    bagian(kotakHalus(0.5, 0.075, 0.35, 0.03), ABU, { p: [0, 0.775, 0] }),
    bagian(new THREE.TorusGeometry(0.215, 0.05, 8, 24), ABU, { p: [0, 1.22, 0], r: [PI / 2, 0, 0] }),
    // cangkang belakang helm, tetap menutupi rambut dari belakang
    bagian(new THREE.SphereGeometry(HELM.r + 0.012, 30, 14, 0, PI * 2, BUKA, PI - BUKA), 0xf5f7f8, { p: [0, HELM.y, 0], r: [PI / 2, 0, 0] }),
    // sisi dalam cangkang: dari depan, kepala tampak di dalam helm yang teduh
    dalam(bagian(new THREE.SphereGeometry(HELM.r - 0.004, 30, 12, 0, PI * 2, BUKA, PI - BUKA), 0x7f8fa3, { p: [0, HELM.y, 0], r: [PI / 2, 0, 0] })),
    // ransel oksigen
    bagian(kotakHalus(0.46, 0.56, 0.23, 0.07), 0xdde2e6, { p: [0, 1.02, -0.29] }),
    ...[-1, 1].map((s) => bagian(kapsul(0.055, 0.34, 4, 10), ABU, { p: [s * 0.13, 1.0, -0.42] })),
    bagian(kotakHalus(0.3, 0.1, 0.1, 0.03), GELAP, { p: [0, 1.27, -0.36] }),
    // panel dada dan selang
    bagian(kotakHalus(0.25, 0.17, 0.07, 0.025), 0xc6ced5, { p: [0, 1.0, 0.19] }),
    ...[0xe5484d, 0x3bc275, 0x3a9bf0].map((w, i) => bagian(bola(0.018, 7, 5), w, { p: [-0.07 + i * 0.05, 1.045, 0.228] })),
    bagian(kotak(0.16, 0.05, 0.01), 0x1d3346, { p: [0, 0.975, 0.228] }),
    ...[-1, 1].map((s) => bagian(new THREE.TorusGeometry(0.12, 0.02, 6, 14, PI), ABU, { p: [s * 0.19, 1.05, 0.17], r: [0, PI / 2, 0] })),
    ...[-1, 1].map((s) => bagian(tabung(0.06, 0.06, 0.05, 12), GELAP, { p: [s * (HELM.r + 0.02), HELM.y - 0.04, -0.03], r: [0, 0, PI / 2] })),
  ]);
  // bagian berwarna tim: bingkai kaca helm, garis helm, pundak, dan pita ransel
  const baju = satukan([
    bagian(new THREE.TorusGeometry(Math.sin(BUKA) * (HELM.r + 0.012), 0.028, 8, 34), 0xffffff, { p: [0, HELM.y, cos(BUKA) * HELM.r] }),
    bagian(new THREE.TorusGeometry(HELM.r + 0.013, 0.026, 6, 26, PI * 0.66), 0xffffff, { p: [0, HELM.y, 0], r: [0, PI / 2, 0] }),
    bagian(kotakHalus(0.475, 0.1, 0.24, 0.03), 0xffffff, { p: [0, 1.12, -0.29] }),
    bagian(kotak(0.05, 0.4, 0.012), 0xffffff, { p: [-0.18, 0.96, 0.183] }),
  ]);
  const lenganBaju = satukan([
    bagian(kapsul(0.098, 0.12, 5, 10), 0xffffff, { p: [0, -0.07, 0] }),
    // lengan bawah tetap abu muda walau dikalikan warna tim tipis
    bagian(kapsul(0.08, 0.13, 5, 10), 0xffffff, { p: [0, -0.26, 0.01] }),
    bagian(tabung(0.088, 0.088, 0.045, 12), 0x5d6770, { p: [0, -0.35, 0.012] }),
  ]);
  const kaki = satukan([
    bagian(kapsul(0.112, 0.17, 5, 10), KAIN, { p: [0, -0.13, 0] }),
    bagian(kapsul(0.1, 0.12, 5, 10), KAIN, { p: [0, -0.35, 0] }),
    bagian(new THREE.TorusGeometry(0.098, 0.03, 6, 16), 0xcfd6dc, { p: [0, -0.24, 0], r: [PI / 2, 0, 0] }),
    bagian(kotakHalus(0.21, 0.18, 0.34, 0.07), 0xb9c1c8, { p: [0, -0.53, 0.04] }),
    bagian(kotakHalus(0.22, 0.05, 0.35, 0.02), GELAP, { p: [0, -0.612, 0.04] }),
  ]);
  return { badan, baju, lenganBaju, kaki };
}

/** Rambut dan hijab dirapikan ke dalam helm: yang di luar ditekan ke dinding helm, yang menjuntai ke bawah leher disembunyikan di baju. */
function kedalamHelm(nama, geo) {
  if (nama === 'tangan') return geo;
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const c = geo.attributes.color;
  const pakai = [];
  const maks = HELM.r - 0.022;
  for (let i = 0; i < p.count; i += 3) if ([0, 1, 2].some((k) => p.getY(i + k) > 1.2)) pakai.push(i, i + 1, i + 2);
  const P = new Float32Array(pakai.length * 3);
  const N = new Float32Array(pakai.length * 3);
  const C = new Float32Array(pakai.length * 3);
  pakai.forEach((i, j) => {
    let [x, y, z] = [p.getX(i), Math.max(p.getY(i), 1.17) - HELM.y, p.getZ(i)];
    const d = hypot(x, y, z);
    if (d > maks) [x, y, z] = [(x * maks) / d, (y * maks) / d, (z * maks) / d];
    P.set([x, y + HELM.y, z], j * 3);
    N.set([n.getX(i), n.getY(i), n.getZ(i)], j * 3);
    C.set([c.getX(i), c.getY(i), c.getZ(i)], j * 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  return g;
}
const kilap = () => satukan([[0.45, 0.62, 0.2], [0.62, 0.3, 0.07]].map(([y, l, t]) => bagian(new THREE.SphereGeometry(HELM.r + 0.004, 14, 4, PI * 0.72 + (y - 0.45), l, 1.0 - t, t * 1.1), 0xffffff, { p: [0, HELM.y, 0] })));
const kaca = () => satukan([bagian(new THREE.SphereGeometry(HELM.r, 28, 10, 0, PI * 2, 0, BUKA), 0xbfe9ff, { p: [0, HELM.y, 0], r: [PI / 2, 0, 0] })]);

// ---------- kendaraan (depan = +z, tanah = y 0) ----------
const rodaGeo = () => satukan([
  bagian(tabung(0.44, 0.44, 0.36, 22), 0x3a424b, { r: [0, 0, PI / 2] }),
  ...[-0.12, 0.12].map((x) => bagian(new THREE.TorusGeometry(0.42, 0.055, 6, 22), 0x59636d, { p: [x, 0, 0], r: [0, PI / 2, 0] })),
  bagian(tabung(0.2, 0.2, 0.39, 14), 0xc9d1d8, { r: [0, 0, PI / 2] }),
  ...Array.from({ length: 12 }, (_, i) => bagian(kotak(0.37, 0.05, 0.075), 0x23292f, { p: [0, cos((i * PI) / 6) * 0.44, sin((i * PI) / 6) * 0.44], r: [(i * PI) / 6, 0, 0] })),
  ...Array.from({ length: 5 }, (_, i) => bagian(kotak(0.4, 0.05, 0.05), 0x1f252b, { p: [0, cos(i * 1.257) * 0.12, sin(i * 1.257) * 0.12] })),
]);
const roverCat = () => satukan([
  bagian(kotakHalus(1.55, 0.34, 2.9, 0.12), 0xf1f3f5, { p: [0, 0.86, 0] }),
  bagian(kotakHalus(1.4, 0.24, 0.8, 0.09), 0xf08a2c, { p: [0, 1.08, 1.02] }),
  bagian(kotakHalus(1.5, 0.42, 0.7, 0.1), 0xf1f3f5, { p: [0, 1.16, -1.08] }),
  ...[-1, 1].map((s) => bagian(kotakHalus(0.1, 0.2, 2.1, 0.04), 0xf08a2c, { p: [s * 0.76, 1.08, -0.05] })),
  ...[-0.36, 0.36].flatMap((x) => [bagian(kotakHalus(0.54, 0.14, 0.54, 0.05), 0x2f3943, { p: [x, 1.1, -0.18] }), bagian(kotakHalus(0.54, 0.62, 0.13, 0.05), 0x2f3943, { p: [x, 1.42, -0.5], r: [-0.12, 0, 0] })]),
]);
const roverLogam = () => satukan([
  ...[-1, 1].flatMap((s) => [batang([s * 0.92, 0.72, 1.12], [s * 0.86, 0.86, 0.1], 0.07, 0x9aa5af), batang([s * 0.92, 0.72, -1.12], [s * 0.86, 0.86, 0.1], 0.07, 0x9aa5af), ...[1.12, 0, -1.12].map((z) => batang([s * 0.6, 0.6, z], [s * 1.0, 0.44, z], 0.075, 0x6d7781)), batang([s * 0.7, 1.05, -0.8], [s * 0.7, 2.3, -0.8], 0.05, 0xc9d1d8)]),
  batang([-0.7, 2.3, -0.8], [0.7, 2.3, -0.8], 0.05, 0xc9d1d8),
  batang([0.55, 1.35, -1.2], [0.55, 2.55, -1.2], 0.035, 0xc9d1d8),
  bagian(new THREE.LatheGeometry(Array.from({ length: 7 }, (_, i) => new THREE.Vector2((i / 6) * 0.42, (i / 6) ** 2 * 0.17)), 22), 0xdfe5ea, { p: [0.55, 2.55, -1.2], r: [0.7, 0, 0] }),
  ...[-0.36, 0, 0.36].map((x) => bagian(tabung(0.13, 0.13, 0.62, 14), 0xe0a53a, { p: [x, 1.5, -1.12], r: [0, 0, 0] })),
  bagian(new THREE.TorusGeometry(0.17, 0.028, 6, 18), 0x222930, { p: [-0.36, 1.5, 0.35], r: [-0.55, 0, 0] }),
  batang([-0.36, 1.48, 0.38], [-0.36, 1.2, 0.62], 0.03, 0x5a646e),
  bagian(kotakHalus(1.75, 0.13, 0.13, 0.05), 0x5a646e, { p: [0, 0.78, 1.55] }),
]);
const roverPijar = () => satukan([...[-0.5, 0.5].map((x) => bagian(tabung(0.12, 0.12, 0.06, 14), 0xfff3cf, { p: [x, 1.05, 1.43], r: [PI / 2, 0, 0] })), ...[-0.55, 0.55].map((x) => bagian(kotak(0.24, 0.09, 0.04), 0xff4b3a, { p: [x, 0.98, -1.45] })), bagian(kotak(0.4, 0.2, 0.02), 0x5fe0ff, { p: [0.3, 1.28, 0.6], r: [-0.6, 0, 0] }), bagian(kotak(1.1, 0.04, 0.03), 0xfff3cf, { p: [0, 2.3, -0.74] })]);

const hoverCat = () => satukan([
  bagian(kapsul(0.29, 1.5, 6, 16), 0xf4f6f8, { p: [0, 0.72, 0.35], r: [PI / 2, 0, 0], s: [1, 0.72, 1] }),
  bagian(new THREE.ConeGeometry(0.3, 0.9, 18), 0x2368d8, { p: [0, 0.7, 1.72], r: [PI / 2, 0, 0], s: [1, 1, 0.62] }),
  ...[-1, 1].flatMap((s) => [bagian(kotakHalus(0.62, 0.09, 0.86, 0.035), 0x2368d8, { p: [s * 0.55, 0.58, 0.95], r: [0, s * -0.35, s * -0.18] }), bagian(kotakHalus(0.5, 0.08, 0.95, 0.03), 0xf4f6f8, { p: [s * 0.55, 0.6, -0.8], r: [0, s * 0.25, s * 0.22] })]),
  bagian(kotakHalus(0.36, 0.17, 0.95, 0.07), 0x28313a, { p: [0, 0.98, -0.42] }),
  bagian(kotakHalus(0.4, 0.3, 0.42, 0.09), 0x2368d8, { p: [0, 1.05, -1.0], r: [0.3, 0, 0] }),
]);
const hoverLogam = () => satukan([
  ...[-1, 1].flatMap((s) => [bagian(new THREE.CylinderGeometry(0.23, 0.18, 1.0, 20, 1, false), 0xaab5bf, { p: [s * 0.44, 0.58, -1.15], r: [PI / 2, 0, 0] }), bagian(new THREE.TorusGeometry(0.21, 0.04, 8, 22), 0x59636d, { p: [s * 0.44, 0.58, -1.66] }), bagian(tabung(0.24, 0.24, 0.16, 20), 0x7d8892, { p: [s * 0.72, 0.5, 0.95] }), batang([s * 0.05, 1.22, 0.3], [s * 0.36, 1.3, 0.12], 0.026, 0x2a3138)]),
  batang([0, 0.95, 0.5], [0, 1.24, 0.3], 0.045, 0x9aa5af),
  bagian(tabung(0.26, 0.3, 0.14, 20), 0x7d8892, { p: [0, 0.42, -0.35] }),
]);
const hoverPijar = () => satukan([
  ...[-1, 1].flatMap((s) => [bagian(tabung(0.17, 0.17, 0.03, 18), 0xaef4ff, { p: [s * 0.44, 0.58, -1.67], r: [PI / 2, 0, 0] }), bagian(new THREE.ConeGeometry(0.15, 0.85, 14, 1, true), (_x, _y, z) => new THREE.Color(0x2aa8ff).lerp(new THREE.Color(0xc8f8ff), Math.max(0, Math.min(1, (z + 2.5) / 0.85))), { p: [s * 0.44, 0.58, -2.1], r: [-PI / 2, 0, 0] }), bagian(tabung(0.2, 0.2, 0.02, 18), 0x39b9ff, { p: [s * 0.72, 0.41, 0.95] })]),
  bagian(tabung(0.24, 0.24, 0.02, 18), 0x39b9ff, { p: [0, 0.34, -0.35] }),
  bagian(kotak(0.34, 0.05, 0.05), 0xffffff, { p: [0, 0.76, 2.0] }),
  bagian(kotak(0.26, 0.13, 0.02), 0x5fe0ff, { p: [0, 1.16, 0.42], r: [-0.7, 0, 0] }),
]);
const hoverKaca = () => satukan([bagian(new THREE.SphereGeometry(0.42, 18, 8, 0, PI, 0.35, 1.0), 0x9fe4ff, { p: [0, 0.82, 0.55], s: [0.8, 1.25, 0.7] })]);

const RODA = [-1, 1].flatMap((s) => [1.12, 0, -1.12].map((z) => [s * 1.06, 0.44, z]));
const putih = new THREE.Color(0xc9d0d6);
export const GAYA = {
  jauhParkir: 95, // kendaraan kosong yang lebih jauh tidak digambar
  pakaian,
  tambah: { kacaHelm: { geo: kaca, mat: BAHAN.kaca, bayangan: false }, kilapHelm: { geo: kilap, mat: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false }), bayangan: false } },
  sarung: putih,
  tinggiNama: 2.4,
  ubah: (nama, geo) => (BENTUK[nama] ? kedalamHelm(nama, geo) : geo),
  wahana: {
    k: { jenis: 'rover', bentuk: { roverCat, roverLogam, roverPijar }, bahan: { roverCat: () => BAHAN.cat, roverLogam: () => BAHAN.logam, roverPijar: () => BAHAN.pijar }, ox: -0.36, oz: -0.2, pose: [-1.45, -1.45, -1.2, -1.2, 0.52], roda: { geo: rodaGeo, letak: RODA, r: 0.44 } },
    h: { jenis: 'hover', bentuk: { hoverCat, hoverLogam, hoverPijar, hoverKaca }, bahan: { hoverCat: () => BAHAN.cat, hoverLogam: () => BAHAN.logam, hoverPijar: () => BAHAN.pijar, hoverKaca: () => BAHAN.kaca }, ox: 0, oz: -0.5, pose: [-1.05, -1.05, -1.35, -1.35, 0.42, 0.32, 0.22], apung: true, melayang: 0.12 },
  },
};
