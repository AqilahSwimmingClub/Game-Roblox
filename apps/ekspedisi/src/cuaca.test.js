import { describe, expect, it } from 'vitest';
import { CUACA, MUSIM, iklimPada, lamaMusim } from './dunia/cuaca.js';

describe('musim dan cuaca', () => {
  const urut = (apa, menit, durasi) => {
    const u = [];
    for (let d = 0; d < menit * 60; d++) {
      const n = iklimPada(d, durasi)[apa];
      if (u.at(-1) !== n) u.push(n);
    }
    return u;
  };
  it('empat musim berurutan dalam satu permainan, berapa pun durasinya', () => {
    for (const durasi of [8, 10, 15, 16]) expect(urut('musim', durasi, durasi)).toEqual(Object.keys(MUSIM));
    for (const durasi of [20, 45, 90]) expect(new Set(urut('musim', durasi, durasi)).size).toBe(4);
    expect([lamaMusim(5), lamaMusim(15), lamaMusim(60), lamaMusim()]).toEqual([120, 225, 240, 240]);
  });
  it('semua jenis cuaca muncul dalam satu permainan', () => {
    for (const durasi of [8, 15, 30]) expect(new Set(urut('cuaca', durasi, durasi))).toEqual(new Set(Object.keys(CUACA)));
  });
  it('salju hanya di musim dingin, hujan didahului awan, pelangi sesudah hujan', () => {
    for (let d = 0; d < 7200; d++) {
      const { musim, cuaca } = iklimPada(d, 60);
      if (cuaca === 'salju') expect(musim).toBe('dingin');
      if (musim === 'dingin') expect(['hujan', 'badai', 'pelangi']).not.toContain(cuaca);
    }
    const u = urut('cuaca', 120, 60);
    u.forEach((n, i) => {
      if (['hujan', 'badai', 'kabut', 'salju'].includes(n)) expect(u[i - 1]).toBe('berawan');
      if (n === 'pelangi') expect(['hujan', 'badai']).toContain(u[i - 1]);
    });
  });
  it('aman bila jam belum ada', () => {
    for (const d of [NaN, -5]) expect(iklimPada(d, 15)).toEqual({ musim: 'panas', cuaca: 'cerah' });
  });
});
