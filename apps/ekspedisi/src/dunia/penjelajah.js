/**
 * Semua penjelajah (sampai 40) digambar sekaligus: tiap jenis anggota badan satu kawanan, jadi 33 siswa hanya ±5 kali gambar.
 * Pose dihitung dari gerak: d diam · j jalan · l lari · a di udara · k mengemudi jip · m merayakan.
 */
import * as THREE from 'three';
import { bagian, bahan, bola, kapsul, kotak, kotakHalus, satukan, tabung } from './alat.js';

const KULIT = 0xe8b48a;
const { sin, cos, PI } = Math;

function bentuk() {
  const badan = satukan([
    // kepala
    bagian(bola(0.27, 18, 14), KULIT, { p: [0, 1.5, 0], s: [1, 1.02, 0.96] }),
    ...[-1, 1].flatMap((s) => [
      bagian(bola(0.058, 8, 6), KULIT, { p: [s * 0.265, 1.49, 0] }),
      bagian(bola(0.052, 10, 8), 0xffffff, { p: [s * 0.1, 1.53, 0.215], s: [0.95, 1.2, 0.5] }),
      bagian(bola(0.034, 8, 6), 0x2b1c14, { p: [s * 0.098, 1.528, 0.241], s: [1, 1.25, 0.5] }),
      bagian(bola(0.011, 5, 4), 0xffffff, { p: [s * 0.098 + 0.014, 1.548, 0.258] }),
      bagian(kapsul(0.012, 0.055, 2, 5), 0x3a2417, { p: [s * 0.1, 1.615, 0.225], r: [0, 0, PI / 2 + s * 0.12] }),
      bagian(bola(0.045, 8, 6), 0xf49a86, { p: [s * 0.165, 1.445, 0.19], s: [1, 0.7, 0.45] }),
    ]),
    bagian(bola(0.03, 8, 6), 0xdc9f76, { p: [0, 1.478, 0.262] }),
    bagian(new THREE.TorusGeometry(0.062, 0.013, 5, 10, PI), 0x9b3f33, { p: [0, 1.425, 0.236], r: [0.15, 0, PI] }),
    bagian(bola(0.278, 16, 10), 0x3a2417, { p: [0, 1.53, -0.028], s: [1, 0.98, 0.95] }),
    // topi penjelajah
    bagian(tabung(0.43, 0.45, 0.035, 22), 0xd9b56b, { p: [0, 1.655, 0], r: [-0.05, 0, 0] }),
    bagian(bola(0.275, 18, 9), 0xe3c17a, { p: [0, 1.665, -0.01], s: [1, 0.86, 1] }),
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
  const lengan = satukan([bagian(kapsul(0.058, 0.17, 4, 9), 0xf0c09a, { p: [0, -0.28, 0.01] }), bagian(bola(0.075, 9, 7), 0xf0c09a, { p: [0, -0.42, 0.015] })]);
  const kaki = satukan([
    bagian(kapsul(0.095, 0.2, 4, 9), 0xa98b5a, { p: [0, -0.14, 0] }),
    bagian(kapsul(0.07, 0.12, 4, 8), KULIT, { p: [0, -0.35, 0] }),
    bagian(tabung(0.088, 0.085, 0.13, 10), 0xf4f0e2, { p: [0, -0.44, 0] }),
    bagian(kotakHalus(0.18, 0.15, 0.31, 0.06), 0x6a3f1f, { p: [0, -0.555, 0.045] }),
    bagian(kotak(0.185, 0.035, 0.31), 0x33241a, { p: [0, -0.622, 0.045] }),
  ]);
  return { badan, baju, lengan, lenganBaju, kaki };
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

const A = new THREE.Matrix4();
const B = new THREE.Matrix4();
const eul = new THREE.Euler();
const qt = new THREE.Quaternion();
const v = new THREE.Vector3();
const satu = new THREE.Vector3(1, 1, 1);
const letak = (m, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => m.compose(v.set(x, y, z), qt.setFromEuler(eul.set(rx, ry, rz)), satu.setScalar(s));

export class Rombongan {
  constructor(dunia, maks = 48) {
    this.dunia = dunia;
    this.maks = maks;
    this.orang = new Map();
    const g = bentuk();
    const mat = bahan({ roughness: 0.7 });
    const buat = (geo, n) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.count = 0;
      m.castShadow = true;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      dunia.scene.add(m);
      return m;
    };
    this.m = { badan: buat(g.badan, maks), baju: buat(g.baju, maks), lengan: buat(g.lengan, maks * 2), lenganBaju: buat(g.lenganBaju, maks * 2), kaki: buat(g.kaki, maks * 2), jip: buat(geometriJip(), maks) };
    this.m.baju.setColorAt(0, new THREE.Color());
    this.m.lenganBaju.setColorAt(0, new THREE.Color());
    this.parkir = [];
    if (!dunia.k.bayangan) {
      this.bayang = new THREE.InstancedMesh(new THREE.CircleGeometry(0.42, 14).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x1d3a1a, transparent: true, opacity: 0.28, depthWrite: false }), maks);
      this.bayang.frustumCulled = false;
      dunia.scene.add(this.bayang);
    }
  }
  /** Tambah/ubah orang. */
  atur(uid, { nama, warna = '#3aa0e8', utama = false } = {}) {
    let o = this.orang.get(uid);
    if (!o) this.orang.set(uid, (o = { x: 0, y: 0, z: 0, arah: 0, gerak: 'd', fase: Math.random() * 9, utama }));
    if (nama !== undefined && (nama !== o.nama || warna !== o.warna) && !utama) {
      this.#lepasNama(o);
      o.label = this.#label(nama, warna);
      this.dunia.scene.add(o.label);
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
    const { badan, baju, lengan, lenganBaju, kaki, jip } = this.m;
    let n = 0;
    let nj = 0;
    for (const o of this.orang.values()) {
      if (n >= this.maks || o.sembunyi) {
        if (o.label) o.label.visible = false;
        continue;
      }
      const g = o.gerak;
      const cepat = g === 'l' ? 13 : g === 'j' ? 8.5 : g === 'm' ? 7 : 2;
      o.fase += dt * cepat;
      const t = o.fase;
      let [ka, kb, la, lb, bungkuk, naik, buka] = [0, 0, 0, 0, 0, 0, 0.12];
      if (g === 'j' || g === 'l') {
        const k = g === 'l' ? 0.95 : 0.6;
        [ka, kb] = [sin(t) * k, -sin(t) * k];
        [la, lb] = [-sin(t) * k * 0.95, sin(t) * k * 0.95];
        naik = Math.abs(cos(t)) * (g === 'l' ? 0.07 : 0.035);
        bungkuk = g === 'l' ? 0.16 : 0.05;
      } else if (g === 'a') [ka, kb, la, lb, buka] = [-0.7, 0.45, -2.3, -2.3, 0.45];
      else if (g === 'k') [ka, kb, la, lb, naik] = [-1.45, -1.45, -1.15, -1.15, 0.38];
      else if (g === 'm') [la, lb, naik, buka] = [-2.75 + sin(t * 1.4) * 0.25, -2.75 - sin(t * 1.4) * 0.25, Math.abs(sin(t)) * 0.24, 0.35];
      else [la, lb, naik] = [sin(t) * 0.05, -sin(t) * 0.05, sin(t) * 0.008];
      let ox = 0;
      let oz = 0;
      if (g === 'k') {
        letak(A, o.x, o.y, o.z, o.miringX ?? 0, o.arah, o.miringZ ?? 0);
        jip.setMatrixAt(nj++, A);
        [ox, oz] = [-0.34, -0.38];
      }
      const c = cos(o.arah);
      const s = sin(o.arah);
      const X = o.x + ox * c + oz * s;
      const Z = o.z - ox * s + oz * c;
      letak(A, X, o.y + naik, Z, bungkuk, o.arah, 0, o.skala ?? 1);
      badan.setMatrixAt(n, A);
      baju.setMatrixAt(n, A);
      baju.setColorAt(n, o.rgb);
      for (const [i, r] of [[0, la], [1, lb]]) {
        lengan.setMatrixAt(n * 2 + i, B.multiplyMatrices(A, letak(TMP, (i ? 1 : -1) * 0.285, 1.13, 0, r, 0, (i ? 1 : -1) * buka)));
        lenganBaju.setMatrixAt(n * 2 + i, B);
        lenganBaju.setColorAt(n * 2 + i, o.rgb);
      }
      for (const [i, r] of [[0, ka], [1, kb]]) kaki.setMatrixAt(n * 2 + i, B.multiplyMatrices(A, letak(TMP, (i ? 1 : -1) * 0.115, 0.64, 0, r)));
      this.bayang?.setMatrixAt(n, letak(B, X, (o.tanah ?? o.y) + 0.04, Z));
      if (o.label) {
        const d = kamera.position.distanceTo(v.set(X, o.y, Z));
        o.label.visible = d < 38 || !!o.sorot;
        o.label.position.set(X, o.y + (g === 'k' ? 2.6 : 2.25) * (o.skala ?? 1), Z);
      }
      n++;
    }
    for (const p of this.parkir) if (!p.dipakai && nj < this.maks) jip.setMatrixAt(nj++, letak(A, p.x, p.y, p.z, p.miringX ?? 0, p.arah, p.miringZ ?? 0));
    badan.count = baju.count = n;
    lengan.count = lenganBaju.count = kaki.count = n * 2;
    jip.count = nj;
    if (this.bayang) {
      this.bayang.count = n;
      this.bayang.instanceMatrix.needsUpdate = true;
    }
    for (const m of Object.values(this.m)) m.instanceMatrix.needsUpdate = true;
    baju.instanceColor.needsUpdate = lenganBaju.instanceColor.needsUpdate = true;
  }
}
const TMP = new THREE.Matrix4();
