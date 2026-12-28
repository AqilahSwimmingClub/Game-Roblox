/**
 * Penghuni pulau: hewan sungguhan dan dinosaurus jinak di tiap wilayah. Mereka makan, berjalan, menoleh, dan kabur bila didekati.
 * Hanya pemandangan: dihitung di HP masing-masing, tidak dikirim lewat internet, dan tidak memengaruhi soal atau nilai.
 */
import * as THREE from 'three';
import { acakBenih } from '../aturan.js';
import { bahanSatwa, bentukSatwa } from './satwa-bentuk.js';
import { warna } from './alat.js';
import { DESA, GUA, GUNUNG, HARTA, JAMUR, JEMBATAN_X, KARAM, KUIL, LAGUNA, LUNCUR, MULAI, PARKIR, RAK_SELAM, SEMUA_DERMAGA, TANAMAN, TANGGA, TITIK, garisSungai, gerakkan, keJalur, kePantai, keSungai, penghalang, tinggiTanah } from './pulau.js';

const { sin, cos, hypot, abs, min, max, atan2, sqrt, PI } = Math;
const TITIK_DARAT = Object.entries(TITIK).flatMap(([z, l]) => (z === 'laut' ? [] : l));
const jauhMisi = (x, z, r) => TITIK_DARAT.every((m) => hypot(m.x - x, m.z - z) > r);
const gunung = (x, z) => hypot(x - GUNUNG.x, z - GUNUNG.z);
const desa = (x, z) => hypot(x - DESA.x, z - DESA.z);
const darat = (a, b) => (x, z) => {
  const d = kePantai(x, z);
  return d > a && d < b;
};

/**
 * badan = jari-jari (m); kabur/lihat = jarak ia lari atau berhenti menoleh; jalan/lari = m/detik; ayun = langkah per meter;
 * kawan = [jumlah kelompok, isi kelompok, jari-jari jelajah]; kenal = jarak dianggap ditemukan.
 */
export const SATWA = {
  kepiting: { nama: 'Kepiting', fakta: 'berjalan menyamping dan bernapas dengan insang', badan: 0.3, kabur: 3.4, jalan: 0.5, lari: 2.6, ayun: 14, miring: true, kawan: [7, 4, 5], tempat: (x, z) => darat(2.5, 10)(x, z) && tinggiTanah(x, z) > 0.2 && keSungai(x, z) > 14, kenal: 5, rendah: 0.2 },
  rusa: { nama: 'Rusa Tutul', fakta: 'pemakan tumbuhan, hidup berkawanan', badan: 0.7, kabur: 8.5, jalan: 1.1, lari: 7.5, ayun: 3.6, kawan: [4, 4, 11], tempat: (x, z) => abs(x) < 86 && z > -20 && darat(26, 90)(x, z), kenal: 14 },
  monyet: { nama: 'Monyet Ekor Panjang', fakta: 'ekornya menjaga keseimbangan saat memanjat', badan: 0.35, kabur: 3.2, jalan: 1.2, lari: 5, ayun: 6, lompat: 0.28, kawan: [4, 4, 7], tempat: (x, z) => abs(x) < 84 && darat(24, 90)(x, z), kenal: 9 },
  harimau: { nama: 'Harimau Sumatra', fakta: 'satwa langka Indonesia yang dilindungi', badan: 0.95, lihat: 9, jalan: 1.3, lari: 4, ayun: 3, kawan: [2, 1, 12], misi: 9, tempat: (x, z) => abs(x) < 80 && z > -24 && darat(30, 90)(x, z), kenal: 16, suara: 9 },
  gajah: { nama: 'Gajah Sumatra', fakta: 'mamalia darat terbesar di Indonesia', badan: 1.7, lihat: 10, jalan: 0.9, ayun: 1.5, kawan: [1, 3, 10], misi: 5, lapang: 2, tempat: (x, z) => z < -50 && darat(12, 60)(x, z) && hypot(x - GUA.x, z - GUA.z) > 17, kenal: 20, suara: 12, ragam: 0.35 },
  raptor: { nama: 'Velociraptor', fakta: 'dinosaurus kecil yang gesit, sekerabat dengan burung', badan: 0.6, kabur: 6, jalan: 1.6, lari: 8, ayun: 2.9, skala: 0.44, kawan: [2, 3, 12], misi: 7, tempat: (x, z) => z < -50 && abs(x) > 18 && darat(16, 60)(x, z) && hypot(x - GUA.x, z - GUA.z) > 16, kenal: 14, suara: 9 },
  brakio: { nama: 'Brachiosaurus', fakta: 'dinosaurus pemakan daun setinggi rumah empat lantai', badan: 2.6, lihat: 14, jalan: 1.1, ayun: 0.85, skala: 1.35, kawan: [2, 1, 13], misi: 10, lapang: 3.6, tempat: (x, z) => x > 58 && x < 112 && desa(x, z) > 32 && darat(20, 90)(x, z) && z > -4, kenal: 34, suara: 18 },
  triseratops: { nama: 'Triceratops', fakta: 'tiga tanduknya dipakai untuk melindungi diri', badan: 1.7, lihat: 9, jalan: 1, ayun: 1.8, kawan: [2, 2, 10], misi: 9, lapang: 2.6, tempat: (x, z) => x > 62 && desa(x, z) > 30 && darat(16, 90)(x, z), kenal: 20, suara: 10, ragam: 0.3 },
  trex: { nama: 'Tyrannosaurus Rex', fakta: 'pemakan daging dengan gigi sepanjang pisang', badan: 1.6, lihat: 20, jalan: 1.6, ayun: 1.15, skala: 1.35, kawan: [1, 1, 16], misi: 11, lapang: 3.2, tempat: (x, z) => x < -78 && gunung(x, z) > 42 && gunung(x, z) < 72 && darat(16, 90)(x, z), kenal: 34, suara: 26 },
  komodo: { nama: 'Komodo', fakta: 'kadal terbesar di dunia, hanya hidup di Indonesia', badan: 0.9, lihat: 6, jalan: 0.7, ayun: 3.4, kawan: [5, 1, 9], misi: 6, tempat: (x, z) => (gunung(x, z) > 36 && gunung(x, z) < 74 && x < -92 && darat(12, 90)(x, z)) || (hypot(x - HARTA.x, z - HARTA.z) < 30 && darat(9, 60)(x, z)), kenal: 12 },
  ayam: { nama: 'Ayam', fakta: 'dipelihara warga untuk telur dan dagingnya', badan: 0.25, kabur: 2.4, jalan: 0.7, lari: 3.4, ayun: 11, kawan: [3, 5, 6], tempat: (x, z) => desa(x, z) > 8 && desa(x, z) < 21, kenal: 7, suara: 7 },
  kambing: { nama: 'Kambing', fakta: 'pemakan rumput yang pandai mendaki', badan: 0.5, kabur: 2.2, jalan: 0.9, lari: 4, ayun: 5, kawan: [2, 4, 8], tempat: (x, z) => desa(x, z) > 27 && desa(x, z) < 48 && darat(14, 90)(x, z), kenal: 9, suara: 8 },
};
/** Yang tidak menapak: diam di jalur sendiri. */
const LAINNYA = {
  buaya: { nama: 'Buaya Muara', fakta: 'reptil perenang ulung yang memangsa ikan', kenal: 17 },
  pteranodon: { nama: 'Pteranodon', fakta: 'reptil terbang purba, sayapnya selebar 6 meter', kenal: 46, suara: 40 },
  enggang: { nama: 'Burung Enggang', fakta: 'menyebar biji sehingga hutan tumbuh lagi', kenal: 24 },
  nuri: { nama: 'Burung Nuri', fakta: 'pandai menirukan suara', kenal: 20 },
  kelelawar: { nama: 'Kelelawar', fakta: 'satu-satunya mamalia yang bisa terbang', kenal: 15 },
  hiu: { nama: 'Hiu', fakta: 'ikan bertulang rawan, bernapas dengan insang', kenal: 15 },
  pari: { nama: 'Pari Manta', fakta: 'mengepakkan sirip lebarnya seperti sayap', kenal: 15 },
  paus: { nama: 'Paus Biru', fakta: 'hewan terbesar di dunia, bernapas dengan paru-paru', kenal: 52, suara: 45 },
};
const SEMUA = { ...SATWA, ...LAINNYA };
export const JUMLAH_SATWA = Object.keys(SEMUA).length;

const PENTING = [MULAI, ...PARKIR, ...RAK_SELAM, ...Object.values(LUNCUR)];
/** Boleh diinjak hewan darat dengan badan sebesar ini? */
export function bisaDiinjak(x, z, y, j) {
  const h = tinggiTanah(x, z);
  if (h < (j.rendah ?? 0.7) || keSungai(x, z) < 11.5) return false;
  if (y !== null && abs(h - y) > 0.5) return false;
  if (penghalang(x, h + 0.4, z, j.badan * 0.8)) return false;
  return !TANGGA.some((t) => abs(x - t.x) < t.lx + j.badan && abs(z - t.z) < t.lz + j.badan) && !JAMUR.some((p) => hypot(p.x - x, p.z - z) < 1 + j.badan) && !SEMUA_DERMAGA.some((p) => abs(p.x - x) < p.lebar && z > p.z0 - 2 && z < p.z1 + 2);
}
/** Letak kawanan: sama di semua HP, jauh dari titik misi supaya tidak menghalangi soal. */
export function sebarSatwa(bagian = 1) {
  const besar = [];
  const out = {};
  // yang besar memilih tempat lebih dulu; tiap jenis punya benih sendiri supaya mengubah satu jenis tidak menggeser yang lain
  const urut = Object.entries(SATWA).sort((a, b) => b[1].badan - a[1].badan);
  for (const [jenis, j] of urut) {
    const r = acakBenih([...jenis].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 99991);
    const [kelompok, isi, jelajah] = j.kawan;
    const daftar = (out[jenis] = []);
    const jarakMisi = j.misi ?? 3.5;
    for (let g = 0; g < kelompok; g++) {
      let rumah = null;
      for (let k = 0; k < 9000 && !rumah; k++) {
        const longgar = k > 6000 ? 0.45 : k > 3000 ? 0.7 : 1;
        const x = -214 + r() * 428;
        const z = -112 + r() * 364;
        if (!j.tempat(x, z) || !bisaDiinjak(x, z, null, j)) continue;
        const lp = j.lapang ?? j.badan + 0.5;
        if ([0, 1, 2, 3, 4, 5].some((i) => !bisaDiinjak(x + cos(i * 1.05) * lp, z + sin(i * 1.05) * lp, tinggiTanah(x, z), { ...j, badan: j.badan * 0.6 }))) continue;
        if (!jauhMisi(x, z, jarakMisi * longgar) || PENTING.some((p) => hypot(p.x - x, p.z - z) < 7 + j.badan * 3) || besar.some((b) => hypot(b.x - x, b.z - z) < (b.badan + j.badan) * 6 * longgar)) continue;
        if (j.badan > 1 && keJalur(x, z) > 26) continue; // hewan besar terlihat dari jalan setapak
        rumah = { x, z, r: jelajah, badan: j.badan };
      }
      if (!rumah) continue;
      besar.push(rumah);
      const n = isi > 2 ? max(2, Math.round(isi * bagian)) : isi;
      for (let i = 0; i < n; i++) {
        let [x, z] = [rumah.x, rumah.z];
        for (let k = 0; i && k < 30; k++) {
          const a = r() * PI * 2;
          const d = (0.25 + r() * 0.6) * jelajah;
          const [u, v] = [rumah.x + cos(a) * d, rumah.z + sin(a) * d];
          if (!bisaDiinjak(u, v, null, j) || !jauhMisi(u, v, j.badan + 1.5) || daftar.some((h) => hypot(h.x - u, h.z - v) < j.badan * 2.6)) continue;
          [x, z] = [u, v];
          break;
        }
        if (i && x === rumah.x) continue;
        const kecil = j.ragam && i ? 1 - j.ragam * r() * 1.4 : 1;
        daftar.push({ x, z, rumah, arah: r() * PI * 2, s: (j.skala ?? 1) * kecil * (0.93 + r() * 0.14), w: r(), t: r() * 5, mode: 'diam', lari: 0, laju: 0, langkah: r() * 6, kuat: 0, tunduk: 0, mau: 0, buka: 0, y: tinggiTanah(x, z) });
      }
    }
  }
  return out;
}

const o = new THREE.Object3D();
o.rotation.order = 'YXZ';
const bulat = new THREE.Sphere();
const proyeksi = new THREE.Matrix4();
/** Perenang tidak menembus pasir dan tidak keluar dari air. */
const diatasDasar = (x, z, y) => min(-1.2, max(y, tinggiTanah(x, z) + 1.7));
const putar = (a, b, l) => {
  const d = atan2(sin(b - a), cos(b - a));
  return a + max(-l, min(l, d));
};

export class Satwa {
  constructor(dunia) {
    this.d = dunia;
    this.dikenal = new Set();
    /** Dipasang permainan: (jenis, keterangan) → true bila pemberitahuannya tampil. */
    this.temu = null;
    this.bunyi = null;
    this.diamSampai = {};
    const rendah = dunia.tingkat === 'rendah';
    this.lihat = rendah ? 95 : dunia.tingkat === 'sedang' ? 150 : 200;
    this.bahan = bahanSatwa();
    this.darat = sebarSatwa(rendah ? 0.55 : 1);
    this.jaring = {};
    this.pandang = new THREE.Frustum();
    for (const [k, l] of Object.entries(this.darat)) if (l.length) this.#pasang(k, l.length);
    this.#pasang('buaya', 4);
    this.#pasang('pteranodon', 5);
    this.#pasang('enggang', 7);
    this.#pasang('nuri', rendah ? 8 : 14);
    this.#pasang('kelelawar', rendah ? 7 : 14);
    this.#pasang('hiu', 3);
    this.#pasang('pari', 3);
    this.#pasang('paus', 1);
    const bunga = TANAMAN.bunga.filter((_, i) => i % (rendah ? 14 : 7) === 0);
    this.kupu = bunga.map((b, i) => ({ x: b.x, z: b.z, y: b.y, i }));
    this.#pasang('kupu', this.kupu.length);
    this.warnaKupu = [0xffd23d, 0xff8a3c, 0x6fc3ff, 0xff7fb0, 0xffffff, 0xb79bff].map((w) => warna(w));
    this.#semburan();
    dunia.animasi.push((t, dt) => this.#gerak(t, dt));
  }

  /** Dua lapis: bentuk halus untuk yang dekat, bentuk ringan untuk yang jauh. */
  #pasang(jenis, n) {
    const rendah = this.d.tingkat === 'rendah';
    const jauh = this.#lapis(jenis, n, true);
    this.jaring[jenis] = { jauh, dekat: rendah ? jauh : this.#lapis(jenis, n, false), r: jauh.m.geometry.boundingSphere.radius };
    this.lapis = Object.values(this.jaring).flatMap((j) => [...new Set([j.jauh, j.dekat])]);
  }
  #lapis(jenis, n, ringan) {
    const g = bentukSatwa(jenis, ringan);
    g.computeBoundingSphere();
    const hidup = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    hidup.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aHidup', hidup);
    const m = new THREE.InstancedMesh(g, this.bahan, n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.castShadow = !ringan && !['kupu', 'nuri', 'kelelawar', 'hiu', 'pari', 'paus'].includes(jenis);
    m.count = 0;
    m.name = `satwa-${jenis}`;
    this.d.scene.add(m);
    return { m, hidup, n: 0 };
  }
  #semburan() {
    this.sembur = Array.from({ length: 7 }, (_, i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.d.kilau, color: 0xeefaff, transparent: true, depthWrite: false, opacity: 0 }));
      s.visible = false;
      this.d.scene.add(s);
      return { s, i };
    });
  }
  /** Tulis satu ekor ke kartu grafis bila cukup dekat; sekaligus memeriksa penemuan. */
  #tulis(jenis, x, y, z, arah, s, langkah, kuat, tunduk = 0, buka = 0, pitch = 0, roll = 0, jauh = this.lihat, warna = null) {
    const kam = this.d.kamera.position;
    if ((x - kam.x) ** 2 + (z - kam.z) ** 2 > jauh * jauh) return;
    const d2 = (x - kam.x) ** 2 + (y - kam.y) ** 2 + (z - kam.z) ** 2;
    const J = SEMUA[jenis];
    this.#kenali(jenis, J, x, y, z);
    // di luar pandangan tidak digambar; yang sangat dekat tetap, supaya bayangannya tidak hilang mendadak
    bulat.center.set(x, y, z);
    bulat.radius = this.jaring[jenis].r * s * 1.7;
    if (d2 > 300 && !this.pandang.intersectsSphere(bulat)) return;
    const j = this.jaring[jenis][d2 < 900 ? 'dekat' : 'jauh'];
    o.position.set(x, y, z);
    o.rotation.set(pitch, arah, roll);
    o.scale.setScalar(s);
    o.updateMatrix();
    j.m.setMatrixAt(j.n, o.matrix);
    if (warna) j.m.setColorAt(j.n, warna);
    j.hidup.setXYZW(j.n++, langkah, kuat, tunduk, buka);
  }
  /** Penemuan dan suara; suara membuat hewannya membuka mulut. */
  #kenali(jenis, J, x, y, z) {
    if (!this.main || !J) return;
    const d = hypot(x - this.main.x, z - this.main.z, (y - this.main.y) * 0.6);
    if (d < J.kenal && !this.dikenal.has(jenis) && this.temu?.(jenis, J)) this.dikenal.add(jenis);
    if (J.suara && d < J.suara && this.sekarang > (this.diamSampai[jenis] ?? 0)) {
      this.diamSampai[jenis] = this.sekarang + 9 + Math.random() * 9;
      this.bunyi?.(jenis, 1 - (d / J.suara) * 0.7);
      this.berteriak = jenis;
    }
  }

  #gerak(t, dt) {
    dt = min(dt, 0.05);
    this.sekarang = t;
    const kam = this.d.kamera.position;
    const p = this.main ?? { x: kam.x, y: kam.y, z: kam.z };
    const bawah = kam.y < 0;
    this.d.kamera.updateMatrixWorld();
    this.pandang.setFromProjectionMatrix(proyeksi.multiplyMatrices(this.d.kamera.projectionMatrix, this.d.kamera.matrixWorldInverse));
    for (const j of this.lapis) j.n = 0;
    if (!bawah) this.#gerakDarat(t, dt, p);
    this.#sungai(t);
    if (!bawah) this.#terbang(t);
    this.#laut(t, bawah);
    for (const j of this.lapis) {
      j.m.count = j.n;
      j.m.visible = j.n > 0;
      if (!j.n) continue;
      j.m.instanceMatrix.needsUpdate = true;
      j.hidup.needsUpdate = true;
      if (j.m.instanceColor) j.m.instanceColor.needsUpdate = true;
    }
  }

  #gerakDarat(t, dt, p) {
    const kebut = p.gerak === 'k' ? 1.9 : 1;
    for (const [jenis, l] of Object.entries(this.darat)) {
      const j = SATWA[jenis];
      for (const h of l) {
        const dx = h.x - p.x;
        const dz = h.z - p.z;
        const dp = this.main ? hypot(dx, dz) : 999;
        if (dp < 95 || !this.main) this.#pikir(h, j, l, dt, dx, dz, dp, kebut);
        const lompat = j.lompat && h.kuat > 0.3 ? abs(sin(h.langkah * 0.5)) * j.lompat * h.kuat : 0;
        this.berteriak = null;
        this.#tulis(jenis, h.x, h.y + lompat, h.z, h.arah + (j.miring ? PI / 2 : 0), h.s, h.langkah, h.kuat, h.tunduk, h.buka, h.condong ?? 0);
        if (this.berteriak) h.teriak = 1.6;
      }
    }
  }
  #pikir(h, j, kawanan, dt, dx, dz, dp, kebut) {
    h.t -= dt;
    const takut = j.kabur && dp < j.kabur * kebut;
    if (takut && h.mode !== 'lari') {
      h.mode = 'lari';
      h.t = 1.4 + h.w * 1.2;
      h.tuju = atan2(dx, dz) + (h.w - 0.5) * 0.9;
    }
    const kagum = j.lihat && dp < j.lihat;
    let mau = 0;
    let ke = h.arah;
    if (h.mode === 'lari') {
      mau = j.lari;
      ke = h.tuju;
      if (h.t < 0) {
        if (takut) h.t = 0.5;
        else [h.mode, h.t] = ['diam', 1 + h.w * 2];
      }
    } else if (kagum) {
      // hewan besar berhenti dan menatap penjelajah
      ke = atan2(-dx, -dz);
      h.mau = 0;
      if (h.mode === 'jalan') [h.mode, h.t] = ['diam', 1.5];
    } else if (h.mode === 'jalan') {
      mau = j.jalan;
      ke = atan2(h.gx - h.x, h.gz - h.z);
      if (hypot(h.gx - h.x, h.gz - h.z) < 0.6 + j.badan * 0.5 || h.t < 0) {
        h.mode = 'diam';
        h.t = 2.5 + Math.random() * 6;
        h.mau = Math.random() < 0.65 ? 1 : 0;
      }
    } else if (h.t < 0) {
      const a = Math.random() * PI * 2;
      const r = sqrt(Math.random()) * h.rumah.r;
      [h.gx, h.gz] = [h.rumah.x + cos(a) * r, h.rumah.z + sin(a) * r];
      h.mode = 'jalan';
      h.t = 4 + r / j.jalan;
      h.mau = 0;
    }
    if (mau) h.mau = 0;
    const lincah = h.mode === 'lari' ? 7 : 2.2 / (0.6 + j.badan * 0.6);
    const lama = h.arah;
    h.arah = putar(h.arah, ke, lincah * dt);
    const berputar = abs(atan2(sin(h.arah - lama), cos(h.arah - lama))) / max(dt, 0.001);
    // belok dulu, baru melaju: badan besar tidak bergeser menyamping
    const searah = max(0, cos(ke - h.arah));
    h.laju += (mau * (h.mode === 'lari' ? 1 : searah) - h.laju) * min(1, dt * (h.mode === 'lari' ? 8 : 2.5));
    if (h.laju > 0.02) {
      const x = h.x + sin(h.arah) * h.laju * dt;
      const z = h.z + cos(h.arah) * h.laju * dt;
      const depan = j.badan * 0.7;
      const aman = (u, v) => bisaDiinjak(u, v, h.y, j) && !kawanan.some((k) => k !== h && hypot(k.x - u, k.z - v) < j.badan * 1.7 && hypot(k.x - u, k.z - v) < hypot(k.x - h.x, k.z - h.z));
      if (aman(x, z) && bisaDiinjak(x + sin(h.arah) * depan, z + cos(h.arah) * depan, null, { ...j, badan: j.badan * 0.5 }) && (h.mode === 'lari' || jauhMisi(x, z, j.badan + 0.8) || !jauhMisi(h.x, h.z, j.badan + 0.8))) {
        h.x = x;
        h.z = z;
        h.y = tinggiTanah(x, z);
        const q = max(0.35, j.badan);
        const c = -atan2(tinggiTanah(x + sin(h.arah) * q, z + cos(h.arah) * q) - tinggiTanah(x - sin(h.arah) * q, z - cos(h.arah) * q), 2 * q);
        h.condong = (h.condong ?? c) + (c - (h.condong ?? c)) * min(1, dt * 5);
      } else if (h.mode === 'lari') h.tuju = h.arah + (h.w > 0.5 ? 1 : -1) * 1.3;
      else {
        h.laju = 0;
        h.mode = 'diam';
        h.t = 0.4 + Math.random();
      }
    }
    h.langkah += (h.laju / h.s) * j.ayun * dt + min(1.2, berputar) * 1.6 * dt;
    h.kuat += (min(1, h.laju / j.jalan + berputar * 0.4) - h.kuat) * min(1, dt * 7);
    h.tunduk += ((h.laju > 0.1 || kagum ? 0 : h.mau) - h.tunduk) * min(1, dt * 2);
    h.teriak = max(0, (h.teriak ?? 0) - dt);
    h.buka += ((h.teriak > 0 ? 1 : 0) - h.buka) * min(1, dt * 6);
  }

  /** Buaya mengapung pelan menyusuri sungai di jurang. */
  #sungai(t) {
    for (let i = 0; i < 4; i++) {
      const x = JEMBATAN_X + [-6, 9, -34, 40][i] + sin(t * 0.07 + i * 2) * 9;
      const z = garisSungai(x) + [-2.2, 1.8, 0, 0.5][i] + sin(t * 0.11 + i) * 0.8;
      const arah = PI / 2 + (cos(t * 0.07 + i * 2) > 0 ? 0 : PI);
      const j = (this.arahBuaya ??= [])[i] ?? arah;
      this.arahBuaya[i] = putar(j, arah, 0.012);
      this.#tulis('buaya', x, -0.5 + sin(t * 0.9 + i) * 0.05, z, this.arahBuaya[i], 1.9, t * 2.4, 0.5, 0, max(0, sin(t * 0.35 + i * 1.9) - 0.75) * 4);
    }
  }
  /** Terbang berputar: titik pusat, jari-jari, tinggi. */
  #putari(jenis, x, z, r, y, v, a0, t, s, kepak, naik = 1, jauh) {
    const a = t * v + a0;
    // sebentar mengepak, sebentar melayang
    const melayang = jenis === 'pteranodon' || jenis === 'enggang' ? 0.25 + 0.75 * max(0, sin(t * 0.6 + a0 * 3)) : 1;
    this.#tulis(jenis, x + cos(a) * r, y + sin(t * 0.5 + a0 * 2) * naik, z + sin(a) * r, v > 0 ? -a : PI - a, s, t * kepak + a0 * 5, melayang, 0, 0, 0, v > 0 ? 0.3 : -0.3, jauh);
  }
  #terbang(t) {
    for (let i = 0; i < 5; i++) {
      if (i < 3) this.#putari('pteranodon', GUNUNG.x, GUNUNG.z, 24 + i * 9, 35 + i * 3.5, 0.17 - i * 0.02, i * 2.1, t, 1.25, 4.2, 2, 260);
      else this.#putari('pteranodon', 40, 96, 60 + i * 5, 26 + i * 2, -0.09, i * 2.6, t, 1.15, 4.2, 3, 260);
    }
    for (let i = 0; i < 7; i++) this.#putari('enggang', -14, 14, 44 + (i % 3) * 2.4, 14.5 + (i % 2) * 1.1, 0.12, i * 0.075, t, 1.2, 8, 1.4);
    const n = this.jaring.nuri.dekat.m.instanceMatrix.count;
    for (let i = 0; i < n; i++) {
      const g = i % 2;
      this.#putari('nuri', g ? 62 : 6, g ? 24 : -70, 17 + (i % 4) * 1.7, (g ? 12 : 20) + (i % 3) * 0.9, g ? -0.34 : 0.3, i * 0.13, t, 1.25, 17, 1.2);
    }
    const m = this.jaring.kelelawar.dekat.m.instanceMatrix.count;
    for (let i = 0; i < m; i++) this.#putari('kelelawar', GUA.x, GUA.z, 3 + (i % 5) * 1.5, GUA.y + 5.2 + (i % 4) * 0.9, (i % 2 ? 1 : -1) * (0.9 + (i % 3) * 0.25), i * 1.3, t, 1.3, 19, 0.9, 60);
    for (const k of this.kupu) {
      const a = t * (0.5 + (k.i % 5) * 0.09) + k.i * 2.3;
      this.#tulis('kupu', k.x + cos(a) * (0.9 + sin(t * 0.7 + k.i) * 0.5), k.y + 1 + sin(t * 1.9 + k.i) * 0.35, k.z + sin(a * 1.3) * 1.1, -a, 1.35, t * 15 + k.i, 1, 0, 0, 0, 0, 38, this.warnaKupu[k.i % 6]);
    }
  }
  #laut(t, bawah) {
    const jauh = bawah ? 70 : 0;
    if (jauh) {
      [[KARAM.x, KARAM.z, 13, -5.2, 0.2, 0], [KARAM.x, KARAM.z, 16, -6.4, 0.17, 3], [70, 160, 16, -6, -0.16, 1]].forEach(([x, z, r, y, v, a0]) => {
        const a = t * v + a0;
        this.#tulis('hiu', x + cos(a) * r, diatasDasar(x + cos(a) * r, z + sin(a) * r, y + sin(t * 0.4 + a0) * 0.8), z + sin(a) * r, v > 0 ? -a : PI - a, 1.15, t * 2.6, 1, 0, 0, 0, v > 0 ? 0.12 : -0.12, jauh);
      });
      [[KUIL.x, KUIL.z, 14, -4.6, -0.17, 0], [KUIL.x, KUIL.z, 18, -5.6, -0.14, 2.6], [LAGUNA.x, LAGUNA.z, 13, -4.4, 0.18, 1]].forEach(([x, z, r, y, v, a0]) => {
        const a = t * v + a0;
        this.#tulis('pari', x + cos(a) * r, diatasDasar(x + cos(a) * r, z + sin(a) * r, y + sin(t * 0.5 + a0) * 0.9), z + sin(a) * r, v > 0 ? -a : PI - a, 1.2, t * 1.7 + a0, 1, 0, 0, 0, v > 0 ? 0.18 : -0.18, jauh);
      });
    }
    // paus di antara dua pulau kecil: naik mengambil napas, menyembur, lalu menyelam
    const a = t * 0.05;
    const f = (t * 0.06) % 1;
    const naik = max(0, sin(f * PI * 2));
    const [x, y, z] = [6 + cos(a) * 26, -5.4 + naik * 4.9, 228 + sin(a) * 15];
    const arah = atan2(-sin(a) * 26, cos(a) * 15);
    if (naik > 0.02 || bawah) this.#tulis('paus', x, y, z, arah, 1.35, 0, 0, sin(t * 1.3), 0, -cos(f * PI * 2) * 0.2 * (naik > 0 ? 1 : 0), 0, bawah ? 70 : 230);
    const meniup = naik > 0.86 && !bawah;
    for (const { s, i } of this.sembur) {
      s.visible = meniup;
      if (!meniup) continue;
      const u = (t * 0.9 + i / 7) % 1;
      s.position.set(x + sin(arah) * 3 + sin(i * 2.4) * u * 0.9, y + 1.7 + u * 4.6 - u * u * 1.6, z + cos(arah) * 3 + cos(i * 2.4) * u * 0.9);
      s.scale.setScalar(0.7 + u * 2.4);
      s.material.opacity = (1 - u) * 0.75;
    }
  }

  /** Badan hewan besar tidak bisa ditembus: penjelajah digeser ke luar. */
  halangi(b) {
    for (const [jenis, l] of Object.entries(this.darat)) {
      const j = SATWA[jenis];
      if (j.badan < 0.85) continue;
      for (const h of l) {
        const r = j.badan * (h.s / (j.skala ?? 1)) * 0.8 + 0.35;
        const dx = b.x - h.x;
        const dz = b.z - h.z;
        const d = hypot(dx, dz);
        if (d >= r || b.y > h.y + j.badan * 2) continue;
        const k = (r - d) / (d || 0.01);
        gerakkan(b, (dx || 0.01) * k, dz * k);
      }
    }
  }
}
