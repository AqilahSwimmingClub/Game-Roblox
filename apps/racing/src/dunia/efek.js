/** Efek balapan: butiran (percikan, api, asap, cipratan), jejak ban, garis kecepatan, kotak soal, roket, dan jeli. */
import * as THREE from 'three';
import { BAHAN, b, bola, gabung, kotakHalus, tabung } from './bahan.js';

const { PI, sin, cos, random } = Math;
const acak = (x) => (random() - 0.5) * 2 * x;
const W = new THREE.Color();

/** Kolam butiran tetap: tidak ada alokasi saat bermain. */
class Butiran {
  constructor(n, aditif) {
    this.n = n;
    this.i = 0;
    this.p = new Float32Array(n * 3);
    this.v = new Float32Array(n * 3);
    this.w = new Float32Array(n * 4);
    this.u = new Float32Array(n);
    this.o = Array.from({ length: n }, () => ({ umur: 0, lama: 1, berat: 0, u0: 0, u1: 0, a: 1 }));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('w', new THREE.BufferAttribute(this.w, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('u', new THREE.BufferAttribute(this.u, 1).setUsage(THREE.DynamicDrawUsage));
    this.skala = { value: 600 };
    this.obj = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: aditif ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { skala: this.skala },
      vertexShader: 'attribute vec4 w; attribute float u; uniform float skala; varying vec4 c; void main(){ c = w; vec4 q = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; gl_PointSize = w.a <= 0. ? 0. : clamp(u * skala / -q.z, 1., 160.); }',
      fragmentShader: `varying vec4 c; void main(){ float d = length(gl_PointCoord - .5) * 2.; float k = ${aditif ? 'pow(max(0., 1. - d), 1.5) * 1.6' : '1. - smoothstep(.35, 1., d)'}; if (k * c.a < .01) discard; gl_FragColor = vec4(c.rgb, k * c.a);
        #include <colorspace_fragment>
      }`,
    }));
    this.obj.frustumCulled = false;
    this.obj.renderOrder = 6;
    this.hidup = 0;
  }
  tambah(x, y, z, vx, vy, vz, warna, { lama = 0.5, u0 = 0.2, u1 = 0, berat = 0, a = 1 } = {}) {
    const i = (this.i = (this.i + 1) % this.n);
    this.p.set([x, y, z], i * 3);
    this.v.set([vx, vy, vz], i * 3);
    W.set(warna).toArray(this.w, i * 4);
    Object.assign(this.o[i], { umur: lama, lama, berat, u0, u1, a });
    this.hidup = 60;
  }
  langkah(dt) {
    if (this.hidup-- <= 0) return void (this.obj.visible = false);
    this.obj.visible = true;
    const { p, v, w, u, o } = this;
    for (let i = 0; i < this.n; i++) {
      const q = o[i];
      if (q.umur <= 0) {
        w[i * 4 + 3] = 0;
        continue;
      }
      q.umur -= dt;
      v[i * 3 + 1] -= q.berat * dt;
      for (let k = 0; k < 3; k++) p[i * 3 + k] += v[i * 3 + k] * dt;
      const t = Math.max(0, q.umur / q.lama);
      w[i * 4 + 3] = t * q.a;
      u[i] = q.u1 + (q.u0 - q.u1) * t;
      this.hidup = 60;
    }
    const a = this.obj.geometry.attributes;
    a.position.needsUpdate = a.w.needsUpdate = a.u.needsUpdate = true;
  }
}

/** Kaca kotak soal bertanda tanya. */
function gambarTanya() {
  const k = document.createElement('canvas');
  k.width = k.height = 128;
  const g = k.getContext('2d');
  const l = g.createLinearGradient(0, 0, 128, 128);
  l.addColorStop(0, '#ffffff');
  l.addColorStop(1, '#cfe2ff');
  g.fillStyle = l;
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(255,255,255,.95)';
  g.lineWidth = 12;
  g.strokeRect(6, 6, 116, 116);
  g.font = '900 92px "Arial Black", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#17204a';
  g.fillText('?', 64, 70);
  const t = new THREE.CanvasTexture(k);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Efek {
  constructor(scene, rinci) {
    this.scene = scene;
    this.nyala = new Butiran(Math.round(520 * rinci), true);
    this.debu = new Butiran(Math.round(320 * rinci), false);
    this.rinci = rinci;
    // jejak ban
    this.N = 220;
    const g = new THREE.BufferGeometry();
    this.jp = new Float32Array(this.N * 12);
    this.ja = new Float32Array(this.N * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.jp, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('a', new THREE.BufferAttribute(this.ja, 1).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(Array.from({ length: this.N }, (_, i) => [0, 1, 2, 1, 3, 2].map((k) => i * 4 + k)).flat());
    this.jejak = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide, vertexShader: 'attribute float a; varying float v; void main(){ v = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float v; void main(){ gl_FragColor = vec4(.03, .03, .04, v * .5); }' }));
    this.jejak.frustumCulled = false;
    this.ji = 0;
    this.lalu = new Map();
    // kotak soal
    this.kotak = new THREE.InstancedMesh(new THREE.BoxGeometry(1.75, 1.75, 1.75), new THREE.MeshBasicMaterial({ map: gambarTanya(), transparent: true, opacity: 0.95, toneMapped: false }), 24);
    this.kotak.frustumCulled = false;
    this.kotak.castShadow = true;
    this.kotak.count = 0;
    // roket dan jeli
    const geoRoket = gabung(b(tabung(0.24, 0.24, 1.1, 14), '#f4f6fa', 'plastik', { r: [PI / 2, 0, 0] }), b(new THREE.ConeGeometry(0.24, 0.5, 14), '#ff4f64', 'cat', { p: [0, 0, 0.8], r: [PI / 2, 0, 0] }), ...[0, 1, 2].map((i) => b(kotakHalus(0.06, 0.4, 0.42, 0.02), '#ff4f64', 'cat', { p: [sin(i * 2.1) * 0.3, cos(i * 2.1) * 0.3, -0.42], r: [0, 0, -i * 2.1] })), ...[-1, 1].map((s) => [b(bola(0.09, 10, 8), '#ffffff', 'plastik', { p: [s * 0.14, 0.12, 0.62] }), b(bola(0.045, 8, 6), '#17181d', 'plastik', { p: [s * 0.15, 0.13, 0.7] })]));
    this.roket = Array.from({ length: 6 }, () => Object.assign(new THREE.Mesh(geoRoket, BAHAN.serba), { visible: false }));
    const mJeli = new THREE.MeshStandardMaterial({ color: '#b06bff', roughness: 0.08, metalness: 0, transparent: true, opacity: 0.82, emissive: '#5a1ab8', emissiveIntensity: 0.4 });
    this.jeli = Array.from({ length: 12 }, () => Object.assign(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), mJeli), { visible: false, castShadow: true }));
    scene.add(this.nyala.obj, this.debu.obj, this.jejak, this.kotak, ...this.roket, ...this.jeli);
    this.o = new THREE.Object3D();
    this.t = 0;
  }
  bersih() {
    this.ja.fill(0);
    this.jejak.geometry.attributes.a.needsUpdate = true;
    this.lalu.clear();
    this.kotak.count = 0;
    for (const m of [...this.roket, ...this.jeli]) m.visible = false;
  }
  /** daftar = [{ x, y, z, a, emas, besar 0–1 }] */
  gambarKotak(daftar) {
    const { o, kotak: k } = this;
    k.count = Math.min(24, daftar.length);
    for (let i = 0; i < k.count; i++) {
      const q = daftar[i];
      o.position.set(q.x, q.y + 1.5 + sin(this.t * 2 + i) * 0.13, q.z);
      o.rotation.set(0.25, this.t * (q.emas ? 1.9 : 1.1) + i, 0.2);
      o.scale.setScalar(Math.max(0.001, q.besar * (q.emas ? 1.22 : 1)));
      o.updateMatrix();
      k.setMatrixAt(i, o.matrix);
      k.setColorAt(i, q.emas ? W.set('#ffb800') : W.setHSL((0.52 + i * 0.13 + this.t * 0.05) % 1, 0.95, 0.6));
    }
    k.instanceMatrix.needsUpdate = true;
    if (k.instanceColor) k.instanceColor.needsUpdate = true;
  }
  pecah(x, y, z, emas) {
    const w = emas ? ['#ffd23c', '#fff3b0', '#ff9a1a'] : ['#7fe3ff', '#ffffff', '#ff8ad8', '#b9ff7a'];
    for (let i = 0; i < 34 * this.rinci; i++) this.nyala.tambah(x + acak(0.7), y + 1.5 + acak(0.7), z + acak(0.7), acak(7), random() * 7, acak(7), w[i % w.length], { lama: 0.5 + random() * 0.5, u0: 0.5, berat: 12 });
  }
  ledak(x, y, z, warna) {
    for (let i = 0; i < 30 * this.rinci; i++) this.nyala.tambah(x, y + 0.8, z, acak(9), random() * 8, acak(9), i % 3 ? warna : '#ffffff', { lama: 0.6, u0: 0.7, berat: 9 });
  }
  /** Bintang-bintang kegembiraan saat jawaban benar. */
  pesta(x, y, z) {
    for (let i = 0; i < 40 * this.rinci; i++) this.nyala.tambah(x + acak(0.8), y + 1, z + acak(0.8), acak(5), 4 + random() * 7, acak(5), ['#ffd23c', '#4fff9a', '#38c8ff', '#ff6ab8'][i % 4], { lama: 1, u0: 0.42, berat: 9 });
  }
  /** Efek terus-menerus satu kart. t = { x,y,z,a }, isi keadaan. */
  kart(kunci, t, { v, drift, isi = 0, turbo = 0, bahu, hTanah, h = 0, basah, sembur, warnaDebu }, dt) {
    const [s, c] = [sin(t.a), cos(t.a)];
    const di = (kx, ky, kz) => [t.x + c * kx + s * kz, t.y + ky, t.z - s * kx + c * kz];
    const peluang = (r) => random() < r * dt * this.rinci;
    if (turbo > 0)
      for (const sd of sembur[0] ? [-1, 1] : [0])
        if (peluang(62)) {
          const p = di(sembur[0] * sd, sembur[1], sembur[2]);
          this.nyala.tambah(...p, s * (v - 9) + acak(0.8), acak(0.8), c * (v - 9) + acak(0.8), random() < 0.45 ? '#5ad8ff' : '#ff8a1a', { lama: 0.22, u0: 0.85, u1: 0.15 });
        }
    const diTanah = h <= 0;
    if (drift && diTanah) {
      const w = isi > 1.35 ? '#ff8a14' : isi > 0.6 ? '#3aa8ff' : '#e8edf5';
      for (const sd of [-1, 1]) {
        if (peluang(isi > 0.6 ? 70 : 24)) this.nyala.tambah(...di(sd * 0.86, 0.14, -0.9), acak(2.4) - s * 3, 1.5 + random() * 3.4, acak(2.4) - c * 3, w, { lama: 0.34, u0: isi > 1.35 ? 0.42 : 0.3, berat: 9 });
        if (peluang(26)) this.debu.tambah(...di(sd * 0.86, 0.2, -1), acak(0.8), 0.6, acak(0.8), basah ? '#dbe7f0' : '#d3d0cc', { lama: 0.7, u0: 0.35, u1: 1.5, a: 0.26 });
      }
      this.#cap(kunci, di);
    } else this.lalu.delete(kunci);
    if (diTanah && v > 12) {
      if (basah > 0.5 && peluang(v * 1.1)) this.debu.tambah(...di((random() < 0.5 ? -1 : 1) * 0.85, 0.12, -1), acak(1.6), 2.2 + random() * 2, acak(1.6), '#cfe0ee', { lama: 0.4, u0: 0.16, u1: 0.4, berat: 9, a: 0.55 });
      if (warnaDebu && peluang((bahu ? 46 : 16) * (v / 34))) this.debu.tambah(...di((random() < 0.5 ? -1 : 1) * 0.85, 0.2, -1.1), acak(1), 0.9 + random(), acak(1), warnaDebu, { lama: 0.9, u0: 0.5, u1: 1.9, a: bahu ? 0.5 : 0.28 });
      else if (bahu && peluang(30)) this.debu.tambah(...di((random() < 0.5 ? -1 : 1) * 0.85, 0.2, -1.1), acak(1), 0.9 + random(), acak(1), '#b9ab90', { lama: 0.7, u0: 0.4, u1: 1.4, a: 0.4 });
    }
  }
  #cap(kunci, di) {
    const kini = [-0.98, -0.62, 0.62, 0.98].map((x) => di(x, 0.075, -0.78));
    const dulu = this.lalu.get(kunci);
    if (dulu && Math.hypot(dulu[0][0] - kini[0][0], dulu[0][2] - kini[0][2]) < 0.8) return;
    if (dulu)
      for (const k of [0, 2]) {
        const i = (this.ji = (this.ji + 1) % this.N);
        this.jp.set([...dulu[k], ...dulu[k + 1], ...kini[k], ...kini[k + 1]], i * 12);
        this.ja.fill(1, i * 4, i * 4 + 4);
      }
    this.lalu.set(kunci, kini);
    this.jejak.geometry.attributes.position.needsUpdate = true;
  }
  /** daftar roket di udara: [{ x, y, z, a }] */
  gambarRoket(daftar) {
    this.roket.forEach((m, i) => {
      const q = daftar[i];
      m.visible = !!q;
      if (!q) return;
      m.position.set(q.x, q.y + 1.1, q.z);
      m.rotation.set(0, q.a, this.t * 6, 'YXZ');
      if (random() < 0.7) this.nyala.tambah(q.x - sin(q.a) * 0.8, q.y + 1.1, q.z - cos(q.a) * 0.8, acak(1), acak(1), acak(1), '#ff9a3a', { lama: 0.35, u0: 0.7 });
    });
  }
  gambarJeli(daftar) {
    this.jeli.forEach((m, i) => {
      const q = daftar[i];
      m.visible = !!q;
      if (!q) return;
      const g = sin(this.t * 5 + i) * 0.09;
      m.position.set(q.x, q.y + 0.35, q.z);
      m.scale.set(1.15 + g, 0.72 - g, 1.15 + g);
    });
  }
  langkah(dt, skala) {
    this.t += dt;
    this.nyala.skala.value = this.debu.skala.value = skala;
    this.nyala.langkah(dt);
    this.debu.langkah(dt);
    if (this.t - (this.pudar ?? 0) > 0.12) {
      this.pudar = this.t;
      for (let i = 0; i < this.ja.length; i++) this.ja[i] = Math.max(0, this.ja[i] - 0.016);
      this.jejak.geometry.attributes.a.needsUpdate = true;
    }
  }
}

/** Garis kecepatan di tepi layar saat Nitro. */
export function garisCepat() {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { kuat: { value: 0 }, jam: { value: 0 }, rasio: { value: 1.8 } },
    vertexShader: 'varying vec2 u; void main(){ u = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 u; uniform float kuat, jam, rasio; float a(float x){ return fract(sin(x * 91.7) * 43758.5); }
      void main(){ vec2 p = vec2(u.x * rasio, u.y + .12); float r = length(p); float s = atan(p.y, p.x) * 23.; float i = floor(s); float f = abs(fract(s) - .5);
        float g = step(.52, a(i + floor(jam * 13.) * 7.)); float l = smoothstep(.34 * a(i + 3.) + .06, 0., f); float d = smoothstep(.62 + a(i) * .5, 1.7, r); gl_FragColor = vec4(1., 1., 1., g * l * d * kuat * .62); }`,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
  o.frustumCulled = false;
  o.renderOrder = 20;
  o.visible = false;
  return o;
}
