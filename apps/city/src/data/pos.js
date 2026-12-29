/**
 * Keadaan seorang siswa di database: teks rapat ≤ 40 huruf (batas aturan Firebase), angka basis 36.
 *   x z (0,2 m) y (0,1 m) 3+3+3 · arah 2 · kecepatan 2 · kendaraan 1 · karakter 1 · cat 1 · keadaan 1 · uang jalanan 4 · misi selesai 2 · kejadian 0 atau 8
 */
const b36 = (n, p) => Math.max(0, Math.min(36 ** p - 1, Math.round(n))).toString(36).padStart(p, '0');
const baca36 = (t) => parseInt(t, 36) || 0;
const GESER = 3400;
const SKALA = 5; // langkah 0,2 m supaya seluruh peta muat di tiga huruf
export const KEADAAN = { biasa: 'n', kuis: 'q', kena: 'x', perisai: 's', topeng: 'm', nitro: 't', bebas: 'f' };

/** ev = { jenis: 'r', no, absen } roket penjejak, atau { jenis: 'b', no, x, z } bom jeli. */
export function tulisKota({ x, y, z, a, v = 0, kd = 0, k = 0, cat = 0, s = 'n', uang = 0, misi = 0, ev }) {
  const putar = ((a / (Math.PI * 2)) % 1 + 1) % 1;
  const e = !ev ? '' : `${ev.jenis}${b36(ev.no % 36, 1)}${ev.jenis === 'r' ? b36(ev.absen, 6) : b36((ev.x + GESER) * SKALA, 3) + b36((ev.z + GESER) * SKALA, 3)}`;
  return b36((x + GESER) * SKALA, 3) + b36((z + GESER) * SKALA, 3) + b36((y + 40) * 10, 3) + b36(putar * 1295, 2) + b36(Math.abs(v) * 10, 2) + b36(kd, 1) + b36(k, 1) + b36(cat, 1) + s + b36(uang, 4) + b36(misi, 2) + e;
}
export function bacaKota(t) {
  if (typeof t !== 'string' || t.length < 23) return null;
  const o = {
    x: baca36(t.slice(0, 3)) / SKALA - GESER, z: baca36(t.slice(3, 6)) / SKALA - GESER, y: baca36(t.slice(6, 9)) / 10 - 40,
    a: (baca36(t.slice(9, 11)) / 1295) * Math.PI * 2, v: baca36(t.slice(11, 13)) / 10,
    kd: baca36(t[13]), k: baca36(t[14]), cat: baca36(t[15]), s: t[16], uang: baca36(t.slice(17, 21)), misi: baca36(t.slice(21, 23)), ev: null,
  };
  if (t.length >= 31) {
    const [jenis, no] = [t[23], baca36(t[24])];
    o.ev = jenis === 'r' ? { jenis, no, absen: baca36(t.slice(25, 31)) } : { jenis, no, x: baca36(t.slice(25, 28)) / SKALA - GESER, z: baca36(t.slice(28, 31)) / SKALA - GESER };
  }
  return o;
}
