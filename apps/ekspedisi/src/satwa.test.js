import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TITIK, gerakkan, keSungai, penghalang, tinggiTanah } from './dunia/pulau.js';
import { JUMLAH_SATWA, SATWA, Satwa, sebarSatwa } from './dunia/satwa.js';
import { bentukSatwa, BENTUK } from './dunia/satwa-bentuk.js';

const duniaUji = (tingkat = 'sedang') => ({ tingkat, scene: new THREE.Scene(), kamera: new THREE.PerspectiveCamera(58, 1.8, 0.15, 620), animasi: [], kilau: null });
const jarak = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

describe('satwa pulau', () => {
  it('setiap jenis punya kawanan, di darat kering, dan tidak menutupi titik misi', () => {
    for (const bagian of [1, 0.55]) {
      const s = sebarSatwa(bagian);
      const misi = Object.entries(TITIK).flatMap(([z, l]) => (z === 'laut' ? [] : l));
      for (const [jenis, l] of Object.entries(s)) {
        expect(l.length, jenis).toBeGreaterThan(0);
        for (const h of l) {
          expect(tinggiTanah(h.x, h.z), jenis).toBeGreaterThan(0.15);
          expect(Math.min(...misi.map((m) => jarak(m, h))), jenis).toBeGreaterThan(SATWA[jenis].badan);
        }
      }
    }
    expect(sebarSatwa()).toEqual(sebarSatwa()); // sama di semua HP
  });

  it('bentuk ringan untuk HP lemah jauh lebih sedikit segitiganya', () => {
    const n = (r) => Object.keys(BENTUK).reduce((a, k) => a + bentukSatwa(k, r).attributes.position.count / 3, 0);
    expect(n(true)).toBeLessThan(n(false) * 0.65);
  });

  it('tiga menit berjalan sambil dikejar: tidak nyasar ke air, sungai, atau dinding, dan ringan dihitung', () => {
    const d = duniaUji();
    const s = new Satwa(d);
    const semua = Object.entries(s.darat).flatMap(([jenis, l]) => l.map((h) => ({ jenis, h, awal: { x: h.x, z: h.z } })));
    s.main = { x: 0, y: 3, z: 0, gerak: 'j' };
    s.temu = () => true;
    let lama = 0;
    let bingkai = 0;
    for (let t = 0; t < 180; t += 0.05) {
      // penjelajah melompat dari kawanan ke kawanan, tepat di sebelahnya
      const sasaran = semua[Math.floor(t / 1.5) % semua.length].h;
      Object.assign(s.main, { x: sasaran.x + 1.2, z: sasaran.z + 0.4, y: sasaran.y });
      d.kamera.position.set(s.main.x, s.main.y + 3, s.main.z + 6);
      d.kamera.lookAt(sasaran.x, sasaran.y, sasaran.z);
      const m = performance.now();
      for (const f of d.animasi) f(t, 0.05);
      lama += performance.now() - m;
      bingkai++;
    }
    for (const { jenis, h } of semua) {
      const j = SATWA[jenis];
      expect(Number.isFinite(h.x + h.y + h.z + h.arah + h.langkah), jenis).toBe(true);
      expect(tinggiTanah(h.x, h.z), jenis).toBeGreaterThan((j.rendah ?? 0.7) - 0.01);
      expect(keSungai(h.x, h.z), jenis).toBeGreaterThan(11.4);
      expect(penghalang(h.x, h.y + 0.4, h.z, 0), jenis).toBeFalsy();
    }
    const pindah = semua.filter(({ h, awal }) => jarak(h, awal) > 1).length;
    expect(pindah).toBeGreaterThan(semua.length * 0.6);
    expect(s.dikenal.size).toBeGreaterThanOrEqual(12);
    expect(s.dikenal.size).toBeLessThanOrEqual(JUMLAH_SATWA);
    console.log(`satwa: ${(lama / bingkai).toFixed(2)} ms per bingkai`);
    expect(lama / bingkai).toBeLessThan(4);
  });

  it('badan hewan besar tidak bisa ditembus', () => {
    const s = new Satwa(duniaUji());
    const h = s.darat.trex[0];
    const b = { x: h.x + 0.3, y: h.y, z: h.z };
    s.halangi(b);
    expect(jarak(b, h)).toBeGreaterThan(1);
    expect(gerakkan({ ...b }, 0.05, 0)).toBeTypeOf('boolean');
  });
});
