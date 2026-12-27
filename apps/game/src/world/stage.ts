/**
 * Stage: memuat satu adegan (lobi, kota, podium) — tampilan chunk, tabrakan, objek interaktif.
 * Dunia lain (Hutan, Laut, Angkasa) cukup menambah builder layout baru di paket shared;
 * engine, chunk, tabrakan, dan sistem soal tidak perlu diubah.
 */
import * as THREE from 'three';
import { worldLayout, WORLD_ENV, buildLobby, buildPodium, isWorldId, WORLDS, type ActivePoint, type PodiumEntry, type SceneId, type WorldId } from '@eduverse/shared';
import { CollisionWorld } from '../engine/collision.js';
import { WorldView } from '../engine/worldView.js';
import { ANIM, AvatarMesh, PAK_FAHMI } from '../engine/avatar.js';
import { blobShadow, toyMaterial } from '../engine/toy.js';
import { makeLabelSprite } from '../engine/signs.js';
import type { Engine } from '../engine/engine.js';
import { QuestionPoints, actionLabel, objectName } from './questionPoints.js';
import { Bus } from './bus.js';
import { LivingCity } from './living/index.js';
import type { Ikut } from './living/life/kegiatan.js';
import { Ambience } from './ambience/index.js';
import { DiscoveryMarkers } from './discoveries.js';
import { Hiasan } from './hiasan.js';
import { Parts, setVehicleTheme } from './living/meshes.js';

export interface Prompt {
  kind: 'soal' | 'lift' | 'rak' | 'bus' | 'portal' | 'kegiatan';
  id: string;
  label: string;
  object?: string;
  world?: WorldId;
  ikut?: Ikut;
  /** Arah hadap saat ikut kegiatan. */
  ke?: { x: number; z: number };
}

function dropSprites(root: THREE.Object3D) {
  root.traverse((o) => {
    if (!(o as THREE.Sprite).isSprite) return;
    const mat = (o as THREE.Sprite).material;
    mat.map?.dispose();
    mat.dispose();
  });
}

export class Stage {
  readonly scene: SceneId;
  readonly collision = new CollisionWorld();
  view: WorldView | null = null;
  points: QuestionPoints | null = null;
  bus: Bus | null = null;
  /** Kota Hidup: lalu lintas, warga, pedagang, lubang dimensi, kendaraan parkir (hanya Dunia Kota). */
  living: LivingCity | null = null;
  /** Langit, cuaca, partikel, makhluk hidup (lobi & empat dunia). */
  ambience: Ambience | null = null;
  /** Tempat istimewa yang belum ditemukan (Jurnal Penjelajah). */
  discoveries: DiscoveryMarkers | null = null;
  half = 50;
  spawn = { x: 0, y: 0.2, z: 0 };
  private extras = new THREE.Group();
  private portalDiscs: { mesh: THREE.Mesh; world: WorldId; x: number; z: number }[] = [];
  private lifts: { id: string; label: string; x: number; y: number; z: number }[] = [];
  private rak: { id: string; label: string; x: number; y: number; z: number; boxIndex: number } | null = null;
  private rakOpenUntil = 0;
  enabledWorlds: WorldId[] = ['kota'];

  constructor(
    private engine: Engine,
    scene: SceneId,
  ) {
    this.scene = scene;
    engine.scene.add(this.extras);
    setVehicleTheme(scene);
    if (scene === 'lobi') this.loadLobby();
    else if (scene === 'podium') this.loadPodium();
    else this.loadWorld(scene);
    this.applyQuality();
  }

  applyQuality() {
    if (!this.view) return;
    const p = this.engine.profile;
    this.view.viewDistance = p.viewDistance;
    this.view.lodDistance = p.lodDistance;
    this.view.setDensity(p.particles, p.level === 'tinggi' ? 45 : p.level === 'sedang' ? 22 : 8);
    this.view.setShadows(p.shadows);
    this.living?.applyQuality(p);
    if (this.scene !== 'podium' && this.ambience?.level !== p.level) {
      const { forced, under } = this.ambience ?? { forced: null, under: false };
      this.ambience?.dispose();
      this.ambience = new Ambience(this.engine, this.scene, this.collision, isWorldId(this.scene) ? WORLD_ENV[this.scene].half : this.half, p.level);
      this.ambience.forced = forced;
      this.ambience.under = under;
    }
  }

  private loadLobby() {
    const l = buildLobby();
    this.half = l.half;
    this.spawn = l.spawnPoint;
    this.view = new WorldView({ boxes: l.boxes, discs: l.discs, signs: l.signs, trees: l.trees, lamps: [] }, this.engine.scene, this.scene);
    this.collision.addBoxes(l.boxes);
    this.collision.addDiscs(l.discs);
    for (const p of l.portals) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(3, 32), new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
      disc.position.set(p.x, 3.7, p.z);
      this.extras.add(disc);
      const info = WORLDS.find((w) => w.id === p.world)!;
      const label = makeLabelSprite(info.nama.toUpperCase(), { border: '#' + p.color.toString(16).padStart(6, '0'), scale: 0.016 });
      label.position.set(p.x, 10.6, p.z);
      this.extras.add(label);
      this.portalDiscs.push({ mesh: disc, world: p.world, x: p.x, z: p.z });
    }
    // Maskot Edo 3D: robot kubus dengan layar wajah
    const edo = new THREE.Group();
    const parts = new Parts();
    const b = (w: number, h: number, d: number, c: number, x: number, y: number, z: number, basic = false) => parts.box(w, h, d, c, basic ? 'lampu' : 'kilap', x, y, z);
    b(1.6, 1.6, 1.6, 0x3ba7ff, 0, 1.6, 0);
    b(1.2, 0.8, 0.05, 0x1e2a4a, 0, 1.75, 0.82);
    b(0.18, 0.3, 0.02, 0x5cf2c8, -0.26, 1.85, 0.86, true);
    b(0.18, 0.3, 0.02, 0x5cf2c8, 0.26, 1.85, 0.86, true);
    b(0.4, 0.08, 0.02, 0x5cf2c8, 0, 1.55, 0.86, true);
    b(0.1, 0.5, 0.1, 0x1e2a4a, 0, 2.65, 0);
    b(0.3, 0.3, 0.3, 0xffc93c, 0, 2.95, 0, true);
    b(1, 0.8, 1, 0x1e2a4a, 0, 0.4, 0);
    for (const s of [-1, 1]) parts.cyl(0.2, 0.14, 0xdfe6f0, 'krom', s * 0.84, 1.6, 0, 'x').box(0.26, 0.7, 0.3, 0x3ba7ff, 'kilap', s * 1.02, 1.3, 0.05, -0.2);
    const edoMesh = new THREE.Mesh(parts.build().solid!, toyMaterial());
    edoMesh.castShadow = edoMesh.receiveShadow = true;
    edo.add(edoMesh, blobShadow(1.3));
    edo.position.set(l.edo.x, 0, l.edo.z);
    edo.rotation.y = -0.4;
    edo.userData.edo = true;
    const say = makeLabelSprite('Halo! Aku Edo. Tunggu gurumu mulai, ya!', { border: '#3BA7FF', scale: 0.009 });
    say.position.y = 3.6;
    edo.add(say);
    this.extras.add(edo);
    // Pak Fahmi menyambut siswa di seberang Edo (hanya hiasan, tidak menghalangi jalan)
    this.guru = new AvatarMesh({ karakter: PAK_FAHMI, kulit: 1 });
    this.guru.root.position.set(l.edo.x + 2.6, 0, l.edo.z + 0.4);
    this.guru.emote = 0;
    const nama = makeLabelSprite('Pak Fahmi · Selamat belajar!', { bg: '#1E2A4A', fg: '#FFFFFF', border: '#FFC93C', scale: 0.0085 });
    nama.position.y = 2.6;
    this.guru.root.add(nama);
    this.engine.scene.add(this.guru.root);
    this.collision.add({ id: -2, x0: l.edo.x - 0.8, x1: l.edo.x + 0.8, y0: 0, y1: 2.4, z0: l.edo.z - 0.8, z1: l.edo.z + 0.8 });
  }

  private guru: AvatarMesh | null = null;
  private hiasan: Hiasan | null = null;

  /** Kepala pemain di bawah air: langit, kabut, dan makhluk berganti ke suasana bawah laut. */
  setUnderwater(under: boolean) {
    if (this.ambience) this.ambience.under = under;
  }

  /** Paksa jam dunia 0..1 (pratinjau & uji); null = jam server. */
  setHour(h: number | null) {
    if (this.ambience) this.ambience.forced = h;
    if (this.living) this.living.warga.paksaJam = h;
  }

  /** Tandai portal yang dibuka guru (lainnya redup). */
  setEnabledWorlds(worlds: WorldId[]) {
    this.enabledWorlds = worlds;
    this.living?.rifts.setOpen(worlds);
    for (const p of this.portalDiscs) {
      const on = worlds.includes(p.world) && !!WORLDS.find((w) => w.id === p.world)?.tersedia;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = on ? 0.6 : 0.18;
    }
  }

  /** Muat salah satu dari empat dunia (Kota, Hutan, Laut, Luar Angkasa) dari layout bersama. */
  private loadWorld(w: WorldId) {
    const k = worldLayout(w);
    const env = WORLD_ENV[w];
    this.half = env.mapHalf;
    this.spawn = k.spawnPoint;
    this.engine.scene.background = new THREE.Color(env.sky);
    (this.engine.scene.fog as THREE.FogExp2 | null)?.color.setHex(env.fog);
    this.view = new WorldView({ boxes: k.boxes, discs: k.discs, signs: k.signs, trees: k.trees, lamps: k.lamps }, this.engine.scene, w);
    this.collision.addBoxes(k.boxes);
    this.collision.addDiscs(k.discs);
    this.collision.water = k.water;
    this.points = new QuestionPoints(this.engine.scene);
    if (w === 'kota') this.bus = new Bus(this.engine.scene);
    this.living = new LivingCity(this.engine.scene, k.living, w, this.collision);
    // Kendaraan parkir bawaan (mode kelas: diganti status dari server begitu masuk)
    this.living.parked.setStates(k.living.vehicles.map((v) => ({ id: v.id, kind: v.kind, x: v.x, y: v.y, z: v.z, heading: v.heading, color: v.color, driver: null })));
    this.hiasan = new Hiasan(this.engine.scene, w);
    this.discoveries = new DiscoveryMarkers(this.engine.scene, w, this.collision);
    this.lifts = k.lifts.map((l) => ({ id: l.id, label: l.label, x: l.x, y: l.y, z: l.z }));
    for (const l of k.lifts) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 1.6), new THREE.MeshBasicMaterial({ color: l.locked ? 0x8b5cf6 : 0x5cf2c8 }));
      pad.position.set(l.x, l.y + 0.05, l.z);
      this.extras.add(pad);
    }
    const r = k.interactables.find((i) => i.kind === 'rak');
    if (r) this.rak = { id: r.id, label: r.label, x: r.x, y: r.y, z: r.z, boxIndex: r.boxIndex };
  }

  private loadPodium() {
    const p = buildPodium();
    this.half = 40;
    this.spawn = { x: p.audience.x, y: 0.2, z: p.audience.z + 4 };
    this.view = new WorldView({ boxes: p.boxes, discs: p.discs, signs: p.signs, trees: [], lamps: [] }, this.engine.scene, this.scene);
    this.collision.addBoxes(p.boxes);
  }

  /**
   * Avatar juara di podium (karakter asli pilihan siswa): 1 tengah (tertinggi), 2 kiri, 3 kanan.
   * Dibuat tersembunyi; PodiumShow memunculkan & menaikkan satu per satu sesuai linimasa acara.
   */
  podiumAvatars: { rank: number; av: AvatarMesh; anim: number; slot: { x: number; y: number; z: number }; label: THREE.Object3D; trophy: THREE.Object3D }[] = [];
  /** Karakter juara di panggung (untuk uji otomatis). */
  podiumShown: { rank: number; nama: string; karakter: number }[] = [];
  showWinners(top3: PodiumEntry[], hidden = false) {
    this.podiumShown = top3.map((e) => ({ rank: e.rank, nama: e.nama, karakter: e.avatar.karakter }));
    for (const a of this.podiumAvatars) a.av.dispose();
    this.podiumAvatars = [];
    const layout = buildPodium();
    for (const e of top3) {
      const slot = layout.slots.find((s) => s.rank === e.rank);
      if (!slot) continue;
      const av = new AvatarMesh(e.avatar);
      av.root.position.set(slot.x, slot.y, slot.z);
      av.root.rotation.y = 0; // menghadap penonton (+Z)
      av.root.visible = !hidden;
      av.emote = 1;
      const trophy = new THREE.Group();
      const gold = new THREE.MeshBasicMaterial({ color: e.rank === 1 ? 0xffc93c : e.rank === 2 ? 0xc9d3e0 : 0xd98c4a });
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.12, 0.45, 16), gold);
      cup.position.y = 0.42;
      const kaki = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.18, 10), gold);
      kaki.position.y = 0.13;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.32), gold);
      const gagang = [-1, 1].map((s) => {
        const g = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 8, 16), gold);
        g.position.set(s * 0.29, 0.44, 0);
        return g;
      });
      trophy.add(cup, kaki, base, ...gagang);
      trophy.position.set(0.55, 1.2, 0.3);
      av.root.add(trophy);
      const label = makeLabelSprite(`Juara ${e.rank} · ${e.nama} · ${e.poin} poin`, { bg: '#FFFFFF', border: e.rank === 1 ? '#FFC93C' : e.rank === 2 ? '#C9D3E0' : '#D98C4A', scale: 0.012 });
      label.position.y = 3;
      av.root.add(label);
      this.engine.scene.add(av.root);
      this.podiumAvatars.push({ rank: e.rank, av, anim: 0, slot: { ...slot }, label, trophy });
    }
  }

  /** Pedagang didahulukan, kecuali siswa berdiri jelas lebih dekat (≥ 0,5 m) ke bintang soal di sebelahnya. */
  vendorFirst(vendorId: string, x: number, y: number, z: number): boolean {
    const pt = this.points?.nearest(x, y, z, 3.2);
    const v = this.living?.layout.vendors.find((q) => q.id === vendorId);
    return !pt || !v || Math.hypot(v.x - x, v.z - z) <= Math.hypot(pt.x - x, pt.z - z) + 0.5;
  }

  /** Objek interaktif terdekat (soal, lift, rak, bus, portal). */
  nearestPrompt(x: number, y: number, z: number): Prompt | null {
    if (this.scene === 'lobi') {
      for (const p of this.portalDiscs) {
        if (Math.hypot(p.x - x, p.z - z) < 4.5) {
          const info = WORLDS.find((w) => w.id === p.world)!;
          return { kind: 'portal', id: p.world, world: p.world, label: `Masuk ${info.nama}` };
        }
      }
      return null;
    }
    if (this.points) {
      const pt = this.points.nearest(x, y, z, 3.2);
      if (pt) return { kind: 'soal', id: pt.id, label: actionLabel(pt.object), object: objectName(pt.object) };
    }
    for (const l of this.lifts) if (Math.hypot(l.x - x, l.z - z) < 2 && Math.abs(l.y - y) < 2.5) return { kind: 'lift', id: l.id, label: l.label };
    if (this.rak && Math.hypot(this.rak.x - x, this.rak.z - z) < 3 && Math.abs(this.rak.y - y) < 3) return { kind: 'rak', id: this.rak.id, label: this.rak.label };
    if (this.bus && Math.hypot(this.bus.x - x, this.bus.z - z) < 5.5) return { kind: 'bus', id: 'bus', label: 'Naik Bus' };
    const giat = this.living?.warga.dekat(x, y, z);
    if (giat) return { kind: 'kegiatan', id: giat.id, label: giat.ikut.label, ikut: giat.ikut, ke: { x: giat.x, z: giat.z } };
    return null;
  }

  /** Geser rak rahasia perpustakaan selama 15 detik (hanya di perangkat ini). */
  openRak(now: number) {
    if (!this.rak || !this.view) return;
    this.collision.disabled.add(this.rak.boxIndex);
    this.view.hiddenBoxes.add(this.rak.boxIndex);
    this.view.refreshAt(this.rak.x, this.rak.z);
    this.rakOpenUntil = now + 15;
  }

  setPoints(list: ActivePoint[], done?: string[]) {
    // Mode Misi: warga yang memegang misi ikut diberi bintang (dunia 3D, peta mini, peta besar).
    // Mode lain: semua warga punya misi dan memasang tanda "!" sendiri.
    const misi = list.some((p) => p.misi);
    this.points?.setPoints(misi ? list : list.filter((p) => !p.id.startsWith('V')));
    if (this.living) {
      this.living.vendors.missions = misi ? new Set(list.filter((p) => p.id.startsWith('V')).map((p) => p.id)) : null;
      for (const p of list) if (p.id.startsWith('V') && p.done) this.living.vendors.done.add(p.id);
      for (const id of done ?? []) if (id.startsWith('V')) this.living.vendors.done.add(id);
    }
    if (done) this.points?.setDone(done);
  }

  update(dt: number, t: number, px: number, pz: number, serverNow: number, py = 0) {
    this.ambience?.update(dt, t, px, pz, serverNow);
    this.view?.update(px, pz, t);
    this.points?.animate(t);
    this.bus?.update(serverNow);
    this.living?.update(dt, t, px, py, pz, serverNow);
    for (const p of this.portalDiscs) p.mesh.rotation.z += dt * 0.8;
    this.extras.children.forEach((c) => {
      if (c.userData.edo) c.position.y = Math.sin(t * 2) * 0.12;
    });
    for (const a of this.podiumAvatars) a.av.update(dt, a.anim, 0);
    this.guru?.update(dt, ANIM.idle, 0);
    this.hiasan?.update(dt, t);
    if (this.rak && this.rakOpenUntil && t > this.rakOpenUntil) {
      this.rakOpenUntil = 0;
      this.collision.disabled.delete(this.rak.boxIndex);
      this.view?.hiddenBoxes.delete(this.rak.boxIndex);
      this.view?.refreshAt(this.rak.x, this.rak.z);
    }
  }

  dispose() {
    this.ambience?.dispose();
    this.discoveries?.dispose();
    this.view?.dispose();
    this.points?.dispose();
    this.bus?.dispose();
    this.living?.dispose();
    for (const a of this.podiumAvatars) a.av.dispose();
    if (this.guru) {
      dropSprites(this.guru.root);
      this.guru.dispose();
    }
    this.hiasan?.dispose();
    this.extras.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        if (!m.userData.blob) m.geometry.dispose();
        if (!(m.material as THREE.Material).userData.shared) (m.material as THREE.Material).dispose();
      }
      if ((o as THREE.Sprite).isSprite) {
        const mat = (o as THREE.Sprite).material;
        mat.map?.dispose();
        mat.dispose();
      }
    });
    this.extras.removeFromParent();
  }
}
