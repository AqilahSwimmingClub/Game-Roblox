/** Koin di jalan dan cincin di udara; letaknya sama di semua HP, diambil sendiri-sendiri. */
import { acakTitik } from '../../../ekspedisi/src/dunia/derau.js';

export const NILAI_KOIN = 5;
export const NILAI_CINCIN = 15;
export const MUNCUL_LAGI = 90; // detik
const PETAK = 60;
let satu = null;
export function koin(peta) {
  if (satu) return satu;
  const isi = [];
  peta.ruas.forEach((e, n) => {
    for (let s = 45, i = 0; s < e.total - 40; s += 130, i++) {
      const sisi = (acakTitik(n, i) < 0.5 ? -1 : 1) * e.lebar * 0.2;
      for (let k = 0; k < 5 && s + k * 6 < e.total - 14; k++) {
        const p = peta.titik(e, s + k * 6, sisi);
        isi.push({ x: p.x, y: p.y + 1.1, z: p.z });
      }
    }
  });
  const jalan = isi.length;
  // cincin udara: satu lingkar besar yang melewati keenam wilayah
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    const f = 1 + 0.16 * Math.sin(a * 5 + 1);
    const [x, z] = [-430 + Math.sin(a) * 950 * f, -130 + Math.cos(a) * 2150 * f];
    const b = Math.atan2(Math.cos(a) * 950, -Math.sin(a) * 2150);
    isi.push({ x, z, y: Math.max(0, peta.tanah(x, z)) + 45 + 22 * Math.sin(i * 1.3), a: b, udara: true });
  }
  const petak = new Map();
  isi.forEach((k, i) => {
    k.i = i;
    const p = `${Math.floor(k.x / PETAK)},${Math.floor(k.z / PETAK)}`;
    if (!petak.has(p)) petak.set(p, []);
    petak.get(p).push(k);
  });
  const sekitar = (x, z, jauh, f) => {
    for (let i = Math.floor((x - jauh) / PETAK); i <= Math.floor((x + jauh) / PETAK); i++) for (let j = Math.floor((z - jauh) / PETAK); j <= Math.floor((z + jauh) / PETAK); j++) for (const k of petak.get(`${i},${j}`) ?? []) f(k);
  };
  return (satu = { isi, jalan, sekitar });
}
