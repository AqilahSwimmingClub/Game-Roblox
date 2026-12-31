/** Kota malam: gedung bata berjendela menyala yang disusun otomatis dari benih, lengkap dengan balkon, kabel, papan toko, dan rambu. */
import * as THREE from 'three';
import { DERAU, b, kotak, kotakHalus, tabung } from '../../../racing/src/dunia/bahan.js';
import { lapis, terang } from './hias.js';
import { N_PAPAN, kerucut, papanNeon, terangTanah } from './sinema.js';

/** Dinding bata, plester, dan jendela dihitung di kartu grafis dari ukuran dalam meter; tanpa gambar, satu bahan untuk semua gedung. */
export const mFasad = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
mFasad.userData.tetap = true;
mFasad.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fas; varying vec4 vFh; flat varying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFh = fas; vG = fas.zw;');
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec4 vFh; flat varying vec2 vG; ${DERAU}\nfloat jd; vec3 nyl;`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      jd = 0.; nyl = vec3(0.); vec4 vF = vec4(vFh.xy, vG);
      if (vF.y > -.5) {
        vec2 w = vF.xy; float j = length(vViewPosition);
        vec2 q = w / vec2(.52, .2); q.x += .5 * mod(floor(q.y), 2.); vec2 i = floor(q), f = fract(q);
        float nat = 1. - smoothstep(.0, .05, f.x) * smoothstep(.0, .12, f.y); float jauh_ = smoothstep(14., 34., j);
        float bata = step(.42, fract(vF.z * 7.3));
        vec3 k = diffuseColor.rgb * mix(mix(.72, 1.18, acak(i + vF.z * 9.)), .92, jauh_); k = mix(k, k * .45 + .05, nat * (1. - jauh_));
        diffuseColor.rgb = mix(diffuseColor.rgb * (.86 + .22 * derau(w * 1.7)), k, bata);
        diffuseColor.rgb *= .62 + .38 * smoothstep(.1, .75, derau(vec2(w.x * 1.3 + vF.z * 40., w.y * .16)));
        vec2 g = (w - vec2(0., 3.7)) / vec2(1.85, 2.9); vec2 c = fract(g), n = floor(g);
        if (w.y > 3.7) {
          float bing = step(.13, c.x) * step(c.x, .87) * step(.2, c.y) * step(c.y, .86);
          jd = step(.2, c.x) * step(c.x, .8) * step(.27, c.y) * step(c.y, .8); float kusen = step(.035, abs(c.x - .5)) * step(.03, abs(c.y - .6)); jd *= mix(kusen, 1., smoothstep(22., 40., j));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .31, .29), bing * (1. - jd));
          float a = acak(n + vF.z * 71.); float hid = step(1. - vF.w, a); vec3 l = mix(vec3(1., .62, .26), mix(vec3(1., .82, .55), vec3(.5, .8, 1.), step(.82, acak(n.yx + vF.z * 13.))), acak(n + 5.));
          float tirai = .5 + .5 * smoothstep(.0, .25, abs(c.x - .5) - .06 * acak(n + 2.)); nyl = l * hid * jd * tirai * (.8 + .9 * acak(n + 9.)) * (.75 + .5 * c.y) * 1.5;
        } else if (vF.w > .01) {
          float a = step(.35, w.y) * step(w.y, 2.65); vec2 e = fract(w / vec2(1.55, 3.)); jd = a * step(.05, e.x) * step(e.x, .95);
          vec2 bk = w * vec2(4.2, 1.9), bi = floor(bk), bf = fract(bk); float isi = step(.3, acak(bi + floor(vF.z * 50.))) * step(.12, bf.x) * step(bf.x, .88) * step(bf.y, .4 + .4 * acak(bi + 3.)) * step(w.y, 2.2) * (1. - smoothstep(18., 34., j)); vec3 brg = .25 + .75 * vec3(acak(bi + 1.), acak(bi + 5.), acak(bi + 8.)); vec3 rak = mix(vec3(1.) - .55 * step(.93, bf.y), brg * .5, isi); vec3 l = mix(vec3(1., .75, .42), vec3(.75, .92, 1.), step(.7, fract(vF.z * 3.7)));
          nyl = l * jd * rak * .8 * (.35 + .65 * smoothstep(.2, 2.6, w.y)) * step(.22, fract(vF.z * 5.1));
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.035, .05, .075), jd);
      }`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.88, .1, jd);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = jd * .35;')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += nyl;');
};
/** Balok gedung menghadap +x; l = lebar sepanjang jalan, d = dalam. */
export function fasad(x, z, l, t, d, warna, benihku, nyala = 0.42) {
  const g = new THREE.BoxGeometry(d, t, l);
  const [p, n] = [g.attributes.position, g.attributes.normal];
  const f = new Float32Array(p.count * 4);
  const c = new Float32Array(p.count * 3);
  const w = new THREE.Color(warna);
  for (let i = 0; i < p.count; i++) {
    const datar = Math.abs(n.getY(i)) > 0.5;
    f.set([(Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) + l / 2 : p.getX(i) + d / 2) + 0.02, datar ? -1 : p.getY(i) + t / 2, benihku, nyala], i * 4);
    c.set([w.r, w.g, w.b], i * 3);
  }
  g.setAttribute('fas', new THREE.BufferAttribute(f, 4));
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g.toNonIndexed().translate(x, t / 2, z);
}
const DINDING = ['#8a4f3c', '#a86a48', '#6d5a63', '#7f7264', '#8f4438', '#56616e', '#9a7a58', '#70463f'];

/** Satu sisi jalan sepanjang p meter. s = −1 kiri, 1 kanan. Mengisi wadah { padat, fasad, neon, cahaya }. */
export function deretGedung(W, s, p, r, ringan) {
  const X = 7.5; // muka gedung
  for (let z = 0, i = 0; z < p - 1; i++) {
    const l = Math.min(p - z, p - z < 9 ? 99 : 5.4 + r() * 3.4);
    const t = 9 + r() * r() * 24 + (i % 3) * 2.4;
    const maju = r() * 0.5;
    const muka = X + maju;
    const bn = r();
    const q = z + l / 2;
    const g = fasad(0, 0, l - 0.08, t, 9, DINDING[Math.floor(r() * DINDING.length)], bn, 0.3 + r() * 0.3);
    W.fasad.push((s > 0 ? g.rotateY(Math.PI) : g).translate(s * (muka + 4.5), 0, q));
    const di = (geo, w, sifat, u, y, o = 0, rr) => W.padat.push(b(geo, w, sifat, { p: [s * (muka - o), y, q + u], r: rr }));
    // bingkai atap, tenda toko, balkon, dan kotak pendingin
    di(kotak(0.7, 0.4, l), '#4a4540', lapis('beton'), 0, t, 0.1);
    di(kotak(1.7, 0.1, l - 0.7), ['#b3372c', '#1f6f63', '#c7892c', '#2c4f8c'][Math.floor(r() * 4)], 'kain', 0, 3.05, 0.75, [0, 0, s * 0.2]);
    const lantai = Math.floor((t - 4) / 2.9);
    for (let k = 0; k < Math.min(lantai, ringan ? 2 : 5); k++) {
      const u = (r() - 0.5) * (l - 2.4);
      const y = 4.2 + k * 2.9;
      if (r() < 0.5) {
        di(kotak(0.95, 0.12, 2), '#57514c', lapis('beton'), u, y, 0.45);
        di(kotak(0.05, 0.06, 2), '#23272e', 'baja', u, y + 0.85, 0.9);
        if (!ringan) for (const v of [-0.95, -0.48, 0, 0.48, 0.95]) di(kotak(0.05, 0.85, 0.05), '#23272e', 'baja', u + v, y + 0.42, 0.9);
      } else if (r() < 0.7) di(kotakHalus(0.42, 0.6, 0.85, 0.05), '#b9bdbd', 'baja', u, y + 0.1, 0.24);
    }
    if (r() < 0.4) di(tabung(0.7, 0.7, 1.3, 10), '#d9822b', 'plastik', 0, t + 0.9, -2.4);
    // papan toko mendatar menempel di dinding, papan tegak menjorok ke jalan
    const n = Math.floor(r() * N_PAPAN);
    const hadap = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    W.neon.push(papanNeon(n, 'datar', s * (muka - 0.12), 3.75, q, hadap, Math.min(l - 1.4, 3.6), 0.95));
    if (r() < 0.75) W.neon.push(papanNeon(n + 1 + Math.floor(r() * 5), 'tegak', s * (muka - 0.75), 6.6 + r() * 2.6, q + l / 2 - 0.6, Math.PI, 0.9, 3));
    if (r() < 0.4) W.neon.push(papanNeon(Math.floor(r() * N_PAPAN), 'garis', s * (muka - 0.1), t - 0.5, q, hadap, l - 0.4, 0.1));
    W.cahaya.push(terangTanah(s * 6, q, 2.6, ['#ffb45e', '#ff9a4a', '#bfe2ff'][n % 3], 0.32, 0.19));
    z += l;
  }
}
/** Trotoar, kerb hitam putih, lampu jalan berkerucut, tiang dan kabel. */
export function tepiJalan(W, s, p, r) {
  W.padat.push(b(kotak(3.6, 0.34, p), '#7b7872', lapis('beton'), { p: [s * 6, 0, p / 2] }));
  for (let i = 0; i < p; i++) W.padat.push(b(kotak(0.32, 0.38, 0.98), i % 2 ? '#e9e6dc' : '#1f2227', lapis('beton'), { p: [s * 4.25, 0.01, i + 0.5] }));
  for (let i = 0; i < p / 20; i++) {
    const z = i * 20 + (s > 0 ? 5 : 15);
    W.padat.push(b(tabung(0.07, 0.12, 5.6, 8), '#23282f', 'baja', { p: [s * 4.75, 2.8, z] }), b(kotakHalus(1.6, 0.1, 0.14, 0.04), '#23282f', 'baja', { p: [s * 4.05, 5.6, z] }), b(kotakHalus(0.7, 0.1, 0.26, 0.04), '#ffd89a', [0, 0.5, 4, -1], { p: [s * 3.45, 5.52, z] }));
    W.cahaya.push(kerucut(s * 3.45, 5.5, z, 2.3, '#ffb866', 0.62), terangTanah(s * 3.2, z, 3.4, '#ffae5a', 0.5));
    W.padat.push(b(tabung(0.1, 0.14, 8.4, 7), '#4a3a30', 'batang', { p: [s * 5.1, 4.2, z + 9] }), b(kotak(1.5, 0.12, 0.12), '#4a3a30', 'batang', { p: [s * 5.1, 7.9, z + 9] }));
  }
  // kabel melendut di antara tiang
  for (const [o, y] of [[-0.6, 7.95], [0, 8.05], [0.6, 7.95]]) for (let i = 0; i < p / 5; i++) {
    const f = (a) => y - 0.5 * Math.sin((((a + (s > 0 ? 6 : 16)) % 20) / 20) * Math.PI);
    const [a, c] = [f(i * 5), f(i * 5 + 5)];
    W.padat.push(b(kotak(0.035, 0.035, 5.02), '#0c0e12', 'karet', { p: [s * 5.1 + o, (a + c) / 2, i * 5 + 2.5], r: [-Math.atan2(c - a, 5), 0, 0] }));
  }
  if (r() < 0.9) W.neon.push(papanNeon(Math.floor(r() * N_PAPAN), 'garis', s * 4.27, 0.42, p / 2, Math.PI / 2, p, 0.05));
}
/** Gapura rambu hijau melintang di atas jalan. */
export function gapura(W, z) {
  for (const s of [-1, 1]) W.padat.push(b(tabung(0.14, 0.18, 7.4, 8), '#3b4149', 'baja', { p: [s * 4.7, 3.7, z] }));
  W.padat.push(b(kotak(9.6, 0.2, 0.2), '#3b4149', 'baja', { p: [0, 7.2, z] }), b(kotak(9.6, 0.14, 0.14), '#3b4149', 'baja', { p: [0, 6.3, z] }));
  for (const s of [-1, 1]) {
    W.padat.push(b(kotakHalus(3.3, 1.25, 0.12, 0.05), '#0f8a55', [0.1, 0.4, 0.75, -1], { p: [s * 2.2, 6.8, z - 0.2] }));
    // garis putih dan panah, tanpa tulisan supaya terbaca dari jauh
    for (const [x, y, l, t, a] of [[0, 0.52, 3.05, 0.05, 0], [0, -0.52, 3.05, 0.05, 0], [-0.95, 0, 0.09, 0.6, 0], [-1.08, 0.2, 0.36, 0.09, 0.8], [-0.82, 0.2, 0.36, 0.09, -0.8], [0.35, 0.18, 1.6, 0.17, 0], [0.12, -0.17, 1.1, 0.13, 0]]) W.padat.push(b(kotak(l, t, 0.03), '#f4fff8', [0, 0.5, 1.1, -1], { p: [s * 2.2 - x, 6.8 + y, z - 0.28], r: [0, 0, -a] }));
  }
}
/** Tugu berujung emas menyala, penutup pandangan di ujung jalan. */
export const tugu = () => [
  b(tabung(1.2, 2.6, 46, 4).rotateY(Math.PI / 4), (_x, y) => terang('#cfd3da', 0.35 + (0.4 * (y + 23)) / 46), 'plastik', { p: [0, 25, 0] }), b(kotak(11, 1.6, 11), '#8d929b', 'plastik', { p: [0, 6.5, 0] }), b(kotak(6, 5, 6), '#737983', 'plastik', { p: [0, 3, 0] }),
  b(new THREE.ConeGeometry(2.3, 6.4, 10), '#ffbf4a', [0, 0.5, 2.6, -1], { p: [0, 51, 0] }), b(new THREE.SphereGeometry(2.3, 12, 8), '#ffa62e', [0, 0.5, 2.2, -1], { p: [0, 48, 0], s: [1, 0.7, 1] }),
];
