/** Gambar mobil parkir, lalu lintas, warga, dan koper: satu InstancedMesh per bentuk. */
import * as THREE from 'three';
import { b, gabung, jam, kotak, kotakHalus } from '../../../racing/src/dunia/bahan.js';
import { JENIS_PARKIR, Pejalan } from '../data/keramaian.js';
import { CAT } from '../data/toko.js';
import { BENTUK_NPC } from '../gerak/lalu.js';
import { bentukParkir, ukuran } from './armada3d.js';
import { LAMPU, bahanBersama, bahanKota } from './bentuk.js';
import { mobilRingkas, rodaMobil } from './mobil3d.js';
import { SENDI, pejalanPadat } from './orang3d.js';

const { min, max, hypot, sin } = Math;
const o = new THREE.Object3D();
const W = new THREE.Color();
const WARNA_MOBIL = ['#f1f3f5', '#1d2025', '#a9aeb6', '#8c1f24', '#27466b', '#5c6168', '#d8d2c4', '#2f4a3c'];
const KACA = '#18222c';
const NPC = {
  sedan: () => mobilRingkas('sedan'),
  van: () => mobilRingkas('van'),
  truk: () => gabung(
    b(kotakHalus(2.2, 2.3, 4.6, 0.05), '#dfe2e6', 'baja', { p: [0, 2.05, -1.15] }), b(kotak(2.1, 0.24, 6.6), '#22252b', 'baja', { p: [0, 0.72, -0.1] }), b(kotakHalus(2.1, 1.05, 1.7, 0.14), '#ffffff', 'cat', { p: [0, 1.2, 2.25] }), b(kotakHalus(2, 0.8, 1.4, 0.16), '#ffffff', 'cat', { p: [0, 2.02, 2.1] }),
    b(kotakHalus(1.8, 0.62, 0.06, 0.03), KACA, 'kaca', { p: [0, 2.02, 2.81] }), b(kotak(2.03, 0.5, 0.8), KACA, 'kaca', { p: [0, 2.04, 2.2] }), b(kotak(1.9, 0.3, 0.06), '#22252b', 'plastik', { p: [0, 0.8, 3.12] }),
    [-1, 1].map((s) => [b(kotakHalus(0.3, 0.16, 0.08, 0.03), '#fff6dc', [0.1, 0.12, 0.75, -1], { p: [s * 0.8, 1.02, 3.1] }), b(kotak(0.3, 0.12, 0.04), '#e01b1b', [0, 0.15, 0.7, -1], { p: [s * 0.8, 0.8, -3.46] }), [2.15, -1.6, -2.6].map((z) => rodaMobil(0.45, 0.3, { murah: true }).translate(s * 0.95, 0.45, z))])),
  angkot: () => mobilRingkas('angkot', b(kotakHalus(0.7, 0.16, 0.16, 0.04), '#ffd34d', LAMPU, { p: [0, 2.02, 0.9] })),
};
const koperGeo = () => gabung(b(kotakHalus(0.62, 0.44, 0.2, 0.05), '#6b4a2c', 'kulit'), b(kotak(0.64, 0.03, 0.21), '#c9a24a', 'krom', { p: [0, 0.06, 0] }), [-0.18, 0.18].map((x) => b(kotak(0.05, 0.08, 0.22), '#c9a24a', 'krom', { p: [x, 0.06, 0] })), b(new THREE.TorusGeometry(0.09, 0.018, 6, 12, Math.PI), '#2a1d14', 'karet', { p: [0, 0.22, 0] }));

/** Bahan warga: kaki, lutut, lengan, dan siku diayunkan di kartu grafis menurut fase tiap orang. */
function bahanWarga() {
  const m = bahanKota();
  const dasar = m.onBeforeCompile;
  const f = (x) => x.toFixed(3);
  m.onBeforeCompile = (s, r) => {
    dasar(s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 sendi; attribute float fase;
      void ayun(inout vec3 p, inout vec3 n, float y0, float a) { float c = cos(a), d = sin(a); vec2 q = vec2(p.y - y0, p.z); p.y = y0 + q.x * c - q.y * d; p.z = q.x * d + q.y * c; q = n.yz; n.y = q.x * c - q.y * d; n.z = q.x * d + q.y * c; }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec3 titikW = position;
        { float g = sin(fase) * sendi.y, h = cos(fase) * sendi.y; int j = int(sendi.x + .5);
          if (j == 2) ayun(titikW, objectNormal, ${f(SENDI.lutut)}, .1 + max(0., h) * .85);
          if (j == 1 || j == 2) ayun(titikW, objectNormal, ${f(SENDI.pinggul)}, -g * .48);
          if (j == 4) ayun(titikW, objectNormal, ${f(SENDI.siku)}, -.35);
          if (j == 3 || j == 4) ayun(titikW, objectNormal, ${f(SENDI.bahu)}, g * .42);
          titikW.y += abs(cos(fase)) * .025 - .012; }`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = titikW;');
  };
  m.customProgramCacheKey = () => 'wargakota';
  m.userData.tetap = true;
  return m;
}
let bahanW;

export class Keramaian {
  constructor(dunia, { parkir, koper, lalu }) {
    Object.assign(this, { d: dunia, parkir, koper, lalu });
    const g = (this.obj = new THREE.Group());
    const bayang = dunia.k.bayangan > 0;
    const lemah = dunia.k.rinci < 0.5;
    this.lemah = lemah;
    const buat = (geo, n, bahan = bahanBersama().kota) => {
      const m = new THREE.InstancedMesh(geo, bahan, n);
      m.frustumCulled = false;
      m.count = 0;
      m.castShadow = bayang;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
      g.add(m);
      return m;
    };
    this.mNpc = BENTUK_NPC.map((j) => buat(NPC[j](), 24));
    this.mParkir = new Map(JENIS_PARKIR.map((kd) => [kd, buat(bentukParkir(kd), 30)]));
    this.mKoper = buat(koperGeo(), 12);
    // jenis warga dibatasi supaya jumlah gambarnya tetap kecil
    this.rupa = lemah ? [1, 7, 16] : [0, 3, 7, 9, 11, 13, 14, 16];
    this.perRupa = lemah ? 5 : 8;
    this.pejalan = new Pejalan(dunia.isi.peta, lemah ? 34 : 22);
    this.mWarga = this.rupa.map((k) => {
      const m = buat(pejalanPadat(k).clone(), this.perRupa, (bahanW ??= bahanWarga()));
      m.geometry.setAttribute('fase', (m.fase = new THREE.InstancedBufferAttribute(new Float32Array(this.perRupa), 1).setUsage(THREE.DynamicDrawUsage)));
      return m;
    });
    dunia.scene.add(g);
  }
  #taruh(M, n, x, y, z, dongak, a, s, warna) {
    if (n >= M.instanceMatrix.count) return false;
    o.position.set(x, y, z);
    o.rotation.set(dongak, a, 0, 'YXZ');
    o.scale.setScalar(s);
    o.updateMatrix();
    M.setMatrixAt(n, o.matrix);
    if (warna) M.setColorAt(n, W.set(warna));
    M.count = n + 1;
    return true;
  }
  /** k = pemain; hilang = mobil parkir yang sedang dipinjam; ambil = koper yang sudah diambil. */
  gerak(dt, k, T, hilang, ambil) {
    const { x, z } = k;
    const semua = [...this.mNpc, ...this.mParkir.values(), this.mKoper, ...this.mWarga];
    for (const M of semua) M.count = 0;
    this.lalu.langkah(T);
    const batas = min(420, this.d.k.benda * 1.3);
    for (const c of this.lalu.mobil) if (c.jalan && hypot(c.x - x, c.z - z) < batas) this.#taruh(this.mNpc[c.j], this.mNpc[c.j].count, c.x, c.y + 0.06, c.z, c.dongak, c.arah, max(0.01, c.f), c.j === 3 ? '#1f7a56' : WARNA_MOBIL[c.w]);
    const jp = min(this.lemah ? 110 : 190, this.d.k.benda);
    this.parkir.sekitar(x, z, jp, (m) => {
      const j = hypot(m.x - x, m.z - z);
      if (j > jp || hilang.has(m.i)) return;
      const M = this.mParkir.get(m.kd);
      this.#taruh(M, M.count, m.x, m.y, m.z, 0, m.a, min(1, (jp - j) / 12), (CAT[m.cat].w ?? ukuran(m.kd).cat)[0]);
    });
    this.koper.sekitar(x, z, 90, (q) => {
      if (!ambil.has(q.i)) this.#taruh(this.mKoper, this.mKoper.count, q.x, q.y + sin(jam.value * 2 + q.i) * 0.12, q.z, 0, jam.value * 1.2 + q.i, 1.5);
    });
    const jauh = this.lemah ? 55 : 100;
    this.pejalan.sekitar(T, dt, x, z, jauh, k.kaki ? { x, z, v: 0 } : k, (w) => {
      const M = this.mWarga[w.k % this.rupa.length];
      const n = M.count;
      if (this.#taruh(M, n, w.x, w.y, w.z, 0, w.a, min(1, (jauh - w.j) / 8))) M.fase.array[n] = w.fase % 6.28318;
    });
    for (const M of semua) if ((M.visible = M.count > 0)) (M.instanceMatrix.needsUpdate = M.instanceColor.needsUpdate = true), M.fase && (M.fase.needsUpdate = true);
  }
  buang() {
    this.d.scene.remove(this.obj);
    for (const M of [...this.mNpc, ...this.mParkir.values(), this.mKoper, ...this.mWarga]) M.dispose();
    for (const M of this.mWarga) M.geometry.dispose();
  }
}
