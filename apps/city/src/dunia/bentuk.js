/** Bentuk semua benda berulang di kota. Bagian putih murni ikut warna tiap benda; bagian lain tetap. */
import * as THREE from 'three';
import { BAHAN, DERAU, b, bahanGedung, bola, gabung, gumpal, kotak, kotakHalus, serba, tabung } from '../../../racing/src/dunia/bahan.js';
import { cemaraDaun, pakis, palemDaun, pohonDaun, rumputDaun, semakDaun } from '../../../racing/src/dunia/daun.js';
import { uNyala } from './hari.js';

const { PI } = Math;
const P = '#ffffff';
export const LAMPU = [0, 0.6, 2, -1]; // menyala hanya saat gelap
/** Kaca toko dan rumah: gelap memantul di siang hari, menyala hangat saat gelap. */
export const KACA_LAMPU = [0.35, 0.08, 3, -1];
/** Bahan serbaguna dengan warna per benda dan lampu yang menyala di malam hari. */
export function bahanKota(o) {
  const m = serba(o);
  const dasar = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    dasar(s, r);
    s.uniforms.uNyala = uNyala;
    s.vertexShader = s.vertexShader.replace('#include <color_vertex>', `vColor = vec3(1.) * color;
      #ifdef USE_INSTANCING_COLOR
        if (min(color.r, min(color.g, color.b)) > .985) vColor = instanceColor.rgb;
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNyala;')
      .replace('totalEmissiveRadiance += diffuseColor.rgb * vSifat.z * 1.3;', 'totalEmissiveRadiance += diffuseColor.rgb * (vSifat.z > 1.5 ? uNyala * 2.6 : vSifat.z * 1.3) * step(vSifat.z, 2.5) + vec3(1., .74, .42) * uNyala * .85 * step(2.5, vSifat.z);')
      .replace('diffuseColor.rgb *= 1. - vSifat.z * .7;', 'diffuseColor.rgb *= 1. - min(1., vSifat.z) * .7 * (vSifat.z > 1.5 ? uNyala : 1.);');
  };
  const kunci = m.customProgramCacheKey;
  m.customProgramCacheKey = () => `kota${kunci()}`;
  m.userData.tetap = true;
  return m;
}
/**
 * Tembok gedung kota dihitung di kartu grafis: lantai toko beretalase, jendela berbingkai, pita kaca, atau balkon menurut gedungnya,
 * dan tembok yang sedikit kusam. Tanpa gambar dan tanpa segitiga tambahan.
 */
function bahanFasad() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uNyala = uNyala;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vN0; flat varying vec3 vB; flat varying float vA;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vB = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vA = fract(instanceMatrix[3].x * .137 + instanceMatrix[3].z * .271); vP = position * vB; vN0 = normal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vP, vN0; flat varying vec3 vB; flat varying float vA; uniform float uNyala; ${DERAU}
        float gKaca, gNyala; vec3 gLampu;
        // kotak bertepi halus menurut jaraknya, supaya tidak berkedip dari jauh
        float petak(vec2 c, vec2 a, vec2 b, vec2 f) { vec2 q = smoothstep(a - f, a + f, c) * (1. - smoothstep(b - f, b + f, c)); return q.x * q.y; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        gKaca = gNyala = 0.; gLampu = vec3(0.);
        if (abs(vN0.y) < .5) {
          float sisi = abs(vN0.x) > .5 ? 1. : 0.;
          float lebar = sisi > .5 ? vB.z : vB.x;
          vec2 w = vec2((sisi > .5 ? vP.z : vP.x) + lebar * .5, vP.y);
          int gaya = int(vA * 2.999);
          vec3 dinding = diffuseColor.rgb * (.86 + .2 * derau(w * .35 + vA * 50.)) * (.94 + .1 * derau(w * vec2(3., .6)));
          dinding *= .8 + .2 * smoothstep(0., 7., w.y);
          if (w.y < 4.3) {
            // lantai toko: etalase, papan nama, dan pilar
            float n = max(1., floor(lebar / 4.6)); vec2 g = vec2(w.x / lebar * n, w.y); vec2 c = vec2(fract(g.x), g.y); float id = floor(g.x) + sisi * 17. + vA * 91.; vec2 f = vec2(fwidth(g.x), fwidth(g.y)) * .7;
            float r = acak(vec2(id, 3.)); vec3 papan = mix(mix(vec3(.12, .22, .3), vec3(.42, .13, .1), step(.3, r)), mix(vec3(.13, .3, .2), vec3(.75, .6, .3), step(.85, r)), step(.58, r));
            float etalase = petak(c, vec2(.07, .5), vec2(.93, 2.95), f); float rangka = 1. - petak(vec2(fract(c.x * 3. - .2), c.y), vec2(.04, .5), vec2(.96, 2.4), f * vec2(3., 1.)) * 1.;
            vec3 isi = mix(vec3(.05, .07, .09), vec3(.2, .22, .22), derau(vec2(g.x * 9. + id, w.y * 2.2)) * smoothstep(2.6, .6, w.y));
            dinding = mix(dinding * .8, mix(isi, vec3(.16, .17, .18), rangka), etalase);
            float nama = petak(c, vec2(.05, 3.12), vec2(.95, 3.95), f); dinding = mix(dinding, papan, nama);
            float huruf = petak(c, vec2(.22, 3.38), vec2(.78, 3.7), f) * step(.42, acak(vec2(floor(c.x * 26.), id))); dinding = mix(dinding, vec3(.92, .9, .84), huruf);
            gKaca = etalase * (1. - rangka); float buka = step(.28, acak(vec2(id, 8.)));
            gNyala = gKaca * buka * .55 + huruf * .9 + nama * .12; gLampu = mix(vec3(1., .82, .55), vec3(.85, .93, 1.), step(.7, r));
          } else {
            float tl = gaya == 1 ? 3.4 : 3.1; float lj = gaya == 1 ? 1.5 : gaya == 2 ? 3.4 : 2.7; float n = max(1., floor(lebar / lj)); vec2 g = vec2(w.x / lebar * n, (w.y - 4.3) / tl); vec2 c = fract(g), id = floor(g); vec2 f = fwidth(g) * .7;
            float bingkai, kaca;
            if (gaya == 1) { kaca = petak(c, vec2(.05, .24), vec2(.95, .92), f); bingkai = petak(c, vec2(-1., .18), vec2(2., .96), f); }
            else if (gaya == 2) { kaca = petak(c, vec2(.16, .08), vec2(.62, .78), f) + petak(c, vec2(.72, .34), vec2(.9, .78), f); bingkai = petak(c, vec2(.13, .04), vec2(.93, .82), f); }
            else { kaca = petak(c, vec2(.24, .24), vec2(.485, .8), f) + petak(c, vec2(.515, .24), vec2(.76, .8), f); bingkai = petak(c, vec2(.2, .17), vec2(.8, .85), f); }
            float atas = step(vB.y - 1.1, w.y); kaca *= 1. - atas; bingkai *= 1. - atas;
            float q = acak(id + vA * 91. + sisi * 13.), tirai = step(.55, acak(id * 1.7 + 4.)) * step(.5 + .3 * q, c.y);
            dinding = mix(dinding, gaya == 1 ? diffuseColor.rgb * .45 : diffuseColor.rgb * .5 + .46, bingkai);
            if (gaya == 0) dinding *= 1. - .35 * petak(c, vec2(.2, .12), vec2(.8, .17), f);
            // balkon: lantai, pagar, dan bayangannya
            if (gaya == 2) { float pagar = petak(c, vec2(.08, .0), vec2(.68, .3), f) * (1. - atas); float jeruji = step(.45, fract(c.x * 16.)); dinding = mix(dinding, vec3(.2, .21, .23), pagar * max(jeruji * .8, petak(c, vec2(.08, .27), vec2(.68, .31), f))); kaca *= 1. - pagar * jeruji * .8; dinding *= 1. - .3 * petak(c, vec2(.08, .84), vec2(.68, 1.), f) * (1. - atas); }
            vec3 langit = mix(vec3(.05, .08, .11), vec3(.17, .24, .3), c.y * .7 + q * .3);
            dinding = mix(dinding, mix(langit, vec3(.62, .58, .5) * (.7 + .3 * q), tirai * .7), kaca);
            dinding = mix(dinding, diffuseColor.rgb * .62 + .28, atas);
            gKaca = kaca * (1. - tirai * .6); gNyala = kaca * step(1. - .42, acak(id * 3.1 + vA * 37. + sisi * 5.)) * (.35 + .5 * q); gLampu = mix(vec3(1., .78, .48), vec3(.8, .9, 1.), step(.8, q));
          }
          diffuseColor.rgb = dinding;
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .08, gKaca);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(metalness, .55, gKaca);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gLampu * gNyala * uNyala * 1.1;');
  };
  m.customProgramCacheKey = () => 'fasadkota';
  m.userData.tetap = true;
  return m;
}
let bahan;
export const bahanBersama = () => (bahan ??= (() => {
  const gedung = (o) => {
    const m = bahanGedung(o);
    const dasar = m.onBeforeCompile;
    m.onBeforeCompile = (s) => {
      dasar(s);
      s.uniforms.uNyala = { get value() { return uNyala.value * 0.62; }, set value(_) {} };
    };
    m.customProgramCacheKey = () => 'gedungkota';
    m.userData.tetap = true;
    return m;
  };
  return { kota: bahanKota(), gedung: bahanFasad(), menara: gedung({ kaca: '#1c3c66', lampu: ['#7fe0ff', '#d59bff'] }), rimbun: BAHAN.rimbun, daun: BAHAN.daun, rumput: BAHAN.rumput };
})());

const jendela = (x, y, z, l, t, a = 0) => [b(kotak(l + 0.3, t + 0.3, 0.12), '#fbf8f0', 'plastik', { p: [x, y, z], r: [0, a, 0] }), b(kotak(l, t, 0.16), '#ffe9b0', [0.2, 0.1, 0.0, -1], { p: [x, y, z], r: [0, a, 0] }), b(kotak(l - 0.1, t - 0.1, 0.2), '#2c3b47', KACA_LAMPU, { p: [x, y, z], r: [0, a, 0] })];
/** Atap pelana: x = sepanjang bubungan. */
function pelana(p, l, t, w) {
  const g = new THREE.BufferGeometry();
  const [a, c] = [p / 2, l / 2];
  const v = [[-a, 0, c], [a, 0, c], [a, t, 0], [-a, t, 0], [-a, 0, -c], [a, 0, -c]];
  const f = [[0, 1, 2], [0, 2, 3], [5, 4, 3], [5, 3, 2], [1, 5, 2], [4, 0, 3], [0, 4, 5], [0, 5, 1]];
  g.setAttribute('position', new THREE.Float32BufferAttribute(f.flat().flatMap((i) => v[i]), 3));
  g.computeVertexNormals();
  return b(g, w, 'beton');
}
const tenda = (l, y, z, w1, w2, n = 8) => Array.from({ length: n }, (_, i) => b(kotak(l / n, 0.1, 1.9), i % 2 ? w1 : w2, 'kain', { p: [-l / 2 + (i + 0.5) * (l / n), y, z + 0.85], r: [0.42, 0, 0] }));

const BUAT = {
  // 16 × 7,2 × 14
  toko: () => gabung(
    b(kotak(16, 7, 14), P, 'beton', { p: [0, 3.5, 0] }), b(kotak(16.4, 0.5, 14.4), '#f7f3e8', 'beton', { p: [0, 7.05, 0] }), b(kotak(16.2, 0.7, 14.2), '#5d6470', 'batu', { p: [0, 0.35, 0] }),
    b(kotak(11.5, 2.5, 0.2), '#243a4c', 'kaca', { p: [-1.6, 1.95, 7] }), b(kotak(11.2, 2.2, 0.26), '#2a3843', KACA_LAMPU, { p: [-1.6, 1.95, 7] }), [-4.4, -1.6, 1.2].map((x) => b(kotak(0.16, 2.6, 0.34), '#f7f3e8', 'plastik', { p: [x, 1.95, 7] })),
    b(kotak(2, 2.9, 0.24), '#7a4a2c', 'kayu', { p: [5.9, 1.6, 7] }), tenda(12.4, 3.5, 7, P, '#fdf6e6'), b(kotakHalus(9, 1.2, 0.3, 0.1), '#2b3550', 'plastik', { p: [0, 5.3, 7.1] }), b(kotakHalus(7.6, 0.45, 0.36, 0.1), '#ffd34d', LAMPU, { p: [0, 5.3, 7.12] }),
    b(kotak(2.4, 1.2, 2), '#cfd5dc', 'baja', { p: [4, 7.8, -2] }), [-4, 0, 4].map((x) => jendela(x, 4.2, -7, 1.8, 1.8)), [-1, 1].map((s) => [-3, 2].map((z) => jendela(s * 8, 3.8, z, 1.8, 2, PI / 2)))),
  rumah: () => gabung(
    b(kotak(14, 4.2, 11), P, 'beton', { p: [0, 2.1, -0.5] }), b(kotak(14.3, 0.6, 11.3), '#8a8076', 'batu', { p: [0, 0.3, -0.5] }), taruhKe(pelana(15.4, 12.6, 3.6, '#b5502f'), 0, 4.1, -0.5), b(kotak(1.3, 2.6, 1.3), '#a65c42', 'batu', { p: [4, 6.6, -2] }),
    b(kotak(1.8, 2.8, 0.2), '#6d4226', 'kayu', { p: [0, 1.7, 5.05] }), jendela(-4, 2.3, 5, 2.2, 1.7), jendela(4, 2.3, 5, 2.2, 1.7), b(kotak(4.4, 0.25, 2.6), '#d9cfc0', 'beton', { p: [0, 0.35, 6.2] }), taruhKe(pelana(4.6, 3.4, 1.1, '#b5502f'), 0, 3.4, 6), [-1, 1].map((s) => b(tabung(0.12, 0.12, 3.2, 8), '#ffffff', 'kayu', { p: [s * 2, 1.9, 7.2] })),
    [-1, 1].map((s) => jendela(s * 7, 2.3, -0.5, 2.2, 1.7, PI / 2)), [-5.6, -3, 3, 5.6].map((x) => b(bola(0.8, 8, 6), '#4f9a3c', 'daun', { p: [x, 0.5, 6], s: [1.2, 0.8, 0.8] }))),
  // satuan 1 × 1 × 1; jendelanya dari bahan
  gedung: () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
  menara: () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
  atapgedung: () => gabung(b(kotak(1.012, 0.014, 1.012), '#b9b4aa', 'beton', { p: [0, 1.0, 0] }), b(kotak(0.95, 0.018, 0.95), '#5f646b', 'beton', { p: [0, 1.003, 0] }), b(kotak(0.24, 0.07, 0.2), '#aeb4bb', 'baja', { p: [0.2, 1.04, 0.12] }), b(kotak(0.1, 0.05, 0.12), '#8d949c', 'baja', { p: [0.28, 1.03, -0.22] }), b(kotak(0.18, 0.11, 0.22), P, 'beton', { p: [-0.24, 1.055, -0.2] }), b(tabung(0.06, 0.06, 0.1, 12), '#7a5a42', 'kayu', { p: [-0.26, 1.07, 0.24] }), b(kotak(1.03, 0.02, 1.03), '#3a3f46', 'batu', { p: [0, 0.01, 0] })),
  atapmenara: () => gabung(b(kotak(1.02, 0.012, 1.02), '#7fe9ff', LAMPU, { p: [0, 0.99, 0] }), b(kotak(0.72, 0.09, 0.72), P, 'plastik', { p: [0, 1.04, 0] }), b(kotak(0.74, 0.012, 0.74), '#d59bff', LAMPU, { p: [0, 1.085, 0] }), b(tabung(0.012, 0.02, 0.3, 6), '#dfe6f5', 'krom', { p: [0.1, 1.2, 0.1] }), b(kotak(1.02, 0.008, 1.02), '#7fe9ff', LAMPU, { p: [0, 0.5, 0] }), b(kotak(1.04, 0.07, 1.04), '#33405e', 'baja', { p: [0, 0.035, 0] }), [-1, 1].map((s) => b(kotak(0.03, 1, 0.03), '#eef3ff', 'plastik', { p: [s * 0.5, 0.5, 0.5] }))),
  lampu: () => gabung(b(tabung(0.09, 0.14, 6.6, 8), '#4b5563', 'baja', { p: [0, 3.3, 0] }), b(tabung(0.24, 0.3, 0.6, 8), '#39424f', 'baja', { p: [0, 0.3, 0] }), b(tabung(0.06, 0.06, 2.4, 6), '#4b5563', 'baja', { p: [0, 6.7, 1], r: [PI / 2 - 0.15, 0, 0] }), b(kotakHalus(0.42, 0.16, 1, 0.06), '#39424f', 'baja', { p: [0, 6.9, 2.2] }), b(kotak(0.34, 0.08, 0.85), '#ffe7b0', LAMPU, { p: [0, 6.8, 2.2] })),
  lampumasa: () => gabung(b(kotakHalus(0.22, 6.4, 0.34, 0.08), '#e6ecf8', 'plastik', { p: [0, 3.2, 0] }), b(kotak(0.26, 5.6, 0.1), '#4fe3ff', LAMPU, { p: [0, 3.2, 0.16] }), b(kotakHalus(0.3, 0.2, 2.8, 0.08), '#e6ecf8', 'plastik', { p: [0, 6.4, 1.2] }), b(kotak(0.24, 0.06, 2.4), '#9be8ff', LAMPU, { p: [0, 6.28, 1.3] })),
  halte: () => gabung(b(kotakHalus(7, 0.25, 3, 0.1), '#2f7fc1', 'cat', { p: [0, 3.1, 0] }), [-3.1, 3.1].map((x) => b(tabung(0.09, 0.09, 3, 8), '#e9eef5', 'krom', { p: [x, 1.5, -1] })), b(kotak(6.2, 2, 0.08), '#bfe4f5', 'kaca', { p: [0, 1.6, -1.1] }), b(kotakHalus(4.4, 0.16, 0.7, 0.06), '#c98a4b', 'kayu', { p: [-0.4, 0.65, -0.6] }), b(tabung(0.08, 0.08, 4.4, 8), '#e9eef5', 'krom', { p: [4, 2.2, 0.6] }), b(tabung(0.75, 0.75, 0.14, 20), '#ffd23c', 'plastik', { p: [4, 4.4, 0.6], r: [PI / 2, 0, 0] }), b(kotakHalus(0.7, 0.42, 0.18, 0.06), '#1f3a66', 'plastik', { p: [4, 4.4, 0.62] }), b(kotak(6, 0.06, 2), '#fff1c4', LAMPU, { p: [0, 2.95, 0] })),
  kontainer: () => gabung(b(kotak(12.2, 2.85, 2.6), P, 'baja', { p: [0, 1.45, 0] }), Array.from({ length: 15 }, (_, i) => b(kotak(0.3, 2.5, 2.72), P, 'baja', { p: [-5.6 + i * 0.8, 1.45, 0] })), [-1, 1].map((s) => b(kotak(0.24, 2.9, 2.74), '#39424f', 'baja', { p: [s * 6, 1.45, 0] }))),
  pesawat: () => pesawatParkir(),
  surya: () => gabung(b(tabung(0.14, 0.2, 2, 8), '#aab4c2', 'baja', { p: [0, 1, 0] }), b(kotak(7, 0.14, 4), '#dfe6f0', 'baja', { p: [0, 2.2, 0], r: [0.5, 0, 0] }), [-1, 0, 1].map((i) => [-1, 1].map((j) => b(kotak(2.15, 0.1, 1.8), '#16397e', [0.6, 0.12, 0.02, -1], { p: [i * 2.3, 2.3 - j * 0.47, j * 0.86 + 0.05], r: [0.5, 0, 0] })))),
  kubah: () => gabung(b(new THREE.SphereGeometry(9, 28, 12, 0, PI * 2, 0, PI / 2), P, 'plastik'), b(tabung(9.3, 9.6, 1.1, 32), '#39486a', 'baja', { p: [0, 0.4, 0] }), [2.2, 4.6, 6.6].map((y) => b(new THREE.TorusGeometry(Math.sqrt(81 - y * y) + 0.04, 0.1, 6, 40), '#5fe3ff', LAMPU, { p: [0, y, 0], r: [PI / 2, 0, 0] })), b(kotakHalus(3.4, 3.4, 2, 0.3), '#39486a', 'baja', { p: [0, 1.7, 8.6] }), b(kotak(2.4, 2.6, 2.1), '#9be8ff', LAMPU, { p: [0, 1.5, 8.62] })),
  payung: () => gabung(b(tabung(0.05, 0.05, 2.6, 6), '#f4f1ea', 'kayu', { p: [0, 1.3, 0] }), b(new THREE.ConeGeometry(1.9, 0.8, 10), P, 'kain', { p: [0, 2.7, 0] }), [0, 1].map((i) => [b(kotakHalus(0.7, 0.14, 1.9, 0.05), i ? '#ffffff' : '#ff8a5c', 'kain', { p: [i ? 1.2 : -1.2, 0.35, 0.3], r: [-0.12, 0, 0] }), b(kotak(0.6, 0.3, 1.3), '#a87a4e', 'kayu', { p: [i ? 1.2 : -1.2, 0.14, 0.3] })])),
  gubuk: () => gabung(b(kotak(4.4, 0.3, 4), '#a97c50', 'kayu', { p: [0, 0.6, 0] }), [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => b(tabung(0.13, 0.15, 3.8, 7), '#8a5f39', 'batang', { p: [x * 1.9, 1.7, z * 1.7] })), b(new THREE.ConeGeometry(4, 2.2, 8), '#c8a15e', 'kain', { p: [0, 4.4, 0] }), b(new THREE.ConeGeometry(2.6, 1.3, 8), '#dbb877', 'kain', { p: [0, 5.2, 0] }), b(kotak(4.1, 1, 0.14), P, 'kayu', { p: [0, 1.2, 1.8] })),
  perahu: () => gabung(b(lambung(6.4, 2, 1), P, 'cat'), b(kotak(5, 0.1, 1.5), '#c79a63', 'kayu', { p: [0, 0.75, 0], r: [0, PI / 2, 0] }), b(tabung(0.07, 0.09, 5.6, 7), '#8a5f39', 'kayu', { p: [0, 3.4, 0.5] }), layar()),
  batu: () => gabung(b(gumpal(1.7, 2, 0.9, 3), '#8d8379', 'cadas', { p: [0, 0.6, 0], s: [1, 0.8, 1.1] }), b(gumpal(0.9, 2, 0.9, 8), '#7f766d', 'cadas', { p: [1.3, 0.25, 0.6] })),
  batusalju: () => gabung(b(gumpal(1.7, 2, 0.9, 5), (x, y, z, ny) => new THREE.Color(ny > 0.45 ? '#f3f8ff' : '#7f8796'), 'cadas', { p: [0, 0.6, 0], s: [1, 0.85, 1.1] }), b(gumpal(0.9, 1, 0.8, 9), '#f3f8ff', 'salju', { p: [1.2, 0.2, 0.7] })),
  kristal: () => gabung([[0, 0, 0, 1], [0.9, 0.5, 0.35, 0.6], [-0.8, 0.4, -0.4, 0.7], [0.2, -0.9, 0.3, 0.5], [-0.4, 0.9, -0.3, 0.45]].map(([x, z, r, s]) => b(new THREE.CylinderGeometry(0.02, 0.62, 4.2, 6), '#8fdcff', [0.1, 0.08, 0.28, -1], { p: [x, 1.9 * s, z], r: [z * 0.5, 0, r], s }))),
  tenda: () => gabung(taruhKe(pelana(4.4, 3.8, 2.6, P), 0, 0, 0), b(kotak(0.08, 1.7, 1.2), '#39424f', 'kain', { p: [2.15, 0.8, 0] })),
  tiang: () => gabung(b(tabung(0.055, 0.06, 1, 12), '#9aa0a8', 'beton', { p: [0, -0.5, 0], s: [20, 1, 20] })),
  pohon: () => gabung(pohonDaun(['#5fae3e', '#79c24c', '#4a9636'], { t: 4.6, r: 2.5, benih: 1, lebat: 0.8 })),
  pohonbunga: () => gabung(pohonDaun(['#ff9ec4', '#ffc2da', '#f27fae'], { t: 4.2, r: 2.3, benih: 4, lebat: 0.8 })),
  pohonhutan: () => gabung(pohonDaun(['#2f8a34', '#3fa03c', '#267a30'], { t: 7.4, r: 3.2, benih: 7, lebat: 0.75, kayu: '#5a4030' })),
  palem: () => gabung(palemDaun('#3f9b3a', 7.4)),
  semak: () => gabung(semakDaun('#5aa843', 1.1, 9)),
  pakis: () => gabung(pakis('#3f9c3a', 2)),
  cemara: () => gabung(cemaraDaun('#2f7a44', false)),
  pinussalju: () => gabung(cemaraDaun('#3d7a5a', true)),
  rumputan: () => gabung(rumputDaun('#6db347', 0.95, 3)),
};
const taruhKe = (g, x, y, z) => (g.translate(x, y, z), g);
export function lambung(p, l, t) {
  const g = new THREE.BoxGeometry(l, t, p, 4, 2, 10);
  const q = g.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)];
    const f = Math.max(0, z / (p / 2)) ** 2;
    const bawah = 0.5 - y / t;
    q.setXYZ(i, x * (1 - f * 0.96) * (1 - bawah * 0.45), y + t / 2 - 0.35 + f * 0.45 * (1 - bawah), z - bawah * f * 0.7);
  }
  g.computeVertexNormals();
  return g;
}
const layar = () => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.4, 0.4, 0, 1.4, -2.6, 0, 6, 0.4, 0, 1.4, -2.6, 0, 1.4, 0.4, 0, 6, 0.4], 3));
  g.computeVertexNormals();
  return b(g, '#fffaf0', 'kain');
};
function pesawatParkir() {
  const s = [];
  const badan = new THREE.CapsuleGeometry(1.7, 15, 8, 18).rotateX(PI / 2);
  s.push(b(badan, (x, y) => new THREE.Color(y > 0.1 ? '#fbfcff' : y > -0.35 ? P : '#dfe5ee'), 'cat', { p: [0, 3.1, 0] }));
  s.push(b(new THREE.CapsuleGeometry(1.72, 1, 6, 16).rotateX(PI / 2), '#1d3350', 'kaca', { p: [0, 3.55, 7.7], s: [0.8, 0.5, 0.7] }));
  for (let i = 0; i < 9; i++) for (const k of [-1, 1]) s.push(b(kotak(0.08, 0.5, 0.42), '#1d3350', 'kaca', { p: [k * 1.66, 3.55, 5 - i * 1.3] }));
  for (const k of [-1, 1]) {
    s.push(b(kotak(9.5, 0.28, 2.9), '#eef2f8', 'cat', { p: [k * 5.6, 2.6, -0.6], r: [0, k * 0.28, k * 0.07] }), b(kotak(0.24, 1.5, 1.6), P, 'cat', { p: [k * 10.2, 3.6, -2] }), b(tabung(0.85, 0.7, 2.6, 16), P, 'cat', { p: [k * 4.4, 1.7, 0.8], r: [PI / 2, 0, 0] }), b(tabung(0.7, 0.7, 0.1, 16), '#2a3040', 'baja', { p: [k * 4.4, 1.7, 2.12], r: [PI / 2, 0, 0] }), b(kotak(4, 0.2, 1.7), '#eef2f8', 'cat', { p: [k * 2, 3.8, -8.3], r: [0, k * 0.3, 0] }), b(tabung(0.45, 0.45, 0.5, 12), '#22262f', 'karet', { p: [k * 1.5, 0.45, -1], r: [0, 0, PI / 2] }));
  }
  s.push(b(kotak(0.28, 4.6, 2.6), P, 'cat', { p: [0, 6, -8.4], r: [-0.4, 0, 0] }), b(tabung(0.4, 0.4, 0.4, 12), '#22262f', 'karet', { p: [0, 0.4, 6], r: [0, 0, PI / 2] }), b(tabung(0.12, 0.12, 1.8, 6), '#9aa4b4', 'baja', { p: [0, 1.3, 6] }));
  return gabung(s);
}
/** jenis → [nama bahan, jarak pandang dibanding jarak benda kecil, bayangan] */
export const SIFAT_BENDA = {
  toko: ['kota', 2.4, 1], rumah: ['kota', 2.4, 1], gedung: ['gedung', 3.4, 1], atapgedung: ['kota', 2.6, 0], menara: ['menara', 3.4, 1], atapmenara: ['kota', 2.8, 0], lampu: ['kota', 1, 1], lampumasa: ['kota', 1.2, 1], halte: ['kota', 1.4, 1], kontainer: ['kota', 2, 1], pesawat: ['kota', 2.4, 1], surya: ['kota', 1.5, 1], kubah: ['kota', 2.4, 1], payung: ['kota', 1.1, 1], gubuk: ['kota', 1.7, 1], perahu: ['kota', 1.8, 0], batu: ['kota', 1, 1], batusalju: ['kota', 1, 1], kristal: ['kota', 1.4, 0], tenda: ['kota', 1.3, 1],
  pohon: ['rimbun', 1.25, 1], pohonbunga: ['rimbun', 1.25, 1], pohonhutan: ['rimbun', 1.35, 1], palem: ['rimbun', 1.25, 1], semak: ['rimbun', 0.6, 0], pakis: ['rimbun', 0.5, 0], cemara: ['rimbun', 1.3, 1], pinussalju: ['rimbun', 1.4, 1],
};
const simpan = new Map();
export function bentuk(j) {
  if (!simpan.has(j)) {
    const g = BUAT[j]();
    g.userData.tetap = true;
    g.computeBoundingSphere();
    simpan.set(j, g);
  }
  return simpan.get(j);
}

