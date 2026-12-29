/** Penunjuk misi: garis GPS di jalan, pilar cahaya, gerbang, kapsul, bantalan H, tanjakan, koin, dan mobil NPC. */
import * as THREE from 'three';
import { b, bola, gabung, jam, kotak, kotakHalus, tabung } from '../../../racing/src/dunia/bahan.js';
import { rakit, gambarRoda } from '../../../racing/src/dunia/pembalap3d.js';
import { RAMP } from '../gerak/fisika.js';
import { BENTUK_NPC } from '../gerak/lalu.js';
import { BANTALAN, TANJAKAN } from '../peta/zona.js';
import { titikTanjakan } from '../data/misi.js';
import { LAMPU, bahanBersama } from './bentuk.js';

const { PI, sin, cos, min, max, hypot, atan2 } = Math;
const o = new THREE.Object3D();
const W = new THREE.Color();
export const WARNA_MISI = { kurir: '#ffb71c', tolong: '#2fd06b', kejar: '#ff5d73', cari: '#38c8ff', akrobat: '#b07bff' };
const pendar = (frag, vert = '', lain = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { jam, w: { value: new THREE.Color('#ffb71c') }, ...(lain.uniforms ?? {}) }, vertexShader: `varying vec2 u; varying vec3 p; uniform float jam; void main(){ u = uv; p = position; ${vert} gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`, fragmentShader: `varying vec2 u; varying vec3 p; uniform float jam; uniform vec3 w; ${lain.u ?? ''} void main(){ ${frag} }`, blending: lain.tambah ? THREE.AdditiveBlending : THREE.NormalBlending });

const NPC = {
  sedan: () => gabung(b(rakit([[-2.2, 0.78, 0.36, 0.92, 5], [-2, 0.92, 0.28, 1, 6], [1.6, 0.92, 0.28, 0.98, 5], [2.15, 0.76, 0.36, 0.78, 4]], 18), '#ffffff', 'cat'), b(rakit([[-1.6, 0.68, 0.95, 1.1, 4], [-1, 0.74, 0.95, 1.55, 4], [0.3, 0.74, 0.95, 1.56, 4], [1.05, 0.7, 0.95, 1.02, 4]], 16), '#22384f', 'kaca'), b(kotakHalus(1.3, 0.08, 1.4, 0.04), '#ffffff', 'cat', { p: [0, 1.56, -0.36] }), kaki(0.88, 1.3, -1.3), sorot(0.6, 0.72, 2.1)),
  van: () => gabung(b(rakit([[-2.4, 0.9, 0.4, 2, 7], [-2.2, 1, 0.32, 2.15, 7], [1.2, 1, 0.32, 2.15, 7], [1.9, 0.98, 0.32, 1.2, 5], [2.3, 0.84, 0.4, 0.95, 4]], 20), '#ffffff', 'cat'), b(kotak(2.04, 0.6, 3), '#22384f', 'kaca', { p: [0, 1.6, -0.6] }), b(kotakHalus(1.7, 0.66, 0.1, 0.04), '#22384f', 'kaca', { p: [0, 1.64, 1.6], r: [-0.62, 0, 0] }), kaki(0.94, 1.45, -1.5), sorot(0.66, 0.82, 2.24)),
  truk: () => gabung(b(kotakHalus(2.3, 2.4, 4.4, 0.12), '#f4f6fa', 'baja', { p: [0, 1.95, -1.1] }), b(kotak(2.34, 0.5, 4.2), '#ffffff', 'cat', { p: [0, 1.4, -1.1] }), b(kotakHalus(2.1, 1.7, 1.7, 0.25), '#ffffff', 'cat', { p: [0, 1.4, 2.2] }), b(kotakHalus(1.8, 0.6, 0.1, 0.04), '#22384f', 'kaca', { p: [0, 1.75, 3.04] }), kaki(1, 2, -2.2, 0.5), sorot(0.75, 0.85, 3.02)),
  angkot: () => gabung(b(rakit([[-2.3, 0.86, 0.42, 1.95, 7], [-2.1, 0.96, 0.34, 2.05, 7], [1.7, 0.96, 0.34, 2.05, 7], [2.1, 0.92, 0.36, 1.2, 5], [2.25, 0.84, 0.42, 1, 4]], 20), '#ffffff', 'cat'), b(kotak(1.98, 0.55, 3.2), '#22384f', 'kaca', { p: [0, 1.55, -0.2] }), b(kotak(1.99, 0.18, 4), '#fff4d8', 'cat', { p: [0, 1.05, -0.1] }), b(kotakHalus(0.9, 0.24, 0.3, 0.05), '#ffd34d', LAMPU, { p: [0, 2.16, 1.4] }), kaki(0.9, 1.35, -1.4), sorot(0.66, 0.84, 2.18)),
};
const kaki = (x, z1, z2, r = 0.4) => [-1, 1].flatMap((s) => [z1, z2].map((z) => gambarRoda(r, 0.28, '#cfd5df').translate(s * x, r, z)));
const sorot = (x, y, z) => [-1, 1].map((s) => [b(kotakHalus(0.34, 0.18, 0.1, 0.04), '#fff4d0', 'pijar', { p: [s * x, y, z] }), b(kotakHalus(0.34, 0.14, 0.1, 0.04), '#ff2a2a', 'pijar', { p: [s * x, y, -z] })]);
const CAT_NPC = ['#f4f6fa', '#d94f3d', '#2f7fc1', '#3f9b6b', '#e8a33d', '#39424f', '#8fb8de', '#7a4fb0'];

export class Penanda {
  constructor(dunia, koin, lalu) {
    Object.assign(this, { d: dunia, koin, lalu });
    const g = (this.obj = new THREE.Group());
    const kota = bahanBersama().kota;
    const bayang = dunia.k.bayangan > 0;
    // pilar cahaya tujuan
    this.pilar = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 240, 28, 1, true).translate(0, 120, 0), pendar('float t = 1. - u.y; float g = .55 + .45 * sin(u.y * 90. - jam * 6.); gl_FragColor = vec4(w * 1.2, pow(t, 1.6) * (.28 + .24 * g));', '', { tambah: true }));
    this.lingkar = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), pendar('float r = length(p.xz); float a = atan(p.z, p.x); float s = smoothstep(1., .96, r) * smoothstep(.84, .88, r); s += smoothstep(.8, .78, r) * smoothstep(.68, .7, r) * step(.5, fract(a * 12. / 6.2832 + jam * .4)); s += (1. - smoothstep(0., 1., r)) * .3; gl_FragColor = vec4(w, clamp(s, 0., 1.) * .85);'));
    this.panah = new THREE.Mesh(gabung(b(new THREE.ConeGeometry(1.5, 2.4, 4).rotateX(PI), '#ffffff', [0.1, 0.3, 0.5, -1])), new THREE.MeshBasicMaterial({ fog: false, transparent: true, opacity: 0.95 }));
    // garis GPS
    this.N = 110;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.N * 6), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.N * 4), 2).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(Array.from({ length: this.N - 1 }, (_, i) => [0, 1, 2, 1, 3, 2].map((k) => i * 2 + k)).flat());
    this.garis = new THREE.Mesh(geo, pendar('float c = fract((u.y - jam * 9.) / 5. + abs(u.x - .5) * .55); float pan = smoothstep(.42, .5, c) * smoothstep(1., .92, c); float t = smoothstep(0., .08, u.x) * smoothstep(1., .92, u.x); gl_FragColor = vec4(mix(w * .75, vec3(1.), pan * .55), t * (.42 + pan * .5) * smoothstep(420., 300., u.y));'));
    this.garis.material.polygonOffset = true;
    this.garis.material.polygonOffsetFactor = -6;
    this.garis.material.polygonOffsetUnits = -6;
    this.garis.frustumCulled = false;
    this.garis.renderOrder = 3;
    // gerbang, cincin, kapsul
    this.gerbang = new THREE.Mesh(gabung(b(new THREE.TorusGeometry(6.2, 0.38, 10, 40), '#ffffff', [0.2, 0.2, 0.9, -1], { p: [0, 5, 0] }), b(new THREE.TorusGeometry(6.9, 0.14, 8, 40), '#22384f', 'baja', { p: [0, 5, 0] })), kota);
    this.kapsul = new THREE.Mesh(gabung(b(new THREE.CapsuleGeometry(0.7, 1.1, 8, 18), '#5fe3ff', [0.3, 0.1, 0.5, -1]), b(tabung(0.76, 0.76, 0.34, 20), '#ffc531', 'krom'), [-1, 1].map((s) => b(tabung(0.74, 0.74, 0.1, 20), '#ffc531', 'krom', { p: [0, s * 0.6, 0] }))), kota);
    g.add(this.pilar, this.lingkar, this.panah, this.garis, this.gerbang, this.kapsul);
    for (const x of [this.pilar, this.lingkar]) x.renderOrder = 4;
    // tanjakan lompat dan bantalan mendarat: tetap di dunia
    const P = dunia.isi.peta;
    const [l, t] = [RAMP.lebar, RAMP.tinggi];
    const irisan = Array.from({ length: 9 }, (_, i) => [-RAMP.panjang + (i / 8) * RAMP.panjang, t * (i / 8) ** 1.35]);
    const v = [];
    for (let i = 0; i < 8; i++) {
      const [[z1, y1], [z2, y2]] = [irisan[i], irisan[i + 1]];
      const q = (a, c, d, e) => v.push(...a, ...c, ...d, ...a, ...d, ...e);
      q([-l, y1, z1], [-l, y2, z2], [l, y2, z2], [l, y1, z1]);
      q([-l, -1, z1], [-l, -1, z2], [-l, y2, z2], [-l, y1, z1]);
      q([l, -1, z2], [l, -1, z1], [l, y1, z1], [l, y2, z2]);
    }
    v.push(-l, -1, 0, l, -1, 0, l, t, 0, -l, -1, 0, l, t, 0, -l, t, 0);
    const gr = new THREE.BufferGeometry();
    gr.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    gr.computeVertexNormals();
    const ramp = gabung(b(gr, (x, y, z) => W.set(Math.floor((z + 20) * 0.9 + Math.abs(x) * 0.5) % 2 ? '#ffc21a' : '#ff6a2a').clone(), 'cat'), [-1, 1].map((s) => b(kotakHalus(0.2, 0.5, 0.2, 0.05), '#5fe3ff', 'pijar', { p: [s * l, t + 0.2, 0] })));
    this.tetap = [[ramp, TANJAKAN.map(([a, c, f]) => titikTanjakan(P, a, c, f, 0))]];
    const pad = gabung(b(tabung(8, 8.4, 0.5, 36), '#39424f', 'beton'), b(new THREE.TorusGeometry(7.2, 0.18, 6, 44).rotateX(PI / 2), '#ffd23c', 'pijar', { p: [0, 0.27, 0] }), [-1.8, 1.8].map((x) => b(kotak(0.9, 0.06, 6), '#ffffff', 'cat', { p: [x, 0.27, 0] })), b(kotak(3.2, 0.06, 0.9), '#ffffff', 'cat', { p: [0, 0.27, 0] }), Array.from({ length: 8 }, (_, i) => b(bola(0.2, 8, 6), '#5fe3ff', 'pijar', { p: [cos((i * PI) / 4) * 7.9, 0.35, sin((i * PI) / 4) * 7.9] })));
    this.tetap.push([pad, BANTALAN.map(([s, dx, dz]) => { const p = P.simpang[s]; const [x, z] = [p.x + dx, p.z + dz]; let y = -9; for (const [u, w] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) y = max(y, P.tanah(x + u, z + w)); return { x, z, y: y - 0.12, a: 0 }; })]);
    for (const [geo2, letak] of this.tetap) {
      const m = new THREE.InstancedMesh(geo2, kota, letak.length);
      letak.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.a, 0); o.scale.setScalar(1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
      m.receiveShadow = bayang;
      m.computeBoundingSphere();
      g.add(m);
    }
    // koin, cincin udara, NPC
    const buat = (geo3, n, k = kota) => { const m = new THREE.InstancedMesh(geo3, k, n); m.frustumCulled = false; m.count = 0; m.castShadow = bayang; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(m); return m; };
    this.mKoin = buat(gabung(b(tabung(0.62, 0.62, 0.14, 20).rotateX(PI / 2), '#ffc531', [0.7, 0.22, 0.3, -1]), b(new THREE.TorusGeometry(0.62, 0.08, 8, 22), '#ff9f1a', [0.7, 0.2, 0.2, -1]), b(new THREE.OctahedronGeometry(0.3, 0), '#fff3b0', [0.2, 0.2, 0.5, -1], { s: [1, 1, 0.45] })), 90);
    this.mCincin = buat(gabung(b(new THREE.TorusGeometry(7, 0.42, 10, 44), '#ffd23c', [0.5, 0.2, 0.55, -1])), 12);
    this.mNpc = BENTUK_NPC.map((j) => { const m = buat(NPC[j](), 24); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(72).fill(1), 3); return m; });
    this.tujuan(null);
    dunia.scene.add(g);
  }
  /** t = tahap misi (x, y, z, r, j, a) dan kategori untuk warnanya; null = sembunyikan. */
  tujuan(t, kategori = 'kurir') {
    this.t = t;
    for (const x of [this.pilar, this.lingkar, this.panah]) x.visible = !!t;
    this.gerbang.visible = !!t && (t.j === 'gerbang' || t.j === 'lompat' || t.j === 'cincin');
    this.kapsul.visible = t?.j === 'kapsul';
    if (!t) return void (this.garis.visible = false);
    const w = WARNA_MISI[kategori];
    for (const x of [this.pilar, this.lingkar, this.garis]) x.material.uniforms.w.value.set(w);
    this.panah.material.color.set(w);
    this.pilar.position.set(t.x, t.y - 1, t.z);
    this.lingkar.position.set(t.x, t.y + 0.35, t.z);
    this.lingkar.scale.setScalar(t.r);
    this.lingkar.visible = t.j !== 'gerbang' && t.j !== 'lompat' && t.j !== 'cincin';
    this.gerbang.position.set(t.x, t.y + (t.j === 'lompat' ? -0.6 : t.j === 'cincin' ? -4 : 0), t.z);
    this.gerbang.rotation.y = t.a ?? 0;
  }
  /** Garis GPS dari pemain sepanjang rute; titik = [[x, y, z] …]. */
  rute(titik) {
    this.garis.visible = !!titik && titik.length > 1;
    if (!this.garis.visible) return;
    const [p, u] = [this.garis.geometry.attributes.position.array, this.garis.geometry.attributes.uv.array];
    let n = 0;
    let jauh = 0;
    let sisa = 4;
    const taruh = (a, c, f, w) => {
      if (n >= this.N) return;
      const d = hypot(c[0] - a[0], c[2] - a[2]) || 1;
      const [sx, sz] = [((c[2] - a[2]) / d) * 1.5, (-(c[0] - a[0]) / d) * 1.5];
      const [q, r, s] = [0, 1, 2].map((k) => a[k] + (c[k] - a[k]) * f);
      p.set([q - sx, r + 0.22, s - sz, q + sx, r + 0.22, s + sz], n * 6);
      u.set([0, w, 1, w], n * 4);
      n++;
    };
    for (let i = 1; i < titik.length && n < this.N; i++) {
      const [a, c] = [titik[i - 1], titik[i]];
      const d = hypot(c[0] - a[0], c[2] - a[2]);
      for (; sisa < d && n < this.N; sisa += 4) taruh(a, c, sisa / d, jauh + sisa);
      sisa -= d;
      jauh += d;
    }
    const g = this.garis.geometry;
    g.setDrawRange(0, max(0, n - 1) * 6);
    g.attributes.position.needsUpdate = g.attributes.uv.needsUpdate = true;
  }
  gerak(_dt, { x, z }, ambil, T) {
    const t = jam.value;
    if (this.t) {
      const j = hypot(this.t.x - x, this.t.z - z);
      this.pilar.scale.set(min(3, max(1, j / 160)), 1, min(3, max(1, j / 160)));
      this.pilar.visible = j > this.t.r * 0.8;
      this.panah.position.set(this.t.x, this.t.y + (this.t.j === 'kaki' ? 4.4 : this.t.j === 'cincin' ? 10 : 7.5) + sin(t * 3) * 0.7 + min(40, j * 0.05), this.t.z);
      this.panah.scale.setScalar(max(this.t.j === 'kaki' ? 0.5 : 1, min(9, j / 70)));
      this.panah.rotation.y = t * 1.6;
      this.kapsul.position.set(this.t.x, this.t.y + 1.9 + sin(t * 2.2) * 0.25, this.t.z);
      this.kapsul.rotation.set(0.3, t * 1.4, 0);
      if (this.t.a === undefined && this.gerbang.visible && j > 14) this.gerbang.rotation.y = atan2(this.t.x - x, this.t.z - z);
    }
    let [n, m] = [0, 0];
    this.koin.sekitar(x, z, 420, (k) => {
      if (ambil.has(k.i)) return;
      const d = hypot(k.x - x, k.z - z);
      if (k.udara ? m >= 12 : n >= 90 || d > 130 * min(1.4, this.d.k.benda / 260)) return;
      o.position.set(k.x, k.y + (k.udara ? 0 : sin(t * 3 + k.i) * 0.12), k.z);
      o.rotation.set(0, k.udara ? k.a : t * 2.6 + k.i * 0.4, 0);
      o.scale.setScalar(1);
      o.updateMatrix();
      if (k.udara) this.mCincin.setMatrixAt(m++, o.matrix);
      else this.mKoin.setMatrixAt(n++, o.matrix);
    });
    this.mKoin.count = n;
    this.mCincin.count = m;
    this.lalu.langkah(T);
    const isi = [0, 0, 0, 0];
    const batas = min(420, this.d.k.benda * 1.3);
    for (const c of this.lalu.mobil) {
      if (!c.jalan || isi[c.j] >= 24 || hypot(c.x - x, c.z - z) > batas) continue;
      o.position.set(c.x, c.y + 0.06, c.z);
      o.rotation.set(c.dongak, c.arah, 0, 'YXZ');
      o.scale.setScalar(max(0.01, c.f));
      o.updateMatrix();
      const M = this.mNpc[c.j];
      M.setMatrixAt(isi[c.j], o.matrix);
      M.setColorAt(isi[c.j]++, W.set(c.j === 3 ? '#1fa06a' : CAT_NPC[c.w]));
    }
    this.mNpc.forEach((M, i) => { M.count = isi[i]; M.instanceColor.needsUpdate = true; });
    for (const M of [this.mKoin, this.mCincin, ...this.mNpc]) (M.visible = M.count > 0), (M.instanceMatrix.needsUpdate = true);
  }
}
