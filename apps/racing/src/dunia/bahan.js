/**
 * Satu bahan PBR serbaguna: warna, kelogaman, kekasaran, dan pijar menempel di titik, jadi kart, bangunan, dan pohon
 * cukup satu program kartu grafis dan benda berbeda bahan bisa digabung menjadi satu kali gambar.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bagian } from '../../../ekspedisi/src/dunia/alat.js';

export { bola, gumpal, helai, kapsul, kotak, kotakHalus, tabung } from '../../../ekspedisi/src/dunia/alat.js';
export const jam = { value: 0 };
export const angin = { value: 1 };

/** [logam, kasar, pijar] */
export const SIFAT = { cat: [0.55, 0.24, 0], krom: [1, 0.14, 0], baja: [0.85, 0.42, 0], karet: [0, 0.92, 0], kain: [0, 0.8, 0], bulu: [0, 0.95, 0], plastik: [0, 0.35, 0], kaca: [0.35, 0.05, 0], kayu: [0, 0.85, 0], batu: [0, 0.93, 0], daun: [0, 0.78, 0], es: [0.1, 0.12, 0.12], pijar: [0, 0.6, 1], redup: [0, 0.6, 0.45] };
/** Satu potongan benda. sifat = nama di SIFAT atau [logam, kasar, pijar]. */
export function b(geo, warna, sifat = 'plastik', letak) {
  const g = bagian(geo, warna, letak);
  const [l, k, p] = typeof sifat === 'string' ? SIFAT[sifat] : sifat;
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) (a[i * 3] = l), (a[i * 3 + 1] = k), (a[i * 3 + 2] = p);
  g.setAttribute('sifat', new THREE.BufferAttribute(a, 3));
  return g;
}
export const gabung = (...d) => mergeGeometries(d.flat(Infinity).filter(Boolean), false);
const m4 = new THREE.Matrix4();
/** Salinan geometri di tempat lain. */
export const taruh = (g, x, y, z, a = 0, s = 1) => g.clone().applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)));

export function serba({ ayun = 0, ...o } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, ...o });
  m.onBeforeCompile = (s) => {
    s.uniforms.uJam = jam;
    s.uniforms.uAngin = angin;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 sifat; varying vec3 vSifat; uniform float uJam, uAngin;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSifat = sifat;
        ${ayun ? `
        #ifdef USE_INSTANCING
          float fase = instanceMatrix[3].x * .31 + instanceMatrix[3].z * .23;
        #else
          float fase = position.x * .1;
        #endif
        float goyang = ${ayun.toFixed(3)} * uAngin * max(0., position.y - .6);
        transformed.x += sin(uJam * 1.7 + fase) * goyang + goyang * .4 * (uAngin - 1.);
        transformed.z += cos(uJam * 1.3 + fase * 1.7) * goyang * .7;` : ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSifat;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * vSifat.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vSifat.x;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vSifat.z * 1.3; diffuseColor.rgb *= 1. - vSifat.z * .7;');
  };
  m.customProgramCacheKey = () => `serba${ayun}`;
  return m;
}
export const BAHAN = { serba: serba(), dua: serba({ side: THREE.DoubleSide }), daun: serba({ ayun: 0.022, side: THREE.DoubleSide }), gemulai: serba({ ayun: 0.05, side: THREE.DoubleSide }) };
for (const m of Object.values(BAHAN)) m.userData.tetap = true;

/** Derau untuk dipakai di dalam shader. */
export const DERAU = `
  float acak(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float derau(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(acak(i), acak(i + vec2(1, 0)), f.x), mix(acak(i + vec2(0, 1)), acak(i + vec2(1, 1)), f.x), f.y); }`;

/** Gedung: jendela menyala dihitung di kartu grafis dari ukuran bangunannya, tanpa gambar. */
export function bahanGedung({ nyala = 0, kaca = '#22304a', lampu = ['#ffd9a0', '#9fd8ff'] } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: false, roughness: 0.75, metalness: 0.1 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uKaca: { value: new THREE.Color(kaca) }, uL1: { value: new THREE.Color(lampu[0]) }, uL2: { value: new THREE.Color(lampu[1]) }, uNyala: { value: nyala } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vN0; flat varying float vA;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 besar = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vA = fract(instanceMatrix[3].x * .137 + instanceMatrix[3].z * .271);
      #else
        vec3 besar = vec3(1.); vA = 0.;
      #endif
      vP = position * besar; vN0 = normal;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vP; varying vec3 vN0; flat varying float vA; uniform vec3 uKaca, uL1, uL2; uniform float uNyala; ${DERAU}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 w = abs(vN0.x) > .5 ? vP.zy : vP.xy; vec2 g = w / vec2(1.9, 2.6); vec2 c = fract(g); vec2 id = floor(g);
        float jendela = abs(vN0.y) > .5 ? 0. : step(.16, c.x) * step(c.x, .84) * step(.22, c.y) * step(c.y, .8) * step(1.2, vP.y);
        float hidup = step(1. - uNyala, acak(id + vA * 91.)); vec3 lampu = mix(uL1, uL2, step(.62, acak(id.yx + vA * 37.))) * (.45 + .75 * acak(id + 7.));
        diffuseColor.rgb = mix(diffuseColor.rgb, uKaca, jendela);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .12, jendela);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(metalness, .7, jendela);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lampu * jendela * hidup * 1.15;');
  };
  m.customProgramCacheKey = () => 'gedung';
  return m;
}
