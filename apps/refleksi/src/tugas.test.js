import { describe, expect, it } from 'vitest';
import { bukuCatatan, catatJawaban, isiKiriman, perluKirim, ringkas, satukan, soalBerikut } from './tugas.js';

const q = (id, index = 1) => ({ id, type: 'pg', prompt: id, stimulus: null, options: ['a', 'b', 'c', 'd'], right: null, key: { type: 'pg', index }, explanation: `bahas ${id}`, points: 10, image: null, optionImages: null });
const kiriman = (o = {}) => ({ id: 'T', judul: 'PR', mapel: 'IPA', tenggat: null, soal: [q('1'), q('2'), q('3')], terkirim: null, ...o });

describe('tugas offline', () => {
  it('hanya jawaban pertama yang dinilai; yang salah diulang sebagai latihan sampai paham', () => {
    const [t] = satukan([], [kiriman()]);
    expect(soalBerikut(t).soal.id).toBe('1');
    expect(catatJawaban(t, t.soal[0], 'A')).toBe(false);
    catatJawaban(t, t.soal[1], 'B');
    catatJawaban(t, t.soal[2], 'C');
    expect(ringkas(t)).toEqual({ total: 3, terjawab: 3, benar: 1 });
    expect(bukuCatatan(t).map((x) => [x.soal.id, x.jawabku, x.paham])).toEqual([['1', 'A', false], ['3', 'C', false]]);
    const s = soalBerikut(t, '1', () => 0);
    expect([s.latihan, s.soal.id]).toEqual([true, '3']);
    expect(catatJawaban(t, s.soal, 'B')).toBe(true);
    expect(t.jawab['3'].p).toBe('C');
    expect(ringkas(t).benar).toBe(1);
    expect(soalBerikut(t, null, () => 0).soal.id).toBe('1');
    catatJawaban(t, t.soal[0], 'B');
    expect(soalBerikut(t, '1', () => 0)).toMatchObject({ latihan: true, soal: { id: '2' } });
    expect(isiKiriman('K', t).jawab).toMatchObject({ 1: { p: 'A' }, 3: { p: 'C' } });
  });
  it('ganti HP: jawaban yang sudah terkirim kembali, yang belum terkirim tidak hilang', () => {
    const [t] = satukan([], [kiriman()]);
    catatJawaban(t, t.soal[0], 'B', 5);
    t.belajar = 'Gaya';
    expect(perluKirim(t)).toBe(true);
    const terkirim = { jawab: { 1: { p: 'C', t: 1 }, 2: { p: 'B', t: 2 } }, belajar: 'Energi', belum: '', skor: { lari: 50 }, nilai: 33.3, benar: 1, kirim: 'x', telat: false };
    const [u] = satukan([t], [kiriman({ terkirim })]);
    expect([u.jawab['1'].p, u.jawab['2'].benar, u.belajar, u.skor.lari]).toEqual(['C', true, 'Gaya', 50]);
    expect(perluKirim(u)).toBe(true); // catatannya berbeda
    const [v] = satukan([], [kiriman({ terkirim })]);
    expect([perluKirim(v), ringkas(v).terjawab]).toEqual([false, 2]);
  });
  it('tugas yang ditutup guru tetap bisa dibaca, dan yang belum dikirim tidak pernah dibuang', () => {
    let l = satukan([], Array.from({ length: 12 }, (_, i) => kiriman({ id: `T${i}` })));
    catatJawaban(l[11], l[11].soal[0], 'A');
    l = satukan(l, []);
    expect(l.length).toBe(9);
    expect(l.every((t) => t.tutup)).toBe(true);
    expect(l.at(-1).id).toBe('T11');
    expect(perluKirim(l[0])).toBe(false);
  });
});
