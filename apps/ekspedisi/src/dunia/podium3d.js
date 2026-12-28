/** Panggung juara di dalam dunia: tiga undakan emas/perak/perunggu, para juara bersorak, kamera mengitari. */
import * as THREE from 'three';
import { bagian, bahan, kotakHalus, satukan, tabung } from './alat.js';
import { TIM, urutkanTim } from '../aturan.js';
import { warnaPeserta } from '../data/bot-dasar.js';

const WARNA = [0xf4bd3a, 0xc3cedb, 0xd98f58]; // emas, perak, perunggu
/** Tiga juara dari papan. Untuk tim, `anggota` berisi seluruh anggotanya, penyumbang poin terbanyak lebih dulu. */
export function juaraDari(papan, tim) {
  if (!tim) return papan.filter((b) => b.selesai).slice(0, 3).map((b) => ({ ...b, warna: warnaPeserta(b, b.uid) }));
  return urutkanTim(papan, tim).filter((t) => t.selesai).slice(0, 3).map((t) => ({ tim: t.tim, nama: t.nama, skor: t.skor, warna: TIM[t.tim].warna, anggota: papan.filter((b) => b.tim === t.tim) }));
}
/** Letak anggota di undakan: penyumbang terbanyak di tengah depan, barisan belakang makin tinggi supaya semua wajah terlihat. */
export function barisan(n) {
  const kolom = n <= 3 ? n : n <= 6 ? 3 : n <= 12 ? 4 : n <= 20 ? 5 : 7;
  const tempat = [];
  for (let i = 0; i < n; i++) {
    const baris = Math.floor(i / kolom);
    const isi = Math.min(kolom, n - baris * kolom);
    const k = i % kolom;
    // urutan 0, -1, 1, -2, 2 … dari tengah; barisan genap digeser setengah langkah
    const geser = (k % 2 ? -1 : 1) * Math.ceil(k / 2) + (isi % 2 ? 0 : 0.5);
    tempat.push({ x: geser * 0.95, y: baris * 0.5, z: -baris * 0.85 });
  }
  return { tempat, kolom, baris: Math.ceil(n / kolom) };
}
/**
 * juara: hasil juaraDari(); (x, z) = tengah panggung; tinggi(x, z) = tinggi tanah; rupa(uid) = nomor karakter (kosong = yang sudah terpasang).
 * Mengembalikan fungsi kamera per bingkai; panggil .buang() sebelum memasang susunan lain.
 */
export function pasangPodium(dunia, rombongan, juara, { x: cx, z, tinggi, rupa = () => undefined, cat = { alas: 0xe9dcb6, atas: 0x1c7f86, undakan: 0xf7f1df, tiang: 0x7a5230, kain: 0xe5533d } }) {
  const y = tinggi(cx, z);
  const beregu = juara.some((j) => j.anggota);
  const panggung = juara.map((j, i) => {
    const orang = j.anggota ?? [j];
    const s = barisan(orang.length);
    return { ...s, j, i, orang, lebar: beregu ? Math.max(2.3, s.kolom * 0.95 + 0.6) : 2.3, dalam: s.baris * 0.85 + (beregu ? 0.65 : 1.15), tinggi: (beregu ? [1.5, 0.95, 0.5] : [1.9, 1.35, 0.95])[i] };
  });
  // kiri ke kanan: juara 2, 1, 3
  const jajar = [1, 0, 2].map((i) => panggung[i]).filter(Boolean);
  const total = jajar.reduce((a, p) => a + p.lebar + 0.2, -0.2);
  let kiri = beregu ? -total / 2 : -3.65; // perorangan: juara 1 selalu tepat di tengah
  if (!beregu && !panggung[1]) kiri = -1.15;
  for (const p of jajar) {
    p.x = cx + kiri + p.lebar / 2;
    kiri += p.lebar + 0.2;
  }
  const R = Math.max(6, total / 2 + 1.1);
  const b = [bagian(tabung(R + 0.4, R + 0.8, 0.9, 32), cat.alas, { p: [cx, y - 0.2, z] }), bagian(tabung(R, R + 0.1, 0.12, 32), cat.atas, { p: [cx, y + 0.28, z] })];
  const depan = z + 1; // sisi depan semua undakan sejajar
  for (const p of panggung) {
    const w = WARNA[p.i];
    for (let k = 0; k < p.baris; k++) {
      const dalam = p.dalam - k * 0.85;
      const t = p.tinggi + k * 0.5;
      const zz = depan - k * 0.85 - dalam / 2;
      b.push(bagian(kotakHalus(p.lebar, t, dalam, 0.1), cat.undakan, { p: [p.x, y + 0.3 + t / 2, zz] }), bagian(kotakHalus(p.lebar + 0.1, 0.2, dalam + 0.1, 0.07), w, { p: [p.x, y + 0.3 + t, zz] }));
    }
    const angka = Math.min(0.6, p.tinggi * 0.6);
    for (let k = 0; k <= p.i; k++) b.push(bagian(kotakHalus(0.16, angka, 0.08, 0.03), w, { p: [p.x + (k - p.i / 2) * 0.32, y + 0.3 + p.tinggi / 2, depan + 0.02] })); // I, II, III
    if (beregu) {
      const zb = depan - p.dalam + 0.1;
      const tb = p.tinggi + p.baris * 0.5 + 3;
      b.push(bagian(tabung(0.06, 0.08, tb, 8), cat.tiang, { p: [p.x, y + tb / 2, zb - 0.2] }), bagian(kotakHalus(1.7, 0.75, 0.06, 0.02), p.j.warna, { p: [p.x, y + tb - 0.4, zb - 0.12] }));
    }
  }
  for (const s of [-1, 1]) for (const dz of [-2, 2]) b.push(bagian(tabung(0.08, 0.1, 3.6, 8), cat.tiang, { p: [cx + s * (R - 0.6), y + 1.8, z + dz] }), bagian(kotakHalus(0.9, 1.5, 0.06, 0.02), dz > 0 ? cat.kain : 0xf4bd3a, { p: [cx + s * (R - 1.1), y + 2.8, z + dz] }));
  const m = new THREE.Mesh(satukan(b), bahan({ roughness: 0.6 }));
  m.castShadow = m.receiveShadow = true;
  dunia.scene.add(m);
  // peserta lain menonton dari belakang panggung supaya tidak menutupi juara
  const naik = new Set(panggung.flatMap((p) => p.orang.map((o) => o.uid)));
  let n = 0;
  for (const [uid, o] of rombongan.orang) {
    if (naik.has(uid)) continue;
    const a = Math.PI * 1.12 + ((n % 11) / 10) * Math.PI * 0.76;
    const r = R + 3 + Math.floor(n / 11) * 1.6;
    n++;
    Object.assign(o, { x: cx + Math.cos(a) * r, z: z + Math.sin(a) * r, gerak: 'm', skala: 1, sorot: false, tanpaNama: false, sembunyi: false, tuju: null });
    o.y = tinggi(o.x, o.z);
    o.arah = Math.atan2(cx - o.x, z - o.z);
  }
  for (const p of panggung)
    p.orang.forEach((a, i) => {
      const o = rombongan.atur(a.uid, { nama: a.nama, warna: p.j.warna, karakter: rupa(a.uid) });
      const t = p.tempat[i];
      // tim yang berbaris berlapis tampil tanpa papan nama, supaya wajah di belakangnya tidak tertutup
      Object.assign(o, { x: p.x + t.x, y: y + 0.4 + p.tinggi + t.y, z: depan - (beregu ? 0.55 : 1) + t.z, arah: 0, gerak: 'm', fase: i * 0.7, skala: beregu ? 1 : 1.25, sorot: true, tanpaNama: beregu && (i > 0 || p.baris > 1), sembunyi: false, tuju: null });
    });
  let t = 0;
  const kamera = (dt, kam) => {
    t += dt;
    const a = Math.sin(t * 0.22) * 0.42;
    // mundur secukupnya supaya undakan paling lebar pun muat di layar
    const muat = (total / 2 + 0.8) / (Math.tan((kam.fov * Math.PI) / 360) * kam.aspect) + 2.2;
    const r = Math.max(9.3, muat) + Math.max(0, 2.2 - t * 0.5);
    kam.position.set(cx + Math.sin(a) * r, y + (beregu ? 4.6 : 3.7), z + Math.cos(a) * r);
    kam.lookAt(cx, y + (beregu ? 1.6 : 1.75), z);
  };
  kamera.buang = () => {
    dunia.scene.remove(m);
    m.geometry.dispose();
  };
  return kamera;
}
