import { describe, it, expect } from 'vitest';
import { worldLayout, WORLD_ENV, type WorldId } from '@eduverse/shared';
import { CollisionWorld, circleBlocked, groundBelow, BODY } from './collision.js';

/** Setinggi ini masih bisa dinaiki dengan melompat (puncak lompatan 1,6 m). */
const LOMPAT = 1.3;
type Grid = { cell: number; at: (i: number, j: number) => number[] | undefined };
type Area = { x0: number; x1: number; z0: number; z1: number };

/** Semua tempat berdiri/berenang yang bisa dicapai dari titik awal: berjalan, melompat, berenang; tanpa kendaraan. */
function reachable(c: CollisionWorld, start: [number, number, number][], cell: number, area: Area): Grid {
  const seen = new Map<number, number[]>();
  const key = (i: number, j: number) => (i + 5000) * 10000 + j + 5000;
  const queue: [number, number, number][] = [];
  const visit = (i: number, j: number, y: number) => {
    const x = i * cell;
    const z = j * cell;
    if (x < area.x0 || x > area.x1 || z < area.z0 || z > area.z1) return;
    let g = groundBelow(c, x, z, y + LOMPAT, 0.1);
    const water = c.waterAt(x, z);
    if (water && g < water.surface - 1.2) g = water.surface - 1.2; // mengapung
    if (g === -Infinity) return;
    const ys = seen.get(key(i, j)) ?? [];
    if (ys.some((v) => Math.abs(v - g) < 0.15)) return;
    if (circleBlocked(c, x, z, BODY.radius, g + BODY.step, g + BODY.height)) return;
    seen.set(key(i, j), [...ys, g]);
    queue.push([i, j, g]);
  };
  for (const [x, y, z] of start) visit(Math.round(x / cell), Math.round(z / cell), y);
  for (let n = 0; n < queue.length; n++) {
    const [i, j, y] = queue[n]!;
    visit(i + 1, j, y);
    visit(i - 1, j, y);
    visit(i, j + 1, y);
    visit(i, j - 1, y);
  }
  return { cell, at: (i, j) => seen.get(key(i, j)) };
}

describe('titik misi bisa dicapai dengan berjalan kaki', () => {
  for (const w of ['kota', 'hutan', 'laut', 'angkasa'] as WorldId[])
    it(w, { timeout: 60000 }, () => {
      const k = worldLayout(w);
      const c = new CollisionWorld();
      c.addBoxes(k.boxes);
      c.addDiscs(k.discs);
      c.water = k.water;
      const half = WORLD_ENV[w].half;
      const { x, y, z } = k.spawnPoint;
      const coarse = reachable(c, [[x, y, z]], 1.5, { x0: -half, x1: half, z0: -half, z1: half });
      const near = (g: Grid, s: { x: number; y: number; z: number }) => {
        const R = 2.5; // lebih dekat daripada jarak tombol kuis
        for (let i = Math.floor((s.x - R) / g.cell); i <= Math.ceil((s.x + R) / g.cell); i++)
          for (let j = Math.floor((s.z - R) / g.cell); j <= Math.ceil((s.z + R) / g.cell); j++) {
            if (Math.hypot(i * g.cell - s.x, j * g.cell - s.z) > R) continue;
            const water = c.waterAt(i * g.cell, j * g.cell);
            // di air: bisa menyelam lurus ke bawah
            if (g.at(i, j)?.some((v) => Math.abs(v - s.y) <= 2.5 || (water && s.y < water.surface && v <= water.surface))) return true;
          }
        return false;
      };
      /** Pintu & tangga sempit terlewat petak kasar → hitung ulang halus di sekitar titik, mulai dari tepi yang sudah tercapai. */
      const nearFine = (s: { x: number; y: number; z: number }) => {
        const A = 32;
        const start: [number, number, number][] = [];
        for (let i = Math.ceil((s.x - A) / 1.5); i <= Math.floor((s.x + A) / 1.5); i++)
          for (let j = Math.ceil((s.z - A) / 1.5); j <= Math.floor((s.z + A) / 1.5); j++) for (const v of coarse.at(i, j) ?? []) start.push([i * 1.5, v, j * 1.5]);
        return near(reachable(c, start, 0.3, { x0: s.x - A, x1: s.x + A, z0: s.z - A, z1: s.z + A }), s);
      };
      // titik yang dipakai planMissions: semua kecuali titik rahasia
      const vendors = new Set(k.living.vendors.map((v) => v.id));
      // Rumah pohon & asteroid (Hutan, Luar Angkasa) dicapai dengan jetpack atau lompatan gravitasi rendah, di luar hitungan ini;
      // planMissions menaruhnya paling akhir, setelah semua titik lain terpakai.
      const used = k.spawns.filter((s) => !s.hidden && (!s.always || vendors.has(s.id)) && (w === 'kota' || w === 'laut' || s.y - y <= 4));
      expect(used.length).toBeGreaterThan(30);
      const bad = used.filter((s) => !near(coarse, s) && !nearFine(s));
      expect(bad.map((s) => `${s.id} ${s.zone} (${s.x.toFixed(0)}, ${s.y.toFixed(1)}, ${s.z.toFixed(0)})`)).toEqual([]);
    });
});
