/** Aturan Jaga Benteng tanpa gambar: jalur musuh, gelombang, menara, tembakan, dan koin. */
const { min, max, hypot, floor } = Math;
export const MENARA = {
  ketapel: { nama: 'Ketapel', ket: 'Tembakan kuat', harga: 60, jarak: 5.2, jeda: 0.85, luka: 14, laju: 15 },
  air: { nama: 'Air Mancur', ket: 'Memperlambat', harga: 80, jarak: 4.6, jeda: 0.7, luka: 5, laju: 12, lambat: 1.8 },
  roket: { nama: 'Kembang Api', ket: 'Kena banyak', harga: 120, jarak: 6.2, jeda: 1.9, luka: 20, laju: 9, luas: 1.9 },
};
export const MUSUH = {
  lumpur: { nama: 'Lumpur', nyawa: 34, laju: 1.55, koin: 5, besar: 0.55, pukul: 1 },
  kumbang: { nama: 'Kumbang', nyawa: 24, laju: 2.7, koin: 5, besar: 0.5, pukul: 1 },
  gendut: { nama: 'Lumpur Gendut', nyawa: 120, laju: 1.05, koin: 12, besar: 0.85, pukul: 2 },
  raja: { nama: 'Raja Lumpur', nyawa: 900, laju: 0.72, koin: 60, besar: 1.5, pukul: 5 },
};
export const GELOMBANG = 8;
export const TINGKAT = 3;
/** Peta: jalur musuh dan tapak menara; lebar 28 (x) × 16 (z). */
export const PETA = [
  { nama: 'Lembah Hijau', jalur: [[-15, -4], [-8, -4], [-8, 4], [-1, 4], [-1, -4], [6, -4], [6, 3], [12, 3]], tapak: [[-10.5, -1.6], [-5.4, -4.6], [-5.6, 1.2], [-10.5, 4.2], [-3.4, 0.4], [1.6, 1.4], [1.6, -1.6], [3.4, -6.4], [8.6, -1.6], [8.4, 5.6], [3.6, 3.4]] },
  { nama: 'Gurun Emas', jalur: [[-15, 5], [-9, 5], [-9, -1], [-3, -1], [-3, 5], [4, 5], [4, -4], [12, -4]], tapak: [[-11.6, 2.2], [-6.4, 1.8], [-6.2, -3.6], [-0.9, 2.4], [-5.6, 6], [0.4, 7], [1.6, 1.6], [6.6, 1.2], [1.4, -3.4], [7.2, -1.4], [7.4, -6.6]] },
  { nama: 'Desa Salju', jalur: [[-15, 0], [-10, 0], [-10, -5], [-2, -5], [-2, 5], [7, 5], [7, -1], [12, -1]], tapak: [[-12.4, -2.6], [-7.4, -2.4], [-5, -2.4], [-7.4, 2.2], [-4.6, 1.4], [0.6, -3], [0.6, 2.4], [4.4, 2.4], [2.6, 7.2], [9.6, 2.4], [4.6, -1.4]] },
];

export function susunGelombang(n) {
  const isi = [];
  const tambah = (jenis, k, selang) => { for (let i = 0; i < k; i++) isi.push({ jenis, selang }); };
  tambah('lumpur', 4 + n, max(0.75, 1.5 - n * 0.09));
  if (n >= 2) tambah('kumbang', floor(n * 1.2), 0.7);
  if (n >= 3) tambah('gendut', floor(n / 2), 2);
  if (n % GELOMBANG === 0) tambah('raja', 1, 2.5);
  return isi;
}
export const kuatGelombang = (n) => 1 + (n - 1) * 0.2;

export class Tempur {
  constructor(peta, { koin = 130, nyawa = 10 } = {}) {
    Object.assign(this, { peta, koin, nyawa, gelombang: 0, musuh: [], menara: [], peluru: [], antre: [], tamat: null, kalah: 0, kejadian: [] });
    this.ruas = [];
    this.panjang = 0;
    for (let i = 1; i < peta.jalur.length; i++) {
      const [[a, b], [c, d]] = [peta.jalur[i - 1], peta.jalur[i]];
      const p = hypot(c - a, d - b);
      this.ruas.push({ a, b, dx: (c - a) / p, dz: (d - b) / p, p, awal: this.panjang });
      this.panjang += p;
    }
  }
  titik(s) {
    const r = this.ruas.find((x) => s <= x.awal + x.p) ?? this.ruas.at(-1);
    const t = min(r.p, max(0, s - r.awal));
    return { x: r.a + r.dx * t, z: r.b + r.dz * t, dx: r.dx, dz: r.dz };
  }
  get berjalan() {
    return this.antre.length > 0 || this.musuh.length > 0;
  }
  mulaiGelombang() {
    if (this.berjalan || this.tamat || this.gelombang >= GELOMBANG) return false;
    this.gelombang++;
    let t = 0;
    this.antre = susunGelombang(this.gelombang).map((x) => ({ jenis: x.jenis, t: (t += x.selang) }));
    this.jam = 0;
    return true;
  }
  harga(m) {
    return m.tingkat >= TINGKAT ? null : Math.round((MENARA[m.jenis].harga * (0.7 + m.tingkat * 0.35)) / 5) * 5;
  }
  pasang(tapak, jenis) {
    const h = MENARA[jenis].harga;
    if (this.koin < h || this.menara.some((m) => m.tapak === tapak)) return null;
    this.koin -= h;
    const [x, z] = this.peta.tapak[tapak];
    const m = { tapak, jenis, tingkat: 1, x, z, jam: 0, arah: 0, modal: h, id: Math.random() };
    this.menara.push(m);
    return m;
  }
  naik(m) {
    const h = this.harga(m);
    if (h === null || this.koin < h) return false;
    this.koin -= h;
    m.modal += h;
    m.tingkat++;
    return true;
  }
  jual(m) {
    this.koin += this.nilaiJual(m);
    this.menara = this.menara.filter((x) => x !== m);
  }
  nilaiJual(m) {
    return floor((m.modal * 0.7) / 5) * 5;
  }
  jarak(m) {
    return MENARA[m.jenis].jarak + (m.tingkat - 1) * 0.6;
  }
  langkah(dt) {
    if (this.tamat) return;
    if (this.antre.length) {
      this.jam += dt;
      while (this.antre.length && this.antre[0].t <= this.jam) {
        const { jenis } = this.antre.shift();
        const n = MUSUH[jenis].nyawa * kuatGelombang(this.gelombang);
        this.musuh.push({ jenis, s: 0, nyawa: n, penuh: n, lambat: 0, kena: 0, sisi: ((this.kalah + this.antre.length) % 3) * 0.35 - 0.35, ...this.titik(0) });
      }
    }
    for (const e of this.musuh) {
      e.lambat = max(0, e.lambat - dt);
      e.kena = max(0, e.kena - dt);
      e.s += MUSUH[e.jenis].laju * (e.lambat > 0 ? 0.5 : 1) * dt;
      Object.assign(e, this.titik(e.s));
      if (e.s >= this.panjang) {
        e.lolos = true;
        this.nyawa = max(0, this.nyawa - MUSUH[e.jenis].pukul);
        this.kejadian.push({ jenis: 'bobol', x: e.x, z: e.z });
      }
    }
    this.musuh = this.musuh.filter((e) => !e.lolos);
    if (this.nyawa <= 0) return (this.tamat = 'kalah');
    for (const m of this.menara) {
      const M = MENARA[m.jenis];
      m.jam -= dt;
      let sasaran = null;
      const j = this.jarak(m);
      // yang paling dekat ke benteng dulu; air mendahulukan yang belum lambat
      for (const e of this.musuh) if (hypot(e.x - m.x, e.z - m.z) <= j && (!sasaran || (M.lambat ? (e.lambat > 0) - (sasaran.lambat > 0) || sasaran.s - e.s : sasaran.s - e.s) < 0)) sasaran = e;
      if (!sasaran) continue;
      m.arah = Math.atan2(sasaran.x - m.x, sasaran.z - m.z);
      if (m.jam > 0) continue;
      m.jam = M.jeda * (1 - (m.tingkat - 1) * 0.1);
      this.peluru.push({ jenis: m.jenis, x: m.x, z: m.z, y: 2, e: sasaran, luka: M.luka * 1.65 ** (m.tingkat - 1), t: 0 });
      this.kejadian.push({ jenis: 'tembak', m });
    }
    for (const p of this.peluru) {
      const M = MENARA[p.jenis];
      const [dx, dz] = [p.e.x - p.x, p.e.z - p.z];
      const d = hypot(dx, dz);
      const maju = M.laju * dt;
      p.t += dt;
      if (d > maju && p.t < 3) {
        p.x += (dx / d) * maju;
        p.z += (dz / d) * maju;
        p.y = 0.6 + min(2.2, d * 0.45);
        p.dx = dx / d;
        p.dz = dz / d;
        continue;
      }
      p.habis = true;
      const korban = M.luas ? this.musuh.filter((e) => hypot(e.x - p.e.x, e.z - p.e.z) <= M.luas) : [p.e];
      for (const e of korban) {
        e.nyawa -= p.luka;
        e.kena = 0.12;
        if (M.lambat) e.lambat = M.lambat;
      }
      this.kejadian.push({ jenis: 'kena', senjata: p.jenis, x: p.e.x, z: p.e.z });
    }
    this.peluru = this.peluru.filter((p) => !p.habis);
    for (const e of this.musuh)
      if (e.nyawa <= 0) {
        this.koin += MUSUH[e.jenis].koin;
        this.kalah++;
        this.kejadian.push({ jenis: 'gugur', x: e.x, z: e.z, musuh: e.jenis });
      }
    this.musuh = this.musuh.filter((e) => e.nyawa > 0);
    if (this.gelombang >= GELOMBANG && !this.berjalan) this.tamat = 'menang';
  }
  skor() {
    return this.kalah * 15 + this.nyawa * 60 + this.gelombang * 40;
  }
}
