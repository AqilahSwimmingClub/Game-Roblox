/**
 * Kehidupan Warga: memilih adegan kegiatan yang sesuai jam & dekat dengan siswa, menggambarnya, memunculkan obrolan,
 * dan menawarkan "Ikut …" agar siswa bisa ikut serta. Hanya hiasan & kegiatan: tidak menyentuh nilai siswa.
 */
import * as THREE from 'three';
import { worldLayout, riftExit, type WorldId } from '@eduverse/shared';
import type { CollisionWorld, Aabb } from '../../../engine/collision.js';
import { makeLabelSprite } from '../../../engine/signs.js';
import type { QualityLevel } from '../../../engine/quality.js';
import { DAY_MS } from '../../ambience/sky.js';
import { Panggung } from './panggung.js';
import { pembeli, type Adegan, type Tempat } from './adegan.js';
import { KEGIATAN, type Ikut, type Kegiatan } from './kegiatan.js';

interface Hidup {
  k: Kegiatan;
  x: number;
  y: number;
  z: number;
  ry: number;
  adegan: Adegan | null;
  /** 0..1 muncul/menghilang halus. */
  tampil: number;
  papan: THREE.Sprite | null;
  ucap: THREE.Sprite | null;
  pembicara: number;
  ucapSampai: number;
  ucapLagi: number;
  kataKe: number;
}

const acak = (id: string) => {
  let s = [...id].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7);
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};
const BATAS: Record<QualityLevel, { orang: number; jarak: number; ucap: number }> = {
  rendah: { orang: 26, jarak: 48, ucap: 1 },
  sedang: { orang: 46, jarak: 72, ucap: 2 },
  tinggi: { orang: 84, jarak: 105, ucap: 3 },
};

function hapus(s: THREE.Sprite | null) {
  if (!s) return;
  s.removeFromParent();
  s.material.map?.dispose();
  s.material.dispose();
}

export class KehidupanWarga {
  readonly root = new THREE.Group();
  private panggung: Panggung;
  private daftar: Hidup[] = [];
  private batas = BATAS.sedang;
  private lingkaran: THREE.Mesh;
  private jeda = 0;
  /** Paksa jam 0..1 (pratinjau & uji). */
  paksaJam: number | null = null;

  constructor(
    scene: THREE.Scene,
    private world: WorldId,
    private collision: CollisionWorld,
  ) {
    scene.add(this.root);
    this.panggung = new Panggung(scene);
    this.lingkaran = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2fd67f, transparent: true, opacity: 0.8, depthWrite: false }));
    this.lingkaran.visible = false;
    this.root.add(this.lingkaran);
    const L = worldLayout(world);
    const hindari: [number, number, number][] = [
      [L.spawnPoint.x, L.spawnPoint.z, 3.5],
      ...L.living.rifts.flatMap((r) => [[r.x, r.z, 4], [riftExit(r).x, riftExit(r).z, 2]] as [number, number, number][]),
      ...L.living.vendors.map((v) => [v.x, v.z, 3.2] as [number, number, number]),
      ...L.living.vehicles.map((v) => [v.x, v.z, 2.4] as [number, number, number]),
      ...L.living.jetpacks.map((v) => [v.x, v.z, 2] as [number, number, number]),
      ...L.spawns.filter((s) => !s.hidden).map((s) => [s.x, s.z, 0.8] as [number, number, number]),
    ];
    const terpakai: { x: number; z: number; r: number; jam: [number, number][] }[] = [];
    for (const k of KEGIATAN[world]) {
      const jam = k.jam ?? [[0, 1]];
      const p = k.r ? this.cari(k, hindari, terpakai.filter((q) => q.jam.some((a) => jam.some((b) => a[0] < b[1] && b[0] < a[1])))) : { x: k.x, z: k.z };
      if (!p) continue; // tidak ada tanah kosong: lebih baik tidak ada daripada menembus gedung
      if (k.r) terpakai.push({ ...p, r: k.r, jam });
      this.tambah(k, p.x, p.z);
    }
    // pembeli yang datang silih berganti ke setiap pedagang
    for (const v of L.living.vendors) {
      if (v.stall === 'none' || !v.items.length) continue;
      const f = (lx: number, lz: number) => [v.x + lx * Math.cos(v.ry) + lz * Math.sin(v.ry), v.z - lx * Math.sin(v.ry) + lz * Math.cos(v.ry)] as const;
      for (const sisi of [1, -1]) {
        const jalur = [f(sisi * 1.35, 2.9), f(sisi * 3.5, 6), f(sisi * 9, 8.5), f(sisi * 4, 9)];
        if (!jalur.every(([x, z], i) => this.lowong(x, z, 0.5, v.y) && this.lurus(x, z, jalur[(i + 1) % 4]![0], jalur[(i + 1) % 4]![1], v.y))) continue;
        this.tambah({ id: `beli-${v.id}${sisi}`, x: v.x, z: v.z, y: v.y, ry: v.ry, r: 0, buat: pembeli(sisi > 0 ? 3 : 2, sisi, world === 'kota' ? [{}, { anak: true }, {}] : [{}]), kata: [`Beli satu ya, ${v.nama.split(' ').slice(0, 2).join(' ')}!`, 'Berapa semuanya?', 'Terima kasih, kembaliannya pas.'] }, v.x, v.z);
      }
    }
  }

  private tambah(k: Kegiatan, x: number, z: number) {
    this.daftar.push({ k, x, y: k.y ?? 0, z, ry: k.ry ?? 0, adegan: null, tampil: 0, papan: null, ucap: null, pembicara: 0, ucapSampai: 0, ucapLagi: 0, kataKe: this.daftar.length });
  }

  private buf: Aabb[] = [];
  /** Ada tanah pijakan setinggi y dan tidak ada tembok/air di sekitar titik ini. */
  private lowong(x: number, z: number, r: number, y: number): boolean {
    let tanah = false;
    for (const a of this.collision.query(x - r, x + r, z - r, z + r, this.buf)) {
      if (a.x1 <= x - r || a.x0 >= x + r || a.z1 <= z - r || a.z0 >= z + r) continue;
      if (a.y1 > y + 0.35 && a.y0 < y + 2.2) return false;
      if (Math.abs(a.y1 - y) < 0.3 && a.x0 <= x && a.x1 >= x && a.z0 <= z && a.z1 >= z) tanah = true;
    }
    return tanah;
  }
  private lurus(x0: number, z0: number, x1: number, z1: number, y: number) {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.5);
    for (let i = 1; i < n; i++) if (!this.lowong(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, 0.4, y)) return false;
    return true;
  }
  private cari(k: Kegiatan, hindari: [number, number, number][], terpakai: { x: number; z: number; r: number }[]): { x: number; z: number } | null {
    const y = k.y ?? 0;
    const cukup = (x: number, z: number) => {
      if (hindari.some(([hx, hz, hr]) => Math.hypot(hx - x, hz - z) < hr + k.r)) return false;
      if (terpakai.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + k.r + 1)) return false;
      for (let rr = 0; rr <= k.r; rr += 1.5) for (let a = 0; a < 6.2; a += rr ? Math.max(0.35, 1.6 / rr) : 7) if (!this.lowong(x + Math.cos(a) * rr, z + Math.sin(a) * rr, 0.8, y)) return false;
      return true;
    };
    for (let d = 0; d <= 34; d += 2) for (let i = 0; i < (d ? Math.ceil(d * 2.2) : 1); i++) {
      const a = (i / Math.ceil(d * 2.2 || 1)) * Math.PI * 2;
      const x = k.x + Math.cos(a) * d;
      const z = k.z + Math.sin(a) * d;
      if (cukup(x, z)) return { x, z };
    }
    return null;
  }

  setQuality(level: QualityLevel) {
    this.batas = BATAS[level];
  }

  private titikIkut(h: Hidup, i: Ikut) {
    const s = Math.sin(h.ry);
    const c = Math.cos(h.ry);
    return { x: h.x + i.di[0] * c + i.di[1] * s, z: h.z - i.di[0] * s + i.di[1] * c };
  }

  /** Kegiatan yang bisa diikuti siswa di dekat posisi ini. */
  dekat(x: number, y: number, z: number, r = 2.6): { id: string; ikut: Ikut; x: number; z: number } | null {
    let best: { id: string; ikut: Ikut; x: number; z: number } | null = null;
    for (const h of this.daftar) {
      if (!h.k.ikut || h.tampil < 0.5 || Math.abs(h.y - y) > 2) continue;
      const p = this.titikIkut(h, h.k.ikut);
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < r) (r = d), (best = { id: h.k.id, ikut: h.k.ikut, x: h.x, z: h.z });
    }
    return best;
  }

  private aktif(k: Kegiatan, jam: number) {
    return !k.jam || k.jam.some(([a, b]) => jam >= a && jam < b);
  }

  private jarakTampil(h: Hidup, px: number, pz: number) {
    return Math.hypot(h.x - px, h.z - pz);
  }

  update(dt: number, t: number, px: number, py: number, pz: number, serverNow: number) {
    const jam = this.paksaJam ?? (serverNow % DAY_MS) / DAY_MS;
    dt = Math.min(dt, 0.1);
    this.jeda -= dt;
    if (this.jeda <= 0) {
      this.jeda = 0.5;
      // yang terdekat didahulukan sampai jatah orang untuk kualitas grafis ini habis
      let sisa = this.batas.orang;
      this.nyala.clear();
      for (const h of [...this.daftar].sort((a, b) => this.jarakTampil(a, px, pz) - this.jarakTampil(b, px, pz))) {
        if (this.jarakTampil(h, px, pz) > this.batas.jarak || !this.aktif(h.k, jam)) continue;
        h.adegan ??= h.k.buat({ x: h.x, y: h.y, z: h.z, ry: h.ry, r: acak(h.k.id), antariksa: this.world === 'angkasa' } satisfies Tempat);
        if (h.adegan.orang.length > sisa) continue;
        sisa -= h.adegan.orang.length;
        this.nyala.add(h);
      }
    }
    this.panggung.mulai();
    let berucap = 0;
    let dekatIkut: { x: number; y: number; z: number; d: number } | null = null;
    for (const h of this.daftar) {
      const on = this.nyala.has(h);
      h.tampil = Math.max(0, Math.min(1, h.tampil + (on ? dt : -dt) * 1.6));
      if (h.ucap && h.tampil > 0) berucap++;
      if (!h.tampil) {
        if (h.adegan) this.lepas(h);
        continue;
      }
      h.adegan!.gambar(this.panggung, t, dt, h.tampil);
      const d = this.jarakTampil(h, px, pz);
      if (h.k.ikut) {
        const p = this.titikIkut(h, h.k.ikut);
        const dp = Math.hypot(p.x - px, p.z - pz);
        if (dp < 16 && on && (!dekatIkut || dp < dekatIkut.d)) dekatIkut = { x: p.x, y: h.y, z: p.z, d: dp };
        if (dp < 16 && dp > 2.6 && on) {
          if (!h.papan) {
            h.papan = makeLabelSprite(h.k.ikut.label, { bg: '#2FBF71', fg: '#FFFFFF', border: '#FFFFFF', scale: 0.0085 });
            h.papan.position.set(p.x, h.y + 2.35, p.z);
            this.root.add(h.papan);
          }
        } else if (h.papan) {
          hapus(h.papan);
          h.papan = null;
        }
      }
      this.obrolan(h, t, d, Math.abs(h.y - py) < 8, () => berucap < this.batas.ucap, () => berucap++);
    }
    this.lingkaran.visible = !!dekatIkut;
    if (dekatIkut) {
      this.lingkaran.position.set(dekatIkut.x, dekatIkut.y + 0.09, dekatIkut.z);
      this.lingkaran.scale.setScalar(1 + Math.sin(t * 4) * 0.08);
    }
    this.panggung.selesai();
  }
  private nyala = new Set<Hidup>();

  /** Gelembung percakapan bergantian di atas salah satu warga. */
  private obrolan(h: Hidup, t: number, d: number, setinggi: boolean, boleh: () => boolean, mulai: () => void) {
    const o = h.adegan!.orang;
    if (h.ucap) {
      const w = o[h.pembicara % o.length]!;
      h.ucap.position.set(w.x, w.y + 2.25 * w.s + 0.55, w.z);
      if (t > h.ucapSampai || d > 30) {
        hapus(h.ucap);
        h.ucap = null;
        h.ucapLagi = t + 3 + Math.random() * 5;
      }
    } else if (d < 22 && setinggi && t > h.ucapLagi && h.tampil === 1 && o.length && boleh()) {
      mulai();
      h.pembicara = Math.floor(Math.random() * o.length);
      h.ucap = makeLabelSprite(h.k.kata[h.kataKe++ % h.k.kata.length]!, { bg: '#FFFFFF', border: '#CBD8EA', scale: 0.0075 });
      this.root.add(h.ucap);
      h.ucapSampai = t + 3.6;
    }
  }

  private lepas(h: Hidup) {
    hapus(h.papan);
    hapus(h.ucap);
    h.papan = h.ucap = null;
    h.adegan = null;
  }

  /** Ringkasan untuk uji otomatis. */
  snapshot() {
    return {
      terpasang: this.daftar.map((h) => ({ id: h.k.id, x: +h.x.toFixed(1), y: h.y, z: +h.z.toFixed(1), ...(h.k.ikut ? { ikut: this.titikIkut(h, h.k.ikut), label: h.k.ikut.label } : {}) })),
      hilang: KEGIATAN[this.world].filter((k) => !this.daftar.some((h) => h.k === k)).map((k) => k.id),
      aktif: this.daftar.filter((h) => h.tampil > 0).map((h) => h.k.id),
      orang: this.panggung.jumlah,
      ucapan: this.daftar.filter((h) => h.ucap).length,
    };
  }

  dispose() {
    for (const h of this.daftar) this.lepas(h);
    this.lingkaran.geometry.dispose();
    (this.lingkaran.material as THREE.Material).dispose();
    this.panggung.dispose();
    this.root.removeFromParent();
  }
}
