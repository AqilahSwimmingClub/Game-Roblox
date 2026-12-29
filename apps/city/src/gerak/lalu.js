/** Lalu lintas ringan: mobil NPC berjalan menurut jam bersama, jadi letaknya sama di semua HP tanpa data tambahan. */
import { acakTitik } from '../../../ekspedisi/src/dunia/derau.js';

const { hypot, floor, atan2, min, max } = Math;
export const BENTUK_NPC = ['sedan', 'van', 'truk', 'angkot'];
const TITIK = 12;
export class LaluLintas {
  constructor(peta, jumlah = 150) {
    this.peta = peta;
    const simpang = Object.values(peta.simpang).filter((s) => s.ruas.length && s.ruas.some((e) => !['landasan', 'tanah', 'kayu'].includes(e.jenis)));
    this.mobil = Array.from({ length: jumlah }, (_, i) => {
      const a = simpang[floor(acakTitik(i, 91) * simpang.length)];
      // tujuannya tidak terlalu jauh, supaya tiap wilayah selalu kebagian mobil
      const dekat = simpang.filter((s) => hypot(s.x - a.x, s.z - a.z) < 1300 && s !== a);
      const b = dekat[floor(acakTitik(i, 57) * dekat.length)] ?? simpang[0];
      return { i, a, b, j: floor(acakTitik(i, 33) * 4), w: floor(acakTitik(i, 12) * 8), v: 9 + acakTitik(i, 71) * 5, awal: acakTitik(i, 5) * 900, x: 0, y: -99, z: 0, arah: 0, f: 0 };
    });
    this.siap = 0;
  }
  /** Rutenya disiapkan bertahap supaya tidak ada jeda saat mulai. */
  #siapkan() {
    const m = this.mobil[this.siap++];
    const r = this.peta.rute(m.a.x, m.a.z, m.b.x, m.b.z);
    // digeser ke lajur kiri dan diratakan jaraknya
    const p = [];
    let sisa = 0;
    for (let i = 1; i < r.titik.length; i++) {
      const [q, w] = [r.titik[i - 1], r.titik[i]];
      const d = hypot(w[0] - q[0], w[2] - q[2]);
      for (; sisa < d; sisa += TITIK) p.push([0, 1, 2].map((k) => q[k] + ((w[k] - q[k]) * sisa) / d));
      sisa -= d;
    }
    m.jalan = p.length > 12 ? p : null;
  }
  langkah(T) {
    if (this.siap < this.mobil.length) this.#siapkan();
    for (const m of this.mobil) {
      const p = m.jalan;
      if (!p) continue;
      const n = p.length - 1;
      const s = ((((T * m.v) / TITIK + m.awal) % (2 * n)) + 2 * n) % (2 * n);
      const pulang = s >= n;
      const u = pulang ? 2 * n - s : s;
      const i = min(n - 1, floor(u));
      const f = u - i;
      const [q, w] = [p[i], p[i + 1]];
      // arah diratakan antara potongan sebelum dan sesudah
      const [e, g] = [p[max(0, i - 1)], p[min(n, i + 2)]];
      const [ax, az, bx, bz] = [w[0] - e[0], w[2] - e[2], g[0] - q[0], g[2] - q[2]];
      const t = pulang ? -1 : 1;
      m.arah = atan2((ax + (bx - ax) * f) * t, (az + (bz - az) * f) * t);
      const [c, sn] = [Math.cos(m.arah), Math.sin(m.arah)];
      m.x = q[0] + (w[0] - q[0]) * f + c * 3;
      m.z = q[2] + (w[2] - q[2]) * f - sn * 3;
      m.y = q[1] + (w[1] - q[1]) * f;
      m.dongak = -Math.atan(((w[1] - q[1]) * t) / TITIK);
      m.f = min(1, u / 2, (n - u) / 2); // mengecil di ujung rute lalu berbalik
    }
  }
  /** Mobil NPC yang tersentuh kendaraan pemain, atau null. */
  sentuh(x, y, z, r) {
    for (const m of this.mobil) if (m.f > 0.8 && hypot(m.x - x, m.z - z) < r + 1.3 && Math.abs(m.y - y) < 3) return m;
    return null;
  }
}
