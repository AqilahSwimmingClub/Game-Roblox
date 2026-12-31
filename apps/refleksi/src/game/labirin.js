/** Harta Karun Labirin: jelajahi candi, jawab soal untuk membuka gerbang, hindari penjaga batu, temukan peti emas. */
import * as THREE from 'three';
import { BAHAN, b, bola, gabung, gumpal, kotak, kotakHalus, tabung } from '../../../racing/src/dunia/bahan.js';
import { cemaraDaun, pakis, pohonDaun, semakDaun } from '../../../racing/src/dunia/daun.js';
import { Panggung, benih, putaran, ringan } from '../dunia/mesin.js';
import { mCahaya, terangTanah } from '../dunia/sinema.js';
import { koin, nyawa, pil, sebut } from '../dunia/hud.js';
import { lapis, taruh, terang } from '../dunia/hias.js';
import { PETAK, TEBAL, TINGKAT, buatDenah, dorong } from './denah.js';
import { Stik } from '../../../ekspedisi/src/main/stik.js';
import { h, ikon } from '../../../ekspedisi/src/ui.js';

const { min, max, abs, sin, cos, PI, hypot, floor } = Math;
const DINDING = 2;
const LAJU = 4.6;
const TEMA = [
  { dinding: '#b5ab8c', dinding2: '#93a06c', lantai: '#c2b594', bahan: 'batu', api: '#ffb03a', gerbang: '#2f9e6e', luar: '#6f9e48', bahanLuar: 'rumput', suasana: { langit: { atas: '#2a3f78', tengah: '#e08a50', bawah: '#ffc878', cahaya: '#ffc884', warnaAwan: '#ffb48a', awan: 0.5, surya: [-0.75, 0.5, -0.3] }, hemi: ['#9aaee6', '#5f6048', 0.5], matahari: 1.5, kabut: ['#c98a52', 34, 90], pajanan: 0.95, basah: 0.9, cuaca: 'kunang', jalan: { tepi: [] }, film: { bloom: 0.85, batang: 0.34, sumber: [0.08, 1.14], warnaSinar: '#ffc478', gelap: '#0c1c30', jenuh: 1.12, vinyet: 0.42 } } },
  { dinding: '#6d5f96', dinding2: '#544a86', lantai: '#544d72', bahan: 'cadas', api: '#7ff0ff', gerbang: '#c04fd8', luar: '#2b2546', bahanLuar: 'cadas', suasana: { langit: { atas: '#0c0a26', tengah: '#251d52', bawah: '#40307a', cahaya: '#c9b8ff', warnaAwan: '#3a2f6e', awan: 0.4, bintang: 1, surya: [-0.45, 0.85, 0.3] }, malam: true, hemi: ['#b6a6ff', '#4c3f7c', 1.35], matahari: 1.9, kabut: ['#2a2154', 26, 74], pajanan: 1.1, basah: 1, cuaca: 'kunang', jalan: { tepi: [] }, film: { bloom: 0.95, ambang: 0.95, batang: 0.2, sumber: [0.2, 1.14], warnaSinar: '#a88cff', gelap: '#140a34', terang: '#f4ecff', jenuh: 1.16, vinyet: 0.45 } } },
  { dinding: '#bfe2f2', dinding2: '#93c9e6', lantai: '#dcebf4', bahan: 'salju', api: '#ffb45a', gerbang: '#2f7fd8', luar: '#f3f8fc', bahanLuar: 'salju', suasana: { langit: { atas: '#0f1c4c', tengah: '#35589c', bawah: '#8fb4e0', cahaya: '#c4dcff', warnaAwan: '#6f8fc8', awan: 0.5, bintang: 1, surya: [-0.6, 0.7, -0.3] }, malam: true, hemi: ['#a9c4f6', '#6f8cba', 0.85], matahari: 1.7, kabut: ['#5478b4', 34, 90], pajanan: 0.92, basah: 1, cuaca: 'salju', jalan: { tepi: [] }, film: { bloom: 0.9, ambang: 0.98, batang: 0.16, sumber: [0.1, 1.14], warnaSinar: '#a4d0ff', gelap: '#081c44', terang: '#fff2e2', jenuh: 1.12, vinyet: 0.42 } } },
];

function bangun(d, w, n, r) {
  const padat = [];
  const daun = [];
  const cahaya = [];
  const [lx, lz] = [(d.l - 1) * PETAK, (d.t - 1) * PETAK];
  padat.push(b(kotak(150, 0.5, 130), w.luar, lapis(w.bahanLuar), { p: [lx / 2, -0.45, lz / 2] }), b(kotak(lx + PETAK + 2, 0.4, lz + PETAK + 2), w.lantai, lapis('batu'), { p: [lx / 2, -0.2, lz / 2] }));
  // ubin lantai: warnanya sedikit berbeda, sebagian retak dan miring
  for (let i = 0; i < d.l * d.t; i++) {
    const [x, z] = d.pusat(i);
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) padat.push(b(kotak(1.86, 0.1, 1.86), terang(w.lantai, 0.82 + r() * 0.3), n === 2 ? [0.1, 0.2, 0, -1] : lapis('batu'), { p: [x + a * 0.98, 0.01 + r() * 0.025, z + c * 0.98], r: [0, 0, (r() - 0.5) * 0.012] }));
  }
  const tiang = new Set();
  for (const k of d.dinding) {
    const [a, c] = k.tegak ? [TEBAL, PETAK - TEBAL] : [PETAK - TEBAL, TEBAL];
    const wr = r() < 0.4 ? w.dinding2 : w.dinding;
    padat.push(b(kotak(a, DINDING, c), (_x, y) => terang(wr, 0.68 + 0.36 * (y / DINDING)), n === 2 ? [0.12, 0.16, 0.05, -1] : lapis(w.bahan), { p: [k.x, DINDING / 2, k.z] }), b(kotak(a + 0.16, 0.22, c + 0.16), terang(wr, 1.12), lapis(w.bahan), { p: [k.x, DINDING + 0.06, k.z] }));
    for (const s of [-1, 1]) tiang.add(k.tegak ? `${k.x}|${k.z + (s * PETAK) / 2}` : `${k.x + (s * PETAK) / 2}|${k.z}`);
    // lumut, kristal, atau es menggantung
    if (r() < 0.5) {
      const s = r() < 0.5 ? -1 : 1;
      const [ox, oz] = k.tegak ? [s * 0.45, (r() - 0.5) * 2.4] : [(r() - 0.5) * 2.4, s * 0.45];
      if (n === 0) daun.push(...[r() < 0.5 ? pakis('#4d9a3c', 0.9) : semakDaun('#5da63f', 0.45, 6)].map((g) => taruh(g, k.x + ox * 1.3, 0, k.z + oz, r() * 6)));
      else if (n === 1) for (let i = 0; i < 3; i++) padat.push(b(new THREE.ConeGeometry(0.13 + r() * 0.1, 0.6 + r() * 0.7, 6), ['#7ff0ff', '#ff8ee6', '#b69bff'][floor(r() * 3)], [0.1, 0.1, 0.75, -1], { p: [k.x + ox + (r() - 0.5) * 0.4, 0.3, k.z + oz + (r() - 0.5) * 0.4], r: [(r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7] }));
      else padat.push(b(gumpal(0.42, 2, 0.2, 3), '#fbfdff', 'salju', { p: [k.x + ox, 0.08, k.z + oz], s: [1.3, 0.6, 1.1] }));
    }
  }
  for (const t of tiang) {
    const [x, z] = t.split('|').map(Number);
    padat.push(b(kotakHalus(0.86, DINDING + 0.4, 0.86, 0.1), (_x, y) => terang(w.dinding, 0.66 + 0.4 * (y / DINDING)), lapis(w.bahan), { p: [x, DINDING / 2 + 0.1, z] }), b(kotakHalus(1.04, 0.24, 1.04, 0.07), terang(w.dinding, 1.15), lapis(w.bahan), { p: [x, DINDING + 0.36, z] }));
    if (r() < 0.38) cahaya.push(terangTanah(x, z, 3.6, w.api, 0.9, 0.09), terangTanah(x, z, 1.5, w.api, 0.5, DINDING + 0.5)), padat.push(b(tabung(0.2, 0.1, 0.22, 8), '#4a3a2a', 'baja', { p: [x, DINDING + 0.58, z] }), b(new THREE.ConeGeometry(0.16, 0.5, 8), w.api, [0, 0.6, 1.5, -1], { p: [x, DINDING + 0.92, z] }), b(bola(0.15, 8, 6), '#ffd890', [0, 0.6, 1.6, -1], { p: [x, DINDING + 0.76, z] }));
  }
  // hutan, batu kristal, atau gunungan es di luar tembok
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * PI * 2;
    const [x, z] = [lx / 2 + cos(a) * (lx / 2 + 8 + r() * 9), lz / 2 + sin(a) * (lz / 2 + 8 + r() * 8)];
    if (z > lz + 4) continue; // sisi kamera dibiarkan terbuka
    if (n === 0) daun.push(...[pohonDaun(['#3f8f38', '#57a844', '#2f7a30'], { t: 3 + r() * 2, r: 1.9, benih: i, lebat: 0.55 })].flat(Infinity).map((g) => taruh(g, x, -0.2, z, r() * 6)));
    else if (n === 2) daun.push(...[cemaraDaun('#3d7a5a', true)].flat(Infinity).map((g) => taruh(g, x, -0.2, z, r() * 6, 0.6 + r() * 0.35)));
    else padat.push(taruh(b(new THREE.ConeGeometry(0.8, 4 + r() * 4, 6), ['#5fd8f0', '#c96fe0', '#7a66d8'][i % 3], [0.1, 0.1, 0.35, -1]), x, 0.8, z, r() * 6));
  }
  return [gabung(padat), daun.length ? gabung(daun) : null, gabung(cahaya)];
}
const petiEmas = (w = '#b5742f') => [
  gabung(b(kotakHalus(1.5, 0.75, 1, 0.08), w, 'kayu', { p: [0, 0.4, 0] }), [-0.55, 0, 0.55].map((x) => b(kotak(0.14, 0.8, 1.05), '#ffc42e', 'krom', { p: [x, 0.4, 0] })), b(kotak(1.3, 0.2, 0.8), '#ffd75e', [0.6, 0.3, 0.6, -1], { p: [0, 0.72, 0] })),
  gabung(b(tabung(0.5, 0.5, 1.5, 16, 1).rotateZ(PI / 2), w, 'kayu', { p: [0, 0, 0.5], s: [1, 0.8, 1] }), [-0.55, 0, 0.55].map((x) => b(tabung(0.53, 0.53, 0.14, 16).rotateZ(PI / 2), '#ffc42e', 'krom', { p: [x, 0, 0.5], s: [1, 0.8, 1] })), b(kotakHalus(0.26, 0.3, 0.12, 0.04), '#ffe487', 'krom', { p: [0, -0.02, 1.02] })),
];
/** Penjaga batu: arca kecil bermata menyala, menghadap +z. */
const arca = (n) => gabung(
  b(kotakHalus(0.95, 0.85, 0.75, 0.14), ['#8d9478', '#7d6bb0', '#a9d4ea'][n], 'batu', { p: [0, 0.75, 0] }), b(kotakHalus(1.05, 0.7, 0.8, 0.16), ['#a0a688', '#9483c8', '#c3e4f4'][n], 'batu', { p: [0, 1.5, 0.04] }), b(kotakHalus(1.15, 0.16, 0.9, 0.05), ['#7f866a', '#6a58a0', '#8fc4e0'][n], 'batu', { p: [0, 1.88, 0] }),
  [-1, 1].flatMap((s) => [b(bola(0.12, 10, 8), '#ffdf5a', 'pijar', { p: [s * 0.24, 1.55, 0.42] }), b(kotakHalus(0.26, 0.75, 0.32, 0.08), ['#8d9478', '#7d6bb0', '#a9d4ea'][n], 'batu', { p: [s * 0.62, 0.8, 0.05] }), b(kotakHalus(0.34, 0.36, 0.44, 0.08), ['#7f866a', '#6a58a0', '#8fc4e0'][n], 'batu', { p: [s * 0.25, 0.18, 0.04] })]), b(kotak(0.4, 0.07, 0.06), '#3b3a30', 'batu', { p: [0, 1.28, 0.44] }),
);

export async function mulai(K) {
  const D = new Panggung(K.kanvas, { fov: 50, jauh: 130, luasBayang: 17 });
  const S = { tingkat: 0, x: 0, z: 0, nyawa: 3, permata: 0, gerbang: 0, kebal: 0, sibuk: false, tamat: false, jam: 0, putar: 0 };
  const orang = D.orang(K.karakter);
  const lampu = new THREE.PointLight('#ffd9a0', 0, 13, 1.6);
  D.scene.add(lampu);
  const basah = D.sinema.lapisanBasah(1, 1, { genang: 0.45, skala: 0.55, kuat: 1.25 });
  D.scene.add(basah);
  const tepi = { nyawa: nyawa(3), permata: pil('koin', koin(), 'Permata'), tingkat: pil('', ikon('bendera', 18), 'Lantai') };
  const peta = h('canvas', { class: 'peta', width: 232, height: 232, 'aria-label': 'Peta bagian yang sudah dijelajahi', role: 'img' });
  const kepala = h('i');
  const lingkar = h('div', { class: 'stik' }, kepala);
  const panah = h('div', { class: 'ajar kaca' }, 'Sentuh sisi kiri layar dan geser untuk berjalan');
  K.hud.append(h('div', { class: 'hud-atas' }, tepi.nyawa.o, tepi.permata.o, tepi.tingkat.o, K.tombolMenu()), peta, lingkar, panah);
  setTimeout(() => panah.remove(), 6500);
  tepi.nyawa.isi(3);
  const stik = new Stik({ layar: K.kanvas, stik: lingkar, kepala });
  const tekan = new Set();
  const tombol = (e) => {
    const a = { ArrowLeft: 'kiri', a: 'kiri', ArrowRight: 'kanan', d: 'kanan', ArrowUp: 'atas', w: 'atas', ArrowDown: 'bawah', s: 'bawah' }[e.key];
    if (a) e.type === 'keydown' ? tekan.add(a) : tekan.delete(a);
  };
  addEventListener('keydown', tombol);
  addEventListener('keyup', tombol);

  let d;
  let isi = [];
  let pintu = [];
  let peti = [];
  let jaga = [];
  let uang = [];
  let mUang;
  let dilihat;
  const r = benih((Date.now() % 1e6) + 11);
  function susun(n) {
    for (const m of isi) m.removeFromParent(), m.geometry?.dispose(), m.isInstancedMesh && m.dispose();
    const w = TEMA[n];
    d = buatDenah(TINGKAT[n], r);
    D.suasana(w.suasana);
    const [padat, daun, cahaya] = bangun(d, w, n, r);
    isi = [D.benda(padat), D.benda(cahaya, mCahaya, { bayang: false, terima: false })];
    // lantai basah selebar labirin
    const [bl, bt] = [d.l * PETAK, d.t * PETAK];
    basah.geometry.dispose();
    basah.geometry = new THREE.PlaneGeometry(bl, bt).rotateX(-PI / 2);
    basah.position.set((bl - PETAK) / 2, 0.075, (bt - PETAK) / 2);
    if (daun) isi.push(D.benda(daun, BAHAN.rimbun, { terima: false }));
    const gPintu = gabung(b(kotakHalus(PETAK - TEBAL + 0.05, 2.2, 0.36, 0.08), w.gerbang, [0.2, 0.35, 0.12, -1], { p: [0, 1.1, 0] }), [-1.2, -0.4, 0.4, 1.2].map((x) => b(kotakHalus(0.16, 2.25, 0.48, 0.05), '#ffc42e', 'baja', { p: [x, 1.1, 0] })), b(tabung(0.62, 0.62, 0.56, 24).rotateX(PI / 2), '#ffce3d', 'redup', { p: [0, 1.25, 0] }), b(tabung(0.46, 0.46, 0.6, 24).rotateX(PI / 2), '#0b5d4a', 'plastik', { p: [0, 1.25, 0] }), [-1, 1].flatMap((s) => [b(new THREE.TorusGeometry(0.15, 0.055, 8, 14, PI * 1.35).rotateZ(-PI * 0.42), '#fff6d8', 'pijar', { p: [0, 1.38, s * 0.31] }), b(kotak(0.1, 0.16, 0.06), '#fff6d8', 'pijar', { p: [0, 1.17, s * 0.31] }), b(bola(0.065, 8, 6), '#fff6d8', 'pijar', { p: [0, 0.98, s * 0.31] })]));
    pintu = d.pintu.map((p) => {
      const m = D.benda(gPintu);
      m.position.set(p.x, 0, p.z);
      if (p.tegak) m.rotation.y = PI / 2;
      isi.push(m);
      return Object.assign(p, { m, turun: 0 });
    });
    const buatPeti = (i, besar) => {
      const [x, z] = d.pusat(i);
      const g = new THREE.Group();
      const [a, tutup] = petiEmas(besar ? '#a83a2c' : '#b5742f').map((q) => { const m = new THREE.Mesh(q, BAHAN.serba); m.castShadow = true; g.add(m); return m; });
      tutup.position.set(0, 0.78, -0.5);
      a.receiveShadow = true;
      g.position.set(x, 0.05, z);
      g.scale.setScalar(besar ? 1.25 : 0.72);
      D.scene.add(g);
      isi.push(g);
      return { i, x, z, g, tutup, besar, terbuka: false, buka: 0 };
    };
    peti = [...d.peti.map((i) => buatPeti(i, false)), buatPeti(d.akhir, true)];
    const gJaga = arca(n);
    jaga = d.jaga.map((p) => {
      const m = D.benda(gJaga);
      isi.push(m);
      return { m, titik: p.map((i) => d.pusat(i)), s: 0, arah: 1, panjang: (p.length - 1) * PETAK };
    });
    // permata bertebar di sepanjang lorong
    uang = [];
    for (let i = 0; i < d.l * d.t; i++) if (i !== d.mulai && i !== d.akhir && !d.peti.includes(i) && r() < 0.62) uang.push({ x: d.pusat(i)[0], z: d.pusat(i)[1], ada: true });
    mUang = D.banyak(gabung(b(new THREE.OctahedronGeometry(0.26).scale(1, 1.3, 1), ['#12b868', '#ffab2e', '#f0388f'][n], [0.25, 0.12, 0.14, -1])), max(1, uang.length));
    isi.push(mUang);
    [S.x, S.z] = d.pusat(d.mulai);
    S.muncul = [S.x, S.z];
    dilihat = new Set();
    lampu.color.set(w.api);
    lampu.intensity = (ringan ? 9 : 14) * [0.8, 1, 0.55][n];
    S.hadap = d.buka.has('0-1') ? PI / 2 : 0;
    tepi.tingkat.isi(`${n + 1}/${TINGKAT.length}`);
    sebut(K.hud, TINGKAT[n].nama);
    D.kamera.userData.siap = false;
  }

  let G;
  let hidup = true;
  let jedaMenu = false;
  let jedaSoal = false;
  const atur = () => G?.jeda(jedaMenu || jedaSoal);
  async function tanya(o) {
    jedaSoal = true;
    stik.lepas();
    tekan.clear();
    atur();
    const j = await K.tanya(o);
    if (!hidup) return null;
    jedaSoal = false;
    atur();
    return j;
  }
  async function bukaGerbang(p) {
    const j = await tanya();
    // mundur selangkah supaya gerbangnya tidak langsung tersentuh lagi
    const [a, c] = d.pusat(p.dari);
    const [dx, dz] = [a - p.x, c - p.z];
    const m = hypot(dx, dz) || 1;
    const sisi = (S.x - p.x) * dx + (S.z - p.z) * dz >= 0 ? 1 : -1;
    S.x = p.x + (dx / m) * sisi * 1.25;
    S.z = p.z + (dz / m) * sisi * 1.25;
    S.kebal = 1.2;
    if (!j) return;
    if (!j.benar) return sebut(K.hud, 'Gerbang masih terkunci. Coba soal berikutnya!');
    p.terbuka = true;
    S.gerbang++;
    S.muncul = d.pusat(p.dari);
    K.suara.buka();
    D.percik(p.x, 1.4, p.z, '#ffd54a', 26, 5);
    sebut(K.hud, 'Gerbang terbuka!');
  }
  async function tertangkap() {
    S.nyawa--;
    tepi.nyawa.isi(S.nyawa);
    K.suara.salah();
    D.percik(S.x, 1, S.z, '#ff8d5c', 18, 5);
    [S.x, S.z] = S.muncul;
    S.kebal = 2.5;
    D.kamera.userData.siap = false;
    if (S.nyawa > 0) return sebut(K.hud, 'Kena penjaga! Kembali ke pos terakhir');
    sebut(K.hud, 'Jawab soal untuk memulihkan nyawa!');
    let benar = false;
    for (let i = 0; i < 3 && !benar; i++) {
      const j = await tanya({ wajib: true });
      if (!j) return;
      benar = j.benar;
    }
    if (!benar) return tamat(false);
    S.nyawa = 3;
    S.kebal = 2.5;
    tepi.nyawa.isi(3);
  }
  const skor = () => S.permata * 10 + S.gerbang * 100 + S.tingkat * 300 + S.nyawa * 50;
  function tamat(menang) {
    if (S.tamat) return;
    S.tamat = true;
    if (menang) S.tingkat = TINGKAT.length;
    K.selesai({ judul: menang ? 'Semua harta ditemukan!' : 'Penjelajahan selesai', menang, skor: skor(), rincian: [['Gerbang dibuka', S.gerbang], ['Permata', S.permata]] });
  }
  async function ambilPeti(p) {
    p.terbuka = true;
    const n = p.besar ? 30 : 8;
    S.permata += n;
    K.suara.mutiara();
    D.percik(p.x, 1, p.z, '#ffd54a', p.besar ? 50 : 20, p.besar ? 7 : 5);
    sebut(K.hud, p.besar ? 'Peti emas ditemukan!' : `Peti rahasia! +${n} permata`);
    if (!p.besar) return;
    S.sibuk = true;
    K.suara.juara();
    await new Promise((x) => setTimeout(x, 2300));
    if (!hidup) return;
    if (S.tingkat + 1 >= TINGKAT.length) return tamat(true);
    S.tingkat++;
    susun(S.tingkat);
    S.sibuk = false;
    S.kebal = 1.5;
  }

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v3 = new THREE.Vector3();
  const satu = new THREE.Vector3(1, 1, 1);
  const Y = new THREE.Vector3(0, 1, 0);
  const g2 = peta.getContext('2d');
  let jamPeta = 0;
  function gambarPeta() {
    const u = 216 / max(d.l, d.t);
    const [ox, oz] = [(232 - u * d.l) / 2, (232 - u * d.t) / 2];
    g2.clearRect(0, 0, 232, 232);
    for (const i of dilihat) (g2.fillStyle = '#e9e2c8'), g2.fillRect(ox + (i % d.l) * u, oz + floor(i / d.l) * u, u, u);
    g2.strokeStyle = '#4a4432';
    g2.lineWidth = 5;
    g2.beginPath();
    for (const w of d.dinding) {
      const [x, z] = [(w.x / PETAK + 0.5) * u + ox, (w.z / PETAK + 0.5) * u + oz];
      const p = d.petakDi(w.x - (w.tegak ? 1 : 0), w.z - (w.tegak ? 0 : 1));
      const s = d.petakDi(w.x + (w.tegak ? 1 : 0), w.z + (w.tegak ? 0 : 1));
      if (!dilihat.has(p) && !dilihat.has(s)) continue;
      w.tegak ? (g2.moveTo(x, z - u / 2), g2.lineTo(x, z + u / 2)) : (g2.moveTo(x - u / 2, z), g2.lineTo(x + u / 2, z));
    }
    g2.stroke();
    const titik = (x, z, w, j) => ((g2.fillStyle = w), g2.beginPath(), g2.arc((x / PETAK + 0.5) * u + ox, (z / PETAK + 0.5) * u + oz, j, 0, 7), g2.fill());
    for (const p of d.pintu) if (!p.terbuka && (dilihat.has(p.dari) || dilihat.has(p.ke))) titik(p.x, p.z, '#ff9d1e', 8);
    const e = peti.at(-1);
    titik(e.x, e.z, '#ffce3d', 9 + sin(S.jam * 5) * 2);
    titik(S.x, S.z, '#1f8fff', 9);
  }
  function langkah(dt) {
    S.jam += dt;
    S.kebal = max(0, S.kebal - dt);
    let [jx, jz] = [stik.x || (tekan.has('kanan') ? 1 : 0) - (tekan.has('kiri') ? 1 : 0), stik.y || (tekan.has('bawah') ? 1 : 0) - (tekan.has('atas') ? 1 : 0)];
    const p = hypot(jx, jz);
    if (p > 1) (jx /= p), (jz /= p);
    if (S.sibuk || S.tamat) jx = jz = 0;
    const laju = min(1, p) * LAJU * (jx || jz ? 1 : 0);
    let kena = null;
    [S.x, S.z, kena] = dorong(d, S.x + jx * LAJU * dt, S.z + jz * LAJU * dt, 0.42);
    if (laju > 0.3) S.hadap = Math.atan2(jx, jz);
    const petak = d.petakDi(S.x, S.z);
    dilihat.add(petak);
    if (kena && !S.sibuk && !S.tamat) void bukaGerbang(kena);
    // penjaga
    for (const j of jaga) {
      j.s += j.arah * (1.7 + S.tingkat * 0.25) * dt;
      if (j.s > j.panjang) (j.s = j.panjang), (j.arah = -1);
      if (j.s < 0) (j.s = 0), (j.arah = 1);
      const i = min(j.titik.length - 2, floor(j.s / PETAK));
      const f = j.s / PETAK - i;
      const [a, c] = [j.titik[i], j.titik[i + 1]];
      const [x, z] = [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f];
      const t = Math.atan2((c[0] - a[0]) * j.arah, (c[1] - a[1]) * j.arah) - j.m.rotation.y;
      j.m.rotation.y += Math.atan2(sin(t), cos(t)) * min(1, dt * 7);
      j.m.position.set(x, abs(sin(S.jam * 6)) * 0.1, z);
      j.m.rotation.z = sin(S.jam * 6) * 0.06;
      if (!S.kebal && !S.sibuk && !S.tamat && hypot(x - S.x, z - S.z) < 1) {
        void tertangkap();
        break;
      }
    }
    for (const x of peti) {
      if (!x.terbuka && !S.sibuk && !S.tamat && hypot(x.x - S.x, x.z - S.z) < (x.besar ? 1.5 : 1.1)) void ambilPeti(x);
      x.buka += ((x.terbuka ? 1 : 0) - x.buka) * min(1, dt * 5);
      x.tutup.rotation.x = -x.buka * 1.9;
      if (x.besar) x.g.position.y = 0.05 + (x.terbuka ? 0 : abs(sin(S.jam * 2.4)) * 0.08);
    }
    for (const x of pintu) if (x.terbuka && x.turun < 1) (x.turun = min(1, x.turun + dt * 1.1)), (x.m.position.y = -2.7 * x.turun), (x.m.visible = x.turun < 1);
    let n = 0;
    q.setFromAxisAngle(Y, S.jam * 2.2);
    for (const c of uang) {
      if (!c.ada) continue;
      if (hypot(c.x - S.x, c.z - S.z) < 0.9) {
        c.ada = false;
        S.permata++;
        K.suara.tekan();
        D.percik(c.x, 0.9, c.z, '#ffe487', 7, 3);
        continue;
      }
      mUang.setMatrixAt(n++, m4.compose(v3.set(c.x, 0.75 + sin(S.jam * 3 + c.x) * 0.1, c.z), q, satu));
    }
    mUang.count = n;
    mUang.instanceMatrix.needsUpdate = true;
    tepi.permata.isi(String(S.permata));
    let t = (S.hadap ?? 0) - orang.obj.rotation.y;
    t = Math.atan2(sin(t), cos(t));
    orang.obj.rotation.y += t * min(1, dt * 12);
    orang.gerak(dt, 'jalan', { v: laju * 1.25, sorak: S.sibuk ? 1 : 0 });
    orang.obj.position.set(S.x, 0.06, S.z);
    orang.obj.visible = !(S.kebal > 0.05 && S.nyawa < 3 && floor(S.kebal * 9) % 2);
    orang.bulat.position.set(S.x, 0.09, S.z);
    lampu.position.set(S.x, 2.6, S.z + 0.6);
    const k = D.kamera;
    const j = k.aspect < 1 ? 1.02 : 0.8;
    v3.set(S.x, 10 * j, S.z + 6.6 * j);
    if (k.userData.siap) k.position.lerp(v3, min(1, dt * 7));
    else (k.userData.siap = true), k.position.copy(v3);
    k.lookAt(k.position.x, 0.9, k.position.z - 6.6 * j);
    if ((jamPeta -= dt) <= 0) (jamPeta = 0.12), gambarPeta();
    D.titikCuaca = (D.titikCuaca ?? new THREE.Vector3()).set(S.x, 3, S.z);
    D.bingkai(dt, orang.obj.position);
  }
  susun(0);
  langkah(0.016);
  await D.siap();
  K.suara.mulai();
  G = putaran(langkah);
  K.hud.game = { S, D, denah: () => d, jaga: () => jaga, ke: (x, z) => ((S.x = x), (S.z = z)), susun: (n) => ((S.tingkat = n), susun(n)) };
  return {
    jeda: (x) => ((jedaMenu = x), stik.lepas(), tekan.clear(), atur()),
    henti() {
      hidup = false;
      G.henti();
      stik.henti();
      removeEventListener('keydown', tombol);
      removeEventListener('keyup', tombol);
      D.buang();
    },
  };
}
