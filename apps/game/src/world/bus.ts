/**
 * Bus Kota: posisinya dihitung deterministik dari waktu server (busPosition di paket shared),
 * sehingga semua siswa melihat bus yang sama tanpa lalu lintas jaringan tambahan.
 * Siswa bisa naik (tombol Aksi di dekat bus) dan turun (Aksi/Lompat).
 */
import * as THREE from 'three';
import { busPosition } from '@eduverse/shared';
import { makeLabelSprite } from '../engine/signs.js';
import { buildVehicle } from './living/meshes.js';

export class Bus {
  readonly mesh = new THREE.Group();
  x = 0;
  z = 0;
  heading = 0;
  stopped = false;
  private wheels: THREE.Object3D[];

  constructor(scene: THREE.Scene) {
    const model = buildVehicle('bus', 0xff8a3d);
    this.wheels = model.wheels;
    this.mesh.add(model.group);
    const label = makeLabelSprite('BUS KOTA', { bg: '#FFC93C', border: '#ffffff', scale: 0.013 });
    label.position.y = 4.2;
    this.mesh.add(label);
    scene.add(this.mesh);
  }

  update(serverNowMs: number) {
    const p = busPosition(serverNowMs);
    const d = Math.hypot(p.x - this.x, p.z - this.z);
    if (d < 3) for (const w of this.wheels) w.rotation.x += d / 0.5;
    this.x = p.x;
    this.z = p.z;
    this.heading = p.heading;
    this.stopped = p.stopped;
    this.mesh.position.set(p.x, 0, p.z);
    this.mesh.rotation.y = p.heading;
  }

  /** Posisi kursi penumpang (dunia). */
  seat(): { x: number; y: number; z: number } {
    const back = -1.5;
    return { x: this.x + Math.sin(this.heading) * back, y: 1.0, z: this.z + Math.cos(this.heading) * back };
  }

  dispose() {
    this.mesh.removeFromParent();
  }
}
