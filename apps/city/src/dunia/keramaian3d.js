/** Gambar mobil parkir, lalu lintas, warga, hewan, dan koper: satu InstancedMesh per bentuk. */
import * as THREE from 'three';
import { b, gabung, jam, kotak, kotakHalus } from '../../../racing/src/dunia/bahan.js';
import { JENIS_PARKIR, Pejalan } from '../data/keramaian.js';
import { CAT } from '../data/toko.js';
import { BENTUK_NPC } from '../gerak/lalu.js';
import { bentukParkir, ukuran } from './armada3d.js';
import { LAMPU, bahanBersama, bahanKota, bentuk } from './bentuk.js';
import { mobilRingkas, rodaMobil } from './mobil3d.js';
import { SENDI, pejalanPadat, pejalanRingan } from './orang3d.js';
import { bentukHewan } from './satwa-kota.js';
import { bentukAcara } from './acara3d.js';
import { bahanSatwa } from '../../../ekspedisi/src/dunia/satwa-bentuk.js';
import { waktu } from '../../../ekspedisi/src/dunia/alat.js';
import { Kehidupan, sikapWarga } from '../data/kehidupan.js';

const { min, max, hypot, sin, cos } = Math;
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

/** Bahan warga: sudut sendinya (lihat sikapWarga) dikirim per orang, badannya ditekuk di kartu grafis. */
function bahanWarga() {
  const m = bahanKota();
  const dasar = m.onBeforeCompile;
  const f = (x) => x.toFixed(3);
  m.onBeforeCompile = (s, r) => {
    dasar(s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 sendi; attribute vec4 kakiW, lenganW; attribute vec2 badanW;
      void ayun(inout vec3 p, inout vec3 n, float y0, float a) { float c = cos(a), d = sin(a); vec2 q = vec2(p.y - y0, p.z); p.y = y0 + q.x * c - q.y * d; p.z = q.x * d + q.y * c; q = n.yz; n.y = q.x * c - q.y * d; n.z = q.x * d + q.y * c; }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec3 titikW = position;
        { int j = int(sendi.x + .5); bool kanan = sendi.y > 0.;
          if (j == 2) ayun(titikW, objectNormal, ${f(SENDI.lutut)}, kanan ? kakiW.w : kakiW.z);
          if (j == 1 || j == 2) ayun(titikW, objectNormal, ${f(SENDI.pinggul)}, kanan ? kakiW.y : kakiW.x);
          if (j == 4) ayun(titikW, objectNormal, ${f(SENDI.siku)}, kanan ? lenganW.w : lenganW.z);
          if (j == 3 || j == 4) ayun(titikW, objectNormal, ${f(SENDI.bahu)}, kanan ? lenganW.y : lenganW.x);
          if (j == 0 || j > 2) ayun(titikW, objectNormal, ${f(SENDI.pinggul)}, badanW.x);
          titikW.y -= badanW.y; }`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = titikW;');
  };
  m.customProgramCacheKey = () => 'wargakota';
  m.userData.tetap = true;
  return m;
}
let bahanW;
let bahanH;
const WARNA_PERAHU = ['#d8432e', '#2a6fb0', '#f0b429', '#2f8f6a'];
const pose = [];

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
    this.buat = buat;
    // jenis warga dibatasi supaya jumlah gambarnya tetap kecil; yang agak jauh memakai bentuk ringan
    this.rupa = lemah ? [1, 7, 16, 5, 8, 11] : [0, 3, 7, 9, 11, 13, 14, 16, 8, 5, 12, 17];
    this.pejalan = new Pejalan(dunia.isi.peta, lemah ? 3.8 : 3.2);
    const warga = (bentuk, n) => this.rupa.map((k) => {
      const m = buat(bentuk(k).clone(), n, (bahanW ??= bahanWarga()));
      for (const [i, u] of [['kakiW', 4], ['lenganW', 4], ['badanW', 2]]) m.geometry.setAttribute(i, (m[i] = new THREE.InstancedBufferAttribute(new Float32Array(n * u), u).setUsage(THREE.DynamicDrawUsage)));
      return m;
    });
    this.mDekat = warga(pejalanPadat, lemah ? 1 : 6);
    this.mWarga = warga(pejalanRingan, lemah ? 24 : 28);
    this.jarakWarga = lemah ? [7, 52] : [22, 105]; // [bentuk lengkap, paling jauh]
    this.hidup = new Kehidupan(dunia.isi, { padat: lemah ? 0.8 : 1, jauh: lemah ? 85 : 135 });
    this.mHewan = new Map();
    this.mBenda = new Map();
    dunia.scene.add(g);
  }
  #taruh(M, n, x, y, z, dongak, a, s, warna, guling = 0) {
    if (n >= M.instanceMatrix.count) return false;
    o.position.set(x, y, z);
    o.rotation.set(dongak, a, guling, 'YXZ');
    o.scale.setScalar(s);
    o.updateMatrix();
    M.setMatrixAt(n, o.matrix);
    if (warna) M.setColorAt(n, W.set(warna));
    M.count = n + 1;
    return true;
  }
  /** Seorang warga dengan sikap tertentu. */
  #orang(k, sikap, t, x, y, z, a, j, kecil, dongak = 0) {
    if (j > this.jauhWarga) return;
    const i = k % this.rupa.length;
    const s = (kecil ? 0.72 : 1) * min(1, (this.jauhWarga - j) / 8);
    let M = j < this.batasDekat ? this.mDekat[i] : this.mWarga[i];
    if (!this.#taruh(M, M.count, x, y, z, dongak, a, s)) {
      M = this.mWarga[i];
      if (!this.#taruh(M, M.count, x, y, z, dongak, a, s)) return;
    }
    const n = M.count - 1;
    sikapWarga(sikap, t, pose);
    M.kakiW.setXYZW(n, pose[0], pose[1], pose[2], pose[3]);
    M.lenganW.setXYZW(n, pose[4], pose[5], pose[6], pose[7]);
    M.badanW.setXY(n, pose[8], pose[9]);
  }
  #hewan(jenis) {
    if (this.mHewan.has(jenis)) return this.mHewan.get(jenis);
    if (this.baru) return null; // satu bentuk baru per gambar supaya tidak tersendat
    this.baru = true;
    const n = 40;
    const m = this.buat(bentukHewan(jenis, this.lemah).clone(), n, (bahanH ??= Object.assign(bahanSatwa(), { userData: { tetap: true } })));
    m.geometry.setAttribute('aHidup', (m.hidup = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)));
    this.mHewan.set(jenis, m);
    return m;
  }
  #benda(j) {
    if (this.mBenda.has(j)) return this.mBenda.get(j);
    if (this.baru) return null;
    this.baru = true;
    const m = this.buat(j === 'perahu' ? bentuk('perahu') : bentukAcara(j), 24);
    this.mBenda.set(j, m);
    return m;
  }
  #acara(a, T, j) {
    const t = T + a.fase * 3;
    a.orang.forEach((r, i) => {
      let [x, y, z, arah, dongak] = [a.x + r.x + r.px, a.y + r.y, a.z + r.z + r.pz, r.a, 0];
      if (r.gerak === 'renang') {
        const p = t * 0.24 + r.a;
        [x, z, arah, dongak, y] = [a.x + sin(p) * 5 + r.px, a.z + cos(p) * 5 + r.pz, p + Math.PI / 2, 1.5, -0.04 + sin(t * 2 + i) * 0.04];
        [x, z] = [x - sin(arah) * 0.9, z - cos(arah) * 0.9];
      }
      this.#orang(r.k, r.sikap, t * 3.4 + i * 1.7, x, y, z, arah, j, r.kecil, dongak);
    });
    for (const q of a.benda) {
      const M = this.#benda(q.j);
      if (!M) continue;
      let [x, y, z, arah, dongak, guling, s] = [q.x, q.y, q.z, q.a, 0, 0, q.s ?? 1];
      const lokal = (u, v) => [u * cos(a.a) + v * sin(a.a), v * cos(a.a) - u * sin(a.a)];
      if (q.gerak === 'voli') {
        const p = t * 0.62;
        const f = p % 1;
        const maju = Math.floor(p) % 2 ? 1 : -1;
        [x, z] = lokal(maju * (3.3 - f * 6.6), sin(p * 1.3) * 1.2);
        y = 1.9 + sin(f * Math.PI) * 2.1;
        dongak = t * 3;
      } else if (q.gerak === 'lempar') {
        const f = (t * 0.55) % 1;
        [x, z] = lokal(0.2, (Math.floor(t * 0.55) % 2 ? 1 : -1) * (3 - f * 6));
        y = 1.5 + sin(f * Math.PI) * 1.3;
      } else if (q.gerak === 'layangan') (arah += sin(t * 0.5) * 0.35), (guling = sin(t * 0.8) * 0.12), (dongak = sin(t * 0.37) * 0.1);
      else if (q.gerak === 'apung') (y = sin(t * 1.4 + q.x) * 0.06), (guling = sin(t + q.z) * 0.08);
      else if (q.gerak === 'api') (s = 1 + sin(t * 9) * 0.06), (arah = t * 0.6);
      else if (q.gerak === 'layar') {
        const p = t * 0.07;
        [x, z, arah] = [sin(p) * 34, cos(p) * 34, p + Math.PI / 2];
        (y = -0.1 + sin(t * 0.9) * 0.12), (guling = sin(t * 0.7) * 0.08);
      }
      this.#taruh(M, M.count, a.x + x, a.y + y, a.z + z, dongak, arah, s, q.w === undefined ? null : WARNA_PERAHU[Math.floor(q.w * 4)], guling);
    }
  }
  /** k = pemain; hilang = mobil parkir yang sedang dipinjam; ambil = koper yang sudah diambil. */
  gerak(dt, k, T, hilang, ambil) {
    const { x, z } = k;
    const semua = this.#semua();
    waktu.value = jam.value;
    this.baru = false;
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
    // HP yang mulai berat: kerumunannya menipis sendiri
    const berat = this.d.berat;
    this.batasDekat = berat ? 0 : this.jarakWarga[0];
    const jauh = (this.jauhWarga = this.jarakWarga[1] * (berat ? 0.6 : 1));
    const sepeda = this.mParkir.get(7);
    let sapa = null;
    this.pejalan.sekitar(T, dt, x, z, jauh, k.kaki ? { x, z, v: 0 } : k, (w) => {
      const kayuh = w.gaya === 'kayuh';
      if (kayuh && !this.#taruh(sepeda, sepeda.count, w.x, w.y, w.z, 0, w.a, min(1, (jauh - w.j) / 8), (CAT[w.k % 8].w ?? ukuran(7).cat)[0])) return;
      const dekat = k.kaki && w.j < 3.4 && ['jalan', 'ngobrol', 'lambai'].includes(w.gaya); // menyapa sambil lewat
      if (dekat) sapa = w;
      this.#orang(w.k, w.gaya, w.fase, w.x - (kayuh ? sin(w.a) * 0.28 : 0), w.y + (kayuh ? 0.05 : 0), w.z - (kayuh ? cos(w.a) * 0.28 : 0), w.a, w.j, w.kecil);
    });
    this.kenal = this.hidup.langkah(dt, T, { x, y: k.y, z, v: k.v, kaki: k.kaki, r: k.w.r });
    const JH = this.hidup.jauh;
    for (const s of this.hidup.sel.values()) {
      for (const e of s.hewan) {
        const batasE = e.J.medan === 'laut' ? JH + 40 : JH;
        if (e.d > batasE) continue;
        const M = this.#hewan(e.J.medan === 'burung' && e.f > 0.02 ? `${e.jenis}T` : e.jenis);
        if (!M || !this.#taruh(M, M.count, e.x, e.y, e.z, e.dongak, e.a, e.s * min(1, (batasE - e.d) / 10), null, e.guling)) continue;
        M.hidup.setXYZW(M.count - 1, e.langkah, e.kuat, e.tunduk, 0);
      }
      for (const a of s.acara) {
        const j = hypot(a.x - x, a.z - z);
        if (j > (a.jenis === 'layar' ? JH + 30 : jauh)) continue;
        this.#acara(a, T, j);
        if (k.kaki && !sapa && j < 5 && a.orang.length) sapa = a;
      }
    }
    this.sapa = sapa;
    for (const M of this.#semua()) {
      if (!(M.visible = M.count > 0)) continue;
      M.instanceMatrix.needsUpdate = M.instanceColor.needsUpdate = true;
      if (M.hidup) M.hidup.needsUpdate = true;
      if (M.kakiW) M.kakiW.needsUpdate = M.lenganW.needsUpdate = M.badanW.needsUpdate = true;
    }
  }
  #semua() {
    return [...this.mNpc, ...this.mParkir.values(), this.mKoper, ...this.mDekat, ...this.mWarga, ...this.mHewan.values(), ...this.mBenda.values()];
  }
  buang() {
    this.d.scene.remove(this.obj);
    for (const M of this.#semua()) M.dispose();
    for (const M of [...this.mDekat, ...this.mWarga, ...this.mHewan.values()]) M.geometry.dispose();
  }
}
