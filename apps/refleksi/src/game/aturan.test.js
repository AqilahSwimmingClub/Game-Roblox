import { describe, expect, it } from 'vitest';
import { kena, susunBaris } from './baris.js';
import { GELOMBANG, MENARA, PETA, Tempur } from './tempur.js';
import { PETAK, TINGKAT, buatDenah, dorong } from './denah.js';

const benih = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

describe('Lari Rintangan', () => {
  it('setiap baris rintangan selalu punya jalur yang bisa dilewati', () => {
    const r = benih(7);
    for (let i = 0; i < 4000; i++) {
      const b = susunBaris(r, (i % 11) / 10);
      expect(b.some((x) => x !== 'penuh')).toBe(true);
      expect(b.some(Boolean)).toBe(true);
    }
    const p = (o = {}) => ({ x: 0, y: 0, rendah: false, ...o });
    expect(kena({ jenis: 'rendah', x: 0 }, p(), 0)).toBe(true);
    expect(kena({ jenis: 'rendah', x: 0 }, p({ y: 1 }), 0)).toBe(false);
    expect(kena({ jenis: 'atas', x: 0 }, p({ y: 1.5 }), 0)).toBe(true);
    expect(kena({ jenis: 'atas', x: 0 }, p({ rendah: true }), 0)).toBe(false);
    expect(kena({ jenis: 'penuh', x: 2.4 }, p(), 0)).toBe(false);
    expect(kena({ jenis: 'penuh', x: 0 }, p({ y: 1.6 }), 0.2)).toBe(true);
  });
});

/** Mainkan satu peta: tiap jeda gelombang mendapat koin soal, lalu dibelanjakan sesederhana anak kecil. */
function mainkan(peta, koinSoal) {
  const t = new Tempur(peta);
  const urut = ['ketapel', 'air', 'ketapel', 'roket', 'ketapel', 'air', 'roket', 'ketapel'];
  while (!t.tamat) {
    t.koin += koinSoal * (t.gelombang ? 2 : 3);
    for (let i = 0; i < 30; i++) {
      const j = urut[t.menara.length];
      if (j && t.menara.length < peta.tapak.length) {
        if (t.koin < MENARA[j].harga) break;
        t.pasang(peta.tapak.findIndex((_, k) => !t.menara.some((m) => m.tapak === k)), j);
      } else if (!t.menara.some((m) => t.naik(m))) break;
    }
    expect(t.mulaiGelombang()).toBe(true);
    for (let i = 0; i < 20000 && t.berjalan && !t.tamat; i++) t.langkah(0.033), (t.kejadian.length = 0);
  }
  return t;
}
describe('Jaga Benteng', () => {
  it('tapak menara tidak menutup jalan musuh dan jalurnya terjangkau', () => {
    for (const p of PETA) {
      const t = new Tempur(p);
      for (const [i, [x, z]] of p.tapak.entries()) {
        let dekat = 99;
        for (let s = 0; s < t.panjang; s += 0.1) dekat = Math.min(dekat, Math.hypot(t.titik(s).x - x, t.titik(s).z - z));
        expect(dekat, `${p.nama} tapak ${i}`).toBeGreaterThan(1.7);
        expect(dekat, `${p.nama} tapak ${i}`).toBeLessThan(4);
        for (const [k, [a, b]] of p.tapak.entries()) if (k > i) expect(Math.hypot(a - x, b - z)).toBeGreaterThan(2);
      }
    }
  });
  it('menang bila soalnya sering benar, kalah bila tidak pernah menjawab', () => {
    for (const p of PETA) {
      const pintar = mainkan(p, 70);
      expect([p.nama, pintar.tamat, pintar.gelombang]).toEqual([p.nama, 'menang', GELOMBANG]);
      expect(mainkan(p, 0).tamat).toBe('kalah');
    }
  });
});

describe('Harta Karun Labirin', () => {
  it('peti emas hanya tercapai lewat semua gerbang, dan semua gerbang tercapai berurutan', () => {
    for (let s = 1; s < 120; s++)
      for (const k of TINGKAT) {
        const d = buatDenah(k, benih(s));
        expect(d.pintu.length).toBe(k.gerbang);
        const jangkau = () => {
          const l = new Set([d.mulai]);
          for (const i of l) for (const j of [i + 1, i - 1, i + d.l, i - d.l]) {
            const q = i < j ? `${i}-${j}` : `${j}-${i}`;
            if (d.buka.has(q) && !d.pintu.some((p) => p.kunci === q && !p.terbuka)) l.add(j);
          }
          return l;
        };
        for (const p of d.pintu) {
          const l = jangkau();
          expect(l.has(p.dari) && !l.has(p.ke) && !l.has(d.akhir)).toBe(true);
          p.terbuka = true;
        }
        expect(jangkau().size).toBe(d.l * d.t);
        for (const j of d.jaga) expect(j.includes(d.mulai)).toBe(false);
      }
  });
  it('pemain tidak bisa menembus dinding atau gerbang tertutup', () => {
    const r = benih(5);
    const d = buatDenah(TINGKAT[2], benih(9));
    let [x, z] = d.pusat(d.mulai);
    for (let i = 0; i < 30000; i++) {
      const a = r() * 6.28;
      for (let k = 0; k < 6; k++) [x, z] = dorong(d, x + Math.cos(a) * 0.2, z + Math.sin(a) * 0.2, 0.42);
    }
    expect(d.ruang[d.petakDi(x, z)]).toBe(0);
    expect(x > -PETAK / 2 && z > -PETAK / 2 && x < d.l * PETAK && z < d.t * PETAK).toBe(true);
  });
});
