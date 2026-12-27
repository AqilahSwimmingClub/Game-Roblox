/**
 * Hiasan khas tiap dunia yang tidak bisa dibuat dari kotak layout (kubah kaca, panel surya, parabola, suar mercusuar).
 * Hanya gambar: tidak menambah tabrakan sehingga aturan gerak dan server tidak berubah.
 */
import * as THREE from 'three';
import type { WorldId } from '@eduverse/shared';
import { U } from '../engine/shared.js';
import { toyGlass, toyMaterial } from '../engine/toy.js';
import { Parts } from './living/meshes.js';

export class Hiasan {
  readonly root = new THREE.Group();
  private spin: { o: THREE.Object3D; v: number }[] = [];
  private beam: THREE.MeshBasicMaterial | null = null;

  constructor(scene: THREE.Scene, world: WorldId) {
    if (world === 'angkasa') this.stasiun();
    if (world === 'laut') this.suar(180, -150);
    if (this.root.children.length) scene.add(this.root);
  }

  private mesh(make: (p: Parts) => void, x: number, y: number, z: number, parent: THREE.Object3D = this.root): THREE.Group {
    const p = new Parts();
    make(p);
    const b = p.build();
    const g = new THREE.Group();
    if (b.solid) g.add(new THREE.Mesh(b.solid, toyMaterial()));
    if (b.clear) {
      const m = new THREE.Mesh(b.clear, toyGlass());
      m.renderOrder = 3;
      g.add(m);
    }
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }

  /** Stasiun Antariksa: kubah kaca observasi, panel surya biru, dan parabola yang berputar. */
  private stasiun() {
    this.mesh(
      (p) => {
        p.ball(7, 0xffffff, 'kaca', 0, 0, 0, [1, 0.82, 1]);
        for (let i = 0; i < 4; i++) p.ring(7.03, 0.11, 0xe9eef6, 'plastik', 0, 0, 0, 0, (i * Math.PI) / 4);
        p.ring(5.4, 0.1, 0xe9eef6, 'plastik', 0, 3.7, 0, Math.PI / 2).ring(7.1, 0.28, 0x3ba7ff, 'kilap', 0, 0.35, 0, Math.PI / 2);
      },
      0,
      10.4,
      -235,
    ).children.forEach((m, i) => i === 0 && ((m as THREE.Mesh).geometry as THREE.BufferGeometry).scale(1, 0.82, 1));
    for (const s of [-1, 1])
      this.mesh(
        (p) => {
          p.cyl(0.14, 2.4, 0xc7d0dd, 'krom', 0, 1.2, 0).box(6.4, 0.14, 3.6, 0x17356f, 'panel', 0, 2.5, 0, 0.5);
          for (let i = -2; i <= 2; i++) p.box(0.05, 0.16, 3.6, 0xb9d6ff, 'krom', i * 1.28, 2.51, 0, 0.5);
        },
        s * 11,
        10,
        -229,
      );
    const dish = this.mesh((p) => p.cyl(0.4, 1.0, 0xf6f9ff, 'plastik', 0, 0.5, 0, 'y', 22, 2.1).cyl(0.06, 1.6, 0xc7d0dd, 'krom', 0, 1.4, 0).ball(0.18, 0xff3b30, 'lampu', 0, 2.25, 0), -10, 12.2, -241);
    dish.rotation.x = 0.6;
    this.mesh((p) => p.cyl(0.22, 2.2, 0xc7d0dd, 'krom', 0, 1.1, 0).box(1.4, 0.5, 1.4, 0x39435a, 'plastik', 0, 0.25, 0), -10, 10, -241);
    this.spin.push({ o: dish, v: 0.25 });
  }

  /** Sorot lampu mercusuar yang menyapu laut saat senja & malam. */
  private suar(x: number, z: number) {
    const g = new THREE.Group();
    this.beam = new THREE.MeshBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    for (const s of [0, Math.PI]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 7, 70, 14, 1, true).translate(0, -35, 0).rotateX(-Math.PI / 2).rotateY(s), this.beam);
      c.renderOrder = 4;
      g.add(c);
    }
    g.position.set(x, 21, z);
    this.root.add(g);
    this.spin.push({ o: g, v: 0.5 });
  }

  update(dt: number, _t: number) {
    for (const s of this.spin) s.o.rotation.y += dt * s.v;
    if (this.beam) {
      this.beam.opacity = 0.16 * Math.max(0, U.night.value - 0.15);
      this.beam.visible = this.beam.opacity > 0.005;
    }
  }

  dispose() {
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose();
    });
    this.beam?.dispose();
    this.root.removeFromParent();
  }
}
