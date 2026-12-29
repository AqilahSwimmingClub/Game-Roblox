/**
 * Bentuk hewan. Satu jenis = satu geometri = satu kali gambar untuk seluruh kawanannya; kaki, sayap, leher, dan ekor digerakkan
 * di kartu grafis lewat atribut sendi. Semua menghadap +z, telapak kaki di y = 0 (hewan air dan terbang berpusat di 0).
 */
import * as THREE from 'three';
import * as alat from './alat.js';
import { derau } from './derau.js';

const { PI, sin, cos, min, max, abs } = Math;
const HITAM = 0x14181b;
const { bagian, kotak, satukan: gabung, waktu, warna } = alat;
/** Kehalusan bentuk: HP lemah memakai sisi lebih sedikit. */
let halus = 1;
const sisi = (n, min_) => max(min_, Math.round(n * halus));
const bola = (r, a = 12, b = 9) => alat.bola(r, sisi(a, 5), sisi(b, 4));
const tabung = (a, b, t, n = 8) => alat.tabung(a, b, t, sisi(n, 5));
const kapsul = (r, t, a = 5, b = 10) => alat.kapsul(r, t, sisi(a, 2), sisi(b, 6));
const gumpal = (r, d, k, s) => alat.gumpal(r, halus < 1 ? min(d, 2) : d, k, s);

// ---------- sendi ----------
export const KAKI = 1;
export const SAYAP = 2;
export const KEPALA = 3;
export const EKOR = 4;
/** Tempelkan sendi: jenis gerak, poros putar, besar ayunan, fase, dan bukaan rahang. */
function sendi(g, jenis = 0, poros = [0, 0, 0], besar = 0, fase = 0, rahang = 0) {
  const n = g.attributes.position.count;
  const p = new Float32Array(n * 3);
  const k = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    p.set(poros, i * 3);
    k.set([jenis, besar, fase, rahang], i * 4);
  }
  g.setAttribute('aPoros', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aGerak', new THREE.BufferAttribute(k, 4));
  return g;
}
const satukan = (daftar) => gabung(daftar.flat(4).map((g) => (g.attributes.aGerak ? g : sendi(g))));

/** Bahan bersama semua hewan. aHidup per ekor = (langkah, kuat ayunan, tunduk, buka mulut). */
export function bahanSatwa(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide, ...o });
  m.onBeforeCompile = (s) => {
    s.uniforms.uWaktu = waktu;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uWaktu; attribute vec3 aPoros; attribute vec4 aGerak; attribute vec4 aHidup;
        vec3 putarSendi(vec3 v) {
          float beda = instanceMatrix[3].x * .7 + instanceMatrix[3].z * .3;
          float s; vec3 q = v;
          if (aGerak.x < .5) return v;
          if (aGerak.x < 1.5) { s = sin(aHidup.x + aGerak.z) * aGerak.y * aHidup.y; q.yz = mat2(cos(s), sin(s), -sin(s), cos(s)) * v.yz; }
          else if (aGerak.x < 2.5) { s = (sin(aHidup.x + aGerak.z) + .15) * aGerak.y * aHidup.y; q.xy = mat2(cos(s), sin(s), -sin(s), cos(s)) * v.xy; }
          else if (aGerak.x < 3.5) { s = aGerak.y * aHidup.z + aGerak.w * aHidup.w + sin(uWaktu * 1.1 + beda) * .035; q.yz = mat2(cos(s), sin(s), -sin(s), cos(s)) * v.yz;
            float t = sin(uWaktu * .55 + beda) * .16 * (1. - aHidup.z); q.xz = mat2(cos(t), -sin(t), sin(t), cos(t)) * q.xz; }
          else { s = sin(uWaktu * 1.9 + beda + aGerak.z + aHidup.x * .5) * aGerak.y * clamp(length(v) * .8, 0., 1.6); q.xz = mat2(cos(s), -sin(s), sin(s), cos(s)) * v.xz; }
          return q;
        }`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = putarSendi(objectNormal);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = putarSendi(transformed - aPoros) + aPoros;');
  };
  m.customProgramCacheKey = () => 'satwa';
  return m;
}

// ---------- potongan ----------
const v3 = (a) => new THREE.Vector3(...a);
const TEGAK = new THREE.Vector3(0, 1, 0);
/** Batang meruncing dari a ke b dengan ujung bulat. */
function batang(a, b, r1, r2, w, n = 8) {
  const [A, B] = [v3(a), v3(b)];
  const arah = B.clone().sub(A);
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(TEGAK, arah.clone().normalize()));
  return [bagian(tabung(r2, r1, arah.length(), n), w, { p: A.add(B).multiplyScalar(0.5).toArray(), r: [e.x, e.y, e.z] }), bagian(bola(r2, n, 5), w, { p: b })];
}
const semua = (daftar, ...s) => daftar.flat(4).map((g) => sendi(g, ...s));
/** Punggung lebih gelap, perut lebih terang, dengan corak halus. */
const kulit = (atas, perut, y0, y1, corak = 0.14) => (x, y, z) => {
  const t = min(1, max(0, (y - y0) / (y1 - y0)));
  return warna(perut).lerp(warna(atas), t * t * (3 - 2 * t)).multiplyScalar(1 - corak / 2 + derau(x * 6 + 31, z * 6 + y * 5 + 17) * corak);
};
const mata = (x, y, z, r = 0.04) => [-1, 1].flatMap((s) => [bagian(bola(r, 7, 6), HITAM, { p: [s * x, y, z] }), bagian(bola(r * 0.36, 5, 4), 0xffffff, { p: [s * (x + r * 0.55), y + r * 0.45, z + r * 0.55] })]);
/** Empat kaki: paha, betis, telapak; melangkah silang seperti hewan sungguhan. */
function kaki4({ x, zd, zb, y, r, w, telapak = 0x3b2f28, ayun = 0.5, lebar = 1 }) {
  return [[-1, zd, 0], [1, zd, PI], [-1, zb, PI], [1, zb, 0]].map(([s, z, f]) =>
    semua([bagian(bola(r * 1.75, 9, 7), w, { p: [s * x * 0.9, y, z], s: [0.8, 1.25, 1.1] }), batang([s * x, y, z], [s * x, y * 0.45, z + (z > 0 ? 0.03 : -0.05) * y], r * 1.25, r * 0.85, w), batang([s * x, y * 0.45, z + (z > 0 ? 0.03 : -0.05) * y], [s * x, y * 0.08, z], r * 0.85, r * 0.75 * lebar, w), bagian(tabung(r * 0.85 * lebar, r * 1.05 * lebar, y * 0.12, 8), telapak, { p: [s * x, y * 0.06, z + r * 0.15] })], KAKI, [s * x, y, z], ayun, f),
  );
}
const kerucut = (r, t, w, o, n = 7) => bagian(new THREE.ConeGeometry(r, t, n), w, o);

// ---------- hewan darat ----------
function rusa() {
  const w = kulit(0xa8693a, 0xe9d3b0, 0.72, 1.02);
  const tutul = (x, y, z) => (y > 1.0 && derau(x * 11 + 40, z * 11 + 40) > 0.72 ? warna(0xf6e6cc) : w(x, y, z));
  const P = [0, 1.08, 0.46];
  const tanduk = [-1, 1].flatMap((s) => [batang([s * 0.07, 1.78, 0.74], [s * 0.24, 2.08, 0.66], 0.026, 0.018, 0x6e4d30, 5), batang([s * 0.24, 2.08, 0.66], [s * 0.2, 2.34, 0.78], 0.018, 0.01, 0x6e4d30, 5), batang([s * 0.15, 1.94, 0.7], [s * 0.18, 2.1, 0.86], 0.016, 0.008, 0x6e4d30, 5)]);
  return satukan([
    bagian(alat.bola(0.29, 22, 14), tutul, { p: [0, 1, 0], s: [0.84, 1, 2.15] }),
    bagian(bola(0.25, 11, 8), tutul, { p: [0, 1, -0.36], s: [0.9, 1.02, 1] }),
    semua([batang([0, 1.06, 0.42], [0, 1.58, 0.72], 0.17, 0.1, w), bagian(bola(0.145, 12, 9), w, { p: [0, 1.66, 0.8], s: [0.85, 0.95, 1.15] }), bagian(kapsul(0.075, 0.14, 4, 8), 0xc08a58, { p: [0, 1.6, 0.98], r: [PI / 2 + 0.25, 0, 0] }), bagian(bola(0.038, 7, 6), HITAM, { p: [0, 1.6, 1.12] }), mata(0.105, 1.7, 0.88, 0.032), tanduk, [-1, 1].map((s) => bagian(bola(0.1, 8, 6), 0xb77b4b, { p: [s * 0.2, 1.74, 0.72], s: [1.25, 0.45, 0.6], r: [0, 0, s * 0.35] }))], KEPALA, P, 1.35),
    semua([kerucut(0.07, 0.22, 0xf7efe2, { p: [0, 1.08, -0.68], r: [-2.2, 0, 0] })], EKOR, [0, 1.12, -0.6], 0.6),
    kaki4({ x: 0.15, zd: 0.38, zb: -0.4, y: 0.88, r: 0.058, w, ayun: 0.62 }),
  ]);
}
function kambing() {
  const w = kulit(0xf3eee4, 0xd8cdb9, 0.4, 0.75, 0.1);
  const belang = (x, y, z) => (derau(x * 2 + 60, z * 2.4 + 60) > 0.6 ? warna(0x8a5a3a) : w(x, y, z));
  return satukan([
    bagian(alat.bola(0.27, 20, 13), belang, { p: [0, 0.68, -0.02], s: [0.95, 0.98, 1.85] }),
    semua([batang([0, 0.74, 0.32], [0, 1, 0.5], 0.14, 0.1, w), bagian(bola(0.13, 11, 8), 0x8a5a3a, { p: [0, 1.06, 0.58], s: [0.85, 0.95, 1.2] }), bagian(kapsul(0.066, 0.1, 4, 8), 0xe6d8c4, { p: [0, 1, 0.72], r: [PI / 2 + 0.2, 0, 0] }), kerucut(0.035, 0.18, 0xcfc4b0, { p: [0, 0.86, 0.72], r: [PI, 0, 0] }), mata(0.098, 1.1, 0.64, 0.028), [-1, 1].flatMap((s) => [batang([s * 0.05, 1.15, 0.54], [s * 0.09, 1.32, 0.42], 0.026, 0.01, 0x5a4a3a, 6), bagian(bola(0.08, 7, 5), 0x7a4e32, { p: [s * 0.17, 1.05, 0.54], s: [1.2, 0.35, 0.6], r: [0, 0, s * -0.5] })])], KEPALA, [0, 0.76, 0.34], 1.2),
    semua([kerucut(0.05, 0.16, 0xffffff, { p: [0, 0.86, -0.48], r: [-0.7, 0, 0] })], EKOR, [0, 0.8, -0.44], 0.9),
    kaki4({ x: 0.13, zd: 0.27, zb: -0.28, y: 0.54, r: 0.046, w, ayun: 0.6 }),
  ]);
}
function harimau() {
  const dasar = kulit(0xf08a24, 0xfff3e0, 0.5, 0.72, 0.08);
  const w = (x, y, z) => (y > 0.5 && sin(z * 17 + sin(y * 9) * 1.4 + abs(x) * 5) > 0.55 ? warna(0x2a1a12) : dasar(x, y, z));
  const lk = (x, y, z) => (y > 0.25 && sin(y * 24) > 0.72 ? warna(0x2a1a12) : dasar(x, y + 0.2, z));
  const loreng = (x, y, z) => (y > 1 && sin(x * 34) > 0.5 ? warna(0x2a1a12) : dasar(x, y - 0.25, z));
  const ekor = [];
  for (let i = 0; i < 6; i++) ekor.push(batang([0, 0.78 - i * 0.05 + (i > 3 ? (i - 3) * 0.09 : 0), -0.66 - i * 0.15], [0, 0.78 - (i + 1) * 0.05 + (i > 2 ? (i - 2) * 0.09 : 0), -0.81 - i * 0.15], 0.045, 0.043, i % 2 ? 0x2a1a12 : 0xf08a24, 7));
  return satukan([
    bagian(alat.bola(0.29, 34, 16), w, { p: [0, 0.75, -0.02], s: [0.84, 0.97, 2.45] }),
    bagian(bola(0.27, 14, 10), w, { p: [0, 0.74, -0.42], s: [0.92, 1, 1] }),
    bagian(bola(0.29, 14, 10), w, { p: [0, 0.76, 0.42], s: [0.95, 1.02, 1.05] }),
    semua([batang([0, 0.82, 0.5], [0, 0.96, 0.76], 0.2, 0.18, w), bagian(bola(0.235, 18, 14), loreng, { p: [0, 1.02, 0.86], s: [1, 0.92, 0.95] }), [-1, 1].flatMap((s) => [bagian(bola(0.095, 9, 7), 0xffffff, { p: [s * 0.07, 0.94, 1.05] }), bagian(bola(0.075, 8, 6), 0x2a1a12, { p: [s * 0.17, 1.22, 0.82], s: [1, 1, 0.5] }), bagian(bola(0.045, 7, 5), 0xffe3c2, { p: [s * 0.17, 1.215, 0.855], s: [1, 1, 0.5] })]), bagian(bola(0.045, 7, 6), 0xd9707a, { p: [0, 1, 1.12], s: [1.2, 0.8, 0.8] }), mata(0.1, 1.08, 1.045, 0.036)], KEPALA, [0, 0.84, 0.52], 0.7, 0, 0),
    semua([bagian(kapsul(0.07, 0.05, 4, 7), 0xffffff, { p: [0, 0.87, 1.02], r: [PI / 2, 0, 0] })], KEPALA, [0, 0.9, 0.86], 0.7, 0, 0.7),
    semua(ekor, EKOR, [0, 0.8, -0.62], 0.4),
    kaki4({ x: 0.17, zd: 0.42, zb: -0.46, y: 0.6, r: 0.078, w: lk, telapak: 0xffe8cf, ayun: 0.52, lebar: 1.15 }),
  ]);
}
function gajah() {
  const w = kulit(0x7f8b94, 0x99a4ab, 0.8, 2.6, 0.16);
  const belalai = [[0, 2.35, 1.95], [0, 1.95, 2.25], [0, 1.45, 2.34], [0, 0.95, 2.3], [0, 0.55, 2.42]];
  const kuping = (s) => bagian(new THREE.CircleGeometry(0.72, 14), (x) => warna(abs(x) > 1.0 ? 0x74808a : 0xb79a97), { p: [s * 0.98, 2.42, 1.22], r: [0, s * 0.85, s * 0.12], s: [0.85, 1.05, 1] });
  return satukan([
    bagian(gumpal(1.08, 3, 0.08, 4), w, { p: [0, 2.02, -0.1], s: [0.92, 0.98, 1.38] }),
    semua([bagian(gumpal(0.66, 3, 0.06, 7), w, { p: [0, 2.52, 1.5], s: [0.95, 1.05, 0.95] }), belalai.slice(1).map((b, i) => batang(belalai[i], b, 0.25 - i * 0.045, 0.205 - i * 0.045, w, 10)), [-1, 1].flatMap((s) => [kuping(s), batang([s * 0.27, 2.12, 1.92], [s * 0.34, 1.72, 2.3], 0.085, 0.07, 0xfff6e0, 8), batang([s * 0.34, 1.72, 2.3], [s * 0.3, 1.72, 2.68], 0.07, 0.025, 0xfff6e0, 8)]), mata(0.5, 2.62, 1.92, 0.06)], KEPALA, [0, 2.3, 0.95], 0.28, 0, -0.55),
    semua([batang([0, 2.2, -1.52], [0, 1.25, -1.72], 0.07, 0.035, w), bagian(bola(0.09, 7, 6), 0x3d444a, { p: [0, 1.15, -1.73], s: [0.7, 1.6, 0.7] })], EKOR, [0, 2.2, -1.5], 0.35),
    kaki4({ x: 0.55, zd: 0.78, zb: -0.92, y: 1.5, r: 0.23, w, telapak: 0xd9cfbf, ayun: 0.34, lebar: 1.12 }),
  ]);
}
function monyet() {
  const bulu = kulit(0x7b5233, 0x9c6f49, 0.1, 0.6, 0.18);
  const ekor = [];
  const T = Array.from({ length: 8 }, (_, i) => [0, 0.3 + i * 0.09 + sin(i * 0.7) * 0.05, -0.2 - sin(i * 0.5) * 0.22]);
  T.slice(1).forEach((b, i) => ekor.push(batang(T[i], b, 0.026, 0.024, bulu, 6)));
  return satukan([
    bagian(kapsul(0.13, 0.2, 5, 10), bulu, { p: [0, 0.42, -0.02], r: [0.5, 0, 0] }),
    bagian(bola(0.11, 9, 7), 0xe4c39d, { p: [0, 0.42, 0.06], s: [0.8, 1.2, 0.7] }),
    semua([bagian(bola(0.165, 14, 11), bulu, { p: [0, 0.72, 0.1] }), bagian(bola(0.125, 12, 9), 0xf0cfa9, { p: [0, 0.695, 0.2], s: [1, 0.95, 0.7] }), bagian(bola(0.066, 9, 7), 0xf7ddbd, { p: [0, 0.655, 0.27], s: [1.2, 0.8, 0.8] }), [-1, 1].map((s) => bagian(bola(0.065, 9, 7), 0xf0cfa9, { p: [s * 0.17, 0.73, 0.09], s: [0.5, 1, 1] })), mata(0.05, 0.735, 0.278, 0.022)], KEPALA, [0, 0.58, 0.05], 0.5),
    semua(ekor, EKOR, [0, 0.32, -0.16], 0.5),
    [[-1, 0], [1, PI]].map(([s, f]) => [semua([batang([s * 0.12, 0.52, 0.06], [s * 0.2, 0.3, 0.16], 0.045, 0.036, bulu), batang([s * 0.2, 0.3, 0.16], [s * 0.17, 0.06, 0.24], 0.036, 0.04, bulu), bagian(bola(0.05, 7, 5), 0xf0cfa9, { p: [s * 0.17, 0.05, 0.26] })], KAKI, [s * 0.12, 0.52, 0.06], 0.8, f), semua([batang([s * 0.1, 0.32, -0.08], [s * 0.18, 0.2, 0.06], 0.06, 0.042, bulu), batang([s * 0.18, 0.2, 0.06], [s * 0.14, 0.04, -0.04], 0.042, 0.036, bulu), bagian(bola(0.055, 7, 5), 0xf0cfa9, { p: [s * 0.14, 0.035, 0], s: [1, 0.6, 1.5] })], KAKI, [s * 0.1, 0.32, -0.08], 0.8, f + PI)]),
  ]);
}
function ayam() {
  const w = kulit(0xb5452a, 0xe08a3c, 0.2, 0.42, 0.16);
  return satukan([
    bagian(gumpal(0.17, 2, 0.08, 2), w, { p: [0, 0.32, 0], s: [0.85, 0.92, 1.2] }),
    [-1, 1].map((s) => bagian(bola(0.11, 9, 7), 0x8f3520, { p: [s * 0.13, 0.34, -0.02], s: [0.35, 0.8, 1.2] })),
    semua([batang([0, 0.38, 0.12], [0, 0.55, 0.19], 0.08, 0.055, 0xf0a63f), bagian(bola(0.075, 10, 8), 0xf0a63f, { p: [0, 0.58, 0.2] }), kerucut(0.028, 0.08, 0xffc83a, { p: [0, 0.575, 0.3], r: [PI / 2, 0, 0] }), [0, 1, 2].map((i) => bagian(bola(0.03, 6, 5), 0xe02b2b, { p: [0, 0.665 - i * 0.008, 0.235 - i * 0.042], s: [0.5, 1.2, 1] })), bagian(bola(0.024, 6, 5), 0xe02b2b, { p: [0, 0.525, 0.265], s: [0.6, 1.3, 0.8] }), mata(0.06, 0.6, 0.235, 0.015)], KEPALA, [0, 0.4, 0.12], 1.5),
    semua([-2, -1, 0, 1, 2].map((i) => batang([0, 0.38, -0.16], [i * 0.035, 0.6 - abs(i) * 0.05, -0.34 - abs(i) * 0.02], 0.035, 0.022, i % 2 ? 0x1f4a3f : 0x173630, 5)), EKOR, [0, 0.38, -0.16], 0.12),
    [[-1, 0], [1, PI]].map(([s, f]) => semua([batang([s * 0.06, 0.2, 0], [s * 0.06, 0.02, 0.01], 0.017, 0.014, 0xf2b233, 5), [-0.5, 0, 0.5].map((a) => batang([s * 0.06, 0.012, 0.01], [s * 0.06 + sin(a) * 0.07, 0.01, 0.01 + cos(a) * 0.07], 0.012, 0.008, 0xf2b233, 4))], KAKI, [s * 0.06, 0.22, 0], 0.8, f)),
  ]);
}
/** Kadal besar bersisik: komodo dan buaya. */
function melata({ atas, perut, lebar = 1, moncong, duri, taring }) {
  const w = kulit(atas, perut, 0.12, 0.36, 0.3);
  const ekor = [];
  for (let i = 0; i < 6; i++) ekor.push(semua([batang([0, 0.33 - i * 0.03, -0.78 - i * 0.27], [0, 0.3 - i * 0.03, -1.05 - i * 0.27], 0.2 - i * 0.03, 0.17 - i * 0.03, w, 9), duri ? [-0.09, 0.05].map((z) => kerucut(0.05, 0.13, atas, { p: [0, 0.5 - i * 0.058, -0.9 - i * 0.27 + z] }, 4)) : []], EKOR, [0, 0.3, -0.75], 0.17, -i * 0.1));
  const sisik = duri ? Array.from({ length: 12 }, (_, i) => [-1, 1].map((s) => kerucut(0.05, 0.11, atas, { p: [s * 0.1, 0.58 - abs(i - 5) * 0.007, 0.55 - i * 0.12] }, 4))) : [];
  const kaki = [[-1, 0.48, 0], [1, 0.48, PI], [-1, -0.52, PI], [1, -0.52, 0]].map(([s, z, f]) => semua([batang([s * 0.2 * lebar, 0.34, z], [s * 0.46 * lebar, 0.3, z + 0.03], 0.1, 0.075, w), batang([s * 0.46 * lebar, 0.3, z + 0.03], [s * 0.5 * lebar, 0.05, z + 0.06], 0.075, 0.06, w), [-0.6, 0, 0.6].map((a) => batang([s * 0.5 * lebar, 0.04, z + 0.06], [s * 0.5 * lebar + sin(a) * 0.15, 0.02, z + 0.06 + cos(a) * 0.15], 0.035, 0.012, w, 5))], KAKI, [s * 0.2 * lebar, 0.34, z], 0.55, f));
  return satukan([
    bagian(kapsul(0.27, 1, 6, 14), w, { p: [0, 0.36, 0], r: [PI / 2, 0, 0], s: [1.05 * lebar, 1, 0.82] }),
    semua([batang([0, 0.4, 0.6], [0, 0.46, 0.98], 0.21, 0.17, w, 10), bagian(bola(0.19, 12, 9), w, { p: [0, 0.48, 1.06], s: [1, 0.82, 1.2] }), bagian(kapsul(0.12, moncong, 5, 10), w, { p: [0, 0.47, 1.2 + moncong / 2], r: [PI / 2, 0, 0], s: [1.15, 1, 0.55] }), mata(0.13, 0.62, 1.1, 0.036), [-1, 1].map((s) => bagian(bola(0.06, 7, 6), atas, { p: [s * 0.12, 0.61, 1.08] })), taring ? Array.from({ length: 6 }, (_, i) => [-1, 1].map((s) => kerucut(0.016, 0.06, 0xffffff, { p: [s * 0.115, 0.42, 1.24 + i * moncong * 0.18], r: [PI, 0, 0] }, 4))) : []], KEPALA, [0, 0.42, 0.62], 0.22, 0, -0.16),
    semua([bagian(kapsul(0.11, moncong, 4, 9), perut, { p: [0, 0.39, 1.17 + moncong / 2], r: [PI / 2, 0, 0], s: [1.1, 1, 0.35] }), taring ? [] : batang([0, 0.41, 1.3 + moncong], [0, 0.4, 1.5 + moncong], 0.012, 0.006, 0xe25d6b, 4)], KEPALA, [0, 0.42, 0.98], 0.22, 0, 0.42),
    ekor, sisik, kaki,
  ]);
}
const komodo = () => melata({ atas: 0x5b5340, perut: 0x9b8a63, moncong: 0.18, duri: false });
const buaya = () => melata({ atas: 0x3f5a35, perut: 0xc9c48a, lebar: 1.12, moncong: 0.52, duri: true, taring: true });
function kepiting() {
  const m = 0xe8502f;
  return satukan([
    bagian(bola(0.17, 14, 9), kulit(m, 0xffc79a, 0.1, 0.2, 0.12), { p: [0, 0.17, 0], s: [1.35, 0.6, 1] }),
    [-1, 1].flatMap((s) => [batang([s * 0.07, 0.24, 0.12], [s * 0.08, 0.35, 0.14], 0.014, 0.012, m, 5), bagian(bola(0.034, 7, 6), HITAM, { p: [s * 0.08, 0.37, 0.145] }), semua([batang([s * 0.19, 0.17, 0.08], [s * 0.3, 0.2, 0.22], 0.034, 0.036, m, 6), bagian(bola(0.085, 9, 7), 0xf26a3f, { p: [s * 0.3, 0.22, 0.3], s: [0.75, 0.7, 1.1] }), kerucut(0.035, 0.13, 0xffd9b8, { p: [s * 0.33, 0.23, 0.41], r: [PI / 2, 0, 0] }, 5), kerucut(0.028, 0.11, 0xffd9b8, { p: [s * 0.265, 0.22, 0.4], r: [PI / 2, 0, 0] }, 5)], KEPALA, [s * 0.19, 0.17, 0.08], -0.7), [0, 1, 2].map((i) => semua([batang([s * 0.18, 0.16, 0.04 - i * 0.07], [s * 0.34, 0.2, 0.05 - i * 0.1], 0.02, 0.016, m, 5), batang([s * 0.34, 0.2, 0.05 - i * 0.1], [s * 0.42, 0.01, 0.05 - i * 0.12], 0.016, 0.006, m, 5)], KAKI, [s * 0.18, 0.16, 0.04 - i * 0.07], 0.55, i * 2 + (s > 0 ? PI : 0)))]),
  ]);
}

// ---------- dinosaurus ----------
/** Pemakan daging berkaki dua; ukuran asli ± 2,2 m di pinggul, dipakai T-Rex dan (diperkecil) raptor. */
function karnivor({ atas, perut, garis, lengan = 1, kepala = 1 }) {
  const dasar = kulit(atas, perut, 1.5, 2.5, 0.24);
  const w = (x, y, z) => (y > 2.15 && sin(z * 6.5 + sin(x * 5)) > 0.62 ? warna(garis) : dasar(x, y, z));
  const ekor = [];
  const E = Array.from({ length: 8 }, (_, i) => [0, 2.28 + i * 0.035, -0.9 - i * 0.45]);
  E.slice(1).forEach((b, i) => ekor.push(semua(batang(E[i], b, 0.52 - i * 0.066, 0.455 - i * 0.066, w, 11), EKOR, [0, 2.3, -0.8], 0.1, -i * 0.08)));
  const K = [0, 3.28, 1.62]; // engsel rahang
  const k = kepala;
  const z = (v) => 1.62 + v * k;
  const y = (v) => 3.28 + v * k;
  return satukan([
    bagian(gumpal(0.82, 3, 0.07, 9), w, { p: [0, 2.3, -0.2], s: [0.8, 0.88, 1.35] }),
    bagian(gumpal(0.62, 3, 0.06, 5), w, { p: [0, 2.52, 0.72], s: [0.84, 0.94, 1.05] }),
    batang([0, 2.6, 0.95], [0, 3.2, 1.5], 0.44, 0.34, w, 12),
    semua([bagian(gumpal(0.42 * k, 3, 0.06, 3), w, { p: [0, y(0.12), z(0.14)], s: [0.86, 0.86, 1.1] }), bagian(kapsul(0.27 * k, 0.52 * k, 6, 12), w, { p: [0, y(0.1), z(0.68)], r: [PI / 2, 0, 0], s: [0.92, 1, 0.82] }), mata(0.31 * k, y(0.27), z(0.34), 0.062 * k), [-1, 1].flatMap((s) => [bagian(bola(0.1 * k, 8, 6), atas, { p: [s * 0.27 * k, y(0.38), z(0.3)], s: [0.8, 0.6, 1.5] }), bagian(bola(0.03 * k, 6, 5), HITAM, { p: [s * 0.11 * k, y(0.24), z(1.12)] }), Array.from({ length: 8 }, (_, i) => kerucut(0.032 * k, 0.13 * k, 0xfffbe8, { p: [s * (0.215 - i * 0.008) * k, y(-0.08), z(0.4 + i * 0.085)], r: [PI, 0, 0] }, 5))])], KEPALA, K, 0.3, 0, -0.3),
    semua([bagian(bola(0.27 * k, 11, 8), w, { p: [0, y(-0.1), z(0.14)], s: [0.95, 0.75, 1.15] }), bagian(kapsul(0.22 * k, 0.56 * k, 5, 11), (x, yy) => warna(yy > y(-0.12) ? 0xb0434a : perut), { p: [0, y(-0.17), z(0.6)], r: [PI / 2, 0, 0], s: [0.9, 1, 0.45] }), [-1, 1].map((s) => Array.from({ length: 7 }, (_, i) => kerucut(0.026 * k, 0.1 * k, 0xfffbe8, { p: [s * (0.17 - i * 0.006) * k, y(-0.06), z(0.42 + i * 0.085)] }, 5)))], KEPALA, K, 0.3, 0, 0.55),
    [-1, 1].map((s) => semua([batang([s * 0.42, 2.45, 0.98], [s * 0.5, 2.45 - 0.33 * lengan, 1.16], 0.1, 0.075, w), batang([s * 0.5, 2.45 - 0.33 * lengan, 1.16], [s * 0.44, 2.45 - 0.42 * lengan, 1.16 + 0.26 * lengan], 0.07, 0.05, w), [-0.05, 0.05].map((a) => kerucut(0.03, 0.13, 0x2a241f, { p: [s * 0.44 + a, 2.45 - 0.45 * lengan, 1.22 + 0.28 * lengan], r: [PI / 2 + 0.6, 0, 0] }, 5))], KAKI, [s * 0.42, 2.45, 0.98], 0.18, s > 0 ? PI : 0)),
    [[-1, 0], [1, PI]].map(([s, f]) => semua([bagian(gumpal(0.46, 2, 0.05, 6), w, { p: [s * 0.5, 2, -0.16], s: [0.66, 1.25, 0.98] }), batang([s * 0.52, 1.8, -0.1], [s * 0.54, 1.12, 0.22], 0.33, 0.2, w, 10), batang([s * 0.54, 1.12, 0.22], [s * 0.54, 0.42, -0.2], 0.2, 0.125, w, 9), batang([s * 0.54, 0.42, -0.2], [s * 0.54, 0.12, 0.06], 0.13, 0.15, w, 9), [-0.45, 0, 0.45].map((a) => [batang([s * 0.54, 0.11, 0.06], [s * 0.54 + sin(a) * 0.38, 0.08, 0.06 + cos(a) * 0.42], 0.12, 0.075, w, 7), kerucut(0.06, 0.2, 0x2a241f, { p: [s * 0.54 + sin(a) * 0.45, 0.07, 0.06 + cos(a) * 0.52], r: [PI / 2, 0, -a] }, 6)])], KAKI, [s * 0.5, 2.05, -0.12], 0.42, f)),
    ekor,
  ]);
}
const trex = () => karnivor({ atas: 0x6d5433, perut: 0xd9bf8c, garis: 0x3c2b1d });
const raptor = () => karnivor({ atas: 0x2f7d73, perut: 0xf0dfae, garis: 0xf08a2c, lengan: 1.7, kepala: 0.88 });
function brakio() {
  const w = kulit(0x5f8f86, 0xd2dcb4, 2.1, 4.2, 0.2);
  const L = [[0, 4.3, 1.5], [0, 5.5, 2.5], [0, 6.9, 3.15], [0, 8.2, 3.6], [0, 9.15, 4.05]];
  const E = Array.from({ length: 8 }, (_, i) => [0, 3.65 - i * 0.24 + i * i * 0.012, -1.7 - i * 0.72]);
  const P = [0, 4.2, 1.35];
  return satukan([
    bagian(gumpal(1.75, 3, 0.07, 8), w, { p: [0, 3.7, 0], s: [0.86, 0.9, 1.32] }),
    semua([L.slice(1).map((b, i) => batang(L[i], b, 0.86 - i * 0.16, 0.7 - i * 0.16, w, 12)), bagian(gumpal(0.4, 3, 0.05, 2), w, { p: [0, 9.3, 4.2], s: [0.9, 0.92, 1.05] }), bagian(kapsul(0.24, 0.3, 5, 11), w, { p: [0, 9.18, 4.66], r: [PI / 2 + 0.12, 0, 0], s: [1.1, 1, 0.8] }), bagian(bola(0.2, 10, 8), 0x4d7c74, { p: [0, 9.6, 4.28], s: [0.7, 0.8, 1.2] }), mata(0.33, 9.4, 4.36, 0.075), [-1, 1].map((s) => bagian(bola(0.035, 6, 5), HITAM, { p: [s * 0.09, 9.33, 4.92] }))], KEPALA, P, 0.42),
    E.slice(1).map((b, i) => semua(batang(E[i], b, 0.8 - i * 0.1, 0.7 - i * 0.1, w, 11), EKOR, [0, 3.6, -1.6], 0.08, -i * 0.08)),
    kaki4({ x: 0.92, zd: 1.15, zb: -1.2, y: 2.9, r: 0.4, w, telapak: 0xe5dcc0, ayun: 0.28, lebar: 1.1 }),
  ]);
}
function triseratops() {
  const w = kulit(0xb0713c, 0xead2a2, 0.8, 1.9, 0.22);
  const P = [0, 1.75, 1.05];
  const perisai = (x, y) => warna(derau(x * 5 + 8, y * 5 + 3) > 0.55 ? 0xe58a3e : 0xc2683a);
  return satukan([
    bagian(gumpal(0.95, 3, 0.07, 5), w, { p: [0, 1.62, -0.1], s: [0.9, 0.88, 1.42] }),
    semua([bagian(gumpal(0.55, 3, 0.06, 2), w, { p: [0, 1.68, 1.42], s: [0.88, 0.85, 1.1] }), bagian(new THREE.SphereGeometry(0.98, 18, 8, 0, PI * 2, 0, 0.95), perisai, { p: [0, 1.88, 1.42], r: [-1.05, 0, 0], s: [1.02, 0.5, 1] }), Array.from({ length: 9 }, (_, i) => { const a = -1.35 + i * 0.3375; return kerucut(0.08, 0.24, 0xf7ecd0, { p: [sin(a) * 0.84, 2.14 + cos(a) * 0.68, 1.12 - cos(a) * 0.12], r: [-0.25, 0, -a] }, 6); }), [-1, 1].map((s) => [batang([s * 0.24, 2.02, 1.68], [s * 0.34, 2.46, 2.2], 0.1, 0.06, 0xf7ecd0, 9), batang([s * 0.34, 2.46, 2.2], [s * 0.34, 2.6, 2.62], 0.06, 0.014, 0xf7ecd0, 9)]), batang([0, 1.72, 2.02], [0, 1.98, 2.24], 0.09, 0.025, 0xf7ecd0, 8), bagian(kapsul(0.24, 0.24, 5, 11), w, { p: [0, 1.5, 1.95], r: [PI / 2 + 0.25, 0, 0], s: [0.9, 1, 1] }), kerucut(0.17, 0.34, 0x5a4632, { p: [0, 1.36, 2.22], r: [2.35, 0, 0] }, 8), mata(0.4, 1.86, 1.72, 0.055)], KEPALA, P, 0.34),
    Array.from({ length: 5 }, (_, i) => semua(batang([0, 1.62 - i * 0.12, -1.28 - i * 0.3], [0, 1.5 - i * 0.12, -1.58 - i * 0.3], 0.46 - i * 0.08, 0.38 - i * 0.08, w, 10), EKOR, [0, 1.6, -1.2], 0.12, -i * 0.1)),
    kaki4({ x: 0.52, zd: 0.72, zb: -0.82, y: 1.2, r: 0.2, w, telapak: 0x6b5236, ayun: 0.36, lebar: 1.12 }),
  ]);
}
/** Selaput sayap segitiga dari badan; `t` = titik [x,z] tepi belakang dari pangkal ke ujung. */
function selaput(depan, belakang, w, y = 0) {
  const v = [];
  for (let i = 0; i < depan.length - 1; i++) {
    const [a, b, c, d] = [depan[i], depan[i + 1], belakang[i], belakang[i + 1]].map(([x, z]) => [x, y, z]);
    // sisi atas selalu menghadap ke atas, di sayap kiri maupun kanan
    const atas = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
    v.push(...(atas ? [a, b, c, b, d, c] : [a, c, b, b, c, d]).flat());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  g.computeVertexNormals();
  for (let i = 0; i < g.attributes.normal.count; i++) g.attributes.normal.setXYZ(i, 0, 1, 0);
  return bagian(g, w);
}
const kepak = (isi, x, y, z, besar) => [-1, 1].map((s) => semua(isi(s), SAYAP, [s * x, y, z], s * besar));
function pteranodon() {
  const w = kulit(0x9a5b3c, 0xf0d5ab, -0.12, 0.18, 0.16);
  return satukan([
    bagian(kapsul(0.24, 0.62, 5, 11), w, { r: [PI / 2, 0, 0], s: [0.9, 1, 0.9] }),
    batang([0, 0.06, 0.45], [0, 0.3, 0.92], 0.15, 0.11, w), bagian(bola(0.17, 11, 8), w, { p: [0, 0.34, 1], s: [0.85, 0.95, 1.2] }), kerucut(0.1, 0.95, 0xe7b04a, { p: [0, 0.29, 1.56], r: [PI / 2 + 0.08, 0, 0], s: [0.7, 1, 1] }, 8), kerucut(0.09, 0.85, 0xd1452f, { p: [0, 0.56, 0.52], r: [-1.05, 0, 0], s: [0.45, 1, 1] }, 7), mata(0.13, 0.4, 1.06, 0.035),
    [-1, 1].map((s) => batang([s * 0.12, -0.05, -0.45], [s * 0.2, -0.05, -1.05], 0.06, 0.03, w, 6)),
    kepak((s) => [selaput([[s * 0.15, 0.34], [s * 1.2, 0.62], [s * 2.1, 0.5], [s * 3.4, -0.35]], [[s * 0.15, -0.5], [s * 1.2, -0.42], [s * 2.1, -0.25], [s * 3.4, -0.4]], (x) => warna(0xc98a5c).lerp(warna(0x7a3f2a), abs(x) / 3.6)), batang([s * 0.15, 0, 0.32], [s * 1.2, 0.02, 0.62], 0.07, 0.05, w, 6), batang([s * 1.2, 0.02, 0.62], [s * 3.4, 0, -0.35], 0.05, 0.015, w, 6)], 0.12, 0, 0, 0.42),
  ]);
}

// ---------- terbang ----------
function enggang() {
  return satukan([
    bagian(kapsul(0.13, 0.34, 5, 10), (x, y) => warna(y < -0.05 ? 0xffffff : 0x1d2329), { r: [PI / 2, 0, 0] }), bagian(bola(0.12, 10, 8), 0x1d2329, { p: [0, 0.06, 0.34] }), bagian(kapsul(0.05, 0.24, 4, 8), 0xf7c948, { p: [0, 0.03, 0.55], r: [PI / 2 + 0.25, 0, 0] }), bagian(kapsul(0.045, 0.12, 4, 8), 0xe5532d, { p: [0, 0.14, 0.46], r: [PI / 2 - 0.15, 0, 0] }), mata(0.095, 0.1, 0.4, 0.022),
    bagian(kotak(0.24, 0.02, 0.52), (x, y, z) => warna(z < -0.62 && z > -0.72 ? 0x1d2329 : 0xffffff), { p: [0, 0, -0.52] }),
    kepak((s) => [selaput([[s * 0.08, 0.2], [s * 0.45, 0.24], [s * 0.95, -0.02]], [[s * 0.08, -0.22], [s * 0.45, -0.24], [s * 0.95, -0.16]], (x) => warna(abs(x) > 0.8 ? 0xffffff : 0x1d2329))], 0.08, 0.03, 0, 0.75),
  ]);
}
function nuri() {
  return satukan([
    bagian(kapsul(0.09, 0.2, 5, 9), (x, y, z) => warna(z > 0 ? 0xe8352e : 0x2f9e44), { r: [PI / 2, 0, 0] }), bagian(bola(0.09, 9, 7), 0xe8352e, { p: [0, 0.06, 0.2] }), kerucut(0.04, 0.09, 0xffc83a, { p: [0, 0.04, 0.29], r: [2, 0, 0] }, 6), mata(0.07, 0.08, 0.24, 0.018), kerucut(0.06, 0.42, 0x2f6fe0, { p: [0, 0, -0.38], r: [-PI / 2, 0, 0], s: [1, 1, 0.4] }, 6),
    kepak((s) => [selaput([[s * 0.05, 0.12], [s * 0.28, 0.14], [s * 0.58, -0.04]], [[s * 0.05, -0.12], [s * 0.28, -0.14], [s * 0.58, -0.12]], (x) => warna(abs(x) > 0.36 ? 0x2f6fe0 : abs(x) > 0.2 ? 0xffd23d : 0x2f9e44))], 0.05, 0.02, 0, 0.85),
  ]);
}
function kelelawar() {
  const g = 0x3a2c38;
  return satukan([
    bagian(bola(0.09, 9, 7), g, { s: [0.8, 0.9, 1.3] }), bagian(bola(0.07, 9, 7), 0x55414f, { p: [0, 0.04, 0.13] }), [-1, 1].map((s) => kerucut(0.035, 0.1, g, { p: [s * 0.04, 0.12, 0.12] }, 5)), mata(0.035, 0.05, 0.19, 0.014),
    kepak((s) => [selaput([[s * 0.04, 0.08], [s * 0.22, 0.16], [s * 0.36, 0.1], [s * 0.55, -0.1]], [[s * 0.04, -0.1], [s * 0.2, -0.16], [s * 0.36, -0.06], [s * 0.55, -0.12]], 0x5b4454)], 0.04, 0, 0, 0.9),
  ]);
}
function kupu() {
  return satukan([
    bagian(kapsul(0.014, 0.1, 3, 6), 0x2a2320, { r: [PI / 2, 0, 0] }),
    kepak((s) => [selaput([[s * 0.01, 0.05], [s * 0.1, 0.15], [s * 0.2, 0.12]], [[s * 0.01, -0.02], [s * 0.1, -0.01], [s * 0.17, 0.01]], (x) => warna(abs(x) > 0.16 ? 0x3a3030 : 0xffffff)), selaput([[s * 0.01, 0], [s * 0.08, -0.01], [s * 0.14, -0.03]], [[s * 0.01, -0.06], [s * 0.08, -0.14], [s * 0.13, -0.1]], (x) => warna(abs(x) > 0.12 ? 0x3a3030 : 0xf2f2f2))], 0.01, 0, 0, 1.05),
  ]);
}

// ---------- laut ----------
function hiu() {
  const w = kulit(0x4d6373, 0xeef4f6, -0.12, 0.12, 0.1);
  return satukan([
    bagian(new THREE.SphereGeometry(0.5, 18, 14), w, { s: [0.82, 0.86, 2.5] }), kerucut(0.13, 0.62, 0x4d6373, { p: [0, 0.6, 0.05], r: [-0.45, 0, 0], s: [0.3, 1, 1.6] }, 6),
    [-1, 1].flatMap((s) => [kerucut(0.16, 0.95, 0x4d6373, { p: [s * 0.62, -0.18, 0.32], r: [-0.5, 0, s * -1.95], s: [1.5, 1, 0.25] }, 6), Array.from({ length: 4 }, (_, i) => bagian(kotak(0.015, 0.2, 0.02), 0x33444f, { p: [s * 0.385, 0, 0.62 - i * 0.075], r: [0, 0, s * 0.1] }))]), mata(0.245, 0.09, 0.98, 0.034), bagian(kotak(0.36, 0.025, 0.12), 0x7a2f36, { p: [0, -0.2, 0.96], r: [0.35, 0, 0] }),
    semua([batang([0, 0, -0.95], [0, 0.02, -1.45], 0.2, 0.08, w), kerucut(0.13, 0.78, 0x4d6373, { p: [0, 0.32, -1.62], r: [-0.62, 0, 0], s: [0.22, 1, 1.4] }, 6), kerucut(0.11, 0.5, 0x4d6373, { p: [0, -0.2, -1.56], r: [-2.5, 0, 0], s: [0.22, 1, 1.4] }, 6)], EKOR, [0, 0, -0.85], 0.42),
  ]);
}
function pari() {
  const w = (x, y, z, ny) => (ny < -0.2 ? warna(0xf2f6f7) : warna(derau(x * 3 + 5, z * 3 + 5) > 0.66 ? 0xbfd3dc : 0x24364a));
  return satukan([
    bagian(gumpal(0.55, 3, 0.03, 1), w, { s: [0.9, 0.34, 1.2] }), [-1, 1].map((s) => bagian(kapsul(0.055, 0.26, 4, 7), 0x24364a, { p: [s * 0.27, -0.02, 0.74], r: [PI / 2, 0, 0] })), mata(0.44, 0.05, 0.5, 0.036),
    semua(batang([0, 0, -0.6], [0, 0.02, -2.1], 0.05, 0.012, 0x24364a, 6), EKOR, [0, 0, -0.55], 0.25),
    kepak((s) => [selaput([[s * 0.3, 0.55], [s * 0.9, 0.4], [s * 1.75, -0.28]], [[s * 0.3, -0.52], [s * 0.9, -0.42], [s * 1.75, -0.36]], (x, y, z) => w(x, y, z, 1), 0.02), selaput([[s * 0.3, 0.55], [s * 0.9, 0.4], [s * 1.75, -0.28]], [[s * 0.3, -0.52], [s * 0.9, -0.42], [s * 1.75, -0.36]], 0xf2f6f7, -0.05)], 0.3, 0, 0, 0.38),
  ]);
}
function paus() {
  const w = kulit(0x2f5f86, 0xe6eef2, -0.55, 0.05, 0.12);
  return satukan([
    bagian(new THREE.SphereGeometry(1.5, 22, 16), (x, y, z) => (y < -0.35 && z > 0 && sin(x * 11) > 0.5 ? warna(0xaebfca) : w(x, y, z)), { s: [0.95, 0.88, 2.7] }), mata(1.1, -0.15, 2.15, 0.09), kerucut(0.3, 0.6, 0x2f5f86, { p: [0, 1.3, -1.4], r: [-0.6, 0, 0], s: [0.3, 1, 1.4] }, 6),
    [-1, 1].map((s) => kerucut(0.36, 2, 0x2f5f86, { p: [s * 1.85, -0.75, 0.9], r: [-0.55, 0, s * -2.05], s: [1.2, 1, 0.22] }, 7)),
    semua([batang([0, 0, -3], [0, 0.12, -5], 0.78, 0.3, w, 12), [-1, 1].map((s) => bagian(bola(0.62, 10, 7), 0x2f5f86, { p: [s * 0.72, 0.14, -5.35], s: [1.35, 0.13, 0.62], r: [0, s * 0.5, 0] }))], KEPALA, [0, 0, -2.8], -0.35),
  ]);
}

/** Potongan untuk merakit hewan lain (dipakai Djawas City). */
export { batang, kaki4, kepak, kerucut, kulit, mata, satukan, selaput, semua };

/** Geometri satu jenis hewan. ringan = untuk HP lemah. */
export function bentukSatwa(jenis, ringan = false) {
  halus = ringan ? 0.6 : 1;
  return BENTUK[jenis]();
}
export const BENTUK = { rusa, kambing, harimau, gajah, monyet, ayam, komodo, buaya, kepiting, trex, raptor, brakio, triseratops, pteranodon, enggang, nuri, kelelawar, kupu, hiu, pari, paus };
