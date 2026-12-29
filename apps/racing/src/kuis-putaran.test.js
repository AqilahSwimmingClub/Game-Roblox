import { expect, it } from 'vitest';
import { jatahSoal } from './atur.js';
import { Putaran } from './balap/putaran.js';

it('kart yang terlanjur melewati garis start tanpa tercatat tetap bisa menamatkan balapan', () => {
  const p = 1000;
  const s = new Putaran(p, 100);
  let d = 4 * p + 50;
  let lap = 0;
  for (let i = 0; i < 20_000 && lap < 3; i++) {
    const r = s.langkah(d, d + 1);
    d++;
    if (r === 'taksah') d -= p;
    if (r === 'putaran') lap++;
  }
  expect(lap).toBe(3);
});

it('siswa yang balapannya lambat tetap mendapat semua soal sebelum waktu habis', () => {
  expect(jatahSoal(30, 0, 0.5, 0)).toBe(5);
  expect(jatahSoal(30, 0, 0.5, 0.5)).toBe(18);
  expect(jatahSoal(30, 1, 0, 0.85)).toBe(30);
  expect(jatahSoal(30, 3, 1, 0.2)).toBe(30);
});
