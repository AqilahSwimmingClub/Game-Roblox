/** Bangunan khas tiap zona: selalu digambar supaya terlihat dari jauh. */
import * as THREE from 'three';
import { DERAU, b, bola, gabung, gumpal, jam, kotak, kotakHalus, tabung, taruh } from '../../../racing/src/dunia/bahan.js';
import { tajuk } from '../../../racing/src/dunia/daun.js';
import { LAMPU, bahanBersama } from './bentuk.js';

const { PI, sin, cos } = Math;
const C = (x) => new THREE.Color(x);
const melingkar = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * PI * 2, i));
const cincin = (r, t, w, s, p, r2 = [PI / 2, 0, 0], n = 48) => b(new THREE.TorusGeometry(r, t, 8, n), w, s, { p, r: r2 });
const jendela = (x, y, z, l, t, a = 0) => [b(kotak(l + 0.3, t + 0.3, 0.14), '#ffffff', 'plastik', { p: [x, y, z], r: [0, a, 0] }), b(kotak(l, t, 0.2), '#2b4a63', 'kaca', { p: [x, y, z], r: [0, a, 0] }), b(kotak(l - 0.2, t - 0.2, 0.24), '#ffdf9a', LAMPU, { p: [x, y, z], r: [0, a, 0] })];
/** [benda diam, …benda bergerak(t, objek)] */
const BUAT = {
  'air-mancur': () => {
    const diam = gabung(b(tabung(12, 12.6, 1.1, 40), '#d9cfbd', 'batu', { p: [0, 0.4, 0] }), b(tabung(11.2, 11.2, 0.2, 40), '#3fb4d8', [0.1, 0.05, 0.05, -1], { p: [0, 0.9, 0] }), b(tabung(3.4, 4, 2.2, 24), '#e9e0d0', 'batu', { p: [0, 1.6, 0] }), b(tabung(1, 1.4, 5, 16), '#e9e0d0', 'batu', { p: [0, 5, 0] }), b(tabung(4.6, 1, 0.9, 28), '#e9e0d0', 'batu', { p: [0, 7.5, 0] }), b(new THREE.OctahedronGeometry(1.9, 0), '#ffc531', [0.6, 0.18, 0.35, -1], { p: [0, 10.6, 0], s: [1, 1.5, 1] }), cincin(3, 0.22, '#ffc531', 'krom', [0, 10.6, 0], [1.2, 0.3, 0]), melingkar(14, (a, i) => b(bola(0.9, 8, 6), ['#ff6f91', '#ffd23c', '#ffffff', '#b07bff'][i % 4], 'daun', { p: [cos(a) * 17, 0.35, sin(a) * 17], s: [1.5, 0.7, 1.5] })));
    return [diam, air(5, 7.2, 4.2, 28)];
  },
  sekolah: () => [gabung(
    b(kotak(62, 11, 15), '#fff3d9', 'beton', { p: [0, 5.5, -6] }), b(kotak(63, 1, 16), '#d9583b', 'beton', { p: [0, 11.3, -6] }), [-1, 1].map((s) => [b(kotak(13, 11, 24), '#ffe2ad', 'beton', { p: [s * 27, 5.5, 4] }), b(kotak(14, 1, 25), '#d9583b', 'beton', { p: [s * 27, 11.3, 4] })]),
    b(kotak(15, 15, 9), '#ffffff', 'beton', { p: [0, 7.5, 3] }), b(new THREE.ConeGeometry(12, 5.6, 4), '#d9583b', 'beton', { p: [0, 17.6, 3], r: [0, PI / 4, 0] }), b(tabung(1.7, 1.7, 0.4, 28), '#ffffff', 'plastik', { p: [0, 12.2, 7.6], r: [PI / 2, 0, 0] }), b(kotak(0.18, 1.2, 0.1), '#222', 'plastik', { p: [0, 12.7, 7.9] }), b(kotak(0.9, 0.18, 0.1), '#222', 'plastik', { p: [0.4, 12.2, 7.9] }),
    [-4, 0, 4].map((x) => b(tabung(0.45, 0.5, 6, 12), '#fff', 'beton', { p: [x * 1.5, 3, 9] })), b(kotak(16, 0.7, 4), '#d9583b', 'beton', { p: [0, 6.3, 8.6] }), b(kotak(4, 4, 0.3), '#7a4a2c', 'kayu', { p: [0, 2.2, 7.6] }),
    Array.from({ length: 6 }, (_, i) => [-17, -12.6, -8.6, 8.6, 12.6, 17][i]).flatMap((x) => [3.2, 8].map((y) => jendela(x, y, 1.6, 2.6, 2.3))), [-1, 1].flatMap((s) => [-3, 3].flatMap((x) => [3.2, 8].map((y) => jendela(s * 27 + x, y, 16.1, 2.8, 2.3)))),
    b(kotak(62, 0.16, 26), '#c9b79a', 'beton', { p: [0, 0.12, 22] }), b(tabung(0.12, 0.16, 13, 8), '#e9eef5', 'krom', { p: [16, 6.5, 25] }), b(kotak(4.2, 1.35, 0.08), '#e02b2b', 'kain', { p: [18.2, 12, 25] }), b(kotak(4.2, 1.35, 0.08), '#fdfdfd', 'kain', { p: [18.2, 10.65, 25] }),
  )],
  balaikota: () => [gabung(b(kotak(22, 13, 20), '#e9dcc6', 'beton', { p: [0, 6.5, 0] }), b(kotak(23, 1.2, 21), '#c9b79a', 'beton', { p: [0, 13.4, 0] }), b(kotak(9, 34, 9), '#f3e8d5', 'beton', { p: [0, 30, 0] }), b(kotak(10.4, 1.2, 10.4), '#c9b79a', 'beton', { p: [0, 45, 0] }), b(kotak(8, 6, 8), '#f3e8d5', 'beton', { p: [0, 48.5, 0] }), b(new THREE.ConeGeometry(7.2, 11, 4), '#3f8f86', 'beton', { p: [0, 57, 0], r: [0, PI / 4, 0] }), b(bola(0.8), '#ffc531', 'krom', { p: [0, 63, 0] }),
    melingkar(4, (a) => { const [x, z] = [sin(a), cos(a)]; return [b(tabung(3.3, 3.3, 0.4, 32), '#fffdf4', 'plastik', { p: [x * 4.6, 40, z * 4.6], r: [PI / 2, 0, -a] }), b(tabung(3.05, 3.05, 0.46, 32), '#ffe9b5', LAMPU, { p: [x * 4.6, 40, z * 4.6], r: [PI / 2, 0, -a] }), taruh(b(kotak(0.3, 2.2, 0.12), '#2a2f3a', 'plastik', { p: [0, 41, 4.9] }), 0, 0, 0, a), taruh(b(kotak(1.7, 0.3, 0.12), '#2a2f3a', 'plastik', { p: [0.8, 40, 4.9] }), 0, 0, 0, a)]; }),
    [-7, -3.5, 3.5, 7].map((x) => [jendela(x, 8.6, 10, 1.9, 3), jendela(x, 8.6, -10, 1.9, 3)]), [-6, -2, 2, 6].map((x) => b(tabung(0.6, 0.7, 9, 14), '#fffaf0', 'beton', { p: [x, 4.8, 12] })), b(kotak(16, 1.4, 5), '#c9b79a', 'beton', { p: [0, 9.8, 11.6] }), b(kotak(17, 0.8, 6), '#d9cfbd', 'batu', { p: [0, 0.4, 12] }))],
  bianglala: () => {
    const roda = gabung([19, 16.4].map((r) => [-1, 1].map((s) => cincin(r, 0.22, '#f7f9ff', 'krom', [0, 0, s * 1.4], [0, 0, 0], 60))), melingkar(16, (a, i) => [b(tabung(0.09, 0.09, 19, 6), '#dfe6f5', 'krom', { p: [cos(a) * 9.5, sin(a) * 9.5, 1.2], r: [0, 0, a - PI / 2] }), b(bola(0.42, 8, 6), ['#ff5d73', '#ffd23c', '#4fe3ff', '#7be08c'][i % 4], LAMPU, { p: [cos(a) * 19, sin(a) * 19, 1.7] })]), b(tabung(1.6, 1.6, 4, 20), '#ffc531', 'cat', { r: [PI / 2, 0, 0] }));
    const kabin = melingkar(12, (a, i) => ({ a, g: gabung(b(kotakHalus(3, 2.6, 2.4, 0.5), ['#ff6f61', '#ffd23c', '#4fb4ff', '#7bd389'][i % 4], 'cat', { p: [0, -1.9, 0] }), b(kotakHalus(3.05, 1, 2.45, 0.3), '#22384f', 'kaca', { p: [0, -1.5, 0] })) }));
    return [gabung([-1, 1].flatMap((s) => [-1, 1].map((k) => b(tabung(0.42, 0.6, 27.5, 10), '#4b6fd8', 'cat', { p: [k * 5, 13, s * 3], r: [0, 0, k * 0.38] }))), b(kotakHalus(18, 1, 11, 0.3), '#e9dcc6', 'beton', { p: [0, 0.4, 0] }), b(kotakHalus(5, 3.4, 4, 0.3), '#ff8a5c', 'cat', { p: [10, 1.9, 6] })),
      (grup, m) => { const r = m(roda); const k = kabin.map((x) => [x.a, m(x.g)]); grup.add(r, ...k.map((x) => x[1])); r.position.y = 25; return (t) => { r.rotation.z = t * 0.09; for (const [a, o] of k) o.position.set(cos(a + t * 0.09) * 19, 25 + sin(a + t * 0.09) * 19, 0); }; }];
  },
  mercusuar: () => [gabung(b(tabung(11, 13, 3, 28), '#c9bda8', 'batu', { p: [0, 1, 0] }), Array.from({ length: 6 }, (_, i) => b(tabung(4.3 - i * 0.33 - 0.33, 4.3 - i * 0.33, 7, 28), i % 2 ? '#f6f3ea' : '#e2473c', 'beton', { p: [0, 6 + i * 7, 0] })), b(tabung(4, 3.4, 1, 28), '#39424f', 'baja', { p: [0, 48, 0] }), b(tabung(1.9, 1.9, 4, 20), '#ffe9a8', LAMPU, { p: [0, 50.4, 0] }), melingkar(8, (a) => b(tabung(0.09, 0.09, 4, 5), '#39424f', 'baja', { p: [cos(a) * 2.4, 50.4, sin(a) * 2.4] })), b(new THREE.ConeGeometry(3.3, 3, 24), '#e2473c', 'cat', { p: [0, 54, 0] }), b(bola(0.5), '#ffc531', 'krom', { p: [0, 55.8, 0] })), sorot(50.4)],
  dermaga: () => [gabung(b(kotak(9, 0.5, 74), '#b98a5a', 'kayu', { p: [0, 2.2, 22] }), b(kotak(30, 0.5, 9), '#b98a5a', 'kayu', { p: [0, 2.2, 55] }), Array.from({ length: 9 }, (_, i) => [-1, 1].map((s) => b(tabung(0.4, 0.45, 12, 8), '#6f4e33', 'batang', { p: [s * 4, -2.6, -8 + i * 8.6] }))), [-1, 1].map((s) => [b(lambungBesar(), s > 0 ? '#ff7a59' : '#3a9fd8', 'cat', { p: [s * 22, 0.2, 40] }), b(kotakHalus(4.4, 3.4, 9, 0.5), '#ffffff', 'cat', { p: [s * 22, 5, 38] }), b(kotak(4.6, 1.2, 6.5), '#22384f', 'kaca', { p: [s * 22, 5.6, 38.6] }), b(tabung(0.8, 0.9, 3, 14), '#ffd23c', 'cat', { p: [s * 22, 8, 36] })]))],
  airterjun: () => {
    const batu = [];
    for (let i = 0; i < 15; i++) {
      const s = i % 2 ? 1 : -1;
      const x = s * (13 + (i * 2.7) % 25);
      batu.push(b(gumpal(7 + (i % 4) * 2.6, 2, 0.8, i), (_x, y, _z, ny) => C(ny > 0.5 && y > 4 ? '#5d8f3c' : '#7b7068').multiplyScalar(0.85 + (i % 3) * 0.08), 'cadas', { p: [x, 4 + ((i * 5) % 28), -30 - Math.abs(x) * 0.08 + (i % 3) * 3], s: [1.1, 1.25, 0.9] }));
    }
    batu.push(b(gumpal(17, 3, 0.6, 21), '#6b625b', 'cadas', { p: [0, 14, -45], s: [1.3, 1.6, 0.8] }), b(gumpal(4, 2, 0.7, 6), '#7b7068', 'cadas', { p: [-9, 0, -12] }), b(gumpal(3, 2, 0.7, 9), '#7b7068', 'cadas', { p: [9, 0, -9] }));
    return [gabung(batu), (grup) => {
      const m = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), jam }, vertexShader: '#include <fog_pars_vertex>\nvarying vec2 u; void main(){ u = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}', fragmentShader: `#include <fog_pars_fragment>\nvarying vec2 u; uniform float jam; ${DERAU} void main(){ float n = derau(vec2(u.x * 34., u.y * 7. + jam * 3.4)) * .6 + derau(vec2(u.x * 90., u.y * 14. + jam * 5.)) * .4; float tepi = smoothstep(0., .12, u.x) * smoothstep(1., .88, u.x); vec3 w = mix(vec3(.25, .62, .82), vec3(.96, .99, 1.), smoothstep(.3, .75, n + (1. - u.y) * .25)); gl_FragColor = vec4(w, tepi * (.72 + n * .3));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}` });
      m.uniforms.jam = jam;
      const g = new THREE.PlaneGeometry(17, 40, 10, 14);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const f = 0.5 - p.getY(i) / 40; p.setZ(i, -32 + f ** 1.6 * 13 - (p.getX(i) / 8.5) ** 2 * 1.6); p.setY(i, p.getY(i) + 19); }
      grup.add(new THREE.Mesh(g, m));
    }];
  },
  pohonraksasa: () => [gabung(b(tabung(5, 8, 38, 18), (x, y) => C('#6b4a30').multiplyScalar(0.75 + 0.35 * (y / 40)), 'batang', { p: [0, 18, 0] }), melingkar(7, (a) => b(new THREE.ConeGeometry(2.6, 13, 8), '#5f4129', 'batang', { p: [cos(a) * 7, 2.6, sin(a) * 7], r: [sin(a) * 0.7, 0, -cos(a) * 0.7] })), melingkar(5, (a) => b(tabung(0.9, 2, 20, 9), '#6b4a30', 'batang', { p: [cos(a) * 8, 36, sin(a) * 8], r: [sin(a) * 0.9, 0, -cos(a) * 0.9] })), b(tabung(8.4, 8.4, 0.6, 20), '#a97c50', 'kayu', { p: [0, 17, 0] }), melingkar(12, (a) => b(tabung(0.12, 0.12, 1.8, 6), '#8a5f39', 'kayu', { p: [cos(a) * 8, 18, sin(a) * 8] })), cincin(8, 0.12, '#8a5f39', 'kayu', [0, 18.9, 0]), b(kotakHalus(6, 5, 5, 0.3), '#c98a4b', 'kayu', { p: [6, 19.8, 0] }), b(new THREE.ConeGeometry(5.4, 3.4, 4), '#8d3f2a', 'kain', { p: [6, 24, 0], r: [0, PI / 4, 0] }), jendela(9.05, 19.8, 0, 1.8, 1.8, PI / 2)), { bahan: 'rimbun', g: gabung(tajuk([0, 46, 0], [15, 10], 60, 7, ['#2f8a34', '#46a83e', '#3a9638'], 3), melingkar(5, (a, i) => tajuk([cos(a) * 14, 41 + (i % 2) * 4, sin(a) * 14], [10, 7], 30, 6, ['#2f8a34', '#46a83e'], i * 7))) }],
  menarabandara: () => [gabung(b(kotak(20, 6, 15), '#e8edf4', 'beton', { p: [0, 3, 0] }), b(tabung(3, 4, 36, 20), '#f4f6fa', 'beton', { p: [0, 20, 0] }), b(tabung(3.35, 3.35, 2.2, 20), '#ff8a3d', 'cat', { p: [0, 28, 0] }), b(tabung(8, 4, 4, 24), '#dfe5ee', 'beton', { p: [0, 39.5, 0] }), b(tabung(8.8, 7.6, 4.6, 24), '#1d3b57', 'kaca', { p: [0, 43.6, 0] }), b(tabung(7.9, 7.2, 3.6, 24), '#bfe9ff', LAMPU, { p: [0, 43.6, 0] }), b(tabung(8.6, 9.2, 1.2, 24), '#ff8a3d', 'cat', { p: [0, 46.4, 0] }), b(tabung(0.2, 0.3, 7, 8), '#c9d2de', 'krom', { p: [0, 50, 0] }), b(bola(0.45), '#ff3b3b', LAMPU, { p: [0, 53.6, 0] }), [-6, -2, 2, 6].map((x) => jendela(x, 3.4, 7.5, 2.4, 2.2)))],
  terminal: () => [gabung(b(kotak(138, 8, 30), '#eef2f7', 'beton', { p: [0, 4, 0] }), b(kotak(134, 5.4, 30.6), '#23435f', 'kaca', { p: [0, 4.4, 0] }), b(kotak(133, 5, 30.7), '#ffe6b8', [0, 0.6, 2, -1], { p: [0, 4.4, 0], s: [1, 1, 0.998] }), Array.from({ length: 24 }, (_, i) => b(kotak(0.5, 8, 31), '#ffffff', 'plastik', { p: [-66 + i * 5.74, 4, 0] })), b(atapLengkung(142, 38, 6), '#f7f9fc', 'plastik', { p: [0, 8, 0] }), b(kotak(26, 3.4, 0.6), '#1f4fa8', 'plastik', { p: [0, 11.4, -18.6] }), b(kotak(22, 1.2, 0.8), '#ffffff', LAMPU, { p: [0, 11.4, -18.6] }), [-1, 0, 1].map((i) => [b(kotakHalus(4, 3.6, 16, 0.4), '#dfe5ee', 'baja', { p: [i * 42, 4.4, 22] }), b(tabung(0.5, 0.5, 4, 10), '#8893a3', 'baja', { p: [i * 42, 1.6, 27] })]))],
  hanggar: () => [gabung(b(atapLengkung(52, 42, 15, true), '#c3ccd8', 'baja'), b(kotak(52, 0.3, 42), '#7c838d', 'beton', { p: [0, 0.1, 0] }), b(new THREE.CircleGeometry(1, 4), '#fff', 'cat', { p: [0, -5, 0] }), dindingHanggar(-20.8), Array.from({ length: 5 }, (_, i) => b(kotak(6, 0.2, 0.5), '#fff1c4', LAMPU, { p: [-16 + i * 8, 12.4, 6] })), [-1, 1].map((s) => b(kotakHalus(3, 2.4, 2, 0.2), s > 0 ? '#ff8a3d' : '#3a9fd8', 'baja', { p: [s * 20, 1.4, -14] })))],
  derek: () => [gabung([-1, 1].flatMap((x) => [-1, 1].map((z) => [b(kotak(1.3, 36, 1.3), '#e8622c', 'baja', { p: [x * 9, 18, z * 12] }), b(kotak(2.4, 1.4, 4), '#39424f', 'baja', { p: [x * 9, 0.7, z * 12] })])), [12, 36].map((y) => [-1, 1].map((x) => b(kotak(1.1, 1.2, 25), '#e8622c', 'baja', { p: [x * 9, y, 0] }))), [-1, 1].map((z) => b(kotak(19, 1.2, 1.2), '#e8622c', 'baja', { p: [0, 36, z * 12] })), [-1, 1].map((x) => b(kotak(1.2, 1.8, 78), '#f07a3a', 'baja', { p: [x * 3, 38, 16] })), Array.from({ length: 9 }, (_, i) => b(kotak(6, 0.5, 0.5), '#f07a3a', 'baja', { p: [0, 38, -20 + i * 9] })), [-1, 1].map((x) => [b(tabung(0.24, 0.24, 42, 6), '#39424f', 'baja', { p: [x * 3, 47, 34], r: [1.95, 0, 0] }), b(kotak(1, 18, 1), '#e8622c', 'baja', { p: [x * 3, 47, 10] })]), b(kotakHalus(5, 4, 6, 0.3), '#ffffff', 'cat', { p: [0, 35.5, 22] }), b(kotak(5.1, 1.7, 5), '#1d3b57', 'kaca', { p: [0, 35.6, 23.4] })),
    (grup, m) => { const o = m(gabung(b(kotak(12.2, 2.7, 2.6), '#2f7fc1', 'baja'), b(kotak(6, 0.5, 2.8), '#ffd23c', 'baja', { p: [0, 2, 0] }), [-1, 1].map((x) => b(tabung(0.07, 0.07, 30, 5), '#39424f', 'baja', { p: [x * 2, 17, 0] })))); grup.add(o); return (t) => o.position.set(0, 6 + sin(t * 0.21 + grup.position.z) * 3, 34 + sin(t * 0.13 + grup.position.z) * 12); }],
  pondok: () => [gabung(b(kotak(20, 6, 15), '#8a5a35', 'kayu', { p: [0, 3, 0] }), prisma(23, 19, 8, '#f6faff', 0, 5.8), prisma(22, 17.6, 7.2, '#6b3f24', 0, 5.5), b(kotak(2.2, 6, 2.2), '#8d8379', 'batu', { p: [6, 11, -2] }), jendela(-5.5, 3.4, 7.5, 3, 2.4), jendela(5.5, 3.4, 7.5, 3, 2.4), b(kotak(2.6, 4, 0.3), '#4f2f1a', 'kayu', { p: [0, 2.4, 7.5] }), b(kotak(22, 0.5, 6), '#a97c50', 'kayu', { p: [0, 0.5, 10] }), [-10, -3.4, 3.4, 10].map((x) => b(tabung(0.22, 0.22, 5, 8), '#6b3f24', 'batang', { p: [x, 3, 12.6] })), b(kotak(22, 0.4, 6.4), '#f6faff', 'salju', { p: [0, 5.6, 10], r: [0.12, 0, 0] }))],
  guaes: () => [gabung(Array.from({ length: 22 }, (_, i) => { const a = (i / 21) * PI; const r = 15 + (i % 3) * 3; return b(gumpal(6.5 + (i % 4) * 1.6, 2, 0.75, i + 3), (_x, y, _z, ny) => C(ny > 0.35 ? '#f4f9ff' : '#8cc7ea'), [0, 0.35, 0.05, 9], { p: [cos(a) * r, 1 + sin(a) * (r + 4), -7 - (i % 2) * 8], s: [1, 1.05, 1.4] }); }), b(new THREE.SphereGeometry(16, 24, 14), '#1d5f96', [0, 0.3, 0.12, -1], { p: [0, 3, -20], s: [1, 1, 0.5] }), melingkar(9, (a, i) => b(new THREE.CylinderGeometry(0.03, 0.9, 6 + (i % 3) * 2.4, 6), '#a8ecff', [0.1, 0.06, 0.5, -1], { p: [cos(a) * 10, 2.4, -6 + sin(a) * 6], r: [sin(a) * 0.3, 0, cos(a) * 0.3] })), Array.from({ length: 11 }, (_, i) => b(new THREE.ConeGeometry(0.7, 4 + (i % 3) * 2, 7).rotateX(PI), '#dff4ff', [0.1, 0.08, 0.2, -1], { p: [-11 + i * 2.2, 14.5 - Math.abs(i - 5) * 0.9, -3] })))],
  menaramasa: () => [gabung(b(tabung(15, 17, 4, 40), '#dfe7f7', 'plastik', { p: [0, 1.6, 0] }), melingkar(3, (a) => b(lengkungKaki(), '#f1f5ff', 'plastik', { r: [0, a, 0] })), b(tabung(1.6, 3, 96, 20), '#e7edfb', 'plastik', { p: [0, 74, 0] }), b(tabung(1.1, 1.1, 60, 16), '#5fe3ff', LAMPU, { p: [0, 35, 0] }), b(tabung(13, 7, 7, 40), '#f7f9ff', 'plastik', { p: [0, 104, 0] }), b(tabung(13.6, 13, 4, 40), '#17335a', 'kaca', { p: [0, 109.5, 0] }), b(tabung(13.1, 12.6, 3, 40), '#8feaff', LAMPU, { p: [0, 109.5, 0] }), b(tabung(5, 13.8, 5, 40), '#f7f9ff', 'plastik', { p: [0, 114, 0] }), b(tabung(0.3, 1.2, 34, 12), '#dfe7f7', 'krom', { p: [0, 133, 0] }), b(bola(1.2), '#ff5df0', LAMPU, { p: [0, 150, 0] })),
    (grup, m) => { const r = [52, 70, 88].map((y, i) => { const o = m(gabung(cincin(13 - i * 2.2, 0.55, ['#4fe3ff', '#b07bff', '#ff5df0'][i], [0, 0.4, 0.8, -1], [0, 0, 0]), cincin(13.8 - i * 2.2, 0.3, '#eef3ff', 'krom', [0, 0, 0]))); o.position.y = y; grup.add(o); return o; }); return (t) => r.forEach((o, i) => o.rotation.set(sin(t * 0.4 + i) * 0.3, t * 0.3, cos(t * 0.33 + i * 2) * 0.3)); }],
  observatorium: () => [gabung(b(tabung(18, 19, 12, 36), '#eef2f8', 'beton', { p: [0, 5.6, 0] }), b(tabung(18.6, 18.6, 1.2, 36), '#3d5fa8', 'cat', { p: [0, 12, 0] }), melingkar(10, (a) => taruh(gabung(jendela(0, 6, 18.4, 2.4, 3.4)), 0, 0, 0, a)), b(kotak(8, 7, 5), '#dfe5ee', 'beton', { p: [0, 3, 18] }), b(kotak(3.4, 4.4, 0.4), '#3d5fa8', 'cat', { p: [0, 2.6, 20.6] })),
    (grup, m) => { const o = m(gabung(b(new THREE.SphereGeometry(17.6, 36, 16, 0.24, PI * 2 - 0.48, 0, PI / 2), '#dbe4f2', 'cat'), b(new THREE.SphereGeometry(17.2, 36, 16, 0, PI * 2, 0, PI / 2), '#101a33', 'plastik'), b(tabung(2.2, 2.8, 22, 20), '#f4f6fb', 'cat', { p: [10, 10.6, 0], r: [0, 0, -0.85] }), b(tabung(2.5, 2.5, 1.4, 20), '#ffc531', 'krom', { p: [17.6, 17.2, 0], r: [0, 0, -0.85] }))); o.position.y = 12.4; grup.add(o); return (t) => (o.rotation.y = t * 0.05); }],
  turbin: () => [gabung(b(tabung(0.9, 2, 58, 16), '#f6f8fc', 'plastik', { p: [0, 29, 0] }), b(kotakHalus(2.6, 2.6, 7, 0.6), '#f6f8fc', 'plastik', { p: [0, 59, 0] })), (grup, m) => { const o = m(gabung(b(bola(1.6), '#ff8a3d', 'plastik'), melingkar(3, (a) => b(kotak(1.5, 19, 0.35), '#ffffff', 'plastik', { p: [sin(a) * 10.4, cos(a) * 10.4, 0], r: [0, 0.2, -a] })))); o.position.set(0, 59, 4.2); grup.add(o); return (t) => (o.rotation.z = t * 0.9 + grup.position.z); }],
};
/** Semburan air mancur: butiran melengkung, dihitung di kartu grafis. */
const air = (r, y, t, n) => (grup) => {
  const g = new THREE.BufferGeometry();
  const isi = new Float32Array(n * 14 * 3);
  for (let i = 0; i < isi.length / 3; i++) isi.set([(i % n) / n * PI * 2, Math.floor(i / n) / 14 + (i % 7) * 0.02, i % 3], i * 3);
  g.setAttribute('position', new THREE.BufferAttribute(isi, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { jam }, vertexShader: `uniform float jam; varying float a; void main(){ float f = fract(position.y + jam * .7); float r = ${r.toFixed(1)} * (.6 + position.z * .35); vec3 p = vec3(cos(position.x) * r * f * 1.5, ${y.toFixed(1)} + ${t.toFixed(1)} * f * 4. * (1. - f * 1.42), sin(position.x) * r * f * 1.5); a = 1. - f * .6; vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = clamp(260. / -q.z, 1.5, 14.); }`, fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(.86, .96, 1., (1. - d) * a * .8); }' });
  const o = new THREE.Points(g, m);
  o.frustumCulled = false;
  grup.add(o);
};
/** Berkas sorot mercusuar; hanya tampak saat gelap. */
const sorot = (y) => (grup, _m, nyala) => {
  const g = new THREE.CylinderGeometry(0.6, 9, 120, 18, 1, true).rotateZ(PI / 2).translate(60, 0, 0);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: nyala }, vertexShader: 'varying float x; void main(){ x = position.x / 120.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float x; uniform float k; void main(){ gl_FragColor = vec4(1., .93, .7, (1. - x) * (1. - x) * .22 * k); }' });
  const o = new THREE.Mesh(g, m);
  o.position.y = y;
  grup.add(o);
  return (t) => ((o.rotation.y = t * 0.6), (o.visible = nyala.value > 0.2));
};
function atapLengkung(p, l, t, penuh = false) {
  const n = 18;
  const v = [];
  const at = (i) => { const a = (i / n) * PI; return penuh ? [cos(a) * (p / 2), sin(a) * t * 1.05] : [cos(a) * (l / 2), sin(a) * t]; };
  for (let i = 0; i < n; i++) {
    const [[a, h], [c, k]] = [at(i), at(i + 1)];
    const q = penuh ? [[a, h, l / 2], [c, k, l / 2], [c, k, -l / 2], [a, h, -l / 2]] : [[p / 2, h, a], [p / 2, k, c], [-p / 2, k, c], [-p / 2, h, a]];
    for (const [x, y, z] of [[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]]) v.push(...q[x], ...q[y], ...q[z]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}
const dindingHanggar = (z) => { const s = new THREE.Shape(); s.moveTo(-26, 0); for (let i = 0; i <= 18; i++) s.lineTo(-cos((i / 18) * PI) * 26, sin((i / 18) * PI) * 15.7); return b(new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false }), '#aeb8c6', 'baja', { p: [0, 0, z] }); };
const prisma = (p, l, t, w, x, y) => { const s = new THREE.Shape([[-l / 2, 0], [l / 2, 0], [0, t]].map(([a, c]) => new THREE.Vector2(a, c))); return b(new THREE.ExtrudeGeometry(s, { depth: p, bevelEnabled: false }), w, w === '#f6faff' ? 'salju' : 'kayu', { p: [x - p / 2, y, 0], r: [0, PI / 2, 0] }); };
const lengkungKaki = () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[15, 0, 0], [9, 16, 0], [3.6, 40, 0], [2, 66, 0]].map((p) => new THREE.Vector3(...p))), 18, 1.5, 10);
const lambungBesar = () => { const g = new THREE.BoxGeometry(6.6, 3.6, 22, 4, 2, 12); const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const f = Math.max(0, q.getZ(i) / 11) ** 2.4; const bw = 0.5 - q.getY(i) / 3.6; q.setXYZ(i, q.getX(i) * (1 - f * 0.95) * (1 - bw * 0.4), q.getY(i) + 1.4 + f * 1.1 * (1 - bw), q.getZ(i)); } g.computeVertexNormals(); return g; };

/** Pasang semua tengara. Mengembalikan { grup, gerak(t) }. */
export function buatTengara(daftar, peta, uNyala, bayangan) {
  const semua = new THREE.Group();
  const gerak = [];
  const jadi = {};
  const B = bahanBersama();
  const mesh = (g, m = B.kota) => Object.assign(new THREE.Mesh(g, m), { castShadow: bayangan, receiveShadow: bayangan });
  for (const t of daftar) {
    const [diam, ...lain] = (jadi[t.id] ??= BUAT[t.id]());
    const o = new THREE.Group();
    o.position.set(t.x, t.id === 'airterjun' || t.id === 'dermaga' ? 0 : peta.tanah(t.x, t.z) - 0.15, t.z);
    o.rotation.y = t.a ?? 0;
    o.add(mesh(diam));
    for (const f of lain) {
      if (typeof f === 'function') {
        const g = f(o, mesh, uNyala);
        if (typeof g === 'function') gerak.push({ g, t });
      } else o.add(mesh(f.g, B[f.bahan]));
    }
    semua.add(o);
  }
  return { grup: semua, gerak: (jamKini, x, z) => { for (const { g, t } of gerak) if (Math.hypot(t.x - x, t.z - z) < 900) g(jamKini); } };
}

