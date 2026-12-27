/**
 * Lubang Dimensi (Dimension Rift): pusaran energi biru-ungu berputar + partikel naik.
 * Deteksi masuk: pemain berjalan ke pusat portal (≤ 1,6 m). Portal "dipersenjatai" lagi hanya setelah
 * pemain menjauh ≥ 4 m dari semua portal → tidak ada teleport berulang tanpa sengaja.
 */
import * as THREE from 'three';
import { WORLD_COLORS, type MisiSisa, type Rift, type WorldId } from '@eduverse/shared';
import { makeLabelSprite } from '../../engine/signs.js';

function swirlTexture(): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.18, '#c4b5fd');
  grad.addColorStop(0.5, '#6d28d9');
  grad.addColorStop(0.8, '#1d4ed8');
  grad.addColorStop(1, 'rgba(29,78,216,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  g.translate(S / 2, S / 2);
  for (let arm = 0; arm < 4; arm++) {
    g.beginPath();
    for (let t = 0; t < 1; t += 0.01) {
      const a = arm * (Math.PI / 2) + t * 5.5;
      const r = t * S * 0.48;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (t === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.strokeStyle = arm % 2 ? 'rgba(125,211,252,0.9)' : 'rgba(232,121,249,0.85)';
    g.lineWidth = 10;
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Pemandangan dunia tujuan di dalam pusaran (gedung, pohon, ombak, planet) supaya anak tahu mau ke mana. */
function pemandangan(w: WorldId): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const isi = (warna: string, gambar: (p: Path2D) => void) => {
    const p = new Path2D();
    gambar(p);
    g.fillStyle = warna;
    g.fill(p);
  };
  const langit: Record<WorldId, [string, string]> = { kota: ['#6cc4ff', '#ffe3b3'], hutan: ['#8fe3c0', '#f4ffd0'], laut: ['#7fdcff', '#e8fbff'], angkasa: ['#0d1238', '#4b2a8f'] };
  const gr = g.createLinearGradient(0, 0, 0, S);
  gr.addColorStop(0, langit[w][0]);
  gr.addColorStop(0.7, langit[w][1]);
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  if (w === 'kota') {
    [[30, 90, '#ff8a3d'], [72, 130, '#3ba7ff'], [118, 170, '#8b5cf6'], [164, 120, '#ffc93c'], [204, 88, '#2fbf71']].forEach(([x, t, warna]) => {
      isi(warna as string, (p) => p.roundRect(x as number, S - 40 - (t as number), 36, t as number, 6));
      isi('#ffffffcc', (p) => { for (let y = S - 30 - (t as number); y < S - 60; y += 22) p.rect((x as number) + 7, y, 8, 11), p.rect((x as number) + 21, y, 8, 11); });
    });
    isi('#7ccb6b', (p) => p.rect(0, S - 42, S, 42));
  } else if (w === 'hutan') {
    for (const [x, k, warna] of [[60, 1.1, '#1d8a4c'], [196, 1.2, '#1d8a4c'], [128, 1.5, '#2fbf71'], [20, 0.8, '#43c97f'], [236, 0.8, '#43c97f']] as const) {
      isi('#7a4e2d', (p) => p.rect(x - 7, S - 90, 14, 60));
      isi(warna, (p) => { for (let i = 0; i < 3; i++) { const y = S - 66 - i * 34 * k; const r = (52 - i * 12) * k; p.moveTo(x - r, y); p.lineTo(x + r, y); p.lineTo(x, y - 56 * k); p.closePath(); } });
    }
    isi('#5aa04a', (p) => p.rect(0, S - 36, S, 36));
  } else if (w === 'laut') {
    isi('#ffd45c', (p) => p.arc(186, 66, 26, 0, 7));
    ['#37b6e6', '#1f93cf', '#146fa8'].forEach((warna, i) => isi(warna, (p) => { const y = 130 + i * 38; p.moveTo(0, S); p.lineTo(0, y); for (let x = 0; x <= S; x += 8) p.lineTo(x, y + Math.sin(x / 20 + i * 2) * 9); p.lineTo(S, S); p.closePath(); }));
    isi('#ffffff', (p) => { p.moveTo(104, 62); p.lineTo(104, 118); p.lineTo(150, 118); p.closePath(); });
    isi('#e74c3c', (p) => { p.moveTo(72, 124); p.lineTo(160, 124); p.lineTo(142, 148); p.lineTo(90, 148); p.closePath(); });
  } else {
    isi('#ffffff', (p) => { for (let i = 0; i < 46; i++) { const x = (i * 97) % S; const y = (i * 61) % S; p.moveTo(x, y); p.arc(x, y, 1 + (i % 3), 0, 7); } });
    isi('#ffb14a', (p) => p.arc(140, 140, 46, 0, 7));
    g.strokeStyle = '#ffe6a8';
    g.lineWidth = 11;
    g.beginPath();
    g.ellipse(140, 140, 82, 20, -0.35, 0, 7);
    g.stroke();
    isi('#5cc8ff', (p) => p.arc(56, 70, 20, 0, 7));
  }
  // tepi melingkar memudar supaya menyatu dengan pusaran
  g.globalCompositeOperation = 'destination-in';
  const tepi = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S / 2);
  tepi.addColorStop(0, '#000');
  tepi.addColorStop(0.75, 'rgba(0,0,0,.95)');
  tepi.addColorStop(1, 'rgba(0,0,0,0.15)');
  g.fillStyle = tepi;
  g.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface RiftView {
  rift: Rift;
  group: THREE.Group;
  disc: THREE.Mesh;
  disc2: THREE.Mesh;
  ring: THREE.Mesh;
  particles: THREE.Points;
  speeds: Float32Array;
  /** Lubang antardunia: bahan yang diredupkan bila dunia belum dibuka, dan label berisi jumlah misi. */
  antar?: { pemandangan: THREE.MeshBasicMaterial; teks: string; label: THREE.Sprite; terbuka: boolean };
}

export class RiftSystem {
  readonly root = new THREE.Group();
  private views: RiftView[] = [];
  private tex = swirlTexture();
  private pusaranTipis = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  private armed = true;
  private cooldownUntil = 0;
  particleScale = 1;

  constructor(scene: THREE.Scene, rifts: Rift[], private nameOf: (id: string) => string) {
    scene.add(this.root);
    const discMat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x8b5cf6 });
    const ptsMat = new THREE.PointsMaterial({ color: 0xa5f3fc, size: 0.22, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const r of rifts) {
      const g = new THREE.Group();
      g.position.set(r.x, r.y, r.z);
      g.rotation.y = r.ry;
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1.9, 40), discMat);
      disc.position.y = 2.3;
      const disc2 = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40), discMat);
      disc2.position.y = 2.3;
      disc2.position.z = 0.05;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.2, 8, 40), ringMat);
      ring.position.y = 2.3;
      let antar: RiftView['antar'];
      if (r.world) {
        // Lebih besar dari lubang biasa, bingkai berwarna dunia tujuan, dan pemandangannya terlihat dari jauh
        const pem = new THREE.MeshBasicMaterial({ map: pemandangan(r.world), transparent: true, side: THREE.DoubleSide, depthWrite: false });
        const layar = new THREE.Mesh(new THREE.CircleGeometry(1.98, 40), pem);
        layar.position.set(0, 2.3, -0.05);
        ring.material = new THREE.MeshBasicMaterial({ color: WORLD_COLORS[r.world] });
        disc.material = disc2.material = this.pusaranTipis;
        disc.renderOrder = disc2.renderOrder = 2;
        layar.renderOrder = 1;
        g.scale.setScalar(1.5);
        g.add(layar);
        antar = { pemandangan: pem, teks: '', label: new THREE.Sprite(), terbuka: true };
      }
      const n = 60;
      const pos = new Float32Array(n * 3);
      const speeds = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const rr = 0.5 + Math.random() * 1.8;
        pos[i * 3] = Math.cos(a) * rr;
        pos[i * 3 + 1] = Math.random() * 4.5;
        pos[i * 3 + 2] = Math.sin(a) * rr * 0.4;
        speeds[i] = 0.6 + Math.random() * 1.4;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const particles = new THREE.Points(geo, ptsMat);
      g.add(disc, disc2, ring, particles);
      const view: RiftView = { rift: r, group: g, disc, disc2, ring, particles, speeds, ...(antar ? { antar } : {}) };
      if (!antar) {
        const label = makeLabelSprite(`Lubang Dimensi → ${this.nameOf(r.to)}`, { bg: '#1E1B4B', fg: '#FFFFFF', border: '#8B5CF6', scale: 0.011 });
        label.position.y = 5.1;
        g.add(label);
      }
      this.root.add(g);
      this.views.push(view);
    }
    this.tulis();
  }

  private open: WorldId[] | null = null;
  private sisa: MisiSisa | undefined;
  /** Dunia yang dibuka guru; lubang ke dunia lain diredupkan. */
  setOpen(worlds: WorldId[]) {
    this.open = worlds;
    this.tulis();
  }
  /** Mode Misi: jumlah misi yang menunggu di tiap dunia, ditulis di atas lubangnya. */
  setSisa(sisa: MisiSisa | undefined) {
    this.sisa = sisa;
    this.tulis();
  }

  private tulis() {
    for (const v of this.views) {
      const a = v.antar;
      const w = v.rift.world;
      if (!a || !w) continue;
      a.terbuka = !this.open || this.open.includes(w);
      const n = this.sisa?.[w] ?? 0;
      const teks = !a.terbuka ? `${v.rift.nama} · belum dibuka` : n ? `${v.rift.nama} · ${n} misi` : v.rift.nama;
      if (teks === a.teks) continue;
      a.teks = teks;
      a.pemandangan.opacity = a.terbuka ? 1 : 0.3;
      a.label.removeFromParent();
      a.label.material.map?.dispose();
      a.label.material.dispose();
      a.label = makeLabelSprite(teks, { bg: '#1E1B4B', fg: '#FFFFFF', border: WORLD_COLORS[w], scale: 0.0115 });
      a.label.position.y = 5.05;
      v.group.add(a.label);
    }
  }

  /** Portal terdekat yang sedang dimasuki pemain (atau null). */
  check(x: number, y: number, z: number, now: number): Rift | null {
    let nearest = Infinity;
    let hit: Rift | null = null;
    for (const v of this.views) {
      const r = v.rift;
      const d = Math.hypot(r.x - x, r.z - z);
      if (Math.abs(r.y - y) < 3) {
        nearest = Math.min(nearest, d);
        if (d < (r.world ? 2.2 : 1.6)) hit = r;
      }
    }
    if (nearest > 4) this.armed = true;
    if (!hit || !this.armed || now < this.cooldownUntil) return null;
    this.armed = false;
    this.cooldownUntil = now + 2.5;
    return hit;
  }

  /** Dipanggil setelah teleport: portal di tujuan tidak langsung memicu lagi. */
  disarm(now: number) {
    this.armed = false;
    this.cooldownUntil = now + 2.5;
  }

  /** Portal dalam jarak tertentu (untuk prompt "Masuk lubang dimensi"). */
  near(x: number, y: number, z: number, r = 3.5): Rift | null {
    for (const v of this.views) if (Math.hypot(v.rift.x - x, v.rift.z - z) < r && Math.abs(v.rift.y - y) < 3) return v.rift;
    return null;
  }

  update(dt: number, px: number, pz: number) {
    for (const v of this.views) {
      const far = Math.hypot(v.rift.x - px, v.rift.z - pz) > 260;
      v.group.visible = !far;
      if (far) continue;
      v.disc.rotation.z += dt * 2.2;
      v.disc2.rotation.z -= dt * 3.1;
      v.ring.rotation.z += dt * 0.6;
      const s = 1 + Math.sin(performance.now() / 300 + v.rift.x) * 0.04;
      v.disc.scale.setScalar(s);
      const pos = v.particles.geometry.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      const n = Math.max(8, Math.floor((arr.length / 3) * this.particleScale));
      v.particles.geometry.setDrawRange(0, n);
      for (let i = 0; i < n; i++) {
        arr[i * 3 + 1]! += v.speeds[i]! * dt;
        if (arr[i * 3 + 1]! > 4.6) arr[i * 3 + 1] = 0;
      }
      pos.needsUpdate = true;
    }
  }

  dispose() {
    this.tex.dispose();
    this.pusaranTipis.dispose();
    for (const v of this.views) v.antar?.pemandangan.map?.dispose();
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh || (o as THREE.Points).isPoints) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
      if ((o as THREE.Sprite).isSprite) {
        const mat = (o as THREE.Sprite).material;
        mat.map?.dispose();
        mat.dispose();
      }
    });
    this.root.removeFromParent();
  }
}
