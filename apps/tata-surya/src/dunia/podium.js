/** Juara di depan landasan Bulan: podium, seluruh kelas menonton, dan roket juara meluncur berulang. */
import { juaraDari, pasangPodium } from '../../../ekspedisi/src/dunia/podium3d.js';
import { ROKET, tinggi } from './tempat.js';

export const PUSAT = { x: 0, z: 6 };
/** Bulan harus sudah dimuat. Mengembalikan fungsi kamera per bingkai dengan .buang(). */
export function podiumBulan(semesta, rombongan, juara, rupa) {
  const y = (x, z) => tinggi('bulan', x, z);
  semesta.siapTerbang(false);
  semesta.K.tenang = true;
  rombongan.parkir = [];
  const dasar = pasangPodium(semesta, rombongan, juara, { ...PUSAT, tinggi: y, rupa, cat: { alas: 0x5b6673, atas: 0x18a3d8, undakan: 0xf1f4f7, tiang: 0x9aa5af, kain: 0x3d8bff } });
  const { roket, api } = semesta.K;
  const kaki = roket.userData.y;
  let t = 0;
  const kamera = (dt, kam) => {
    t += dt;
    dasar(dt, kam);
    // meluncur di detik ke-2,5, lalu roket baru siap lagi
    const u = (t % 16) - 2.5;
    api.visible = u > 0 && u < 6;
    semesta.K.dorong = 1.3;
    roket.visible = u < 6 || u > 9;
    roket.position.y = u > 0.6 && u < 6 ? kaki + (u - 0.6) ** 2.3 * 5 : kaki;
    roket.position.x = ROKET.x + (u > 0 && u < 1.4 ? Math.sin(t * 70) * 0.05 : 0);
  };
  kamera.buang = dasar.buang;
  return kamera;
}
export { juaraDari };
