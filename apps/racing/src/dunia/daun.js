/** Pohon, semak, dan rumput dari kartu bergambar daun: terlihat lebat dari dekat, tetapi segitiganya sedikit. */
import * as THREE from 'three';
import { b, tabung } from './bahan.js';

const { PI, sin, cos, sqrt, max, min } = Math;
const C = (x) => new THREE.Color(x);
const SEL = { rimbun: [0, 0.5], jarum: [0.5, 0.5], pelepah: [0, 0], rumpun: [0.5, 0] }; // sudut kiri bawah di atlas
const acakTetap = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Kumpulan kartu: { p pusat, u, v = setengah sumbu mendatar dan tegak, n = arah cahaya, w = warna, w2 = warna atas }. */
export function kartu(sel, daftar) {
  const [u0, v0] = SEL[sel];
  const n = daftar.length * 6;
  const [P, N, W, U, S] = [new Float32Array(n * 3), new Float32Array(n * 3), new Float32Array(n * 3), new Float32Array(n * 2), new Float32Array(n * 4)];
  daftar.forEach(({ p, u, v, n: arah, w, w2 = w }, i) => {
    [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(([a, c], j) => {
      const k = i * 6 + j;
      const q = [0, 1, 2].map((x) => p[x] + u[x] * a + v[x] * c);
      P.set(q, k * 3);
      N.set(typeof arah === 'function' ? arah(q) : arah, k * 3);
      (c > 0 ? w2 : w).toArray(W, k * 3);
      U.set([u0 + 0.004 + (a + 1) * 0.246, v0 + 0.004 + (c + 1) * 0.246], k * 2);
      S.set([0, 0.82, 0, -1], k * 4);
    });
  });
  const g = new THREE.BufferGeometry();
  for (const [nama, isi, x] of [['position', P, 3], ['normal', N, 3], ['color', W, 3], ['sifat', S, 4], ['uv', U, 2]]) g.setAttribute(nama, new THREE.BufferAttribute(isi, x));
  return g;
}
const satuan = (v) => {
  const p = sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2) || 1;
  return v.map((x) => x / p);
};
/** Tajuk: kartu daun tersebar di permukaan elipsoid; cahayanya mengikuti bentuk bulat tajuk. */
export function tajuk(pusat, [rx, ry], jumlah, besar, warna, benih = 0) {
  return kartu('rimbun', Array.from({ length: jumlah }, (_, i) => {
    const y = 1 - ((i + 0.5) / jumlah) * 1.75;
    const s = i * 2.39996 + benih;
    const r = sqrt(max(0, 1 - y * y));
    const d = [cos(s) * r, y, sin(s) * r];
    const j = 0.62 + 0.3 * acakTetap(i + benih);
    const p = [pusat[0] + d[0] * rx * j, pusat[1] + d[1] * ry * j, pusat[2] + d[2] * rx * j];
    const t = acakTetap(i * 3 + benih) * PI;
    const g = besar * (0.8 + 0.45 * acakTetap(i * 7 + benih));
    // kartu menghadap ke luar, agak miring acak supaya tidak rata seperti bola
    const luar = satuan([d[0] + (acakTetap(i * 5 + benih) - 0.5) * 0.9, d[1] * 0.8 + 0.25, d[2] + (acakTetap(i * 11 + benih) - 0.5) * 0.9]);
    const a = satuan([luar[2], 0, -luar[0]]);
    const c = [luar[1] * a[2] - luar[2] * a[1], luar[2] * a[0] - luar[0] * a[2], luar[0] * a[1] - luar[1] * a[0]];
    const w = C(warna[i % warna.length]).multiplyScalar(0.5 + 0.55 * min(1, max(0, (d[1] + 1) / 1.7)) + 0.14 * acakTetap(i * 13 + benih));
    return { p, u: a.map((x, k) => (x * cos(t) + c[k] * sin(t)) * g), v: a.map((x, k) => (-x * sin(t) + c[k] * cos(t)) * g), n: (q) => satuan([(q[0] - pusat[0]) / rx, (q[1] - pusat[1]) / ry + 0.35, (q[2] - pusat[2]) / rx]), w };
  }));
}
const dahan = (t, r, w, akar = 1.5) => [b(tabung(r * 0.55, r, t, 9), (_x, y) => C(w).multiplyScalar(0.7 + 0.4 * min(1, y / t)), 'batang', { p: [0, t / 2, 0] }), b(tabung(r, r * akar, t * 0.09, 9), C(w).multiplyScalar(0.68), 'batang', { p: [0, t * 0.045, 0] })];
export const pohonDaun = (warna, { t = 6, r = 2.4, kayu = '#6b4a30', benih = 1, lebat = 1 } = {}) => [
  dahan(t * 1.05, r * 0.12, kayu),
  [0, 1, 2].map((i) => b(tabung(r * 0.035, r * 0.075, r * 1.2, 6), kayu, 'batang', { p: [cos(i * 2.1 + benih) * r * 0.36, t * 0.95, sin(i * 2.1 + benih) * r * 0.36], r: [sin(i * 2.1 + benih) * 0.8, 0, -cos(i * 2.1 + benih) * 0.8] })),
  tajuk([0, t + r * 0.45, 0], [r * 1.05, r * 0.85], Math.round(20 * lebat), r * 0.72, warna, benih),
  ...[0, 1, 2].map((i) => tajuk([cos(i * 2.1 + benih) * r * 0.85, t + r * (0.1 + 0.18 * (i % 2)), sin(i * 2.1 + benih) * r * 0.85], [r * 0.7, r * 0.55], Math.round(10 * lebat), r * 0.6, warna, benih + i * 5 + 1)),
];
export const semakDaun = (warna, r = 0.9, n = 11) => tajuk([0, r * 0.42, 0], [r, r * 0.65], n, r * 0.62, [warna, C(warna).multiplyScalar(1.18), C(warna).multiplyScalar(0.84)], r * 9);
/** Pelepah palem atau pakis: dua bilah melengkung per pelepah. */
const pelepah = (p, a, pj, lebar, naik, turun, w) => {
  const [c, s] = [cos(a), sin(a)];
  const titik = (f) => [p[0] + c * pj * f * (1 - 0.18 * f), p[1] + naik * f - turun * f * f, p[2] + s * pj * f * (1 - 0.18 * f)];
  const [q0, q1, q2] = [titik(0), titik(0.5), titik(1)];
  return { q0, q1, q2, samping: [-s * lebar, 0, c * lebar], w };
};
export function daunPelepah(daftar) {
  // tiap pelepah dibengkokkan di tengah: 4 segitiga, gambar terbagi dua
  const g = [];
  const [u0, v0] = SEL.pelepah;
  for (const { q0, q1, q2, samping: s, w } of daftar)
    for (const [a, z, ua, uz] of [[q0, q1, 0, 0.5], [q1, q2, 0.5, 1]]) {
      const t = [[a, -1, ua], [z, -1, uz], [z, 1, uz], [a, -1, ua], [z, 1, uz], [a, 1, ua]];
      for (const [p, k, u] of t) g.push([p[0] + s[0] * k, p[1] - 0.12 * Math.abs(s[0] + s[2]) * 0.4, p[2] + s[2] * k, u0 + 0.004 + u * 0.492, v0 + 0.004 + (k + 1) * 0.246, w, u]);
    }
  const n = g.length;
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(g.flatMap((x) => x.slice(0, 3)), 3));
  o.setAttribute('normal', new THREE.Float32BufferAttribute(g.flatMap((x) => satuan([x[0] * 0.12, 1, x[2] * 0.12])), 3));
  o.setAttribute('color', new THREE.Float32BufferAttribute(g.flatMap((x) => C(x[5]).multiplyScalar(0.68 + 0.42 * x[6]).toArray()), 3));
  o.setAttribute('sifat', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [0, 0.6, 0, -1]).flat(), 4));
  o.setAttribute('uv', new THREE.Float32BufferAttribute(g.flatMap((x) => [x[3], x[4]]), 2));
  return o;
}
export const palemDaun = (hijau = '#3f9b3a', t = 8) => {
  const lengkung = 0.2;
  const ruas = 6;
  const x = (f) => lengkung * f * f * t * 0.5;
  return [
    ...Array.from({ length: ruas }, (_, i) => b(tabung(0.3 * (1 - ((i + 1) / ruas) * 0.45), 0.33 * (1 - (i / ruas) * 0.45), t / ruas + 0.12, 9), C('#9a7f5e').multiplyScalar(i % 2 ? 1 : 0.88), 'batang', { p: [x((i + 0.5) / ruas), (i + 0.5) * (t / ruas), 0], r: [0, 0, -lengkung * (i / ruas)] })),
    daunPelepah([...Array.from({ length: 9 }, (_, i) => pelepah([x(1), t, 0], (i / 9) * PI * 2, 4.3, 1.15, 1.3 + (i % 3) * 0.3, 2.6 + (i % 2) * 0.9, C(hijau).multiplyScalar(0.9 + 0.12 * (i % 3)))), ...Array.from({ length: 5 }, (_, i) => pelepah([x(1), t + 0.1, 0], (i / 5) * PI * 2 + 0.3, 3.2, 0.95, 2.6, 1.7, C(hijau).multiplyScalar(1.2)))]),
    ...[0, 1, 2].map((i) => b(new THREE.SphereGeometry(0.24, 9, 7), '#6b4726', 'batang', { p: [x(1) + cos(i * 2.1) * 0.36, t - 0.32, sin(i * 2.1) * 0.36] })),
  ];
};
export const pakis = (hijau, pj = 1.7) => daunPelepah(Array.from({ length: 7 }, (_, i) => pelepah([0, 0.1, 0], i * 0.9, pj * (0.8 + 0.3 * (i % 2)), pj * 0.3, pj * 0.75, pj * 0.62, C(hijau).multiplyScalar(0.85 + 0.15 * (i % 3)))));
/** Cemara: tingkat-tingkat dahan jarum; salju menumpuk di atasnya. */
export const cemaraDaun = (hijau, salju = false) => {
  const T = 8;
  const isi = [];
  for (let i = 0; i < T; i++)
    for (let j = 0; j < 7 - (i > 4 ? 2 : 0); j++) {
      const f = i / T;
      const a = j * ((PI * 2) / (7 - (i > 4 ? 2 : 0))) + i * 0.45;
      const pj = 2.5 * (1 - f * 0.86) + 0.12 * (j % 2);
      const [c, s] = [cos(a), sin(a)];
      const y = 1.35 + i * 0.74;
      const turun = 0.5;
      isi.push({ p: [c * pj * 0.52, y - turun * pj * 0.4, s * pj * 0.52], u: [-s * pj * 0.74, 0, c * pj * 0.74], v: [c * pj * 0.56, -turun * pj * 0.56, s * pj * 0.56], n: satuan([c * 0.8, 0.75, s * 0.8]), w: C(hijau).multiplyScalar(0.55 + f * 0.3).lerp(C('#ffffff'), salju ? 0.06 : 0), w2: C(hijau).multiplyScalar(0.95 + f * 0.3).lerp(C('#ffffff'), salju ? 0.5 + 0.3 * (j % 2) : 0) });
    }
  for (const a of [0, PI / 2]) isi.push({ p: [0, 7.1, 0], u: [cos(a) * 0.75, 0, sin(a) * 0.75], v: [0, 1.15, 0], n: [0, 1, 0], w: C(hijau).multiplyScalar(0.8), w2: C(hijau).lerp(C('#ffffff'), salju ? 0.85 : 0.1) });
  return [dahan(7, 0.24, '#5b4030'), kartu('jarum', isi)];
};
export const rumputDaun = (w, t = 0.9, n = 3) => kartu('rumpun', Array.from({ length: n }, (_, i) => {
  const a = (i / n) * PI + 0.3;
  return { p: [0, t * 0.48, 0], u: [cos(a) * t * 0.62, 0, sin(a) * t * 0.62], v: [0, t * 0.5, 0], n: [0, 1, 0], w: C(w).multiplyScalar(0.55), w2: C(w).multiplyScalar(1.12) };
}));
