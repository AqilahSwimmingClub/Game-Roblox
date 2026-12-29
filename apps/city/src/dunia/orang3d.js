/** Dua puluh karakter saat berdiri: kerangka yang sama untuk semua (pinggul, lutut, bahu), dipakai berjalan, bersepeda, dan naik motor. */
import * as THREE from 'three';
import { PEMBALAP } from '../../../racing/src/data/pembalap.js';
import { b, bola, gabung, kotakHalus, tabung } from '../../../racing/src/dunia/bahan.js';
import { KEPALA, geometri, padatkan, tubuhTegak } from '../../../racing/src/dunia/pembalap3d.js';

const { sin, cos, abs, min, max } = Math;
const PINGGUL = 0.55; // tinggi pinggul pada bentuk duduk
const PAHA = 0.42;
const BETIS = 0.4;
export const TINGGI_PINGGUL = PAHA + BETIS + 0.06;
const SKALA = 0.8;
const simpan = new Map();
const sekali = (kunci, f) => {
  if (!simpan.has(kunci)) {
    const g = f();
    for (const x of [g].flat()) x.userData.tetap = true;
    simpan.set(kunci, g);
  }
  return simpan.get(kunci);
};
const celana = (w) => (w.jenis === 'anak' ? '#2a3350' : (w.bulu ?? w.baju));
const paha = (k) => sekali(`paha${k}`, () => {
  const w = PEMBALAP[k].wujud;
  return gabung(b(new THREE.CapsuleGeometry(0.135, PAHA - 0.08, 4, 10), celana(w), 'kain', { p: [0, -PAHA / 2, 0] }));
});
const betis = (k) => sekali(`betis${k}`, () => {
  const w = PEMBALAP[k].wujud;
  return gabung(b(new THREE.CapsuleGeometry(0.115, BETIS - 0.1, 4, 10), celana(w), 'kain', { p: [0, -BETIS / 2, 0] }), b(kotakHalus(0.24, 0.16, 0.42, 0.07), '#f4f6fa', 'plastik', { p: [0, -BETIS, 0.07] }), b(kotakHalus(0.26, 0.07, 0.45, 0.03), PEMBALAP[k].kart[1], 'karet', { p: [0, -BETIS - 0.05, 0.07] }));
});
const jetpack = () => sekali('jetpack', () => gabung(b(kotakHalus(0.42, 0.5, 0.2, 0.07), '#39424f', 'baja', { p: [0, 0.92, -0.6] }), [-1, 1].map((s) => [b(tabung(0.13, 0.13, 0.52, 14), '#ff7a1e', 'cat', { p: [s * 0.22, 0.92, -0.68] }), b(bola(0.13, 12, 8), '#ffd23c', 'cat', { p: [s * 0.22, 1.18, -0.68] }), b(tabung(0.09, 0.14, 0.14, 12), '#cfd5df', 'krom', { p: [s * 0.22, 0.6, -0.68] })])));
const sayap = () => sekali('sayap', () => gabung([-1, 1].map((s) => [b(kotakHalus(1.35, 0.05, 0.5, 0.02), '#2f8fe8', 'cat', { p: [s * 0.95, 1.12, -0.66], r: [0, s * 0.22, s * 0.12] }), b(kotakHalus(0.3, 0.06, 0.4, 0.02), '#ffd23c', 'cat', { p: [s * 1.6, 1.2, -0.52], r: [0, s * 0.22, s * 0.12] })])));

/** Sudut tiap sendi untuk satu sikap: { paha: [kiri, kanan], betis, lengan, condong, naik }. */
export function sikap(jenis, t, v = 0) {
  if (jenis === 'jalan') {
    const lari = max(0, min(1, (v - 5.5) / 3.5));
    const a = min(1, v / 3) * (0.55 + lari * 0.4);
    const s = sin(t);
    return { paha: [-s * a, s * a], betis: [max(0, cos(t)) * a * 1.3, max(0, -cos(t)) * a * 1.3], lengan: [1.25 + s * a * 0.8, 1.25 - s * a * 0.8], condong: 0.05 + lari * 0.16, naik: abs(cos(t)) * 0.05 * a };
  }
  if (jenis === 'lompat') return { paha: [-0.75, 0.25], betis: [0.95, 0.6], lengan: [-0.35, 0.3], condong: 0.06, naik: 0 };
  if (jenis === 'jet') return { paha: [0.22 + sin(t * 0.7) * 0.06, 0.12 - sin(t * 0.7) * 0.06], betis: [0.4, 0.3], lengan: [0.95, 0.95], condong: 0, naik: 0 };
  if (jenis === 'renang') return { paha: [1.15 + sin(t) * 0.35, 1.15 - sin(t) * 0.35], betis: [0.2, 0.2], lengan: [-0.5 + sin(t) * 1.1, -0.5 - sin(t) * 1.1], condong: 0.9, naik: 0.42 + sin(t * 0.5) * 0.04 };
  if (jenis === 'kayuh') {
    const [s, c] = [sin(t), cos(t)];
    return { paha: [-0.95 + s * 0.42, -0.95 - s * 0.42], betis: [1.15 + c * 0.35, 1.15 - c * 0.35], lengan: [0.42, 0.42], condong: 0.24, naik: 0 };
  }
  return { paha: [-1.12, -1.12], betis: [1.35, 1.35], lengan: [0.36, 0.36], condong: 0.14, naik: 0 }; // motor
}

export class Orang3D {
  /** buat(geometri) → Mesh; pakaiJet = ransel jetpack di punggung. */
  constructor(k, buat, { rinci = 1, pakaiJet = false } = {}) {
    this.k = k;
    const s = (PEMBALAP[k].wujud.besar ?? 1) * SKALA;
    this.obj = new THREE.Group();
    this.obj.scale.setScalar(s);
    this.s = s;
    this.g = geometri(k, rinci);
    // badan berputar di pinggul
    this.atas = new THREE.Group();
    this.atas.position.y = TINGGI_PINGGUL;
    const isi = new THREE.Group();
    isi.position.set(0, -PINGGUL, 0.2);
    this.kepala = buat(this.g.kepala.biasa);
    this.kepala.position.set(0, KEPALA.y, KEPALA.z);
    isi.add(buat(tubuhTegak(k, rinci)), this.kepala);
    this.lengan = this.g.lengan.map((x, i) => {
      const q = buat(x);
      q.position.set(i ? 0.32 : -0.32, 1.02, -0.2);
      q.rotation.order = 'ZXY';
      isi.add(q);
      return q;
    });
    if (pakaiJet) isi.add(buat(jetpack()), (this.sayap = buat(sayap())));
    this.atas.add(isi);
    this.kaki = [-1, 1].map((x) => {
      const p = buat(paha(k));
      p.position.set(x * 0.17, TINGGI_PINGGUL, 0);
      const q = buat(betis(k));
      q.position.y = -PAHA;
      p.add(q);
      this.obj.add(p);
      return [p, q];
    });
    this.obj.add(this.atas);
    this.t = k;
  }
  /** Sendi bergerak halus ke sikap yang diminta. laju = kecepatan langkah atau kayuhan. */
  gerak(dt, jenis, { v = 0, raut = 'biasa', sorak = 0, toleh = 0, sayap: buka = false } = {}) {
    this.t += dt * (jenis === 'jalan' ? 3.2 + v * 0.95 : jenis === 'kayuh' ? min(11, v * 0.75) : jenis === 'renang' ? 3 + v : 4);
    const S = sikap(jenis, this.t, v);
    const f = min(1, dt * 14);
    const L = (o, n) => (o.rotation.x += (n - o.rotation.x) * f);
    this.kaki.forEach(([p, q], i) => (L(p, S.paha[i]), L(q, S.betis[i])));
    this.lengan.forEach((l, i) => {
      L(l, sorak > 0 ? -1.7 + sin(this.t * 3 + i * 1.4) * 0.3 : S.lengan[i]);
      l.rotation.z += ((sorak > 0 ? (i ? 0.35 : -0.35) : 0) - l.rotation.z) * f;
    });
    L(this.atas, S.condong);
    for (const [p] of this.kaki) p.position.y = TINGGI_PINGGUL + (jenis === 'renang' ? S.naik : 0);
    this.atas.position.y = TINGGI_PINGGUL + S.naik + (sorak > 0 ? abs(sin(this.t * 2.5)) * 0.07 : 0);
    this.kepala.rotation.y += (toleh - this.kepala.rotation.y) * f;
    this.kepala.rotation.x = -S.condong * 0.8;
    if (this.sayap) this.sayap.visible = buka;
    const g = this.g.kepala[raut] ?? this.g.kepala.biasa;
    if (this.kepala.geometry !== g) this.kepala.geometry = g;
  }
}
/** Satu bentuk padat untuk teman yang jauh. */
export const orangTegakPadat = (k, jenis, jet) => sekali(`padat${k}${jenis}${jet}`, () => {
  const o = new Orang3D(k, (g) => new THREE.Mesh(g), { rinci: 0.5, pakaiJet: jet });
  o.t = 0.9;
  o.gerak(1, jenis, { v: jenis === 'jalan' ? 4 : 0 });
  o.obj.updateMatrixWorld(true);
  const isi = [];
  o.obj.traverse((m) => m.isMesh && m.visible && isi.push(m.geometry.clone().applyMatrix4(m.matrixWorld)));
  const g = padatkan(gabung(isi), 0.085);
  for (const x of isi) x.dispose();
  return g;
});

