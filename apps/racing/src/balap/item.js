/** Item yang didapat setelah menjawab benar. Tidak ada kekerasan: paling berat kart lawan melambat 2 detik. */
export const ITEM = {
  nitro: { nama: 'Nitro', ket: 'Melesat seketika', warna: '#ff8a1a' },
  perisai: { nama: 'Perisai', ket: 'Gelembung penahan item lawan', warna: '#38c8ff' },
  topeng: { nama: 'Topeng Sakti', ket: 'Kebal dan kencang', warna: '#ffd23c' },
  roket: { nama: 'Roket Penjejak', ket: 'Memperlambat pembalap di depan', warna: '#ff4f64' },
  jeli: { nama: 'Bom Jeli', ket: 'Kotak palsu ungu di belakangmu', warna: '#a05cff' },
};
/** Makin di belakang, makin besar peluang Nitro dan Topeng Sakti. posisi 1..n. */
export function peluang(posisi, n, emas = false) {
  const b = n > 1 ? (posisi - 1) / (n - 1) : 0.5; // 0 = terdepan, 1 = paling belakang
  if (emas) return { nitro: 3 + b * 2, topeng: 4 + b * 5, perisai: 1, roket: posisi > 1 ? 1.5 : 0, jeli: 0 };
  return { nitro: 2 + b * 4, perisai: 3 - b * 1.6, topeng: 0.3 + b * 2.7, roket: posisi > 1 ? 2.4 : 0, jeli: 3 - b * 2.2 };
}
export function pilihItem(posisi, n, emas, acak = Math.random) {
  const p = Object.entries(peluang(posisi, n, emas));
  let r = acak() * p.reduce((a, [, w]) => a + w, 0);
  for (const [k, w] of p) if ((r -= w) < 0) return k;
  return 'nitro';
}
