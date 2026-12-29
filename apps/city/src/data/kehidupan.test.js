import { describe, expect, it } from 'vitest';
import { bentukAcara } from '../dunia/acara3d.js';
import { bentukHewan } from '../dunia/satwa-kota.js';
import { Kendara } from '../gerak/fisika.js';
import { JALAN_KAKI, nomorKendaraan } from '../gerak/kendaraan.js';
import { isiPulau } from '../peta/isi.js';
import { SATWA, SUSUNAN, Kehidupan, sikapWarga } from './kehidupan.js';

const P = isiPulau();
const { peta } = P;
const TEMPAT = { kota: [40, -60], pantai: [1040, 100], hutan: [-1140, -1000], salju: [-350, -2150], bandara: [-930, 800], masa: [340, -1240] };
const muat = ([x, z], o = {}) => { const H = new Kehidupan(P, o); H.muat(x, z, true); return H; };
const isi = (H) => [...H.sel.values()];
const diam = { belok: 0, gas: 0, rem: false, drift: false, nitro: false, naik: 0, jx: 0, jy: 0, arah: 0 };

describe('kehidupan pulau', () => {
  it('setiap wilayah berpenghuni: ada satwa dan ada warga, juga pada HP lemah', () => {
    for (const [nama, t] of Object.entries(TEMPAT)) {
      const s = isi(muat(t, { padat: 0.8, jauh: 130 }));
      expect(s.flatMap((q) => q.hewan).length, `hewan ${nama}`).toBeGreaterThan(12);
      expect(s.flatMap((q) => q.acara).flatMap((a) => a.orang).length, `orang ${nama}`).toBeGreaterThan(12);
    }
    const jenis = (t) => new Set(isi(muat(t, { jauh: 300 })).flatMap((q) => q.hewan.map((e) => e.jenis)));
    for (const j of ['pinguin', 'beruang', 'rubah', 'anjinglaut']) expect(jenis(TEMPAT.salju)).toContain(j);
    for (const j of ['rusa', 'monyet', 'gajah', 'harimau', 'komodo']) expect(jenis(TEMPAT.hutan)).toContain(j);
    for (const j of ['lumba', 'camar', 'ikan']) expect(jenis(TEMPAT.pantai)).toContain(j);
  });
  it('letaknya selalu sama, dan kegiatan warga tidak pernah di tengah jalan atau di dalam bangunan', () => {
    const s = (H) => isi(H).map((q) => [q.hewan.map((e) => [e.jenis, e.x, e.z]), q.acara.map((a) => [a.jenis, a.x, a.z])]);
    for (const t of Object.values(TEMPAT)) {
      const H = muat(t);
      expect(s(muat(t))).toEqual(s(H));
      for (const a of isi(H).flatMap((q) => q.acara)) {
        if (a.y > 0.5) for (const o of a.orang) expect(peta.jalanDi(a.x + o.x, a.z + o.z, 1e9, 0, {}), a.jenis).toBeFalsy();
        if (a.jenis === 'renang') expect(peta.tanah(a.x, a.z)).toBeLessThan(-1);
        for (const b of a.benda) expect(b.j === 'perahu' || bentukAcara(b.j).attributes.position.count).toBeTruthy();
      }
    }
  });
  it('hewan bergerak, tidak masuk jalan, dan selalu menghindar dari kendaraan yang ngebut', () => {
    const H = muat(TEMPAT.hutan);
    const semua = isi(H).flatMap((q) => q.hewan).filter((e) => !e.J.medan);
    const awal = semua.map((e) => [e.x, e.z]);
    const [cx, cz] = TEMPAT.hutan;
    for (let i = 0; i < 30 * 30; i++) H.langkah(1 / 30, i / 30, { x: cx, z: cz, y: 0, v: 0, r: 0.45, kaki: true });
    expect(semua.filter((e, i) => Math.hypot(e.x - awal[i][0], e.z - awal[i][1]) > 1).length).toBeGreaterThan(semua.length * 0.6);
    const mobil = { x: 0, z: 0, y: 0, v: 20, r: 1.5, kaki: false };
    let tersenggol = 0;
    for (let i = 0; i < 30 * 40; i++) {
      const e = semua[(i / 90) | 0];
      if (e && i % 90 === 0) Object.assign(mobil, { x: e.x - 20, z: e.z, y: e.y });
      mobil.x += 20 / 30;
      H.langkah(1 / 30, i / 30, mobil);
      for (const q of isi(H).flatMap((c) => c.hewan)) if (!q.J.medan && Math.hypot(q.x - mobil.x, q.z - mobil.z) < 1.4 && Math.abs(q.y - mobil.y) < 2) tersenggol++;
    }
    expect(tersenggol).toBe(0);
    for (const e of semua) expect(Number.isFinite(e.x + e.y + e.z + e.a)).toBe(true), expect(peta.tanah(e.x, e.z)).toBeGreaterThan(-0.4);
  });
  it('burung terbang saat didekati lalu turun lagi, dan yang dekat dikenali', () => {
    const H = muat(TEMPAT.pantai, { jauh: 250 });
    const c = isi(H).flatMap((q) => q.hewan).find((e) => e.jenis === 'camar');
    const k = { x: c.x + 3, z: c.z, y: c.y, v: 0, r: 0.45, kaki: true };
    expect(H.langkah(1 / 30, 0, k)).toBe('camar');
    for (let i = 0; i < 90; i++) H.langkah(1 / 30, i / 30, k);
    expect(c.y - peta.tanah(c.rx, c.rz)).toBeGreaterThan(5);
    k.x += 60;
    for (let i = 0; i < 600; i++) H.langkah(1 / 30, i / 30, k);
    expect(c.y - peta.tanah(c.x, c.z)).toBeLessThan(0.1);
  });
  it('semua satwa punya nama, fakta, dan bentuk; semua sikap warga sah', () => {
    for (const [j, s] of Object.entries(SATWA)) {
      expect(s.nama && s.fakta.length > 15).toBeTruthy();
      expect(bentukHewan(j, true).attributes.aGerak, j).toBeTruthy();
    }
    for (const j of ['camarT', 'merpatiT']) expect(bentukHewan(j, true).attributes.position.count).toBeGreaterThan(50);
    for (const s of ['jalan', 'lari', 'kayuh', ...Object.values(SUSUNAN).flatMap((q) => q.orang.map((o) => o.sikap))]) for (const t of [0, 1.7, 9]) expect(sikapWarga(s, t).slice(0, 10).every((v) => Math.abs(v) < 4.5), s).toBe(true);
  });
});

describe('air', () => {
  const kaki = (x, z) => { const k = new Kendara(P, 0); k.ganti(JALAN_KAKI); k.taruh(x, z, 0, -0.95); return k; };
  it('dari laut, danau, dan sungai siswa selalu bisa berenang ke darat', () => {
    let coba = 0;
    for (let x = -2100; x < 1400; x += 110)
      for (let z = -2800; z < 2600; z += 110) {
        const h = peta.tanah(x, z);
        if (h > -1.2 || peta.jalanDi(x, z, 1e9, 6, {})) continue;
        // arah darat terdekat
        let arah = null;
        for (let r = 6; r < 60 && arah === null; r += 6) for (let a = 0; a < 6.28; a += 0.39) if (peta.tanah(x + Math.sin(a) * r, z + Math.cos(a) * r) > 0.8) { arah = a; break; }
        if (arah === null) continue;
        coba++;
        const k = kaki(x, z);
        for (let i = 0; i < 30 * 30 && !(peta.tanah(k.x, k.z) > 0.3 && !k.renang); i++) k.langkah(1 / 30, { ...diam, jy: 1, arah, drift: true });
        expect(peta.tanah(k.x, k.z), `naik ke darat dari ${x},${z}`).toBeGreaterThan(0.3);
      }
    expect(coba).toBeGreaterThan(60);
  });
  it('menyelam sampai dekat dasar, lalu naik lagi ke permukaan', () => {
    const k = kaki(-1400, 1600);
    for (let i = 0; i < 150; i++) k.langkah(1 / 30, { ...diam, jy: 1, naik: -1 });
    expect(k.dalam).toBeGreaterThan(4);
    expect(k.y).toBeGreaterThan(peta.tanah(k.x, k.z) + 0.5);
    expect(k.renang).toBe(true);
    for (let i = 0; i < 120; i++) k.langkah(1 / 30, { ...diam, naik: 1 });
    expect(k.dalam).toBe(0);
    expect(k.y).toBeGreaterThan(-1.2);
  });
  it('air dangkal boleh dilewati mobil tanpa mengapung', () => {
    let titik = null;
    for (let x = 1000; x < 1300 && !titik; x += 0.5) if (peta.tanah(x, 60) < -0.6 && peta.tanah(x, 60) > -0.9) titik = x;
    const k = new Kendara(P, 0);
    k.ganti(nomorKendaraan('buggy'));
    k.taruh(titik, 60, 0, peta.tanah(titik, 60));
    for (let i = 0; i < 90; i++) k.langkah(1 / 30, diam);
    expect(k.kejadian.some((e) => e[0] === 'tenggelam')).toBe(false);
    expect(k.y).toBeLessThan(-0.4);
  });
});
