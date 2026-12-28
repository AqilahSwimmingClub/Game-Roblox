/** Siswa simulasi di pulau: menyusuri jalan setapak, naik perahu, dan menyelam ke titik misi. */
import { JALUR, JALUR_LAUT, MULAI, letakMisi, pijakan } from '../dunia/pulau.js';
import { KelasSimulasiDasar, majukan } from './bot-dasar.js';

export { majukan, warnaPeserta } from './bot-dasar.js';

// ---------- jaring jalan ----------
const simpul = [];
const sambung = [];
for (const j of [...JALUR, ...JALUR_LAUT, [[10, -22], [10, -46]]]) {
  let sebelum = -1;
  for (let i = 0; i < j.length - 1; i++) {
    const [ax, az] = j[i];
    const [bx, bz] = j[i + 1];
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 4);
    for (let k = i ? 1 : 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n;
      const z = az + ((bz - az) * k) / n;
      let s = simpul.findIndex((p) => Math.hypot(p.x - x, p.z - z) < 1.2);
      if (s < 0) {
        s = simpul.push({ x, z }) - 1;
        sambung.push(new Set());
      }
      if (sebelum >= 0 && sebelum !== s) {
        sambung[s].add(sebelum);
        sambung[sebelum].add(s);
      }
      sebelum = s;
    }
  }
}
const dekat = (p) => simpul.reduce((b, s, i) => (Math.hypot(s.x - p.x, s.z - p.z) < Math.hypot(simpul[b].x - p.x, simpul[b].z - p.z) ? i : b), 0);
export function rute(dari, ke) {
  const a = dekat(dari);
  const b = dekat(ke);
  const asal = new Map([[a, -1]]);
  const antre = [a];
  while (antre.length && !asal.has(b)) {
    const s = antre.shift();
    for (const t of sambung[s]) if (!asal.has(t)) asal.set(t, s), antre.push(t);
  }
  const jalan = [{ x: ke.x, z: ke.z }];
  for (let s = b; s >= 0 && asal.has(s); s = asal.get(s)) jalan.unshift(simpul[s]);
  return jalan;
}

export class KelasSimulasi extends KelasSimulasiDasar {
  mulai = MULAI;
  letak(soal) {
    return letakMisi(soal);
  }
  berjalan(b, i) {
    if (!b.jalan) {
      const pilih = this.pilih(b, i);
      if (!pilih) return null;
      const a = (i / 8) * 6.28;
      b.tuju = pilih;
      b.jalan = rute(b, { x: pilih.x + Math.cos(a) * 1.7, z: pilih.z + Math.sin(a) * 1.7 });
    }
    const diAir = pijakan(b.x, b.z) < -1.2;
    const selam = diAir && b.tuju.zona === 'laut';
    const perahu = diAir && !selam && !b.selam;
    const maju = perahu ? 13 : b.laju;
    majukan(b, maju);
    let gerak = b.laju > 5.4 ? 'l' : 'j';
    if (!b.jalan.length) gerak = this.sampai(b);
    // di laut: menyelam ke misi laguna, berenang pulang, atau naik perahu ke pulau
    b.y = undefined;
    const h = pijakan(b.x, b.z);
    if (h < -1.2) {
      gerak = b.tuju.zona === 'laut' ? 's' : b.selam ? 'r' : 'p';
      if (gerak === 's') {
        b.y = Math.max(h + 0.5, b.jalan ? -3.2 : -99);
        b.selam = true;
      }
    } else b.selam = false;
    return gerak;
  }
}
