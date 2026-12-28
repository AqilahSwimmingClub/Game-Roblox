import { describe, expect, it } from 'vitest';
import { barisan, juaraDari } from './dunia/podium3d.js';

const siswa = (n, tim, i0 = 0) => Array.from({ length: n }, (_, i) => ({ uid: `u${i0 + i}`, nama: `S${i0 + i}`, absen: i0 + i + 1, tim, skor: 10 - (i % 5), dasar: 10, selesai: 1, benar: 1, terakhir: 5 + i }));
describe('podium kelompok', () => {
  it('semua anggota tiga tim teratas ikut naik; tim keempat menonton', () => {
    const papan = [...siswa(9, 'merah'), ...siswa(8, 'biru', 20), ...siswa(7, 'hijau', 40), ...siswa(2, 'kuning', 60)];
    const j = juaraDari(papan, ['merah', 'biru', 'hijau', 'kuning']);
    expect(j.map((t) => [t.tim, t.anggota.length])).toEqual([['merah', 9], ['biru', 8], ['hijau', 7]]);
  });
  it('perorangan tetap tiga siswa', () => expect(juaraDari(siswa(9, null), null)).toHaveLength(3));
  it('tidak ada yang berdiri di tempat yang sama, untuk tim 1 sampai 40 orang', () => {
    for (let n = 1; n <= 40; n++) {
      const { tempat, baris } = barisan(n);
      expect(new Set(tempat.map((t) => `${t.x},${t.z}`)).size, `${n}`).toBe(n);
      expect(baris).toBeLessThanOrEqual(6);
      for (let i = 1; i < n; i++) if (tempat[i].z === tempat[i - 1].z) expect(Math.abs(tempat[i].x - tempat[i - 1].x)).toBeGreaterThan(0.9);
    }
  });
});
