import { describe, expect, it } from 'vitest';
import { CUACA, cuacaPada } from './dunia/cuaca.js';

describe('cuaca', () => {
  const urut = (kode, menit) => {
    const u = [];
    for (let d = 0; d < menit * 60; d++) {
      const n = cuacaPada(d, kode);
      if (u.at(-1) !== n) u.push(n);
    }
    return u;
  };
  it('mulai cerah, lalu mendung, hujan, dan pelangi', () => {
    expect(urut('ABC123', 4)).toEqual(['cerah', 'berawan', 'hujan', 'pelangi']);
  });
  it('semua jenis muncul dalam 12 menit, apa pun kode ruangnya', () => {
    for (const kode of ['ABC123', 'ZZZ999', 'K4RT0N', 'A', '']) expect(new Set(urut(kode, 12))).toEqual(new Set(Object.keys(CUACA)));
  });
  it('tidak pernah hujan tanpa awan lebih dulu, dan pelangi hanya sesudah hujan', () => {
    for (const kode of ['ABC123', 'ABC124']) {
      const u = urut(kode, 60);
      u.forEach((n, i) => {
        if (['hujan', 'badai', 'kabut'].includes(n)) expect(u[i - 1]).toBe('berawan');
        if (n === 'pelangi') expect(['hujan', 'badai']).toContain(u[i - 1]);
      });
    }
  });
  it('aman bila jam belum ada', () => {
    expect(cuacaPada(NaN)).toBe('cerah');
    expect(cuacaPada(-5)).toBe('cerah');
  });
});
