import { describe, expect, it } from 'vitest';
import { BATAS, HAMPA, JEMBATAN, MULAI, PLANET, PLATFORM, ROKET, gerakkan, letakMisi, platformDi, rute, rutePlanet, tempat, tinggi } from './dunia/tempat.js';

const soal = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`q${i + 1}`, { no: i + 1, poin: 10 }]));
describe('pembagian soal ke planet', () => {
  it('rata, berurutan, dan tidak ada yang hilang', () => {
    for (let n = 1; n <= 100; n++) {
      const m = letakMisi(soal(n));
      const tiap = [0, 1, 2, 3].map((p) => m.filter((x) => x.planet === p).length);
      expect(m).toHaveLength(n);
      expect(Math.max(...tiap) - Math.min(...tiap)).toBeLessThanOrEqual(1);
      expect(m.map((x) => x.planet)).toEqual([...m.map((x) => x.planet)].sort());
      expect(new Set(m.map((x) => `${x.planet},${x.x},${x.z}`)).size, `${n} soal`).toBe(n);
    }
    expect(rutePlanet(letakMisi(soal(2)))).toEqual([0, 1]);
  });
});
describe.each(PLANET.map((p) => p.id))('%s', (id) => {
  const t = tempat(id);
  it('semua titik misi berpijak, terpisah, dan di dalam batas', () => {
    expect(t.titik).toHaveLength(25);
    t.titik.forEach((a, i) => {
      expect(a.y).toBeGreaterThan(HAMPA + 1);
      expect(Math.hypot(a.x, a.z)).toBeLessThan(BATAS);
      for (const b of t.titik.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(5);
      for (const h of t.halang) expect(Math.hypot(a.x - h.x, a.z - h.z)).toBeGreaterThan(h.r + 0.6);
    });
    expect(t.sampel).toHaveLength(10);
  });
  it('semua misi bisa didatangi dari titik mulai, dan roket bisa dicapai dari semua misi', () => {
    const jalan = (dari, ke, cukup) => {
      const o = { x: dari.x, z: dari.z, y: tinggi(id, dari.x, dari.z) };
      const l = rute(id, dari, ke);
      for (const p of l) {
        for (let i = 0; i < 1600 && Math.hypot(p.x - o.x, p.z - o.z) > (p === l.at(-1) ? cukup : 0.6); i++) {
          const a = Math.atan2(p.x - o.x, p.z - o.z);
          const lama = [o.x, o.z];
          gerakkan(id, o, Math.sin(a) * 0.2, Math.cos(a) * 0.2);
          if (Math.hypot(o.x - lama[0], o.z - lama[1]) < 0.05) for (let k = 0; k < 14; k++) gerakkan(id, o, Math.cos(a) * 0.25, -Math.sin(a) * 0.25); // menghindar ke samping
          o.y = tinggi(id, o.x, o.z);
        }
      }
      return Math.hypot(ke.x - o.x, ke.z - o.z);
    };
    for (const m of t.titik) {
      expect(jalan(MULAI, m, 2.6), `ke ${m.x.toFixed()},${m.z.toFixed()}`).toBeLessThan(3);
      expect(jalan(m, ROKET, 7)).toBeLessThan(7.5);
    }
  });
});
it('jembatan Jupiter menyambung tanpa celah', () => {
  for (const j of JEMBATAN)
    for (let k = 0; k <= 40; k++) {
      const u = (k / 40) * j.panjang;
      expect(tinggi('jupiter', j.x0 + j.ux * u, j.z0 + j.uz * u)).toBeGreaterThan(HAMPA);
    }
  PLATFORM.forEach((p, i) => PLATFORM.slice(i + 1).forEach((q) => expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(p.r + q.r + 2)));
  expect(platformDi(0, 0)).toBe(0);
});
