/**
 * Mobil parkir yang boleh dipinjam, warga di trotoar, dan koper rahasia. Letaknya dihitung dari peta dan jam bersama, jadi sama di semua HP
 * tanpa kiriman data.
 */
import { acakTitik } from '../../../ekspedisi/src/dunia/derau.js';
import { HALTE } from '../peta/zona.js';

const { floor, hypot, sin, cos, abs, min, max, PI } = Math;
export const NILAI_KOPER = 25;
export const MUNCUL_LAGI = 240; // detik
export const JARAK_PINJAM = 4.2;
const PETAK = 80;
const kota = (e) => !e.melayang && (e.tepi === 'gedung' || e.jenis === 'bulevar');
/** Kisi pencarian: semua benda dalam jarak tertentu. */
function kisi(isi) {
  const petak = new Map();
  isi.forEach((k, i) => {
    k.i = i;
    const p = `${floor(k.x / PETAK)},${floor(k.z / PETAK)}`;
    if (!petak.has(p)) petak.set(p, []);
    petak.get(p).push(k);
  });
  return (x, z, jauh, f) => {
    for (let i = floor((x - jauh) / PETAK); i <= floor((x + jauh) / PETAK); i++) for (let j = floor((z - jauh) / PETAK); j <= floor((z + jauh) / PETAK); j++) for (const k of petak.get(`${i},${j}`) ?? []) f(k);
  };
}
/** Nomor kendaraan yang bisa ditemukan di pinggir jalan (lihat gerak/kendaraan.js). */
export const JENIS_PARKIR = [0, 1, 9, 10, 7];
let parkiran = null;
export function parkir(peta) {
  if (parkiran) return parkiran;
  const isi = [];
  const halte = HALTE.map((h) => peta.simpang[h.id]);
  peta.ruas.forEach((e, n) => {
    if (!kota(e)) return;
    for (const sisi of [-1, 1])
      for (let s = 34, i = 0; s < e.total - 30; s += 16, i++) {
        const q = (k) => acakTitik(n * 3.7 + i, sisi * 9 + k * 1.3);
        if (q(1) > 0.34) continue;
        const kd = JENIS_PARKIR[floor(q(2) ** 1.3 * 5)];
        const roda2 = kd > 6;
        const p = peta.titik(e, s, sisi * (e.lebar / 2 + (roda2 ? 0.9 : -1.2)));
        if (halte.some((h) => hypot(h.x - p.x, h.z - p.z) < 66)) continue; // tempat siswa mulai
        isi.push({ x: p.x, y: p.y + (roda2 ? 0.17 : 0.03), z: p.z, a: p.a + (sisi > 0 ? 0 : PI) + (roda2 ? 0.9 : 0), kd, cat: floor(q(3) * 8) });
      }
  });
  return (parkiran = { isi, sekitar: kisi(isi) });
}

let koperan = null;
/** Koper rahasia: tersembunyi di luar jalan, sekitar satu tiap 250 meter jalan. */
export function koper(P) {
  if (koperan) return koperan;
  const { peta } = P;
  const isi = [];
  peta.ruas.forEach((e, n) => {
    if (e.melayang) return;
    for (let s = 60 + acakTitik(n, 3) * 90, i = 0; s < e.total - 30; s += 250, i++)
      for (let k = 0; k < 6; k++) {
        const sisi = acakTitik(n + k, i) < 0.5 ? -1 : 1;
        const p = peta.titik(e, s, sisi * (e.lebar / 2 + 7 + acakTitik(n + i, k) * 22));
        const y = peta.tanah(p.x, p.z);
        if (y < 0.9 || P.tabrak(p.x, p.z, 1.4, y, {}) || peta.jalanDi(p.x, p.z, 1e9, 2, {})) continue;
        isi.push({ x: p.x, y: y + 0.9, z: p.z });
        break;
      }
  });
  return (koperan = { isi, sekitar: kisi(isi) });
}

/** Warga di pinggir jalan menurut jam bersama: berjalan, lari pagi, dan bersepeda; menepi bila ada kendaraan mendekat. */
const GAYA = { jalan: { v: 1.05, beda: 0.6, langkah: 3.6 }, lari: { v: 2.9, beda: 0.7, langkah: 2.9 }, kayuh: { v: 4.6, beda: 1, langkah: 1.5 } };
export class Pejalan {
  constructor(peta, jarak = 26) {
    this.peta = peta;
    this.ruas = [];
    peta.ruas.forEach((e, n) => {
      if (e.melayang || e.jenis === 'landasan' || e.total < 60) return;
      const isi = [];
      this.ruas.push({ e, tengah: peta.titik(e, e.total / 2), isi });
      const ramai = kota(e);
      const banyak = floor(e.total / (ramai ? jarak : jarak * 3.4)); // di luar kota: pendaki dan pesepeda di tepi jalan
      for (let i = 0; i < banyak; i++) {
        const q = (k) => acakTitik(n * 5.3 + i, k * 2.9);
        if (ramai && q(8) < 0.24) {
          // dua orang berdiri mengobrol di depan toko
          for (const s of [-1, 1]) isi.push({ e, k: floor(q(s + 10) * 20), gaya: q(9) < 0.7 ? 'ngobrol' : 'lambai', G: { langkah: 0 }, diam: s, trotoar: true, sisi: q(2) < 0.5 ? -1 : 1, v: 0, awal: 6 + q(4) * (e.total - 46), geser: 3.7, kecil: s > 0 && q(7) < 0.3, samping: 0, x: 0, y: 0, z: 0, a: 0, fase: 0 });
          continue;
        }
        const gaya = q(6) < (ramai ? 0.1 : 0.3) ? 'kayuh' : q(6) < (ramai ? 0.22 : 0.45) ? 'lari' : 'jalan';
        const G = GAYA[gaya];
        isi.push({ e, k: floor(q(1) * 20), gaya, G, trotoar: ramai && gaya !== 'kayuh', sisi: q(2) < 0.5 ? -1 : 1, v: G.v + q(3) * G.beda, awal: q(4) * 2 * e.total, geser: gaya === 'kayuh' ? (ramai ? -0.5 : 0.5) : ramai ? 1.3 + q(5) * 2.2 : 0.8 + q(5) * 0.8, kecil: gaya !== 'kayuh' && q(7) < 0.16, samping: 0, x: 0, y: 0, z: 0, a: 0, fase: 0 });
      }
    });
  }
  /** f(w) dipanggil untuk warga dalam jarak `jauh`; kendaraan = { x, z, v } milik pemain. */
  sekitar(T, dt, x, z, jauh, kendaraan, f) {
    for (const { e, tengah, isi } of this.ruas) {
      if (hypot(tengah.x - x, tengah.z - z) > e.total / 2 + jauh + 20) continue;
      for (const w of isi) this.#satu(w, e, T, dt, x, z, jauh, kendaraan, f);
    }
  }
  #satu(w, e, T, dt, x, z, jauh, kendaraan, f) {
    const L = e.total - 32; // tidak menyeberang simpang
    const u = (T * w.v + w.awal) % (2 * L);
    const pulang = u > L;
    const p = this.peta.titik(e, 16 + (pulang ? 2 * L - u : u) + (w.diam ?? 0) * 0.45, w.sisi * (e.lebar / 2 + w.geser));
    const j = hypot(p.x - x, p.z - z);
    if (j > jauh) return;
    // menepi ke arah gedung saat ada kendaraan ngebut di dekatnya
    const takut = abs(kendaraan.v) > 3 && hypot(p.x - kendaraan.x, p.z - kendaraan.z) < 9;
    w.samping += ((takut ? 1 : 0) - w.samping) * min(1, dt * (takut ? 7 : 1.2));
    const g = w.sisi * w.samping * max(0, 4.9 - w.geser);
    w.x = p.x + cos(p.a) * g;
    w.z = p.z - sin(p.a) * g;
    w.y = w.trotoar ? max(this.peta.lapis(w.x, w.z, p.y), p.y - 0.4, this.peta.tanah(w.x, w.z)) : w.geser + w.samping < 0 ? max(this.peta.lapis(w.x, w.z, p.y), p.y) : max(p.y - 0.4, this.peta.lantai(w.x, w.z, p.y + 1, (this.lt ??= {})).y);
    w.a = w.diam ? p.a + (w.diam > 0 ? PI : 0) : p.a + (pulang ? PI : 0);
    w.fase = w.diam ? T * 3 + w.awal + w.diam : T * w.v * w.G.langkah + w.awal;
    w.j = j;
    f(w);
  }
}
/** Mobil parkir terdekat yang bisa dipinjam, atau null. */
export function parkirTerdekat(P, x, y, z, hilang, jauh = JARAK_PINJAM) {
  let [baik, d] = [null, jauh];
  P.sekitar(x, z, jauh, (m) => {
    const j = hypot(m.x - x, m.z - z);
    if (j < d && abs(m.y - y) < 3 && !hilang.has(m.i)) (d = j), (baik = m);
  });
  return baik;
}
