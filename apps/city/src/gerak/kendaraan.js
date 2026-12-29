/** Sebelas kendaraan dan jalan kaki. Urutannya tidak boleh diubah: nomornya yang dikirim antar-HP. */
import { KELAS, PEMBALAP } from '../../../racing/src/data/pembalap.js';

export const KENDARAAN = [
  { id: 'sport', nama: 'Mobil Sport', ket: 'Paling kencang di aspal', medan: 'darat', vmaks: 45, tarikan: 14, belok: 1.55, liar: 0.55, r: 1.5, kamera: [7.4, 2.9], nada: 1 },
  { id: 'buggy', nama: 'Buggy Off-Road', ket: 'Kuat di tanah, pasir, dan salju', medan: 'darat', vmaks: 37, tarikan: 15, belok: 1.75, liar: 0.95, r: 1.5, kamera: [7.4, 3.2], nada: 0.82 },
  { id: 'bus', nama: 'Bus Mini', ket: 'Stabil, tidak mudah selip', medan: 'darat', vmaks: 32, tarikan: 10, belok: 1.25, liar: 0.7, r: 2, kamera: [10.5, 4.6], nada: 0.55 },
  { id: 'hover', nama: 'Hover-Bike', ket: 'Melayang, bisa menyeberangi air sebentar', medan: 'layang', vmaks: 41, tarikan: 17, belok: 1.95, liar: 0.88, r: 1.2, kamera: [6.6, 2.7], nada: 1.5 },
  { id: 'amfibi', nama: 'Kapal Amfibi', ket: 'Melaju di laut dan tetap jalan di darat', medan: 'amfibi', vmaks: 26, vair: 38, tarikan: 12, belok: 1.4, liar: 0.8, r: 1.8, kamera: [9, 3.6], nada: 0.65 },
  { id: 'heli', nama: 'Helikopter Edu-Rescue', ket: 'Terbang pelan dan mendarat di mana saja', medan: 'udara', vmaks: 37, tarikan: 13, belok: 1.35, naik: 12, r: 2.4, kamera: [13, 5], nada: 0.5 },
  { id: 'vtol', nama: 'Pesawat VTOL', ket: 'Tercepat di udara, lepas landas tegak', medan: 'udara', vmaks: 66, tarikan: 15, belok: 0.95, naik: 13, r: 2.8, kamera: [15, 5], nada: 0.75, sayap: true },
  { id: 'sepeda', nama: 'Sepeda Kota', ket: 'Sehat dan lincah untuk jarak dekat', medan: 'darat', roda2: true, vmaks: 18, tarikan: 9, belok: 2, liar: 0.55, r: 0.8, kamera: [5.6, 2.5], nada: 0 },
  { id: 'mtb', nama: 'Sepeda Gunung', ket: 'Kuat di jalur tanah dan bukit', medan: 'darat', roda2: true, vmaks: 20, tarikan: 10, belok: 1.95, liar: 0.97, r: 0.8, kamera: [5.6, 2.5], nada: 0 },
  { id: 'skuter', nama: 'Motor Skuter', ket: 'Ringan, mudah menyelip di kota', medan: 'darat', roda2: true, vmaks: 34, tarikan: 13, belok: 1.85, liar: 0.55, r: 0.9, kamera: [6, 2.6], nada: 1.25 },
  { id: 'trail', nama: 'Motor Trail', ket: 'Jago lompat, tanah, dan salju', medan: 'darat', roda2: true, vmaks: 39, tarikan: 16, belok: 1.8, liar: 0.98, r: 0.9, kamera: [6.2, 2.7], nada: 1.1 },
  { id: 'jalan', nama: 'Jalan Kaki', ket: 'Lari, lompat, berenang, dan jetpack', medan: 'kaki', vmaks: 17, tarikan: 20, belok: 2, liar: 1, r: 0.45, kamera: [5, 2.5], nada: 0 },
];
export const JALAN_KAKI = 11;
export const diUdara = (kd) => KENDARAAN[kd]?.medan === 'udara';
export const nomorKendaraan = (id) => Math.max(0, KENDARAAN.findIndex((k) => k.id === id));
export const TINGGI_MAKS = 260;
/** Makin jauh tujuannya makin tinggi kecepatan jelajahnya, supaya perjalanan antarwilayah tetap seru dan tidak memakan waktu ujian. */
export const jelajah = (jarak) => 1 + 0.45 * Math.max(0, Math.min(1, ((Number.isFinite(jarak) ? jarak : 0) - 350) / 1100));

const rata = (n) => Object.values(KELAS).reduce((a, k) => a + k[n], 0) / 4;
const RATA = { vmaks: rata('vmaks'), tarikan: rata('tarikan'), belok: rata('belok'), drift: rata('drift') };
/** Watak kendaraan setelah dikalikan kelas karakter dan peningkatan dari toko. */
export function watak(kd, k, naik = {}) {
  const b = KENDARAAN[kd];
  const c = KELAS[PEMBALAP[k].kelas];
  const s = (n, kuat) => 1 + (c[n] / RATA[n] - 1) * kuat;
  const v = s('vmaks', 1) * (1 + 0.035 * (naik.mesin ?? 0));
  return { ...b, vmaks: b.vmaks * v, vair: (b.vair ?? 0) * v, tarikan: b.tarikan * s('tarikan', 0.8) * (1 + 0.05 * (naik.mesin ?? 0)), belok: b.belok * s('belok', 0.8) * (1 + 0.03 * (naik.ban ?? 0)), drift: s('drift', 1) * (1 + 0.08 * (naik.ban ?? 0)), nitro: 1 + 0.25 * (naik.nitro ?? 0) };
}
