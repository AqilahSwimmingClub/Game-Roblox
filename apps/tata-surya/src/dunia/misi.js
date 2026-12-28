/** Titik misi di satu planet: benda ruang angkasa, lampu merah → hijau, pilar cahaya, dan bintang penunjuk. */
import * as THREE from 'three';
import { bagian, satukan } from '../../../ekspedisi/src/dunia/alat.js';
import { BAHAN } from './bahan.js';
import { TITIK_MISI } from './bangunan.js';
import { jam } from './alam.js';

const WARNA = { aktif: new THREE.Color(0xff3b30), benar: new THREE.Color(0x35f08a), salah: new THREE.Color(0x7f93a6) };
const o = new THREE.Object3D();
const w = new THREE.Color();
const bintangGeo = () => {
  const s = new THREE.Shape(Array.from({ length: 10 }, (_, i) => new THREE.Vector2(Math.sin((i * Math.PI) / 5) * (i % 2 ? 0.17 : 0.38), Math.cos((i * Math.PI) / 5) * (i % 2 ? 0.17 : 0.38))));
  return satukan([bagian(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }).translate(0, 0, -0.05), 0xffc83a)]);
};

export class Misi3D {
  /** daftar = misi di planet ini (dari letakMisi). */
  constructor(scene, daftar) {
    this.grup = new THREE.Group();
    scene.add(this.grup);
    this.daftar = daftar.map((m) => ({ ...m, status: 'aktif', muncul: 0 }));
    this.lampu = [];
    TITIK_MISI.forEach((j, k) => {
      const isi = this.daftar.filter((m) => m.jenis === k);
      if (!isi.length) return;
      const pasang = (geo, mat, bayang) => {
        const m = new THREE.InstancedMesh(geo, mat, isi.length);
        isi.forEach((x, i) => {
          o.position.set(x.x, x.y - 0.03, x.z);
          o.rotation.set(0, x.arah, 0);
          o.scale.setScalar(1.12);
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
        });
        m.castShadow = m.receiveShadow = bayang;
        this.grup.add(m);
        return m;
      };
      for (const [b, l] of Object.entries(j.benda())) if (l.flat(3).length) pasang(satukan(l), BAHAN[b], b !== 'pijar');
      const lampu = pasang(satukan(j.lampu()), BAHAN.pijar, false);
      isi.forEach((x, i) => ((x.lampu = lampu), (x.ke = i)));
      this.lampu.push(lampu);
    });
    const n = Math.max(1, this.daftar.length);
    this.pilar = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.5, 0.62, 1, 18, 1, true).translate(0, 0.5, 0),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { t: jam },
        vertexShader: 'varying float h; varying vec3 c; varying float k; void main(){ h = position.y; c = instanceColor; vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.); vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal); k = pow(abs(normalize(-p.xyz).z * n.z + dot(n, normalize(-p.xyz))) * .5, 1.4); gl_Position = projectionMatrix * p; }',
        fragmentShader: 'varying float h, k; varying vec3 c; uniform float t; void main(){ float g = pow(1. - h, 1.7) * (.72 + .28 * sin(h * 40. - t * 5.)); gl_FragColor = vec4(c * g * k * 1.25, 1.); }',
      }),
      n,
    );
    this.bintang = new THREE.InstancedMesh(bintangGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.25, emissive: 0xff9d00, emissiveIntensity: 0.75 }), n);
    for (const m of [this.pilar, this.bintang]) {
      m.frustumCulled = false;
      this.grup.add(m);
    }
    this.daftar.forEach((m) => this.#warnai(m));
  }
  #warnai(m) {
    m.lampu.setColorAt(m.ke, WARNA[m.status]);
    m.lampu.instanceColor.needsUpdate = true;
  }
  tandai(id, status) {
    const m = this.daftar.find((x) => x.id === id);
    if (!m || m.status === status) return;
    m.status = status;
    m.kilat = 1;
    this.#warnai(m);
  }
  terdekat(p, jarak = 3.2) {
    let baik = null;
    for (const m of this.daftar) {
      const d = Math.hypot(m.x - p.x, m.z - p.z);
      if (m.status === 'aktif' && d < jarak && Math.abs(m.y - p.y) < 4) [jarak, baik] = [d, m];
    }
    return baik;
  }
  gambar(t, dt, kamera) {
    const kedip = 0.75 + 0.25 * Math.sin(t * 5);
    let ada = false;
    this.daftar.forEach((m, i) => {
      const aktif = m.status === 'aktif';
      m.kilat = Math.max(0, (m.kilat ?? 0) - dt * 0.55);
      if (aktif) m.lampu.setColorAt(m.ke, w.copy(WARNA.aktif).multiplyScalar(kedip)), (ada = true);
      const jauh = Math.hypot(kamera.position.x - m.x, kamera.position.z - m.z);
      const lebar = aktif ? 1 + Math.min(1.6, jauh / 70) : 0.8 + m.kilat * 1.6;
      o.rotation.set(0, 0, 0);
      o.position.set(m.x, m.y, m.z);
      o.scale.set(lebar, aktif ? 26 : 2 + m.kilat * 22, lebar);
      o.updateMatrix();
      this.pilar.setMatrixAt(i, o.matrix);
      this.pilar.setColorAt(i, aktif ? w.set(0xffb42e).multiplyScalar(0.75) : w.copy(WARNA[m.status]).multiplyScalar(m.status === 'benar' ? 0.35 + m.kilat : m.kilat * 0.8));
      o.position.y = m.y + TITIK_MISI[m.jenis].tinggi + 1.05 + Math.sin(t * 2 + i) * 0.12;
      o.rotation.y = t * 1.6 + i;
      o.scale.setScalar(aktif ? 1 + Math.min(1.8, jauh / 45) : 0.0001);
      o.updateMatrix();
      this.bintang.setMatrixAt(i, o.matrix);
    });
    for (const m of [this.pilar, this.bintang]) m.instanceMatrix.needsUpdate = true;
    if (this.pilar.instanceColor) this.pilar.instanceColor.needsUpdate = true;
    if (ada) for (const l of this.lampu) l.instanceColor.needsUpdate = true;
  }
  buang() {
    this.grup.removeFromParent();
    this.grup.traverse((x) => {
      x.geometry?.dispose();
      x.dispose?.();
      if (x.material && !x.material.userData.tetap) x.material.dispose();
    });
  }
}
