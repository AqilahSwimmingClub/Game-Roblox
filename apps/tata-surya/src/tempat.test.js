import { describe, expect, it } from 'vitest';
import { Pemain } from './main/pemain.js';
import { acakBenih } from '../../ekspedisi/src/aturan.js';
import { misiUntuk } from './atur.js';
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
it('panah petunjuk menyebar 33 siswa ke misi yang berbeda', () => {
  for (const p of PLANET) {
    const misi = tempat(p.id).titik.slice(0, 5).map((t, i) => ({ ...t, id: `q${i}`, no: i + 1 }));
    const n = {};
    for (let i = 0; i < 33; i++) {
      const m = misiUntuk(`siswa-${i}-${(i * 7919) % 1000}`, misi, MULAI);
      n[m.id] = (n[m.id] ?? 0) + 1;
    }
    expect(Object.keys(n).length, p.id).toBe(4);
    expect(Math.max(...Object.values(n)), p.id).toBeLessThan(16);
  }
  expect(misiUntuk('a', [], MULAI)).toBe(null);
  expect(misiUntuk('a', [{ id: 'jauh', no: 1, x: 200, z: 0 }, { id: 'dekat', no: 2, x: 0, z: 10 }], MULAI).id).toBe('dekat');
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
    expect(t.sampel).toHaveLength(20);
  });
  it('misi, kristal, dan tempat bernama menyebar ke seluruh peta', () => {
    const jauh = (l) => l.filter((p) => Math.hypot(p.x, p.z) > 120).length;
    expect(jauh(t.titik)).toBeGreaterThan(9);
    expect(jauh(t.sampel)).toBeGreaterThan(8);
    expect(t.lokasi).toHaveLength(6);
    t.lokasi.forEach((l) => expect(Math.hypot(l.x, l.z) + 8).toBeLessThan(BATAS));
    // setiap bantalan dan kendaraan berpijak, kosong dari halangan
    for (const p of [...t.bantal, ...t.parkir]) {
      expect(tinggi(id, p.x, p.z)).toBeGreaterThan(HAMPA + 1);
      for (const h of t.halang) expect(Math.hypot(p.x - h.x, p.z - h.z), `${p.x.toFixed()},${p.z.toFixed()}`).toBeGreaterThan(h.r + 0.5);
    }
    // dua misi pertama sudah tidak berdempetan
    expect(Math.hypot(t.titik[0].x - t.titik[1].x, t.titik[0].z - t.titik[1].z)).toBeGreaterThan(45);
  });
  it('tidak pernah masuk ke dalam tanah saat lari, melompat, dan mengemudi', () => {
    if (id === 'jupiter') return;
    const acak = acakBenih(8);
    for (let k = 0; k < 16; k++) {
      const o = {};
      const p = new Pemain(o);
      p.tiba(id);
      p.pindah((acak() - 0.5) * 300, (acak() - 0.5) * 300);
      if (k % 2) p.panggil(), p.naikTurun();
      let a = acak() * 6;
      for (let i = 0; i < 700; i++) {
        if (acak() < 0.03) a += acak() - 0.5;
        if (acak() < 0.05) p.lompat();
        p.yaw = a + Math.PI;
        p.langkah(1 / 30, { x: 0, y: 1, lari: true, geser: [0, 0] });
        expect(tinggi(id, o.x, o.z) - o.y).toBeLessThan(0.3);
      }
    }
  });
  it('semua misi bisa didatangi dari titik mulai, dan roket bisa dicapai dari semua misi', () => {
    const jalan = (dari, ke, cukup) => {
      const o = { x: dari.x, z: dari.z, y: tinggi(id, dari.x, dari.z) };
      const l = rute(id, dari, ke);
      for (const p of l) {
        for (let i = 0; i < 2600 && Math.hypot(p.x - o.x, p.z - o.z) > (p === l.at(-1) ? cukup : 0.6); i++) {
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
