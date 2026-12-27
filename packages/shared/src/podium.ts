/** Linimasa acara podium: dipakai HP siswa (adegan) dan Panel Guru (saat lagu juara mulai diputar). */
import type { PodiumEntry } from './protocol.js';

export type PodiumPhase = 'menunggu' | 'pembukaan' | 'juara3' | 'juara2' | 'crescendo' | 'juara1' | 'puncak' | 'selesai';
export interface PodiumEvent {
  at: number;
  phase: PodiumPhase;
  rank?: number;
}

/** Deterministik dari daftar juara (sama di semua perangkat). Detik relatif terhadap startAt. */
export function podiumTimeline(top3: Pick<PodiumEntry, 'rank'>[]): PodiumEvent[] {
  const ev: PodiumEvent[] = [{ at: 0, phase: 'pembukaan' }];
  let t = 5.5;
  for (const r of [3, 2]) {
    if (!top3.some((e) => e.rank === r)) continue;
    ev.push({ at: t, phase: r === 3 ? 'juara3' : 'juara2', rank: r });
    t += 6.5;
  }
  if (top3.some((e) => e.rank === 1)) {
    ev.push({ at: t, phase: 'crescendo' });
    t += 3.8;
    ev.push({ at: t, phase: 'juara1', rank: 1 });
    t += 7.5;
  }
  ev.push({ at: t, phase: 'puncak' });
  ev.push({ at: t + 26, phase: 'selesai' });
  return ev;
}
