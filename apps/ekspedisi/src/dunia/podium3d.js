/** Panggung juara di dalam dunia: tiga undakan emas/perak/perunggu, para juara bersorak, kamera mengitari. */
import * as THREE from 'three';
import { bagian, bahan, kotakHalus, satukan, tabung } from './alat.js';
import { TIM, urutkanTim } from '../aturan.js';
import { warnaPeserta } from '../data/bot.js';
import { MULAI, tinggiTanah } from './pulau.js';

const TEMPAT = [[0, 1.9, 0xf4bd3a], [-2.5, 1.35, 0xc3cedb], [2.5, 0.95, 0xd98f58]];
/** Tiga juara dari papan. Untuk tim, yang naik panggung adalah penyumbang poin terbanyak dari tiap tim. */
export function juaraDari(papan, tim) {
  if (!tim) return papan.filter((b) => b.selesai).slice(0, 3).map((b) => ({ ...b, warna: warnaPeserta(b, b.uid) }));
  return urutkanTim(papan, tim).filter((t) => t.selesai).slice(0, 3).map((t) => ({ uid: papan.find((b) => b.tim === t.tim).uid, nama: t.nama, skor: t.skor, warna: TIM[t.tim].warna }));
}
/** juara: hasil juaraDari(). Mengembalikan fungsi kamera per bingkai; panggil .buang() sebelum memasang susunan lain. */
export function pasangPodium(dunia, rombongan, juara) {
  const x = MULAI.x;
  const z = MULAI.z - 3;
  const y = tinggiTanah(x, z);
  const b = [bagian(tabung(6.4, 6.8, 0.3, 32), 0xe9dcb6, { p: [x, y + 0.1, z] }), bagian(tabung(6, 6.1, 0.12, 32), 0x1c7f86, { p: [x, y + 0.28, z] })];
  TEMPAT.forEach(([dx, t, w], i) => {
    b.push(bagian(kotakHalus(2.3, t, 2, 0.1), 0xf7f1df, { p: [x + dx, y + 0.3 + t / 2, z] }), bagian(kotakHalus(2.4, 0.2, 2.1, 0.07), w, { p: [x + dx, y + 0.3 + t, z] }));
    for (let k = 0; k <= i; k++) b.push(bagian(kotakHalus(0.16, 0.6, 0.08, 0.03), w, { p: [x + dx + (k - i / 2) * 0.32, y + 0.35 + t / 2, z + 1.02] })); // I, II, III
  });
  for (const s of [-1, 1]) for (const dz of [-2, 2]) b.push(bagian(tabung(0.08, 0.1, 3.6, 8), 0x7a5230, { p: [x + s * 5.4, y + 1.8, z + dz] }), bagian(kotakHalus(0.9, 1.5, 0.06, 0.02), dz > 0 ? 0xe5533d : 0xf4bd3a, { p: [x + s * 5.4 - s * 0.5, y + 2.8, z + dz] }));
  const m = new THREE.Mesh(satukan(b), bahan({ roughness: 0.6 }));
  m.castShadow = m.receiveShadow = true;
  dunia.scene.add(m);
  // peserta lain menonton dari belakang panggung supaya tidak menutupi juara
  let n = 0;
  for (const [uid, o] of rombongan.orang) {
    const i = juara.findIndex((j) => j.uid === uid);
    if (i >= 0) continue;
    const a = Math.PI * 1.12 + ((n % 11) / 10) * Math.PI * 0.76;
    const r = 9 + Math.floor(n / 11) * 1.6;
    n++;
    Object.assign(o, { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, gerak: 'm', skala: 1, sorot: false, sembunyi: false, tuju: null });
    o.y = tinggiTanah(o.x, o.z);
    o.arah = Math.atan2(x - o.x, z - o.z);
  }
  juara.slice(0, 3).forEach((j, i) => {
    const o = rombongan.atur(j.uid, { nama: j.nama, warna: j.warna, karakter: j.karakter });
    Object.assign(o, { x: x + TEMPAT[i][0], y: y + 0.4 + TEMPAT[i][1], z, arah: 0, gerak: 'm', skala: 1.25, sorot: true, sembunyi: false, tuju: null });
  });
  let t = 0;
  const kamera = (dt, kam) => {
    t += dt;
    const a = Math.sin(t * 0.22) * 0.42;
    const r = 11.5 - Math.min(2.2, t * 0.5);
    kam.position.set(x + Math.sin(a) * r, y + 3.7, z + Math.cos(a) * r);
    kam.lookAt(x, y + 1.75, z);
  };
  kamera.buang = () => {
    dunia.scene.remove(m);
    m.geometry.dispose();
  };
  return kamera;
}
