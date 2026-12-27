/**
 * Penonton podium: karakter asli semua siswa yang bukan juara 1–3, berdiri di tribun menghadap podium.
 * Daftarnya dari server; tempat duduk ditentukan urutan daftar sehingga sama di semua perangkat.
 */
import * as THREE from 'three';
import { buildPodium, type PodiumPhase, type PodiumSpectator } from '@eduverse/shared';
import { AvatarMesh, ANIM } from '../engine/avatar.js';
import { makeLabelSprite } from '../engine/signs.js';

interface Fan {
  nama: string;
  av: AvatarMesh;
  tempo: number;
  x: number;
  y: number;
  z: number;
}

export class PodiumCrowd {
  readonly root = new THREE.Group();
  readonly fans: Fan[] = [];
  /** Tempat perangkat ini di tribun (null bila pemiliknya juara / bukan siswa sesi). */
  me: Fan | null = null;
  private frame = 0;

  constructor(list: PodiumSpectator[], myAbsen: number | null, private lowFx: boolean) {
    const seats = buildPodium().seats;
    list.slice(0, seats.length).forEach((p, i) => {
      const s = seats[i]!;
      const av = new AvatarMesh(p.avatar);
      av.root.position.set(s.x, s.y, s.z);
      av.root.rotation.y = Math.atan2(-s.x, -6 - s.z); // menghadap podium
      // Banyak karakter sekaligus: bayangan dinamis dimatikan agar ringan di HP
      av.root.traverse((o) => (o.castShadow = false));
      const mine = p.absen === myAbsen;
      const label = makeLabelSprite(mine ? `${p.nama} (kamu)` : p.nama, { border: mine ? '#FFC93C' : '#3BA7FF', scale: mine ? 0.008 : 0.0055 });
      label.position.y = 2.6;
      av.root.add(label);
      this.root.add(av.root);
      const f: Fan = { nama: p.nama, av, tempo: 0.85 + ((i * 37) % 31) / 100, x: s.x, y: s.y, z: s.z };
      this.fans.push(f);
      if (mine) this.me = f;
    });
  }

  update(dt: number, e: number, phase: PodiumPhase, sinceReveal: number) {
    this.frame++;
    this.fans.forEach((f, i) => {
      if (this.lowFx && (this.frame + i) % 2) return; // HP lemah: tiap penonton bergerak 2 frame sekali
      let emote = -1;
      if (phase === 'puncak') {
        // ombak tribun dari kiri ke kanan, diselingi joget, hore, dan lambaian
        const ombak = Math.sin(e * 2 - f.x * 0.25) > 0.35;
        emote = ombak ? 1 : [3, 0, 1, 3][(Math.floor(e / 3) + i) % 4]!;
      } else if (phase === 'juara1') emote = i % 4 === 3 ? 3 : 1;
      else if (phase === 'juara2' || phase === 'juara3') emote = sinceReveal < 5 ? (i % 3 === 0 ? 0 : 1) : -1;
      else if (phase === 'pembukaan') emote = (i + Math.floor(e / 2)) % 3 === 0 ? 0 : -1;
      f.av.emote = emote;
      f.av.update(dt * f.tempo * (this.lowFx ? 2 : 1), ANIM.idle, 0);
    });
  }

  dispose() {
    for (const f of this.fans) {
      f.av.root.traverse((o) => {
        if (!(o as THREE.Sprite).isSprite) return;
        const m = (o as THREE.Sprite).material;
        m.map?.dispose();
        m.dispose();
      });
      f.av.dispose();
    }
    this.fans.length = 0;
    this.root.removeFromParent();
  }
}
