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
function gambarTanya(palsu) {
  const k = document.createElement('canvas');
  k.width = k.height = 128;
  const g = k.getContext('2d');
  const l = g.createLinearGradient(0, 0, 128, 128);
  l.addColorStop(0, palsu ? '#c48bff' : '#ffffff');
  l.addColorStop(1, palsu ? '#6a1fc4' : '#cfe2ff');
  g.fillStyle = l;
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(255,255,255,.95)';
  g.lineWidth = 12;
  g.strokeRect(6, 6, 116, 116);
  g.font = '900 92px "Arial Black", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = palsu ? '#ffffff' : '#17204a';
  if (palsu) {
    g.save();
    g.translate(64, 64);
    g.rotate(PI);
    g.fillText('?', 0, 6);
    g.restore();
    // lelehan jeli dari tepi atas
    g.fillStyle = '#ff5ad0';
    for (const [x, t] of [[14, 40], [38, 24], [62, 34], [90, 20], [112, 46]]) g.beginPath(), g.roundRect(x - 12, -10, 24, t + 10, 12), g.fill();
  } else g.fillText('?', 64, 70);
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
    const mJeli = new THREE.MeshStandardMaterial({ map: gambarTanya('palsu'), roughness: 0.18, emissive: '#5a1ab8', emissiveIntensity: 0.35 });
    const gJeli = new THREE.BoxGeometry(1.75, 1.75, 1.75);
    this.jeli = Array.from({ length: 12 }, () => Object.assign(new THREE.Mesh(gJeli, mJeli), { visible: false, castShadow: true }));
    // drone penyelamat
    const lengan = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    this.drone = new THREE.Mesh(gabung(b(kotakHalus(1.5, 0.55, 1.9, 0.24), '#f4f6fa', 'cat'), b(bola(0.34, 14, 10), '#1a2a44', 'kaca', { p: [0, -0.05, 0.95] }), b(kotakHalus(1.52, 0.16, 1.2, 0.06), '#ff7a1a', 'cat', { p: [0, 0.1, 0] }), ...lengan.map(([x, z]) => gabung(b(tabung(0.08, 0.08, 1.5, 7), '#3a4252', 'baja', { p: [x * 1.1, 0.1, z * 1.1], r: [PI / 2, 0, -Math.atan2(x, z)], }), b(tabung(0.16, 0.16, 0.34, 10), '#23293a', 'baja', { p: [x * 1.6, 0.22, z * 1.6] }), b(new THREE.TorusGeometry(0.95, 0.06, 6, 22), '#ff7a1a', 'cat', { p: [x * 1.6, 0.36, z * 1.6], r: [PI / 2, 0, 0] }))), ...[-1, 1].flatMap((s) => [b(tabung(0.035, 0.035, 1.5, 5), '#23293a', 'baja', { p: [s * 0.55, -0.95, 0], r: [0, 0, s * 0.16] }), b(bola(0.12, 9, 7), '#ffd23c', 'pijar', { p: [s * 0.68, -1.7, 0] })]), b(bola(0.1, 8, 6), '#ff2a2a', 'pijar', { p: [0.6, 0.3, -0.8] }), b(bola(0.1, 8, 6), '#2aff6a', 'pijar', { p: [-0.6, 0.3, -0.8] })), BAHAN.serba);
    this.drone.scale.setScalar(0.72);
    this.drone.visible = false;
    this.drone.castShadow = true;
    const gBaling = gabung(b(kotakHalus(1.7, 0.03, 0.14, 0.01), '#2a3040', 'plastik'), b(kotakHalus(0.14, 0.03, 1.7, 0.01), '#2a3040', 'plastik'));
    this.baling = lengan.map(([x, z]) => {
      const m = new THREE.Mesh(gBaling, BAHAN.serba);
      m.position.set(x * 1.6, 0.42, z * 1.6);
      this.drone.add(m);
      return m;
    });
    // panah penunjuk arah
    const bentuk = new THREE.Shape([[0, 1.5], [1.9, -0.3], [1.9, -1.3], [0, 0.4], [-1.9, -1.3], [-1.9, -0.3]].map(([x, y]) => new THREE.Vector2(x, y)));
    this.panah = new THREE.InstancedMesh(new THREE.ShapeGeometry(bentuk).rotateX(PI / 2 - 0.95), new THREE.MeshBasicMaterial({ color: '#19e36b', transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, fog: false }), 6);
    this.panah.frustumCulled = false;
    this.panah.visible = false;
    this.panah.renderOrder = 7;
    scene.add(this.nyala.obj, this.debu.obj, this.jejak, this.kotak, ...this.roket, ...this.jeli, this.drone, this.panah);
    this.o = new THREE.Object3D();
    this.t = 0;
  }
  bersih() {
    this.ja.fill(0);
    this.jejak.geometry.attributes.a.needsUpdate = true;
    this.lalu.clear();
    this.kotak.count = 0;
    for (const m of [...this.roket, ...this.jeli, this.drone, this.panah]) m.visible = false;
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
      // kuning sampai biru saja: ungu khusus kotak palsu
      k.setColorAt(i, q.emas ? W.set('#ffb800') : W.setHSL(0.34 + 0.22 * sin(i * 1.7 + this.t * 0.4), 0.95, 0.58));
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
  petiPecah(x, y, z) {
    for (let i = 0; i < 44 * this.rinci; i++) this.debu.tambah(x + acak(3), y + 1 + acak(1), z + acak(3), acak(9), 3 + random() * 8, acak(9), ['#b9854a', '#6f4822', '#dcb27c'][i % 3], { lama: 0.9, u0: 0.5, u1: 0.2, berat: 16 });
  }
  /** Cipratan saat jatuh: air, lava, atau debu sesuai arena. */
  cebur(x, y, z, a) {
    const w = a.cair?.jenis === 'lava' ? ['#ff7a1a', '#ffd04a'] : a.cair ? ['#ffffff', a.cair.warna] : [a.jalan.bahu, '#ffffff'];
    for (let i = 0; i < 50 * this.rinci; i++) this.debu.tambah(x + acak(1.4), y, z + acak(1.4), acak(4), 4 + random() * 7, acak(4), w[i % 2], { lama: 0.9, u0: 0.35, u1: 0.8, berat: 13, a: 0.8 });
  }
  /** Drone penyelamat di atas kart yang sedang dijemput; f = kemajuan 0–1. */
  gambarDrone(q) {
    this.drone.visible = !!q;
    if (!q) return;
    const turun = Math.max(0, 1 - q.f / 0.2) * 9 + Math.max(0, (q.f - 0.85) / 0.15) * 6;
    this.drone.position.set(q.x, q.y + 2.75 + turun, q.z);
    this.drone.rotation.set(sin(this.t * 3) * 0.05, q.a, cos(this.t * 2.6) * 0.05);
    for (const b of this.baling) b.rotation.y = this.t * 40;
  }
  /** Panah melayang yang menunjuk arah yang benar. */
  gambarPanah(daftar) {
    const { panah: m, o } = this;
    m.count = daftar.length;
    m.visible = m.count > 0;
    daftar.forEach((q, i) => {
      o.position.set(q.x, q.y + 1.5 + sin(this.t * 5 - i) * 0.12, q.z);
      o.rotation.set(0, q.a, 0);
      o.scale.setScalar(1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    if (m.count) m.instanceMatrix.needsUpdate = true, (m.material.opacity = 0.68 + 0.24 * sin(this.t * 9));
  }
  /** Kotak palsu: mirip kotak soal, tetapi ungu dan tanda tanyanya terbalik. */
  gambarJeli(daftar) {
    this.jeli.forEach((m, i) => {
      const q = daftar[i];
      m.visible = !!q;
      if (!q) return;
      const g = sin(this.t * 5 + i) * 0.05;
      m.position.set(q.x, q.y + 1.02 + g, q.z);
      m.rotation.set(0, (q.a ?? 0) + sin(this.t * 1.3 + i) * 0.25, sin(this.t * 2.2 + i) * 0.07);
      m.scale.set(1 + g, 1 - g, 1 + g);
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
