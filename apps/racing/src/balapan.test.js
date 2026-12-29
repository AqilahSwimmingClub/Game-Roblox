import { describe, expect, it } from 'vitest';
import { TIM } from '../../ekspedisi/src/aturan.js';
import { Sesi } from '../../ekspedisi/src/data/sesi.js';
import { TokoLokal } from '../../ekspedisi/src/data/toko-lokal.js';
import { Wasit } from '../../ekspedisi/src/data/wasit.js';
import { grid, jatahSoal, lebihDepan } from './atur.js';
import { pilihItem, peluang } from './balap/item.js';
import { ATURAN_BALAP, antreanSoal, bonusBalap, bonusFinis, nilaiUjian, skorBalap, soalBerikut } from './data/aturan.js';
import { KelasSimulasi } from './data/bot.js';
import { SOAL_CONTOH } from './data/contoh.js';
import { GESER, bacaKart, tulisKart } from './data/pos.js';
import { CUP } from './dunia/arena.js';
import { CUPS } from '../../../packages/shared/src/protocol.ts';
import { rekap } from './data/rekap.js';

const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
describe('kiriman kart', () => {
  it('muat 40 huruf dan kembali utuh, juga di nilai paling besar', () => {
    for (const o of [
      { a: 0, d: -40.3, l: -11, v: 0, h: 0, k: 0, s: 'n', fin: [0, 0, 0, 0], ev: null },
      { a: 3, d: 9999.9, l: 11, v: 60, h: 25, k: 19, s: 'f', fin: [600000, 1200000, 5400000, 7200000], ev: { jenis: 'r', no: 35, absen: 99 } },
      { a: 2, d: 812.4, l: 3.3, v: 36, h: 1.2, k: 7, s: 't', fin: [200, 0, 0, 0], ev: { jenis: 'b', no: 4, d: 808.4, l: -3.3 } },
    ]) {
      const t = tulisKart(o);
      expect(t.length).toBeLessThanOrEqual(40);
      const { d, l, ev, ...sisa } = bacaKart(t);
      expect(d).toBeCloseTo(o.d, 5);
      expect(l).toBeCloseTo(o.l, 5);
      expect(sisa).toEqual((({ d: _d, l: _l, ev: _e, ...x }) => x)(o));
      expect(ev?.absen).toBe(o.ev?.absen);
      if (ev?.jenis === 'b') expect([ev.no, ev.d, ev.l].map((x) => x.toFixed(1))).toEqual(['4.0', '808.4', '-3.3']);
    }
  });
  it('isi rusak dari HP lain diabaikan', () => {
    for (const x of [null, undefined, 7, '', '0,0,0', 'x'.repeat(24)]) expect(bacaKart(x)).toBe(null);
  });
  it('40 kart muat di belakang garis start dan tidak ada yang bertumpuk', () => {
    const g = Array.from({ length: 40 }, (_, i) => grid(i));
    expect(Math.min(...g.map((x) => x.d))).toBeGreaterThan(-GESER);
    for (const [i, x] of g.entries()) for (const y of g.slice(i + 1)) expect(Math.abs(x.d - y.d) > 2.3 || Math.abs(x.l - y.l) > 1.9).toBe(true);
  });
});
it('pilihan Cup di Dashboard sama dengan di game', () => {
  expect(CUPS.map((c) => [c.id, c.nama])).toEqual(CUP.map((c) => [c.id, c.nama]));
});
describe('antrean soal', () => {
  const ids = Array.from({ length: 30 }, (_, i) => `q${i + 1}`);
  it('berisi semua soal sekali, berbeda tiap siswa, tetap bila dimuat ulang', () => {
    const a = antreanSoal(ids, 'ABC234-1');
    expect([...a].sort()).toEqual([...ids].sort());
    expect(antreanSoal([...ids].reverse(), 'ABC234-1')).toEqual(a);
    expect(new Set(Array.from({ length: 33 }, (_, i) => antreanSoal(ids, `ABC234-${i + 1}`).join())).size).toBe(33);
  });
  it('soal yang sudah dijawab, benar atau salah, tidak pernah muncul lagi', () => {
    const a = antreanSoal(ids, 'x');
    const jawab = {};
    const keluar = [];
    for (let id; (id = soalBerikut(a, jawab)); ) keluar.push(id), (jawab[id] = { h1: keluar.length % 2 === 0 });
    expect(keluar).toEqual(a);
  });
  it('jatah soal terbagi sampai arena terakhir dan tidak pernah melebihi jumlahnya', () => {
    for (const n of [1, 4, 10, 30, 100]) {
      expect(jatahSoal(n, 3, 1)).toBe(n);
      expect(jatahSoal(n, 0, 0)).toBeGreaterThanOrEqual(1);
      expect(jatahSoal(n, 0, 1)).toBeLessThanOrEqual(Math.ceil(n * 0.28));
    }
  });
});
describe('nilai dan poin', () => {
  const poin = { q1: 10, q2: 20, q3: 10, q4: 10 };
  it('nilai ujian murni jumlah benar ÷ jumlah soal; bonus finis hanya masuk poin game', () => {
    const jawab = { q1: { p1: 'A', h1: true, t1: 5 }, q2: { p1: 'A', h1: false, t1: 9 }, q3: { p1: 'B', h1: true, t1: 7 } };
    const tanpa = skorBalap(jawab, poin, null);
    const dengan = skorBalap(jawab, poin, [{ bonus: 100 }, undefined, { bonus: 97 }]);
    expect(tanpa).toMatchObject({ skor: 200, benar: 2, salah: 1, selesai: 3, nilai: 50, terakhir: 9 });
    expect(dengan).toMatchObject({ skor: 397, dasar: 200, bonus: 197, nilai: 50 });
    expect(nilaiUjian(2, 3)).toBe(66.7);
    expect(nilaiUjian(0, 0)).toBe(0);
  });
  it('bonus menurut urutan waktu finis tiap arena', () => {
    const b = bonusBalap({ a5: { s0: 900, s1: 100 }, a2: { s0: 800 }, a9: { s0: 1000 } });
    expect(b[2][0]).toEqual({ ke: 1, bonus: 100 });
    expect(b[5][0].ke).toBe(2);
    expect(b[5][1].ke).toBe(1);
    expect(b[9][0].bonus).toBe(94);
    expect(bonusFinis(40)).toBe(10);
  });
  it('urutan balapan: arena, lalu waktu finis, lalu jarak', () => {
    const f = [0, 0, 0, 0];
    const daftar = [{ n: 'c', a: 1, d: 50, fin: f }, { n: 'd', a: 0, d: 900, fin: f }, { n: 'b', a: 1, d: 900, fin: [1, 700, 0, 0] }, { n: 'a', a: 1, d: 900, fin: [1, 600, 0, 0] }, { n: 'z', a: 2, d: -5, fin: [1, 800, 0, 0] }];
    expect(daftar.sort(lebihDepan).map((x) => x.n).join('')).toBe('zabcd');
  });
  it('yang tertinggal lebih sering mendapat Nitro atau Topeng Sakti; yang terdepan tidak pernah mendapat roket', () => {
    const p = (pos) => ((x) => (x.nitro + x.topeng) / Object.values(x).reduce((a, b) => a + b, 0))(peluang(pos, 33));
    expect(p(33)).toBeGreaterThan(p(1) * 1.8);
    for (let i = 0; i < 300; i++) expect(pilihItem(1, 33, i % 2 === 0)).not.toBe('roket');
  });
});
describe('satu Cup dengan bot dan wasit', () => {
  it('soal contoh sah: 30 soal, kunci A–D', () => {
    expect(SOAL_CONTOH).toHaveLength(30);
    expect(new Set(SOAL_CONTOH.map((s) => s.teks)).size).toBe(30);
    for (const s of SOAL_CONTOH) expect(s.opsi.length === 4 && 'ABCD'.includes(s.kunci)).toBe(true);
  });
  it('bot menamatkan 4 arena, semua soal terjawab, dan skor tim = jumlah anggotanya', async () => {
    const toko = new TokoLokal(null, null, 'guru');
    let jam = Date.now();
    toko.sekarang = () => jam;
    const s = await Sesi.buat(toko, { judul: 'Uji', mode: 'kelompok', tim: Object.keys(TIM), durasi: 60, ulang: false, cup: 'cosmic', soal: SOAL_CONTOH.slice(0, 6) });
    expect((await s.meta()).cup).toBe('cosmic');
    const w = new Wasit(s, await toko.baca(`${s.akar}/soal`), undefined, null, ATURAN_BALAP);
    const kelas = new KelasSimulasi(s);
    // jam bot dijalankan sendiri supaya ujinya cepat
    const asli = globalThis.setInterval;
    let langkah;
    globalThis.setInterval = (f) => ((langkah = f), 0);
    try {
      await kelas.isi(8, await s.meta());
    } finally {
      globalThis.setInterval = asli;
    }
    await s.mulai(await s.meta());
    await toko.perbarui({ [`${s.akar}/meta/mulai`]: jam, [`${s.akar}/meta/berakhir`]: jam + 3.6e6 });
    await tunggu(5);
    for (let i = 0; i < 700; i++) {
      jam += 1000;
      langkah();
      if (i % 5 === 0) await tunggu(0);
    }
    await tunggu(50);
    w.henti();
    kelas.henti();
    expect(w.baris).toHaveLength(8);
    for (const b of w.baris) {
      expect(b.selesai).toBe(6);
      expect(b.nilai).toBe(nilaiUjian(b.benar, 6));
      expect(Object.keys(w.meta.balap[`a${b.absen}`])).toHaveLength(4);
    }
    // tiap arena: bonus 100, 97, … dibagikan tepat sekali
    expect(w.baris.reduce((n, b) => n + b.bonus, 0)).toBe(4 * [1, 2, 3, 4, 5, 6, 7, 8].reduce((n, k) => n + bonusFinis(k), 0));
    const r = rekap(w.baris, w.meta);
    expect(r.kepala).toContain('Tim');
    expect(r.isi.map((x) => x[0])).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(r.isi[0]).toHaveLength(r.kepala.length);
    await w.kirim();
    expect((await toko.baca(`${s.akar}/papan`))[0].nilai).toBeTypeOf('number');
  }, 20000);
});
