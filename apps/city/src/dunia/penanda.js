/** Penunjuk misi: garis GPS tipis di jalan, tabung penanda, cincin udara, kapsul, bantalan H, dan tanjakan. */
import * as THREE from 'three';
import { b, bola, gabung, jam, kotak, kotakHalus, tabung } from '../../../racing/src/dunia/bahan.js';
import { RAMP } from '../gerak/fisika.js';
import { BANTALAN, TANJAKAN } from '../peta/zona.js';
import { titikTanjakan } from '../data/misi.js';
import { bahanBersama } from './bentuk.js';

const { PI, sin, cos, min, max, hypot, atan2 } = Math;
const o = new THREE.Object3D();
const W = new THREE.Color();
export const WARNA_MISI = { kurir: '#ffb71c', tolong: '#2fd06b', kejar: '#ff5d73', cari: '#38c8ff', akrobat: '#b07bff' };
const pendar = (frag, vert = '', lain = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { jam, w: { value: new THREE.Color('#ffb71c') }, ...(lain.uniforms ?? {}) }, vertexShader: `varying vec2 u; varying vec3 p; uniform float jam; void main(){ u = uv; p = position; ${vert} gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`, fragmentShader: `varying vec2 u; varying vec3 p; uniform float jam; uniform vec3 w; ${lain.u ?? ''} void main(){ ${frag} }`, blending: lain.tambah ? THREE.AdditiveBlending : THREE.NormalBlending });

export class Penanda {
  constructor(dunia) {
    this.d = dunia;
    const g = (this.obj = new THREE.Group());
    const kota = bahanBersama().kota;
    const bayang = dunia.k.bayangan > 0;
    // tabung penanda setinggi pinggang; berkas tipis di atasnya hanya untuk dilihat dari jauh
    this.pilar = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 190, 16, 1, true).translate(0, 95, 0), pendar('float t = 1. - u.y; gl_FragColor = vec4(w * 1.1, pow(t, 1.8) * .3);', '', { tambah: true }));
    this.lingkar = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0), pendar('gl_FragColor = vec4(w * 1.15, pow(1. - u.y, 1.5) * (.62 + .1 * sin(jam * 3.)) + smoothstep(.05, .0, u.y) * .35);'));
    this.panah = new THREE.Mesh(gabung(b(new THREE.ConeGeometry(1.1, 1.7, 4).rotateX(PI), '#ffffff', [0.1, 0.3, 0.5, -1])), new THREE.MeshBasicMaterial({ fog: false, transparent: true, opacity: 0.95 }));
    // garis GPS
    this.N = 110;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.N * 6), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.N * 4), 2).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(Array.from({ length: this.N - 1 }, (_, i) => [0, 1, 2, 1, 3, 2].map((k) => i * 2 + k)).flat());
    this.garis = new THREE.Mesh(geo, pendar('float t = smoothstep(0., .25, u.x) * smoothstep(1., .75, u.x); gl_FragColor = vec4(w, t * .5 * smoothstep(420., 260., u.y) * smoothstep(4., 14., u.y));'));
    this.garis.material.polygonOffset = true;
    this.garis.material.polygonOffsetFactor = -6;
    this.garis.material.polygonOffsetUnits = -6;
    this.garis.frustumCulled = false;
    this.garis.renderOrder = 3;
    // gerbang, cincin, kapsul
    this.gerbang = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.16, 8, 48).translate(0, 5, 0), new THREE.MeshBasicMaterial({ fog: false, transparent: true, opacity: 0.8 }));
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
    const ramp = gabung(b(gr, (x, y, z) => W.set(Math.abs(x) > l - 0.45 ? '#d9a520' : '#7b8088').clone(), 'baja'), [-1, 1].map((s) => b(kotakHalus(0.14, 0.4, 0.14, 0.04), '#e0861e', 'pijar', { p: [s * l, t + 0.2, 0] })));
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
    this.tujuan(null);
    dunia.scene.add(g);
  }
  /** t = tahap misi (x, y, z, r, j, a) dan kategori untuk warnanya; null = sembunyikan. */
  tujuan(t, kategori = 'kurir') {
    this.t = t;
    for (const x of [this.pilar, this.lingkar, this.panah]) x.visible = !!t;
    this.gerbang.visible = !!t && (t.j === 'lompat' || t.j === 'cincin');
    this.kapsul.visible = t?.j === 'kapsul';
    if (!t) return void (this.garis.visible = false);
    const w = WARNA_MISI[kategori];
    for (const x of [this.pilar, this.lingkar, this.garis]) x.material.uniforms.w.value.set(w);
    this.panah.material.color.set(w);
    this.gerbang.material.color.set(w);
    this.pilar.position.set(t.x, t.y - 1, t.z);
    this.lingkar.position.set(t.x, t.y - 0.3, t.z);
    this.lingkar.scale.set(t.r, t.j === 'gerbang' ? 5 : 2, t.r);
    this.lingkar.visible = !this.gerbang.visible;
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
      const [sx, sz] = [((c[2] - a[2]) / d) * 0.42, (-(c[0] - a[0]) / d) * 0.42];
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
  gerak({ x, z }) {
    const t = jam.value;
    if (this.t) {
      const j = hypot(this.t.x - x, this.t.z - z);
      this.pilar.scale.set(min(4, max(0.4, j / 130)), 1, min(4, max(0.4, j / 130)));
      this.pilar.visible = j > 45;
      this.panah.visible = this.t.j === 'kaki' || j < 160;
      this.panah.position.set(this.t.x, this.t.y + (this.t.j === 'kaki' ? 4.4 : this.t.j === 'cincin' ? 10 : 5.5) + sin(t * 3) * 0.3, this.t.z);
      this.panah.scale.setScalar(this.t.j === 'kaki' ? 0.4 : max(0.8, min(2, j / 70)));
      this.panah.rotation.y = t * 1.6;
      this.kapsul.position.set(this.t.x, this.t.y + 1.9 + sin(t * 2.2) * 0.25, this.t.z);
      this.kapsul.rotation.set(0.3, t * 1.4, 0);
      if (this.t.a === undefined && this.gerbang.visible && j > 14) this.gerbang.rotation.y = atan2(this.t.x - x, this.t.z - z);
    }
  }
}
