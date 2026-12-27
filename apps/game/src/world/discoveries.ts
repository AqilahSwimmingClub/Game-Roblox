/**
 * Jurnal Penjelajah: tempat istimewa di tiap dunia yang bisa ditemukan siswa. Menemukan = kartu fakta + stempel.
 * Tidak memberi poin (nilai tetap murni dari soal guru) dan hanya tersimpan di perangkat siswa.
 */
import * as THREE from 'three';
import type { WorldId } from '@eduverse/shared';
import type { CollisionWorld } from '../engine/collision.js';
import { DISCOVERIES, settle, type Discovery } from './discoveryList.js';
import { h, btn, ui } from '../ui/dom.js';
import { sfx } from './audio.js';

const KEY = 'eduverse.jurnal.';
export class Journal {
  found = new Set<string>();
  private key = KEY + 'tamu';
  /** Tablet dipakai bergantian: jurnal dipisah per siswa. */
  load(who: string) {
    this.key = KEY + who;
    try {
      this.found = new Set(JSON.parse(localStorage.getItem(this.key) ?? '[]') as string[]);
    } catch {
      this.found = new Set();
    }
  }
  add(world: WorldId, id: string) {
    this.found.add(`${world}/${id}`);
    try {
      localStorage.setItem(this.key, JSON.stringify([...this.found]));
    } catch {
      /* penyimpanan penuh/dimatikan: jurnal tetap berlaku sampai halaman ditutup */
    }
  }
  has(world: WorldId, id: string) {
    return this.found.has(`${world}/${id}`);
  }
  count(world: WorldId) {
    return DISCOVERIES[world].filter((x) => this.has(world, x.id)).length;
  }
}
export const journal = new Journal();

const starGeo = new THREE.OctahedronGeometry(0.5, 0);
const starMat = new THREE.MeshBasicMaterial({ color: 0xffd23f });
const beamGeo = new THREE.CylinderGeometry(0.22, 0.5, 26, 8, 1, true).translate(0, 13, 0);
const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe89a, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });

/** Penanda bintang emas + pilar cahaya untuk tempat yang belum ditemukan. */
export class DiscoveryMarkers {
  private root = new THREE.Group();
  private list: { def: Discovery; g: THREE.Group; star: THREE.Mesh; at: { x: number; y: number; z: number } }[] = [];
  onFound: ((d: Discovery, at: THREE.Vector3) => void) | null = null;

  constructor(
    parent: THREE.Object3D,
    readonly world: WorldId,
    collision: CollisionWorld,
  ) {
    parent.add(this.root);
    for (const def of DISCOVERIES[world]) {
      if (journal.has(world, def.id)) continue;
      const at = settle(collision, def);
      if (!at) continue;
      const g = new THREE.Group();
      const star = new THREE.Mesh(starGeo, starMat);
      g.add(star, new THREE.Mesh(beamGeo, beamMat));
      g.position.set(at.x, at.y, at.z);
      this.root.add(g);
      this.list.push({ def, g, star, at });
    }
  }

  update(t: number, x: number, y: number, z: number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const m = this.list[i]!;
      const dist = Math.hypot(m.at.x - x, m.at.z - z);
      m.g.visible = dist < 220;
      if (!m.g.visible) continue;
      m.star.rotation.y = t * 1.6;
      m.star.position.y = 1.5 + Math.sin(t * 2 + i) * 0.18;
      if (dist < 2.2 && Math.abs(m.at.y - y) < 2.6) {
        this.list.splice(i, 1);
        this.root.remove(m.g);
        journal.add(this.world, m.def.id);
        this.onFound?.(m.def, new THREE.Vector3(m.at.x, m.at.y + 1.5, m.at.z));
      }
    }
  }

  dispose() {
    this.root.removeFromParent();
    this.list = [];
  }
}

/** Kartu penemuan: tidak menghalangi kontrol, hilang sendiri. */
export function showDiscovery(world: WorldId, def: Discovery) {
  document.querySelector('.penemuan')?.remove();
  const n = journal.count(world);
  const all = DISCOVERIES[world].length;
  const el = h(
    'div',
    { class: 'panel penemuan', role: 'status' },
    h('div', { class: 'penemuan-judul' }, `Penemuan ${n}/${all}: ${def.nama}`),
    h('div', null, n === all ? `${def.fakta} Semua tempat di dunia ini sudah kamu temukan. Hebat!` : def.fakta),
  );
  ui.add(el);
  if (n === all) sfx.victory();
  else sfx.correct();
  setTimeout(() => el.remove(), 9000);
}

const NAMA: Record<WorldId, string> = { kota: 'Kota', hutan: 'Hutan', laut: 'Laut', angkasa: 'Luar Angkasa' };
export function showJournal(now: WorldId | null) {
  let tab: WorldId = now ?? 'kota';
  const list = h('div', { class: 'jurnal-isi' });
  const tabs = h('div', { class: 'jurnal-tab' });
  const draw = () => {
    tabs.replaceChildren(
      ...(Object.keys(NAMA) as WorldId[]).map((w) =>
        h('button', { type: 'button', class: `opt${w === tab ? ' pilih' : ''}`, onclick: () => ((tab = w), draw()) }, `${NAMA[w]} ${journal.count(w)}/${DISCOVERIES[w].length}`),
      ),
    );
    list.replaceChildren(
      ...DISCOVERIES[tab].map((x) => {
        const ok = journal.has(tab, x.id);
        return h('div', { class: `jurnal-baris${ok ? ' ok' : ''}` }, h('b', null, ok ? `★ ${x.nama}` : '☆ Belum ditemukan'), h('span', null, ok ? x.fakta : `Petunjuk: ${x.petunjuk}`));
      }),
    );
  };
  draw();
  const layer = h('div', { class: 'screen gelap', style: 'z-index:26' });
  layer.appendChild(
    h('div', { class: 'panel card col pop dialog-hud jurnal' }, h('h2', null, 'Jurnal Penjelajah'), h('div', { class: 'muted' }, 'Cari bintang emas bercahaya di setiap dunia.'), tabs, list, btn('Tutup', 'hijau lebar', () => layer.remove())),
  );
  ui.add(layer);
}
