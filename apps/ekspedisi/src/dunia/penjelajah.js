/**
 * Semua penjelajah (sampai 48) digambar sekaligus: tiap jenis bagian badan satu kawanan yang dipakai bersama.
 * Seragam sama untuk semua; kepala, wajah, dan rambut mengikuti karakter pilihan siswa (karakter-bentuk.js).
 * Pose dihitung dari gerak: d diam · j jalan · l lari · a di udara · k mengemudi jip · p perahu · r berenang · s menyelam · z tali luncur · m merayakan.
 */
import * as THREE from 'three';
import { bagian, bahan, bola, kapsul, kotak, kotakHalus, satukan, tabung, waktu } from './alat.js';
import { BENTUK, buatBentuk, susunan } from './karakter-bentuk.js';
import { KARAKTER } from '../data/karakter.js';

const { sin, cos, PI } = Math;

function bentuk() {
  const badan = satukan([
    // topi penjelajah
    bagian(tabung(0.43, 0.45, 0.035, 22), 0xd9b56b, { p: [0, 1.655, 0], r: [-0.05, 0, 0] }),
    bagian(new THREE.SphereGeometry(0.275, 18, 6, 0, PI * 2, 0, PI / 2), 0xe3c17a, { p: [0, 1.665, -0.01], s: [1, 0.86, 1] }),
    // syal, sabuk, celana atas
    bagian(new THREE.TorusGeometry(0.15, 0.05, 7, 14), 0xf4f0e2, { p: [0, 1.21, 0], r: [PI / 2, 0, 0], s: [1, 0.9, 1] }),
    bagian(kotakHalus(0.45, 0.08, 0.3, 0.03), 0x5a371c, { p: [0, 0.755, 0] }),
    bagian(kotakHalus(0.1, 0.075, 0.03, 0.01), 0xf0c04a, { p: [0, 0.755, 0.155] }),
    bagian(kotakHalus(0.43, 0.16, 0.28, 0.06), 0xa98b5a, { p: [0, 0.68, 0] }),
    // ransel, gulungan tikar, tali
    bagian(kotakHalus(0.36, 0.44, 0.2, 0.07), 0x7b5531, { p: [0, 1.0, -0.245] }),
    bagian(kotakHalus(0.25, 0.17, 0.08, 0.03), 0x94683d, { p: [0, 0.91, -0.36] }),
    ...[-1, 1].map((s) => bagian(kotak(0.055, 0.42, 0.03), 0x6a4525, { p: [s * 0.13, 1.0, 0.158] })),
  ]);
  // bagian berwarna tim: kaus, pita topi, dan gulungan tikar di ransel (terlihat dari belakang)
  const baju = satukan([bagian(tabung(0.285, 0.292, 0.075, 20), 0xffffff, { p: [0, 1.7, -0.01] }), bagian(kapsul(0.08, 0.32, 4, 10), 0xffffff, { p: [0, 1.27, -0.25], r: [0, 0, PI / 2] }), bagian(kotakHalus(0.46, 0.46, 0.3, 0.11), 0xffffff, { p: [0, 0.98, 0] }), ...[-1, 1].map((s) => bagian(kotakHalus(0.12, 0.1, 0.025, 0.01), 0xe6e6e6, { p: [s * 0.12, 0.93, 0.156] })), bagian(kotak(0.02, 0.34, 0.012), 0xd8d8d8, { p: [0, 0.98, 0.154] })]);
  const lenganBaju = satukan([bagian(kapsul(0.08, 0.13, 4, 9), 0xffffff, { p: [0, -0.09, 0] })]);
  const kaki = satukan([
    bagian(kapsul(0.095, 0.2, 4, 9), 0xa98b5a, { p: [0, -0.14, 0] }),
    bagian(tabung(0.088, 0.085, 0.13, 10), 0xf4f0e2, { p: [0, -0.44, 0] }),
    bagian(kotakHalus(0.18, 0.15, 0.31, 0.06), 0x6a3f1f, { p: [0, -0.555, 0.045] }),
    bagian(kotak(0.185, 0.035, 0.31), 0x33241a, { p: [0, -0.622, 0.045] }),
  ]);
  return { badan, baju, lenganBaju, kaki };
}

/** Jip mini terbuka. Depan = +z. */
export function geometriJip() {
  const roda = (x, z) => [
    bagian(tabung(0.36, 0.36, 0.26, 16), 0x2a2d30, { p: [x, 0.36, z], r: [0, 0, PI / 2] }),
    bagian(tabung(0.2, 0.2, 0.28, 10), 0xe8e2cf, { p: [x, 0.36, z], r: [0, 0, PI / 2] }),
    ...Array.from({ length: 8 }, (_, i) => bagian(kotak(0.27, 0.07, 0.09), 0x1d1f21, { p: [x, 0.36 + cos(i * 0.785) * 0.35, z + sin(i * 0.785) * 0.35], r: [i * 0.785, 0, 0] })),
  ];
  const cat = 0xf2a531;
  return satukan([
    bagian(kotakHalus(1.5, 0.42, 2.7, 0.12), cat, { p: [0, 0.68, 0] }),
    bagian(kotakHalus(1.34, 0.3, 0.95, 0.1), cat, { p: [0, 0.97, 0.88] }),
    bagian(kotakHalus(1.5, 0.34, 0.1, 0.04), cat, { p: [0, 1.0, -1.28] }),
    ...[-1, 1].map((s) => bagian(kotakHalus(0.1, 0.3, 1.45, 0.04), cat, { p: [s * 0.7, 1.0, -0.55] })),
    bagian(kotak(1.3, 0.06, 1.6), 0x4a4038, { p: [0, 0.9, -0.45] }),
    ...[-0.34, 0.34].flatMap((x) => [bagian(kotakHalus(0.5, 0.14, 0.5, 0.05), 0x7a4a2a, { p: [x, 1.0, -0.35] }), bagian(kotakHalus(0.5, 0.5, 0.13, 0.05), 0x7a4a2a, { p: [x, 1.24, -0.62], r: [-0.12, 0, 0] })]),
    // kaca depan, rangka, setir
    bagian(kotakHalus(1.36, 0.07, 0.07, 0.03), 0x3b3f42, { p: [0, 1.58, 0.36] }),
    ...[-1, 1].flatMap((s) => [bagian(kotak(0.06, 0.52, 0.06), 0x3b3f42, { p: [s * 0.65, 1.34, 0.39] }), bagian(tabung(0.045, 0.045, 1.15, 7), 0x3b3f42, { p: [s * 0.65, 1.5, -1.0] }), bagian(tabung(0.17, 0.17, 0.08, 14), 0xfff4c8, { p: [s * 0.44, 0.93, 1.36], r: [PI / 2, 0, 0] }), bagian(kotak(0.16, 0.12, 0.05), 0xe0392b, { p: [s * 0.55, 0.78, -1.36] })]),
    bagian(tabung(0.045, 0.045, 1.34, 7), 0x3b3f42, { p: [0, 2.05, -1.0], r: [0, 0, PI / 2] }),
    bagian(new THREE.TorusGeometry(0.17, 0.028, 6, 16), 0x26282a, { p: [-0.34, 1.28, 0.2], r: [-0.5, 0, 0] }),
    bagian(kotakHalus(1.62, 0.16, 0.16, 0.05), 0x55585a, { p: [0, 0.52, 1.42] }),
    bagian(kotakHalus(1.62, 0.16, 0.16, 0.05), 0x55585a, { p: [0, 0.52, -1.42] }),
    ...Array.from({ length: 5 }, (_, i) => bagian(kotak(0.07, 0.24, 0.05), 0x4c3410, { p: [(i - 2) * 0.13, 0.93, 1.36] })),
    // ban cadangan + bekal di belakang
    bagian(tabung(0.32, 0.32, 0.2, 14), 0x2a2d30, { p: [0, 1.05, -1.45], r: [PI / 2, 0, 0] }),
    bagian(kotakHalus(1.0, 0.3, 0.42, 0.08), 0x6f8f4a, { p: [0, 1.08, -1.0] }),
    ...roda(-0.78, 0.86), ...roda(0.78, 0.86), ...roda(-0.78, -0.86), ...roda(0.78, -0.86),
  ]);
}

/** Perahu layar bermotor. Depan = +z, permukaan air = y 0. */
export function geometriPerahu() {
  const lambung = new THREE.CylinderGeometry(1.05, 0.55, 5.2, 14, 6, true, 0, PI);
  const p = lambung.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / 2.6;
    const k = Math.sqrt(Math.max(0.02, 1 - t * t * 0.96));
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  lambung.rotateZ(-PI / 2).rotateY(-PI / 2).computeVertexNormals(); // memanjang ke depan, terbuka ke atas
  const layar = new THREE.BufferGeometry();
  layar.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 4.6, 0.6, 0, 1.75, 0.62, 0.35, 1.75, 2.35, 0, 4.4, 0.44, 0.4, 1.95, -1.5, 0, 1.95, 0.42]), 3));
  layar.computeVertexNormals();
  return satukan([
    bagian(lambung, (_x, y) => new THREE.Color(y > 0.18 ? 0xfdf6e3 : 0xe5533d), { p: [0, 0.42, 0] }),
    bagian(kotak(1.5, 0.06, 3.6), 0xb98754, { p: [0, 0.12, 0] }),
    ...[-1.15, 0.95].map((z) => bagian(kotakHalus(1.6, 0.1, 0.44, 0.03), 0xc4935e, { p: [0, 0.42, z] })),
    bagian(tabung(0.05, 0.07, 4.5, 8), 0x8a5f37, { p: [0, 2.4, 0.52] }),
    bagian(layar, (_x, y) => new THREE.Color(y > 3.2 ? 0xffd23f : 0xfff3d1)),
    // motor tempel, pelampung, bendera
    bagian(kotakHalus(0.34, 0.46, 0.3, 0.07), 0x2f7fe6, { p: [0, 0.72, -2.42] }),
    bagian(kotak(0.1, 0.8, 0.12), 0x33404a, { p: [0, 0.1, -2.5] }),
    bagian(new THREE.TorusGeometry(0.26, 0.09, 7, 14), 0xff7a2e, { p: [0.98, 0.5, -0.6], r: [0, PI / 2, 0] }),
    bagian(kotak(0.02, 0.24, 0.4), 0xe5533d, { p: [0, 4.75, 0.32] }),
  ]);
}
/** Tabung, masker, dan sirip untuk menyelam; menempel pada badan. */
function geometriSelam() {
  return satukan([
    ...[-1, 1].map((s) => bagian(kapsul(0.095, 0.42, 4, 10), 0xffc531, { p: [s * 0.1, 1.02, -0.4] })),
    bagian(kotak(0.36, 0.06, 0.12), 0x26313a, { p: [0, 1.02, -0.36] }),
    bagian(tabung(0.05, 0.05, 0.1, 8), 0x9fb3bd, { p: [0.1, 1.36, -0.4] }),
    bagian(kotakHalus(0.38, 0.19, 0.1, 0.05), 0x1c2a33, { p: [0, 1.535, 0.235] }),
    bagian(kotakHalus(0.31, 0.13, 0.06, 0.03), 0x7fe3ff, { p: [0, 1.535, 0.27] }),
    bagian(kapsul(0.02, 0.4, 3, 6), 0xff7a2e, { p: [0.29, 1.62, 0.08] }),
  ]);
}

const A = new THREE.Matrix4();
const B = new THREE.Matrix4();
const eul = new THREE.Euler(0, 0, 0, 'YXZ'); // miring mengikuti arah hadap
const qt = new THREE.Quaternion();
const v = new THREE.Vector3();
const satu = new THREE.Vector3(1, 1, 1);
const letak = (m, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => m.compose(v.set(x, y, z), qt.setFromEuler(eul.set(rx, ry, rz)), satu.setScalar(s));

/** Yang bisa dinaiki. bentuk = bagian yang digambar; ox/oz = letak duduk; pose = [kaki kiri, kaki kanan, lengan kiri, lengan kanan, naik, condong]. */
const WAHANA = {
  k: { jenis: 'jip', bentuk: { jip: geometriJip }, ox: -0.34, oz: -0.38, pose: [-1.45, -1.45, -1.15, -1.15, 0.38] },
  p: { jenis: 'perahu', bentuk: { perahu: geometriPerahu }, bahan: { perahu: () => bahan({ side: THREE.DoubleSide }) }, ox: 0, oz: -1.15, pose: [-1.45, -1.45, -0.9, -0.9, -0.1], apung: true },
};

/** gaya (untuk game lain): { pakaian() → {badan, baju, lenganBaju, kaki}, tambah: {nama: {geo, mat}}, wahana, sarung, betis, ubah(nama, geo) }. */
export class Rombongan {
  constructor(dunia, maks = 48, gaya = {}) {
    this.dunia = dunia;
    this.gaya = gaya;
    this.wahana = gaya.wahana ?? WAHANA;
    this.maks = maks;
    this.orang = new Map();
    this.bahan = bahan({ roughness: 0.7 });
    const g = (gaya.pakaian ?? bentuk)();
    this.m = {};
    for (const [nama, geo, n] of [['badan', g.badan, maks], ['baju', g.baju, maks], ['lenganBaju', g.lenganBaju, maks * 2], ['kaki', g.kaki, maks * 2], ...(gaya.pakaian ? [] : [['selam', geometriSelam(), maks]])]) this.#kawanan(nama, geo, n);
    for (const w of Object.values(this.wahana)) {
      for (const [nama, geo] of Object.entries(w.bentuk)) this.#kawanan(nama, geo(), maks, true, w.bahan?.[nama]?.());
      if (w.roda) this.#kawanan(`${w.jenis}Roda`, w.roda.geo(), maks * w.roda.letak.length);
    }
    for (const [nama, x] of Object.entries(gaya.tambah ?? {})) this.#kawanan(nama, x.geo(), maks, x.bayangan ?? true, x.mat);
    this.parkir = [];
    if (!dunia.k.bayangan) {
      this.bayang = new THREE.InstancedMesh(new THREE.CircleGeometry(0.42, 14).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x1d3a1a, transparent: true, opacity: 0.28, depthWrite: false }), maks);
      this.bayang.frustumCulled = false;
      dunia.scene.add(this.bayang);
    }
  }
  #kawanan(nama, geo, n, bayangan = true, mat = this.bahan) {
    const m = new THREE.InstancedMesh(geo, mat, n);
    if (mat.transparent) m.renderOrder = 3;
    m.count = 0;
    m.castShadow = bayangan;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.dunia.scene.add(m);
    return (this.m[nama] = m);
  }
  /** Pasang satu bagian pada letak `M`. Bagian karakter baru dibuat saat pertama kali dipakai. */
  #pasang(nama, M, warna) {
    const m = this.m[nama] ?? this.#kawanan(nama, this.gaya.ubah?.(nama, buatBentuk(nama)) ?? buatBentuk(nama), this.maks * (['lengan', 'tangan', 'betis'].includes(nama) ? 2 : 1), BESAR.has(nama));
    m.setMatrixAt(m.count, M);
    if (warna) m.setColorAt(m.count, warna);
    m.count++;
  }
  /** Satu kendaraan lengkap pada letak `M`; `putar` = sudut roda. */
  #wahana(w, M, putar = 0) {
    for (const nama of Object.keys(w.bentuk)) if (this.m[nama].count < this.maks) this.#pasang(nama, M);
    if (w.roda && this.m[`${w.jenis}Roda`].count < this.maks * w.roda.letak.length) for (const [x, y, z] of w.roda.letak) this.#pasang(`${w.jenis}Roda`, B.multiplyMatrices(M, letak(TMP, x, y, z, putar)));
  }
  /** Tambah/ubah orang. `karakter` = nomor di KARAKTER; dikosongkan = tetap memakai yang lama. */
  atur(uid, { nama, warna = '#3aa0e8', utama = false, karakter } = {}) {
    let o = this.orang.get(uid);
    if (!o) this.orang.set(uid, (o = { x: 0, y: 0, z: 0, arah: 0, gerak: 'd', fase: Math.random() * 9, utama }));
    if (nama !== undefined && (nama !== o.nama || warna !== o.warna) && !utama) {
      this.#lepasNama(o);
      o.label = this.#label(nama, warna);
      this.dunia.scene.add(o.label);
    }
    if (!o.rupa || (karakter !== undefined && karakter !== o.karakter)) {
      o.karakter = karakter ?? 0;
      o.rupa = susunan(KARAKTER[o.karakter]);
    }
    Object.assign(o, { nama, warna, rgb: new THREE.Color(warna) });
    return o;
  }
  hapus(uid) {
    const o = this.orang.get(uid);
    if (o) this.#lepasNama(o);
    this.orang.delete(uid);
  }
  #lepasNama(o) {
    if (!o.label) return;
    this.dunia.scene.remove(o.label);
    o.label.material.map.dispose();
    o.label.material.dispose();
    o.label = null;
  }
  #label(nama, warna) {
    const c = document.createElement('canvas');
    const g = c.getContext('2d');
    const f = '700 30px "Segoe UI", Roboto, Arial, sans-serif';
    g.font = f;
    const t = nama.length > 16 ? `${nama.slice(0, 15)}…` : nama;
    const w = Math.ceil(g.measureText(t).width) + 44;
    c.width = w;
    c.height = 46;
    g.font = f;
    g.fillStyle = 'rgba(12,34,40,.62)';
    g.beginPath();
    g.roundRect(0, 0, w, 46, 23);
    g.fill();
    g.fillStyle = warna;
    g.beginPath();
    g.arc(21, 23, 8, 0, 7);
    g.fill();
    g.fillStyle = '#fff';
    g.textBaseline = 'middle';
    g.fillText(t, 35, 24);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    s.scale.set((w / 46) * 0.42, 0.42, 1);
    s.renderOrder = 5;
    return s;
  }

  gambar(dt, kamera) {
    for (const m of Object.values(this.m)) m.count = 0;
    kamera.updateMatrixWorld();
    LAYAR.setFromProjectionMatrix(B.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse));
    let n = 0;
    for (const o of this.orang.values()) {
      if (n >= this.maks || o.sembunyi) {
        if (o.label) o.label.visible = false;
        continue;
      }
      // yang di luar layar dilewati; yang dekat tetap digambar karena bayangannya bisa terlihat
      const jauh = kamera.position.distanceTo(BULAT.center.set(o.x, o.y + 1, o.z));
      if (jauh > 14 && !LAYAR.intersectsSphere(BULAT)) {
        if (o.label) o.label.visible = false;
        continue;
      }
      const g = o.gerak;
      const cepat = g === 'l' ? 13 : g === 'j' ? 8.5 : g === 'm' ? 7 : g === 'r' || g === 's' ? 3 + (o.renang ?? 0.6) * 4 : 2;
      o.fase += dt * cepat;
      const t = o.fase;
      let [ka, kb, la, lb, bungkuk, naik, buka] = [0, 0, 0, 0, 0, 0, 0.12];
      let mundur = 0;
      if (g === 'j' || g === 'l') {
        const k = g === 'l' ? 0.95 : 0.6;
        [ka, kb] = [sin(t) * k, -sin(t) * k];
        [la, lb] = [-sin(t) * k * 0.95, sin(t) * k * 0.95];
        naik = Math.abs(cos(t)) * (g === 'l' ? 0.07 : 0.035);
        bungkuk = g === 'l' ? 0.16 : 0.05;
      } else if (g === 'a') [ka, kb, la, lb, buka] = [-0.7, 0.45, -2.3, -2.3, 0.45];
      else if (g === 'r' || g === 's') {
        // tengkurap di air: lengan mengayuh, kaki mengepak
        const kuat = 0.35 + (o.renang ?? 0.6) * 0.65;
        const datar = 0.35 + (o.renang ?? 0.6) * 0.95;
        o.datar = (o.datar ?? datar) + (datar - (o.datar ?? datar)) * Math.min(1, dt * 5);
        bungkuk = o.datar;
        [ka, kb] = [sin(t * 1.6) * 0.45 * kuat, -sin(t * 1.6) * 0.45 * kuat];
        if (g === 'r') [la, lb] = [-1.6 + sin(t) * 1.3 * kuat, -1.6 - sin(t) * 1.3 * kuat];
        else [la, lb, buka] = [-1.5 - cos(t * 0.7) * 0.9 * kuat, -1.5 - cos(t * 0.7) * 0.9 * kuat, 0.3 + (1 + sin(t * 0.7)) * 0.4 * kuat];
        naik = g === 'r' ? 0.05 + sin(bungkuk) * 0.42 : 0.35;
        mundur = sin(bungkuk) * 0.95;
      } else if (g === 'z') [ka, kb, la, lb, buka] = [-0.9 + sin(t) * 0.1, -0.7, -3.05, -3.05, 0.02];
      else if (this.wahana[g]) [ka, kb, la, lb, naik, bungkuk = 0, buka = 0.12] = this.wahana[g].pose;
      else if (g === 'm') [la, lb, naik, buka] = [-2.75 + sin(t * 1.4) * 0.25, -2.75 - sin(t * 1.4) * 0.25, Math.abs(sin(t)) * 0.24, 0.35];
      else [la, lb, naik] = [sin(t) * 0.05, -sin(t) * 0.05, sin(t) * 0.008];
      let ox = 0;
      let oz = 0;
      const w = this.wahana[g];
      if (w) {
        if (w.roda) {
          const maju = Math.hypot(o.x - (o.rx ?? o.x), o.z - (o.rz ?? o.z));
          o.putar = ((o.putar ?? 0) + (maju < 5 ? maju : 0) / w.roda.r) % (PI * 2);
          [o.rx, o.rz] = [o.x, o.z];
        }
        letak(A, o.x, o.y, o.z, o.miringX ?? 0, o.arah, o.miringZ ?? 0);
        this.#wahana(w, A, o.putar);
        [ox, oz] = [w.ox, w.oz];
      }
      if (mundur) oz = -mundur;
      const c = cos(o.arah);
      const s = sin(o.arah);
      const X = o.x + ox * c + oz * s;
      const Z = o.z - ox * s + oz * c;
      letak(A, X, o.y + naik, Z, bungkuk, o.arah, 0, o.skala ?? 1);
      this.#pasang('badan', A);
      this.#pasang('baju', A, o.rgb);
      for (const nama of Object.keys(this.gaya.tambah ?? {})) this.#pasang(nama, A, this.gaya.tambah[nama].tim ? o.rgb : undefined);
      for (const [nama, warna] of o.rupa.badan) if (jauh < 45 || !KECIL.has(nama)) this.#pasang(nama, A, warna);
      for (const [i, r] of [[-1, la], [1, lb]]) {
        B.multiplyMatrices(A, letak(TMP, i * 0.285, 1.13, 0, r, 0, i * buka));
        this.#pasang('lenganBaju', B, o.rgb);
        if (!this.gaya.pakaian) this.#pasang('lengan', B, o.rupa.lengan);
        this.#pasang('tangan', B, this.gaya.sarung ?? o.rupa.tangan);
      }
      for (const [i, r] of [[-1, ka], [1, kb]]) {
        B.multiplyMatrices(A, letak(TMP, i * 0.115, 0.64, 0, r));
        this.#pasang('kaki', B);
        if (!this.gaya.pakaian) this.#pasang('betis', B, o.rupa.betis);
      }
      if (g === 's' || (g === 'r' && o.alat)) this.#pasang('selam', A);
      this.bayang?.setMatrixAt(n, letak(B, X, (o.tanah ?? o.y) + 0.04, Z));
      if (o.label) {
        const d = kamera.position.distanceTo(v.set(X, o.y, Z));
        o.label.visible = !o.tanpaNama && (d < 38 || !!o.sorot);
        o.label.position.set(X, o.y + (g === 'k' ? 2.6 : (this.gaya.tinggiNama ?? 2.25)) * (o.skala ?? 1), Z);
      }
      n++;
    }
    for (const p of this.parkir) {
      if (p.dipakai || Math.hypot(kamera.position.x - p.x, kamera.position.z - p.z) > (this.gaya.jauhParkir ?? 1e9)) continue;
      const w = Object.values(this.wahana).find((x) => x.jenis === p.jenis);
      if (w.apung) this.#wahana(w, letak(A, p.x, (w.melayang ?? 0) + (p.y ?? 0) + Math.sin(waktu.value * 1.1 + p.x) * 0.07, p.z, Math.sin(waktu.value * 0.8 + p.x) * 0.025, p.arah, Math.sin(waktu.value * 1.3 + p.z) * 0.05));
      else this.#wahana(w, letak(A, p.x, p.y, p.z, p.miringX ?? 0, p.arah, p.miringZ ?? 0));
    }
    if (this.bayang) {
      this.bayang.count = n;
      this.bayang.instanceMatrix.needsUpdate = true;
    }
    for (const m of Object.values(this.m)) {
      m.visible = m.count > 0;
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
}
const TMP = new THREE.Matrix4();
const LAYAR = new THREE.Frustum();
const BULAT = new THREE.Sphere(new THREE.Vector3(), 4);
/** Tidak terlihat lagi dari jauh. */
const KECIL = new Set(['bintik', 'bulat', 'kotak', 'pitaKepang', 'pitaCepol', 'telinga']);
/** Hanya bagian besar yang ikut membuat bayangan; mata, kacamata, dan pita terlalu kecil untuk terlihat. */
const BESAR = new Set(Object.keys(BENTUK).filter((k) => /^(kepala|lengan|betis|hijab)|^(ikal|panjang|bob|kribo|kuda|kepang)$/.test(k)));
