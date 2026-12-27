/** Langit: kubah gradasi, matahari/bulan, bintang, awan kotak, pelangi, dan siklus siang–senja–malam. */
import * as THREE from 'three';
import type { SceneId } from '@eduverse/shared';
import { WORLD_ENV, isWorldId } from '@eduverse/shared';
import { U, hash2 } from '../../engine/shared.js';
import { join, part, puff } from '../../engine/flora.js';
import { fogDensity, type Engine } from '../../engine/engine.js';

/** Satu hari di dunia EDUVERSE = 12 menit; memakai jam server supaya semua siswa melihat jam yang sama. */
export const DAY_MS = 12 * 60_000;

interface Mood {
  at: number;
  top: number;
  low: number;
  sun: number;
  sunC: number;
  hemi: number;
  hemiC: number;
  night: number;
}
/** 0 pagi · 0,3 siang · 0,55 senja · 0,65–0,88 malam · 1 pagi lagi. `low` = warna cakrawala (sekaligus kabut). */
const DAY: Mood[] = [
  { at: 0, top: 0x6fb4f0, low: 0xffd9b0, sun: 1.7, sunC: 0xffe0b0, hemi: 1.15, hemiC: 0xe4e6ff, night: 0.1 },
  { at: 0.08, top: 0x3f9df2, low: 0xd2ecff, sun: 2.1, sunC: 0xfff6e2, hemi: 1.25, hemiC: 0xd6ebff, night: 0 },
  { at: 0.48, top: 0x3f9df2, low: 0xd2ecff, sun: 2.1, sunC: 0xfff6e2, hemi: 1.25, hemiC: 0xd6ebff, night: 0 },
  { at: 0.56, top: 0x5b5fc0, low: 0xffa876, sun: 1.9, sunC: 0xffb070, hemi: 1.05, hemiC: 0xffd6c8, night: 0.25 },
  { at: 0.64, top: 0x101a4c, low: 0x3d5196, sun: 1.15, sunC: 0xa9c0ff, hemi: 1.35, hemiC: 0xaebcff, night: 1 },
  { at: 0.9, top: 0x101a4c, low: 0x3d5196, sun: 1.15, sunC: 0xa9c0ff, hemi: 1.35, hemiC: 0xaebcff, night: 1 },
  { at: 1, top: 0x6fb4f0, low: 0xffd9b0, sun: 1.7, sunC: 0xffe0b0, hemi: 1.15, hemiC: 0xe4e6ff, night: 0.1 },
];
/** Kabut lebih pekat di rimba dan di pinggir langit kosmik. */
const FOG_MUL: Partial<Record<SceneId, number>> = { hutan: 1.25, laut: 1, angkasa: 1.1 };
const UNDER = { top: 0x2b93bd, low: 0x1f7fae };

const ca = new THREE.Color();
const cb = new THREE.Color();
const mixC = (out: THREE.Color, a: number, b: number, k: number) => out.copy(ca.setHex(a)).lerp(cb.setHex(b), k);

export class Sky {
  readonly root = new THREE.Group();
  hour = 0.3;
  under = false;
  /** 0..1 intensitas hujan (langit meredup). */
  rain = 0;
  rainbow = 0;
  private mat: THREE.ShaderMaterial;
  private stars: THREE.Points;
  private clouds: THREE.InstancedMesh | null = null;
  private cloudAt: { x: number; y: number; z: number; s: number; v: number }[] = [];
  private bow: THREE.Mesh;
  private space: boolean;
  private low = new THREE.Color();
  private hemiGround: number;
  private o = new THREE.Object3D();

  constructor(
    private engine: Engine,
    readonly scene: SceneId,
    particles: number,
  ) {
    this.space = scene === 'angkasa';
    this.hemiGround = engine.hemi.groundColor.getHex();
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
      uniforms: { top: { value: new THREE.Color() }, low: { value: this.low }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunC: { value: new THREE.Color() }, disc: { value: 1 }, space: { value: this.space ? 1 : 0 } },
      vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec3 vD; uniform vec3 top; uniform vec3 low; uniform vec3 sunDir; uniform vec3 sunC; uniform float disc; uniform float space;
        float h2(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float vn(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
        void main() {
          vec3 d = normalize(vD);
          float up = max(0.0, d.y);
          vec3 c = mix(low, top, 1.0 - pow(1.0 - min(1.0, up * 1.5), 2.2));
          if (space > 0.5) {
            // galaksi: pita serong berisi awan nebula ungu, biru, dan merah muda
            vec2 q = vec2(d.x * 3.4 + d.z * 1.7, d.y * 4.2 - d.z * 2.6) + 20.0;
            float band = exp(-pow((d.y - 0.42 - 0.3 * d.x) * 2.6, 2.0));
            float n = vn(q * 1.6) * 0.6 + vn(q * 4.1 + 9.0) * 0.4;
            n = smoothstep(0.3, 0.95, n);
            c += band * n * mix(vec3(0.34, 0.08, 0.62), vec3(0.03, 0.30, 0.62), vn(q * 0.8 + 4.0)) * 0.75;
            c += band * smoothstep(0.55, 1.0, n) * vec3(0.7, 0.22, 0.42) * 0.5;
          }
          float s = max(0.0, dot(d, sunDir));
          c += sunC * (pow(s, 24.0) * 0.16 + pow(s, 5.0) * 0.08) * disc;
          c = mix(c, sunC * 1.15, smoothstep(0.9974, 0.9984, s) * disc);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 14), this.mat);
    dome.renderOrder = -20;
    dome.frustumCulled = false;
    this.root.add(dome);

    // bintang
    const n = Math.round((this.space ? 1300 : 420) * (0.5 + particles * 0.5));
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const tint = [0xffffff, 0xcfe0ff, 0xfff0c9, 0xffd3e6];
    for (let i = 0; i < n; i++) {
      const u = hash2(i, 1) * 0.98 + 0.02;
      const a = hash2(i, 2) * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      pos.set([Math.cos(a) * r * 98, u * 98, Math.sin(a) * r * 98], i * 3);
      ca.setHex(tint[i % 4]!).multiplyScalar(0.45 + hash2(i, 3) * 0.55);
      col.set([ca.r, ca.g, ca.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.stars = new THREE.Points(g, new THREE.PointsMaterial({ size: this.space ? 2.4 : 2, sizeAttenuation: false, vertexColors: true, transparent: true, fog: false, depthWrite: false }));
    farAway(this.stars.material as THREE.Material);
    this.stars.renderOrder = -19;
    this.stars.frustumCulled = false;
    this.root.add(this.stars);

    // pelangi sesudah hujan
    const bow = new THREE.RingGeometry(0.86, 1, 40, 7, 0, Math.PI);
    const bc = [0x8b5cf6, 0x4d6bff, 0x3ba7ff, 0x3ad17a, 0xffe14a, 0xffa040, 0xff5a5a, 0xff5a5a].map((h) => new THREE.Color(h));
    const bp = bow.getAttribute('position');
    const bcol = new Float32Array(bp.count * 3);
    for (let i = 0; i < bp.count; i++) {
      const c = bc[Math.round(((Math.hypot(bp.getX(i), bp.getY(i)) - 0.86) / 0.14) * 7)]!;
      bcol.set([c.r, c.g, c.b], i * 3);
    }
    bow.setAttribute('color', new THREE.BufferAttribute(bcol, 3));
    this.bow = new THREE.Mesh(bow, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, fog: false, depthWrite: false, side: THREE.DoubleSide }));
    farAway(this.bow.material as THREE.Material);
    this.bow.scale.setScalar(62);
    this.bow.position.set(-52, -8, -62);
    this.bow.lookAt(0, -8, 0);
    this.bow.renderOrder = -18;
    this.root.add(this.bow);

    // awan kotak-kotak yang berlayar pelan
    if (!this.space) {
      const cg = join(part(puff(14, 4.4, 8, 0.45), 0xffffff, { at: [0, 0, 0] }, 0.16), part(puff(8, 5, 6.5, 0.45), 0xffffff, { at: [-3, 2.4, 0.5] }, 0.06), part(puff(6, 4, 6, 0.45), 0xffffff, { at: [4, 2, -0.5] }, 0.06), part(puff(6, 3, 5.4, 0.45), 0xffffff, { at: [8, -0.4, 1] }, 0.16), part(puff(6, 2.8, 5.4, 0.45), 0xffffff, { at: [-8.6, -0.5, -1] }, 0.16));
      const nc = Math.round(10 + 16 * particles);
      this.clouds = new THREE.InstancedMesh(cg, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), nc);
      this.clouds.frustumCulled = false;
      for (let i = 0; i < nc; i++) this.cloudAt.push({ x: hash2(i, 11) * 2 - 1, y: 62 + hash2(i, 12) * 34, z: hash2(i, 13) * 2 - 1, s: 0.8 + hash2(i, 14) * 1.5, v: 1 + hash2(i, 15) * 1.4 });
      this.root.add(this.clouds);
    }
    engine.scene.add(this.root);
  }

  /** Perbarui jam (0..1) dan seluruh pencahayaan. */
  update(dt: number, serverNow: number, forced: number | null) {
    const cam = this.engine.camera;
    const world = isWorldId(this.scene);
    this.hour = forced ?? (world ? (serverNow % DAY_MS) / DAY_MS : 0.3);
    let i = 0;
    while (i < DAY.length - 2 && this.hour >= DAY[i + 1]!.at) i++;
    const a = DAY[i]!;
    const b = DAY[i + 1]!;
    const k = THREE.MathUtils.smoothstep(this.hour, a.at, b.at);
    const lerp = (x: number, y: number) => x + (y - x) * k;
    const u = this.mat.uniforms;
    const top = u.top!.value as THREE.Color;
    let night = lerp(a.night, b.night);
    const sun = this.engine.sun;
    const hemi = this.engine.hemi;
    if (this.space) {
      top.setHex(0x070420);
      this.low.setHex(0x2c1c5c); // kabut kosmik ungu tua
      night = 0.85;
      sun.color.setHex(0xfff4e0);
      sun.intensity = 2.1;
      hemi.color.setHex(0xb9c4ff);
      hemi.groundColor.setHex(0x55507a);
      hemi.intensity = 0.95;
      (u.sunC!.value as THREE.Color).setHex(0xfff0c8);
    } else {
      mixC(top, a.top, b.top, k);
      mixC(this.low, a.low, b.low, k);
      // nuansa tiap dunia: rimba kehijauan, laut kebiruan
      if (world) this.low.lerp(ca.setHex(WORLD_ENV[this.scene as 'hutan'].fog), 0.45 * (1 - night));
      mixC(sun.color, a.sunC, b.sunC, k);
      sun.intensity = lerp(a.sun, b.sun) * (1 - 0.45 * this.rain);
      mixC(hemi.color, a.hemiC, b.hemiC, k);
      hemi.groundColor.setHex(this.scene === 'hutan' ? 0xc9c98a : this.scene === 'laut' ? 0xf0dcae : 0xe2cda8);
      hemi.intensity = lerp(a.hemi, b.hemi) * (0.72 + 0.28 * night); // bayangan lebih dalam di siang hari → warna kaya, tidak pucat
      mixC(u.sunC!.value as THREE.Color, a.sunC, b.sunC, k);
      if (this.rain > 0) {
        top.lerp(ca.setHex(0x64788f), this.rain * 0.75);
        this.low.lerp(ca.setHex(0xa9b8c4), this.rain * 0.75);
      }
    }
    u.disc!.value = (night > 0.6 && !this.space ? 0.8 : 1) * (1 - this.rain);
    // matahari melintas timur → barat; malam hari digantikan bulan
    const arc = this.space ? 0.9 : night > 0.6 ? 0.35 + (this.hour - 0.6) * 5 : 0.35 + this.hour * 4.4;
    (u.sunDir!.value as THREE.Vector3).set(Math.cos(arc), Math.max(0.16, Math.sin(arc)), -0.55).normalize();
    if (this.under) {
      top.setHex(UNDER.top);
      this.low.setHex(UNDER.low);
      if (night > 0) (top.multiplyScalar(1 - night * 0.45), this.low.multiplyScalar(1 - night * 0.45));
      u.disc!.value = 0;
    }
    U.night.value = this.under ? 0 : night;
    (this.engine.scene.background as THREE.Color | null)?.copy(this.low);
    const fog = this.engine.scene.fog as THREE.FogExp2;
    fog.color.copy(this.low);
    const far = this.engine.profile.fogFar;
    fog.density = this.under ? fogDensity(Math.min(78, far * 0.45)) : fogDensity(far) * (FOG_MUL[this.scene] ?? 1) * (1 + 0.45 * this.rain);
    // lampu pengisi & tepi mengikuti jam: siang hangat, malam kebiruan
    const { fill, rim } = this.engine;
    fill.intensity = this.space ? 0.55 : 0.3 * (1 - 0.3 * night);
    fill.color.setHex(this.space ? 0x9a7bff : 0xbfd8ff);
    rim.intensity = this.space ? 0.9 : 0.4 * (1 - 0.3 * night);
    rim.color.setHex(this.space ? 0x7fd0ff : 0xffe2bd).lerp(ca.setHex(0x9db6ff), this.space ? 0 : night);

    const sm = this.stars.material as THREE.PointsMaterial;
    sm.opacity = this.under ? 0 : this.space ? 1 : Math.max(0, night - 0.3) * 1.3 * (1 - this.rain);
    this.stars.visible = sm.opacity > 0.02;
    this.stars.rotation.y += dt * 0.004;
    const bm = this.bow.material as THREE.MeshBasicMaterial;
    bm.opacity = this.under ? 0 : this.rainbow * 0.5;
    this.bow.visible = bm.opacity > 0.01;

    this.root.position.copy(cam.position);
    if (this.clouds) {
      this.clouds.visible = !this.under;
      (this.clouds.material as THREE.MeshBasicMaterial).color.setRGB(1, 1, 1).lerp(this.low, 0.18 + night * 0.62).lerp(ca.setHex(0x8b98a6), this.rain * 0.6);
      const R = Math.min(230, cam.far * 0.82); // selalu di dalam jarak pandang kamera
      this.cloudAt.forEach((c, j) => {
        c.x += (dt * c.v) / R;
        // posisi dunia tetap: bergeser berlawanan gerak pemain, membungkus di tepi, mengecil di ujung agar tidak muncul tiba-tiba
        const wx = wrap(c.x - cam.position.x / R);
        const wz = wrap(c.z - cam.position.z / R);
        const edge = Math.max(0, 1 - Math.pow(Math.hypot(wx, wz), 3));
        this.o.position.set(wx * R, (c.y - cam.position.y * 0.5) * (R / 230), wz * R);
        this.o.scale.setScalar(c.s * edge * (R / 230));
        this.o.updateMatrix();
        this.clouds!.setMatrixAt(j, this.o.matrix);
      });
      this.clouds.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
    U.night.value = 0;
    const e = this.engine;
    e.sun.color.setHex(0xfff3dc);
    e.sun.intensity = 2.2;
    e.hemi.color.setHex(0xcfe6ff);
    e.hemi.groundColor.setHex(this.hemiGround);
    e.hemi.intensity = 1.25;
    (e.scene.fog as THREE.FogExp2).density = fogDensity(e.profile.fogFar);
    e.fill.color.setHex(0xbfd8ff);
    e.fill.intensity = 0.3;
    e.rim.color.setHex(0xffe2bd);
    e.rim.intensity = 0.4;
  }
}

/** Gambar di kedalaman paling jauh: selalu di belakang pohon & gedung walau jaraknya dekat kamera. */
function farAway(m: THREE.Material) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\ngl_Position.z = gl_Position.w * 0.99999;');
  };
  m.customProgramCacheKey = () => 'jauh';
}

const wrap = (v: number) => v - 2 * Math.floor((v + 1) / 2);

/** Planet dan benda langit Dunia Luar Angkasa (ikut kamera supaya selalu terlihat). */
export function planets(): THREE.Group {
  const g = new THREE.Group();
  const paint = (w: number, h: number, fn: (c: CanvasRenderingContext2D) => void) => {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    fn(cv.getContext('2d')!);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const ball = (r: number, map: THREE.Texture, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 18), new THREE.MeshLambertMaterial({ map, fog: false, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.38 }));
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  const bumi = paint(256, 128, (c) => {
    c.fillStyle = '#2f7fe0';
    c.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 46; i++) {
      c.fillStyle = i % 4 ? '#4fb463' : '#c9b26a';
      c.beginPath();
      c.ellipse(hash2(i, 1) * 256, 22 + hash2(i, 2) * 84, 6 + hash2(i, 3) * 22, 4 + hash2(i, 4) * 11, hash2(i, 5) * 3, 0, 7);
      c.fill();
    }
    c.fillStyle = '#f4f9ff';
    c.fillRect(0, 0, 256, 9);
    c.fillRect(0, 119, 256, 9);
    c.globalAlpha = 0.6;
    for (let i = 0; i < 26; i++) {
      c.beginPath();
      c.ellipse(hash2(i, 6) * 256, hash2(i, 7) * 128, 12 + hash2(i, 8) * 22, 2 + hash2(i, 9) * 3, 0, 0, 7);
      c.fill();
    }
  });
  ball(26, bumi, -95, 78, 120).userData.spin = 0.05;
  const stripes = (cols: string[]) => paint(8, 128, (c) => cols.forEach((s, i) => ((c.fillStyle = s), c.fillRect(0, (i * 128) / cols.length, 8, 128 / cols.length + 1))));
  ball(17, stripes(['#c99b6b', '#e8c79a', '#b9835a', '#f0dcb8', '#cf9f70', '#e3b98a', '#a8714c', '#ecd3a8', '#c4956a']), 150, 70, 60).userData.spin = 0.08;
  const sat = ball(11, stripes(['#e8d39a', '#f6e6b8', '#dcc084', '#f2deaa', '#e0c890']), 60, 105, -120);
  const ring = new THREE.Mesh(new THREE.RingGeometry(14, 23, 48), new THREE.MeshBasicMaterial({ color: 0xe9d6a4, side: THREE.DoubleSide, transparent: true, opacity: 0.75, fog: false }));
  ring.rotation.set(1.25, 0.35, 0);
  sat.add(ring);
  ball(6, stripes(['#d9623b', '#c4512f', '#e07a4c', '#b94a2b']), -140, 48, -60);
  return g;
}

