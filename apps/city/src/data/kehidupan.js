/**
 * Kehidupan pulau: hewan tiap wilayah dan kegiatan warga (voli pantai, piknik, berkemah, boneka salju, pemusik jalanan).
 * Hanya pemandangan: letaknya dihitung dari peta, geraknya dihitung di HP masing-masing, tidak dikirim, dan tidak memengaruhi nilai.
 * Hewan dan warga selalu menghindar dari kendaraan; tidak ada yang bisa tertabrak. Tanpa Three.js supaya bisa diuji.
 */
import { acakTitik } from '../../../ekspedisi/src/dunia/derau.js';
import { zonaDi } from '../peta/zona.js';

const { floor, hypot, sin, cos, abs, min, max, atan2, PI } = Math;
export const SEL = 64;
/**
 * badan = jari-jari (m); kabur = jarak ia lari menjauh; jalan/lari = m/detik; ayun = langkah kaki per meter; kawan = [paling sedikit, paling banyak];
 * medan: darat | burung (berkumpul di tanah, terbang bila didekati) | terbang | laut | dasar (di bawah permukaan air).
 */
export const SATWA = {
  rusa: { nama: 'Rusa Tutul', fakta: 'Pemakan tumbuhan yang hidup berkawanan.', badan: 0.7, kabur: 8, jalan: 1.1, lari: 8, ayun: 3.6, kawan: [3, 5] },
  monyet: { nama: 'Monyet Ekor Panjang', fakta: 'Ekornya menjaga keseimbangan saat memanjat.', badan: 0.35, kabur: 3, jalan: 1.3, lari: 6, ayun: 6, kawan: [3, 5] },
  gajah: { nama: 'Gajah Sumatra', fakta: 'Mamalia darat terbesar di Indonesia.', badan: 1.7, jalan: 0.9, lari: 3, ayun: 1.5, kawan: [2, 3] },
  harimau: { nama: 'Harimau Sumatra', fakta: 'Satwa langka yang dilindungi undang-undang.', badan: 0.95, kabur: 7, jalan: 1.3, lari: 7, ayun: 3, kawan: [1, 1] },
  komodo: { nama: 'Komodo', fakta: 'Kadal terbesar di dunia, asli Indonesia.', badan: 0.9, kabur: 4, jalan: 0.7, lari: 3.5, ayun: 3.4, kawan: [1, 2] },
  enggang: { nama: 'Burung Enggang', fakta: 'Menyebar biji sehingga hutan tumbuh lagi.', medan: 'terbang', tinggi: 13, putar: 17, laju: 6, kawan: [2, 3] },
  nuri: { nama: 'Burung Nuri', fakta: 'Pandai menirukan suara.', medan: 'terbang', tinggi: 7, putar: 10, laju: 5, kawan: [3, 6], skala: 1.4 },
  kupu: { nama: 'Kupu-kupu', fakta: 'Berasal dari ulat yang bermetamorfosis.', medan: 'terbang', tinggi: 1.3, putar: 2.6, laju: 1.2, kawan: [4, 7], skala: 1.5 },
  pinguin: { nama: 'Pinguin', fakta: 'Burung yang tidak bisa terbang, tetapi jago berenang.', badan: 0.3, kabur: 2.6, jalan: 0.6, lari: 2.6, ayun: 9, goyang: 0.13, kawan: [5, 8] },
  beruang: { nama: 'Beruang Kutub', fakta: 'Bulu tebalnya menahan dingin; ia perenang ulung.', badan: 1.1, jalan: 0.9, lari: 3, ayun: 2.4, kawan: [1, 2] },
  rubah: { nama: 'Rubah Arktik', fakta: 'Bulunya memutih di musim dingin untuk menyamar.', badan: 0.35, kabur: 6, jalan: 1.4, lari: 8, ayun: 6.5, kawan: [1, 3] },
  anjinglaut: { nama: 'Anjing Laut', fakta: 'Bisa menahan napas belasan menit saat menyelam.', badan: 0.6, kabur: 3, jalan: 0.35, lari: 1.6, ayun: 5, kawan: [3, 5] },
  kelinci: { nama: 'Kelinci', fakta: 'Gigi serinya terus tumbuh sepanjang hidup.', badan: 0.2, kabur: 4.5, jalan: 1, lari: 6, ayun: 5, lompat: 0.24, kawan: [3, 5] },
  kepiting: { nama: 'Kepiting', fakta: 'Berjalan menyamping dan bernapas dengan insang.', badan: 0.3, kabur: 3.4, jalan: 0.5, lari: 2.6, ayun: 14, miring: true, kawan: [4, 7], skala: 1.3 },
  penyu: { nama: 'Penyu Hijau', fakta: 'Kembali ke pantai kelahirannya untuk bertelur.', badan: 0.6, jalan: 0.22, lari: 0.5, ayun: 6, kawan: [1, 3] },
  camar: { nama: 'Burung Camar', fakta: 'Bisa minum air laut karena punya kelenjar garam.', medan: 'burung', badan: 0.25, kabur: 5, jalan: 0.5, ayun: 10, kawan: [5, 9] },
  merpati: { nama: 'Burung Merpati', fakta: 'Pandai mengingat jalan pulang dari jauh.', medan: 'burung', badan: 0.2, kabur: 4, jalan: 0.6, ayun: 14, kawan: [6, 10] },
  kucing: { nama: 'Kucing', fakta: 'Tidur 12 sampai 16 jam sehari.', badan: 0.25, kabur: 2, jalan: 0.9, lari: 6, ayun: 9, kawan: [1, 3] },
  anjing: { nama: 'Anjing', fakta: 'Penciumannya jauh lebih tajam daripada manusia.', badan: 0.35, jalan: 1.5, lari: 5, ayun: 7, kawan: [1, 2] },
  sapi: { nama: 'Sapi', fakta: 'Lambungnya punya empat ruang untuk mencerna rumput.', badan: 1, jalan: 0.6, lari: 3, ayun: 2.6, kawan: [3, 6] },
  kambing: { nama: 'Kambing', fakta: 'Pemakan rumput yang pandai mendaki.', badan: 0.5, kabur: 2.4, jalan: 0.9, lari: 4, ayun: 5, kawan: [3, 5] },
  ayam: { nama: 'Ayam', fakta: 'Tidak bergigi, makanannya digiling di empedal.', badan: 0.25, kabur: 2.6, jalan: 0.7, lari: 3.4, ayun: 11, kawan: [4, 7] },
  robot: { nama: 'Robot Pengantar', fakta: 'Mengantar paket memakai peta dan sensor.', badan: 0.4, jalan: 1.4, lari: 3, ayun: 0, kawan: [1, 3] },
  lumba: { nama: 'Lumba-lumba', fakta: 'Mamalia laut yang bernapas dengan paru-paru.', medan: 'laut', putar: 16, laju: 7, kawan: [3, 5] },
  paus: { nama: 'Paus Biru', fakta: 'Hewan terbesar di dunia.', medan: 'laut', putar: 30, laju: 3, kawan: [1, 1] },
  ikan: { nama: 'Ikan Karang', fakta: 'Bersembunyi dan mencari makan di terumbu karang.', medan: 'dasar', putar: 5, laju: 1.6, kawan: [9, 14] },
  pari: { nama: 'Pari Manta', fakta: 'Mengepakkan sirip lebarnya seperti sayap.', medan: 'dasar', putar: 12, laju: 2.2, kawan: [1, 2] },
};
/** Penghuni tiap wilayah; yang disebut dua kali lebih sering muncul. */
const HUNI = {
  hutan: ['rusa', 'rusa', 'monyet', 'monyet', 'gajah', 'harimau', 'komodo', 'enggang', 'nuri', 'kupu', 'kelinci'],
  salju: ['pinguin', 'pinguin', 'beruang', 'rubah', 'anjinglaut', 'kelinci', 'rusa'],
  hijau: ['rusa', 'kelinci', 'kupu', 'nuri', 'kambing'], // kaki gunung dan pinggiran kota
  pantai: ['kepiting', 'penyu', 'camar', 'camar'],
  kota: ['merpati', 'merpati', 'kucing', 'anjing', 'kupu'],
  bandara: ['sapi', 'sapi', 'kambing', 'ayam', 'kupu'],
  masa: ['robot', 'robot', 'merpati', 'kucing'],
};
/** Kegiatan warga: r = jari-jari lahan yang dibutuhkan. */
const KEGIATAN = {
  pantai: ['voli', 'piknik', 'istana', 'layangan', 'jualan', 'piknik', 'joget'],
  dangkal: ['renang'],
  kota: ['ngobrol', 'musik', 'jualan', 'ngobrol', 'joget', 'foto'],
  hijau: ['piknik', 'layangan', 'foto'],
  hutan: ['kemah', 'foto', 'piknik'],
  salju: ['boneka', 'perangsalju', 'kemah', 'boneka'],
  bandara: ['tani', 'layangan', 'ngobrol'],
  masa: ['ngobrol', 'foto', 'musik'],
};
const LAHAN = { voli: 6.5, piknik: 2.6, istana: 2.2, layangan: 2, jualan: 2.6, joget: 3.4, renang: 6, ngobrol: 1.8, musik: 3, foto: 2.4, kemah: 4.2, boneka: 2.6, perangsalju: 4.5, tani: 4 };
const lingkar = (n, r, sikap, geser = 0) => Array.from({ length: n }, (_, i) => { const a = geser + (i / n) * PI * 2; return { x: sin(a) * r, z: cos(a) * r, a: a + PI, sikap }; });
/** Susunan satu kegiatan: orang dan benda terhadap titik tengahnya. kecil = anak-anak. */
export const SUSUNAN = {
  voli: { orang: [[-3.6, -1.8, PI / 2], [-3.4, 1.9, PI / 2], [3.6, -1.7, -PI / 2], [3.4, 2, -PI / 2]].map(([x, z, a]) => ({ x, z, a, sikap: 'voli' })), benda: [{ j: 'net', x: 0, z: 0 }, { j: 'bola', gerak: 'voli' }] },
  piknik: { orang: [[-0.9, 0.1, PI / 2], [0.9, 0.2, -PI / 2], [0, -0.9, 0]].map(([x, z, a], i) => ({ x, z, a, sikap: 'lesehan', kecil: i === 2 })), benda: [{ j: 'tikar', x: 0, z: 0 }] },
  istana: { orang: [{ x: -1, z: 0.2, a: PI / 2, sikap: 'lesehan', kecil: true }, { x: 0.9, z: 0.5, a: -PI / 2 - 0.4, sikap: 'lesehan', kecil: true }, { x: 0.2, z: -1.6, a: 0, sikap: 'lambai' }], benda: [{ j: 'istana', x: 0, z: 0 }] },
  layangan: { orang: [{ x: 0, z: 0, a: 0, sikap: 'tarik' }, { x: 1.2, z: -0.4, a: 0, sikap: 'lambai', kecil: true }], benda: [{ j: 'layangan', gerak: 'layangan' }] },
  jualan: { orang: [{ x: 0, z: -1.2, a: 0, sikap: 'ngobrol' }, { x: -0.5, z: 1.5, a: PI, sikap: 'ngobrol' }, { x: 0.6, z: 1.7, a: PI, sikap: 'diam', kecil: true }], benda: [{ j: 'gerobak', x: 0, z: 0 }] },
  joget: { orang: [[0, 1.8, PI], [-1.6, -0.4, 0], [0, -0.6, 0], [1.6, -0.4, 0], [-0.8, -2, 0], [0.8, -2, 0]].map(([x, z, a]) => ({ x, z, a, sikap: 'joget' })), benda: [] },
  renang: { orang: [{ gerak: 'renang', x: 0, z: 0, a: 0, sikap: 'renang' }, { gerak: 'renang', x: 0, z: 0, a: 2.4, sikap: 'renang' }, { x: 1, z: 0.5, a: 1, sikap: 'apung' }, { x: -1.4, z: 1, a: 2, sikap: 'apung', kecil: true }], benda: [{ j: 'pelampung', x: -1.4, z: 1, gerak: 'apung' }, { j: 'bola', x: 0.1, z: -1.2, gerak: 'apung' }] },
  ngobrol: { orang: lingkar(3, 0.75, 'ngobrol'), benda: [] },
  musik: { orang: [{ x: 0, z: 0, a: 0, sikap: 'gitar' }, { x: -1.3, z: 2.1, a: PI - 0.5, sikap: 'tepuk' }, { x: 0.1, z: 2.5, a: PI, sikap: 'tepuk', kecil: true }, { x: 1.4, z: 2, a: PI + 0.5, sikap: 'joget' }], benda: [] },
  foto: { orang: [{ x: 0, z: 1.6, a: PI, sikap: 'foto' }, { x: -0.5, z: -0.8, a: 0, sikap: 'lambai' }, { x: 0.5, z: -0.9, a: 0, sikap: 'lambai', kecil: true }], benda: [] },
  kemah: { orang: lingkar(4, 1.9, 'lesehan', 0.4), benda: [{ j: 'api', x: 0, z: 0, gerak: 'api' }] },
  boneka: { orang: [{ x: -1.1, z: 0.3, a: PI / 2, sikap: 'tepuk', kecil: true }, { x: 1.1, z: 0.4, a: -PI / 2, sikap: 'lambai', kecil: true }], benda: [{ j: 'boneka', x: 0, z: 0 }] },
  perangsalju: { orang: [{ x: 0, z: 3.4, a: PI, sikap: 'lempar', kecil: true }, { x: 0.4, z: -3.4, a: 0, sikap: 'lempar', kecil: true }, { x: -1.6, z: -3, a: 0.4, sikap: 'lambai', kecil: true }], benda: [{ j: 'bolasalju', gerak: 'lempar' }] },
  tani: { orang: [{ x: -2, z: 0, a: 0, sikap: 'cangkul' }, { x: 1.4, z: 1, a: 0.3, sikap: 'cangkul' }, { x: 2.6, z: -1.6, a: -1, sikap: 'lambai' }], benda: [{ j: 'jerami', x: 0, z: -2.4 }, { j: 'jerami', x: 1.5, z: -2.9 }] },
};
/** Sapaan warga saat siswa berjalan kaki di dekatnya. */
export const SAPAAN = ['Halo! Semangat belajarnya ya!', 'Hai! Hati-hati di jalan ya.', 'Wah, mau ke mana?', 'Jangan lupa minum air putih!', 'Buang sampah di tempatnya, ya.', 'Seru ya hari ini!', 'Salam kenal!', 'Menyeberang lihat kiri kanan dulu ya.', 'Pakai helm kalau naik motor!', 'Selamat menikmati Djawas City!', 'Kamu pasti bisa!', 'Ayo main bersama!'];

/** Sudut sendi warga: [paha kiri, kanan, betis kiri, kanan, bahu kiri, kanan, siku kiri, kanan, condong, turun]. Minus = ke depan. */
export function sikapWarga(jenis, t, isi = []) {
  const s = sin(t);
  const c = cos(t);
  const pasang = (...x) => { for (let i = 0; i < 10; i++) isi[i] = x[i] ?? 0; return isi; };
  switch (jenis) {
    case 'jalan': return pasang(s * 0.48, -s * 0.48, 0.1 + max(0, c) * 0.85, 0.1 + max(0, -c) * 0.85, -s * 0.42, s * 0.42, -0.35, -0.35, 0.02, abs(c) * -0.025 + 0.012);
    case 'lari': return pasang(s * 0.85 - 0.2, -s * 0.85 - 0.2, 0.2 + max(0, c) * 1.4, 0.2 + max(0, -c) * 1.4, -s * 0.8, s * 0.8, -1.4, -1.4, 0.16, abs(c) * -0.06);
    case 'kayuh': return pasang(-1.02 + s * 0.4, -1.02 - s * 0.4, 1.12 + c * 0.36, 1.12 - c * 0.36, -1.3, -1.3, -0.3, -0.3, 0.42);
    case 'lesehan': return pasang(-1.42, -1.42, 0.35 + s * 0.05, 0.75, -0.55 + s * 0.12, -0.6 - max(0, sin(t * 0.6)) * 0.7, -0.7, -0.8, 0.06 + s * 0.03, 0.78);
    case 'lambai': return pasang(0.02, -0.03, 0.04, 0.05, 0.05, -2.75, -0.2, -0.3 + sin(t * 3) * 0.45, 0, abs(sin(t * 1.5)) * -0.03);
    case 'ngobrol': return pasang(0.02, -0.03, 0.04, 0.05, -0.25 + min(0, sin(t * 0.9)) * 0.8, -0.2 - max(0, sin(t * 0.7)) * 0.9, -0.9, -1 + s * 0.25, 0.04 + s * 0.02);
    case 'gitar': return pasang(-0.02 + max(0, s) * -0.2, 0.02, max(0, s) * 0.35, 0.05, -0.85, -0.5 + sin(t * 4) * 0.12, -1.35, -1.5, 0.08 + s * 0.05);
    case 'tepuk': return pasang(0.02, -0.03, 0.06, 0.06, -1.15 + sin(t * 4) * 0.14, -1.15 + sin(t * 4) * 0.14, -0.95, -0.95, 0.05, abs(s) * -0.03);
    case 'joget': return pasang(-0.25 - s * 0.35, -0.25 + s * 0.35, 0.45 + s * 0.35, 0.45 - s * 0.35, -1.5 + s * 1.2, -1.5 - s * 1.2, -0.7, -0.7, 0.05 + c * 0.08, 0.05 - abs(s) * 0.07);
    case 'voli': { const l = max(0, sin(t * 0.8)); return pasang(-0.35, -0.2, 0.6 - l * 0.4, 0.5 - l * 0.4, -0.9 - l * 1.9, -0.9 - l * 1.9, -0.6 + l * 0.4, -0.6 + l * 0.4, 0.1 - l * 0.1, 0.07 - l * 0.32); }
    case 'lempar': { const l = max(0, sin(t * 0.8)); return pasang(0.25, -0.3, 0.1, 0.25, 0.4, -2.9 + l * 2.3, -0.5, -1.2 * (1 - l), -0.12 + l * 0.35, 0.03); }
    case 'tarik': return pasang(-0.15, 0.2, 0.2, 0.05, -1.5 + s * 0.2, -1.75 - s * 0.2, -0.6, -0.4, -0.12);
    case 'foto': return pasang(0.02, -0.03, 0.04, 0.05, -1.35, -1.35, -0.55, -0.55, 0.05);
    case 'cangkul': { const l = (s + 1) / 2; return pasang(-0.35, 0.25, 0.4, 0.15, -0.5 - l * 2, -0.6 - l * 2, -0.45, -0.45, 0.5 - l * 0.4, 0.05); }
    case 'renang': return pasang(s * 0.35, -s * 0.35, 0.25, 0.25, -2.9 + s * 1.2, -2.9 - s * 1.2, -0.25, -0.25);
    case 'apung': return pasang(-0.3 + s * 0.3, -0.3 - s * 0.3, 0.5, 0.5, -1.3 + s * 0.3, -2.6, -0.3, -0.3 + sin(t * 2.5) * 0.4, 0, 1.28 + s * 0.06);
    default: return pasang(0.02, -0.03, 0.04, 0.05, 0.05 + s * 0.02, 0.05 - s * 0.02, -0.18, -0.2);
  }
}

const belok = (a, b, k) => a + atan2(sin(b - a), cos(b - a)) * min(1, k);

export class Kehidupan {
  /** isi = isi pulau; padat = pengali kepadatan (HP lemah lebih kecil). */
  constructor(isi, { padat = 1, jauh = 130 } = {}) {
    Object.assign(this, { P: isi, peta: isi.peta, padat, jauh });
    this.sel = new Map();
    this.simpan = {};
  }
  /** Lahan kosong: bukan jalan, tidak ada bangunan atau pohon, dan cukup datar. */
  lega(x, z, r) {
    if (this.peta.jalanDi(x, z, 1e9, r + 1.2, this.simpan) || this.P.tabrak(x, z, r, this.peta.tanah(x, z) + 0.6, {})) return false;
    const h = this.peta.tanah(x, z);
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([u, v]) => abs(this.peta.tanah(x + u * r, z + v * r) - h) < 0.35 * r + 0.25);
  }
  /** Boleh diinjak hewan darat? */
  #injak(x, z, r) {
    return this.peta.tanah(x, z) > 0.35 && !this.peta.jalanDi(x, z, 1e9, r, this.simpan) && !this.P.tabrak(x, z, r, this.peta.tanah(x, z) + 0.4, {});
  }
  #wilayah(x, z, h) {
    if (h < 0.7) return h < -3.6 ? 'laut' : h < -1.3 && h > -2.8 ? 'dangkal' : null;
    const zona = zonaDi(x, z).id;
    if (zona === 'salju') return h > 24 ? 'salju' : h < 3.8 ? 'pantai' : 'hijau';
    if (h < 3.8 && zona !== 'hutan' && zona !== 'masa') return 'pantai';
    if (zona === 'pantai') return 'hijau';
    if (zona === 'kota') return max(abs(x), abs(z)) < 380 || x > 880 ? 'kota' : 'hijau';
    return zona;
  }
  /** Laut cukup dalam di sekeliling titik ini? */
  #dalam(p, r) {
    return Array.from({ length: 10 }, (_, k) => k * 0.628).every((b) => this.peta.tanah(p.x + sin(b) * r, p.z + cos(b) * r) < -2.4 && !this.peta.jalanDi(p.x + sin(b) * r, p.z + cos(b) * r, 1e9, 5, this.simpan));
  }
  #cari(i, j, benih, r, cocok) {
    for (let k = 0; k < 9; k++) {
      const [x, z] = [(i + 0.06 + acakTitik(i * 3.1 + k, j + benih) * 0.88) * SEL, (j + 0.06 + acakTitik(i + benih, j * 2.7 + k) * 0.88) * SEL];
      const h = this.peta.tanah(x, z);
      const w = this.#wilayah(x, z, h);
      if (!w || !cocok(w)) continue;
      if (w === 'laut' || w === 'dangkal' ? !this.peta.jalanDi(x, z, 1e9, 14, this.simpan) : this.lega(x, z, r)) return { x, z, y: h, w };
    }
    return null;
  }
  #isi(i, j) {
    const q = (k) => acakTitik(i * 1.7 + k * 13.1, j * 2.3 + k * 7.7);
    const hewan = [];
    const acara = [];
    const kawanan = (n) => {
      if (q(n) > 0.8 * this.padat) return;
      const p = this.#cari(i, j, 40 + n, 1.4, (w) => w !== 'dangkal');
      if (!p) return;
      const laut = p.w === 'laut';
      if (laut && q(n + 1) > 0.42) return;
      const daftar = laut ? (q(n + 2) < 0.86 ? ['lumba'] : ['paus']) : HUNI[p.w];
      if (laut && !this.#dalam(p, SATWA[daftar[0]].putar + 9)) return;
      this.#kawanan(hewan, daftar[floor(q(n + 3) * daftar.length)], p, q(n + 4), i * 31 + j * 17 + n);
    };
    kawanan(1);
    kawanan(11);
    // terumbu: ikan dan pari di laut yang tidak terlalu dalam
    const t = q(21) < 0.7 && this.#cari(i, j, 70, 1, (w) => w === 'laut');
    if (t) {
      this.#kawanan(hewan, 'ikan', t, q(22), i * 7 + j);
      if (q(23) < 0.3) this.#kawanan(hewan, 'pari', t, q(24), i + j * 9);
      acara.push({ ...t, jenis: 'karang', orang: [], benda: Array.from({ length: 6 }, (_, k) => { const [u, v] = [(q(30 + k) - 0.5) * 16, (q(40 + k) - 0.5) * 16]; return { j: 'karang', x: u, z: v, y: this.peta.tanah(t.x + u, t.z + v) - t.y, a: k * 1.9, s: 0.8 + q(50 + k) }; }), a: 0 });
    }
    // perahu layar berkeliling di laut lepas
    if (t && q(26) < 0.3 && this.#dalam(t, 40)) acara.push({ ...t, y: 0, a: 0, jenis: 'layar', fase: q(27) * 9, orang: [], benda: [{ j: 'perahu', x: 0, z: 0, y: 0, a: 0, gerak: 'layar', w: q(28) }] });
    for (const n of [60, 70, 80, 90]) {
      if (q(n) > (n > 70 ? 0.8 : 0.62) * this.padat) continue;
      const daftar = (w) => KEGIATAN[w];
      const p = this.#cari(i, j, n, 2.4, (w) => daftar(w) && (n < 80 || w === 'pantai' || w === 'dangkal')); // dua tempat tambahan khusus pantai
      if (!p) continue;
      if (p.w === 'dangkal' && !Array.from({ length: 8 }, (_, k) => k * 0.785).every((b) => this.peta.tanah(p.x + sin(b) * 5.8, p.z + cos(b) * 5.8) < -0.7)) continue;
      const jenis = daftar(p.w)[floor(q(n + 1) * daftar(p.w).length)];
      if (p.w !== 'dangkal' && LAHAN[jenis] > 2.6 && !this.lega(p.x, p.z, LAHAN[jenis])) continue;
      if (acara.some((a) => !['karang', 'layar'].includes(a.jenis) && hypot(a.x - p.x, a.z - p.z) < 14)) continue;
      const s = SUSUNAN[jenis];
      const a = q(n + 2) * PI * 2;
      const putar = (o) => ({ ...o, x: (o.x ?? 0) * cos(a) + (o.z ?? 0) * sin(a), z: (o.z ?? 0) * cos(a) - (o.x ?? 0) * sin(a), a: (o.a ?? 0) + a });
      const alas = (o) => (p.w === 'dangkal' || o.gerak ? 0 : this.peta.tanah(p.x + o.x, p.z + o.z) - p.y);
      acara.push({
        ...p, y: p.w === 'dangkal' ? 0 : p.y, jenis, a, fase: q(n + 3) * 9,
        orang: s.orang.map(putar).map((o, k) => ({ ...o, y: alas(o), k: floor(q(n + 4 + k) * 20), px: 0, pz: 0 })),
        benda: s.benda.map(putar).map((o) => ({ ...o, y: alas(o) })),
      });
    }
    return { hewan, acara };
  }
  #kawanan(isi, jenis, p, q, benih) {
    const J = SATWA[jenis];
    const [a, b] = J.kawan;
    const n = max(1, Math.round((a + q * (b - a)) * (jenis === 'ikan' || b < 3 ? 1 : 0.5 + this.padat / 2)));
    const kawan = { jenis, terbang: 0, x: p.x, z: p.z, y: p.y, benih };
    for (let i = 0; i < n; i++) {
      const s = i * 2.4 + benih;
      const j = i ? 0.8 + J.badan * 2.2 * Math.sqrt(i) + acakTitik(benih, i) : 0;
      let [x, z] = J.badan ? [p.x + sin(s) * j, p.z + cos(s) * j] : [p.x, p.z];
      if (J.badan && !this.#injak(x, z, J.badan)) [x, z] = [p.x, p.z];
      isi.push({ jenis, J, kawan, i, x, z, y: J.badan ? this.peta.tanah(x, z) : p.y, a: s, rx: x, rz: z, v: 0, diam: acakTitik(benih + i, 3) * 5, langkah: i * 1.3, kuat: 0, tunduk: 0, dongak: 0, guling: 0, s: (J.skala ?? 1) * (0.88 + acakTitik(i, benih) * 0.24), f: 0 });
    }
  }
  /** Sel di sekitar pemain dimuat satu per langkah; yang jauh dibuang. */
  muat(x, z, semua = false) {
    const R = this.jauh + SEL * 0.7;
    let dekat = null;
    for (let i = floor((x - R) / SEL); i <= floor((x + R) / SEL); i++)
      for (let j = floor((z - R) / SEL); j <= floor((z + R) / SEL); j++) {
        const d = hypot((i + 0.5) * SEL - x, (j + 0.5) * SEL - z);
        const id = `${i},${j}`;
        if (d > R || this.sel.has(id)) continue;
        if (semua) this.sel.set(id, { i, j, ...this.#isi(i, j) });
        else if (!dekat || d < dekat.d) dekat = { d, i, j, id };
      }
    if (dekat) this.sel.set(dekat.id, { i: dekat.i, j: dekat.j, ...this.#isi(dekat.i, dekat.j) });
    for (const [id, s] of this.sel) if (hypot((s.i + 0.5) * SEL - x, (s.j + 0.5) * SEL - z) > R + SEL) this.sel.delete(id);
  }
  /** k = pemain { x, y, z, v, r }. Mengembalikan jenis hewan yang sedang dekat, atau null. */
  langkah(dt, T, k) {
    this.muat(k.x, k.z);
    let kenal = null;
    let dekat = 13;
    for (const s of this.sel.values()) {
      for (const e of s.hewan) {
        const d = (e.d = hypot(e.x - k.x, e.z - k.z));
        if (d > this.jauh + 45) continue;
        const { medan } = e.J;
        if (medan === 'terbang') this.#terbang(e, T);
        else if (medan === 'laut' || medan === 'dasar') this.#laut(e, T);
        else if (medan === 'burung' && this.#burung(e, dt, k)) ;
        else this.#darat(e, dt, k, d);
        const batas = medan === 'laut' ? 42 : medan === 'terbang' ? 18 : 13;
        if ((d * 13) / batas < dekat && abs(e.y - k.y) < 16 && !(medan === 'dasar' && k.y > -1.5)) (dekat = (d * 13) / batas), (kenal = e.jenis);
      }
      for (const a of s.acara) if (hypot(a.x - k.x, a.z - k.z) < 26) this.#minggir(a, dt, k);
    }
    return kenal;
  }
  /** Warga melangkah ke samping saat kendaraan mendekat. */
  #minggir(a, dt, k) {
    const cepat = !k.kaki && abs(k.v) > 2 ? 6.5 : 0;
    for (const o of a.orang) {
      const [dx, dz] = [a.x + o.x + o.px - k.x, a.z + o.z + o.pz - k.z];
      const d = hypot(dx, dz) || 0.01;
      const aman = max(cepat, k.kaki ? 0.75 : (k.r ?? 1.5) + 1.2);
      if (d < aman && abs(a.y - k.y) < 3) (o.px += (dx / d) * (aman - d) * min(1, dt * 9)), (o.pz += (dz / d) * (aman - d) * min(1, dt * 9));
      else if (d > aman + 3) (o.px -= o.px * min(1, dt)), (o.pz -= o.pz * min(1, dt));
    }
  }
  #terbang(e, T) {
    const { J, kawan, i } = e;
    const w = J.laju / J.putar;
    const t = T * w + i * (J.putar < 4 ? 1.7 : 0.35) + kawan.benih;
    const r = J.putar * (0.75 + 0.25 * sin(t * 0.37 + i * 2)) + (i % 3) * 1.2;
    e.x = kawan.x + sin(t) * r;
    e.z = kawan.z + cos(t) * r;
    e.y = kawan.y + J.tinggi + sin(t * 1.7 + i * 2) * J.tinggi * 0.22 + (i % 3) * 0.4;
    e.a = t + PI / 2;
    e.guling = -0.25;
    e.langkah = T * (J.putar < 4 ? 17 : 8) + i;
    e.kuat = J.putar < 4 ? 1 : 0.45 + 0.55 * max(0, sin(T * 0.7 + i));
    e.f = 1;
  }
  #laut(e, T) {
    const { J, kawan, i, jenis } = e;
    const t = (T * J.laju) / J.putar + i * (jenis === 'ikan' ? 0.16 : 0.2) + kawan.benih;
    const r = J.putar + (i % 3) * (jenis === 'ikan' ? 0.55 : 1.8);
    e.x = kawan.x + sin(t) * r;
    e.z = kawan.z + cos(t) * r;
    e.a = t + PI / 2;
    e.f = 1;
    e.langkah = T * 6 + i;
    e.kuat = 1;
    if (jenis === 'lumba') {
      const p = T * 1.5 + i * 0.7; // melompat bergantian
      e.y = sin(p) * 2.3 - 0.7;
      e.dongak = -cos(p) * 0.75;
    } else if (jenis === 'paus') {
      e.y = -0.9 + sin(T * 0.25 + kawan.benih) * 0.8;
      e.dongak = -cos(T * 0.25 + kawan.benih) * 0.08;
    } else e.y = min(-1.6, max(kawan.y + 1 + (i % 4) * 0.5, -7 + (i % 4) * 0.5) + sin(T * 0.8 + i) * 0.25);
  }
  /** Kawanan burung: mengais di tanah; didekati, semuanya terbang berputar lalu turun lagi. */
  #burung(e, dt, k) {
    const { kawan: g, J, i } = e;
    if (!i) {
      g.terbang = max(0, g.terbang - dt);
      if (hypot(g.x - k.x, g.z - k.z) < J.kabur + min(7, abs(k.v)) && k.y < g.y + 9) g.terbang = 7.5;
    }
    e.f = min(1, max(0, e.f + dt * (g.terbang > 0.0 ? 1.1 : -0.55)));
    if (!e.f) return false;
    e.sudut = (e.sudut ?? i * 0.7 + g.benih) + dt * 0.95;
    const f = e.f * e.f * (3 - 2 * e.f);
    const r = 9 + (i % 4) * 1.6;
    const [x, z] = [g.x + sin(e.sudut) * r, g.z + cos(e.sudut) * r];
    e.x = e.rx + (x - e.rx) * f;
    e.z = e.rz + (z - e.rz) * f;
    e.y = this.peta.tanah(e.rx, e.rz) + f * (8.5 + (i % 3) * 1.1 + sin(e.sudut * 2.1) * 0.8);
    e.a = belok(e.a, e.sudut + PI / 2, dt * 5);
    e.guling = -0.3 * f;
    e.langkah += dt * 17;
    e.kuat = 1;
    e.tunduk = 0;
    e.terbang = true;
    return true;
  }
  #darat(e, dt, k, d) {
    const { J } = e;
    if (e.terbang) (e.terbang = false), (e.guling = 0), (e.v = 0), (e.ke = null), (e.diam = 1.5);
    const cepat = !k.kaki && abs(k.v) > 3;
    const takut = J.medan !== 'burung' && abs(k.y - e.y) < 5 && d < max(J.kabur ?? 0, cepat ? 11 + J.badan * 2 : 0);
    e.pikir = (e.pikir ?? 0) - dt;
    if (takut) {
      if (e.pikir <= 0) {
        // menjauh; bila buntu, cari arah lain di kiri dan kanan
        const lurus = atan2(e.x - k.x, e.z - k.z);
        const arah = [0, 0.7, -0.7, 1.3, -1.3].map((b) => lurus + b).find((a) => this.#injak(e.x + sin(a) * 4, e.z + cos(a) * 4, J.badan));
        e.ke = arah === undefined ? null : { x: e.x + sin(arah) * 9, z: e.z + cos(arah) * 9 };
        e.pikir = 0.35;
      }
      e.diam = 0;
    } else if (e.diam > 0) {
      e.diam -= dt;
      if (e.diam <= 0) {
        const [a, j] = [Math.random() * PI * 2, 2 + Math.random() * 7];
        const t = { x: e.rx + sin(a) * j, z: e.rz + cos(a) * j };
        if ([0.5, 1].every((f) => this.#injak(e.x + (t.x - e.x) * f, e.z + (t.z - e.z) * f, J.badan))) e.ke = t;
        else e.diam = 0.8;
      }
    }
    let tuju = 0;
    if (e.ke) {
      const j = hypot(e.ke.x - e.x, e.ke.z - e.z);
      if (j < 0.5) (e.ke = null), (e.diam = takut ? 0.1 : 2 + Math.random() * 6);
      else {
        tuju = takut ? J.lari : J.jalan;
        e.a = belok(e.a, atan2(e.ke.x - e.x, e.ke.z - e.z) + (J.miring ? PI / 2 : 0), dt * (takut ? 8 : 2.6));
      }
    } else if (!takut && e.diam <= 0) e.diam = 1 + Math.random() * 3;
    e.v += (tuju - e.v) * min(1, dt * 5);
    if (e.v > 0.02) {
      const a = e.a - (J.miring ? PI / 2 : 0);
      const [x, z] = [e.x + sin(a) * e.v * dt, e.z + cos(a) * e.v * dt];
      if (this.#injak(x, z, J.badan * 0.7)) (e.x = x), (e.z = z);
      else (e.ke = null), (e.v = 0), (e.diam = 0.4), (e.pikir = 0);
    }
    // tidak pernah bertumpuk dengan pemain: hewannya yang bergeser
    const [dx, dz] = [e.x - k.x, e.z - k.z];
    const jauh = hypot(dx, dz) || 0.01;
    const aman = J.badan + (k.r ?? 0.5) + 0.15;
    if (jauh < aman && abs(k.y - e.y) < 2.5) (e.x = k.x + (dx / jauh) * aman), (e.z = k.z + (dz / jauh) * aman);
    e.langkah += e.v * J.ayun * dt;
    e.kuat = min(1, e.v / J.jalan);
    const h = this.peta.tanah(e.x, e.z);
    e.y = h + (J.lompat && e.v > 0.2 ? abs(sin(e.langkah)) * J.lompat : 0);
    const l = 0.4 + J.badan;
    e.dongak += (Math.atan((h - this.peta.tanah(e.x + sin(e.a) * l, e.z + cos(e.a) * l)) / l) - e.dongak) * min(1, dt * 6);
    e.guling = J.goyang ? sin(e.langkah) * J.goyang * e.kuat : 0;
    e.tunduk += ((e.v < 0.1 && d > 6 && sin(e.langkah * 3 + e.diam * 0.9 + e.i) > -0.2 ? 1 : 0) - e.tunduk) * min(1, dt * 2);
  }
}
