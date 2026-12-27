/**
 * Panggung warga: menggambar puluhan orang, alat, dan benda bergerak hanya dengan ±10 draw call (InstancedMesh).
 * Dipanggil seperti kuas: mulai() → orang()/kotak()/bola() sebanyak perlu → selesai().
 */
import * as THREE from 'three';
import { toyBox, paint, toyMaterial, type Finish } from '../../../engine/toy.js';
import { toyGeo } from '../meshes.js';
import { ALAT, gaya, type Alat, type Gaya } from '../../../engine/gaya.js';

export interface Orang {
  x: number;
  y: number;
  z: number;
  h: number;
  /** 1 = dewasa, ±0,72 = anak. */
  s: number;
  baju: THREE.Color;
  celana: THREE.Color;
  kulit: THREE.Color;
  kerudung?: THREE.Color;
  topi?: THREE.Color;
  caping?: boolean;
  /** Baju antariksa: kepala berhelm. */
  helm?: boolean;
  g: Gaya;
  duduk: number | null;
  alat?: Alat;
  fase: number;
}

const warnaCache = new Map<number, THREE.Color>();
export function warna(hex: number): THREE.Color {
  let c = warnaCache.get(hex);
  if (!c) warnaCache.set(hex, (c = new THREE.Color(hex)));
  return c;
}

const MAX_ORANG = 96;
const MAX_KOTAK = 460;
const MAX_BOLA = 90;

const akar = new THREE.Matrix4();
const badan = new THREE.Matrix4();
const lokal = new THREE.Matrix4();
const hasil = new THREE.Matrix4();
const alatM = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const v = new THREE.Vector3();
const satu = new THREE.Vector3(1, 1, 1);
const skala = new THREE.Vector3();

export class Panggung {
  readonly root = new THREE.Group();
  private m: Record<'badan' | 'kepala' | 'kerudung' | 'topi' | 'caping' | 'helm' | 'kaki' | 'lengan' | 'kotak' | 'bola', THREE.InstancedMesh>;
  jumlah = 0;

  constructor(scene: THREE.Scene) {
    const buat = (geo: THREE.BufferGeometry, n: number, bayangan = true) => {
      if (!geo.getAttribute('aPbr')) paint(geo, 0xffffff, 'plastik');
      const m = new THREE.InstancedMesh(geo, toyMaterial(), n);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, warna(0xffffff));
      m.count = 0;
      m.visible = false;
      m.castShadow = bayangan;
      m.frustumCulled = false;
      this.root.add(m);
      return m;
    };
    const batang = (w: number, h: number, d: number, dy: number, f: Finish) => paint(toyBox(w, h, d).translate(0, dy, 0), 0xffffff, f);
    this.m = {
      badan: buat(batang(0.64, 0.74, 0.36, 0, 'kain'), MAX_ORANG),
      kepala: buat(
        toyGeo((p) => {
          p.box(0.5, 0.48, 0.48, 0xffffff, 'plastik', 0, 0, 0).box(0.54, 0.16, 0.52, 0x33241c, 'plastik', 0, 0.23, -0.02).box(0.54, 0.3, 0.1, 0x33241c, 'plastik', 0, 0.12, -0.23);
          p.pair(0.07, 0.1, 0.02, 0x141822, 'plastik', 0.1, 0.02, 0.243).box(0.14, 0.035, 0.02, 0x7a2e2e, 'plastik', 0, -0.12, 0.243);
        }),
        MAX_ORANG,
      ),
      kerudung: buat(
        toyGeo((p) => {
          p.box(0.6, 0.22, 0.58, 0xffffff, 'kain', 0, 0.25, -0.02).box(0.6, 0.62, 0.14, 0xffffff, 'kain', 0, 0, -0.25).pair(0.09, 0.56, 0.5, 0xffffff, 'kain', 0.27, 0, -0.02).box(0.6, 0.26, 0.52, 0xffffff, 'kain', 0, -0.34, 0.0);
        }),
        MAX_ORANG,
      ),
      topi: buat(toyGeo((p) => p.box(0.57, 0.2, 0.55, 0xffffff, 'kain', 0, 0.3, 0).box(0.46, 0.05, 0.26, 0xffffff, 'kain', 0, 0.24, 0.36)), MAX_ORANG),
      caping: buat(toyGeo((p) => p.cyl(0.62, 0.36, 0xe0b66a, 'plastik', 0, 0.42, 0, 'y', 14, 0.05)), 24),
      helm: buat(toyGeo((p) => p.box(0.72, 0.7, 0.7, 0xffffff, 'plastik', 0, 0.02, 0, 0, 0, 0, 0.24).box(0.52, 0.4, 0.06, 0x24405f, 'panel', 0, 0.04, 0.35).box(0.5, 0.62, 0.24, 0xdfe6f0, 'plastik', 0, -0.62, -0.32)), 48),
      kaki: buat(batang(0.25, 0.77, 0.27, -0.37, 'kain'), MAX_ORANG * 2),
      lengan: buat(batang(0.2, 0.68, 0.22, -0.3, 'plastik'), MAX_ORANG * 2),
      kotak: buat(batang(1, 1, 1, 0, 'plastik'), MAX_KOTAK),
      bola: buat(paint(new THREE.SphereGeometry(1, 12, 9), 0xffffff, 'kilap'), MAX_BOLA),
    };
    scene.add(this.root);
  }

  mulai() {
    for (const m of Object.values(this.m)) m.count = 0;
    this.jumlah = 0;
  }

  selesai() {
    for (const m of Object.values(this.m)) {
      m.visible = m.count > 0;
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  private taruh(m: THREE.InstancedMesh, mat: THREE.Matrix4, c: THREE.Color) {
    const i = m.count;
    if (i >= m.instanceMatrix.count) return;
    m.setMatrixAt(i, mat);
    m.setColorAt(i, c);
    m.count = i + 1;
  }

  private sendi(m: THREE.InstancedMesh, induk: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry: number, rz: number, c: THREE.Color) {
    lokal.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), satu);
    this.taruh(m, hasil.multiplyMatrices(induk, lokal), c);
  }

  /** Gambar satu orang; `k` 0..1 = besar saat muncul/menghilang. */
  orang(o: Orang, t: number, k = 1) {
    if (this.jumlah >= MAX_ORANG) return;
    this.jumlah++;
    const p = gaya(o.g, t + o.fase, o.duduk);
    const s = o.s * k;
    akar.compose(v.set(o.x, o.y + p.naik * s, o.z), q.setFromEuler(e.set(0, o.h, 0)), skala.set(s, s, s));
    // badan condong dari pinggul
    lokal.makeRotationX(p.condong).setPosition(0, 0.78 - Math.cos(p.condong) * 0.78, -Math.sin(p.condong) * 0.78);
    badan.multiplyMatrices(akar, lokal);
    const M = this.m;
    this.sendi(M.badan, badan, 0, 1.15, 0, 0, 0, 0, o.baju);
    this.sendi(M.kepala, badan, 0, 1.75, 0, p.kepala, p.toleh, 0, o.kulit);
    if (o.helm) this.sendi(M.helm, badan, 0, 1.77, 0, p.kepala, p.toleh, 0, o.baju);
    else if (o.kerudung) this.sendi(M.kerudung, badan, 0, 1.75, 0, p.kepala, p.toleh, 0, o.kerudung);
    else if (o.caping) this.sendi(M.caping, badan, 0, 1.75, 0, p.kepala, p.toleh, 0, warna(0xffffff));
    else if (o.topi) this.sendi(M.topi, badan, 0, 1.75, 0, p.kepala, p.toleh, 0, o.topi);
    this.sendi(M.kaki, akar, -0.16, 0.78, 0, p.kakiL, 0, 0, o.celana);
    this.sendi(M.kaki, akar, 0.16, 0.78, 0, p.kakiR, 0, 0, o.celana);
    const lengan = o.helm || o.kerudung ? o.baju : o.kulit;
    this.sendi(M.lengan, badan, -0.42, 1.46, 0, p.lenganL, 0, p.sampingL, lengan);
    this.sendi(M.lengan, badan, 0.42, 1.46, 0, p.lenganR, 0, p.sampingR, lengan);
    if (o.alat) {
      const a = ALAT[o.alat];
      const ax = a.ayun === 'x' ? -p.alat * 0.9 : 0;
      const az = a.ayun === 'z' ? p.alat : 0;
      // alat berayun di sekitar genggaman (0; 1,05; 0,4)
      const induk = alatM.multiplyMatrices(badan, lokal.makeRotationFromEuler(e.set(ax, 0, az)).setPosition(0, 1.05, 0.4));
      for (const [x, y, z, w, h, d, c, rx, rz] of a.bagian) this.kotak(x, y - 1.05, z - 0.4, w, h, d, c, rx, 0, rz, induk);
    }
  }

  kotak(x: number, y: number, z: number, w: number, h: number, d: number, c: number, rx = 0, ry = 0, rz = 0, induk: THREE.Matrix4 | null = null) {
    lokal.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), skala.set(w, h, d));
    this.taruh(this.m.kotak, induk ? hasil.multiplyMatrices(induk, lokal) : lokal, warna(c));
  }

  /** Tali/tongkat lurus antara dua titik. */
  garis(ax: number, ay: number, az: number, bx: number, by: number, bz: number, tebal: number, c: number) {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const n = Math.hypot(dx, dy, dz) || 0.01;
    this.kotak((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, tebal, tebal, n, c, -Math.asin(dy / n), Math.atan2(dx, dz), 0);
  }

  bola(x: number, y: number, z: number, r: number, c: number) {
    lokal.makeScale(r, r, r).setPosition(x, y, z);
    this.taruh(this.m.bola, lokal, warna(c));
  }

  dispose() {
    for (const m of Object.values(this.m)) {
      m.geometry.dispose();
      m.dispose();
    }
    this.root.removeFromParent();
  }
}
