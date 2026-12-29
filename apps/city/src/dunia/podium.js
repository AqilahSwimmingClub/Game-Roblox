/** Podium di Bundaran kota: tiga siswa dengan Uang Kota terbanyak bersorak di atas kendaraannya. */
import * as THREE from 'three';
import { warnaPeserta } from '../../../ekspedisi/src/data/bot-dasar.js';
import { BAHAN, b, gabung, kotakHalus } from '../../../racing/src/dunia/bahan.js';
import { Armada3D } from './armada3d.js';

const EMAS = ['#ffc62e', '#cfd8e3', '#dc9058'];
const TINGGI = [2.1, 1.4, 0.85];
export const juaraKota = (papan) => [...papan].filter((x) => x.skor > 0 || x.selesai).slice(0, 3).map((x) => ({ uid: x.uid, nama: x.nama, skor: x.skor, warna: warnaPeserta(x, x.uid), orang: x }));

/** rupa(baris) = nomor karakter. Mengembalikan fungsi kamera per bingkai; .buang() melepas semuanya. */
export function pasangPodium(dunia, juara, rupa) {
  const P = dunia.isi.peta;
  const grup = new THREE.Group();
  // di tengah jalan lebar dekat sekolah, menghadap bundaran
  const e = P.simpang.k23.ruas[0];
  const t = P.titik(e, Math.min(e.total / 2, 46));
  grup.position.set(t.x, t.y, t.z);
  grup.rotation.y = t.a;
  const alas = [b(kotakHalus(16.5, 0.5, 9, 0.2), '#14447f', 'plastik', { p: [0, -0.1, 0] }), b(kotakHalus(16.8, 0.16, 9.300, 0.06), '#ffc62e', 'krom', { p: [0, 0.1, 0] })];
  const kendaraan = [];
  juara.forEach((j, i) => {
    const x = [0, -1, 1][i] * 5.1;
    const h = TINGGI[i];
    alas.push(b(kotakHalus(4.8, h, 6.4, 0.15), '#f3f7ff', 'plastik', { p: [x, h / 2 + 0.1, 0] }), b(kotakHalus(5, 0.26, 6.6, 0.08), EMAS[i], 'krom', { p: [x, h + 0.1, 0] }), b(kotakHalus(2.2, h * 0.55, 0.12, 0.05), j.warna, 'plastik', { p: [x, h * 0.5 + 0.1, 3.24] }));
    const m = new Armada3D(rupa(j.orang), 0, [0, 2, 1][i], { rinci: 0.8, bayangan: dunia.k.bayangan > 0 });
    m.obj.position.set(x, h + 0.23, 0);
    m.obj.rotation.y = [0, 0.3, -0.3][i];
    m.nanti = i * 0.4;
    grup.add(m.obj);
    kendaraan.push(m);
  });
  const panggung = new THREE.Mesh(gabung(alas), BAHAN.serba);
  panggung.castShadow = panggung.receiveShadow = true;
  grup.add(panggung);
  dunia.scene.add(grup);
  dunia.pindah(t);
  const v = new THREE.Vector3();
  let w = 0;
  const jalan = (dt, kamera) => {
    w += dt;
    const s = Math.sin(w * 0.32) * 0.42;
    const jauh = 12.8 * Math.max(1, 1.5 / kamera.aspect);
    kamera.position.copy(grup.localToWorld(v.set(Math.sin(s) * jauh, 4.6, Math.cos(s) * jauh)));
    kamera.up.set(0, 1, 0);
    kamera.lookAt(grup.localToWorld(v.set(0, 0.5, 0)));
    if (kamera.fov !== 50) (kamera.fov = 50), kamera.updateProjectionMatrix();
    for (const m of kendaraan) {
      if ((m.nanti -= dt) <= 0) m.ekspresi('senang', 1.6), (m.nanti = 2.2 + Math.random());
      m.gerak(dt, {});
    }
    if (Math.random() < dt * 3) {
      grup.localToWorld(v.set((Math.random() - 0.5) * 24, 7 + Math.random() * 6, -5 - Math.random() * 8));
      dunia.efek.ledak(v.x, v.y, v.z, ['#ffd23c', '#4fd0ff', '#ff6ab8', '#6aff9a'][Math.floor(Math.random() * 4)]);
    }
  };
  jalan.buang = () => {
    dunia.scene.remove(grup);
    panggung.geometry.dispose();
  };
  jalan.fokus = { x: t.x, y: t.y, z: t.z, a: t.a, v: 0, zona: 'kota' };
  return jalan;
}
