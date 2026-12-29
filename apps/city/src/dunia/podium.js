/** Podium di Bundaran kota: tiga siswa dengan Uang Kota terbanyak berdiri dan bersorak, mobilnya diparkir di belakang. */
import * as THREE from 'three';
import { warnaPeserta } from '../../../ekspedisi/src/data/bot-dasar.js';
import { BAHAN, b, gabung, kotakHalus } from '../../../racing/src/dunia/bahan.js';
import { JALAN_KAKI } from '../gerak/kendaraan.js';
import { Armada3D } from './armada3d.js';

const EMAS = ['#ffc62e', '#cfd8e3', '#dc9058'];
const TINGGI = [1.15, 0.75, 0.45];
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
  const alas = [b(kotakHalus(9.4, 0.4, 4.2, 0.12), '#1a1f29', 'plastik', { p: [0, 0, 0] })];
  const kendaraan = [];
  juara.forEach((j, i) => {
    const x = [0, -1, 1][i] * 2.75;
    const h = TINGGI[i];
    alas.push(b(kotakHalus(2.6, h, 2.6, 0.06), '#e9ecf1', 'plastik', { p: [x, h / 2 + 0.2, 0] }), b(kotakHalus(2.7, 0.1, 2.7, 0.04), EMAS[i], 'krom', { p: [x, h + 0.2, 0] }), b(kotakHalus(1.5, h * 0.5, 0.08, 0.03), j.warna, 'plastik', { p: [x, h * 0.5 + 0.2, 1.31] }));
    const buat = (kd, p, a) => {
      const m = new Armada3D(rupa(j.orang), kd, [0, 2, 1][i], { rinci: 0.8, bayangan: dunia.k.bayangan > 0 });
      m.obj.position.set(...p);
      m.obj.rotation.y = a;
      grup.add(m.obj);
      return m;
    };
    const m = buat(JALAN_KAKI, [x, h + 0.25, 0], [0, 0.25, -0.25][i]);
    m.nanti = i * 0.4;
    kendaraan.push(m);
    buat(0, [[0, -1, 1][i] * 4.6, 0, -5.4], [0.5, 0.75, -0.75][i]).kosongkan();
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
    const jauh = 8.2 * Math.max(1, 1.5 / kamera.aspect);
    kamera.position.copy(grup.localToWorld(v.set(Math.sin(s) * jauh, 2.7, Math.cos(s) * jauh)));
    kamera.up.set(0, 1, 0);
    kamera.lookAt(grup.localToWorld(v.set(0, 1.15, 0)));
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
