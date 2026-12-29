import { describe, expect, it } from 'vitest';
import { Pemain } from './main/pemain.js';
import { acakBenih } from '../../ekspedisi/src/aturan.js';
import { misiUntuk } from './atur.js';
import { HAMPA, JEMBATAN, MULAI, PLANET, PLATFORM, ROKET, gerakkan, batas, langitGua, letakMisi, LAYANG, LOKASI, LORONG, platformDi, rute, rutePlanet, tempat, tinggi, titikLuncur } from './dunia/tempat.js';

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
      expect(Math.hypot(a.x, a.z)).toBeLessThan(batas(id));
      for (const b of t.titik.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(5);
      for (const h of t.halang) expect(Math.hypot(a.x - h.x, a.z - h.z)).toBeGreaterThan(h.r + 0.6);
    });
    expect(t.sampel).toHaveLength(id === 'bulan' ? 20 : 30);
  });
  it('misi, kristal, dan tempat bernama menyebar ke seluruh peta', () => {
    const jauh = (l) => l.filter((p) => Math.hypot(p.x, p.z) > 120).length;
    expect(jauh(t.titik)).toBeGreaterThan(9);
    expect(jauh(t.sampel)).toBeGreaterThan(8);
    expect(t.lokasi).toHaveLength(id === 'bulan' ? 6 : 10);
    t.lokasi.forEach((l) => expect(Math.hypot(l.x, l.z) + 8).toBeLessThan(batas(id)));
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

const maju = (p, detik, k = {}, tiap) => {
  for (let i = 0; i < detik * 30; i++) {
    const kejadian = p.langkah(1 / 30, { x: 0, y: 0, lari: false, geser: [0, 0], ...k });
    if (tiap?.(kejadian, i) === true) return true;
  }
  return false;
};
const baru = (id, x, z, y) => {
  const o = {};
  const p = new Pemain(o);
  p.tiba(id);
  p.pindah(x, z);
  if (y !== undefined) o.y = y;
  return [p, o];
};
describe('petualangan', () => {
  it('Mars, Jupiter, dan Saturnus luas dan berisi: luncuran dan balap di ketiganya', () => {
    for (const id of ['mars', 'jupiter', 'saturnus']) {
      const t = tempat(id);
      expect(t.luncur.length, id).toBeGreaterThanOrEqual(3);
      expect(t.balap.length, id).toBeGreaterThanOrEqual(9);
      for (const g of t.balap) {
        expect(g.y).toBeGreaterThan(HAMPA + 1);
        for (const h of t.halang) expect(Math.hypot(h.x - g.x, h.z - g.z)).toBeGreaterThan(h.r + 3);
      }
      expect(LOKASI[id].some((l) => Math.hypot(l.x, l.z) > 280)).toBe(true);
    }
  });
  it.each(['mars', 'jupiter', 'saturnus'])('%s: setiap luncuran mengantar pemain ke pijakan yang aman tanpa menembus tanah', (id) => {
    for (const l of tempat(id).luncur) {
      const [p, o] = baru(id, l.x, l.z, l.y);
      let naik = 0;
      const sampai = maju(p, 25, {}, (k) => {
        if (k === 'luncur') naik++;
        if (p.luncur) expect(tinggi(id, o.x, o.z) - o.y, l.nama).toBeLessThan(0.3);
        return k === 'sampai';
      });
      expect([naik, sampai], l.nama).toEqual([1, true]);
      expect(Math.hypot(o.x - l.ke.x, o.z - l.ke.z)).toBeLessThan(0.1);
      maju(p, 1);
      expect(Math.abs(o.y - tinggi(id, o.x, o.z)), l.nama).toBeLessThan(0.3);
      for (const h of tempat(id).halang) expect(Math.hypot(h.x - o.x, h.z - o.z), l.nama).toBeGreaterThan(h.r + 0.3);
      expect(titikLuncur(l, l.panjang + 5).x).toBeCloseTo(l.titik.at(-1)[0]);
    }
  });
  it('jetpack: menahan lompat naik jauh lebih tinggi, bahan bakarnya habis lalu terisi lagi', () => {
    for (const { id } of PLANET) {
      const puncak = (naik) => {
        const [p, o] = baru(id, 0, 6);
        const y0 = o.y;
        let y = 0;
        p.lompat();
        maju(p, 12, { naik }, () => ((y = Math.max(y, o.y - y0)), p.diTanah));
        return [y, p];
      };
      const [tinggi1, p] = puncak(true);
      expect(tinggi1, id).toBeGreaterThan(puncak(false)[0] + 5);
      expect(tinggi1, id).toBeLessThan(40);
      maju(p, 2);
      expect(p.bensin).toBe(1);
    }
  });
  it.each(['mars', 'saturnus'])('gua %s bisa dilalui dari mulut ke mulut dan kepala tidak menembus atap', (id) => {
    const t = LORONG[id].titik;
    const [p, o] = baru(id, t[0].x, t[0].z);
    p.lompat();
    for (const s of t.slice(1)) {
      const sampai = maju(p, 6, {}, () => {
        p.yaw = Math.atan2(s.x - o.x, s.z - o.z);
        p.langkah(1 / 30, { x: 0, y: 1, lari: true, naik: true, geser: [0, 0] });
        p.lompat();
        if (o.y < 5.5) expect(o.y + 1.8).toBeLessThan(langitGua(id, o.x, o.z) + 0.01);
        return Math.hypot(s.x - o.x, s.z - o.z) < 1.5;
      });
      expect(sampai).toBe(true);
    }
  });
  it('Tangga Cincin: tiap batu bisa dicapai dari batu di bawahnya, dan jembatan ngarai bisa diseberangi', () => {
    const L = LAYANG.saturnus;
    for (let i = 0; i < L.length - 1; i++) {
      const [a, b] = [L[i], L[i + 1]];
      const [p, o] = baru('saturnus', a.x, a.z, a.y);
      p.diTanah = true;
      p.lompat();
      const sampai = maju(p, 9, {}, () => {
        const jauh = Math.hypot(b.x - o.x, b.z - o.z);
        p.yaw = Math.atan2(b.x - o.x, b.z - o.z);
        p.langkah(1 / 30, { x: 0, y: o.y > b.y && jauh > 0.6 ? 1 : 0, lari: false, naik: o.y < b.y + 0.8, geser: [0, 0] });
        return p.diTanah && Math.abs(o.y - b.y) < 0.2;
      });
      expect(sampai, `batu ${i + 1}`).toBe(true);
    }
    const j = LAYANG.mars.at(-1);
    const [p, o] = baru('mars', j.x0 - 3, j.z0);
    maju(p, 20, { x: 1 }, () => {
      p.yaw = 0;
      if (o.x > j.x0 + 2 && o.x < j.x1 - 2) expect(o.y).toBeGreaterThan(Math.min(j.y0, j.y1) - 0.3);
      return o.x > j.x1 + 1;
    });
    expect(o.x).toBeGreaterThan(j.x1 + 1);
  });
  it('rover melayang di puncak gumuk, dan mendarat lagi', () => {
    const id = 'mars';
    let terbang = 0;
    for (const a of [0, 1, 2, 3, 4, 5]) {
      const [p, o] = baru(id, -262, 36);
      p.kendaraan.push({ x: o.x + 1, z: o.z, y: o.y, arah: a, jenis: 'rover' });
      p.naikTurun();
      maju(p, 6, { y: 1, lari: true }, () => {
        p.yaw = a + Math.PI;
        if (p.naik.terbang) terbang++;
        expect(o.y).toBeLessThan(tinggi(id, o.x, o.z) + 9);
      });
      maju(p, 4);
      expect(p.naik.terbang).toBeFalsy();
    }
    expect(terbang).toBeGreaterThan(20);
  });
});
