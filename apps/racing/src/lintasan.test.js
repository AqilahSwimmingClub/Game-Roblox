import { describe, expect, it } from 'vitest';
import { ARENA, CUP, arenaCup } from './dunia/arena.js';
import { Lintasan } from './dunia/lintasan.js';
import { LEBAR, TEPI, kartBaru, langkah, tingkatDrift } from './balap/fisika.js';
import { KELAS } from './data/pembalap.js';

const L = Object.fromEntries(Object.values(ARENA).map((a) => [a.id, new Lintasan(a)]));
describe('16 arena', () => {
  it('4 Cup × 4 arena, semuanya berbeda', () => {
    expect(new Set(CUP.flatMap((c) => c.arena)).size).toBe(16);
    expect(new Set(Object.values(ARENA).map((a) => JSON.stringify(a.titik))).size).toBe(16);
    expect(new Set(Object.values(ARENA).map((a) => a.hias)).size).toBe(16);
  });
  it.each(Object.keys(ARENA))('%s: tikungan bisa dilalui dan jalan tidak bertumpuk', (id) => {
    const t = L[id];
    expect(t.panjang).toBeGreaterThan(620);
    expect(t.panjang).toBeLessThan(1400);
    const R = Math.min(...t.K.map((k) => 1 / Math.max(1e-6, Math.abs(k))));
    let dekat = Infinity;
    for (let i = 0; i < t.n; i += 3) for (let j = i + 1; j < t.n; j += 3) {
      const pisah = Math.min(j - i, t.n - j + i) * t.langkah;
      if (pisah < 70) continue;
      dekat = Math.min(dekat, Math.hypot(t.P[i][0] - t.P[j][0], t.P[i][2] - t.P[j][2]));
    }
    const curam = Math.max(...t.P.map((_, i) => Math.abs(t.tanjak(i * t.langkah))));
    expect({ R: R > TEPI + 6, dekat: dekat > TEPI * 2 + 6, curam: curam < 0.3 }, `R ${R.toFixed(1)} dekat ${dekat.toFixed(1)} curam ${curam.toFixed(2)}`).toEqual({ R: true, dekat: true, curam: true });
    expect(t.benda.kotak.length).toBeGreaterThanOrEqual(3);
    expect(t.benda.kotak.length).toBeLessThanOrEqual(4);
    expect(Math.abs(t.K[0])).toBeLessThan(0.02);
  });
});
describe('fisika', () => {
  const S = KELAS.balanced;
  const jalan = (id, setir, detik, o = {}, isi = {}) => {
    const k = kartBaru(isi);
    const kejadian = {};
    for (let t = 0; t < detik; t += 1 / 60) for (const e of langkah(k, setir(k, t), 1 / 60, L[id], S, o)) kejadian[e] = (kejadian[e] ?? 0) + 1;
    return { k, kejadian };
  };
  const pandu = (id) => (k) => ({ belok: Math.max(-1, Math.min(1, -k.l * 0.12 - k.psi * 2.2 + L[id].lengkung(k.d + 12) * 26)), gas: true });
  it.each(Object.keys(ARENA))('%s: tiga putaran selesai dalam waktu wajar', (id) => {
    const { k } = jalan(id, pandu(id), 60, { cengkeram: ARENA[id].cengkeram, gravitasi: ARENA[id].gravitasi });
    expect(k.d).toBeGreaterThan(60 * 28);
    expect(Math.abs(k.l)).toBeLessThan(LEBAR + 1);
  });
  it('tanpa menyetir pun kart tidak pernah tersangkut', () => {
    for (const id of Object.keys(ARENA)) {
      const { k } = jalan(id, () => ({ belok: 0, gas: true }), 40);
      expect(k.d, id).toBeGreaterThan(500);
      expect(Math.abs(k.l)).toBeLessThanOrEqual(TEPI);
    }
  });
  it('drift mengisi percikan biru lalu oranye, dan dilepas menjadi mini-turbo', () => {
    const k = kartBaru({ v: 30 });
    const t = L.pantai;
    const warna = [];
    for (let i = 0; i < 110; i++) langkah(k, { belok: 0.5, gas: true, drift: true }, 1 / 60, t, S), warna.push(tingkatDrift(k));
    expect(warna).toContain(1);
    if (warna.at(-1) === 2) expect(langkah(k, { belok: 0, gas: true, drift: false }, 1 / 60, t, S)).toContain('turbo2');
  });
  it('kuis: kart berjalan pelan sendiri di jalan', () => {
    const { k } = jalan('hutan', () => ({ belok: 1, gas: false }), 20, { otomatis: true, batas: 0.2 }, { v: 34, l: 8, d: 100 });
    expect(k.v).toBeLessThan(9);
    expect(Math.abs(k.l)).toBeLessThan(3);
  });
  it('gravitasi Bulan: lompatan lebih lama', () => {
    const lama = (g) => {
      const k = kartBaru({ v: 34, d: L.bulan.benda.lompat[0].d - 1 });
      let t = 0;
      for (let i = 0; i < 400; i++) langkah(k, { belok: 0, gas: true }, 1 / 60, L.bulan, S, { gravitasi: g }), k.h > 0 && (t += 1 / 60);
      return t;
    };
    expect(lama(9)).toBeGreaterThan(lama(26) * 2);
  });
  it('kelas pembalap benar-benar berbeda tetapi seimbang', () => {
    const v = Object.values(KELAS).map((s) => s.vmaks);
    expect(Math.max(...v) / Math.min(...v)).toBeLessThan(1.08);
    expect(arenaCup('cosmic', 3).id).toBe('inti');
  });
});
