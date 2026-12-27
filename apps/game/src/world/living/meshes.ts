/**
 * Model kendaraan EDUVERSE bergaya mainan modular (tanpa aset eksternal): bodi plastik mengilap, ban karet, krom, mika.
 * - Bagian diam digabung jadi SATU mesh; hanya roda, setang, dan baling-baling yang terpisah karena bergerak.
 * - Tampilan mengikuti dunia: mobil = Mobil Mini (Kota), Jeep 4×4 (Hutan), Rover Bulan (Angkasa); motor = Skuter Matic
 *   atau Motor Angkasa; perahu = Kapal Cepat atau Jet Ski. Jenis (VehicleKind), fisika, dan tabrakannya tetap sama.
 * - Titik asal = permukaan tanah/air di tengah kendaraan, menghadap +Z; `seat` = pinggul pengemudi.
 */
import * as THREE from 'three';
import { JETSKI_COLORS, VEHICLE_SPEC, type SceneId, type VehicleKind } from '@eduverse/shared';
import { blobShadow, fuse, paint, toyBox, toyCyl, toyGlass, toyMaterial, type Finish } from '../../engine/toy.js';

export interface VehicleModel {
  group: THREE.Group;
  /** Posisi pinggul pengemudi (relatif). Avatar diletakkan di sini dengan anim duduk. */
  seat: THREE.Vector3;
  wheels: THREE.Object3D[];
  wheelRadius: number;
  prop: THREE.Object3D | null;
  /** Sudut setang/kemudi (diputar saat berbelok). */
  steer: THREE.Object3D | null;
  /** Avatar tampak menunggang (sepeda/motor) — kaki tidak dilipat penuh. */
  straddle: boolean;
}

export type VehicleSkin = 'mini' | 'jeep' | 'rover' | 'bus' | 'skuter' | 'motorangkasa' | 'sepeda' | 'pesawat' | 'kapalcepat' | 'jetski' | 'kapalselam';

let theme: SceneId = 'kota';
/** Dunia yang sedang dimuat menentukan rupa kendaraan (dipanggil Stage sebelum membangun dunia). */
export function setVehicleTheme(scene: SceneId) {
  theme = scene;
}

export function vehicleSkin(kind: VehicleKind, color: number): VehicleSkin {
  switch (kind) {
    case 'mobil':
      return theme === 'hutan' ? 'jeep' : theme === 'angkasa' ? 'rover' : 'mini';
    case 'motor':
      return theme === 'angkasa' ? 'motorangkasa' : 'skuter';
    case 'perahu':
      return JETSKI_COLORS.includes(color) ? 'jetski' : 'kapalcepat';
    default:
      return kind;
  }
}
const NAMA: Partial<Record<VehicleSkin, [nama: string, aksi: string]>> = {
  jeep: ['Jeep 4x4', 'Naik Jeep'],
  rover: ['Rover Bulan', 'Naik Rover'],
  motorangkasa: ['Motor Angkasa', 'Naik Motor Angkasa'],
  jetski: ['Jet Ski', 'Naik Jet Ski'],
};
export const vehicleName = (kind: VehicleKind, color: number) => NAMA[vehicleSkin(kind, color)]?.[0] ?? VEHICLE_SPEC[kind].nama;
export const vehicleSkinAction = (kind: VehicleKind, color: number) => NAMA[vehicleSkin(kind, color)]?.[1] ?? null;

// ───────────────── perakit ─────────────────
/** Kumpulan bagian satu benda kaku: cat + bahan menempel di titik sudut, lalu dilebur menjadi satu geometri. */
export class Parts {
  private solid: THREE.BufferGeometry[] = [];
  private clear: THREE.BufferGeometry[] = [];
  private put(g: THREE.BufferGeometry, c: number, f: Finish | 'kaca', x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    if (f === 'kaca') this.clear.push(paint(g, 0xffffff));
    else this.solid.push(paint(g, c, f));
    return this;
  }
  box(w: number, h: number, d: number, c: number, f: Finish | 'kaca', x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, r?: number) {
    return this.put(toyBox(w, h, d, r), c, f, x, y, z, rx, ry, rz);
  }
  /** Sepasang kiri-kanan. */
  pair(w: number, h: number, d: number, c: number, f: Finish | 'kaca', x: number, y: number, z: number, rx = 0, r?: number) {
    return this.box(w, h, d, c, f, x, y, z, rx, 0, 0, r).box(w, h, d, c, f, -x, y, z, rx, 0, 0, r);
  }
  cyl(r: number, h: number, c: number, f: Finish | 'kaca', x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'y', seg = 16, rTop = r) {
    return this.put(toyCyl(r, h, seg, undefined, rTop), c, f, x, y, z, axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0);
  }
  ball(r: number, c: number, f: Finish | 'kaca', x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1]) {
    return this.put(new THREE.SphereGeometry(r, 16, 11).scale(...s), c, f, x, y, z);
  }
  ring(r: number, t: number, c: number, f: Finish, x: number, y: number, z: number, rx = 0, ry = 0) {
    return this.put(new THREE.TorusGeometry(r, t, 8, 20), c, f, x, y, z, rx, ry);
  }
  build(): { solid: THREE.BufferGeometry | null; clear: THREE.BufferGeometry | null } {
    return { solid: this.solid.length ? fuse(this.solid) : null, clear: this.clear.length ? fuse(this.clear) : null };
  }
}

type Built = ReturnType<Parts['build']>;
const cache = new Map<string, Built>();
/** Geometri dibuat sekali per (jenis, warna) lalu dipakai bersama. */
function part(key: string, make: (p: Parts) => void): THREE.Group {
  let b = cache.get(key);
  if (!b) {
    const p = new Parts();
    make(p);
    cache.set(key, (b = p.build()));
  }
  const g = new THREE.Group();
  if (b.solid) {
    const m = new THREE.Mesh(b.solid, toyMaterial());
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }
  if (b.clear) {
    const m = new THREE.Mesh(b.clear, toyGlass());
    m.renderOrder = 3;
    g.add(m);
  }
  return g;
}

const HITAM = 0x20252f;
const BAN = 0x23262d;
const ABU = 0x596273;
const PUTIH = 0xf6f9ff;
const LAMPU = 0xfff2b8;
const REM = 0xff3b30;

/** Roda: ban karet berkembang, velg, dan tutup krom. `tapak` = jumlah kembang ban (0 = halus). */
function wheel(r: number, w: number, tapak: number, velg = 0xe8edf5) {
  return part(`roda${r},${w},${tapak},${velg}`, (p) => {
    p.cyl(r, w, BAN, 'karet', 0, 0, 0, 'x', 20);
    p.cyl(r * 0.62, w + 0.03, velg, 'kilap', 0, 0, 0, 'x', 14);
    p.cyl(r * 0.2, w + 0.07, 0xdfe6f0, 'krom', 0, 0, 0, 'x', 10);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      p.box(w + 0.045, r * 0.12, r * 0.12, ABU, 'karet', 0, Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, a);
    }
    for (let i = 0; i < tapak; i++) {
      const a = (i / tapak) * Math.PI * 2;
      p.box(w * 0.92, r * 0.13, r * 0.2, 0x2c3038, 'karet', 0, Math.cos(a) * r, Math.sin(a) * r, a);
    }
  });
}
/** Roda dua ramping (sepeda & skuter) dengan jari-jari. */
function rim(r: number, t: number, spokes: number, c: number) {
  return part(`velg${r},${t},${spokes},${c}`, (p) => {
    p.ring(r - t, t, BAN, 'karet', 0, 0, 0, 0, Math.PI / 2);
    p.ring(r - t * 2.1, t * 0.45, 0xd6dde8, 'krom', 0, 0, 0, 0, Math.PI / 2);
    p.cyl(t * 0.9, t * 3.2, 0xd6dde8, 'krom', 0, 0, 0, 'x', 10);
    for (let i = 0; i < spokes; i++) p.box(0.022, (r - t * 2) * 2, 0.022, c, 'krom', 0, 0, 0, (i / spokes) * Math.PI);
  });
}

const paintKey = (skin: string, c: number) => `${skin}-${c.toString(16)}`;

export function buildVehicle(kind: VehicleKind, color: number): VehicleModel {
  const skin = vehicleSkin(kind, color);
  const g = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const out: VehicleModel = { group: g, seat: new THREE.Vector3(), wheels, wheelRadius: 0.36, prop: null, steer: null, straddle: false };
  const roll = (m: THREE.Group, x: number, y: number, z: number) => {
    m.position.set(x, y, z);
    g.add(m);
    wheels.push(m);
  };
  const body = (make: (p: Parts) => void) => g.add(part(paintKey(skin, color), make));
  const moving = (id: string, x: number, y: number, z: number, make: (p: Parts) => void) => {
    const m = part(`${skin}-${id}-${color.toString(16)}`, make);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  switch (skin) {
    case 'mini': {
      // Mobil Mini Kota: kabriolet gembul (pengemudi terlihat), kaca depan, bemper krom
      body((p) => {
        p.box(1.98, 0.62, 4.1, color, 'kilap', 0, 0.74, 0, 0, 0, 0, 0.26);
        p.box(1.78, 0.3, 1.15, color, 'kilap', 0, 1.03, 1.35, 0.06, 0, 0, 0.14); // kap
        p.box(1.56, 0.06, 1.75, 0x2a2f3b, 'karet', 0, 1.045, -0.15); // ruang kabin
        p.box(1.5, 0.52, 0.05, 0xdff1ff, 'kaca', 0, 1.42, 0.78, -0.4).box(1.6, 0.06, 0.08, 0xdfe6f0, 'krom', 0, 1.67, 0.68).pair(0.07, 0.56, 0.08, 0xdfe6f0, 'krom', 0.78, 1.42, 0.78, -0.4);
        p.box(1.72, 0.3, 0.5, PUTIH, 'kain', 0, 1.18, -1.2, 0, 0, 0, 0.13); // atap kain terlipat
        for (const z of [-1.33, 1.33]) p.pair(0.3, 0.2, 1.02, color, 'kilap', 0.92, 0.86, z, 0, 0.1); // spakbor
        p.box(1.9, 0.16, 0.2, 0xdfe6f0, 'krom', 0, 0.52, 2.06).box(1.9, 0.16, 0.2, 0xdfe6f0, 'krom', 0, 0.52, -2.06);
        p.box(0.95, 0.2, 0.08, HITAM, 'plastik', 0, 0.76, 2.05); // gril
        for (const x of [-0.68, 0.68]) {
          p.cyl(0.21, 0.1, 0xdfe6f0, 'krom', x, 0.84, 2.03, 'z');
          p.cyl(0.165, 0.14, LAMPU, 'lampu', x, 0.84, 2.04, 'z');
          p.box(0.3, 0.2, 0.08, REM, 'lampu', x, 0.86, -2.05);
        }
        p.box(0.62, 0.17, 0.03, 0xffffff, 'plastik', 0, 0.55, 2.17).box(0.62, 0.17, 0.03, 0xffffff, 'plastik', 0, 0.55, -2.17);
        p.pair(0.16, 0.14, 0.12, color, 'kilap', 1.0, 1.24, 0.78); // spion
        p.pair(0.03, 0.05, 0.2, 0xdfe6f0, 'krom', 1.0, 0.92, -0.15);
        p.pair(0.62, 0.16, 0.6, 0x9c5a34, 'kulit', 0.42, 1.1, -0.2).pair(0.62, 0.6, 0.15, 0x9c5a34, 'kulit', 0.42, 1.36, -0.62);
        p.box(1.5, 0.16, 0.2, HITAM, 'plastik', 0, 1.14, 0.7).ring(0.17, 0.028, HITAM, 'karet', -0.42, 1.36, 0.48, -0.4);
      });
      for (const z of [-1.33, 1.33]) for (const x of [-0.92, 0.92]) roll(wheel(0.38, 0.28, 0), x, 0.38, z);
      out.wheelRadius = 0.38;
      out.seat.set(-0.42, 1.22, -0.2);
      break;
    }
    case 'jeep': {
      // Jeep 4×4 Hutan: hijau petualang (warna server jadi aksen), rak atap, lampu sorot, ban tebal
      const hijau = 0x2f7d3b;
      body((p) => {
        p.box(1.8, 0.62, 3.9, hijau, 'kilap', 0, 0.98, 0, 0, 0, 0, 0.12);
        p.box(1.66, 0.24, 1.2, hijau, 'kilap', 0, 1.36, 1.28, 0, 0, 0, 0.09);
        p.box(1.7, 0.07, 1.0, color, 'kilap', 0, 1.49, 1.28); // garis kap
        p.box(2.06, 0.16, 4.0, HITAM, 'plastik', 0, 0.68, 0);
        for (const z of [-1.3, 1.3]) p.pair(0.42, 0.16, 1.15, HITAM, 'plastik', 0.94, 1.12, z);
        p.box(1.6, 0.6, 0.06, 0xcfeaff, 'kaca', 0, 1.72, 0.62, -0.16);
        p.box(1.72, 0.08, 0.1, HITAM, 'plastik', 0, 2.02, 0.55).pair(0.08, 0.66, 0.1, HITAM, 'plastik', 0.83, 1.72, 0.62, -0.16);
        for (const z of [-0.72, -1.8]) p.pair(0.1, 1.0, 0.1, HITAM, 'plastik', 0.8, 1.76, z);
        p.box(1.5, 0.06, 2.4, 0x2a2f3b, 'karet', 0, 1.3, -0.6);
        // atap + rak bagasi dengan koper & ban
        p.box(1.78, 0.1, 1.3, hijau, 'kilap', 0, 2.24, -1.26);
        for (const z of [-0.66, -1.26, -1.86]) p.box(1.66, 0.05, 0.06, 0x2b2f38, 'plastik', 0, 2.42, z);
        p.pair(0.06, 0.06, 1.25, 0x2b2f38, 'plastik', 0.82, 2.44, -1.26);
        p.box(0.9, 0.3, 0.7, 0xb5713a, 'kulit', -0.3, 2.6, -1.3).box(0.1, 0.32, 0.72, 0x5a3418, 'kulit', -0.3, 2.6, -1.3);
        p.box(0.5, 0.24, 0.62, 0xd9a441, 'kain', 0.45, 2.57, -1.2);
        for (const x of [-0.6, -0.2, 0.2, 0.6]) p.cyl(0.13, 0.12, 0x2b2f38, 'plastik', x, 2.46, -0.58, 'z').cyl(0.1, 0.15, LAMPU, 'lampu', x, 2.46, -0.56, 'z');
        // muka: gril tegak, lampu bundar, bemper + derek
        for (let i = -3; i <= 3; i++) p.box(0.1, 0.36, 0.06, 0xf2f5ea, 'plastik', i * 0.15, 1.05, 1.96);
        for (const x of [-0.7, 0.7]) p.cyl(0.19, 0.1, 0xdfe6f0, 'krom', x, 1.08, 1.95, 'z').cyl(0.15, 0.14, LAMPU, 'lampu', x, 1.08, 1.96, 'z').box(0.22, 0.26, 0.07, REM, 'lampu', x, 1.05, -1.96);
        p.box(2, 0.24, 0.26, HITAM, 'plastik', 0, 0.68, 2.08).cyl(0.1, 0.5, 0xdfe6f0, 'krom', 0, 0.8, 2.16, 'x');
        p.cyl(0.42, 0.26, BAN, 'karet', 0, 1.2, -2.1, 'z', 20).cyl(0.24, 0.3, color, 'kilap', 0, 1.2, -2.1, 'z');
        p.pair(0.6, 0.16, 0.6, 0x7a4f2c, 'kulit', 0.42, 1.36, -0.15).pair(0.6, 0.6, 0.14, 0x7a4f2c, 'kulit', 0.42, 1.64, -0.52);
        p.ring(0.18, 0.03, HITAM, 'karet', -0.42, 1.62, 0.42, -0.4);
      });
      for (const z of [-1.3, 1.3]) for (const x of [-0.94, 0.94]) roll(wheel(0.5, 0.36, 14, 0xc9cfb8), x, 0.5, z);
      out.wheelRadius = 0.5;
      out.seat.set(-0.42, 1.48, -0.12);
      break;
    }
    case 'rover': {
      // Rover Bulan modular 6 roda: rangka putih, panel surya biru, antena parabola
      body((p) => {
        p.box(1.7, 0.3, 3.9, 0xe9eef6, 'plastik', 0, 0.86, 0, 0, 0, 0, 0.1);
        p.box(1.74, 0.12, 3.94, color, 'kilap', 0, 0.8, 0);
        p.pair(0.12, 0.14, 3.2, 0x8d99ab, 'krom', 0.92, 0.62, 0);
        p.box(1.5, 0.5, 0.7, PUTIH, 'plastik', 0, 1.24, 1.5, 0, 0, 0, 0.14); // modul depan
        p.box(1.1, 0.24, 0.06, 0x12264d, 'panel', 0, 1.3, 1.86);
        for (const x of [-0.6, 0.6]) p.cyl(0.13, 0.12, LAMPU, 'lampu', x, 1.02, 1.95, 'z');
        // tiang + panel surya biru tua bergaris
        p.pair(0.08, 1.5, 0.08, 0xc7d0dd, 'krom', 0.72, 1.7, -0.95).pair(0.08, 1.5, 0.08, 0xc7d0dd, 'krom', 0.72, 1.7, -1.85);
        p.box(2.5, 0.09, 1.7, 0x17356f, 'panel', 0, 2.48, -1.4, -0.1);
        for (const x of [-0.82, 0, 0.82]) p.box(0.035, 0.1, 1.7, 0xb9d6ff, 'krom', x, 2.49, -1.4, -0.1);
        for (const z of [-0.4, 0.4]) p.box(2.5, 0.1, 0.035, 0xb9d6ff, 'krom', 0, 2.49 + z * 0.1, -1.4 + z, -0.1);
        // antena parabola + kotak sampel
        p.box(0.07, 0.9, 0.07, 0xc7d0dd, 'krom', 0.62, 1.9, 1.35);
        p.cyl(0.12, 0.2, PUTIH, 'plastik', 0.62, 2.42, 1.35, 'y', 18, 0.42).ball(0.07, REM, 'lampu', 0.62, 2.68, 1.35);
        p.box(1.3, 0.42, 0.7, 0xd6a545, 'plastik', 0, 1.22, -1.5).box(1.32, 0.08, 0.72, HITAM, 'plastik', 0, 1.3, -1.5);
        p.pair(0.58, 0.14, 0.56, 0x39435a, 'kulit', 0.42, 1.08, 0.1).pair(0.58, 0.62, 0.14, 0x39435a, 'kulit', 0.42, 1.4, -0.24);
        p.box(0.08, 0.36, 0.08, HITAM, 'plastik', -0.42, 1.3, 0.95).box(0.34, 0.07, 0.07, HITAM, 'karet', -0.42, 1.5, 0.92);
      });
      for (const z of [-1.5, 0, 1.5]) for (const x of [-1.0, 1.0]) roll(wheel(0.44, 0.36, 12, 0xdde4ee), x, 0.44, z);
      out.wheelRadius = 0.44;
      out.seat.set(-0.42, 1.22, 0.12);
      break;
    }
    case 'bus': {
      body((p) => busBody(p, color));
      for (const z of [-3, 3]) for (const x of [-1.2, 1.2]) roll(wheel(0.5, 0.36, 0), x, 0.5, z);
      out.wheelRadius = 0.5;
      out.seat.set(-0.7, 1.3, 3.4);
      break;
    }
    case 'skuter': {
      // Skuter matic: tameng depan, dek kaki, bodi belakang gembul, jok bertekstur
      body((p) => skuterBody(p, color));
      const steer = moving('setang', 0, 1.0, 0.68, (p) => {
        p.box(0.3, 0.36, 0.2, color, 'kilap', 0, 0.12, 0.08, -0.2, 0, 0, 0.08);
        p.cyl(0.1, 0.08, LAMPU, 'lampu', 0, 0.16, 0.2, 'z');
        p.box(0.78, 0.055, 0.055, 0xdfe6f0, 'krom', 0, 0.36, 0.0).pair(0.17, 0.08, 0.08, HITAM, 'karet', 0.36, 0.36, 0);
        p.pair(0.02, 0.2, 0.02, 0xdfe6f0, 'krom', 0.3, 0.48, 0).pair(0.15, 0.1, 0.03, 0xbfe0f5, 'krom', 0.32, 0.6, 0);
        p.pair(0.05, 0.62, 0.06, 0xdfe6f0, 'krom', 0.1, -0.34, 0.14, -0.2);
        p.box(0.2, 0.08, 0.5, color, 'kilap', 0, -0.26, 0.2);
      });
      out.steer = steer;
      roll(rim(0.34, 0.085, 4, 0xe8edf5), 0, 0.34, 0.86);
      roll(rim(0.34, 0.095, 4, 0xe8edf5), 0, 0.34, -0.66);
      out.wheelRadius = 0.34;
      out.seat.set(0, 0.98, -0.2);
      out.straddle = true;
      break;
    }
    case 'motorangkasa': {
      // Motor Angkasa: melayang tanpa roda, pendorong menyala
      body((p) => {
        p.box(0.52, 0.34, 1.9, PUTIH, 'kilap', 0, 0.72, 0, 0, 0, 0, 0.15);
        p.box(0.56, 0.12, 1.5, color, 'kilap', 0, 0.72, 0.05);
        p.box(0.4, 0.3, 0.7, color, 'kilap', 0, 0.86, 0.78, 0.35, 0, 0, 0.12); // moncong
        p.box(0.34, 0.16, 0.85, 0x2b3040, 'kulit', 0, 0.95, -0.25);
        p.box(0.38, 0.3, 0.06, 0xbfeaff, 'kaca', 0, 1.22, 0.86, -0.6);
        p.pair(0.2, 0.2, 1.5, 0x39435a, 'plastik', 0.42, 0.46, 0, 0, 0.09);
        for (const x of [-0.42, 0.42]) {
          p.cyl(0.2, 0.36, 0xc7d0dd, 'krom', x, 0.5, -0.86, 'z').cyl(0.15, 0.4, 0x54e6ff, 'lampu', x, 0.5, -0.88, 'z');
          p.cyl(0.2, 0.1, 0x54e6ff, 'lampu', x, 0.33, 0.45).cyl(0.2, 0.1, 0x54e6ff, 'lampu', x, 0.33, -0.4);
        }
        p.box(0.36, 0.07, 0.05, 0x54e6ff, 'lampu', 0, 0.84, 1.13).box(0.3, 0.08, 0.05, REM, 'lampu', 0, 0.8, -0.96);
        p.box(0.06, 0.34, 0.5, color, 'kilap', 0, 1.02, -0.85, 0.3); // sirip
      });
      out.steer = moving('setang', 0, 1.0, 0.55, (p) => p.box(0.76, 0.06, 0.06, 0xdfe6f0, 'krom', 0, 0.22, 0).pair(0.16, 0.085, 0.085, HITAM, 'karet', 0.34, 0.22, 0).box(0.07, 0.3, 0.07, 0x39435a, 'plastik', 0, 0.08, 0.04));
      out.seat.set(0, 0.98, -0.2);
      out.straddle = true;
      break;
    }
    case 'sepeda': {
      body((p) => sepedaBody(p, color));
      out.steer = moving('setang', 0, 0.95, 0.46, (p) => {
        p.box(0.66, 0.045, 0.045, 0xdfe6f0, 'krom', 0, 0.16, 0).pair(0.15, 0.065, 0.065, 0x7a4a2a, 'karet', 0.3, 0.16, -0.02);
        p.box(0.05, 0.3, 0.05, 0xdfe6f0, 'krom', 0, 0.02, 0).pair(0.035, 0.66, 0.045, color, 'kilap', 0.065, -0.4, 0.05, -0.12);
        // keranjang depan anyaman
        p.box(0.4, 0.03, 0.28, 0xb98345, 'kain', 0, -0.06, 0.24);
        for (const y of [0.0, 0.08, 0.16]) p.box(0.44, 0.035, 0.03, 0xc99655, 'kain', 0, y, 0.39).box(0.44, 0.035, 0.03, 0xc99655, 'kain', 0, y, 0.09).pair(0.03, 0.035, 0.32, 0xc99655, 'kain', 0.21, y, 0.24);
        for (const x of [-0.14, 0, 0.14]) p.box(0.025, 0.24, 0.025, 0xa8743a, 'kain', x, 0.05, 0.395);
        p.cyl(0.055, 0.07, LAMPU, 'lampu', 0, -0.13, 0.12, 'z', 10);
      });
      roll(rim(0.34, 0.045, 6, 0xe8edf5), 0, 0.34, 0.56);
      roll(rim(0.34, 0.045, 6, 0xe8edf5), 0, 0.34, -0.56);
      out.wheelRadius = 0.34;
      out.seat.set(0, 0.92, -0.28);
      out.straddle = true;
      break;
    }
    case 'pesawat': {
      body((p) => {
        p.box(1.5, 1.4, 5.2, PUTIH, 'kilap', 0, 1.6, 0.6, 0, 0, 0, 0.4);
        p.box(1.0, 0.95, 2.4, PUTIH, 'kilap', 0, 1.78, -2.4, 0.1, 0, 0, 0.3);
        p.box(1.54, 0.28, 5.0, color, 'kilap', 0, 1.35, 0.6);
        p.box(1.3, 0.72, 1.7, 0xffffff, 'kaca', 0, 2.5, 0.8, 0, 0, 0, 0.25);
        p.box(9.6, 0.2, 1.7, color, 'kilap', 0, 2.24, 0.4, 0, 0, 0, 0.09).pair(0.5, 0.24, 1.74, PUTIH, 'kilap', 4.6, 2.24, 0.4);
        p.pair(0.07, 1.5, 0.12, 0xdfe6f0, 'krom', 1.9, 1.62, 0.4);
        p.box(3.2, 0.14, 0.9, color, 'kilap', 0, 2.0, -3.1).box(0.16, 1.4, 1.0, color, 'kilap', 0, 2.7, -3.1);
        p.cyl(0.5, 0.6, 0x94a3b8, 'krom', 0, 1.6, 3.3, 'z', 20);
        p.pair(0.09, 0.9, 0.12, ABU, 'plastik', 1.2, 0.75, 0.9).box(0.09, 0.9, 0.09, ABU, 'plastik', 0, 0.75, -2.4);
        p.ball(0.09, REM, 'lampu', -4.8, 2.36, 0.4).ball(0.09, 0x34d399, 'lampu', 4.8, 2.36, 0.4);
        for (const z of [-0.4, 0.5, 1.4]) p.pair(0.05, 0.36, 0.5, 0x2a4a72, 'panel', 0.76, 1.95, z - 0.8);
      });
      out.prop = moving('baling', 0, 1.6, 3.65, (p) => p.box(0.2, 2.4, 0.06, HITAM, 'plastik', 0, 0, 0).cyl(0.18, 0.3, 0xffc93c, 'kilap', 0, 0, 0.05, 'z', 14, 0.09));
      roll(wheel(0.3, 0.2, 0), -1.2, 0.3, 0.9);
      roll(wheel(0.3, 0.2, 0), 1.2, 0.3, 0.9);
      roll(wheel(0.22, 0.15, 0), 0, 0.22, -2.4);
      out.wheelRadius = 0.3;
      out.seat.set(0, 1.45, 0.8);
      break;
    }
    case 'kapalcepat': {
      // Kapal cepat (titik asal = garis air): lambung fiber mengilap, kaca bening, pelampung oranye
      body((p) => {
        p.box(1.96, 0.8, 3.7, color, 'kilap', 0, 0.06, -0.25, 0, 0, 0, 0.14);
        p.box(1.66, 0.74, 1.3, color, 'kilap', 0, 0.1, 1.7, -0.1, 0, 0, 0.13).box(1.2, 0.62, 0.9, color, 'kilap', 0, 0.18, 2.25, -0.16, 0, 0, 0.13).box(0.66, 0.46, 0.7, color, 'kilap', 0, 0.28, 2.68, -0.24, 0, 0, 0.12); // haluan meruncing
        p.box(2.02, 0.14, 3.7, PUTIH, 'kilap', 0, 0.46, -0.25).box(1.7, 0.12, 1.3, PUTIH, 'kilap', 0, 0.49, 1.72, -0.06).box(1.24, 0.12, 0.8, PUTIH, 'kilap', 0, 0.53, 2.3, -0.08);
        p.box(1.98, 0.08, 3.72, 0xffc93c, 'kilap', 0, 0.2, -0.25);
        p.box(1.6, 0.1, 2.7, 0xb98148, 'plastik', 0, 0.52, -0.5); // geladak kayu
        for (const x of [-0.4, 0, 0.4]) p.box(0.025, 0.02, 2.7, 0x7d5229, 'plastik', x, 0.575, -0.5);
        p.box(1.36, 0.3, 0.56, PUTIH, 'kulit', 0, 0.74, -0.45).box(1.36, 0.5, 0.16, PUTIH, 'kulit', 0, 0.98, -0.76);
        p.box(1.36, 0.26, 0.5, 0xff8a3d, 'kulit', 0, 0.72, -1.5);
        p.box(1.5, 0.46, 0.5, PUTIH, 'kilap', 0, 0.76, 0.85).box(1.5, 0.52, 0.05, 0xffffff, 'kaca', 0, 1.2, 1.0, -0.45);
        p.box(1.56, 0.045, 0.05, 0xdfe6f0, 'krom', 0, 1.43, 0.9);
        p.ring(0.17, 0.028, HITAM, 'karet', 0, 1.0, 0.5, -0.5);
        p.pair(0.045, 0.045, 1.4, 0xdfe6f0, 'krom', 0.72, 0.84, 1.75).pair(0.04, 0.3, 0.04, 0xdfe6f0, 'krom', 0.72, 0.68, 1.2).pair(0.04, 0.3, 0.04, 0xdfe6f0, 'krom', 0.72, 0.68, 2.3);
        for (const z of [-1.3, 0.2]) for (const x of [-1.03, 1.03]) p.ring(0.24, 0.085, 0xff7a1a, 'plastik', x, 0.28, z, 0, Math.PI / 2);
        p.box(0.5, 0.62, 0.42, HITAM, 'kilap', 0, 0.62, -2.2, 0, 0, 0, 0.12).box(0.52, 0.1, 0.44, color, 'kilap', 0, 0.74, -2.2).box(0.16, 0.8, 0.2, ABU, 'plastik', 0, 0, -2.28);
        p.ball(0.07, 0x34d399, 'lampu', 0.4, 0.62, 2.6).ball(0.07, REM, 'lampu', -0.4, 0.62, 2.6);
      });
      out.prop = moving('baling', 0, -0.35, -2.46, (p) => p.box(0.09, 0.62, 0.05, 0xdfe6f0, 'krom', 0, 0, 0).box(0.62, 0.09, 0.05, 0xdfe6f0, 'krom', 0, 0, 0));
      out.wheelRadius = 0.3;
      out.seat.set(0, 0.9, -0.4);
      break;
    }
    case 'jetski': {
      body((p) => {
        p.box(1.0, 0.46, 2.5, PUTIH, 'kilap', 0, 0.12, 0, 0, 0, 0, 0.2).box(0.66, 0.42, 0.8, PUTIH, 'kilap', 0, 0.2, 1.3, -0.22, 0, 0, 0.2);
        p.box(1.06, 0.12, 2.4, HITAM, 'karet', 0, 0.2, 0);
        p.box(0.62, 0.4, 1.3, color, 'kilap', 0, 0.5, 0.45, -0.1, 0, 0, 0.17).box(0.5, 0.26, 0.7, color, 'kilap', 0, 0.74, 0.8, -0.35, 0, 0, 0.12);
        p.box(0.44, 0.2, 1.1, 0x2b3040, 'kulit', 0, 0.78, -0.45).box(0.46, 0.08, 0.3, color, 'kilap', 0, 0.92, -0.85);
        p.box(0.4, 0.22, 0.05, 0xffffff, 'kaca', 0, 1.12, 0.98, -0.6);
        p.pair(0.2, 0.16, 0.05, LAMPU, 'lampu', 0.16, 0.62, 1.16, -0.35);
        p.pair(0.12, 0.04, 1.3, 0xffc93c, 'karet', 0.4, 0.37, -0.4);
      });
      out.steer = moving('setang', 0, 0.98, 0.5, (p) => p.box(0.74, 0.055, 0.055, 0xdfe6f0, 'krom', 0, 0.2, 0).pair(0.16, 0.08, 0.08, HITAM, 'karet', 0.32, 0.2, 0).box(0.12, 0.3, 0.12, HITAM, 'plastik', 0, 0.05, 0.05));
      out.seat.set(0, 0.86, -0.35);
      out.straddle = true;
      break;
    }
    case 'kapalselam': {
      body((p) => {
        p.ball(1, color, 'kilap', 0, 1, 0, [0.98, 0.98, 2.55]);
        p.box(1.1, 0.95, 1.4, color, 'kilap', 0, 2.2, 0.1, 0, 0, 0, 0.3);
        p.box(1.0, 0.44, 0.1, 0x8fd4ff, 'panel', 0, 2.32, 0.78);
        p.cyl(0.05, 0.9, 0xdfe6f0, 'krom', 0.3, 3.0, 0.2).box(0.12, 0.12, 0.3, 0xdfe6f0, 'krom', 0.3, 3.45, 0.28);
        p.ball(0.62, 0xffffff, 'kaca', 0, 1.08, 2.1, [1, 1, 0.9]).ring(0.62, 0.07, 0xffd76a, 'emas', 0, 1.08, 2.02);
        for (const z of [-0.8, 0.6]) for (const x of [-1, 1]) p.ring(0.27, 0.06, 0xffd76a, 'emas', x * 0.93, 1.15, z, 0, Math.PI / 2).cyl(0.24, 0.06, 0x9fdcff, 'lampu', x * 0.93, 1.15, z, 'x');
        p.box(2.9, 0.14, 0.7, 0xffffff, 'kilap', 0, 1, -1.6).box(0.14, 2.1, 0.7, 0xffffff, 'kilap', 0, 1, -1.95);
        for (const x of [-0.62, 0.62]) p.cyl(0.16, 0.24, 0xdfe6f0, 'krom', x, 0.4, 1.95, 'z').cyl(0.12, 0.28, LAMPU, 'lampu', x, 0.4, 1.97, 'z');
      });
      out.prop = moving('baling', 0, 1, -2.62, (p) => p.box(0.16, 1.1, 0.07, 0xffd76a, 'emas', 0, 0, 0).box(1.1, 0.16, 0.07, 0xffd76a, 'emas', 0, 0, 0).cyl(0.13, 0.24, 0xdfe6f0, 'krom', 0, 0, 0, 'z'));
      out.wheelRadius = 0.3;
      out.seat.set(0, 1.6, 0.2);
      break;
    }
  }
  if (kind !== 'perahu' && kind !== 'kapalselam') {
    const s = VEHICLE_SPEC[kind];
    g.add(blobShadow(kind === 'pesawat' ? 2 : s.radius * 1.35, s.length * 0.62));
  }
  return out;
}

// ───────────────── bodi yang juga dipakai lalu lintas NPC ─────────────────
export function busBody(p: Parts, color: number) {
  p.box(2.5, 0.4, 8.9, 0x2f3646, 'plastik', 0, 0.72, 0);
  p.box(2.6, 1.0, 9, color, 'kilap', 0, 1.35, 0, 0, 0, 0, 0.22);
  p.box(2.6, 0.62, 9, color, 'kilap', 0, 2.92, 0, 0, 0, 0, 0.24);
  p.box(2.64, 0.12, 8.7, 0xffffff, 'kilap', 0, 1.72, 0);
  p.box(2.46, 1.1, 8.8, 0x22324d, 'panel', 0, 2.26, 0, 0, 0, 0, 0.12); // kaca gelap
  for (const z of [-4.2, -2.6, -1, 0.6, 2.2, 3.9]) p.pair(0.1, 1.1, 0.16, color, 'kilap', 1.25, 2.26, z);
  p.box(1.5, 0.34, 0.08, 0xffc93c, 'lampu', 0, 2.96, 4.5);
  for (const x of [-0.95, 0.95]) p.cyl(0.18, 0.12, LAMPU, 'lampu', x, 1.18, 4.48, 'z').box(0.32, 0.24, 0.07, REM, 'lampu', x, 1.18, -4.5);
  p.box(2.5, 0.2, 0.16, 0xdfe6f0, 'krom', 0, 0.82, 4.52).box(2.5, 0.2, 0.16, 0xdfe6f0, 'krom', 0, 0.82, -4.52);
  p.box(1.4, 0.24, 2.4, PUTIH, 'plastik', 0, 3.3, -1);
  p.pair(0.1, 0.34, 0.18, HITAM, 'plastik', 1.42, 2.3, 4.45);
}
export function skuterBody(p: Parts, color: number) {
  p.box(0.44, 0.66, 0.15, color, 'kilap', 0, 0.78, 0.55, -0.22, 0, 0, 0.07); // tameng
  p.box(0.36, 0.1, 0.72, HITAM, 'karet', 0, 0.42, 0.2); // dek
  p.box(0.42, 0.42, 0.98, color, 'kilap', 0, 0.66, -0.48, 0.05, 0, 0, 0.17);
  p.box(0.36, 0.14, 0.88, 0x3b2a20, 'kulit', 0, 0.93, -0.4, 0.03);
  for (const z of [-0.68, -0.5, -0.32, -0.14]) p.box(0.365, 0.03, 0.025, 0x5b4232, 'kulit', 0, 1.0, z); // jahitan jok
  p.box(0.24, 0.12, 0.06, REM, 'lampu', 0, 0.74, -0.99);
  p.cyl(0.075, 0.5, 0xdfe6f0, 'krom', 0.24, 0.4, -0.62, 'z', 12);
  p.pair(0.02, 0.07, 0.6, 0xdfe6f0, 'krom', 0.215, 0.7, -0.45);
}
export function sepedaBody(p: Parts, color: number) {
  const bar = (y0: number, z0: number, y1: number, z1: number, t = 0.06) => p.box(t, t, Math.hypot(y1 - y0, z1 - z0) + t * 0.5, color, 'kilap', 0, (y0 + y1) / 2, (z0 + z1) / 2, -Math.atan2(y1 - y0, z1 - z0));
  bar(0.36, -0.02, 0.84, -0.26);
  bar(0.36, -0.02, 0.78, 0.44, 0.07);
  bar(0.78, -0.22, 0.9, 0.44);
  bar(0.36, -0.02, 0.34, -0.56, 0.04);
  bar(0.76, -0.22, 0.34, -0.56, 0.04);
  p.box(0.2, 0.08, 0.32, 0x3b2a20, 'kulit', 0, 0.93, -0.28, 0.05).box(0.12, 0.07, 0.18, 0x3b2a20, 'kulit', 0, 0.93, -0.08);
  p.cyl(0.11, 0.03, 0xdfe6f0, 'krom', 0.05, 0.36, -0.02, 'x', 14).box(0.3, 0.04, 0.1, HITAM, 'karet', 0, 0.28, 0.02);
  p.box(0.09, 0.03, 0.62, color, 'kilap', 0, 0.7, -0.56).box(0.09, 0.03, 0.5, color, 'kilap', 0, 0.7, 0.58);
  p.box(0.09, 0.07, 0.04, REM, 'lampu', 0, 0.62, -0.88);
}
/** Bodi mobil NPC (bagian bercat putih diwarnai per mobil). */
export function npcCarPaint(p: Parts) {
  p.box(1.9, 0.62, 4, 0xffffff, 'kilap', 0, 0.74, 0, 0, 0, 0, 0.24).box(1.7, 0.26, 1.1, 0xffffff, 'kilap', 0, 1.02, 1.3, 0.06, 0, 0, 0.12);
  p.box(1.64, 0.14, 1.9, 0xffffff, 'kilap', 0, 1.8, -0.25);
  for (const z of [0.7, -1.2]) p.pair(0.1, 0.66, 0.12, 0xffffff, 'kilap', 0.78, 1.42, z, z > 0 ? -0.3 : 0.25);
}
export function npcCarTrim(p: Parts) {
  p.box(1.62, 0.66, 2.1, 0x24405f, 'panel', 0, 1.42, -0.25, 0, 0, 0, 0.18);
  p.box(1.84, 0.15, 4.14, 0x2c3342, 'plastik', 0, 0.5, 0);
  for (const x of [-0.66, 0.66]) p.cyl(0.18, 0.1, LAMPU, 'lampu', x, 0.84, 1.98, 'z').box(0.32, 0.2, 0.06, REM, 'lampu', x, 0.86, -2.0);
  p.box(0.6, 0.16, 0.05, 0xffffff, 'plastik', 0, 0.6, 2.09);
}
export function npcAxle(p: Parts) {
  for (const x of [-0.88, 0.88]) {
    p.cyl(0.36, 0.28, BAN, 'karet', x, 0, 0, 'x', 16).cyl(0.2, 0.31, 0xe8edf5, 'kilap', x, 0, 0, 'x', 10);
    p.box(0.33, 0.05, 0.3, ABU, 'karet', x, 0, 0);
  }
}
export { rim as toyRim };

/** Satu mesh mainan dari resep bagian (geometri di-cache dengan kunci). */
export function toyPart(key: string, make: (p: Parts) => void): THREE.Group {
  return part(key, make);
}
/** Geometri padat saja (untuk InstancedMesh). */
export function toyGeo(make: (p: Parts) => void): THREE.BufferGeometry {
  const p = new Parts();
  make(p);
  return p.build().solid!;
}

/** Jetpack yang dipakai di punggung avatar (+ api semburan yang bisa dinyalakan). */
export function buildJetpack(): { group: THREE.Group; flames: THREE.Mesh[] } {
  const g = part('jetpack', (p) => {
    p.box(0.56, 0.66, 0.24, 0xe9eef6, 'plastik', 0, 1.2, -0.36);
    for (const x of [-0.22, 0.22]) {
      p.cyl(0.135, 0.62, 0xff8a3d, 'kilap', x, 1.18, -0.5, 'y', 16).ball(0.125, PUTIH, 'kilap', x, 1.48, -0.5);
      p.cyl(0.13, 0.14, 0xaab4c3, 'krom', x, 0.84, -0.5, 'y', 14, 0.09);
    }
    p.box(0.46, 0.08, 0.3, HITAM, 'plastik', 0, 1.3, -0.42).box(0.12, 0.12, 0.04, 0x5cf2c8, 'lampu', 0, 1.2, -0.49);
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb000, transparent: true, opacity: 0.9 });
  const flames: THREE.Mesh[] = [];
  for (const x of [-0.22, 0.22]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.6, 12).rotateX(Math.PI), flameMat);
    f.position.set(x, 0.5, -0.5);
    f.visible = false;
    g.add(f);
    flames.push(f);
  }
  return { group: g, flames };
}

/** Hapus model kendaraan (geometri/material dipakai bersama — cukup lepas dari scene). */
export function disposeModel(m: { group: THREE.Group }) {
  m.group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !(mesh.material as THREE.Material).userData.shared) (mesh.material as THREE.Material).dispose();
  });
  m.group.removeFromParent();
}
