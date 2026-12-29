/**
 * Benda berulang (gedung, pohon, lampu …) sebagai InstancedMesh: satu gambar per jenis untuk seluruh dunia.
 * Tiap sektor 250 m dimuat saat didekati dan dibuang saat ditinggalkan; yang di belakang kamera tidak dikirim ke kartu grafis.
 */
import * as THREE from 'three';
import { bayanganDaun } from '../../../racing/src/dunia/bahan.js';
import { SEKTOR, SX, SZ, kunciSektor, pusatSektor } from '../peta/isi.js';
import { acakTitik, derau } from '../../../ekspedisi/src/dunia/derau.js';
import { X0, Z0, zonaDi } from '../peta/zona.js';
import { SIFAT_BENDA, bahanBersama, bentuk } from './bentuk.js';
import { tiangJembatan } from './tanah.js';

const { hypot, min, max } = Math;
const TAMBAHAN = { gedung: 'atapgedung', menara: 'atapmenara' }; // bagian atas dan etalase gedung ikut ukurannya
const LANGKA = { pesawat: 8, tenda: 8, halte: 30, surya: 40, kubah: 8, kristal: 60, perahu: 200, gubuk: 120, kontainer: 160 };
const o = new THREE.Object3D();
const W = new THREE.Color();

export class Isi3D {
  constructor(isi, k) {
    this.isi = isi;
    this.k = k;
    this.obj = new THREE.Group();
    this.muat = new Map(); // sektor yang sedang ada di memori
    this.jenis = new Map();
    // tiang jembatan dikelompokkan per sektor
    this.tiang = new Map();
    this.semuaTiang = 0;
    for (const t of tiangJembatan(isi.peta)) {
      const q = kunciSektor(t.x, t.z);
      if (!this.tiang.has(q)) this.tiang.set(q, []);
      this.tiang.get(q).push(t);
      this.semuaTiang++;
    }
    this.bola = new THREE.Sphere(new THREE.Vector3(), SEKTOR * 0.75);
    this.kerucut = new THREE.Frustum();
    this.m4 = new THREE.Matrix4();
    this.lalu = new THREE.Vector4(1e9);
  }
  #mesh(j) {
    if (this.jenis.has(j)) return this.jenis.get(j);
    const [bahan, jarak, bayang] = SIFAT_BENDA[j] ?? ['kota', 2.4, 1];
    // tempat instansi secukupnya menurut jarak pandang; benda langka memakai sedikit saja
    const muat = j === 'tiang' ? this.semuaTiang : min(1400, LANGKA[j] ?? 1400);
    const m = new THREE.InstancedMesh(bentuk(j), bahanBersama()[bahan], max(1, muat));
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max(1, muat) * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.count = 0;
    m.castShadow = !!bayang && this.k.bayangan > 0;
    m.receiveShadow = this.k.bayangan > 0 && bahan !== 'rimbun';
    if (bahan === 'rimbun') m.customDepthMaterial = bayanganDaun;
    const isi = { m, jarak: jarak * this.k.benda, muat: max(1, muat) };
    this.jenis.set(j, isi);
    this.obj.add(m);
    return isi;
  }
  /** Matriks semua benda satu sektor, dikelompokkan per jenis. */
  #bangun(kunci) {
    const kel = new Map();
    const tambah = (j, b, s) => {
      if (!kel.has(j)) kel.set(j, []);
      o.position.set(b.x, b.y, b.z);
      o.rotation.set(0, b.a ?? 0, 0);
      if (Array.isArray(s)) o.scale.set(...s);
      else o.scale.setScalar(s);
      o.updateMatrix();
      W.set(b.w ?? '#ffffff');
      kel.get(j).push([b.x, b.z, Float32Array.from(o.matrix.elements), [W.r, W.g, W.b]]);
    };
    for (const b of this.isi.isiSektor(kunci)) {
      // semak dan pakis dijarangkan di HP lemah
      if ((b.j === 'semak' || b.j === 'pakis') && this.k.rinci < 0.5 && ((b.x * 7) | 0) % 2) continue;
      tambah(b.j, b, b.s ?? 1);
      if (TAMBAHAN[b.j]) tambah(TAMBAHAN[b.j], b, b.s);
    }
    for (const t of this.tiang.get(kunci) ?? []) tambah('tiang', { ...t, w: t.jenis === 'kayu' ? '#8a5f39' : null }, t.jenis === 'kayu' ? [0.45, t.t, 0.45] : [1.3, t.t, 1.3]);
    const [x, z] = pusatSektor(kunci);
    return { kel, x, z };
  }
  /** Panggil tiap bingkai: memuat paling banyak satu sektor, membuang yang jauh, lalu menyusun yang terlihat. */
  langkah(x, z, kamera, paksa = false) {
    const jauh = 3.4 * this.k.benda;
    let terdekat = null;
    let jd = 1e9;
    for (let k = 0; k < SX * SZ; k++) {
      const d = hypot(((k % SX) + 0.5) * SEKTOR + X0 - x, (((k / SX) | 0) + 0.5) * SEKTOR + Z0 - z) - SEKTOR * 0.7;
      if (this.muat.has(k)) {
        if (d > jauh + 120) this.muat.delete(k), (this.kotor = true);
      } else if (d < jauh && (paksa || d < jd)) {
        if (paksa) this.muat.set(k, this.#bangun(k)), (this.kotor = true);
        else (jd = d), (terdekat = k);
      }
    }
    if (terdekat !== null) this.muat.set(terdekat, this.#bangun(terdekat)), (this.kotor = true);
    const p = kamera.position;
    const q = kamera.quaternion;
    const L = this.lalu;
    const putar = Math.abs(q.x * L.x + q.y * L.y + q.z * L.z + q.w * L.w);
    if (!this.kotor && putar > 0.99985 && this.pos && this.pos.distanceToSquared(p) < 9) return;
    this.kotor = false;
    L.set(q.x, q.y, q.z, q.w);
    (this.pos ??= new THREE.Vector3()).copy(p);
    this.kerucut.setFromProjectionMatrix(this.m4.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse));
    for (const t of this.jenis.values()) t.n = 0;
    for (const s of this.muat.values()) {
      this.bola.center.set(s.x, 30, s.z);
      const dekat = hypot(s.x - x, s.z - z) < SEKTOR * 0.95;
      if (!dekat && !this.kerucut.intersectsSphere(this.bola)) continue;
      for (const [j, daftar] of s.kel) {
        const t = this.#mesh(j);
        t.n ??= 0;
        const [M, C] = [t.m.instanceMatrix.array, t.m.instanceColor.array];
        for (const [bx, bz, e, w] of daftar) {
          const d = hypot(bx - x, bz - z);
          if (d > t.jarak || t.n >= t.muat) continue;
          const i = t.n++;
          M.set(e, i * 16);
          const f = (t.jarak - d) / (t.jarak * 0.12); // muncul sambil membesar, tidak tiba-tiba
          if (f < 1) for (let c = 0; c < 11; c++) M[i * 16 + c] *= f;
          C.set(w, i * 3);
        }
      }
    }
    for (const t of this.jenis.values()) {
      t.m.count = t.n;
      t.m.visible = t.n > 0;
      if (!t.n) continue;
      for (const a of [t.m.instanceMatrix, t.m.instanceColor]) a.clearUpdateRanges(), a.addUpdateRange(0, t.n * a.itemSize), (a.needsUpdate = true);
    }
  }
}

/** Rumpun rumput di sekitar pemain; petaknya tetap, hanya yang dekat yang digambar. */
export class Rumput {
  constructor(isi, k) {
    this.isi = isi;
    this.jauh = k.rinci < 0.9 ? 26 : 40;
    this.n = Math.round((this.jauh / 2.4) ** 2 * 3.3);
    this.obj = new THREE.InstancedMesh(bentuk('rumputan'), bahanBersama().rumput, this.n);
    this.obj.frustumCulled = false;
    this.obj.receiveShadow = k.bayangan > 0;
    this.obj.count = 0;
    this.kini = '';
  }
  langkah(x, z, y) {
    const G = 2.4;
    const kunci = `${Math.floor(x / 5)},${Math.floor(z / 5)},${y > 40 + this.isi.peta.tanah(x, z)}`;
    if (kunci === this.kini) return;
    this.kini = kunci;
    let n = 0;
    const R = Math.ceil(this.jauh / G);
    const [ci, cj] = [Math.floor(x / G), Math.floor(z / G)];
    if (!kunci.endsWith('true'))
      for (let j = -R; j <= R; j++)
        for (let i = -R; i <= R && n < this.n; i++) {
          if (i * i + j * j > R * R) continue;
          const [u, v] = [ci + i, cj + j];
          const q = acakTitik(u, v);
          const [a, b] = [(u + q) * G, (v + acakTitik(u + 9, v)) * G];
          const h = this.isi.peta.tanah(a, b);
          const zona = zonaDi(a, b).id;
          if (h < 4.2 || (zona === 'salju' && h > 20) || derau(a / 11 + 3, b / 11 + 70) < 0.34 || this.isi.keras(a, b) || this.isi.peta.jalanDi(a, b, 1e9, 1, this.t ??= {}) || (zona !== 'hutan' && this.isi.peta.jalanDi(a, b, 1e9, 5.2, this.t))) continue;
          o.position.set(a, h - 0.05, b);
          o.rotation.set(0, q * 6.3, 0);
          o.scale.setScalar(0.55 + q * 0.5);
          o.updateMatrix();
          this.obj.setMatrixAt(n++, o.matrix);
        }
    this.obj.count = n;
    this.obj.instanceMatrix.needsUpdate = true;
  }
}
