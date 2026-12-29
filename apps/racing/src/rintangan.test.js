import { describe, expect, it } from 'vitest';
import { ARENA } from './dunia/arena.js';
import { Lintasan, PINTAS, bungkus, bungkusJarak } from './dunia/lintasan.js';
import { kartBaru, langkah, pental } from './balap/fisika.js';
import { ArahSalah, JEMPUT, PERINGATAN, Putaran } from './balap/putaran.js';
import { BENDA, bagian, permukaan, sentuh } from './balap/rintangan.js';
import { KELAS } from './data/pembalap.js';

const L = Object.fromEntries(Object.values(ARENA).map((a) => [a.id, new Lintasan(a)]));
const S = KELAS.balanced;
const semua = Object.keys(ARENA);

describe('validasi putaran', () => {
  const jalan = (q, d0, d1) => {
    const e = [];
    const s = Math.sign(d1 - d0) * 1.1;
    for (let d = d0; s > 0 ? d < d1 : d > d1; d += s) {
      const x = q.langkah(d, d + s);
      if (x) e.push(x);
    }
    return e;
  };
  it('tiga gerbang berurutan lalu garis start = satu putaran', () => {
    expect(jalan(new Putaran(900, -20), -20, 1810)).toEqual(['gerbang', 'gerbang', 'gerbang', 'putaran', 'gerbang', 'gerbang', 'gerbang', 'putaran']);
  });
  it('berbalik arah di garis start tidak menambah putaran', () => {
    const q = new Putaran(900, -20);
    expect(jalan(q, -20, 30)).toEqual([]);
    for (let i = 0; i < 5; i++) expect([...jalan(q, 30, -200), ...jalan(q, -200, 30)]).toEqual([]);
    expect(jalan(q, 30, -1900)).toEqual([]);
    expect(jalan(q, -1900, 30)).toEqual([]);
    expect(q.lap).toBe(0);
  });
  it('meloncati gerbang tidak sah; mundur lalu maju tidak menghitung gerbang dua kali', () => {
    const q = new Putaran(900, 0);
    expect(jalan(q, 1, 240)).toEqual(['gerbang']);
    expect([...jalan(q, 240, 100), ...jalan(q, 100, 260)]).toEqual([]);
    expect(q.langkah(890, 901)).toBe('taksah');
    expect(q.lap).toBe(0);
  });
  it('dimuat ulang di tengah jalan: putaran dan gerbang yang sudah lewat tetap diakui', () => {
    const q = new Putaran(900, 900 + 500);
    expect([q.lap, q.gerbang]).toEqual([1, 2]);
    expect(jalan(q, 1400, 1805)).toEqual(['gerbang', 'putaran']);
  });
  it('titik penyelamatan selalu di belakang kart dan tidak lebih jauh dari seperenam belas putaran', () => {
    const q = new Putaran(900, -10);
    for (let d = -10; d < 2600; d += 0.7) {
      q.langkah(d, d + 0.7);
      expect(q.tempat).toBeLessThanOrEqual(Math.max(1, d) + 1.8);
      expect(d - q.tempat).toBeLessThan(900 / 16 + 1);
    }
  });
});

describe('salah arah', () => {
  it('peringatan setelah 2 detik, dijemput sebelum 4 detik, dan batal begitu kembali benar', () => {
    const a = new ArahSalah();
    const e = {};
    for (let t = 0; t < 4; t += 0.05) for (const x of [a.langkah(0.05, -6, 0)]) if (x) e[x] ??= t;
    expect(e.awas).toBeGreaterThan(PERINGATAN - 0.1);
    expect(e.jemput).toBeCloseTo(JEMPUT, 0);
    a.langkah(2.5, 5, Math.PI);
    expect(a.tampil).toBe(true);
    a.langkah(0.05, 12, 0);
    expect(a.tampil).toBe(false);
  });
  it('kart yang ditabrakkan terus ke pagar akhirnya bisa berbalik; belokan biasa tidak', () => {
    const t = L.pantai;
    const k = kartBaru({ v: 30, d: 20 });
    let berbalik = 0;
    for (let i = 0; i < 60 * 7; i++) langkah(k, { belok: 1, gas: true }, 1 / 60, t, S), k.maju < -1 && berbalik++;
    expect(berbalik).toBeGreaterThan(20);
    for (const id of semua) {
      const q = kartBaru({ v: 30 });
      for (let i = 0; i < 60 * 40; i++) {
        langkah(q, { belok: Math.sin(i * 0.05) > 0 ? 1 : -1, gas: true }, 1 / 60, L[id], S);
        expect(Math.cos(q.psi)).toBeGreaterThan(0.5);
      }
    }
  });
  it('rem lalu mundur, dan melaju lagi setelah dilepas', () => {
    const k = kartBaru({ v: 30, d: 60 });
    for (let i = 0; i < 180; i++) langkah(k, { belok: 0, gas: true, rem: true }, 1 / 60, L.tol, S);
    expect(k.v).toBeCloseTo(-8, 0);
    for (let i = 0; i < 120; i++) langkah(k, { belok: 0, gas: true }, 1 / 60, L.tol, S);
    expect(k.v).toBeGreaterThan(15);
  });
});

describe('rintangan', () => {
  it.each(semua)('%s: letaknya tidak menimpa kotak soal, tanjakan, garis start, atau mulut jalan pintas', (id) => {
    const t = L[id];
    expect(t.rintangan.length).toBeGreaterThanOrEqual(3);
    for (const r of t.rintangan) {
      if (r.j === 'lewat') {
        expect(r.d).toBeGreaterThan(60);
        expect(r.d1).toBeLessThan(t.panjang - 15);
        continue;
      }
      const luas = r.d1 > r.d;
      expect(r.d, `${r.j} ${r.f}`).toBeGreaterThan(70);
      expect(r.d1).toBeLessThan(t.panjang - 20);
      for (const b of t.benda.kotak) expect(luas || Math.abs(bungkusJarak(r.d - b.d, t.panjang)) > 14, `${r.j} ${r.f} kotak ${b.d}`).toBe(true);
      // tepat setelah tanjakan, anak masih di udara dan tidak bisa menghindar
      for (const b of t.benda.lompat) if (!b.pintas && !luas) expect(bungkusJarak(r.d - b.d, t.panjang) < -10 || bungkusJarak(r.d - b.d, t.panjang) > 24, `${r.j} ${r.f} lompat ${b.d}`).toBe(true);
      for (const x of t.rintangan) if (x.no > r.no && x.j !== 'lewat' && BENDA.includes(x.j) && BENDA.includes(r.j)) expect(Math.abs(bungkusJarak(r.d - x.d, t.panjang))).toBeGreaterThan(30);
    }
  });
  it.each(semua)('%s: setiap saat selalu ada celah selebar kart', (id) => {
    const t = L[id];
    for (const r of t.rintangan.filter((x) => BENDA.includes(x.j) && x.j !== 'lewat'))
      for (let T = 0; T < 12; T += 0.1) {
        const b = bagian(r, T, t.panjang).filter((x) => x.aktif);
        let celah = 0;
        for (let l = -8; l <= 8; l += 0.5) if (b.every((x) => Math.abs(x.l - l) > x.w + 0.7)) celah++;
        expect(celah, `${r.j} detik ${T}`).toBeGreaterThan(4);
      }
  });
  it('sentuhan hanya memperlambat sebentar dan kart lalu melaju lagi', () => {
    const t = L.tol;
    const k = kartBaru({ v: 36, d: 100 });
    pental(k, 1);
    let lambat = 0;
    for (let i = 0; i < 60 * 4; i++) langkah(k, { belok: 0, gas: true }, 1 / 60, t, S), k.v < 18 && (lambat += 1 / 60);
    expect(lambat).toBeLessThan(2);
    expect(k.v).toBeGreaterThan(30);
    expect(k.d).toBeGreaterThan(150);
  });
  it('lompatan tinggi melewati batu; lumpur, es, dan angin terasa hanya di tempatnya', () => {
    const batu = L.hutan.rintangan.find((r) => r.j === 'gelinding');
    const b = bagian(batu, 1, L.hutan.panjang)[0];
    expect(sentuh(L.hutan.rintangan, { d: b.d, l: b.l, h: 0 }, 1, L.hutan.panjang)?.r).toBe(batu);
    expect(sentuh(L.hutan.rintangan, { d: b.d + L.hutan.panjang * 2, l: b.l, h: 0 }, 1, L.hutan.panjang)?.r).toBe(batu);
    expect(sentuh(L.hutan.rintangan, { d: b.d, l: b.l, h: 3 }, 1, L.hutan.panjang)).toBe(null);
    const lumpur = L.rawa.rintangan.find((r) => r.j === 'lumpur');
    expect(permukaan(L.rawa.rintangan, { d: lumpur.d, l: lumpur.l, h: 0 }, 1, L.rawa.panjang).lambat).toBeLessThan(0.7);
    expect(permukaan(L.rawa.rintangan, { d: lumpur.d, l: -lumpur.l, h: 0 }, 1, L.rawa.panjang).lambat).toBe(1);
    const es = L.salju.rintangan.find((r) => r.j === 'licin');
    expect(permukaan(L.salju.rintangan, { d: es.d + 9, l: 0, h: 0 }, 1, L.salju.panjang).cengkeram).toBe(0.5);
    const angin = L.ngarai.rintangan.find((r) => r.j === 'angin');
    expect(Math.abs(permukaan(L.ngarai.rintangan, { d: angin.d + 20, l: 0, h: 0 }, 1, L.ngarai.panjang).angin)).toBeGreaterThan(0.5);
  });
});

describe('jalan pintas', () => {
  /** Menyetir mengikuti jalur pintas, seperti anak yang mengenalnya. */
  const lewat = (id, v, nitro) => {
    const t = L[id];
    const c = t.pintas;
    const o = { cengkeram: ARENA[id].cengkeram, gravitasi: ARENA[id].gravitasi };
    const k = kartBaru({ d: c.d0 - 30, l: 5 * c.sisi, v });
    const e = {};
    let detik = 0;
    for (; k.d < c.d1 + 5 && detik < 30; detik += 1 / 60) {
      const q = t.pintasDi(k.d + 7);
      const tuju = q ? q.l : 6 * c.sisi;
      if (nitro && k.d > c.d0 + 5) (k.turbo = 1), (k.kuat = 0.46);
      const m = { belok: Math.max(-1, Math.min(1, (tuju - k.l) * 0.22 - bungkus(k.psi) * 0.9 + t.lengkung(k.d + 9) * 18)), gas: v > 20 || k.v < v };
      if (v < 20) o.batas = v / S.vmaks;
      for (const x of langkah(k, m, 1 / 60, t, S, o)) e[x] = (e[x] ?? 0) + 1;
      expect(Math.abs(k.l)).toBeLessThanOrEqual(PINTAS.jauh + PINTAS.lebar + 0.01);
    }
    return { detik, e, k };
  };
  it.each(semua)('%s: tembus dengan lompatan atau Nitro, dan lebih cepat dari jalan utama', (id) => {
    const t = L[id];
    const r = lewat(id, 35, t.pintas.jenis === 'nitro');
    expect(r.k.d).toBeGreaterThan(t.pintas.d1);
    expect(r.e.jatuh ?? 0).toBe(0);
    if (t.pintas.jenis === 'nitro') expect(r.e).toMatchObject({ petiTembus: 1 });
    else expect(r.e.lompat).toBeGreaterThanOrEqual(1);
    const biasa = (t.pintas.d1 - t.pintas.d0 + 35) / S.vmaks;
    expect(r.detik, `pintas ${r.detik.toFixed(1)} biasa ${biasa.toFixed(1)}`).toBeLessThan(biasa);
  });
  it('terlalu pelan: jatuh ke jurang; tanpa Nitro: tertahan peti', () => {
    expect(lewat('pantai', 14, false).e.jatuh).toBeGreaterThan(0);
    expect(lewat('gurun', 35, false).e).toMatchObject({ petiTabrak: 1 });
  });
  it('di luar jalan pintas, tepi jalan tetap tertutup', () => {
    for (const id of semua) {
      const t = L[id];
      for (let d = 0; d < t.panjang; d += 3) if (!t.pintasDi(d)) expect(t.batas(d, 10)).toMatchObject({ kiri: -11, kanan: 11 });
    }
  });
});
