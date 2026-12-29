/** Pemandu jalan: rute GPS ke tujuan, jarak tersisa, dan deteksi SALAH ARAH. Tanpa Three.js supaya bisa diuji. */
const { hypot, min } = Math;
const JEDA_RUTE = 0.6;
export class Pandu {
  constructor(peta) {
    this.peta = peta;
    this.tujuan(null);
  }
  tujuan(t) {
    Object.assign(this, { t, rute: null, jarak: Infinity, terbaik: Infinity, sejak: 0, jauhi: 0, salah: false, nanti: 0 });
  }
  /** Setelah dipindahkan (drone, bus kilat) hitungannya dimulai lagi. */
  ulang() {
    this.tujuan(this.t);
  }
  /** Mengembalikan true ketika peringatan baru muncul. */
  langkah(dt, { x, y, z, v, udara }) {
    const { t } = this;
    if (!t) return false;
    this.nanti -= dt;
    if (udara) {
      Object.assign(this, { rute: null, jarak: hypot(t.x - x, t.z - z), salah: false, jauhi: 0, terbaik: Infinity });
      return false;
    }
    if (this.nanti > 0) return false;
    this.nanti = JEDA_RUTE;
    const lurus = hypot(t.x - x, t.z - z);
    this.rute = this.peta.rute(x, z, t.x, t.z, y + 1);
    const jarak = lurus < 40 ? lurus : this.rute.jarak;
    const lalu = this.jarak;
    this.jarak = jarak;
    if (jarak < this.terbaik) {
      Object.assign(this, { terbaik: jarak, jauhi: 0, salah: false });
      return false;
    }
    if (jarak < lalu - 0.5) {
      // sudah berbalik mendekat: peringatan hilang, patokannya mengikuti
      Object.assign(this, { jauhi: 0, salah: false, terbaik: jarak });
      return false;
    }
    if (jarak > lalu + 1 && Math.abs(v) > 5) this.jauhi += JEDA_RUTE;
    const baru = !this.salah && this.jauhi >= 3 && jarak > this.terbaik + 40 && lurus > 45;
    if (baru) this.salah = true;
    return baru;
  }
  /** Lama melaju ke arah yang salah (detik). */
  get lama() {
    return this.salah ? this.jauhi - 3 : 0;
  }
  /** Titik-titik panah penunjuk arah yang benar: [{ x, y, z, a }]. */
  panah(n = 4) {
    const r = this.rute;
    if (!r || r.titik.length < 2) return [];
    const isi = [];
    for (let k = 1; k <= n; k++) {
      const i = min(r.titik.length - 1, k * 2);
      const [q, w] = [r.titik[i - 1], r.titik[i]];
      isi.push({ x: w[0], y: w[1], z: w[2], a: Math.atan2(w[0] - q[0], w[2] - q[2]) });
      if (i === r.titik.length - 1) break;
    }
    return isi;
  }
}
/** Apakah tahap misi tercapai; k = Kendara, diam = detik berhenti di tempatnya. */
export function tahapTercapai(t, k, diam) {
  const d = hypot(k.x - t.x, k.z - t.z);
  const tinggi = k.y - t.y;
  if (t.j === 'berhenti') return d < t.r && Math.abs(tinggi) < 6 && diam > 0.7;
  if (t.j === 'mendarat') return d < t.r && Math.abs(tinggi) < 5 && !k.terbang && diam > 0.7;
  if (t.j === 'kaki') return d < t.r && Math.abs(tinggi) < 5 && !!k.kaki;
  if (t.j === 'cincin') return d < t.r && Math.abs(tinggi + 1) < 7;
  if (t.j === 'lompat') return d < t.r && tinggi > 0.9 && tinggi < 16;
  return d < t.r && tinggi < 26;
}
