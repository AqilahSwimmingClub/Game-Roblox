/**
 * Keadaan satu kart di database: teks rapat ≤ 40 huruf (batas aturan Firebase), semua angka basis 36.
 *   a      arena ke- (0–3)                 1 huruf
 *   d      jarak dari garis start (0,1 m)  4
 *   l      geseran dari tengah (0,1 m)     2
 *   v      kecepatan (m/dtk)               2
 *   h      tinggi lompatan (0,1 m)         2
 *   k      pembalap                        1
 *   s      keadaan                         1
 *   fin    waktu finis tiap arena          4 × 3 (0,2 dtk sejak permainan mulai; 000 = belum)
 *   ev     kejadian: jenis, nomor, isi     0 atau 8
 */
const b36 = (n, p) => Math.max(0, Math.min(36 ** p - 1, Math.round(n))).toString(36).padStart(p, '0');
const baca36 = (t) => parseInt(t, 36) || 0;
export const GESER = 200; // baris start berada di belakang garis, jadi jaraknya bisa negatif
export const KEADAAN = { biasa: 'n', kuis: 'q', kena: 'x', perisai: 's', topeng: 'm', turbo: 't', selesai: 'f' };

/** ev = { jenis: 'r', no, absen } untuk roket, atau { jenis: 'b', no, d, l } untuk bom jeli. */
export function tulisKart({ a, d, l, v, h = 0, k, s = 'n', fin = [], ev }) {
  const kejadian = !ev ? '' : `${ev.jenis}${b36(ev.no % 36, 1)}${ev.jenis === 'r' ? b36(ev.absen, 6) : b36((ev.d + GESER) * 10, 4) + b36(ev.l * 10 + 648, 2)}`;
  return `${a}${b36((d + GESER) * 10, 4)}${b36(l * 10 + 648, 2)}${b36(v, 2)}${b36(h * 10, 2)}${b36(k, 1)}${s}${[0, 1, 2, 3].map((i) => b36(fin[i] ? Math.max(1, fin[i] / 200) : 0, 3)).join('')}${kejadian}`;
}
export function bacaKart(t) {
  if (typeof t !== 'string' || t.length < 25) return null;
  const o = {
    a: Math.min(3, baca36(t[0])),
    d: baca36(t.slice(1, 5)) / 10 - GESER,
    l: (baca36(t.slice(5, 7)) - 648) / 10,
    v: baca36(t.slice(7, 9)),
    h: baca36(t.slice(9, 11)) / 10,
    k: baca36(t[11]),
    s: t[12],
    fin: [0, 1, 2, 3].map((i) => baca36(t.slice(13 + i * 3, 16 + i * 3)) * 200),
    ev: null,
  };
  if (t.length >= 33) {
    const [jenis, no] = [t[25], baca36(t[26])];
    o.ev = jenis === 'r' ? { jenis, no, absen: baca36(t.slice(27, 33)) } : { jenis, no, d: baca36(t.slice(27, 31)) / 10 - GESER, l: (baca36(t.slice(31, 33)) - 648) / 10 };
  }
  return o;
}
