/** Podium di garis start: para juara duduk di kartnya dan bersorak. Mode Cup: semua anggota tim juara ikut naik. */
import * as THREE from 'three';
import { TIM, urutkanTim } from '../../../ekspedisi/src/aturan.js';
import { warnaPeserta } from '../atur.js';
import { BAHAN, b, gabung, kotakHalus } from './bahan.js';
import { Kart3D } from './pembalap3d.js';

const EMAS = ['#ffc62e', '#cfd8e3', '#dc9058'];
/** Tiga teratas: perorangan menurut Poin Game, atau tim menurut jumlah poin anggotanya. */
export function juaraBalap(papan, tim) {
  if (!tim) return papan.filter((x) => x.skor > 0 || x.selesai).slice(0, 3).map((x) => ({ nama: x.nama, skor: x.skor, warna: warnaPeserta(x, x.uid), orang: [x] }));
  return urutkanTim(papan, tim).filter((t) => t.skor > 0 || t.selesai).slice(0, 3).map((t) => ({ tim: t.tim, nama: t.nama, skor: t.skor, warna: TIM[t.tim].warna, anggota: t.anggota, orang: papan.filter((x) => x.tim === t.tim) }));
}

/** rupa(baris) = nomor pembalap. Mengembalikan fungsi kamera per bingkai; .buang() melepas semuanya. */
export function pasangPodium(sirkuit, juara, rupa) {
  const { L } = sirkuit.K;
  const grup = new THREE.Group();
  grup.userData.kart = true;
  const beregu = juara.some((j) => j.anggota);
  const t = L.titik(beregu ? -30 : -17, 0, 0);
  grup.position.set(t.x, t.y, t.z);
  grup.rotation.y = t.a + Math.PI;
  const kolom = beregu ? 2 : 1;
  const [lebar, jarak] = beregu ? [5.1, 2.7] : [3.9, 3.4];
  const alas = [];
  const kart = [];
  juara.forEach((j, i) => {
    const x = [0, -1, 1][i] * (lebar + 0.25);
    const tinggi = [2, 1.35, 0.8][i];
    const baris = Math.ceil(j.orang.length / kolom);
    const dalam = baris * jarak + 0.9;
    alas.push(b(kotakHalus(lebar, tinggi + 1.2, dalam, 0.15), '#f3f5fb', 'plastik', { p: [x, tinggi / 2 - 0.6, -dalam / 2 + 1.7] }), b(kotakHalus(lebar + 0.16, 0.24, dalam + 0.16, 0.08), EMAS[i], 'krom', { p: [x, tinggi, -dalam / 2 + 1.7] }), b(kotakHalus(lebar * 0.55, tinggi * 0.6, 0.1, 0.04), j.warna, 'plastik', { p: [x, tinggi * 0.45, 1.73] }));
    j.orang.forEach((o, n) => {
      const k = new Kart3D(rupa(o), { ringan: n >= 6, rinci: 0.75, bulu: n < 3 ? 6 : 0 });
      const s = beregu ? 0.92 : 1.12;
      k.obj.scale.setScalar(s);
      const isi = Math.min(kolom, j.orang.length - Math.floor(n / kolom) * kolom);
      k.obj.position.set(x + ((n % kolom) - (isi - 1) / 2) * 2.4, tinggi + 0.12, -Math.floor(n / kolom) * jarak);
      k.obj.rotation.y = beregu ? 0 : [0, 0.22, -0.22][i];
      k.lambat = n * 0.13 + i * 0.3;
      grup.add(k.obj);
      kart.push(k);
    });
  });
  const panggung = new THREE.Mesh(alas.length ? gabung(alas) : new THREE.BufferGeometry(), BAHAN.serba);
  panggung.castShadow = panggung.receiveShadow = true;
  grup.add(panggung);
  sirkuit.scene.add(grup);
  const pusat = new THREE.Vector3();
  const mata = new THREE.Vector3();
  let w = 0;
  const jalan = (dt, kamera) => {
    w += dt;
    const s = Math.sin(w * 0.32) * 0.36;
    const jauh = (beregu ? 16.5 : 11.5) * Math.max(1, 1.5 / kamera.aspect);
    mata.set(Math.sin(s) * jauh, beregu ? 6.4 : 4.4, Math.cos(s) * jauh + (beregu ? -2 : 0));
    kamera.position.copy(grup.localToWorld(mata));
    kamera.up.set(0, 1, 0);
    kamera.lookAt(grup.localToWorld(pusat.set(0, beregu ? 0.2 : 0.7, beregu ? -1 : 0)));
    if (kamera.fov !== 50) (kamera.fov = 50), kamera.updateProjectionMatrix();
    for (const k of kart) {
      if ((k.sorakNanti = (k.sorakNanti ?? k.lambat) - dt) <= 0) k.ekspresi('senang', 1.6), (k.sorakNanti = 2.3 + Math.random());
      k.gerak(dt, {});
      if (k.ringan) k.obj.position.y += (Math.max(0, Math.sin(w * 6 + k.lambat * 9)) * 0.12 - (k.naikLama ?? 0)), (k.naikLama = Math.max(0, Math.sin(w * 6 + k.lambat * 9)) * 0.12);
    }
    if (Math.random() < dt * 3) {
      grup.localToWorld(pusat.set((Math.random() - 0.5) * 22, 6 + Math.random() * 5, -4 - Math.random() * 8));
      sirkuit.efek.ledak(pusat.x, pusat.y, pusat.z, ['#ffd23c', '#4fd0ff', '#ff6ab8', '#6aff9a'][Math.floor(Math.random() * 4)]);
    }
  };
  jalan.buang = () => {
    sirkuit.scene.remove(grup);
    panggung.geometry.dispose();
  };
  jalan.fokus = { x: t.x, y: t.y, z: t.z };
  return jalan;
}
