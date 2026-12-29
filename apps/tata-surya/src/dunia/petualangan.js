/** Yang membuat tiap planet berbeda untuk dijelajahi: luncuran, gua, pijakan melayang, gerbang balap, dan peristiwa alam. */
import * as THREE from 'three';
import { bagian, satukan, tabung } from '../../../ekspedisi/src/dunia/alat.js';
import { derau } from '../../../ekspedisi/src/dunia/derau.js';
import { jam, kilau } from './alam.js';
import { BAHAN, rakit } from './bahan.js';
import { batang } from './bangunan.js';
import { BILAH_TEGAK } from './landmark.js';
import { LAYANG, LOKASI, LORONG, PLATFORM, tempat, tinggi } from './tempat.js';

const { sin, cos, PI, hypot, min, max, atan2 } = Math;
const seragam = (o) => Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value }]));
const TITIK = 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

export function petualangan(K) {
  luncuran(K);
  if (LORONG[K.id]) gua(K, LORONG[K.id]);
  melayang(K);
  gerbang(K);
  if (K.id === 'jupiter') langitJupiter(K);
  peristiwa(K);
  perlengkapan(K);
}

// ---------- luncuran ----------
/** Pita sepanjang jalur: penampang [[samping, naik]…] digeser mengikuti titik-titiknya. */
function pita(titik, penampang) {
  const [P, U, I] = [[], [], []];
  const n = penampang.length;
  titik.forEach(([x, y, z], i) => {
    const [a, b] = [titik[max(0, i - 1)], titik[min(titik.length - 1, i + 1)]];
    const d = hypot(b[0] - a[0], b[2] - a[2]) || 1;
    const [sx, sz] = [-(b[2] - a[2]) / d, (b[0] - a[0]) / d];
    penampang.forEach(([s, t], k) => (P.push(x + sx * s, y + t, z + sz * s), U.push(k / (n - 1), i)));
    if (i) for (let k = 0; k < n - 1; k++) {
      const [p, q] = [(i - 1) * n + k, i * n + k];
      I.push(p, p + 1, q, q, p + 1, q + 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
const busur = (r, n, dari, ke, dy = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = dari + ((ke - dari) * i) / n; return [cos(a) * r, sin(a) * r + dy]; });
const WARNA_LUNCUR = { tali: 0xffb52e, es: 0x7fe4ff, angin: 0x9dffd8 };
function luncuran(K) {
  const L = tempat(K.id).luncur;
  if (!L.length) return;
  const isi = { logam: [], cat: [], pijar: [] };
  const es = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, emissive: 0x1a5c98, emissiveIntensity: 0.35, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.82, side: THREE.DoubleSide, envMapIntensity: 1.6 });
  const angin = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { t: jam },
    vertexShader: 'varying vec2 u; varying float j; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position, 1.); j = -p.z; gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec2 u; varying float j; uniform float t;
      void main(){
        float s = smoothstep(.86, 1., sin(u.x * 50. + sin(u.y * .7) * 2.)) * smoothstep(.1, 1., sin(u.y * 1.3 - t * 7. + u.x * 21.));
        float g = smoothstep(.93, 1., cos(u.y * 1.5708));
        gl_FragColor = vec4(mix(vec3(.45, 1., .85), vec3(1., .95, .8), s) * (s * .3 + g * .26 + .025) * smoothstep(1.5, 9., j), 1.);
      }`,
  });
  for (const l of L) {
    const w = WARNA_LUNCUR[l.jenis];
    const [a, b] = [l.titik[0], l.titik.at(-1)];
    const arah = atan2(l.titik[1][0] - a[0], l.titik[1][2] - a[2]);
    // pangkal: lingkaran cahaya di tanah dan gapura menghadap arah luncur
    isi.pijar.push(bagian(new THREE.TorusGeometry(1.9, 0.11, 6, 36), w, { p: [l.x, l.y + 0.12, l.z], r: [PI / 2, 0, 0] }), bagian(new THREE.TorusGeometry(2.1, 0.12, 6, 30, PI), w, { p: [l.x, l.y, l.z], r: [0, arah, 0] }));
    isi.logam.push(bagian(tabung(2.2, 2.4, 0.14, 28), 0x39424d, { p: [l.x, l.y + 0.03, l.z] }));
    if (l.jenis === 'es') {
      const m = new THREE.Mesh(pita(l.titik, busur(1.5, 8, PI * 1.02, PI * 1.98, 1.1)), es);
      m.castShadow = K.k.bayangan > 1500;
      K.scene.add(m);
      l.titik.forEach(([x, y, z], i) => {
        const h = tinggi(K.id, x, z);
        if (i % 4 === 2 && y - h > 2.5) isi.cat.push(batang([x, h - 0.5, z], [x, y - 0.4, z], 0.2, 0xa8cfee, 6));
      });
    } else if (l.jenis === 'tali') {
      const naik = (p) => new THREE.Vector3(p[0], p[1] + 2.5, p[2]);
      isi.logam.push(bagian(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l.titik.map(naik)), 60, 0.06, 5), 0xe2e8ee));
      for (const [p, y] of [[a, l.y], [b, l.ke.y]]) {
        const [sx, sz] = [cos(arah) * 1.9, -sin(arah) * 1.9];
        isi.cat.push(batang([p[0] + sx, y - 0.4, p[2] + sz], [p[0], p[1] + 2.7, p[2]], 0.14, 0xf08a2c), batang([p[0] - sx, y - 0.4, p[2] - sz], [p[0], p[1] + 2.7, p[2]], 0.14, 0xf08a2c));
      }
    } else {
      const m = new THREE.Mesh(pita(l.titik, busur(2.7, 18, 0, PI * 2, 0.9)), angin);
      m.renderOrder = 3;
      K.scene.add(m);
    }
  }
  K.scene.add(rakit(isi, { bayang: false }));
}

// ---------- gua ----------
function gua(K, l) {
  const mars = K.id === 'mars';
  const [luarA, luarB, dalamA, dalamB] = (mars ? [0x5e2612, 0xb45f33, 0x2a110b, 0x6d3420] : [0x7fa8d4, 0xe2f0ff, 0x0d3f78, 0x58b4f0]).map((w) => new THREE.Color(w));
  const n = l.titik.length;
  const S = 18;
  const [P, C, I] = [[], [], []];
  const w = new THREE.Color();
  /** Lubang cahaya di atap. */
  const lubang = (i, k) => (i % 9 === 4 || i % 9 === 5) && k >= S / 2 - 2 && k < S / 2 + 2;
  const samping = l.titik.map((_, i) => {
    const [a, b] = [l.titik[max(0, i - 1)], l.titik[min(n - 1, i + 1)]];
    const d = hypot(b.x - a.x, b.z - a.z);
    return [-(b.z - a.z) / d, (b.x - a.x) / d];
  });
  for (const luar of [0, 1])
    l.titik.forEach((p, i) => {
      const [sx, sz] = samping[i];
      for (let k = 0; k <= S; k++) {
        const a = (k / S) * PI;
        const kasar = derau(i * 0.6 + luar * 40, k * 0.55 + 9);
        // sisi dalam hanya boleh melebar, supaya kepala dan kamera tidak menembus
        const r = luar ? 1 + kasar * 2.6 : kasar * 0.55;
        const [u, v] = [cos(a) * (l.w + 0.6 + r * 1.25), l.y - 0.6 + sin(a) * (l.h + 0.6 + r)];
        P.push(p.x + sx * u, v, p.z + sz * u);
        const g = derau(i * 1.3 + 5, k * 1.1 + luar * 7);
        C.push(...(luar ? w.lerpColors(luarA, luarB, mars ? 0.45 + 0.4 * sin(v * 2.2 + g * 3) : g * 0.8 + 0.2) : w.lerpColors(dalamA, dalamB, g)).toArray());
      }
    });
  const di = (luar, i, k) => luar * n * (S + 1) + i * (S + 1) + k;
  for (let i = 0; i < n - 1; i++)
    for (let k = 0; k < S; k++) {
      if (lubang(i, k)) {
        // bibir lubang: menyambung sisi dalam dan luar
        for (const [i1, k1, i2, k2] of [[i, k, i + 1, k], [i, k + 1, i + 1, k + 1], [i, k, i, k + 1], [i + 1, k, i + 1, k + 1]]) I.push(di(0, i1, k1), di(0, i2, k2), di(1, i1, k1), di(1, i1, k1), di(0, i2, k2), di(1, i2, k2));
        continue;
      }
      for (const L of [0, 1]) I.push(di(L, i, k), di(L, i + 1, k), di(L, i, k + 1), di(L, i, k + 1), di(L, i + 1, k), di(L, i + 1, k + 1));
    }
  for (const i of [0, n - 1]) for (let k = 0; k < S; k++) I.push(di(0, i, k), di(0, i, k + 1), di(1, i, k), di(1, i, k), di(0, i, k + 1), di(1, i, k + 1));
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
  g.setIndex(I);
  g = g.toNonIndexed();
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true, roughness: mars ? 0.95 : 0.25, metalness: 0, envMapIntensity: mars ? 0.2 : 0.9, emissive: mars ? 0x000000 : 0x0a3c78, emissiveIntensity: 0.35 }));
  m.castShadow = m.receiveShadow = true;
  K.scene.add(m);
  // bongkah batu di kaki luar dan di kedua mulut, supaya menyatu dengan tanah
  const bongkah = [];
  l.titik.forEach((p, i) => {
    const mulut = i < 1 || i > n - 2;
    for (const s of [-1, 1]) for (let k = 0; k < (mulut ? 3 : i % 2); k++) {
      const a = derau(i * 3.1 + k * 7, s * 5 + 9);
      const r = (mulut ? 1.3 : 1) + a * 1.6 - k * 0.3;
      const u = l.w + 2.6 + a * 1.4 + k * 1.3;
      const [x, z] = [p.x + samping[i][0] * s * u, p.z + samping[i][1] * s * u];
      bongkah.push(bagian(new THREE.DodecahedronGeometry(r, 1), (_x, y) => new THREE.Color(mars ? 0x5e2612 : 0x7fa8d4).lerp(new THREE.Color(mars ? 0xa8532c : 0xe2f0ff), min(1, max(0, 0.5 + y / r / 2))), { p: [x, tinggi(K.id, x, z) + r * 0.25, z], r: [a * 3, a * 5, 0], s: [1, 0.75, 1.15] }));
    }
  });
  K.scene.add(rakit({ kain: bongkah }));
  // gugus kristal di kaki dinding, dengan cahaya rebah di lantai, dan berkas cahaya dari lubang atap
  const warna = mars ? [[0xffb25e, 0xff6a1a], [0xc58bff, 0x7a35e8], [0x7dffcf, 0x14b888]] : [[0x8fe8ff, 0x1e9cf0], [0xd5a5ff, 0x8a4cf0], [0x9dffe4, 0x18c0a0]];
  const rebah = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2);
  warna.forEach(([w1, e], j) => {
    const isi = [];
    for (let i = 2 + j; i < n - 1; i += 3)
      for (const s of (i + j) % 2 ? [1] : [-1]) {
        const p = l.titik[i];
        const [sx, sz] = samping[i];
        const [x, z] = [p.x + sx * s * (l.w - 0.5), p.z + sz * s * (l.w - 0.5)];
        for (let k = 0; k < 6; k++) {
          const [a, t] = [k * 1.05 + i, 0.8 + ((k * 7 + i) % 5) * 0.42];
          isi.push(bagian(new THREE.CylinderGeometry(0.05, 0.22, t, 6).translate(0, t / 2, 0), w1, { p: [x + cos(a) * 0.35, l.y - 0.1, z + sin(a) * 0.35], r: [sin(a) * 0.5, 0, -cos(a) * 0.5 + s * 0.2] }));
        }
        const c = new THREE.Mesh(rebah, new THREE.MeshBasicMaterial({ map: kilau(), color: e, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
        c.position.set(x - sx * s * 1.4, l.y + 0.1, z - sz * s * 1.4);
        c.scale.setScalar(8);
        K.scene.add(c);
      }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: e, emissiveIntensity: 1, roughness: 0.12, flatShading: true });
    K.scene.add(new THREE.Mesh(satukan(isi), mat));
    K.animasi.push((t) => (mat.emissiveIntensity = 1 + sin(t * 1.5 + j * 2) * 0.35));
  });
  const berkas = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: seragam({ w: new THREE.Color(mars ? 0xffc890 : 0xbfe4ff) }), vertexShader: TITIK, fragmentShader: 'varying vec2 u; uniform vec3 w; void main(){ gl_FragColor = vec4(w * smoothstep(0., .5, u.y) * .16, 1.); }' });
  for (let i = 5; i < n; i += 9) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.6, l.h + 1, 20, 1, true).translate(0, l.h / 2, 0), berkas);
    b.position.set(l.titik[i].x, l.y, l.titik[i].z);
    K.scene.add(b);
  }
}

// ---------- pijakan melayang ----------
function melayang(K) {
  const L = LAYANG[K.id];
  if (!L.length) return;
  const isi = { kain: [], logam: [], pijar: [], cat: [] };
  L.forEach((p, i) => {
    if (p.r) {
      // bongkah es bermuka rata: atasnya tepat setinggi pijakan
      const g = new THREE.IcosahedronGeometry(1, 3);
      const a = g.attributes.position;
      for (let k = 0; k < a.count; k++) {
        const [x, y, z] = [a.getX(k), a.getY(k), a.getZ(k)];
        const f = 0.84 + derau(x * 1.9 + i * 7 + 30, z * 1.9 + y * 1.4 + 30) * 0.4;
        const d = hypot(x, z) || 1;
        const s = y > -0.05 ? min(1.06, max(d * 1.25, 0)) / d : f;
        a.setXYZ(k, x * s * p.r, y > -0.05 ? 0 : y * f * p.r * 1.1, z * s * p.r);
      }
      g.computeVertexNormals();
      isi.kain.push(bagian(g, (x, y, z) => new THREE.Color(0x6f9fd0).lerp(new THREE.Color(0xf4faff), min(1, max(0, 0.85 + y / p.r / 1.3 + (derau(x * 1.3, z * 1.3) - 0.5) * 0.5))), { p: [p.x, p.y, p.z] }));
      isi.pijar.push(bagian(new THREE.TorusGeometry(p.r * 1.02, 0.05, 5, 40), 0x7fe4ff, { p: [p.x, p.y - 0.08, p.z], r: [PI / 2, 0, 0] }));
      return;
    }
    // jembatan gantung: papan, tali, dan dua gapura
    const n = Math.round(p.panjang / 0.8);
    const di = (u, s, y) => [p.x0 + p.ux * u - p.uz * s, p.y0 + ((p.y1 - p.y0) * u) / p.panjang + y, p.z0 + p.uz * u + p.ux * s];
    for (let k = 0; k <= n; k++) isi.cat.push(bagian(new THREE.BoxGeometry(0.66, 0.12, p.lebar * 2), k % 6 ? 0xc8ced4 : 0xf0a02c, { p: di((k / n) * p.panjang, 0, -0.06), r: [0, atan2(-p.uz, p.ux), 0] }));
    const tali = (u) => 1.2 + 4.6 * (2 * (u / p.panjang) - 1) ** 2;
    for (const s of [-1, 1]) {
      for (const u of [0, p.panjang]) isi.logam.push(batang(di(u, s * (p.lebar + 0.2), -2), di(u, s * (p.lebar + 0.2), 6.2), 0.2, 0x59636e));
      for (let k = 0; k < 20; k++) {
        const [a, b] = [(k / 20) * p.panjang, ((k + 1) / 20) * p.panjang];
        isi.logam.push(batang(di(a, s * p.lebar, tali(a)), di(b, s * p.lebar, tali(b)), 0.05, 0xe2e8ee, 4), batang(di(a, s * p.lebar, 0), di(a, s * p.lebar, tali(a)), 0.025, 0xe2e8ee, 3));
      }
      isi.pijar.push(batang(di(0, s * p.lebar, 0.02), di(p.panjang, s * p.lebar, 0.02), 0.05, 0xffb52e, 4));
    }
  });
  K.scene.add(rakit(isi));
}

// ---------- gerbang balap ----------
/** K.balap.ke: gerbang berikutnya; −1 = belum mulai, hanya gerbang awal yang terlihat. */
function gerbang(K) {
  const G = tempat(K.id).balap;
  K.balap = { ke: -1 };
  if (!G.length) return;
  const geo = new THREE.TorusGeometry(4.3, 0.2, 8, 48);
  const [kini, nanti] = [1, 0.35].map((o) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: o, fog: false, toneMapped: false, depthWrite: o === 1 }));
    const s = new THREE.Mesh(new THREE.CircleGeometry(4.2, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { t: jam, w: { value: new THREE.Color(0xffc83a) } }, vertexShader: TITIK, fragmentShader: 'varying vec2 u; uniform float t; uniform vec3 w; void main(){ float d = length(u - .5) * 2.; gl_FragColor = vec4(w * (.06 + .5 * smoothstep(.75, 1., sin(d * 16. - t * 6.)) * d) * .5, 1.); }' }));
    m.add(s);
    K.scene.add(m);
    return m;
  });
  const letak = (m, g) => {
    m.visible = !!g && !K.tenang;
    if (!g) return;
    m.position.set(g.x, g.y + 2.6, g.z);
    m.rotation.y = g.arah;
  };
  K.animasi.push((t) => {
    const { ke } = K.balap;
    letak(kini, G[max(0, ke)]);
    letak(nanti, ke < 0 ? null : G[ke + 1]);
    kini.scale.setScalar(1 + sin(t * 4) * 0.03);
    kini.material.color.set(ke < 0 ? 0x5dffb8 : 0xffc83a);
    kini.children[0].material.uniforms.w.value.set(ke < 0 ? 0x5dffb8 : 0xffc83a);
  });
}

// ---------- perlengkapan pemain ----------
/** Api jetpack dan pegangan tali, mengikuti pemain di K.penumpang (diisi halaman siswa). */
function perlengkapan(K) {
  const api = new THREE.Group();
  const mat = (color, opacity) => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  for (const s of [-1, 1]) for (const [r, p, w] of [[0.11, 0.95, 0xff8a2a], [0.06, 0.6, 0xe8f6ff]]) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, p, 10, 1, true).rotateX(PI).translate(s * 0.15, -p / 2, 0), mat(w, 0.85));
    api.add(m);
  }
  const kabut = new THREE.Sprite(new THREE.SpriteMaterial({ map: kilau(), color: 0xffa050, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  kabut.scale.setScalar(1.3);
  kabut.position.y = -0.2;
  api.add(kabut);
  const gantung = rakit({ logam: [batang([0, 1.75, 0], [0, 2.5, 0], 0.035, 0x39424d, 5), batang([-0.4, 1.75, 0], [0.4, 1.75, 0], 0.045, 0xf08a2c, 6), bagian(tabung(0.13, 0.13, 0.12, 14), 0xb9c2cc, { p: [0, 2.52, 0], r: [0, 0, PI / 2] })] }, { bayang: false });
  K.scene.add(api, gantung);
  K.animasi.push((t) => {
    const p = K.penumpang;
    api.visible = !!p?.jet;
    gantung.visible = p?.luncur?.jalur.jenis === 'tali';
    if (!p) return;
    const { x, y, z, arah } = p.o;
    api.position.set(x - sin(arah) * 0.34, y + 0.62, z - cos(arah) * 0.34);
    api.rotation.y = gantung.rotation.y = arah;
    api.scale.y = 1 + sin(t * 70) * 0.2;
    gantung.position.set(x, y, z);
  });
}

// ---------- pusaran angin ----------
/** Corong berputar dari tanah ke langit: iblis debu di Mars, angin puting beliung raksasa di Jupiter. */
export function pusaran(K, { tinggi: t, bawah, atas, warna, f = 0, tebal = 0.5 }) {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(atas, bawah, t, 24, 14, true).translate(0, t / 2, 0),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { t: jam, peta: { value: K.tek.awan }, ...seragam({ w: new THREE.Color(warna), f, T: t, a: atas, tebal }) },
      vertexShader: 'varying vec2 u; uniform float t, f, T, a; void main(){ u = uv; vec3 p = position; float k = p.y / T; p.x += sin(k * 8.3 + t * 1.6 + f) * k * a * .6; p.z += cos(k * 7. + t * 1.3 + f) * k * a * .6; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
      fragmentShader: 'varying vec2 u; uniform float t, tebal; uniform vec3 w; uniform sampler2D peta; void main(){ float n = texture2D(peta, vec2(u.x * 2. - t * .9 + u.y * .8, u.y * .8 - t * .25)).g; gl_FragColor = vec4(w * (.75 + n * .5), smoothstep(.45, .95, n) * smoothstep(0., .08, u.y) * smoothstep(1., .55, u.y) * tebal);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    }),
  );
  m.frustumCulled = false;
  K.scene.add(m);
  return m;
}
/** Jupiter: puting beliung raksasa di kejauhan, balon riset yang hanyut, dan bilah turbin yang berputar. */
function langitJupiter(K) {
  const p = [[-520, -330, 1], [470, 420, 0.8]].map(([x, z, s], i) => {
    const m = pusaran(K, { tinggi: 260 * s, bawah: 16 * s, atas: 75 * s, warna: 0xd8a070, f: i * 3, tebal: 0.75 });
    m.position.set(x, -45, z);
    return m;
  });
  const T = LOKASI.jupiter[9];
  const bilah = new THREE.Mesh(satukan(BILAH_TEGAK()), BAHAN.cat);
  bilah.position.set(T.x, PLATFORM[T.p].y, T.z);
  K.scene.add(bilah);
  K.animasi.push((t) => {
    p.forEach((m, i) => (m.rotation.y = -t * (0.5 + i * 0.2)));
    bilah.rotation.y = t * 1.3;
  });
}

// ---------- peristiwa alam ----------
/** Peristiwa berkala: mulai detik ke-`AWAL`, lalu berulang tiap `ULANG` detik selama `LAMA` detik. */
export const PERISTIWA = {
  mars: { judul: 'BADAI DEBU DATANG!', teks: 'Jarak pandang berkurang. Ikuti panah, atau berlindung dulu di Gua Lava.', usai: 'Badai debu reda.' },
  jupiter: { judul: 'BADAI PETIR DAN AURORA!', teks: 'Aurora Jupiter tidak pernah padam dan jauh lebih terang daripada aurora di Bumi.', usai: 'Badai petir mereda.' },
  saturnus: { judul: 'HUJAN METEOR DAN AURORA!', teks: 'Lihat ke langit! Aurora Saturnus muncul di sekitar kutubnya.', usai: 'Hujan meteor selesai.' },
};
const [AWAL, ULANG, LAMA] = [70, 170, 45];
/** Kekuatan peristiwa 0..1 pada detik ke-t sejak mendarat. */
export const kuatPeristiwa = (t) => {
  const u = (((t - AWAL) % ULANG) + ULANG) % ULANG;
  return t < AWAL ? 0 : max(0, min(1, u / 7, (LAMA - u) / 7));
};
function peristiwa(K) {
  const P = PERISTIWA[K.id];
  K.kuat = 0;
  if (!P) return;
  const { fog } = K.semesta.scene;
  const [kabut0, hemi0, surya0] = [fog.density, K.semesta.hemi.intensity, K.semesta.surya.intensity];
  const aurora = K.id === 'mars' ? null : tiraiAurora(K);
  const meteor = K.id === 'saturnus' ? hujanMeteor(K) : null;
  let [umur, lama] = [0, 0];
  K.animasi.push((t, dt) => {
    umur += dt;
    const k = (K.kuat = K.tenang ? 0 : (K.semesta.kuatUji ?? kuatPeristiwa(umur)));
    if (k > 0 !== lama > 0) K.semesta.kabar?.(k > 0 ? P : { usai: P.usai });
    lama = k;
    if (K.id === 'mars') {
      fog.density = kabut0 + k * 0.013;
      K.semesta.hemi.intensity = hemi0 * (1 - k * 0.25);
      K.semesta.surya.intensity = surya0 * (1 - k * 0.6);
      if (K.badai) K.badai.value = k;
    }
    if (aurora) aurora.value = k;
    meteor?.(t, k);
  });
}
function tiraiAurora(K) {
  const k = { value: 0 };
  for (const [a, r, f] of [[2.2, 560, 0], [2.9, 600, 5]]) {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, 300, 90, 1, true, a, 2.3).translate(0, 250, 0),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { t: jam, k, f: { value: f } },
        vertexShader: 'varying vec2 u; uniform float t, f; void main(){ u = uv; vec3 p = position; float g = sin(u.x * 11. + t * .22 + f) * 46. + sin(u.x * 27. - t * .35) * 14.; p.xz *= 1. + g / 900.; p.y += g * .7; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
        fragmentShader: `varying vec2 u; uniform float t, k, f;
          void main(){
            float s = .5 + .5 * sin(u.x * 170. + sin(u.x * 31. + t * .5) * 5. + t * .8);
            s = .35 + .65 * s * (.6 + .4 * sin(u.x * 53. - t * .6 + f));
            float a = smoothstep(0., .12, u.y) * pow(1. - u.y, 1.7) * smoothstep(0., .15, u.x) * smoothstep(1., .85, u.x);
            gl_FragColor = vec4(mix(vec3(.12, 1., .5), vec3(.62, .22, 1.), smoothstep(.12, .7, u.y)) * s * a * k * .85, 1.);
          }`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = -5;
    K.langit.add(m);
    K.animasi.push(() => (m.visible = k.value > 0));
  }
  return k;
}
function hujanMeteor(K) {
  const n = 14;
  const p = new Float32Array(n * 6);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)).setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 6).map((_, i) => (i % 6 < 3 ? 1 : 0)), 3));
  const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, fog: false, depthWrite: false }));
  m.frustumCulled = false;
  K.langit.add(m);
  return (t, k) => {
    m.visible = k > 0;
    if (!k) return;
    for (let i = 0; i < n; i++) {
      const v = t * 0.7 + i * 0.37;
      const u = (v % 1) * 1.5;
      const a = Math.floor(v) * 2.4 + i * 1.9;
      const [x, y, z] = [cos(a) * 430, 330 + (i % 5) * 34, sin(a) * 430];
      const ada = u < 1 && i < n * k;
      [u, max(0, u - 0.2)].forEach((q, j) => p.set(ada ? [x + q * 190, y - q * 190, z + q * 90] : [0, 0, 0], i * 6 + j * 3));
    }
    g.attributes.position.needsUpdate = true;
  };
}
