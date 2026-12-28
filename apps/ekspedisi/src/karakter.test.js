import { describe, expect, it } from 'vitest';
import { KARAKTER, bacaPosisi, karakterPeserta, tulisPosisi } from './data/karakter.js';
import { BENTUK, buatBentuk, susunan } from './dunia/karakter-bentuk.js';

describe('karakter', () => {
  it('33 karakter, semuanya berbeda, ada yang berhijab', () => {
    expect(KARAKTER).toHaveLength(33);
    expect(new Set(KARAKTER.map((k) => JSON.stringify(k))).size).toBe(33);
    expect(KARAKTER.filter((k) => k.jenis === 'hijab').length).toBeGreaterThanOrEqual(8);
  });
  it('tiap bagian punya bentuk, dan rambut tidak terlihat pada yang berhijab', () => {
    for (const k of KARAKTER) {
      const s = susunan(k);
      for (const [nama] of s.badan) expect(BENTUK[nama], nama).toBeTypeOf('function');
      if (k.jenis === 'hijab') expect(k.rambut).toMatch(/^hijab/);
    }
    for (const n of Object.keys(BENTUK)) expect(buatBentuk(n).attributes.position.array.every(Number.isFinite), n).toBe(true);
  });
  it('tanpa memilih pun satu kelas berisi 33 karakter berbeda', () => {
    expect(new Set(Array.from({ length: 33 }, (_, i) => karakterPeserta({ absen: i + 1 }))).size).toBe(33);
    expect(karakterPeserta({ absen: 1 }, 32)).toBe(32);
    expect(karakterPeserta({ absen: 4 }, 99)).toBe(3);
  });
  it('posisi dan karakter muat dalam batas 40 huruf aturan Firebase', () => {
    const o = { x: -218.44, z: -118.26, arah: -3.14, gerak: 's', y: -13.33, karakter: 32 };
    const t = tulisPosisi(o);
    expect(t.length).toBeLessThanOrEqual(40);
    expect(bacaPosisi(t)).toEqual({ x: -218.4, z: -118.3, arah: -3.1, gerak: 's', y: -13.3, karakter: 32 });
    expect(bacaPosisi('1.0,2.0,0.5,j')).toEqual({ x: 1, z: 2, arah: 0.5, gerak: 'j', y: null, karakter: undefined });
    expect(bacaPosisi(tulisPosisi({ x: 1, z: 2, arah: 0, gerak: 'd', karakter: 0 }))).toMatchObject({ y: null, karakter: 0 });
  });
});
