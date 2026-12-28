/** Titik misi di dunia: peti harta (pantai, laut, pulau), obor kuno (hutan), prasasti (sungai), altar kristal (candi), papan kabar (desa), tungku batu (gunung), masing-masing dengan bintang penanda. */
import * as THREE from 'three';
import { bagian, bahan, bola, gumpal, kotak, kotakHalus, satukan, tabung } from './alat.js';

const BATU = 0xa9a08a;
const bentukDasar = {
  pantai: () => satukan([bagian(kotakHalus(1.1, 0.5, 0.72, 0.06), 0xa8672f, { p: [0, 0.3, 0] }), ...[-0.42, 0, 0.42].map((x) => bagian(kotak(0.09, 0.53, 0.75), 0xf0bb3f, { p: [x, 0.3, 0] })), bagian(gumpal(0.42, 1, 0.3), 0xf6e3b4, { p: [0.55, 0.02, 0.4], s: [1.3, 0.4, 1] }), bagian(gumpal(0.36, 1, 0.3), 0xf6e3b4, { p: [-0.6, 0.02, -0.2], s: [1.2, 0.45, 1] })]),
  hutan: () => satukan([bagian(tabung(0.5, 0.62, 0.34, 8), BATU, { p: [0, 0.17, 0] }), bagian(tabung(0.2, 0.3, 1.15, 8), 0x8f8672, { p: [0, 0.85, 0] }), bagian(tabung(0.44, 0.22, 0.34, 10), 0x5b5144, { p: [0, 1.55, 0] }), bagian(new THREE.TorusGeometry(0.42, 0.05, 6, 14), 0xe2b13c, { p: [0, 1.7, 0], r: [Math.PI / 2, 0, 0] }), bagian(bola(0.2, 8, 6), 0x6f9a45, { p: [0.4, 0.3, 0.2], s: [1.5, 0.5, 1] })]),
  sungai: () => satukan([bagian(kotakHalus(1.15, 0.26, 0.7, 0.06), 0x8f8672, { p: [0, 0.13, 0] }), bagian(kotakHalus(0.86, 1.45, 0.28, 0.12), BATU, { p: [0, 0.95, 0], r: [-0.05, 0, 0] }), ...[0.55, 0.8, 1.05, 1.3].map((y, i) => bagian(kotak(0.5 - (i % 2) * 0.12, 0.07, 0.04), 0x4f7f86, { p: [0, y, 0.15 - y * 0.05 + 0.04] })), bagian(bola(0.26, 8, 6), 0x6f9a45, { p: [-0.3, 1.62, 0], s: [1.3, 0.4, 0.8] })]),
  candi: () => satukan([bagian(tabung(0.62, 0.74, 0.28, 6), BATU, { p: [0, 0.14, 0] }), bagian(tabung(0.42, 0.5, 0.6, 6), 0x8f8672, { p: [0, 0.55, 0] }), bagian(tabung(0.6, 0.46, 0.2, 6), BATU, { p: [0, 0.92, 0] }), ...[0, 1, 2].map((i) => bagian(new THREE.ConeGeometry(0.1, 0.42, 6), 0x7fe9ff, { p: [Math.cos(i * 2.1) * 0.56, 0.42, Math.sin(i * 2.1) * 0.56], r: [Math.sin(i * 2.1) * 0.4, 0, -Math.cos(i * 2.1) * 0.4] }))]),
  desa: () => satukan([...[-1, 1].map((s) => bagian(tabung(0.08, 0.1, 1.9, 7), 0x7a5230, { p: [s * 0.62, 0.95, 0] })), bagian(kotakHalus(1.5, 0.95, 0.12, 0.05), 0xc4935e, { p: [0, 1.25, 0] }), bagian(kotak(0.5, 0.6, 0.03), 0xfff6df, { p: [-0.33, 1.25, 0.08], r: [0, 0, 0.05] }), bagian(kotak(0.42, 0.48, 0.03), 0xffe08a, { p: [0.32, 1.27, 0.08], r: [0, 0, -0.07] }), bagian(kotakHalus(1.8, 0.12, 0.6, 0.04), 0xc2553a, { p: [0, 1.88, 0] })]),
  gunung: () => satukan([bagian(tabung(0.55, 0.78, 0.5, 7), 0x4b403c, { p: [0, 0.25, 0] }), bagian(tabung(0.7, 0.42, 0.42, 7), 0x5f514b, { p: [0, 0.7, 0] }), bagian(tabung(0.52, 0.52, 0.05, 7), 0xff7a2e, { p: [0, 0.91, 0] }), ...[0, 1, 2, 3].map((i) => bagian(gumpal(0.24, 1, 0.6, i), 0x3b3230, { p: [Math.cos(i * 1.6) * 0.8, 0.1, Math.sin(i * 1.6) * 0.8] }))]),
};
bentukDasar.laut = bentukDasar.pulau = bentukDasar.pantai;
/** Zona yang misinya berupa peti bertutup. */
const PETI = new Set(['pantai', 'laut', 'pulau']);
function bintang() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.17 : 0.38;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }).translate(0, 0, -0.05);
}
const TINGGI = { pantai: 0.55, hutan: 1.72, sungai: 1.7, candi: 1.02, desa: 1.75, gunung: 0.85, laut: 0.55, pulau: 0.55 };
const o = new THREE.Object3D();
const EMAS = new THREE.Color(0xffc533);
const HIJAU = new THREE.Color(0x46e07f);
const KELABU = new THREE.Color(0x9fb3bd);

export class Misi3D {
  /** daftar = letakMisi(): { id, no, poin, x, y, z, zona, arah } */
  constructor(dunia, daftar) {
    this.dunia = dunia;
    this.daftar = daftar.map((m) => ({ ...m, status: 'aktif', muncul: 0 }));
    const scene = dunia.scene;
    this.grup = new THREE.Group();
    scene.add(this.grup);
    const mat = bahan({ roughness: 0.75 });
    for (const zona of Object.keys(bentukDasar)) {
      const isi = this.daftar.filter((m) => m.zona === zona);
      if (!isi.length) continue;
      const mesh = new THREE.InstancedMesh(bentukDasar[zona](), mat, isi.length);
      isi.forEach((m, i) => {
        o.position.set(m.x, m.y - 0.04, m.z);
        o.rotation.set(0, m.arah, 0);
        o.scale.setScalar(1.15);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.grup.add(mesh);
    }
    const n = Math.max(1, this.daftar.length);
    const inst = (g, m) => {
      const x = new THREE.InstancedMesh(g, m, n);
      x.frustumCulled = false;
      x.setColorAt(0, EMAS);
      this.grup.add(x);
      return x;
    };
    const tutup = satukan([bagian(tabung(0.36, 0.36, 1.1, 12).rotateZ(Math.PI / 2), 0xb87236, { s: [1, 0.9, 1] }), ...[-0.42, 0, 0.42].map((x) => bagian(tabung(0.375, 0.375, 0.09, 12).rotateZ(Math.PI / 2), 0xf0bb3f, { p: [x, 0, 0], s: [1, 0.9, 1] })), bagian(kotakHalus(0.18, 0.2, 0.08, 0.03), 0xffd766, { p: [0, -0.05, 0.36] })]).translate(0, 0, 0.36);
    this.tutup = new THREE.InstancedMesh(tutup, mat, n);
    this.tutup.frustumCulled = false;
    this.tutup.castShadow = true;
    this.grup.add(this.tutup);
    this.bintang = inst(bintang(), new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0.35, emissive: 0xffffff, emissiveIntensity: 0.22 }));
    this.api = inst(new THREE.ConeGeometry(0.24, 0.85, 8).translate(0, 0.38, 0), new THREE.MeshBasicMaterial({ toneMapped: false }));
    this.tiang = inst(
      new THREE.CylinderGeometry(0.34, 0.5, 9, 12, 1, true).translate(0, 4.5, 0),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: 'varying float y; varying vec3 w; void main(){ y = uv.y; w = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
        fragmentShader: 'varying float y; varying vec3 w; void main(){ gl_FragColor = vec4(w, pow(1. - y, 1.8) * .42); }',
      }),
    );
  }
  tandai(id, status) {
    const m = this.daftar.find((x) => x.id === id);
    if (!m || m.status === status) return;
    m.status = status;
    m.muncul = 1;
    // titik pertama zona candi adalah gerbangnya
    if (status === 'benar' && m.zona === 'candi' && m.x === 0) this.dunia.nyalakanGerbang();
  }
  /** Misi aktif terdekat dalam jangkauan. */
  terdekat(p, jarak = 3) {
    let hasil = null;
    let d0 = jarak;
    for (const m of this.daftar) {
      if (m.status !== 'aktif' || Math.abs(m.y - p.y) > (m.zona === 'laut' ? 2.4 : 4)) continue;
      const d = Math.hypot(m.x - p.x, m.z - p.z);
      if (d < d0) [d0, hasil] = [d, m];
    }
    return hasil;
  }
  gambar(t, dt) {
    this.daftar.forEach((m, i) => {
      m.muncul = Math.max(0, m.muncul - dt);
      const aktif = m.status === 'aktif';
      const w = aktif ? EMAS : m.status === 'benar' ? HIJAU : KELABU;
      const atas = m.y + TINGGI[m.zona] * 1.15;
      o.rotation.set(0, t * (aktif ? 1.6 : 0.5) + i, 0);
      o.position.set(m.x, atas + (aktif ? 1.05 + Math.sin(t * 2 + i) * 0.13 : 1.3) + m.muncul * 1.4, m.z);
      o.scale.setScalar(aktif ? 1.15 : 0.6);
      o.updateMatrix();
      this.bintang.setMatrixAt(i, o.matrix);
      this.bintang.setColorAt(i, w);
      // api: menyala permanen setelah benar
      const nyala = m.status === 'benar' && !PETI.has(m.zona);
      o.position.set(m.x, atas, m.z);
      o.rotation.set(Math.sin(t * 8 + i) * 0.1, t * 3, Math.cos(t * 7 + i) * 0.1);
      const k = 1 + Math.sin(t * 12 + i) * 0.15;
      o.scale.set(nyala ? 1 : 0, nyala ? k : 0, nyala ? 1 : 0);
      o.updateMatrix();
      this.api.setMatrixAt(i, o.matrix);
      this.api.setColorAt(i, m.zona === 'candi' ? HIJAU : o.userData.api);
      o.position.set(m.x, m.y, m.z);
      o.rotation.set(0, 0, 0);
      o.scale.set(aktif ? 1 : 0, aktif ? 1 : 0, aktif ? 1 : 0);
      o.updateMatrix();
      this.tiang.setMatrixAt(i, o.matrix);
      this.tiang.setColorAt(i, w);
      // tutup peti terbuka setelah selesai
      o.rotation.order = 'YXZ';
      m.buka = THREE.MathUtils.damp(m.buka ?? 0, aktif ? 0 : -1.9, 5, dt);
      o.position.set(m.x - Math.sin(m.arah) * 0.41, atas + 0.02, m.z - Math.cos(m.arah) * 0.41);
      o.rotation.set(m.buka, m.arah, 0);
      o.scale.setScalar(PETI.has(m.zona) ? 1.15 : 0);
      o.updateMatrix();
      this.tutup.setMatrixAt(i, o.matrix);
      o.rotation.order = 'XYZ';
    });
    for (const m of [this.bintang, this.api, this.tiang, this.tutup]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
  buang() {
    this.dunia.scene.remove(this.grup);
    this.grup.traverse((x) => x.geometry?.dispose());
  }
}
o.userData.api = new THREE.Color(0xff9d2e);
