/**
 * Pengawas putaran: gerbang tak terlihat di 25%, 50%, 75%. Putaran sah hanya bila ketiganya dilewati berurutan sebelum garis start,
 * jadi berbalik arah di garis start tidak menghasilkan apa-apa. Murni angka.
 */
export const TITIK = 16; // titik penyelamatan tiap putaran; titik ke-4, 8, 12 adalah gerbang
export const GERBANG = 3;
const { floor, max } = Math;

export class Putaran {
  /** d = jarak saat mulai atau saat halaman dimuat ulang. */
  constructor(panjang, d = 0) {
    this.p = panjang;
    this.lap = max(0, floor(d / panjang)); // putaran sah yang sudah selesai
    this.gerbang = d > 0 ? floor(((d / panjang) % 1) * (GERBANG + 1)) : 0;
    this.titik = max(0, floor((d / panjang) * TITIK));
  }
  /** Kart bergerak dari d0 ke d1. Hasil: 'gerbang', 'putaran', 'taksah' (garis start tanpa gerbang lengkap), atau null. */
  langkah(d0, d1) {
    if (d1 <= d0) return null;
    const { p } = this;
    // jaring pengaman: kart sudah melewati garis start tanpa tercatat. Dikembalikan satu putaran, supaya tetap bisa finis
    if (d0 >= (this.lap + 1) * p) return 'taksah';
    const lewat = (x) => d0 < x && d1 >= x;
    const t = ((this.titik + 1) * p) / TITIK;
    if (lewat(t)) this.titik++;
    if (this.gerbang < GERBANG && lewat(this.lap * p + ((this.gerbang + 1) * p) / (GERBANG + 1))) return this.gerbang++, 'gerbang';
    if (!lewat((this.lap + 1) * p)) return null;
    if (this.gerbang < GERBANG) return 'taksah';
    this.lap++;
    this.gerbang = 0;
    return 'putaran';
  }
  /** Tempat drone menurunkan kart: titik terakhir yang dilewati dengan arah benar. */
  get tempat() {
    return (this.titik * this.p) / TITIK + 1;
  }
}

/** Mengamati kart yang melaju atau menghadap ke belakang. */
export const PERINGATAN = 2; // detik sampai "SALAH ARAH!"
export const JEMPUT = 3.6; // detik sampai drone menjemput
export class ArahSalah {
  lama = 0;
  /** laju = kecepatan menyusuri lintasan (negatif = mundur), psi = arah kart terhadap jalan. Hasil: 'awas' sekali, 'jemput' sekali. */
  langkah(dt, laju, psi) {
    const salah = laju < -0.6 || Math.cos(psi) < -0.2;
    if (!salah) return void (this.lama = laju > 2 ? 0 : max(0, this.lama - dt));
    const l = this.lama;
    this.lama += dt;
    if (l < PERINGATAN && this.lama >= PERINGATAN) return 'awas';
    if (this.lama >= JEMPUT) return (this.lama = 0), 'jemput';
  }
  get tampil() {
    return this.lama >= PERINGATAN;
  }
}
