/** Bentuk 3D rintangan. Letaknya dari balap/rintangan.js; yang jauh dari kamera tidak dihitung dan tidak digambar. */
import * as THREE from 'three';
import { LEBAR, TEPI } from '../balap/fisika.js';
import { bagian } from '../balap/rintangan.js';
import { BAHAN, DERAU, b, bola, gabung, gumpal, jam, kotak, kotakHalus, tabung } from './bahan.js';
import { pita } from './jalan.js';
import { bungkusJarak } from './lintasan.js';

const { PI, sin, cos, random, min, max, abs } = Math;
const o = new THREE.Object3D();
o.rotation.order = 'YXZ';
const W = new THREE.Color();
const C = (x) => new THREE.Color(x);
const R = 1.35;
const BAYANG = '#1b1d22';

const roda = (x, z, r = 0.45) => gabung(b(tabung(r, r, 0.36, 14), BAYANG, 'karet', { p: [x, r, z], r: [0, 0, PI / 2] }), b(tabung(r * 0.55, r * 0.55, 0.4, 10), '#aeb6c2', 'baja', { p: [x, r, z], r: [0, 0, PI / 2] }));
const lampu = (z, w, y = 0.8, x = 0.75) => [-1, 1].map((s) => b(kotakHalus(0.34, 0.2, 0.1, 0.03), w, 'pijar', { p: [s * x, y, z] }));
const guling = (w, gelang) => gabung(b(tabung(R, R, 2.4, 22), w, 'kayu', { r: [PI / 2, 0, 0] }), ...gelang.map(([z, x, r = 1.03]) => b(tabung(R * r, R * r, 0.2, 22), x, 'baja', { p: [0, 0, z], r: [PI / 2, 0, 0] })));

/** Bentuk benda bergerak; titik nol di pusat benda gelinding, atau di tanah untuk kendaraan. */
const BENTUK = {
  batu: (a) => b(gumpal(R, 3, 0.55, 5), (_x, y) => C(a.tanah?.batu ?? '#8a8a8a').multiplyScalar(1.05 + 0.1 * y), 'cadas'),
  bara: () => gabung(b(gumpal(R, 3, 0.7, 5), '#33292a', 'batu'), b(gumpal(R * 0.965, 3, 0.55, 9), '#ff6a1a', 'pijar')),
  salju: () => b(gumpal(R * 1.05, 3, 0.4, 4), '#f6fafe', 'salju'),
  es: () => b(gumpal(R, 2, 0.6, 3), (_x, y) => C('#a9c6f5').lerp(C('#ffffff'), 0.4 + y * 0.3), 'es'),
  bola: () => b(bola(R, 28, 18), (x, y, z) => C(y > R * 0.93 || y < -R * 0.93 ? '#ffffff' : ['#ff4a42', '#ffffff', '#2f9be8', '#ffffff', '#ffd23c', '#ffffff'][Math.floor(((Math.atan2(x, z) + PI) / (PI * 2)) * 6) % 6]), 'plastik', { r: [PI / 2, 0, 0] }),
  tong: () => gabung(guling('#c4452e', [[-1.1, '#8f949c'], [-0.4, '#a83a26'], [0.4, '#a83a26'], [1.1, '#8f949c']]), ...[-1, 1].map((s) => b(tabung(R * 0.9, R * 0.9, 0.06, 20), '#d8573c', 'cat', { p: [0, 0, s * 1.2], r: [PI / 2, 0, 0] })), ...[-1, 1].map((s) => b(kotak(1.5, 0.3, 0.05), '#ffd21f', 'plastik', { p: [0, 0, s * 1.24], r: [0, 0, 0.7] }))),
  jerami: () => gabung(b(tabung(R, R, 2.3, 26), (x, y) => C('#d9b252').multiplyScalar(0.8 + 0.35 * abs(sin(x * 19 + y * 13))), 'kain', { r: [PI / 2, 0, 0] }), ...[-1, 1].flatMap((s) => [1.05, 0.72, 0.4].map((r, i) => b(new THREE.TorusGeometry(r, 0.07, 5, 22), i % 2 ? '#b98d35' : '#e6c468', 'kain', { p: [0, 0, s * 1.15] }))), ...[-0.6, 0.6].map((z) => b(tabung(R * 1.012, R * 1.012, 0.07, 24), '#f2efe2', 'kain', { p: [0, 0, z], r: [PI / 2, 0, 0] }))),
  kayu: () => gabung(b(tabung(R * 0.8, R * 0.86, 3.2, 14), '#6d5238', 'batang', { r: [PI / 2, 0, 0] }), ...[-1, 1].flatMap((s) => [0.95, 0.6, 0.3].map((r, i) => b(tabung(r, r, 0.04, 16), ['#c79a62', '#a87a45', '#d4ab74'][i], 'kayu', { p: [0, 0, s * (1.61 + i * 0.01)], r: [PI / 2, 0, 0] }))), b(tabung(0.12, 0.2, 0.9, 7), '#5d452f', 'kayu', { p: [0.4, 1.2, 0.5], r: [0, 0, -0.4] })),
  mobil: () => gabung(b(kotakHalus(2.3, 0.75, 4.9, 0.26), '#ffffff', 'cat', { p: [0, 0.85, 0] }), b(kotakHalus(1.95, 0.75, 2.6, 0.3), '#151b26', 'kaca', { p: [0, 1.5, -0.25] }), b(kotakHalus(1.85, 0.12, 1.9, 0.05), '#ffffff', 'cat', { p: [0, 1.87, -0.3] }), ...[-1, 1].flatMap((s) => [-1.5, 1.5].map((z) => roda(s * 1.02, z))), ...lampu(2.45, '#fff6d8'), ...lampu(-2.45, '#ff2a2a', 0.95), b(kotakHalus(1.1, 0.24, 0.06, 0.02), '#f4f4f4', 'plastik', { p: [0, 0.62, -2.46] })),
  traktor: () => gabung(b(kotakHalus(1.1, 0.95, 2.3, 0.18), '#ffffff', 'cat', { p: [0, 1.35, 1.1] }), b(kotakHalus(1.7, 0.4, 1.8, 0.12), '#ffffff', 'cat', { p: [0, 1.15, -0.8] }), ...[-0.75, 0.75].flatMap((x) => [-1.5, 0.05].map((z) => b(tabung(0.05, 0.05, 1.7, 6), BAYANG, 'baja', { p: [x, 2.1, z] }))), b(kotakHalus(1.9, 0.14, 2, 0.06), '#ffffff', 'cat', { p: [0, 3, -0.7] }), b(tabung(0.07, 0.07, 1.1, 8), '#3a3d44', 'baja', { p: [0.3, 2.2, 1.7] }), b(kotakHalus(0.9, 0.6, 0.1, 0.03), '#23262d', 'baja', { p: [0, 1.4, 2.26] }), roda(1.1, -1.2, 0.95), roda(-1.1, -1.2, 0.95), roda(0.85, 1.6, 0.55), roda(-0.85, 1.6, 0.55), ...lampu(2.3, '#fff3c8', 1.75, 0.35), ...lampu(-1.75, '#ff3a2a', 1.2, 0.6), b(bola(0.34, 12, 9), '#e3b98c', 'kain', { p: [0, 2.35, -0.8] }), b(new THREE.ConeGeometry(0.62, 0.42, 14), '#d9b45a', 'kain', { p: [0, 2.72, -0.8] })),
  becak: () => gabung(b(kotakHalus(1.9, 0.5, 1.5, 0.16), '#ffffff', 'cat', { p: [0, 0.95, 1] }), b(kotakHalus(1.8, 1, 0.2, 0.08), '#ffd23c', 'kain', { p: [0, 1.6, 0.35] }), b(new THREE.CylinderGeometry(1.15, 1.15, 2, 14, 1, true, 0, PI), '#ffffff', 'kain', { p: [0, 1.95, 0.85], r: [0, 0, PI / 2] }), ...[-1, 1].map((s) => roda(s * 1.05, 1.2, 0.62)), roda(0, -1.7, 0.62), b(tabung(0.06, 0.06, 2.5, 7), '#c9ced6', 'krom', { p: [0, 1, -0.6], r: [PI / 2 - 0.12, 0, 0] }), b(kotakHalus(0.34, 0.12, 0.5, 0.05), BAYANG, 'karet', { p: [0, 1.45, -1.5] }), b(new THREE.CapsuleGeometry(0.28, 0.6, 4, 10), '#3a7fc0', 'kain', { p: [0, 2, -1.4] }), b(bola(0.26, 12, 9), '#d9a57c', 'kain', { p: [0, 2.72, -1.35] }), b(tabung(0.3, 0.42, 0.14, 12), '#e8dcc0', 'kain', { p: [0, 2.93, -1.35] }), ...lampu(1.8, '#ffe3a0', 1, 0.8), ...[-1, 1].map((s) => b(bola(0.2, 9, 7), '#ff4a2e', 'pijar', { p: [s * 1, 2.95, 0.85] }))),
  forklift: () => gabung(b(kotakHalus(1.8, 1, 2.4, 0.2), '#ffffff', 'cat', { p: [0, 0.95, -0.9] }), b(kotakHalus(1.7, 0.7, 0.6, 0.15), '#2a2e36', 'baja', { p: [0, 1.2, -2.1] }), ...[-0.75, 0.75].flatMap((x) => [-1.7, 0.2].map((z) => b(tabung(0.06, 0.06, 1.7, 6), BAYANG, 'baja', { p: [x, 2.2, z] }))), b(kotakHalus(1.8, 0.12, 2.1, 0.05), '#2a2e36', 'baja', { p: [0, 3.05, -0.75] }), ...[-0.55, 0.55].flatMap((x) => [b(kotak(0.16, 3.2, 0.16), '#3a404c', 'baja', { p: [x, 1.8, 0.55] }), b(kotak(0.2, 0.1, 1.9), '#aab2be', 'krom', { p: [x, 0.35, 1.5] })]), b(kotakHalus(1.9, 1.3, 1.5, 0.05), '#b9854a', 'kayu', { p: [0, 1.08, 1.6] }), ...[-1, 1].flatMap((s) => [-1.7, 0].map((z) => roda(s * 0.95, z, 0.5))), b(bola(0.3, 12, 9), '#ffd23c', 'plastik', { p: [0, 2.35, -0.8] }), b(tabung(0.12, 0.14, 0.2, 9), '#ff8a1a', 'pijar', { p: [0, 3.2, -0.75] }), ...lampu(-2.42, '#ff2a2a', 1)),
  rover: () => gabung(b(kotakHalus(2, 0.6, 3.6, 0.2), '#ffffff', [0.3, 0.35, 0], { p: [0, 1.15, 0] }), b(bola(0.8, 18, 12), '#2f6a9a', 'kaca', { p: [0, 1.6, 0.9], s: [1, 0.85, 1.1] }), b(kotakHalus(1.9, 0.08, 1.6, 0.03), '#173a86', [0.6, 0.15, 0.05], { p: [0, 2.15, -1], r: [0.12, 0, 0] }), b(tabung(0.04, 0.04, 1.6, 6), '#c3cad6', 'krom', { p: [0.7, 2.2, -0.2] }), b(bola(0.12, 8, 6), '#ff4a3a', 'pijar', { p: [0.7, 3, -0.2] }), ...[-1, 1].flatMap((s) => [-1.5, 0, 1.5].map((z) => roda(s * 1.12, z, 0.52))), ...lampu(1.85, '#ffffff', 1.1, 0.7), ...lampu(-1.85, '#ff3a2a', 1.2, 0.7)),
};
const WARNA = { mobil: ['#d8322a', '#f4f5f7', '#2f6fc0', '#f2b21c', '#3b4048', '#2f9a6a'], traktor: ['#c8372a', '#2f7a3f', '#e8a02a'], becak: ['#2f8fd0', '#d8392e', '#35a35a', '#e89a2a'], forklift: ['#f2b21c', '#e2662a'], rover: ['#f2f4f8', '#ffb04a'] };
const SEMBUR = { lava: { w: '#ff6a14', w2: '#ffd04a', nyala: true, dasar: '#ff5a10' }, uap: { w: '#eef4fa', w2: '#ffffff', dasar: '#5a6272' }, gas: { w: '#a9d86a', w2: '#e2f7b0', dasar: '#39442c' }, debu: { w: '#b9bbc4', w2: '#e8e9ee', dasar: '#63656d' } };

/** Lapisan tipis di atas jalan dengan tepi tak beraturan: lumpur, pasir hisap, atau es. */
function lapisan(L, dari, sampai, l0, l1, warna, { bulat = false, kasar = 0.3, gelombang = 1.2, a = 1 }) {
  const tengah = (dari + sampai) / 2;
  const profil = Array.from({ length: 7 }, (_, i) => [l1 + ((l0 - l1) * i) / 6, 0.085]).reverse();
  const g = pita(L, profil, { dari, sampai, langkah: 1.2 });
  const u = g.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) - (l0 + l1) / 2) / ((l1 - l0) / 2), (u.getY(i) - tengah) / ((sampai - dari) / 2));
  const m = new THREE.MeshStandardMaterial({ color: warna, roughness: kasar, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.uJam = jam;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vU; varying vec3 vDunia;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = uv; vDunia = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vU; varying vec3 vDunia; uniform float uJam; ${DERAU}`)
      .replace('#include <color_fragment>', `vec2 q = vDunia.xz; float n = derau(q * 1.1) * .6 + derau(q * 3.1) * .4;
        float tepi = ${bulat ? 'length(vU)' : 'max(smoothstep(.72, 1., abs(vU.x)), smoothstep(.9, 1., abs(vU.y)))'}; float k = ${bulat ? 'smoothstep(1.04, .82, tepi + (n - .5) * .3)' : 'smoothstep(.95, .3, tepi + (n - .5) * .7)'};
        ${bulat ? 'float cincin = sin(length(vU * vec2(1., 2.)) * 13. - uJam * 1.1 + n * 5.); diffuseColor.rgb *= .72 + .5 * n + .07 * cincin;' : 'float retak = smoothstep(.04, 0., abs(derau(q * .7 + n * .4) - .5)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), retak * .6 + n * .18);'}
        diffuseColor.a = k * ${a.toFixed(2)};`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 qn = vDunia.xz * ${gelombang.toFixed(1)}; float h0 = derau(qn), hx = derau(qn + vec2(.15, 0.)), hz = derau(qn + vec2(0., .15)); normal = normalize(normal - (viewMatrix * vec4(hx - h0, 0., hz - h0, 0.)).xyz * ${bulat ? '.8' : '.2'}); }`);
  };
  m.customProgramCacheKey = () => `lapisan-${bulat}-${gelombang}-${a}`;
  const x = new THREE.Mesh(g, m);
  x.receiveShadow = true;
  x.renderOrder = 1;
  return x;
}

function tandaBahaya() {
  const k = document.createElement('canvas');
  k.width = k.height = 128;
  const g = k.getContext('2d');
  g.beginPath();
  g.moveTo(64, 8);
  g.lineTo(122, 114);
  g.lineTo(6, 114);
  g.closePath();
  g.fillStyle = '#ffca1c';
  g.fill();
  g.lineWidth = 10;
  g.lineJoin = 'round';
  g.strokeStyle = '#1a1c22';
  g.stroke();
  g.fillStyle = '#1a1c22';
  g.font = '900 74px Arial, sans-serif';
  g.textAlign = 'center';
  g.fillText('!', 64, 102);
  const t = new THREE.CanvasTexture(k);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Rintangan3D {
  constructor(K, efek) {
    const { L, a, scene } = K;
    Object.assign(this, { L, a, efek, daftar: [] });
    const g = (this.grup = new THREE.Group());
    g.userData.gerak = true;
    const statis = [];
    const pasang = (geo, bahan, n, warna) => {
      const m = new THREE.InstancedMesh(geo, bahan, n);
      m.frustumCulled = false;
      m.castShadow = true;
      m.receiveShadow = true;
      if (warna) for (let i = 0; i < n; i++) m.setColorAt(i, W.set(warna[i % warna.length]));
      g.add(m);
      return m;
    };
    const di = (d, l, h, geo) => {
      const q = L.titik(d, l, h);
      o.position.set(q.x, q.y, q.z);
      o.rotation.set(0, q.a, 0);
      o.scale.setScalar(1);
      o.updateMatrix();
      statis.push(geo.applyMatrix4(o.matrix));
    };
    for (const r of L.rintangan) {
      const x = { r, m: null };
      if (r.j === 'gelinding') x.m = pasang(BENTUK[r.rupa](a), BAHAN.serba, 2);
      if (r.j === 'lewat') x.m = pasang(BENTUK[r.rupa](a), BAHAN.serba, r.n ?? 3, WARNA[r.rupa]);
      if (r.j === 'derek') {
        x.m = pasang(gabung(b(kotak(5, 2.5, 2.6), '#d8432e', [0.35, 0.5, 0], { p: [0, 1.25, 0] }), ...Array.from({ length: 10 }, (_, i) => [-1, 1].map((s) => b(kotak(0.2, 2.2, 0.07), '#b23322', [0.35, 0.5, 0], { p: [-2.2 + i * 0.49, 1.25, s * 1.32] }))), ...[-1, 1].flatMap((s) => [-1, 1].map((z) => b(tabung(0.045, 0.045, 6.2, 5), BAYANG, 'baja', { p: [s * 1.1, 5.6, z * 0.6], r: [z * 0.09, 0, -s * -0.17] }))), b(kotakHalus(1.7, 0.7, 1.7, 0.1), '#2a2e36', 'baja', { p: [0, 8.6, 0] })), BAHAN.serba, 1);
        di(r.d, 0, 0, gabung(...[-1, 1].flatMap((s) => [-1.6, 1.6].map((z) => b(kotakHalus(0.8, 11, 0.8, 0.08), '#f0a21e', [0.4, 0.45, 0], { p: [s * 12.7, 4.6, z] }))), ...[-1.1, 1.1].map((z) => b(kotakHalus(27, 0.9, 0.7, 0.08), '#f0a21e', [0.4, 0.45, 0], { p: [0, 9.9, z] })), ...Array.from({ length: 8 }, (_, i) => b(kotak(1.3, 0.94, 0.05), BAYANG, 'plastik', { p: [-11.4 + i * 3.25, 9.9, -1.47] }))));
      }
      if (r.j === 'gerbang') {
        x.m = pasang(gabung(...[0.45, 1.05, 1.65, 2.25].map((y) => b(tabung(0.075, 0.075, 10.3, 6), '#ffffff', 'pijar', { p: [0, y, 0], r: [0, 0, PI / 2] }))), BAHAN.serba, 2, ['#ff2a4a']);
        x.lampu = pasang(b(kotakHalus(8, 0.7, 0.34, 0.12), '#ffffff', 'pijar', { p: [0, 7.6, -0.6] }), BAHAN.serba, 2, ['#2aff8a']);
        const tiang = (l, t) => gabung(b(kotakHalus(0.55, t, 0.7, 0.1), '#232938', 'baja', { p: [l, t / 2 - 0.2, 0] }), b(kotak(0.6, 0.14, 0.74), '#ffd21f', 'redup', { p: [l, 0.7, 0] }), b(kotak(0.6, 0.14, 0.74), '#ffd21f', 'redup', { p: [l, 1.5, 0] }));
        di(r.d, 0, 0, gabung(tiang(-11.2, 7.8), tiang(11.2, 7.8), tiang(0, 2.9), b(kotakHalus(23, 1.3, 0.9, 0.16), '#1b2030', 'baja', { p: [0, 7.6, 0] })));
      }
      if (r.j === 'sembur') {
        const s = SEMBUR[r.rupa];
        x.s = s;
        // kolom semburan: derau yang naik, memudar di ujung dan di tepi
        const m = new THREE.MeshBasicMaterial({ color: s.w, transparent: true, depthWrite: false, blending: s.nyala ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide });
        m.onBeforeCompile = (q) => {
          Object.assign(q.uniforms, { uJam: jam, uW2: { value: C(s.w2) } });
          q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vU; varying float vTepi;').replace('#include <project_vertex>', '#include <project_vertex>\nvU = uv; vTepi = abs(dot(normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal), normalize(-mvPosition.xyz)));');
          q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vU; varying float vTepi; uniform float uJam; uniform vec3 uW2; ${DERAU}`)
            .replace('#include <color_fragment>', `float n = derau(vec2(vU.x * 9., vU.y * 5. - uJam * 7.)) * .6 + derau(vec2(vU.x * 22., vU.y * 11. - uJam * 11.)) * .4; float k = smoothstep(vU.y * .95 - .15, vU.y * .95 + .25, n) * smoothstep(0., .7, vTepi); diffuseColor.rgb = mix(uW2, diffuseColor.rgb, clamp(vU.y * 1.5 + n * .5 - .2, 0., 1.)); diffuseColor.a = k * ${s.nyala ? '.95' : '.7'};`);
        };
        m.customProgramCacheKey = () => `sembur-${r.rupa}`;
        x.m = pasang(new THREE.CylinderGeometry(1.7, 0.8, 1, 18, 1, true).translate(0, 0.5, 0), m, r.l.length);
        x.m.castShadow = x.m.receiveShadow = false;
        for (const q of bagian(r, 0, L.panjang)) di(q.d, q.l, 0.06, gabung(b(new THREE.TorusGeometry(1.45, 0.16, 6, 22), s.nyala ? '#2a2022' : '#7d8592', s.nyala ? 'batu' : 'baja', { r: [PI / 2, 0, 0], s: [1, 1, 0.5] }), b(tabung(1.35, 1.35, 0.03, 20), s.dasar, s.nyala ? 'pijar' : 'baja'), ...(s.nyala ? [] : [-0.8, -0.4, 0, 0.4, 0.8].map((z) => b(kotak(2.4 * Math.sqrt(1 - (z / 1.4) ** 2), 0.06, 0.12), '#2c313b', 'baja', { p: [0, 0.04, z] })))));
      }
      if (r.j === 'lumpur') {
        const [p, w] = [r.p ?? 7, r.w ?? 3.4];
        g.add(lapisan(L, r.d - p, r.d + p, r.l - w, r.l + w, r.rupa === 'pasir' ? C(a.jalan.bahu).multiplyScalar(0.72) : '#3b2a1b', { bulat: true, kasar: r.rupa === 'pasir' ? 0.75 : 0.16, gelombang: 1.6 }));
      }
      if (r.j === 'licin') g.add(lapisan(L, r.d, r.d1, -LEBAR, LEBAR, '#bfe4fb', { kasar: 0.04, gelombang: 0.7, a: 0.72 }));
      if (r.j === 'angin') {
        x.m = pasang(new THREE.PlaneGeometry(5.5, 0.07).rotateX(-PI / 2 + 0.6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }), 16);
        x.m.castShadow = x.m.receiveShadow = false;
        const s = Math.sign(r.kuat);
        for (const d of [r.d - 6, (r.d + r.d1) / 2, r.d1]) di(d, -s * (TEPI + 1.2), 0, gabung(b(tabung(0.07, 0.1, 5.4, 7), '#e8ecf2', 'baja', { p: [0, 2.6, 0] }), ...[0, 1, 2, 3, 4].map((i) => b(tabung(0.36 - i * 0.045, 0.4 - i * 0.045, 0.62, 10), i % 2 ? '#ffffff' : '#ff5a1f', 'kain', { p: [-s * (0.35 + i * 0.6), 5 - i * 0.05, 0], r: [0, 0, s * (PI / 2 + 0.06)] }))));
      }
      this.daftar.push(x);
    }
    // rambu segitiga sebelum rintangan
    const rambu = L.rintangan.filter((r) => r.j !== 'lewat').flatMap((r) => [-1, 1].map((s) => ({ d: r.d - 24, l: s * (TEPI + 1.7) })).filter((q) => !(L.pintasDi(q.d) && q.l * L.pintas.sisi > 0)));
    const papan = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.7, 1.7).rotateY(PI), new THREE.MeshStandardMaterial({ map: tandaBahaya(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, emissive: '#ffca1c', emissiveIntensity: a.malam ? 0.25 : 0 }), rambu.length);
    rambu.forEach(({ d, l }, i) => {
      di(d, l, 0, b(tabung(0.06, 0.07, 2.8, 6), '#c3cad4', 'baja', { p: [0, 1.2, 0.05] }));
      o.translateY(2.7);
      o.updateMatrix();
      papan.setMatrixAt(i, o.matrix);
    });
    papan.frustumCulled = false;
    g.add(papan);
    const diam = new THREE.Mesh(gabung(statis), BAHAN.serba);
    diam.castShadow = diam.receiveShadow = true;
    g.add(diam);
    scene.add(g);
  }

  /** T = jam permainan, d = jarak kamera. */
  gerak(T, d, dt) {
    const { L, efek } = this;
    const p = L.panjang;
    for (const x of this.daftar) {
      const { r, m } = x;
      if (!m) continue;
      const jauh = r.j === 'lewat' ? 0 : bungkusJarak((r.d + r.d1) / 2 - d, p) - (r.d1 - r.d) / 2;
      m.visible = r.j === 'angin' ? jauh < 60 && bungkusJarak(r.d1 - d, p) > -10 : jauh > -25 && jauh < 190;
      if (x.lampu) x.lampu.visible = m.visible;
      if (!m.visible) continue;
      if (r.j === 'angin') {
        const s = Math.sign(r.kuat);
        for (let i = 0; i < m.count; i++) {
          const f = (T * (0.8 + (i % 4) * 0.13) + i * 0.37) % 1;
          const q = L.titik(r.d + ((i * 0.618) % 1) * (r.d1 - r.d), s * (f * 30 - 15), 0.8 + (i % 5) * 0.9);
          o.position.set(q.x, q.y, q.z);
          o.rotation.set(0, q.a, 0);
          o.scale.set(sin(f * PI) + 0.01, 1, 1);
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
        }
        m.instanceMatrix.needsUpdate = true;
        continue;
      }
      bagian(r, T, p).forEach((b, i) => {
        const h = r.j === 'gelinding' ? R : r.j === 'derek' ? b.h : 0;
        const q = L.titik(b.d, b.l, h);
        o.position.set(q.x, q.y, q.z);
        o.rotation.set(r.j === 'lewat' ? -L.tanjak(b.d) : 0, q.a, r.j === 'gelinding' ? -b.putar : r.j === 'derek' ? b.putar : q.miring);
        o.scale.setScalar(max(0.001, b.besar));
        if (r.j === 'gerbang') o.scale.set(1, max(0.001, b.besar), 1);
        if (r.j === 'sembur') o.scale.set(0.8 + b.besar * 0.3, max(0.001, b.besar * 5.4), 0.8 + b.besar * 0.3);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
        if (x.lampu) {
          o.scale.setScalar(1);
          o.updateMatrix();
          x.lampu.setMatrixAt(i, o.matrix);
          x.lampu.setColorAt(i, W.set(b.besar > 0.1 ? '#ff2a4a' : b.awas ? '#ffb81c' : '#2aff8a'));
        }
        if (r.j === 'sembur' && jauh < 70 && jauh > -12) {
          const { w, w2, nyala } = x.s;
          const k = nyala ? efek.nyala : efek.debu;
          if (b.aktif) for (let j = 0; j < 3; j++) random() < 40 * dt * efek.rinci && k.tambah(q.x + (random() - 0.5) * 1.6, q.y + random(), q.z + (random() - 0.5) * 1.6, (random() - 0.5) * 3, 8 + random() * 5, (random() - 0.5) * 3, j ? w : w2, { lama: 0.7, u0: 0.8, u1: nyala ? 0.2 : 2.2, berat: nyala ? 11 : 4, a: nyala ? 1 : 0.4 });
          else if (b.awas && random() < 26 * dt) k.tambah(q.x + (random() - 0.5) * 2, q.y + 0.1, q.z + (random() - 0.5) * 2, 0, 1 + random() * 1.4, 0, w2, { lama: 0.4, u0: 0.28, u1: 0.5, a: 0.8 });
        }
      });
      m.instanceMatrix.needsUpdate = true;
      if (x.lampu) x.lampu.instanceMatrix.needsUpdate = x.lampu.instanceColor.needsUpdate = true;
    }
  }
}
