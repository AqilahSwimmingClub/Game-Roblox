/** Siswa simulasi: menyelesaikan misi planet demi planet, lalu terbang ke planet berikutnya. */
import { KelasSimulasiDasar, majukan } from '../../../ekspedisi/src/data/bot-dasar.js';
import { misiUntuk } from '../atur.js';
import { MULAI, PLANET, ROKET, letakMisi, rute } from '../dunia/tempat.js';

export class KelasSimulasi extends KelasSimulasiDasar {
  mulai = { ...MULAI, planet: 0 };
  letak(soal) {
    return letakMisi(soal);
  }
  /** Peta luas: menyebar ke misi yang berbeda-beda. */
  pilih(b, i, misi = this.misi) {
    return misiUntuk(b.uid, misi.filter((m) => b.sisa.has(m.id)), b);
  }
  berjalan(b, i) {
    b.planet ??= 0;
    if (b.terbang > 0) {
      if (--b.terbang) return null;
      const m = this.misi.find((x) => b.sisa.has(x.id) && x.planet !== b.planet);
      Object.assign(b, { planet: m?.planet ?? b.planet, x: MULAI.x + Math.cos(i) * 3, z: MULAI.z + Math.sin(i) * 3, jalan: null });
      return 'd';
    }
    const id = PLANET[b.planet].id;
    if (!b.jalan) {
      const sini = this.misi.filter((m) => m.planet === b.planet);
      const pilih = this.pilih(b, i, sini);
      if (pilih) {
        const a = (i / 8) * 6.28;
        b.tuju = pilih;
        b.pulang = false;
        b.jalan = rute(id, b, { x: pilih.x + Math.cos(a) * 1.7, z: pilih.z + Math.sin(a) * 1.7 });
      } else if (this.misi.some((m) => b.sisa.has(m.id))) {
        b.tuju = null;
        b.pulang = true;
        b.jalan = rute(id, b, { x: ROKET.x, z: ROKET.z + 6 });
      } else return null;
    }
    const naik = b.jalan.length && Math.hypot(b.jalan.at(-1).x - b.x, b.jalan.at(-1).z - b.z) > 24;
    majukan(b, b.laju * (naik ? 2.9 : 1.25));
    if (b.jalan.length) return naik ? (PLANET[b.planet].kendaraan === 'rover' ? 'k' : 'h') : b.laju > 5.4 ? 'l' : 'j';
    if (b.pulang) {
      b.terbang = 7;
      return 'd';
    }
    return this.sampai(b);
  }
}
