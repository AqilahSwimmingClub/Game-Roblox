/**
 * Satu bahan PBR serbaguna: warna, kelogaman, kekasaran, dan pijar menempel di titik, jadi kart, bangunan, dan pohon
 * cukup satu program kartu grafis dan benda berbeda bahan bisa digabung menjadi satu kali gambar.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bagian } from '../../../ekspedisi/src/dunia/alat.js';

import { gumpal as gumpalKasar } from '../../../ekspedisi/src/dunia/alat.js';
import { LAPIS, RINCI, mutu, uDaun, uDetail } from './tekstur.js';
export { bola, helai, kapsul, kotak, kotakHalus, tabung } from '../../../ekspedisi/src/dunia/alat.js';
/** Derau untuk dipakai di dalam shader. */
export const DERAU = `
  float acak(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float derau(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(acak(i), acak(i + vec2(1, 0)), f.x), mix(acak(i + vec2(0, 1)), acak(i + vec2(1, 1)), f.x), f.y); }`;

export const jam = { value: 0 };
export const angin = { value: 1 };

const { kain, bulu, batu, papan, kulitKayu, logam, kulit, sisik, cadas } = LAPIS;
/** [logam, kasar, pijar, lapis detail (−1 = polos)] */
export const SIFAT = { cat: [0.45, 0.2, 0, -1], krom: [1, 0.12, 0, -1], baja: [0.85, 0.42, 0, logam], karet: [0, 0.9, 0, kulit], kain: [0, 0.85, 0, kain], bulu: [0, 0.95, 0, bulu], rambut: [0, 0.6, 0, bulu + 0.4], kulit: [0, 0.52, 0, kulit], sisik: [0, 0.45, 0, sisik], plastik: [0, 0.35, 0, -1], kaca: [0.35, 0.05, 0, -1], kayu: [0, 0.8, 0, papan], batang: [0, 0.9, 0, kulitKayu], batu: [0, 0.93, 0, batu], cadas: [0, 0.93, 0, cadas], beton: [0, 0.88, 0, LAPIS.beton], salju: [0, 0.9, 0, LAPIS.salju], daun: [0, 0.78, 0, -1], es: [0.1, 0.12, 0.12, -1], pijar: [0, 0.6, 1, -1], redup: [0, 0.6, 0.45, -1] };
/** Satu potongan benda. sifat = nama di SIFAT atau [logam, kasar, pijar, lapis?]. */
export function b(geo, warna, sifat = 'plastik', letak) {
  const g = bagian(geo, warna, letak);
  const [l, k, p, d = -1] = typeof sifat === 'string' ? SIFAT[sifat] : sifat;
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) (a[i * 4] = l), (a[i * 4 + 1] = k), (a[i * 4 + 2] = p), (a[i * 4 + 3] = d);
  g.setAttribute('sifat', new THREE.BufferAttribute(a, 4));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2).fill(0.992), 2).setXY(0, 0.992, 0.008));
  for (let i = 0; i < n; i++) g.attributes.uv.setXY(i, 0.992, 0.008); // bintik penuh di atlas daun
  return g;
}
/** Gumpalan batu atau bukit dengan permukaan halus; lekuk kecilnya dari tekstur. */
export function gumpal(r, rinci, kasar, benih = 0) {
  const g = gumpalKasar(r, rinci, kasar, benih);
  for (const x of ['uv', 'normal']) g.deleteAttribute(x);
  const h = mergeVertices(g, r * 1e-3);
  h.computeVertexNormals();
  return h;
}
export const gabung = (...d) => mergeGeometries(d.flat(Infinity).filter(Boolean), false);
const m4 = new THREE.Matrix4();
/** Salinan geometri di tempat lain. */
export const taruh = (g, x, y, z, a = 0, s = 1) => g.clone().applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)));

/**
 * ayun: kuat goyangan angin. daun: memakai atlas daun (dipotong transparan, cahaya dari dua sisi). selubung: lapisan bulu pembalap,
 * digambar sebagai InstancedMesh; tiap salinan satu lapis lebih jauh dari kulit.
 */
export function serba({ ayun = 0, daun = false, selubung = 0, ...o } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, ...o });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uJam: jam, uAngin: angin, uDetail, uDaun });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 sifat; varying vec3 vSifat; flat varying float vLapis; varying vec3 vP0; varying vec3 vN0; uniform float uJam, uAngin; ${daun ? 'varying vec2 vDaun;' : ''} ${selubung ? 'varying float vKulit;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSifat = sifat.xyz; vLapis = sifat.w; vP0 = position; vN0 = normal; ${daun ? 'vDaun = uv;' : ''}
        ${selubung ? `vKulit = (float(gl_InstanceID) + 1.) / ${selubung.toFixed(1)}; transformed += (normal * .048 + vec3(0., -.018, -.014) * vKulit) * vKulit * mix(1., .22, smoothstep(.16, .36, position.z)); if (abs(sifat.w - 12.) > .1) transformed = vec3(0.);` : ''}
        ${ayun ? `
        #ifdef USE_INSTANCING
          float fase = instanceMatrix[3].x * .31 + instanceMatrix[3].z * .23;
        #else
          float fase = position.x * .1;
        #endif
        float goyang = ${ayun.toFixed(3)} * uAngin * max(0., position.y - .6);
        transformed.x += sin(uJam * 1.7 + fase) * goyang + goyang * .4 * (uAngin - 1.);
        transformed.z += cos(uJam * 1.3 + fase * 1.7) * goyang * .7;
        ${daun ? 'transformed.y += sin(uJam * 3.1 + position.x * 1.7 + position.z * 1.3 + fase) * .03 * uAngin * step(.01, 1. - step(.99, uv.x));' : ''}` : ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSifat; flat varying float vLapis; varying vec3 vP0; varying vec3 vN0; ${daun ? 'uniform sampler2D uDaun; varying vec2 vDaun;' : ''} ${selubung ? `varying float vKulit; ${DERAU}` : ''} ${RINCI}
        vec3 gRinci; int gLapis;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${daun ? `vec2 du = vDaun * 1024.; float mip = max(0., .5 * log2(max(dot(dFdx(du), dFdx(du)), dot(dFdy(du), dFdy(du))))); vec4 dn = texture2D(uDaun, vDaun); if (dn.a * (1. + mip * .3) < .5) discard; diffuseColor.rgb *= dn.rgb * 1.55;` : ''}
        ${selubung ? `{ vec3 a = abs(vN0); vec2 q = (a.y > a.x && a.y > a.z ? vP0.xz : a.x > a.z ? vP0.zy : vP0.xy) * 88.; q.y *= .62; vec2 i = floor(q); if (vLapis < 11.9 || acak(i) * (1.25 - .55 * length(fract(q) - .5)) < vKulit) discard; diffuseColor.rgb *= .7 + .42 * vKulit; }` : ''}
        gLapis = int(vLapis); gRinci = vec3(.5, 0., 0.);
        if (vLapis > -.5) { gRinci = rinciTri(vP0, vN0, gLapis, 1.); float kc = gLapis == 2 ? .5 : gLapis == 15 ? .35 : gLapis == 10 ? .5 : gLapis == 12 ? .75 : 1.; diffuseColor.rgb *= 1. + (gRinci.x - .5) * 1.7 * kc; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness * vSifat.y * (1.12 - .25 * gRinci.x), .04, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vSifat.x;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${daun ? 'normal = normalize(vNormal);' : ''}
        ${mutu.ringan ? '' : `if (vLapis > -.5) normal = lekukkan(-vViewPosition, normal, gRinci.yz);`}
        // bulu dan kain menangkap cahaya di tepi siluetnya
        ${mutu.ringan ? '' : `if (gLapis == 12 || gLapis == 11) { float tp = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.6); diffuseColor.rgb = mix(diffuseColor.rgb, min(vec3(1.), diffuseColor.rgb * 1.5 + .12), tp * (gLapis == 12 ? .8 : .4)); }`}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vSifat.z * 1.3; diffuseColor.rgb *= 1. - vSifat.z * .7;');
  };
  m.customProgramCacheKey = () => `serba${ayun}${daun}${selubung}${mutu.ringan}`;
  return m;
}
export const BAHAN = { serba: serba(), dua: serba({ side: THREE.DoubleSide }), daun: serba({ ayun: 0.022, side: THREE.DoubleSide }), gemulai: serba({ ayun: 0.05, side: THREE.DoubleSide }), rimbun: serba({ ayun: 0.022, side: THREE.DoubleSide, daun: true }), rumput: serba({ ayun: 0.09, side: THREE.DoubleSide, daun: true }) };
/** Bayangan daun mengikuti bentuk daunnya, bukan kotak kartunya. */
export const bayanganDaun = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.5, side: THREE.DoubleSide });
bayanganDaun.userData.tetap = true;
for (const m of Object.values(BAHAN)) m.userData.tetap = true;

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
