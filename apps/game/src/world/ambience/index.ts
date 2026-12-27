/**
 * Suasana dunia: langit & jam, cuaca, partikel, makhluk hidup. Dipasang oleh Stage, ringan di HP:
 * jumlah mengikuti kualitas grafis, animasi di GPU, satu draw call per jenis.
 */
import * as THREE from 'three';
import type { SceneId } from '@eduverse/shared';
import type { Engine } from '../../engine/engine.js';
import type { CollisionWorld } from '../../engine/collision.js';
import { U } from '../../engine/shared.js';
import { DAY_MS, Sky, planets } from './sky.js';
import { Creatures } from './creatures.js';
import { Drift, type DriftSpec } from './particles.js';

type When = 'siang' | 'malam' | 'selalu' | 'hujan' | 'bawah';
const AIR: Partial<Record<SceneId, (DriftSpec & { when: When })[]>> = {
  lobi: [{ when: 'selalu', n: 90, box: [46, 14, 46], color: 0xffb7d3, color2: 0xffe08a, size: 0.13, vel: [0.7, -0.7, 0.3], sway: 0.7, opacity: 0.95, shape: 'daun', y: [0.1, 20] }],
  kota: [
    { when: 'siang', n: 110, box: [50, 15, 50], color: 0xffb7d3, color2: 0xfff1b0, size: 0.12, vel: [0.8, -0.6, 0.3], sway: 0.8, opacity: 0.9, shape: 'daun', y: [0.1, 30] },
    { when: 'malam', n: 60, box: [44, 7, 44], color: 0xfff08a, size: 0.17, vel: [0.1, 0.02, 0.1], sway: 1, opacity: 1, twinkle: 2.2, y: [0.2, 6], add: true },
    { when: 'hujan', n: 900, box: [30, 16, 30], color: 0xc8dcf0, size: 0.75, vel: [1.2, -17, 0.4], sway: 0, opacity: 0.55, shape: 'garis' },
  ],
  hutan: [
    { when: 'siang', n: 150, box: [46, 15, 46], color: 0xf6b04c, color2: 0x8fce5a, size: 0.14, vel: [0.5, -0.8, 0.2], sway: 0.9, opacity: 0.95, shape: 'daun', y: [0.1, 40] },
    { when: 'siang', n: 90, box: [34, 9, 34], color: 0xfff6c8, size: 0.05, vel: [0.12, 0.05, 0.06], sway: 0.5, opacity: 0.8, twinkle: 0.9, add: true },
    { when: 'malam', n: 170, box: [44, 7, 44], color: 0xe9ff70, color2: 0x8dffb0, size: 0.2, vel: [0.1, 0.03, 0.1], sway: 1.2, opacity: 1, twinkle: 2, y: [0.2, 7], add: true },
    { when: 'hujan', n: 1100, box: [30, 16, 30], color: 0xc8dcf0, size: 0.75, vel: [0.8, -17, 0.3], sway: 0, opacity: 0.55, shape: 'garis' },
  ],
  laut: [
    // percikan & buih halus di permukaan
    { when: 'siang', n: 130, box: [40, 1.6, 40], color: 0xffffff, color2: 0xc9f6ff, size: 0.07, vel: [0.3, 0.7, 0.2], sway: 0.35, opacity: 0.8, y: [0.05, 1.5], twinkle: 2.4 },
    { when: 'bawah', n: 170, box: [26, 14, 26], color: 0xe6fbff, size: 0.12, vel: [0, 1.5, 0], sway: 0.25, opacity: 0.85, shape: 'gelembung', y: [-14, -0.1] },
    { when: 'bawah', n: 260, box: [26, 14, 26], color: 0xd8f5ff, size: 0.035, vel: [0.1, -0.1, 0.05], sway: 0.4, opacity: 0.7, y: [-14, -0.1] },
    { when: 'hujan', n: 900, box: [30, 16, 30], color: 0xd4e6f5, size: 0.75, vel: [1.8, -16, 0.6], sway: 0, opacity: 0.5, shape: 'garis', y: [0, 60] },
  ],
  angkasa: [{ when: 'selalu', n: 260, box: [44, 14, 44], color: 0x9fe8ff, color2: 0xe4b3ff, size: 0.08, vel: [0.1, 0.12, 0.05], sway: 0.5, opacity: 0.9, twinkle: 1.6, add: true }],
};

/** Hujan singkat lalu pelangi, pada jam yang sama untuk semua siswa. */
const RAIN: [number, number] = [0.34, 0.42];
const RAINBOW_END = 0.5;

export class Ambience {
  readonly root = new THREE.Group();
  readonly sky: Sky;
  under = false;
  /** Paksa jam tertentu (pratinjau/uji); null = jam server. */
  forced: number | null = null;
  private life: Creatures;
  private air: { d: Drift; when: When }[];
  private planets: THREE.Group | null = null;
  private meteor: THREE.Mesh | null = null;
  private meteorT = 2;
  private roofT = 0;
  private roof = false;
  private col: THREE.Vector2 = new THREE.Vector2();

  constructor(
    private engine: Engine,
    readonly scene: SceneId,
    private collision: CollisionWorld,
    private half: number,
    readonly level: string,
  ) {
    const p = engine.profile.particles;
    engine.scene.add(this.root);
    this.sky = new Sky(engine, scene, p);
    this.life = new Creatures(this.root, scene, p);
    this.air = (AIR[scene] ?? []).map((s) => ({ d: new Drift(s, this.root, p), when: s.when }));
    if (scene === 'angkasa') {
      this.planets = planets();
      this.root.add(this.planets);
      const g = new THREE.ConeGeometry(0.5, 26, 6, 1, true).rotateX(-Math.PI / 2);
      this.meteor = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xfff2c4, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
      this.root.add(this.meteor);
    }
  }

  update(dt: number, t: number, px: number, pz: number, serverNow: number) {
    U.time.value = t % 7200;
    const hour = this.forced ?? (serverNow % DAY_MS) / DAY_MS;
    const wet = this.scene === 'kota' || this.scene === 'hutan' || this.scene === 'laut';
    const [r0, r1] = RAIN;
    const rain = wet && hour > r0 && hour < r1 ? Math.min(1, (hour - r0) / 0.012, (r1 - hour) / 0.012) : 0;
    this.sky.rain = rain;
    this.sky.rainbow = wet && hour >= r1 - 0.012 && hour < RAINBOW_END ? Math.min(1, (hour - r1 + 0.012) / 0.02, (RAINBOW_END - hour) / 0.02) : 0;
    this.sky.under = this.under;
    this.sky.update(dt, serverNow, this.forced);
    const night = U.night.value;

    // di bawah atap tidak kehujanan
    if (rain > 0 && (this.roofT -= dt) <= 0) {
      this.roofT = 0.3;
      const c = this.engine.camera.position;
      this.roof = this.collision.query(c.x - 0.5, c.x + 0.5, c.z - 0.5, c.z + 0.5, []).some((a) => a.y0 > c.y && c.x > a.x0 && c.x < a.x1 && c.z > a.z0 && c.z < a.z1);
    }
    this.engine.renderer.getDrawingBufferSize(this.col);
    const h = this.col.y;
    for (const { d, when } of this.air) {
      const want = when === 'bawah' ? (this.under ? 1 : 0) : this.under ? 0 : when === 'hujan' ? (this.roof ? 0 : rain) : when === 'malam' ? (night > 0.6 ? 1 : 0) : when === 'siang' ? (night < 0.6 ? 1 - rain : 0) : 1;
      d.update(dt, want, h);
    }
    this.life.update(dt, t, px, pz, this.scene === 'angkasa' ? 0 : night, this.under, this.collision, this.half);

    const cam = this.engine.camera.position;
    if (this.planets) {
      this.planets.position.copy(cam);
      for (const c of this.planets.children) if (c.userData.spin) c.rotation.y += dt * (c.userData.spin as number);
    }
    // bintang jatuh tiap beberapa detik
    if (this.meteor) {
      this.meteorT -= dt;
      const m = this.meteor;
      const mat = m.material as THREE.MeshBasicMaterial;
      if (this.meteorT <= 0) {
        this.meteorT = 4 + Math.random() * 7;
        const a = Math.random() * 6.28;
        m.userData = { x: Math.cos(a) * 110, y: 90 + Math.random() * 30, z: Math.sin(a) * 110, vx: (Math.random() - 0.5) * 120, vy: -45, vz: (Math.random() - 0.5) * 120, life: 1.3 };
      }
      const u = m.userData as { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number };
      if (u.life > 0) {
        u.life -= dt;
        u.x += u.vx * dt;
        u.y += u.vy * dt;
        u.z += u.vz * dt;
        m.position.set(cam.x + u.x, cam.y + u.y, cam.z + u.z);
        m.lookAt(cam.x + u.x + u.vx, cam.y + u.y + u.vy, cam.z + u.z + u.vz);
        mat.opacity = Math.max(0, Math.min(1, u.life * 2));
      }
      m.visible = mat.opacity > 0.01 && u.life > 0;
    }
  }

  dispose() {
    this.sky.dispose();
    this.life.dispose();
    for (const { d } of this.air) d.dispose();
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      const mat = m.material as THREE.MeshLambertMaterial;
      mat.map?.dispose();
      mat.dispose();
    });
    this.root.removeFromParent();
  }
}
