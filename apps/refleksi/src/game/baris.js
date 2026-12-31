/** Aturan Lari Rintangan tanpa gambar. */
const { abs, floor } = Math;
export const TINGGI = { rendah: 0.7, atas: 1.05 };

/** Satu baris rintangan [kiri, tengah, kanan]; selalu ada jalur yang bisa dilewati. */
export function susunBaris(r, sulit) {
  const isi = [0, 1, 2].map(() => {
    const x = r();
    if (x < 0.34 - sulit * 0.16) return null;
    return x < 0.52 ? 'rendah' : x < 0.7 ? 'atas' : 'penuh';
  });
  if (isi.every((x) => x === 'penuh')) isi[floor(r() * 3)] = r() < 0.5 ? 'rendah' : null;
  if (isi.every((x) => !x)) isi[floor(r() * 3)] = 'penuh';
  return isi;
}
/** Kena atau tidak. o = { jenis, x, z }; p = { x, y, rendah, z }. */
export function kena(o, p, dz) {
  if (abs(o.x - p.x) > 1.25 || dz > (o.jenis === 'bajaj' ? 1.7 : 0.75)) return false;
  if (o.jenis === 'rendah') return p.y < TINGGI.rendah;
  if (o.jenis === 'atas') return !p.rendah || p.y > 0.6;
  return p.y < 2.2;
}
