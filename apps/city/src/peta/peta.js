/**
 * Bentuk pulau: tinggi tanah, jalan, jembatan, dan pencari rute. Tanpa Three.js, jadi dipakai bersama oleh dunia 3D,
 * fisika kendaraan, GPS, peta guru, siswa simulasi, dan tes.
 */
import { campur, derau, halus } from '../../../ekspedisi/src/dunia/derau.js';
import { BUNDARAN, DANAU, DARATAN, JENIS, LEBAR, PANJANG, PULAU, PUNCAK, RUAS, SIMPANG, SUNGAI, TEBING, X0, Z0, zonaDi } from './zona.js';

const { min, max, hypot, abs, floor, atan2, sin, cos } = Math;
export const SEL = 6.25;
export const NX = LEBAR / SEL; // 600 petak
export const NZ = PANJANG / SEL; // 920 petak
const LANGKAH = 5; // jarak titik contoh jalan
// Permukaan yang digambar sedikit di atas tanah hitungan. Dipakai oleh gambar (dunia/tanah.js) dan pijakan (lapis), jadi kaki tidak tenggelam.
export const BUND = ['rn', 're', 'rs', 'rw'];
export const TROTOAR = { lebar: 4.4, tinggi: 0.17, ujung: 13 };
export const PELATARAN = [[-1220, 760, -790, 892], [-645, 732, -420, 862], [-1675, 720, -1600, 1064], [-52, 184, -20, 222]].map((r) => r.map((v) => Math.round(v / SEL) * SEL));
/** Aspal bertumpuk tipis per ruas supaya tidak berkedip; tengahnya sedikit cembung. */
export const tinggiAspal = (e) => 0.02 + (e.i % 5) * 0.012;
export const cembung = (e) => (e.melayang ? 0 : 0.05);
export const bertrotoar = (e) => !e.melayang && !['tanah', 'salju', 'landasan'].includes(e.jenis) && (e.tepi === 'gedung' || e.jenis === 'bulevar' || BUND.includes(e.a));
export const cakramSimpang = (s) => {
  const besar = max(...s.ruas.map((e) => (e.jenis === 'landasan' ? 15 : e.lebar)));
  return { r: BUND.includes(s.id) ? besar * 0.62 : s.ruas.length === 1 ? besar * 0.9 : besar * 0.72, tengah: 0.09, tepi: 0.04 };
};
export const LAUT = 0;

const bukit = (x, z) => (derau(x / 210 + 50, z / 210 + 50) - 0.5) * 2 + (derau(x / 82 + 9, z / 82 + 31) - 0.5) * 0.8;
const jarakRuas = (x, z, [ax, az], [bx, bz]) => {
  const [dx, dz] = [bx - ax, bz - az];
  const t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return hypot(x - ax - dx * t, z - az - dz * t);
};
const kotakJarak = (x, z, x0, z0, x1, z1) => hypot(max(x0 - x, 0, x - x1), max(z0 - z, 0, z - z1));

/** Jarak ke garis pantai (positif = daratan), dihitung sekali tiap 50 m lalu dihaluskan di antaranya. */
const KASAR = 50;
let pesisirNilai = null;
function siapkanPesisir() {
  const [m, n] = [LEBAR / KASAR + 1, PANJANG / KASAR + 1];
  const isi = new Float32Array(m * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < m; i++) {
      const [x, z] = [X0 + i * KASAR, Z0 + j * KASAR];
      let baik = -1e9;
      for (const p of DARATAN) {
        let [d, dalam] = [1e9, false];
        for (let k = 0, l = p.length - 1; k < p.length; l = k++) {
          d = min(d, jarakRuas(x, z, p[l], p[k]));
          if (p[k][1] > z !== p[l][1] > z && x < ((p[l][0] - p[k][0]) * (z - p[k][1])) / (p[l][1] - p[k][1]) + p[k][0]) dalam = !dalam;
        }
        baik = max(baik, dalam ? d : -d);
      }
      isi[j * m + i] = baik;
    }
  return { isi, m, n };
}
export function pesisir(x, z) {
  const { isi, m, n } = (pesisirNilai ??= siapkanPesisir());
  const u = max(0, min(m - 1.001, (x - X0) / KASAR));
  const v = max(0, min(n - 1.001, (z - Z0) / KASAR));
  const [i, j] = [floor(u), floor(v)];
  const c = j * m + i;
  return campur(campur(isi[c], isi[c + 1], u - i), campur(isi[c + m], isi[c + m + 1], u - i), v - j);
}

/** Tanah asli sebelum jalan diratakan. */
export function dasar(x, z) {
  let garis = pesisir(x, z);
  let h = -14;
  if (garis > -160) {
    garis += (derau(x / 60 + 7, z / 60 + 3) - 0.5) * 44;
    h = campur(-14, 6.5, halus(-46, 60, garis));
    h = campur(h, 3.2, halus(70, 10, abs(garis - 22)) * 0.5); // pasir landai
    const kasar = bukit(x, z);
    const kota = kotakJarak(x, z, -390, -350, 400, 350);
    const bandara = kotakJarak(x, z, -1680, 670, -270, 1150);
    const datar = min(halus(0, 260, kota), halus(0, 200, bandara), halus(0, 200, hypot(x - 320, z + 1220) - 300), halus(-40, 90, garis));
    if (h > 2) h += kasar * 10 * datar + 3 * datar;
    // hutan berbukit di barat, bukit rendah di utara
    const hutan = halus(700, 230, hypot((x + 1140) / 1.1, z + 1030));
    if (h > 2) h += hutan * (max(0, kasar + 0.35) * 26) * halus(20, 120, garis);
    if (h > 2) h += halus(-1500, -1900, z) * max(0, kasar + 0.3) * 22 * halus(30, 200, garis);
    // gunung bersalju
    const lereng = max(0, 1 - hypot(x - PUNCAK[0], z - PUNCAK[1]) / 640);
    h += lereng ** 1.55 * (205 + kasar * 46) * halus(0, 0.08, lereng) * halus(20, 90, garis);
    // dataran futuristik dan bukit observatorium
    h += halus(520, 330, hypot(x - 340, z + 1210)) * 9 * halus(10, 90, garis);
    h += halus(230, 20, hypot(x - 670, z + 1600)) * 46;
    // tebing air terjun
    h += halus(86, 26, hypot((x - TEBING[0]) / 1.5, z - TEBING[1])) * 40;
    // sungai dan danau
    let s = hypot(x - SUNGAI[0][0], z - SUNGAI[0][1]) - 44;
    for (let i = 1; i < SUNGAI.length; i++) s = min(s, jarakRuas(x, z, SUNGAI[i - 1], SUNGAI[i]) - 4 - min(8, i));
    for (const [a, b, r] of DANAU) s = min(s, hypot(x - a, z - b) - r);
    s += (derau(x / 24, z / 24) - 0.5) * 9;
    if (s < 90) h = min(h, campur(-3.6, max(h, 1), halus(3, 90, s) ** 1.25 + halus(-4, 12, s) * 0.16));
  }
  // pulau-pulau
  for (const [px, pz, r] of PULAU) {
    if (abs(x - px) > r + 60 || abs(z - pz) > r + 60) continue;
    const d = hypot(x - px, z - pz) + (derau(x / 45 + px, z / 45) - 0.5) * 34;
    h = max(h, campur(-14, 6, halus(r + 26, r - 46, d)) + halus(r * 0.7, 0, d) * (5 + bukit(x, z) * 4));
  }
  return h;
}

/** Titik-titik lengkung halus melewati semua titik kendali, berjarak sama. */
function lengkungkan(kendali, langkah) {
  const p = [kendali[0], ...kendali, kendali.at(-1)];
  const kasar = [];
  for (let i = 1; i < p.length - 2; i++)
    for (let k = 0; k < 24; k++) {
      const t = k / 24;
      kasar.push([0, 1].map((c) => 0.5 * (2 * p[i][c] + (p[i + 1][c] - p[i - 1][c]) * t + (2 * p[i - 1][c] - 5 * p[i][c] + 4 * p[i + 1][c] - p[i + 2][c]) * t * t + (3 * p[i][c] - p[i - 1][c] - 3 * p[i + 1][c] + p[i + 2][c]) * t ** 3)));
    }
  kasar.push(kendali.at(-1));
  let total = 0;
  const s = [0];
  for (let i = 1; i < kasar.length; i++) s.push((total += hypot(kasar[i][0] - kasar[i - 1][0], kasar[i][1] - kasar[i - 1][1])));
  const n = max(2, Math.round(total / langkah));
  const isi = [];
  for (let i = 0, j = 0; i <= n; i++) {
    const d = (total * i) / n;
    while (j < s.length - 2 && s[j + 1] < d) j++;
    const t = (d - s[j]) / (s[j + 1] - s[j] || 1);
    isi.push([campur(kasar[j][0], kasar[j + 1][0], t), campur(kasar[j][1], kasar[j + 1][1], t)]);
  }
  return { isi, total };
}

class Peta {
  constructor() {
    this.#susunJalan();
    this.#susunTanah();
  }
  #susunJalan() {
    this.simpang = {};
    for (const [id, [x, z, h]] of Object.entries(SIMPANG)) {
      let r = 0;
      for (let i = 0; i < 9; i++) r += dasar(x + ((i % 3) - 1) * 14, z + (floor(i / 3) - 1) * 14) / 9;
      this.simpang[id] = { id, x, z, y: h ?? max(3.4, r), ruas: [] };
    }
    this.ruas = RUAS.map(([a, b, jenis, antara = [], o = {}], i) => {
      const [A, B] = [this.simpang[a], this.simpang[b]];
      const { isi, total } = lengkungkan([[A.x, A.z], ...antara, [B.x, B.z]], LANGKAH);
      const n = isi.length - 1;
      const melayang = jenis === 'jembatan' || jenis === 'layang' || jenis === 'kayu';
      let y;
      if (jenis === 'layang') y = isi.map((_, k) => campur(A.y, B.y, k / n) + o.naik * halus(0, 135, min(k, n - k) * (total / n)));
      else if (melayang) y = isi.map((_, k) => campur(A.y, B.y, halus(0, 1, k / n)) + o.naik * max(0, sin((Math.PI * k) / n)) ** 1.3);
      else if (o.rata) y = isi.map((_, k) => campur(A.y, B.y, k / n));
      else {
        const asli = isi.map(([x, z]) => max(3.2, dasar(x, z)));
        const L = 10;
        const lurus = jenis === 'salju' ? 0.6 : 0.25;
        y = asli.map((_, k) => {
          let [j, w] = [0, 0];
          for (let q = -L; q <= L; q++) (j += asli[max(0, min(n, k + q))]), w++;
          return campur(j / w, campur(A.y, B.y, k / n), lurus);
        });
        // ujungnya menempel ke simpang, lalu tanjakan dibatasi supaya mobil kecil tetap kuat
        const e = min(60, total / 2.2);
        const [da, db] = [A.y - y[0], B.y - y[n]];
        y = y.map((v, k) => v + da * halus(e, 0, (k * total) / n) + db * halus(e, 0, ((n - k) * total) / n));
        const curam = (max(0.16, (abs(A.y - B.y) / total) * 1.15) * total) / n;
        const batas = (k, dari) => (y[k] = max(y[dari] - curam, min(y[dari] + curam, y[k])));
        for (let u = 0; u < 12; u++) {
          for (let k = 1; k < n; k++) batas(k, k - 1);
          for (let k = n - 1; k > 0; k--) batas(k, k + 1);
        }
      }
      const e = { i, a, b, jenis, lebar: JENIS[jenis].lebar, kesat: JENIS[jenis].kesat, total, n, langkah: total / n, x: isi.map((p) => p[0]), z: isi.map((p) => p[1]), y, melayang, tepi: o.tepi };
      // arah tiap titik (0 = ke +z)
      e.arah = isi.map((_, k) => atan2(e.x[min(n, k + 1)] - e.x[max(0, k - 1)], e.z[min(n, k + 1)] - e.z[max(0, k - 1)]));
      A.ruas.push(e);
      B.ruas.push(e);
      return e;
    });
    // petak pencarian jalan terdekat
    this.kotak = new Map();
    for (const e of this.ruas)
      for (let k = 0; k < e.n; k++) {
        const j = e.lebar / 2 + 26;
        for (let i = floor((min(e.x[k], e.x[k + 1]) - j) / 50); i <= floor((max(e.x[k], e.x[k + 1]) + j) / 50); i++)
          for (let l = floor((min(e.z[k], e.z[k + 1]) - j) / 50); l <= floor((max(e.z[k], e.z[k + 1]) + j) / 50); l++) {
            const q = i * 1000 + l;
            if (!this.kotak.has(q)) this.kotak.set(q, []);
            this.kotak.get(q).push(e, k);
          }
      }
  }
  #susunTanah() {
    const M = NX + 1;
    const L = NZ + 1;
    const h = (this.h = new Float32Array(M * L));
    for (let j = 0; j < L; j++) for (let i = 0; i < M; i++) h[j * M + i] = dasar(i * SEL + X0, j * SEL + Z0);
    const [dekat, tuju] = [new Float32Array(M * L).fill(1e9), new Float32Array(M * L)];
    const atap = new Float32Array(M * L).fill(1e9); // di bawah jembatan tanah harus lebih rendah
    for (const e of this.ruas)
      for (let k = 0; k < e.n; k++) {
        const j = e.lebar / 2 + 44;
        const [ax, az, bx, bz] = [e.x[k], e.z[k], e.x[k + 1], e.z[k + 1]];
        const [dx, dz] = [bx - ax, bz - az];
        const q = dx * dx + dz * dz;
        for (let l = max(0, floor((min(az, bz) - j - Z0) / SEL)); l <= min(NZ, (max(az, bz) + j - Z0) / SEL); l++)
          for (let i = max(0, floor((min(ax, bx) - j - X0) / SEL)); i <= min(NX, (max(ax, bx) + j - X0) / SEL); i++) {
            const [x, z] = [i * SEL + X0, l * SEL + Z0];
            const t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / q));
            const d = max(0, hypot(x - ax - dx * t, z - az - dz * t) - e.lebar / 2);
            const y = campur(e.y[k], e.y[k + 1], t);
            const c = l * M + i;
            if (e.melayang) {
              const ujung = min(k + t, e.n - k - t) * e.langkah;
              if (d < 9) atap[c] = min(atap[c], y - 0.35 - min(1.6, ujung * 0.06));
            } else if (d < dekat[c] - 0.01) (dekat[c] = d), (tuju[c] = y - 0.3);
          }
      }
    for (let c = 0; c < h.length; c++) {
      if (dekat[c] < 1e8) h[c] = campur(tuju[c], h[c], halus(9, 42, dekat[c]));
      if (h[c] > atap[c]) h[c] = atap[c];
    }
    // sisa tanah yang masih menembus aspal di lereng ditekan turun
    for (let u = 0; u < 3; u++)
      for (const e of this.ruas)
        for (let k = 0; !e.melayang && k <= e.n; k++)
          for (const l of [-0.5, -0.25, 0, 0.25, 0.5]) {
            const [x, z] = [e.x[k] + cos(e.arah[k]) * l * e.lebar, e.z[k] - sin(e.arah[k]) * l * e.lebar];
            const lebih = this.tanah(x, z) - e.y[k] + 0.12;
            if (lebih <= 0) continue;
            const c = floor((z - Z0) / SEL) * M + floor((x - X0) / SEL);
            for (const q of [c, c + 1, c + M, c + M + 1]) h[q] -= lebih;
          }
    // pulau di tengah bundaran sedikit menonjol
    for (let z = -50; z <= 50; z += SEL)
      for (let x = -50; x <= 50; x += SEL) if (hypot(x, z) < BUNDARAN - 14) h[((z - Z0) / SEL) * M + (x - X0) / SEL] += 0.5;
  }
  /** Tinggi tanah; segitiganya sama persis dengan yang digambar. */
  tanah(x, z) {
    const u = max(0, min(NX - 0.001, (x - X0) / SEL));
    const v = max(0, min(NZ - 0.001, (z - Z0) / SEL));
    const [i, j] = [floor(u), floor(v)];
    const [a, b] = [u - i, v - j];
    const M = NX + 1;
    const c = j * M + i;
    const [h00, h10, h01, h11] = [this.h[c], this.h[c + 1], this.h[c + M], this.h[c + M + 1]];
    return a + b <= 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
  }
  /**
   * Jalan terdekat dalam `jauh` meter dari tepinya: { e, k, t, d (dari sumbu), l (geseran), y, s }. y membatasi: jalan layang yang
   * berada di atas kepala tidak dihitung.
   */
  jalanDi(x, z, y = 1e9, jauh = 0, hasil = {}) {
    const isi = this.kotak.get(floor(x / 50) * 1000 + floor(z / 50));
    let baik = 1e9;
    hasil.e = null;
    if (!isi) return null;
    for (let q = 0; q < isi.length; q += 2) {
      const e = isi[q];
      const k = isi[q + 1];
      const [ax, az] = [e.x[k], e.z[k]];
      const [dx, dz] = [e.x[k + 1] - ax, e.z[k + 1] - az];
      const p = dx * dx + dz * dz;
      const t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / p));
      const [ex, ez] = [x - ax - dx * t, z - az - dz * t];
      const d = hypot(ex, ez);
      if (d - e.lebar / 2 > jauh) continue;
      const h = e.y[k] + (e.y[k + 1] - e.y[k]) * t;
      if (h > y + 1.4) continue;
      // di bawah jembatan yang tinggi: yang paling dekat dengan kaki yang dipilih
      const nilai = d - e.lebar / 2 + (y < 1e8 ? min(60, abs(h - y)) * 2 : 0);
      if (nilai < baik) {
        baik = nilai;
        Object.assign(hasil, { e, k, t, d, l: (ex * dz - ez * dx) / Math.sqrt(p), y: h, s: (k + t) * e.langkah });
      }
    }
    return hasil.e ? hasil : null;
  }
  /** Permukaan tempat berpijak di bawah ketinggian y. */
  lantai(x, z, y = 1e9, hasil = {}) {
    const t = this.tanah(x, z);
    const j = this.jalanDi(x, z, y, 0, this.sementara ??= {});
    hasil.jalan = j && j.y > t - 0.6 ? j.e : null;
    hasil.y = hasil.jalan ? j.y : t;
    hasil.air = !hasil.jalan && t < LAUT - 0.35;
    return hasil;
  }
  /** Tinggi permukaan yang terlihat (aspal, trotoar, simpang, pelataran) di sekitar kaki, atau -1e9 bila tidak ada. */
  lapis(x, z, y) {
    let h = -1e9;
    const coba = (t) => t > h && t < y + 0.7 && (h = t);
    const isi = this.kotak.get(floor(x / 50) * 1000 + floor(z / 50));
    for (let q = 0; isi && q < isi.length; q += 2) {
      const [e, k] = [isi[q], isi[q + 1]];
      const [ax, az] = [e.x[k], e.z[k]];
      const [dx, dz] = [e.x[k + 1] - ax, e.z[k + 1] - az];
      const p = dx * dx + dz * dz;
      const t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / p));
      const [ex, ez] = [x - ax - dx * t, z - az - dz * t];
      const d = hypot(ex, ez);
      const L = e.lebar / 2;
      if (d > L + TROTOAR.lebar) continue;
      const alas = e.y[k] + (e.y[k + 1] - e.y[k]) * t;
      if (d <= L) coba(alas + tinggiAspal(e) + cembung(e) * (1 - d / L));
      else if (bertrotoar(e)) {
        const bundar = BUND.includes(e.a);
        if (bundar ? ex * dz - ez * dx > 0 : min(k * e.langkah, e.total - (k + 1) * e.langkah) >= TROTOAR.ujung) coba(alas + TROTOAR.tinggi);
      }
    }
    for (const s of (this.cakram ??= Object.values(this.simpang).filter((s) => s.ruas.length).map((s) => ({ x: s.x, y: s.y, z: s.z, ...cakramSimpang(s) })))) {
      if (abs(s.x - x) > s.r || abs(s.z - z) > s.r) continue;
      const d = hypot(s.x - x, s.z - z) / s.r;
      if (d <= 1) coba(s.y + campur(s.tengah, s.tepi, d));
    }
    if (PELATARAN.some(([a, b, c, d]) => x > a && x < c && z > b && z < d)) coba(this.tanah(x, z) + 0.1);
    return h;
  }
  /** Titik di ruas pada jarak s dari ujung a, digeser l ke kiri. */
  titik(e, s, l = 0) {
    const q = max(0, min(e.n - 1e-6, s / e.langkah));
    const k = floor(q);
    const t = q - k;
    const a = e.arah[k] + atan2(sin(e.arah[k + 1] - e.arah[k]), cos(e.arah[k + 1] - e.arah[k])) * t;
    return { x: campur(e.x[k], e.x[k + 1], t) + cos(a) * l, y: campur(e.y[k], e.y[k + 1], t), z: campur(e.z[k], e.z[k + 1], t) - sin(a) * l, a };
  }
  ruasAntara(a, b) {
    return this.simpang[a].ruas.find((e) => e.a === b || e.b === b);
  }
  /** Titik jalan terdekat dari mana pun (juga dari laut atau udara). */
  jalanTerdekat(x, z, darat = false) {
    let [baik, hasil] = [1e18, null];
    for (const e of this.ruas) {
      if (darat && e.melayang) continue;
      for (let k = 0; k <= e.n; k += 2) {
        const d = (e.x[k] - x) ** 2 + (e.z[k] - z) ** 2;
        if (d < baik) (baik = d), (hasil = { e, s: k * e.langkah });
      }
    }
    return { ...hasil, d: Math.sqrt(baik) };
  }
  /** Rute terpendek lewat jalan: { titik: [[x, y, z], …], jarak }. */
  rute(ax, az, bx, bz, ay = 1e9) {
    const dekat = this.jalanDi(ax, az, ay, 12, {});
    const A = dekat ? { e: dekat.e, s: dekat.s } : this.jalanTerdekat(ax, az);
    const B = this.jalanTerdekat(bx, bz);
    const potong = (e, dari, ke) => {
      const p = [];
      const n = max(1, Math.ceil(abs(ke - dari) / 8));
      for (let i = 0; i <= n; i++) {
        const q = this.titik(e, campur(dari, ke, i / n));
        p.push([q.x, q.y, q.z]);
      }
      return p;
    };
    if (A.e === B.e) return this.#jadi(potong(A.e, A.s, B.s));
    const jarak = { [A.e.a]: A.s, [A.e.b]: A.e.total - A.s };
    const lewat = {};
    const buka = new Set([A.e.a, A.e.b]);
    const selesai = new Set();
    while (buka.size) {
      let kini = null;
      for (const id of buka) if (kini === null || jarak[id] < jarak[kini]) kini = id;
      buka.delete(kini);
      selesai.add(kini);
      if (selesai.has(B.e.a) && selesai.has(B.e.b)) break;
      for (const e of this.simpang[kini].ruas) {
        const lain = e.a === kini ? e.b : e.a;
        const d = jarak[kini] + e.total;
        if (d < (jarak[lain] ?? 1e9)) (jarak[lain] = d), (lewat[lain] = { e, dari: kini }), buka.add(lain);
      }
    }
    const lewatA = (jarak[B.e.a] ?? 1e9) + B.s < (jarak[B.e.b] ?? 1e9) + B.e.total - B.s;
    let id = lewatA ? B.e.a : B.e.b;
    const bagian = [potong(B.e, lewatA ? 0 : B.e.total, B.s)];
    while (lewat[id]) {
      const { e, dari } = lewat[id];
      bagian.unshift(potong(e, e.a === dari ? 0 : e.total, e.a === dari ? e.total : 0));
      id = dari;
    }
    bagian.unshift(potong(A.e, A.s, id === A.e.a ? 0 : A.e.total));
    return this.#jadi(bagian.flat());
  }
  #jadi(titik) {
    const p = titik.filter((q, i) => !i || hypot(q[0] - titik[i - 1][0], q[2] - titik[i - 1][2]) > 0.5);
    const jauh = [0];
    for (let i = 1; i < p.length; i++) jauh.push(jauh[i - 1] + hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2]));
    return { titik: p, jauh, jarak: jauh.at(-1) };
  }
  zona(x, z) {
    return zonaDi(x, z);
  }
}
let satu = null;
export const peta = () => (satu ??= new Peta());
