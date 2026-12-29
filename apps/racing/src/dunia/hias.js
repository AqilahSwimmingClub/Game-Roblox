/** Hiasan khas tiap arena. Semua benda berulang memakai InstancedMesh yang dipotong per bagian lintasan. */
import * as THREE from 'three';
import { acakBenih } from '../../../ekspedisi/src/aturan.js';
import { TEPI } from '../balap/fisika.js';
import { BAHAN, b, bahanGedung, bola, gabung, gumpal, helai, kotak, kotakHalus, tabung, taruh } from './bahan.js';

const { PI, sin, cos, atan2, hypot, max, min } = Math;
const C = (x) => new THREE.Color(x);
const BAGI = 9;
const o = new THREE.Object3D();
const kerucut = (r, t, n = 8) => new THREE.ConeGeometry(r, t, n);
const cincin = (r, k, a = 6, n = 24, busur = PI * 2) => new THREE.TorusGeometry(r, k, a, n, busur);

// ---------- tanaman dan batu ----------
const batang = (tinggi, r, warna, lengkung = 0.2, ruas = 5) => Array.from({ length: ruas }, (_, i) => b(tabung(r * (1 - (i + 1) / ruas * 0.45), r * (1 - i / ruas * 0.45), tinggi / ruas + 0.1, 7), i % 2 ? warna : C(warna).multiplyScalar(0.84), 'kayu', { p: [lengkung * (i / ruas) ** 2 * tinggi * 0.5, (i + 0.5) * (tinggi / ruas), 0], r: [0, 0, -lengkung * (i / ruas)] }));
const palem = (hijau = '#3f9b3a', t = 8) => {
  const x = 0.2 * 0.64 * t * 0.5;
  return gabung(batang(t, 0.3, '#9a7a52'), ...Array.from({ length: 11 }, (_, i) => b(helai(4, 0.55, 0.75, 5), (_x) => C(hijau).multiplyScalar(0.72 + 0.5 * min(1, hypot(_x) / 4)), 'daun', { p: [x, t, 0], r: [0, (i / 11) * PI * 2, 0.12 * (i % 3)] })), ...[0, 1, 2].map((i) => b(bola(0.24, 7, 6), '#5e3d20', 'kayu', { p: [x + cos(i * 2.1) * 0.35, t - 0.35, sin(i * 2.1) * 0.35] })));
};
const pohon = (daun, { t = 6, r = 2.4, n = 5, kayu = '#6b4a30', benih = 1 } = {}) => gabung(b(tabung(0.22, 0.42, t, 7), kayu, 'kayu', { p: [0, t / 2, 0] }), ...Array.from({ length: n }, (_, i) => {
  const a = i * 2.4 + benih;
  const j = i ? r * 0.62 : 0;
  const g = gumpal(r * (i ? 0.72 : 1), 2, 0.75, benih + i * 3);
  return b(g, (_x, y) => C(daun[i % daun.length]).multiplyScalar(0.62 + 0.5 * min(1, max(0, (y - t * 0.75) / (r * 1.8)))), 'daun', { p: [cos(a) * j, t + (i % 3) * r * 0.32, sin(a) * j] });
}));
const cemara = (hijau, salju = false) => gabung(b(tabung(0.18, 0.3, 1.6, 6), '#5b4030', 'kayu', { p: [0, 0.8, 0] }), ...[0, 1, 2, 3].map((i) => b(kerucut(2.1 - i * 0.45, 2.3, 9), salju ? (_x, y, _z, ny) => (ny > 0.32 && (y * 7) % 1 > 0.25 ? C('#f2f8fd') : C(hijau)) : hijau, 'daun', { p: [0, 2 + i * 1.45, 0], r: [0, i, 0] })), ...(salju ? [0, 1, 2, 3].map((i) => b(kerucut(1.5 - i * 0.34, 0.9, 9), '#f6fafd', 'daun', { p: [0, 2.85 + i * 1.45, 0], r: [0, i, 0] })) : []));
const semak = (w, r = 0.9) => gabung(...[0, 1, 2].map((i) => b(gumpal(r * (1 - i * 0.18), 1, 0.7, i * 5), C(w).multiplyScalar(0.8 + i * 0.14), 'daun', { p: [cos(i * 2.2) * r * 0.6, r * 0.45, sin(i * 2.2) * r * 0.6] })));
const rumput = (w, t = 0.9) => gabung(...Array.from({ length: 7 }, (_, i) => b(helai(t, 0.06, 0.25, 3), w, 'daun', { r: [0, i * 0.9, 1.05 + (i % 3) * 0.12] })));
const batu = (w, r = 1.4, kasar = 0.95) => b(gumpal(r, 1, 0.9, 3), (_x, y) => C(w).multiplyScalar(0.72 + 0.42 * min(1, max(0, y / r + 0.4))), [0, kasar, 0], { s: [1, 0.72, 1.15] });
const kristal = (w, t = 3) => gabung(...[0, 1, 2, 3, 4].map((i) => b(new THREE.OctahedronGeometry(0.6, 0), C(w[i % w.length]), 'es', { p: [cos(i * 1.4) * 0.8 * (i ? 1 : 0), t * 0.3 * (i ? 0.7 : 1), sin(i * 1.4) * 0.8 * (i ? 1 : 0)], r: [0.35 * sin(i * 3), i, 0.35 * cos(i * 2) * (i ? 1 : 0)], s: [0.8, t * (i ? 0.55 : 0.9), 0.8] })));

// ---------- bangunan ----------
const atap = (l, t, p) => new THREE.CylinderGeometry(0.001, 1, 1, 4, 1).rotateY(PI / 4).scale(l * 0.72, t, p * 0.72);
const gubuk = (dinding, genteng) => gabung(b(kotakHalus(4.4, 2.6, 3.6, 0.1), dinding, 'kayu', { p: [0, 1.9, 0] }), b(kotak(5, 0.2, 4.2), '#6a4a2c', 'kayu', { p: [0, 0.6, 0] }), ...[-2, 2].flatMap((x) => [-1.6, 1.6].map((z) => b(tabung(0.14, 0.14, 2, 6), '#5d4027', 'kayu', { p: [x, -0.2, z] }))), b(atap(6.6, 2.4, 5.6), genteng, 'daun', { p: [0, 4.3, 0] }), b(kotak(1, 1.7, 0.1), '#4a321e', 'kayu', { p: [0, 1.55, 1.82] }), ...[-1.4, 1.4].map((x) => b(kotak(0.8, 0.8, 0.1), '#ffd98a', 'redup', { p: [x, 2, 1.82] })));
const pilar = (w, patah = false) => gabung(b(kotakHalus(2, 0.6, 2, 0.08), w, 'batu', { p: [0, 0.3, 0] }), ...Array.from({ length: patah ? 3 : 5 }, (_, i) => b(tabung(0.7, 0.76, 1.6, 12), C(w).multiplyScalar(i % 2 ? 0.88 : 1), 'batu', { p: [patah && i === 2 ? 0.2 : 0, 1.4 + i * 1.6, 0], r: [0, 0, patah && i === 2 ? 0.16 : 0] })), patah ? null : b(kotakHalus(2.1, 0.6, 2.1, 0.08), w, 'batu', { p: [0, 8.9, 0] }));
const lampuJalan = (w, tiang = '#3b4252', t = 7) => gabung(b(tabung(0.09, 0.15, t, 7), tiang, 'baja', { p: [0, t / 2, 0] }), b(kotakHalus(0.14, 0.14, 2.4, 0.04), tiang, 'baja', { p: [0, t, 1.1] }), b(kotakHalus(0.42, 0.14, 1, 0.05), w, 'pijar', { p: [0, t - 0.1, 2.1] }));
const lampion = (w) => gabung(b(bola(0.62, 14, 10), w, [0, 0.6, 0.85], { s: [1, 0.86, 1] }), ...[-0.5, 0.5].map((y) => b(tabung(0.24, 0.24, 0.12, 10), '#d9a441', 'krom', { p: [0, y, 0] })), b(kerucut(0.1, 0.6, 6), '#ffcf5a', 'kain', { p: [0, -0.85, 0], r: [PI, 0, 0] }));
const kontainer = (w) => gabung(b(kotak(2.5, 2.6, 6.1), w, [0.35, 0.5, 0]), ...Array.from({ length: 12 }, (_, i) => [-1, 1].map((s) => b(kotak(0.07, 2.3, 0.22), C(w).multiplyScalar(0.78), [0.35, 0.5, 0], { p: [s * 1.27, 0, -2.75 + i * 0.5] }))), ...[-1, 1].map((s) => b(kotak(0.08, 2.3, 0.05), '#c9ced6', 'krom', { p: [s * 0.4, 0, 3.08] })));
const derek = (w) => {
  const k = (x, y, z, p, q, r, wr = w) => b(kotak(x, y, z), wr, [0.4, 0.45, 0], { p: [p, q, r] });
  return gabung(...[-7, 7].flatMap((x) => [-6, 6].map((z) => k(1.3, 30, 1.3, x, 15, z))), k(15.4, 1.3, 1.1, 0, 12, -6), k(15.4, 1.3, 1.1, 0, 12, 6), k(1.1, 1.3, 13, -7, 22, 0), k(1.1, 1.3, 13, 7, 22, 0), k(2, 2.2, 62, 0, 31, 12), k(1.2, 14, 1.2, 0, 38, 0), ...[-1, 1].map((s) => b(tabung(0.12, 0.12, 33, 5), '#30343c', 'baja', { p: [0, 38, s > 0 ? 21 : -8], r: [s > 0 ? -1.13 : 1.0, 0, 0], s: [1, s > 0 ? 1 : 0.62, 1] })), k(3.4, 2.6, 3.4, 0, 28.6, 22, '#f4f6f8'), b(tabung(0.05, 0.05, 11, 4), '#22262e', 'baja', { p: [0, 22, 22] }), ...[-1, 1].map((s) => b(kotak(0.5, 0.5, 0.5), '#ff3a2a', 'pijar', { p: [0, 45, s] })));
};
const gapura = (l, isi) => gabung(...[-1, 1].map((s) => isi.tiang(s * l)), isi.palang(l));

// ---------- penempatan ----------
export function hiasi(K) {
  const { a, L, M, rinci, scene, animasi } = K;
  const acak = acakBenih(a.id.length * 977 + a.nama.length * 31);
  const r = (x, y) => x + (y - x) * acak();
  const layang = a.alam === 'layang';
  const t = {};
  /** Tebarkan n benda di sisi jalan. sisi: 0 = dua-duanya. dy = tambahan tinggi; hadap: menghadap jalan. */
  const tebar = (geo, n, { dari = TEPI + 3, sampai = 60, skala = [0.8, 1.3], bahan = BAHAN.serba, dy = 0, dalam = 0.15, hadap = false, warna, kering = true, bayang = true, regang, rapat = false, sisi = 0, putar } = {}) => {
    const isi = Array.from({ length: BAGI }, () => []);
    const jumlah = Math.round(n * (rapat ? 1 : rinci));
    for (let i = 0, coba = 0; i < jumlah && coba < jumlah * 6; coba++) {
      const d = acak() * L.panjang;
      const s = sisi || (acak() < 0.5 ? -1 : 1);
      const l = dari + (sampai - dari) * acak() ** 1.5;
      L.titik(d, s * l, 0, t);
      const [x, z] = [t.x, t.z];
      const dk = L.dekat(x, z, 3);
      if (dk.r < dari - 1) continue;
      const y = layang ? t.y : M.tinggi(x, z, dk);
      if (!layang && kering && a.cair && y < a.cair.y + 0.35) continue;
      const sk = r(...skala);
      isi[Math.floor((d / L.panjang) * BAGI)].push([x, y + (typeof dy === 'function' ? dy(acak, l) : dy) - dalam * sk, z, hadap ? t.a + (s > 0 ? PI / 2 : -PI / 2) : (putar ?? acak() * PI * 2), sk, regang?.(acak)]);
      i++;
    }
    pasang(geo, bahan, isi, warna, bayang);
  };
  const pasang = (geo, bahan, isi, warna, bayang = true) => {
    for (const daftar of isi) {
      if (!daftar.length) continue;
      const m = new THREE.InstancedMesh(geo, bahan, daftar.length);
      daftar.forEach(([x, y, z, ar, sk, rg], i) => {
        o.position.set(x, y, z);
        o.rotation.set(0, ar, 0);
        rg ? o.scale.set(sk * rg[0], sk * rg[1], sk * rg[2]) : o.scale.setScalar(sk);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
        if (warna) m.setColorAt(i, C(warna[Math.floor(acak() * warna.length)]).multiplyScalar(r(0.85, 1.12)));
      });
      m.computeBoundingSphere();
      m.castShadow = bayang && K.k.bayangan > 0;
      m.receiveShadow = true;
      scene.add(m);
    }
  };
  /** Satu benda besar di samping jalan pada pecahan putaran f. */
  const satu = (geo, f, l, { dy = 0, putar = 0, s = 1, bahan = BAHAN.serba, hadap = true } = {}) => {
    L.titik(f * L.panjang, l, 0, t);
    const m = new THREE.Mesh(geo, bahan);
    m.position.set(t.x, (layang ? t.y : M.tinggi(t.x, t.z)) + dy, t.z);
    m.rotation.y = (hadap ? t.a : 0) + putar;
    m.scale.setScalar(s);
    m.castShadow = true;
    scene.add(m);
    return m;
  };
  /** Gapura melintang di atas jalan. */
  const lintang = (geo, f, bahan = BAHAN.serba) => {
    L.titik(f * L.panjang, 0, 0, t);
    const m = new THREE.Mesh(geo, bahan);
    m.position.set(t.x, t.y, t.z);
    m.rotation.y = t.a;
    m.castShadow = true;
    scene.add(m);
    return m;
  };
  /** Pemandangan jauh melingkari arena. */
  const jauh = (geo, n, jari, { skala = [1, 1.6], bahan = BAHAN.serba, y = 0, regang } = {}) => {
    const [cx, cz] = [(M.x0 + M.x1) / 2, (M.z0 + M.z1) / 2];
    pasang(geo, bahan, [Array.from({ length: n }, (_, i) => {
      const s = (i / n) * PI * 2 + r(-0.1, 0.1);
      const j = jari * r(0.9, 1.25);
      return [cx + cos(s) * j, y, cz + sin(s) * j, acak() * 6, r(...skala), regang?.(acak)];
    })], null, false);
  };
  const gunungJauh = (w1, w2, tinggi = 90, salju) => b(gumpal(100, 2, 0.8, 4), (x, y) => (salju && y > tinggi * 0.52 + sin(x * 0.2) * 5 ? C(salju) : C(w1).lerp(C(w2), min(1, max(0, y / tinggi)))), 'batu', { s: [1, tinggi / 100, 0.8] });
  const balon = (w) => gabung(b(bola(3.4, 18, 14), (x, _y, z) => C(w[Math.floor(((atan2(x, z) + PI) / (PI * 2)) * 10) % w.length]), 'kain', { p: [0, 7, 0], s: [1, 1.12, 1] }), b(kotakHalus(1.4, 1, 1.4, 0.1), '#8a5b34', 'kayu', { p: [0, 0.6, 0] }), ...[-0.6, 0.6].flatMap((x) => [-0.6, 0.6].map((z) => b(tabung(0.03, 0.03, 3.2, 4), '#4d3521', 'kayu', { p: [x * 1.5, 2.6, z * 1.5], r: [z * 0.4, 0, -x * 0.4] }))));
  const melayang = (geo, n, { tinggi = [14, 30], jarak = [24, 90], skala = [0.8, 1.4], naik = 1.2, bahan } = {}) => {
    for (let i = 0; i < n; i++) {
      const m = satu(geo, i / n + r(0, 0.6 / n), (i % 2 ? -1 : 1) * r(...jarak), { dy: r(...tinggi), s: r(...skala), putar: r(0, 6), bahan });
      const y = m.position.y;
      animasi.push((w) => ((m.position.y = y + sin(w * 0.5 + i) * naik), (m.rotation.y += 0.0008)));
    }
  };

  ({
    pantai() {
      tebar(palem(), 92, { dari: TEPI + 3.5, sampai: 48, bahan: BAHAN.daun, skala: [0.75, 1.25] });
      tebar(semak('#4fa544'), 120, { sampai: 40, bahan: BAHAN.daun });
      tebar(batu('#b9a689'), 50, { sampai: 70, skala: [0.4, 1.5] });
      tebar(gabung(b(tabung(0.05, 0.05, 2.6, 6), '#f5f0e2', 'kayu', { p: [0, 1.3, 0] }), b(kerucut(1.8, 0.75, 10), (x, _y, z) => C(Math.floor(((atan2(x, z) + PI) / (PI * 2)) * 10) % 2 ? '#ffffff' : '#ff5a52'), 'kain', { p: [0, 2.6, 0] }), b(kotakHalus(0.8, 0.16, 2, 0.05), '#38b6e8', 'kain', { p: [1.3, 0.35, 0], r: [0.12, 0, 0] })), 30, { dari: TEPI + 4, sampai: 28, skala: [0.95, 1.1] });
      tebar(gubuk('#e2c48f', '#b98a46'), 9, { dari: TEPI + 10, sampai: 34, hadap: true, skala: [1, 1.25], rapat: true });
      const perahu = gabung(b(new THREE.CapsuleGeometry(1.1, 5, 4, 12), '#f7f7f2', 'plastik', { r: [PI / 2, 0, 0], s: [1, 1, 0.55] }), b(tabung(0.08, 0.1, 8, 6), '#8d6540', 'kayu', { p: [0, 4, 0] }), b(new THREE.CircleGeometry(4.4, 3, 0, 1.25), '#ff6b4a', 'kain', { p: [0.1, 1.2, 0], r: [0, PI / 2, 0] }));
      const [cx, cz] = [(M.x0 + M.x1) / 2, (M.z0 + M.z1) / 2];
      for (let i = 0; i < 7; i++) {
        const m = new THREE.Mesh(perahu, BAHAN.dua);
        const s = i * 0.9 + 0.3;
        const j = r(240, 330);
        m.position.set(cx + cos(s) * j, a.cair.y, cz + sin(s) * j);
        m.rotation.y = r(0, 6);
        m.scale.setScalar(r(1.4, 2.4));
        scene.add(m);
        animasi.push((w) => (m.rotation.z = sin(w * 0.9 + i) * 0.06));
      }
      jauh(gunungJauh('#4c8f63', '#8dbb84', 60), 5, 620, { skala: [0.7, 1.4], y: -12 });
      melayang(balon(['#ff5a52', '#ffd23c', '#ffffff']), 3);
    },
    hutan() {
      tebar(pohon(['#2f6b2c', '#3e8236', '#28592a'], { t: 11, r: 4.2, n: 6, kayu: '#53402e' }), 190, { dari: TEPI + 5, sampai: 70, bahan: BAHAN.daun, skala: [0.75, 1.4] });
      tebar(palem('#2f7a34', 6), 95, { dari: TEPI + 3.5, sampai: 40, bahan: BAHAN.daun });
      tebar(gabung(...Array.from({ length: 8 }, (_, i) => b(helai(2, 0.4, 0.9, 4), '#3b8a3c', 'daun', { p: [0, 0.2, 0], r: [0, i * 0.785, 0.5] }))), 210, { sampai: 30, bahan: BAHAN.daun });
      tebar(batu('#5e6a55'), 60, { sampai: 50, skala: [0.5, 1.8] });
      const candi = gabung(...[0, 1, 2, 3].map((i) => b(kotakHalus(16 - i * 3.6, 2.4, 16 - i * 3.6, 0.2), C('#6d705f').multiplyScalar(1 - i * 0.05), 'batu', { p: [0, 1 + i * 2.4, 0] })), b(kotakHalus(4, 4, 4, 0.2), '#777a68', 'batu', { p: [0, 11, 0] }), b(kerucut(3, 5, 8), '#6a6d5c', 'batu', { p: [0, 15, 0] }), ...[0, 1, 2, 3].flatMap((i) => [-1, 1].map((s) => b(bola(0.8, 10, 8), '#7c806c', 'batu', { p: [s * (6.6 - i * 1.7), 3 + i * 2.4, 7 - i * 1.7], s: [1, 1.25, 1] }))), b(kotak(1.8, 2.6, 0.3), '#22241e', 'batu', { p: [0, 10.6, 2] }));
      satu(candi, 0.42, -34, { dy: -0.6, putar: 0.4 });
      satu(candi, 0.88, 36, { dy: -0.6, s: 0.8 });
      const akar = gabung(...[-1, 1].map((s) => b(tabung(0.8, 1.5, 13, 9), '#4c3b2a', 'kayu', { p: [s * 13.4, 5.6, 0], r: [0, 0, s * 0.1] })), b(cincin(13.2, 1, 8, 26, PI), '#55432f', 'kayu', { p: [0, 10.6, 0], s: [1, 0.34, 1] }), ...Array.from({ length: 14 }, (_, i) => b(gumpal(1.9, 1, 0.8, i), i % 2 ? '#33702f' : '#417f38', 'daun', { p: [-12.4 + i * 1.9, 11.4 + sin((i / 13) * PI) * 4, (i % 3) - 1] })), ...Array.from({ length: 9 }, (_, i) => b(tabung(0.05, 0.05, 2 + (i % 3) * 1.4, 4), '#4b7a35', 'daun', { p: [-10 + i * 2.5, 12.6 - (i % 3) * 0.7, 0] })));
      for (const f of [0.17, 0.5, 0.76]) lintang(akar, f);
    },
    sawah() {
      tebar(rumput('#a9c04a', 1.15), 1500, { dari: TEPI + 4, sampai: 70, bahan: BAHAN.gemulai, bayang: false, skala: [0.9, 1.5] });
      tebar(palem('#6f9a35', 9), 46, { dari: TEPI + 6, sampai: 70, bahan: BAHAN.daun });
      tebar(pohon(['#7f9a38', '#95a83e'], { t: 5, r: 2.8 }), 40, { dari: TEPI + 7, sampai: 80, bahan: BAHAN.daun });
      tebar(gubuk('#c79a5c', '#8c6a34'), 15, { dari: TEPI + 9, sampai: 45, hadap: true, rapat: true });
      tebar(gabung(b(tabung(0.07, 0.07, 2.2, 5), '#8a6a3a', 'kayu', { p: [0, 1.1, 0] }), b(kotak(1.7, 0.12, 0.12), '#8a6a3a', 'kayu', { p: [0, 1.6, 0] }), b(kotakHalus(0.9, 1, 0.3, 0.1), '#c4452e', 'kain', { p: [0, 1.35, 0] }), b(bola(0.28, 9, 7), '#e8c88a', 'kain', { p: [0, 2.15, 0] }), b(kerucut(0.55, 0.42, 9), '#d9b45a', 'kain', { p: [0, 2.45, 0] })), 26, { dari: TEPI + 4, sampai: 34, hadap: true, bahan: BAHAN.gemulai });
      const penjor = gabung(b(tabung(0.05, 0.12, 8, 6), '#d8c26a', 'kayu', { p: [0, 4, 0] }), ...Array.from({ length: 6 }, (_, i) => b(tabung(0.04, 0.05, 1.1, 5), '#e4cf78', 'kayu', { p: [0, 8.3 + sin(i * 0.4) * 0.9, i * 0.75 + 0.3], r: [1.2 + i * 0.16, 0, 0] })), b(kerucut(0.35, 1.8, 6), '#ffd84a', 'kain', { p: [0, 7.4, 4.5], r: [PI, 0, 0] }), ...[2, 4, 6].map((y) => b(kotak(0.5, 0.7, 0.06), y === 4 ? '#ffffff' : '#ff6b3a', 'kain', { p: [0.3, y, 0] })));
      tebar(penjor, 40, { dari: TEPI + 1.8, sampai: TEPI + 2.4, hadap: true, bahan: BAHAN.gemulai, rapat: true });
      jauh(gunungJauh('#6b5a7a', '#c98a72', 170), 4, 780, { skala: [1.1, 1.9], y: -20 });
      melayang(balon(['#ffb02e', '#e8482e', '#fff1d6']), 4);
      const layang2 = gabung(b(new THREE.CircleGeometry(1.4, 4), '#ff5a3a', 'kain'), b(new THREE.CircleGeometry(0.9, 4), '#ffd23c', 'kain', { p: [0, 0, 0.03] }), ...[1, 2, 3, 4].map((i) => b(kotak(0.4, 0.18, 0.04), i % 2 ? '#38b6e8' : '#ffffff', 'kain', { p: [sin(i) * 0.3, -1.4 - i * 0.6, 0] })));
      melayang(layang2, 8, { tinggi: [18, 34], bahan: BAHAN.dua, naik: 2.4 });
    },
    gunung() {
      tebar(batu('#3d3233'), 200, { dari: TEPI + 3, sampai: 90, skala: [0.6, 3.6] });
      tebar(gabung(b(gumpal(1.5, 1, 0.9, 2), '#2c2424', 'batu', { s: [1, 0.8, 1] }), b(gumpal(1.25, 1, 0.9, 6), '#ff5a14', 'pijar', { p: [0.1, 0.12, 0.1], s: [1.06, 0.72, 1.06] })), 90, { sampai: 40, skala: [0.4, 1.2] });
      tebar(gabung(b(tabung(0.12, 0.34, 5, 6), '#1c1516', 'kayu', { p: [0, 2.5, 0] }), ...[0, 1, 2, 3].map((i) => b(tabung(0.04, 0.12, 2.2, 5), '#1f1718', 'kayu', { p: [cos(i * 1.7) * 0.7, 3 + i * 0.55, sin(i * 1.7) * 0.7], r: [sin(i * 1.7) * 0.9, 0, -cos(i * 1.7) * 0.9] }))), 60, { dari: TEPI + 4, sampai: 50 });
      tebar(gabung(b(tabung(0.12, 0.17, 2.3, 7), '#4a3426', 'kayu', { p: [0, 1.15, 0] }), b(tabung(0.36, 0.2, 0.45, 8), '#6b6258', 'baja', { p: [0, 2.4, 0] }), b(kerucut(0.3, 1, 7), '#ffa52a', 'pijar', { p: [0, 3, 0] })), 60, { dari: TEPI + 1.6, sampai: TEPI + 1.9, rapat: true, skala: [1, 1] });
      const kawah = gabung(b(tabung(46, 170, 165, 28), (x, y, z) => C('#1a1214').lerp(C('#4a221a'), max(0, y / 165)).multiplyScalar(0.8 + 0.4 * sin(atan2(x, z) * 11 + y * 0.05) ** 2), 'batu', { p: [0, 60, 0] }), b(tabung(43, 43, 2, 24), '#ff7a1e', 'pijar', { p: [0, 142.5, 0] }), ...[0.4, 1.9, 3.4, 5].map((s) => b(kotak(9, 175, 3), '#ff4a0c', 'pijar', { p: [cos(s) * 108, 60, sin(s) * 108], r: [0, -s + PI / 2, 0] }).rotateX(0)));
      const g = new THREE.Mesh(kawah, BAHAN.serba);
      g.position.set((M.x0 + M.x1) / 2 - 60, -20, M.z0 - 260);
      scene.add(g);
      const cahaya = new THREE.PointLight('#ff5a14', 4200, 300, 1.7);
      cahaya.position.set((M.x0 + M.x1) / 2, 34, (M.z0 + M.z1) / 2);
      scene.add(cahaya);
      animasi.push((w) => (cahaya.intensity = 4000 + sin(w * 2.1) * 500 + sin(w * 5.3) * 300));
      const tulang = gabung(...[0, 1, 2, 3, 4, 5].map((i) => b(cincin(13.6, 0.55, 7, 20, PI), C('#e4d9c0').multiplyScalar(1 - i * 0.04), 'batu', { p: [0, -1.5, (i - 2.5) * 3.4], s: [1, 0.78 + 0.1 * sin(i), 1] })), b(new THREE.CapsuleGeometry(0.7, 19, 4, 8), '#d8ccb0', 'batu', { p: [0, 9.6, 0], r: [PI / 2, 0, 0] }));
      lintang(tulang, 0.36);
      lintang(tulang, 0.86);
    },
    neon() {
      const gedung = kotak(1, 1, 1).translate(0, 0.5, 0);
      const kaca = bahanGedung({ nyala: 0.55, lampu: ['#ffd08a', '#7fe3ff'] });
      const besar = (h0, h1) => (ac) => [9 + ac() * 9, h0 + ac() * (h1 - h0), 9 + ac() * 9];
      tebar(gedung, 90, { dari: TEPI + 15, sampai: 60, bahan: kaca, regang: besar(16, 58), skala: [1, 1], hadap: true, rapat: true, warna: ['#30364a', '#3a3350', '#263a4c', '#453848'] });
      jauh(gedung, 70, 300, { bahan: kaca, skala: [1, 1], regang: (ac) => [22 + ac() * 22, 60 + ac() * 120, 22 + ac() * 22], y: -2 });
      const w = ['#ff2f9a', '#20d8ff', '#ffd23c', '#8a4cff', '#2affb0', '#ff5a2a'];
      for (const [i, x] of w.entries()) {
        const y = w[(i + 2) % 6];
        const papan = gabung(b(kotakHalus(0.5, 6.5, 3, 0.1), '#141722', 'baja', { p: [0, 8, 0] }), ...[[0, 11.4, 3.1, 0.16], [0, 4.6, 3.1, 0.16]].map(([, yy, z, h]) => b(kotak(0.64, h, z), x, 'pijar', { p: [0, yy, 0] })), ...[-1.5, 1.5].map((z) => b(kotak(0.64, 6.9, 0.16), x, 'pijar', { p: [0, 8, z] })), i % 3 === 0 ? b(cincin(0.95, 0.16, 6, 20), y, 'pijar', { p: [0.3, 9.4, 0], r: [0, PI / 2, 0] }) : i % 3 === 1 ? b(kotak(0.66, 0.3, 2), y, 'pijar', { p: [0, 9.6, 0] }) : b(new THREE.OctahedronGeometry(0.95), y, 'pijar', { p: [0.1, 9.4, 0], s: [0.4, 1, 1] }), ...[0, 1, 2].map((q) => b(kotak(0.66, 0.26, 1.9 - q * 0.45), q % 2 ? x : y, 'pijar', { p: [0, 7.4 - q * 0.8, 0] })), b(tabung(0.16, 0.2, 5, 7), '#2a2f3e', 'baja', { p: [0, 2.4, 0] }));
        tebar(papan, 9, { dari: TEPI + 4, sampai: TEPI + 9, hadap: true, rapat: true, skala: [0.85, 1.25] });
      }
      tebar(lampuJalan('#a9f0ff'), 40, { dari: TEPI + 2, sampai: TEPI + 2.3, hadap: true, rapat: true, skala: [1, 1] });
      const gap = (x, y) => gapura(12.6, { tiang: (s) => b(kotakHalus(0.9, 10, 0.9, 0.1), '#1b2030', 'baja', { p: [s, 4.6, 0] }), palang: (l) => gabung(b(kotakHalus(l * 2 + 1, 1.8, 0.8, 0.1), '#151926', 'baja', { p: [0, 9.6, 0] }), ...[-1, 1].map((s) => b(kotak(l * 2, 0.16, 0.95), s > 0 ? x : y, 'pijar', { p: [0, 9.6 + s * 0.8, 0] })), ...Array.from({ length: 7 }, (_, i) => b(kotak(1.4, 0.5, 0.95), i % 2 ? x : y, 'pijar', { p: [(i - 3) * 3, 9.6, 0], r: [0, 0, 0.6] }))) });
      [[0.14, 0], [0.37, 2], [0.62, 4], [0.87, 1]].forEach(([f, i]) => lintang(gap(w[i], w[(i + 1) % 6]), f));
      // mobil terbang di sela gedung
      const mobil = gabung(b(kotakHalus(1.9, 0.7, 4.2, 0.25), '#2a3046', 'cat'), b(kotakHalus(1.5, 0.55, 1.9, 0.2), '#0f1420', 'kaca', { p: [0, 0.55, -0.2] }), b(kotak(1.6, 0.14, 0.1), '#ffffff', 'pijar', { p: [0, 0, 2.1] }), b(kotak(1.6, 0.14, 0.1), '#ff2a3a', 'pijar', { p: [0, 0, -2.1] }), b(kotak(1.5, 0.08, 3.4), '#20d8ff', 'pijar', { p: [0, -0.4, 0] }));
      for (let i = 0; i < 9; i++) {
        const m = new THREE.Mesh(mobil, BAHAN.serba);
        scene.add(m);
        const [j, h, v, f] = [r(16, 30) * (i % 2 ? 1 : -1), r(18, 34), r(14, 24) * (i % 2 ? 1 : -1), r(0, L.panjang)];
        const q = {};
        animasi.push((n) => {
          L.titik(f + n * v, j, h, q);
          m.position.set(q.x, q.y, q.z);
          m.rotation.y = q.a + (v < 0 ? PI : 0);
        });
      }
    },
    tol() {
      const tiang = gabung(b(tabung(1.7, 2.2, 60, 12), '#b9bec6', 'batu', { p: [0, -31, 0] }), b(kotakHalus(19, 2, 3.4, 0.3), '#c8ccd3', 'batu', { p: [0, -3.4, 0] }));
      const n = 16;
      pasang(tiang, BAHAN.serba, Array.from({ length: n }, (_, i) => (L.titik((i / n) * L.panjang, 0, 0, t), [[t.x, t.y, t.z, t.a, 1]])));
      tebar(lampuJalan('#fff0cf', '#dfe4ea', 8), 44, { dari: TEPI + 1.1, sampai: TEPI + 1.2, hadap: true, rapat: true, skala: [1, 1] });
      const papan = gapura(12.4, { tiang: (s) => b(kotakHalus(0.6, 9, 0.6, 0.08), '#e6ebf0', 'baja', { p: [s, 4.2, 0] }), palang: (l) => gabung(b(kotakHalus(l * 2 + 0.6, 0.6, 0.6, 0.08), '#e6ebf0', 'baja', { p: [0, 8.8, 0] }), ...[-6, 5].map((x, i) => gabung(b(kotakHalus(i ? 8 : 7, 2.8, 0.2, 0.1), '#127a4a', 'plastik', { p: [x, 7.2, -0.35] }), b(kotak(4, 0.3, 0.06), '#ffffff', 'redup', { p: [x - 0.6, 7.8, -0.48] }), b(kotak(2.8, 0.3, 0.06), '#ffffff', 'redup', { p: [x - 1.2, 7, -0.48] }), b(kerucut(0.6, 1, 3), '#ffffff', 'redup', { p: [x + 2.4, 7.2, -0.48], s: [1, 1, 0.1] })))) });
      for (const f of [0.12, 0.44, 0.8]) lintang(papan, f);
      // menara jembatan gantung menembus awan
      const menara = gabung(...[-1, 1].map((s) => b(kotakHalus(2.4, 74, 3, 0.3), '#f2f4f7', 'batu', { p: [s * 14.5, 8, 0] })), ...[14, 32].map((y) => b(kotakHalus(29, 2.2, 2.4, 0.3), '#e4e8ee', 'batu', { p: [0, y, 0] })), ...[-1, 1].flatMap((s) => [-1, 1].flatMap((z) => [1, 2, 3, 4, 5].map((i) => {
        const j = i * 9;
        const y = 42 - i;
        return b(tabung(0.12, 0.12, hypot(j, y), 5), '#dfe5ec', 'baja', { p: [s * 13, y / 2, (z * j) / 2], r: [-z * atan2(j, y), 0, 0] });
      }))));
      for (const f of [0.28, 0.66]) lintang(menara, f);
      const gedung = kotak(1, 1, 1).translate(0, 0.5, 0);
      jauh(gedung, 34, 300, { bahan: bahanGedung({ nyala: 0.12, kaca: '#7fa6cc' }), y: -70, skala: [1, 1], regang: (ac) => [18 + ac() * 18, 70 + ac() * 90, 18 + ac() * 18] });
      const awan = gabung(...[0, 1, 2, 3, 4].map((i) => b(gumpal(4 - (i % 3), 2, 0.4, i), '#ffffff', [0, 1, 0.12], { p: [(i - 2) * 3.4, (i % 2) * 1.2, (i % 3) * 1.4], s: [1.3, 0.62, 1] })));
      melayang(awan, Math.round(26 * rinci) + 6, { tinggi: [-13, 10], jarak: [30, 120], skala: [1, 3] });
      melayang(balon(['#2f7fe6', '#ffffff', '#ffb02e']), 6, { jarak: [32, 90] });
    },
    lampion() {
      const w = ['#ff4a2e', '#ffb02e', '#ff7a3a', '#ffd860', '#ff5f7a'];
      const kios = (kain, lain) => gabung(b(kotakHalus(4, 1.1, 1.6, 0.1), '#8a5a34', 'kayu', { p: [0, 0.55, 0.6] }), ...[-1.9, 1.9].flatMap((x) => [-1.2, 1.3].map((z) => b(tabung(0.07, 0.08, 3, 6), '#6a4326', 'kayu', { p: [x, 1.5, z] }))), ...Array.from({ length: 8 }, (_, i) => b(kotak(0.56, 0.08, 3.4), i % 2 ? kain : lain, 'kain', { p: [-1.96 + i * 0.56, 3.1, 0.2], r: [0.22, 0, 0] })), b(kotak(3.8, 0.1, 0.1), '#ffcf7a', 'pijar', { p: [0, 2.7, 1.4] }), b(kotak(3.8, 2, 0.1), '#6b3f2a', 'kayu', { p: [0, 1.9, -1.2] }), ...Array.from({ length: 7 }, (_, i) => b(bola(0.2, 7, 6), ['#ff5a3a', '#ffd23c', '#5ac84a'][i % 3], 'plastik', { p: [-1.5 + i * 0.5, 1.25, 0.6 + (i % 2) * 0.3] })));
      for (const [x, y] of [['#e63c36', '#fff3dc'], ['#2a8fd8', '#fff3dc'], ['#33a35a', '#fff0c4'], ['#ff9a2e', '#fff6e0']]) tebar(kios(x, y), 32, { dari: TEPI + 4.2, sampai: TEPI + 8, hadap: true, rapat: true, skala: [1, 1.15] });
      tebar(lampion('#ffffff'), 420, { dari: 3, sampai: 60, dy: (ac, l) => 7 + ac() * 13 + (l < 14 ? 2 : 0), warna: w, bayang: false, skala: [0.7, 1.5] });
      // untaian lampion melintang
      const untai = gabung(...[-1, 1].map((s) => b(tabung(0.12, 0.16, 8.4, 7), '#7a2d20', 'kayu', { p: [s * 12.6, 4, 0] })), ...Array.from({ length: 9 }, (_, i) => {
        const x = -11 + i * 2.75;
        const y = 7.6 - cos((x / 12.6) * 1.5) * 1.5 + 0.4;
        return [taruh(lampion(w[i % 5]), x, y, 0, 0, 0.8), b(tabung(0.02, 0.02, 2.9, 4), '#3a2620', 'kain', { p: [x + 1.3, y + 0.7, 0], r: [0, 0, PI / 2 - x * 0.05] })];
      }));
      for (let i = 0; i < 12; i++) lintang(untai, (i + 0.5) / 12);
      const pagoda = gabung(...[0, 1, 2, 3, 4].flatMap((i) => [b(kotakHalus(8 - i * 1.2, 3, 8 - i * 1.2, 0.1), '#a5322a', 'kayu', { p: [0, 1.5 + i * 4.2, 0] }), b(new THREE.CylinderGeometry((8 - i * 1.2) * 0.42, (8 - i * 1.2) * 1.02, 1.3, 4).rotateY(PI / 4), '#2c3a44', 'batu', { p: [0, 3.6 + i * 4.2, 0] }), b(kotak(7.2 - i * 1.2, 0.5, 8.05 - i * 1.2), '#ffc85a', 'redup', { p: [0, 1.7 + i * 4.2, 0] })]), b(kerucut(0.4, 4, 8), '#e8b84a', 'krom', { p: [0, 23, 0] }));
      satu(pagoda, 0.2, 40, { s: 1.2 });
      satu(pagoda, 0.64, -36);
      // bianglala
      const roda = gabung(...[-1.3, 1.3].map((z) => b(cincin(13, 0.28, 7, 40), '#ff5f7a', 'redup', { p: [0, 0, z] })), ...Array.from({ length: 12 }, (_, i) => b(tabung(0.14, 0.14, 26, 5), '#ffe0a8', 'redup', { r: [0, 0, (i / 12) * PI] })), ...Array.from({ length: 12 }, (_, i) => b(kotakHalus(2, 1.8, 2, 0.4), w[i % 5], [0, 0.5, 0.4], { p: [cos((i / 12) * PI * 2) * 13, sin((i / 12) * PI * 2) * 13, 0] })));
      const dudukan = satu(gabung(...[-1, 1].flatMap((s) => [-2.4, 2.4].map((z) => b(tabung(0.35, 0.5, 18, 7), '#e8e2d4', 'baja', { p: [s * 4, 8, z], r: [0, 0, s * 0.46] })))), 0.42, 42, { putar: PI / 2 });
      const rd = new THREE.Mesh(roda, BAHAN.serba);
      rd.position.y = 16;
      dudukan.add(rd);
      animasi.push((n) => (rd.rotation.z = n * 0.12));
      tebar(pohon(['#46593a', '#51633e'], { t: 6, r: 2.8 }), 44, { dari: TEPI + 14, sampai: 80, bahan: BAHAN.daun });
      jauh(gunungJauh('#1f1a38', '#3a2a50', 80), 7, 520, { y: -8 });
    },
    pelabuhan() {
      const w = ['#d8432e', '#2f6fc0', '#e8a02a', '#3a9a5c', '#e9ecef', '#8a4a9a', '#e06a2a'];
      const isi = Array.from({ length: BAGI }, () => []);
      for (let i = 0; i < 170 * (0.5 + rinci * 0.5); i++) {
        const d = acak() * L.panjang;
        const s = acak() < 0.5 ? -1 : 1;
        L.titik(d, s * r(TEPI + 6, 48), 0, t);
        const [x, z] = [t.x, t.z];
        const dk = L.dekat(x, z);
        if (dk.r < TEPI + 5) continue;
        const y = M.tinggi(x, z, dk);
        if (y < 0) continue;
        const h = 1 + Math.floor(acak() * 4);
        for (let k = 0; k < h; k++) isi[Math.floor((d / L.panjang) * BAGI)].push([x, y + 1.3 + k * 2.62, z, t.a + (k % 2) * 0.03, 1]);
      }
      pasang(kontainer('#ffffff'), BAHAN.serba, isi, w);
      [[0.1, 38, '#e23b2e'], [0.3, -36, '#f0a21e'], [0.62, 40, '#2f6fc0'], [0.86, -38, '#e23b2e']].forEach(([f, l, x], i) => {
        const m = satu(derek(x), f, l, { putar: l > 0 ? -PI / 2 : PI / 2 });
        animasi.push((n) => (m.rotation.y += Math.sin(n * 0.2 + i) * 0.00004));
      });
      tebar(lampuJalan('#ffe6b0', '#6b737c', 9), 34, { dari: TEPI + 1.8, sampai: TEPI + 2.2, hadap: true, rapat: true, skala: [1, 1] });
      tebar(gabung(b(tabung(0.42, 0.42, 1.2, 12), '#2f6fc0', [0.3, 0.5, 0], { p: [0, 0.6, 0] }), ...[0.25, 0.95].map((y) => b(cincin(0.43, 0.035, 5, 14), '#e9ecef', 'baja', { p: [0, y, 0], r: [PI / 2, 0, 0] }))), 80, { sampai: 24, skala: [0.9, 1.1] });
      const kapal = gabung(b(kotakHalus(15, 11, 92, 2), '#a83226', [0.2, 0.5, 0], { p: [0, 0, 0] }), b(kotakHalus(15.2, 2.2, 90, 0.6), '#22262e', [0.2, 0.5, 0], { p: [0, 5.4, 0] }), b(kotakHalus(12, 14, 9, 0.6), '#f1f3f5', 'plastik', { p: [0, 13, -36] }), b(kotak(12.2, 1.6, 9.2), '#1d2a3a', 'kaca', { p: [0, 17.4, -36] }), b(tabung(1.6, 1.9, 6, 12), '#e8a02a', 'plastik', { p: [0, 22, -39] }), ...Array.from({ length: 60 }, (_, i) => b(kotak(2.5, 2.6, 6), w[(i * 5) % 7], [0.3, 0.5, 0], { p: [-5.2 + (i % 5) * 2.6, 7.8 + Math.floor(i / 5 / 4) * 2.6, -24 + (Math.floor(i / 5) % 4) * 6.4 + (Math.floor(i / 20) % 2) * 26] })));
      const [cx, cz] = [(M.x0 + M.x1) / 2, (M.z0 + M.z1) / 2];
      for (const [i, [x, z, p]] of [[cx + 320, cz, 0.1], [cx - 330, cz + 60, 0.3], [cx, cz - 330, 1.5]].entries()) {
        const m = new THREE.Mesh(kapal, BAHAN.serba);
        m.position.set(x, 0.5, z);
        m.rotation.y = p;
        m.scale.setScalar(1.25);
        scene.add(m);
        animasi.push((n) => (m.rotation.z = sin(n * 0.4 + i) * 0.012));
      }
      const palang = gapura(12.6, { tiang: (s) => b(kotakHalus(1.2, 11, 1.2, 0.1), '#f0a21e', [0.4, 0.45, 0], { p: [s, 5, 0] }), palang: (l) => gabung(b(kotakHalus(l * 2 + 4, 1.6, 1.8, 0.1), '#f0a21e', [0.4, 0.45, 0], { p: [0, 10.6, 0] }), ...Array.from({ length: 8 }, (_, i) => b(kotak(1.4, 1.62, 1.82), '#20242a', [0.4, 0.45, 0], { p: [-12.2 + i * 3.5, 10.6, 0] })), taruh(kontainer('#2f6fc0'), 0, 8.2, 0, PI / 2)) });
      for (const f of [0.24, 0.74]) lintang(palang, f);
    },
    gurun() {
      tebar(gabung(b(new THREE.CapsuleGeometry(0.42, 3, 4, 9), '#5f8a42', 'daun', { p: [0, 1.7, 0] }), ...[-1, 1].map((s) => gabung(b(new THREE.CapsuleGeometry(0.26, 0.8, 3, 7), '#5f8a42', 'daun', { p: [s * 0.75, 1.6 + s * 0.3, 0], r: [0, 0, PI / 2] }), b(new THREE.CapsuleGeometry(0.26, 1, 3, 7), '#6a964a', 'daun', { p: [s * 1.2, 2.3 + s * 0.3, 0] })))), 74, { sampai: 60, skala: [0.8, 1.7] });
      tebar(batu('#b06a38'), 90, { sampai: 80, skala: [0.5, 3] });
      tebar(pilar('#d9b27a'), 26, { dari: TEPI + 4, sampai: 40, rapat: true });
      tebar(pilar('#cfa56c', true), 30, { dari: TEPI + 4, sampai: 46, rapat: true });
      const piramida = b(new THREE.CylinderGeometry(0.4, 40, 46, 4, 14).rotateY(PI / 4), (_x, y) => C('#d2a462').multiplyScalar(0.82 + 0.22 * (((y + 60) * 0.42) % 1)), 'batu', { p: [0, 20, 0] });
      const [cx, cz] = [(M.x0 + M.x1) / 2, (M.z0 + M.z1) / 2];
      [[cx - 60, M.z0 - 20, 1.3], [cx + 40, M.z0 - 60, 1.9], [M.x1 + 70, cz, 1.5], [M.x0 - 60, cz + 70, 1.7]].forEach(([x, z, s]) => {
        const m = new THREE.Mesh(piramida, BAHAN.serba);
        m.position.set(x, -4, z);
        m.scale.setScalar(s);
        scene.add(m);
      });
      const gerbang = gapura(13, { tiang: (s) => gabung(b(kotakHalus(4, 13, 4, 0.2), '#cfa066', 'batu', { p: [s + Math.sign(s) * 1.2, 5.5, 0] }), b(kotakHalus(1.8, 5, 0.5, 0.1), '#8c5a30', 'batu', { p: [s + Math.sign(s) * 1.2, 6, -2.05] })), palang: (l) => gabung(b(kotakHalus(l * 2 + 7, 2.4, 4.4, 0.2), '#d8ab70', 'batu', { p: [0, 12.6, 0] }), b(cincin(1.5, 0.35, 7, 20), '#38b6c8', 'plastik', { p: [0, 14.8, 0] }), b(bola(0.7, 12, 9), '#ffd23c', 'krom', { p: [0, 14.8, 0] })) });
      for (const f of [0.15, 0.5, 0.76]) lintang(gerbang, f);
      const kepala = gabung(b(kotakHalus(9, 7, 18, 1.2), '#cb9a5c', 'batu', { p: [0, 3, 0] }), b(kotakHalus(5.5, 7, 5.5, 1), '#d5a668', 'batu', { p: [0, 10, 8] }), ...[-1, 1].flatMap((s) => [b(kotakHalus(2, 7.4, 4, 0.5), '#b98549', 'batu', { p: [s * 3.2, 9.4, 7] }), b(bola(0.5, 8, 6), '#3a2616', 'batu', { p: [s * 1.3, 11, 10.8] }), b(kotakHalus(2.4, 2.4, 9, 0.6), '#cb9a5c', 'batu', { p: [s * 3, 0.8, 13] })]), b(kotakHalus(1.6, 0.4, 0.4, 0.1), '#8a5c30', 'batu', { p: [0, 8.8, 10.8] }));
      satu(kepala, 0.32, 40, { putar: -1.2, s: 1.2 });
    },
    salju() {
      tebar(cemara('#2f5a4a', true), 190, { dari: TEPI + 5, sampai: 80, bahan: BAHAN.daun, skala: [0.8, 1.9] });
      tebar(batu('#8fa3b5', 1.4), 60, { sampai: 70, skala: [0.6, 2.6] });
      tebar(kristal(['#a9dcff', '#e2f4ff', '#7fc4f4']), 80, { sampai: 34, skala: [0.7, 2] });
      tebar(gabung(b(bola(0.85, 14, 10), '#f5f9fd', 'batu', { p: [0, 0.7, 0] }), b(bola(0.62, 12, 9), '#f9fcff', 'batu', { p: [0, 1.85, 0] }), b(bola(0.44, 12, 9), '#ffffff', 'batu', { p: [0, 2.7, 0] }), b(kerucut(0.09, 0.6, 6), '#ff8a2a', 'plastik', { p: [0, 2.7, 0.6], r: [PI / 2, 0, 0] }), ...[-1, 1].map((s) => b(bola(0.06, 6, 5), '#1c222a', 'plastik', { p: [s * 0.16, 2.84, 0.4] })), b(cincin(0.45, 0.12, 6, 16), '#e23b3a', 'kain', { p: [0, 2.32, 0], r: [PI / 2, 0, 0] }), b(tabung(0.3, 0.3, 0.5, 12), '#23303e', 'kain', { p: [0, 3.25, 0] }), b(tabung(0.5, 0.5, 0.06, 14), '#23303e', 'kain', { p: [0, 3.02, 0] })), 18, { dari: TEPI + 3, sampai: 22, hadap: true, rapat: true });
      jauh(gunungJauh('#7f95ab', '#c5d4e2', 190, '#ffffff'), 9, 560, { skala: [0.9, 1.7], y: -30 });
      // gua gletser: lorong es biru yang tembus cahaya
      const [g0, g1] = a.gua;
      const potong = [];
      const es = [];
      for (let d = g0 * L.panjang; d < g1 * L.panjang; d += 5) {
        L.titik(d, 0, 0, t);
        const q = cincin(13.4, 2.1, 7, 14, PI).scale(1, 0.82, 1.5);
        potong.push(taruh(b(q, (x, y) => C('#4fa6e0').lerp(C('#dff3ff'), min(1, max(0, 0.2 + 0.4 * sin(x * 2.3 + d) + y * 0.03))), 'es'), t.x, t.y - 0.6, t.z, t.a));
        for (let i = 0; i < 3; i++) {
          const x = r(-9, 9);
          es.push(taruh(b(kerucut(0.35, r(1.5, 3.4), 6), '#bfe6ff', 'es', { r: [PI, 0, 0] }), t.x - cos(t.a) * x, t.y + 9.2 - Math.abs(x) * 0.33, t.z + sin(t.a) * x, 0));
        }
      }
      const gua = new THREE.Mesh(gabung(potong, es), BAHAN.dua);
      gua.castShadow = true;
      scene.add(gua);
    },
    rawa() {
      const bakau = gabung(b(tabung(0.35, 0.6, 8, 8), '#4a3d2e', 'kayu', { p: [0, 5, 0] }), ...Array.from({ length: 7 }, (_, i) => b(tabung(0.1, 0.16, 3.4, 5), '#44382a', 'kayu', { p: [cos(i * 0.9) * 1.1, 1, sin(i * 0.9) * 1.1], r: [-sin(i * 0.9) * 0.55, 0, cos(i * 0.9) * 0.55] })), ...[0, 1, 2, 3, 4].map((i) => b(gumpal(2.2, 1, 0.8, i), i % 2 ? '#2c4a30' : '#3b5a35', 'daun', { p: [cos(i * 1.3) * 2, 9 + (i % 2), sin(i * 1.3) * 2], s: [1.2, 0.6, 1.2] })), ...Array.from({ length: 12 }, (_, i) => b(kotak(0.16, 2 + (i % 4) * 0.8, 0.04), '#5d7a4a', 'daun', { p: [cos(i * 0.55) * 3, 7.4 - (i % 4) * 0.4, sin(i * 0.55) * 3] })));
      tebar(bakau, 110, { dari: TEPI + 5, sampai: 75, bahan: BAHAN.daun, kering: false, skala: [0.8, 1.5] });
      tebar(rumput('#5f7a42', 2), 420, { sampai: 34, bahan: BAHAN.gemulai, kering: false, bayang: false });
      tebar(gabung(b(new THREE.CylinderGeometry(1, 1, 0.07, 14, 1, false, 0.4, 5.6), '#4c8a4c', 'daun'), b(kerucut(0.3, 0.5, 7), '#ff8ab8', [0, 0.6, 0.25], { p: [0.2, 0.3, 0.1] })), 120, { dari: TEPI + 5, sampai: 50, kering: false, bayang: false, dy: 0, skala: [0.7, 1.4] });
      tebar(gabung(b(tabung(0.2, 0.24, 0.7, 8), '#e9e2cc', 'kain', { p: [0, 0.35, 0] }), b(bola(0.55, 12, 8), '#2ae0b0', [0, 0.5, 0.75], { p: [0, 0.7, 0], s: [1, 0.6, 1] })), 130, { dari: TEPI + 1.8, sampai: 22, kering: false, skala: [0.6, 1.8] });
      tebar(gabung(b(tabung(0.1, 0.13, 3.2, 7), '#4a3626', 'kayu', { p: [0, 1.6, 0] }), b(kotakHalus(0.6, 0.75, 0.6, 0.1), '#ffd27a', 'pijar', { p: [0, 3.4, 0] }), b(kerucut(0.6, 0.45, 4), '#33271d', 'kayu', { p: [0, 4, 0] })), 54, { dari: TEPI + 1.4, sampai: TEPI + 1.6, kering: false, rapat: true, skala: [1, 1] });
      tebar(gubuk('#6a5640', '#3f4a30'), 8, { dari: TEPI + 9, sampai: 34, hadap: true, rapat: true, kering: false, dy: 0.8 });
      const buaya = gabung(b(new THREE.CapsuleGeometry(0.55, 2.6, 4, 9), '#55703c', 'batu', { r: [PI / 2, 0, 0], s: [1.2, 0.6, 1] }), b(kotakHalus(0.75, 0.36, 1.7, 0.14), '#5f7a44', 'batu', { p: [0, 0.05, 2.5] }), ...[-1, 1].map((s) => b(bola(0.16, 8, 6), '#ffe06a', 'redup', { p: [s * 0.26, 0.34, 1.9] })), b(kerucut(0.45, 2.6, 7), '#4d6636', 'batu', { p: [0, 0, -2.8], r: [-PI / 2, 0, 0] }));
      tebar(buaya, 14, { dari: TEPI + 7, sampai: 40, kering: false, rapat: true });
    },
    ngarai() {
      const w = [['#e8481c', '#f0762a', '#d1301a'], ['#f59a22', '#ffc23c', '#e8781c'], ['#c92a1a', '#e24a24', '#a82218']];
      w.forEach((x, i) => tebar(pohon(x, { t: 5.5 + i, r: 2.9, n: 6, kayu: '#5a3f33', benih: i }), 74, { dari: TEPI + 4.5, sampai: 80, bahan: BAHAN.daun, skala: [0.75, 1.4] }));
      tebar(cemara('#5a6b3a'), 40, { dari: TEPI + 8, sampai: 80, bahan: BAHAN.daun });
      tebar(batu('#a06a4a'), 80, { sampai: 70, skala: [0.6, 3] });
      tebar(semak('#e8902a', 0.6), 170, { sampai: 28, bahan: BAHAN.daun, bayang: false });
      const tebing = (h) => gabung(...Array.from({ length: 7 }, (_, i) => b(tabung(12.4 - i * 0.7 + (i % 2) * 1.3, 13.6 - i * 0.7, h / 7 + 0.6, 9), C(['#a75c38', '#c9794c', '#b56640', '#dc9562'][i % 4]), 'batu', { p: [sin(i * 2) * 1.1, i * (h / 7), cos(i * 3) * 1.1], r: [0, i * 0.7, 0] })));
      jauh(tebing(60), 22, 235, { skala: [0.8, 1.7], y: -6 });
      jauh(tebing(80), 12, 420, { skala: [1.6, 2.8], y: -10 });
      const lengkung = gabung(b(cincin(16, 3.4, 8, 18, PI), (x, y) => C('#b0643e').lerp(C('#d58a5a'), 0.5 + 0.5 * sin(y * 1.4)), 'batu', { p: [0, -2, 0], s: [1, 0.95, 1.4] }));
      for (const f of [0.17, 0.55, 0.88]) lintang(lengkung, f);
      const kincir = satu(gabung(b(tabung(1.6, 2.6, 13, 10), '#f3e6cf', 'batu', { p: [0, 6.5, 0] }), b(kerucut(2.3, 2.8, 10), '#a8442a', 'kayu', { p: [0, 14.4, 0] }), b(kotak(1.2, 2.2, 0.3), '#5a3a26', 'kayu', { p: [0, 1.4, 2.4] })), 0.36, 34);
      const bilah = new THREE.Mesh(gabung(...[0, 1, 2, 3].map((i) => b(kotak(1.5, 7, 0.14), '#fff4df', 'kain', { p: [sin((i * PI) / 2) * 4.4, cos((i * PI) / 2) * 4.4, 0], r: [0, 0, (-i * PI) / 2] })), b(bola(0.5, 9, 7), '#5a3a26', 'kayu')), BAHAN.dua);
      bilah.position.set(0, 12, 2.6);
      kincir.add(bilah);
      animasi.push((n) => (bilah.rotation.z = -n * 1.1));
    },
    bulan() {
      tebar(batu('#8b8d95'), 170, { sampai: 100, skala: [0.3, 2.6] });
      const kubah = (w) => gabung(b(new THREE.SphereGeometry(6, 24, 12, 0, PI * 2, 0, PI / 2), '#dfe6f0', [0.3, 0.3, 0]), b(cincin(6.05, 0.3, 7, 32), w, 'pijar', { p: [0, 0.4, 0], r: [PI / 2, 0, 0] }), ...[0, 1, 2, 3, 4, 5].map((i) => b(kotakHalus(1.5, 1.2, 0.3, 0.1), '#ffe4a8', 'redup', { p: [sin(i * 1.05) * 5.3, 2.6, cos(i * 1.05) * 5.3], r: [-0.45, i * 1.05, 0] })), b(tabung(1.3, 1.3, 3.4, 12), '#c6cedb', 'baja', { p: [0, 1.2, 6], r: [PI / 2, 0, 0] }), b(tabung(0.08, 0.08, 4, 5), '#aab4c4', 'krom', { p: [0, 7.6, 0] }), b(bola(0.25, 8, 6), '#ff4a3a', 'pijar', { p: [0, 9.6, 0] }));
      tebar(kubah('#35c8ff'), 9, { dari: TEPI + 11, sampai: 44, hadap: true, rapat: true, skala: [0.8, 1.5] });
      tebar(gabung(b(tabung(0.12, 0.16, 3, 7), '#c3cad6', 'baja', { p: [0, 1.5, 0] }), b(kotakHalus(5, 0.12, 2.6, 0.05), '#173a86', [0.6, 0.15, 0.05], { p: [0, 3.2, 0], r: [0.6, 0, 0] }), ...[-1.6, 0, 1.6].map((x) => b(kotak(0.06, 0.15, 2.6), '#cfd6e2', 'baja', { p: [x, 3.22, 0], r: [0.6, 0, 0] }))), 30, { dari: TEPI + 5, sampai: 40, putar: 0.6, rapat: true });
      const roket = gabung(b(tabung(2.2, 2.4, 15, 20), '#f2f4f8', 'plastik', { p: [0, 10, 0] }), b(kerucut(2.2, 5, 20), '#ff5a3a', 'plastik', { p: [0, 20, 0] }), ...[0, 1, 2].map((i) => b(kotakHalus(0.4, 5, 3.4, 0.15), '#ff5a3a', 'plastik', { p: [sin(i * 2.1) * 3, 3.6, cos(i * 2.1) * 3], r: [0, i * 2.1, 0] })), b(tabung(1.2, 1.8, 2, 16), '#3a404c', 'krom', { p: [0, 1.8, 0] }), b(bola(0.9, 14, 10), '#35c8ff', 'kaca', { p: [0, 14, 1.9], s: [1, 1, 0.4] }), b(tabung(6, 6.6, 0.8, 24), '#5f6672', 'baja', { p: [0, 0.3, 0] }));
      satu(roket, 0.27, 40);
      satu(roket, 0.75, -38, { s: 1.2 });
      const busur = gapura(12.6, { tiang: () => null, palang: () => gabung(b(cincin(13, 0.55, 9, 36, PI), '#e6ecf5', [0.4, 0.3, 0], { p: [0, -0.6, 0], s: [1, 0.86, 1] }), b(cincin(12.4, 0.12, 6, 36, PI), '#35c8ff', 'pijar', { p: [0, -0.6, 0.3], s: [1, 0.86, 1] }), b(cincin(12.4, 0.12, 6, 36, PI), '#ff9a3a', 'pijar', { p: [0, -0.6, -0.3], s: [1, 0.86, 1] })) });
      for (let i = 0; i < 9; i++) lintang(busur, (i + 0.6) / 9);
    },
    jupiter() {
      const pulau = (w) => gabung(b(tabung(9, 5.5, 4, 14), '#e8c9a6', 'batu', { p: [0, -2, 0] }), b(kerucut(5.6, 9, 12), '#b88462', 'batu', { p: [0, -8.4, 0], r: [PI, 0, 0] }), b(tabung(9.2, 9.2, 0.4, 14), '#fff0da', 'batu', { p: [0, 0.1, 0] }), b(tabung(2.4, 3, 13, 14), '#fdf0de', 'plastik', { p: [0, 6.6, 0] }), b(new THREE.SphereGeometry(3.6, 18, 10, 0, PI * 2, 0, PI / 2), w, [0.7, 0.25, 0], { p: [0, 13, 0] }), b(kerucut(0.3, 5, 8), '#ffe6b0', 'krom', { p: [0, 18.4, 0] }), ...[0, 1, 2, 3].map((i) => gabung(b(tabung(1.1, 1.4, 6 + i, 10), '#f8e6cf', 'plastik', { p: [cos(i * 1.57 + 0.5) * 6, 3.2 + i / 2, sin(i * 1.57 + 0.5) * 6] }), b(new THREE.SphereGeometry(1.6, 12, 8, 0, PI * 2, 0, PI / 2), w, [0.7, 0.25, 0], { p: [cos(i * 1.57 + 0.5) * 6, 6.2 + i, sin(i * 1.57 + 0.5) * 6] }))), ...[3, 6, 9].map((y) => b(cincin(2.9, 0.16, 6, 24), '#ffd27a', 'pijar', { p: [0, y, 0], r: [PI / 2, 0, 0] })));
      melayang(pulau('#e8964a'), 9, { tinggi: [-10, 14], jarak: [36, 100], skala: [0.9, 2.1] });
      melayang(pulau('#8f6ad8'), 8, { tinggi: [-14, 10], jarak: [36, 100], skala: [0.8, 1.8] });
      const cincinE = gabung(b(cincin(14, 0.6, 9, 44), '#ffe2b8', [0.9, 0.2, 0]), b(cincin(13.2, 0.16, 6, 44), '#8f6aff', 'pijar'), ...Array.from({ length: 10 }, (_, i) => b(kotakHalus(1.4, 2.2, 1.6, 0.2), '#ffb45a', [0.8, 0.25, 0.2], { p: [cos((i / 10) * PI * 2) * 14.2, sin((i / 10) * PI * 2) * 14.2, 0], r: [0, 0, (i / 10) * PI * 2 + PI / 2] })));
      for (let i = 0; i < 8; i++) {
        const m = lintang(cincinE, (i + 0.4) / 8);
        m.position.y += 3;
      }
      melayang(balon(['#ffd27a', '#8f6aff', '#fff0da']), 8, { jarak: [26, 80], tinggi: [4, 26] });
      tebar(gabung(b(tabung(0.12, 0.16, 5, 8), '#ffe9cc', 'krom', { p: [0, 2.5, 0] }), b(bola(0.55, 14, 10), '#ffd08a', 'pijar', { p: [0, 5.3, 0] })), 60, { dari: TEPI + 1.1, sampai: TEPI + 1.2, rapat: true, skala: [1, 1] });
    },
    saturnus() {
      tebar(kristal(['#b8ccff', '#f0f4ff', '#d9c4ff', '#ffe9c0'], 5), 170, { dari: TEPI + 6, sampai: 90, dy: (ac) => ac() * 24 - 15, skala: [0.7, 3.4], bayang: false });
      tebar(b(gumpal(1.6, 1, 0.8, 3), '#a9b8e0', [0.1, 0.35, 0]), 320, { dari: TEPI + 5, sampai: 130, dy: (ac) => ac() * 34 - 20, skala: [0.3, 3.4], bayang: false });
      const bongkah = gabung(b(gumpal(9, 2, 0.75, 7), (_x, y) => C('#6f82bb').lerp(C('#eef3ff'), min(1, max(0, y / 9 + 0.4))), [0.1, 0.4, 0], { s: [1.3, 0.8, 1] }), ...[0, 1, 2].map((i) => taruh(kristal(['#cddcff', '#ffffff', '#cbb6ff'], 6), cos(i * 2) * 4, 5, sin(i * 2) * 4, i, 1.3)));
      melayang(bongkah, 14, { tinggi: [-18, 18], jarak: [38, 110], skala: [0.7, 2] });
      const gerbang = gabung(...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => b(new THREE.OctahedronGeometry(1.6, 0), ['#cfe0ff', '#ffffff', '#d8c8ff'][i], 'es', { p: [s * (13 + i * 0.9), 2 + i * 3.4, 0], r: [0, i, -s * 0.25], s: [0.8, 3.4 - i * 0.6, 0.8] }))), b(cincin(13, 0.35, 6, 40, PI), '#ffe0a0', 'pijar', { p: [0, 1, 0], s: [1, 0.92, 1] }));
      for (let i = 0; i < 9; i++) lintang(gerbang, (i + 0.5) / 9);
      // hamparan debu cincin di bawah lintasan
      const n = Math.round(9000 * rinci);
      const p = new Float32Array(n * 3);
      const c = new Float32Array(n * 3);
      const [cx, cz] = [(M.x0 + M.x1) / 2, (M.z0 + M.z1) / 2];
      for (let i = 0; i < n; i++) {
        const s = acak() * PI * 2;
        const j = 60 + 1100 * acak() ** 0.8;
        p.set([cx + cos(s) * j, -26 + (acak() - 0.5) * 9, cz + sin(s) * j], i * 3);
        C(['#cfdcff', '#fff0d0', '#a9b8f0'][i % 3]).multiplyScalar(0.55 + 0.45 * sin(j * 0.09)).toArray(c, i * 3);
      }
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)).setAttribute('color', new THREE.BufferAttribute(c, 3));
      scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.5, vertexColors: true, fog: false })));
    },
    inti() {
      const w = ['#25f0ff', '#ff3fd0', '#ffd23c'];
      const lorong = (x) => gabung(...[0, 1, 2, 3, 4, 5].map((i) => {
        const s = (i / 5) * PI;
        return b(kotakHalus(8, 0.8, 3, 0.15), '#2c3448', [0.9, 0.28, 0], { p: [cos(s) * 14.4, sin(s) * 12.4 - 0.5, 0], r: [0, 0, s + PI / 2] });
      }), b(cincin(13.6, 0.16, 6, 30, PI), x, 'pijar', { p: [0, -0.5, 1.2], s: [1, 0.86, 1] }), b(cincin(13.6, 0.16, 6, 30, PI), x, 'pijar', { p: [0, -0.5, -1.2], s: [1, 0.86, 1] }));
      for (let i = 0; i < 26; i++) lintang(lorong(w[i % 2]), (Math.floor(i / 13) * 0.46 + 0.1 + (i % 13) * 0.011) % 1);
      for (let i = 0; i < 6; i++) lintang(lorong(w[i % 3]), (i + 0.9) / 6);
      const modul = gabung(b(tabung(5, 5, 22, 16), '#48536e', [0.85, 0.3, 0], { r: [0, 0, PI / 2] }), ...[-9, -3, 3, 9].map((x, i) => b(cincin(5.1, 0.3, 7, 28), w[i % 3], 'pijar', { p: [x, 0, 0], r: [0, PI / 2, 0] })), ...[-1, 1].map((s) => b(kotak(14, 0.3, 7), '#173a86', [0.6, 0.15, 0.08], { p: [0, s * 11, 0] })), ...[-1, 1].map((s) => b(tabung(0.4, 0.4, 7, 8), '#8a94aa', 'krom', { p: [0, s * 7.5, 0] })), ...Array.from({ length: 12 }, (_, i) => b(kotak(0.9, 0.7, 0.2), '#ffe6b0', 'pijar', { p: [-8 + (i % 6) * 3.2, i < 6 ? 1.4 : -1.4, 4.85] })));
      melayang(modul, 12, { tinggi: [-14, 22], jarak: [40, 110], skala: [0.8, 1.8] });
      const layar = gabung(b(kotakHalus(0.6, 5, 9, 0.2), '#1c2233', 'baja', { p: [0, 7, 0] }), b(kotak(0.7, 4.2, 8.2), '#2a7fff', 'redup', { p: [0, 7, 0] }), ...[0, 1, 2, 3].map((i) => b(kotak(0.76, 0.5 + i * 0.7, 1), w[i % 3], 'pijar', { p: [0, 5.4 + i * 0.35, -2.7 + i * 1.8] })), b(tabung(0.25, 0.35, 5, 8), '#3a4256', 'baja', { p: [0, 2.2, 0] }));
      tebar(layar, 26, { dari: TEPI + 3, sampai: TEPI + 6, hadap: true, rapat: true, skala: [0.9, 1.2] });
      melayang(kristal(['#25f0ff', '#ff7ae0'], 4), 20, { tinggi: [-6, 18], jarak: [22, 60], skala: [0.6, 1.8] });
    },
  })[a.hias]();
}

/** Gerbang start/finis dan papan nama arena. */
export function gerbangStart(L, a) {
  const kanvas = document.createElement('canvas');
  kanvas.width = 1024;
  kanvas.height = 128;
  const g = kanvas.getContext('2d');
  g.fillStyle = '#14182a';
  g.fillRect(0, 0, 1024, 128);
  for (let x = 0; x < 1024; x += 32) for (const y of [0, 112]) (g.fillStyle = (x / 32 + y / 112) % 2 ? '#fff' : '#111'), g.fillRect(x, y, 32, 16);
  g.fillStyle = '#ffd23c';
  g.font = '800 62px "Segoe UI", Roboto, Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(a.nama.toUpperCase(), 512, 66, 960);
  const t = new THREE.CanvasTexture(kanvas);
  t.colorSpace = THREE.SRGBColorSpace;
  const grup = new THREE.Group();
  const [w1, w2] = a.jalan.tepi;
  const rangka = new THREE.Mesh(gabung(...[-1, 1].map((s) => gabung(b(kotakHalus(1.6, 10, 1.6, 0.2), '#e9edf4', [0.4, 0.3, 0], { p: [s * 12.9, 4.4, 0] }), ...[1, 3, 5, 7].map((y) => b(kotak(1.64, 0.9, 1.64), y % 4 === 1 ? w1 : w2, 'plastik', { p: [s * 12.9, y, 0] })), b(bola(0.7, 12, 9), '#ffd23c', 'krom', { p: [s * 12.9, 10, 0] }))), b(kotakHalus(26, 3.4, 1.3, 0.2), '#1c2136', 'baja', { p: [0, 8.6, 0] })), BAHAN.serba);
  rangka.castShadow = true;
  const papan = new THREE.Mesh(new THREE.PlaneGeometry(24.6, 3.08), new THREE.MeshBasicMaterial({ map: t }));
  papan.position.set(0, 8.6, -0.7);
  papan.rotation.y = PI;
  grup.add(rangka, papan);
  const q = L.titik(0, 0, 0);
  grup.position.set(q.x, q.y, q.z);
  grup.rotation.y = q.a;
  return grup;
}
