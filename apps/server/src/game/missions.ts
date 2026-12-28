/**
 * Mode Misi: setiap soal sesi = tepat satu titik misi (15 soal = 15 titik) yang tersebar di dunia aktif.
 * Fungsi murni & deterministik: sesi yang sama selalu menghasilkan peta yang sama, jadi titik misi tidak
 * berpindah walau server dimulai ulang di tengah pelajaran.
 */
import { worldLayout, type SpawnMarker, type WorldId } from '@eduverse/shared';

export interface MissionQuestion {
  id: string;
  /** 'semua' atau dunia tertentu. */
  world: string;
}
export interface Mission {
  pointId: string;
  questionId: string;
  world: WorldId;
  spawn: SpawnMarker;
}

/** Acak berbenih (mulberry32) dari teks. */
function seeded(text: string) {
  let a = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) a = Math.imul(a ^ text.charCodeAt(i), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(list: T[], rnd: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Urutan titik sebuah dunia: bergiliran per wilayah, mulai dari wilayah terdekat dengan tempat masuk. */
function orderedSpawns(world: WorldId, rnd: () => number): SpawnMarker[] {
  const L = worldLayout(world);
  const vendors = new Set(L.living.vendors.map((v) => v.id));
  const jauh = (s: SpawnMarker) => Math.hypot(s.x - L.spawnPoint.x, s.z - L.spawnPoint.z);
  // Titik rahasia tidak dipakai (semua misi harus bisa ditemukan siswa); atap & tempat tinggi hanya cadangan.
  const usable = L.spawns.filter((s) => !s.hidden && (!s.always || vendors.has(s.id)));
  const easy = usable.filter((s) => s.y - L.spawnPoint.y <= 4);
  const high = usable.filter((s) => s.y - L.spawnPoint.y > 4);
  const rounds = (list: SpawnMarker[]) => {
    const zones = new Map<string, SpawnMarker[]>();
    for (const s of shuffle(list, rnd)) zones.set(s.zone, [...(zones.get(s.zone) ?? []), s]);
    const near = [...zones.values()].sort((a, b) => Math.min(...a.map(jauh)) - Math.min(...b.map(jauh)));
    const out: SpawnMarker[] = [];
    for (let i = 0; out.length < list.length; i++) for (const z of near) if (z[i]) out.push(z[i]!);
    return out;
  };
  return [...rounds(easy), ...rounds(high)];
}

/**
 * "Acak urutan soal": titik misinya sama untuk semua, tetapi soal di tiap titik ditukar per siswa (tetap di dunia yang sama).
 * Berbenih, jadi susunan seorang siswa tidak berubah setelah ia memuat ulang atau server dimulai ulang.
 */
export function acakMisi(seed: string, missions: Mission[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const world of new Set(missions.map((m) => m.world))) {
    const di = missions.filter((m) => m.world === world);
    const soal = shuffle(di.map((m) => m.questionId), seeded(`${seed}:${world}`));
    di.forEach((m, i) => out.set(m.pointId, soal[i]!));
  }
  return out;
}

export function planMissions(seed: string, questions: MissionQuestion[], worlds: WorldId[]): Mission[] {
  const per = new Map<WorldId, string[]>(worlds.map((w) => [w, []]));
  const order = shuffle([...questions].sort((a, b) => (a.id < b.id ? -1 : 1)), seeded(`${seed}:soal`));
  for (const q of order) if (per.has(q.world as WorldId)) per.get(q.world as WorldId)!.push(q.id);
  for (const q of order) {
    if (q.world !== 'semua') continue;
    // dibagi rata ke dunia aktif
    const least = [...per.values()].reduce<string[] | null>((m, l) => (!m || l.length < m.length ? l : m), null);
    least?.push(q.id);
  }
  const out: Mission[] = [];
  for (const [world, ids] of per) {
    if (!ids.length) continue;
    const spawns = orderedSpawns(world, seeded(`${seed}:${world}`));
    // Soal lebih banyak daripada titik: beberapa misi berbagi tempat (muncul bergantian). Warga hanya memegang satu misi.
    const shared = spawns.filter((s) => !s.always);
    ids.forEach((questionId, i) => {
      const extra = i - spawns.length;
      const spawn = extra < 0 ? spawns[i]! : shared[extra % shared.length]!;
      const pointId = extra < 0 ? spawn.id : `${spawn.id}~${Math.floor(extra / shared.length) + 2}`;
      out.push({ pointId, questionId, world, spawn });
    });
  }
  return out;
}
