/**
 * Ikut kegiatan warga: karakter siswa memperagakan kegiatannya (terlihat teman sekelas), lalu dicatat di perangkat.
 * Tidak memberi poin: nilai tetap murni dari soal guru.
 */
import type { Stage } from './stage.js';
import type { LocalPlayer } from './localPlayer.js';
import type { Ikut } from './living/life/kegiatan.js';

const LAMA = 5;
export class IkutKegiatan {
  private kini: { id: string; ikut: Ikut; sisa: number; x: number; z: number } | null = null;
  readonly selesai = new Set<string>();

  constructor(private pakai: { emote(id: number): void; notify(teks: string, jenis: string): void; rayakan(): void }) {}

  get sedang() {
    return this.kini?.id ?? null;
  }

  mulai(stage: Stage, player: LocalPlayer, id: string, ikut: Ikut, ke?: { x: number; z: number }) {
    if (this.kini) return;
    this.kini = { id: `${stage.scene}/${id}`, ikut, sisa: LAMA, x: player.body.x, z: player.body.z };
    if (ke) player.ry = Math.atan2(ke.x - player.body.x, ke.z - player.body.z);
    player.avatar.emote = ikut.emote;
    this.pakai.emote(ikut.emote);
  }

  update(dt: number, player: LocalPlayer) {
    const k = this.kini;
    if (!k) return;
    k.sisa -= dt;
    const pergi = Math.hypot(player.body.x - k.x, player.body.z - k.z) > 1.2;
    if (!pergi && k.sisa > 0) return;
    this.kini = null;
    player.avatar.emote = -1;
    if (pergi) return;
    const baru = !this.selesai.has(k.id);
    this.selesai.add(k.id);
    this.pakai.notify(k.ikut.selesai + (baru ? ` Kegiatan ke-${this.selesai.size} hari ini.` : ''), 'sukses');
    this.pakai.rayakan();
  }

  batal(player: LocalPlayer | null) {
    if (this.kini && player) player.avatar.emote = -1;
    this.kini = null;
  }
}
