import { describe, it, expect } from 'vitest';
import { worldLayout, WORLD_ENV, type WorldId } from '@eduverse/shared';
import { CollisionWorld, stepBody, circleBlocked, BODY, type BodyState } from './collision.js';

function load(w: WorldId) {
  const k = worldLayout(w);
  const c = new CollisionWorld();
  c.addBoxes(k.boxes);
  c.addDiscs(k.discs);
  c.water = k.water;
  return c;
}
const body = (x: number, y: number, z: number): BodyState => ({ x, y, z, vx: 0, vy: 0, vz: 0, grounded: false, swimming: false, submerged: 0 });

/** Berenang lurus ke arah (dx, dz) tanpa menekan tombol apa pun; true bila akhirnya berdiri di darat. */
function swimOut(c: CollisionWorld, b: BodyState, dx: number, dz: number, dt: number, sec = 8) {
  for (let t = 0; t < sec; t += dt) {
    stepBody(c, b, dx, dz, BODY.walk, false, false, dt);
    if (b.grounded && b.y > -0.45 && !c.waterAt(b.x, b.z)) return true;
  }
  return false;
}

describe('keluar dari sungai & danau', () => {
  for (const w of ['kota', 'hutan'] as const)
    it(`${w}: bisa naik dari tepi mana pun hanya dengan berenang ke tepi`, () => {
      const c = load(w);
      const half = WORLD_ENV[w].mapHalf;
      const stuck: string[] = [];
      let n = 0;
      for (const r of c.water)
        for (let x = Math.max(r.x0, -half) + 4; x < Math.min(r.x1, half) - 4; x += 3.7)
          for (const s of [-1, 1]) {
            const z = s < 0 ? r.z0 + 2.5 : r.z1 - 2.5;
            const b = body(x, r.surface - 1.2, z);
            if (circleBlocked(c, b.x, b.z, BODY.radius, b.y + 0.05, b.y + BODY.height)) continue; // titik awal di dalam benda (jembatan)
            n++;
            // 60 fps dan HP lemah 10 fps
            if (!swimOut(c, b, 0, s, n % 2 ? 1 / 60 : 0.1)) stuck.push(`${x.toFixed(0)},${z} → ${b.x.toFixed(1)},${b.y.toFixed(2)},${b.z.toFixed(1)}`);
          }
      expect(n).toBeGreaterThan(100);
      expect(stuck, stuck.slice(0, 12).join(' | ')).toEqual([]);
    });

  it('laut: bisa naik ke setiap pulau dari segala arah, dan ke dermaga', () => {
    const c = load('laut');
    const stuck: string[] = [];
    for (const [ix, iz, r] of [[0, 0, 40], [180, -150, 22], [-180, 150, 26], [-180, -190, 18]] as const)
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const x = ix + Math.cos(a) * (r * 1.5 + 14);
        const z = iz + Math.sin(a) * (r * 1.5 + 14);
        const b = body(x, -1.3, z);
        if (circleBlocked(c, x, z, BODY.radius, b.y + 0.05, b.y + BODY.height)) continue;
        for (let t = 0; t < 12 && !(b.grounded && b.y > 0.5); t += 1 / 30) stepBody(c, b, -Math.cos(a), -Math.sin(a), BODY.walk, false, false, 1 / 30);
        if (!(b.grounded && b.y > 0.5)) stuck.push(`${ix},${iz} ${i}: ${b.x.toFixed(1)},${b.y.toFixed(2)},${b.z.toFixed(1)}`);
      }
    const d = body(6, -1.25, -62);
    for (let t = 0; t < 5; t += 1 / 30) stepBody(c, d, -1, 0, d.grounded ? 0 : BODY.walk, false, false, 1 / 30);
    if (d.y < 0.7) stuck.push(`dermaga ${d.x.toFixed(1)},${d.y.toFixed(2)}`);
    expect(stuck).toEqual([]);
  });

  it('titik soal, pedagang, dan kendaraan hutan tidak berada di dalam danau', () => {
    const k = worldLayout('hutan');
    const inLake = (p: { x: number; z: number }) => p.x > -210 && p.x < -120 && p.z > 215 && p.z < 265;
    expect([...k.spawns, ...k.trees, ...k.living.vendors, ...k.living.rifts, ...k.living.jetpacks].filter(inLake)).toEqual([]);
  });

  it('berenang serong ke tepi juga naik', () => {
    const c = load('kota');
    expect(swimOut(c, body(33, -1.6, -453), 0.7, 0.7, 1 / 60)).toBe(true);
  });
  it('dari dasar sungai: naik ke permukaan lalu ke darat', () => {
    const c = load('kota');
    expect(swimOut(c, body(33, -4.3, -453), 0, 1, 1 / 60)).toBe(true);
  });
  it('tetap bisa berenang di tengah; tombol Selam di tepi tidak memanjat', () => {
    const c = load('kota');
    const b = body(33, -1.6, -465);
    for (let i = 0; i < 120; i++) stepBody(c, b, 1, 0, BODY.walk, false, false, 1 / 60);
    expect(b.swimming).toBe(true);
    const d = body(33, -1.6, -450.6);
    for (let i = 0; i < 60; i++) stepBody(c, d, 0, 1, BODY.walk, false, true, 1 / 60);
    expect(d.y).toBeLessThan(-2);
  });
});
