/** Butiran cuaca di sekitar kamera. Gerak dan pengulangannya dihitung kartu grafis, jadi ribuan butir tidak membebani HP. */
import * as THREE from 'three';
import { jam } from './bahan.js';

const JENIS = {
  hujan: { n: 5200, kotak: [46, 26, 46], gerak: [2.5, -34, 1], garis: 0.62, warna: ['#c9d8e8'], alfa: 0.42 },
  percik: { n: 1100, kotak: [46, 14, 46], gerak: [13, -1.5, 5], ukur: 0.07, warna: ['#eef6fa'], alfa: 0.6 },
  salju: { n: 4600, kotak: [50, 24, 50], gerak: [11, -5.5, 5], ukur: 0.13, ayun: 1.1, warna: ['#ffffff'], alfa: 0.92 },
  debu: { n: 2600, kotak: [60, 20, 60], gerak: [21, -0.4, 8], garis: 0.5, datar: true, warna: ['#f3c98a', '#e0a35c'], alfa: 0.42 },
  daun: { n: 1500, kotak: [60, 22, 60], gerak: [8.5, -2.6, 4], ukur: 0.3, ayun: 1.7, helai: true, warna: ['#e8481c', '#f59a22'], alfa: 1 },
  abu: { n: 1700, kotak: [56, 24, 56], gerak: [1.6, 1.9, 0.8], ukur: 0.11, ayun: 1.2, warna: ['#ff7a2a', '#4a4040', '#ffb35a', '#5a4e4c'], alfa: 0.95, pijar: true },
  kunang: { n: 520, kotak: [60, 16, 60], gerak: [0.35, 0.3, 0.2], ukur: 0.15, ayun: 1.8, warna: ['#ffd98a', '#ffb35a'], alfa: 0.95, pijar: true, kedip: true },
  kristal: { n: 1700, kotak: [60, 26, 60], gerak: [1.8, -0.8, 1], ukur: 0.16, ayun: 0.8, warna: ['#ffffff', '#bcd2ff', '#ffe9c4'], alfa: 1, pijar: true, kedip: true },
};
export function buatCuaca({ jenis, kuat = 1, warna }, rinci = 1) {
  const J = JENIS[jenis];
  const n = Math.round(J.n * (0.35 + kuat * 0.65) * rinci);
  const W = (warna ?? J.warna).map((x) => new THREE.Color(x));
  const g = new THREE.BufferGeometry();
  const titik = J.garis ? 2 : 1;
  const p = new Float32Array(n * titik * 3);
  const w = new Float32Array(n * titik * 3);
  const s = new Float32Array(n * titik * 2);
  for (let i = 0; i < n; i++) {
    const q = [Math.random(), Math.random(), Math.random()];
    const c = W[i % W.length];
    const f = Math.random();
    for (let k = 0; k < titik; k++) p.set(q, (i * titik + k) * 3), c.toArray(w, (i * titik + k) * 3), s.set([f, k], (i * titik + k) * 2);
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('warna', new THREE.BufferAttribute(w, 3));
  g.setAttribute('s', new THREE.BufferAttribute(s, 2));
  const u = { jam, pusat: { value: new THREE.Vector3() }, laju: { value: new THREE.Vector3() }, kotak: { value: new THREE.Vector3(...J.kotak) }, gerak: { value: new THREE.Vector3(...J.gerak) }, ukur: { value: 1 }, alfa: { value: J.alfa } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: J.pijar ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `attribute vec3 warna; attribute vec2 s; uniform float jam, ukur; uniform vec3 pusat, kotak, gerak, laju; varying vec3 w; varying float a; varying float f;
      void main() { w = warna; f = s.x;
        vec3 p = position * kotak + gerak * (.75 + s.x * .5) * jam;
        ${J.ayun ? `p += vec3(sin(jam * (1. + s.x) + s.x * 40.), 0., cos(jam * (.8 + s.x) + s.x * 70.)) * ${J.ayun.toFixed(2)};` : ''}
        p = mod(p - pusat, kotak) - kotak * .5 + pusat;
        ${J.garis ? `p -= normalize(gerak - laju * .55) * ${J.garis.toFixed(2)} * (1. + length(laju) * .014) * s.y;` : ''}
        vec4 q = viewMatrix * vec4(p, 1.); float j = length(p - pusat) / (kotak.x * .5);
        a = (1. - smoothstep(.72, 1., j)) * smoothstep(.6, 2.4, -q.z) ${J.garis ? '* (1. - s.y * .8)' : ''} ${J.kedip ? '* (.45 + .55 * sin(jam * (2. + s.x * 3.) + s.x * 90.))' : ''};
        gl_Position = projectionMatrix * q;
        ${J.garis ? '' : `gl_PointSize = clamp(ukur * ${J.ukur.toFixed(3)} * (.7 + s.x * .7) / -q.z, 1., 40.);`} }`,
    fragmentShader: `uniform float alfa, jam; varying vec3 w; varying float a; varying float f; void main() { float k = 1.;
      ${J.garis ? '' : J.helai
        ? 'vec2 u = gl_PointCoord * 2. - 1.; float r = jam * (1.5 + f * 3.) + f * 30.; u = mat2(cos(r), -sin(r), sin(r), cos(r)) * u; u.y /= .25 + .75 * abs(cos(r * 1.3)); float t = atan(u.y, u.x); k = 1. - smoothstep(.0, .12, length(u) - (.42 + .3 * abs(cos(t * 2.5)))); if (k < .4) discard;'
        : `float d = length(gl_PointCoord - .5) * 2.; k = ${J.pijar ? 'pow(max(0., 1. - d), 1.7)' : '1. - smoothstep(.55, 1., d)'};`}
      gl_FragColor = vec4(w, a * k * alfa);
      #include <colorspace_fragment>
    }`,
  });
  const o = J.garis ? new THREE.LineSegments(g, m) : new THREE.Points(g, m);
  o.frustumCulled = false;
  o.renderOrder = 5;
  o.userData.langkah = (kam, laju, tinggi) => {
    u.pusat.value.copy(kam.position);
    u.laju.value.copy(laju);
    u.ukur.value = tinggi / (2 * Math.tan((kam.fov * Math.PI) / 360));
  };
  return o;
}
