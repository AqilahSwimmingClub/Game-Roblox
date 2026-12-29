import { expect, it } from 'vitest';
import { BATU_GUA, GUA, gerakkan, menutup, tinggiTanah } from './dunia/pulau.js';
import { Pemain } from './main/pemain.js';
import { bebasPandang } from './main/pandang.js';

it('Gua Kristal: pemain tidak bisa masuk ke dalam batu yang terlihat', () => {
  for (let a = 0; a < 6.28; a += 0.2) {
    const b = { x: GUA.x, y: GUA.y, z: GUA.z };
    for (let i = 0; i < 90; i++) {
      gerakkan(b, Math.cos(a) * 0.15, Math.sin(a) * 0.15);
      b.y = tinggiTanah(b.x, b.z);
      for (const g of BATU_GUA) expect(Math.hypot(b.x - g.x, b.z - g.z)).toBeGreaterThan(g.r + 0.2);
    }
  }
});
it('Gua Kristal: dinding tidak menutupi pemain dari kamera, dari arah mana pun ia berjalan', () => {
  let [hilang, semua] = [0, 0];
  for (let a = 0; a < 6.28; a += 0.4)
    for (const yaw of [0, 1.6, 3.1, 4.7]) {
      const o = {};
      const p = new Pemain(o);
      p.pindah(GUA.x, GUA.z);
      p.yaw = yaw;
      p.kam = null;
      const kam = { position: { set: (x, y, z) => Object.assign(kam, { x, y, z }) }, lookAt() {} };
      for (let i = 0; i < 150; i++) {
        const t = a - p.yaw; // tetap berjalan ke arah a, menempel di dinding
        p.langkah(1 / 30, { x: Math.sin(t), y: Math.cos(t), lari: false, geser: [0, 0] });
        p.kamera(kam, 1 / 30);
        semua++;
        if (bebasPandang(menutup, { x: o.x, y: o.y + 1.5, z: o.z }, kam) < 1) hilang++;
      }
    }
  expect(hilang / semua).toBeLessThan(0.04);
});
