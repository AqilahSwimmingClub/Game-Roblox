/** Jaga Benteng: pasang menara di tapak batu, halau monster lumpur. Koin datang dari menjawab soal. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BAHAN, b, bola, gabung, gumpal, kapsul, kotak, kotakHalus, tabung } from '../../../racing/src/dunia/bahan.js';
import { cemaraDaun, palemDaun, pohonDaun, rumputDaun, semakDaun } from '../../../racing/src/dunia/daun.js';
import { Panggung, benih, putaran } from '../dunia/mesin.js';
import { mCahaya, terangTanah } from '../dunia/sinema.js';
import { koin, nyawa, pil, sebut } from '../dunia/hud.js';
import { batu, bonekaSalju, bukit, lapis, rumah, taruh, terang } from '../dunia/hias.js';
import { GELOMBANG, MENARA, MUSUH, PETA, Tempur } from './tempur.js';
import { h, ikon } from '../../../ekspedisi/src/ui.js';

const { min, max, abs, sin, cos, PI, hypot } = Math;
const jalan = { tepi: [] };
/** Senja di lembah, matahari terbenam di gurun, malam bersalju: lampu desa dan obor jadi sumber cahayanya. */
const SUASANA = [
  { langit: { atas: '#33508f', tengah: '#f2a765', bawah: '#ffd48a', cahaya: '#ffd08a', warnaAwan: '#ffc9a0', awan: 0.5, surya: [-0.7, 0.42, -0.35] }, hemi: ['#a9b8ee', '#6a6a4a', 0.5], matahari: 2.1, kabut: ['#e9a868', 50, 140], pajanan: 0.95, basah: 0.75, cuaca: 'kunang', jalan, film: { bloom: 0.75, batang: 0.3, sumber: [0.06, 1.12], warnaSinar: '#ffc070', gelap: '#101c34', jenuh: 1.12 } },
  { langit: { atas: '#3a3f86', tengah: '#f08a55', bawah: '#ffc27a', cahaya: '#ffb070', warnaAwan: '#ff9f7a', awan: 0.3, surya: [-0.7, 0.4, -0.35] }, hemi: ['#c4b0e4', '#8a6448', 0.5], matahari: 2.1, kabut: ['#ea9a62', 50, 140], pajanan: 0.88, basah: 0.55, cuaca: 'debu', jalan, film: { bloom: 0.7, batang: 0.34, sumber: [0.06, 1.12], warnaSinar: '#ff9f58', gelap: '#22123a', jenuh: 1.12 } },
  { langit: { atas: '#0e1a44', tengah: '#34508c', bawah: '#8f9fd0', cahaya: '#bcd0ff', warnaAwan: '#6f80b8', awan: 0.5, bintang: 1, surya: [-0.6, 0.6, -0.3] }, hemi: ['#a3b8f0', '#6f80ae', 0.85], matahari: 1.7, kabut: ['#5a6ea8', 50, 140], pajanan: 0.95, basah: 0.85, cuaca: 'salju', malam: true, jalan, film: { bloom: 0.9, ambang: 0.95, batang: 0.12, sumber: [0.06, 1.12], warnaSinar: '#a8c4ff', gelap: '#0a1a40', terang: '#fff0dc', jenuh: 1.12 } },
];
const WARNA = [{ tanah: '#7fae4b', bahan: 'rumput', jalan: '#c9a574', tepi: '#9a9482' }, { tanah: '#e2bf80', bahan: 'pasir', jalan: '#b98650', tepi: '#c9a06a' }, { tanah: '#f1f6fb', bahan: 'salju', jalan: '#a9b6c4', tepi: '#8d9bab' }];
let peta = -1; // main lagi = peta berikutnya

function lembah(n, P) {
  const r = benih(n * 31 + 7);
  const w = WARNA[n];
  const T = new Tempur(P);
  const padat = [b(kotak(130, 0.6, 110), w.tanah, lapis(w.bahan), { p: [0, -0.35, 0] })];
  const daun = [];
  const jarakJalan = (x, z) => { let d = 99; for (let s = 0; s < T.panjang; s += 0.4) { const p = T.titik(s); d = min(d, hypot(p.x - x, p.z - z)); } return d; };
  // jalan: lempeng lurus dengan ujung bulat, tepinya batu kecil
  P.jalur.forEach(([x, z], i) => {
    padat.push(b(tabung(1.15, 1.15, 0.1, 24), w.jalan, lapis('tanah'), { p: [x, 0, z] }));
    if (!i) return;
    const [a, c] = P.jalur[i - 1];
    padat.push(b(kotak(abs(x - a) || 2.3, 0.1, abs(z - c) || 2.3), w.jalan, lapis('tanah'), { p: [(x + a) / 2, 0, (z + c) / 2] }));
  });
  for (let s = 0; s < T.panjang; s += 0.75) {
    const p = T.titik(s);
    for (const k of [-1, 1]) {
      const [x, z] = [p.x - p.dz * k * 1.25, p.z + p.dx * k * 1.25];
      if (jarakJalan(x, z) > 1.1) padat.push(b(gumpal(0.13 + r() * 0.1, 1, 0.3, 1 + ((s * 7) % 5)), terang(w.tepi, 0.85 + r() * 0.3), 'batu', { p: [x, 0.06, z], s: [1.2, 0.8, 1] }));
    }
  }
  // tapak menara
  for (const [x, z] of P.tapak) padat.push(b(tabung(1.05, 1.15, 0.24, 28), '#b9b4a8', lapis('batu'), { p: [x, 0.1, z] }), b(tabung(0.86, 0.86, 0.06, 28), '#d6d0c0', lapis('beton'), { p: [x, 0.25, z] }));
  // hutan, bukit, dan desa di sekeliling
  const bebas = (x, z) => jarakJalan(x, z) > 2.2 && P.tapak.every(([a, c]) => hypot(a - x, c - z) > 2);
  const POHON = [
    () => pohonDaun(['#5fae3e', '#7cc552', '#4a9636'], { t: 2.6 + r(), r: 1.5, benih: 1 + Math.floor(r() * 9), lebat: 0.6 }),
    () => palemDaun('#5aa53c', 4 + r() * 1.5),
    () => cemaraDaun('#3d7a5a', true),
  ][n];
  for (let i = 0; i < 150; i++) {
    const [x, z] = [(r() - 0.5) * 64, (r() - 0.62) * 46];
    const dalam = abs(x) < 15 && z > -9 && z < 9;
    if (!bebas(x, z) || (abs(x) < 15 && z > 7.5 && z < 22) || (dalam && r() < 0.72)) continue;
    const a = r() * 6;
    if (dalam || r() < 0.3) (n === 1 ? padat : daun).push(...[n === 1 ? batu(0.3 + r() * 0.5, '#c79a62', i) : n === 2 ? batu(0.3 + r() * 0.4, '#a9b8c8', i) : r() < 0.5 ? semakDaun('#5da63f', 0.6, 8) : rumputDaun('#8fc24e', 0.9, 3)].map((g) => (n === 2 ? (padat.push(taruh(g, x, 0, z, a)), null) : taruh(g, x, 0, z, a))).filter(Boolean));
    else daun.push(...[POHON()].flat(Infinity).map((g) => taruh(g, x, 0, z, a, n === 2 ? 0.55 + r() * 0.2 : 0.95)));
  }
  for (let i = 0; i < 7; i++) padat.push(taruh(bukit(13 + r() * 7, 9 + r() * 8, ['#6fa352', '#d3a565', '#e6eff7'][n], i + 2), -48 + i * 16, -2, -40 - r() * 10));
  for (const [x, z, a] of [[-13, -12.5, -PI / 2], [6, -12, -PI / 2]]) padat.push(...rumah(['#f1e2c4', '#ecd2a4', '#9b6b43'][n], ['#b1492f', '#3f8f94', '#eef5fb'][n], { l: 4, p: 5.4, t: 2.2 }).map((g) => taruh(g, x, 0, z, a, 0.8)));
  if (n === 2) padat.push(...bonekaSalju().map((g) => taruh(g, -5, 0, 7.5, -PI / 2, 0.9)));
  // benteng
  const [bx, bz] = P.jalur.at(-1);
  const tb = '#d9cdb4';
  const at = ['#c8452f', '#2f7f93', '#3f63b5'][n];
  const menaraKecil = (x, z, t) => [
    b(tabung(0.75, 0.85, t, 14), tb, lapis('batu'), { p: [bx + x, t / 2, bz + z] }), b(tabung(0.95, 0.8, 0.35, 14), terang(tb, 0.9), lapis('batu'), { p: [bx + x, t, bz + z] }),
    b(new THREE.ConeGeometry(1.05, 1.5, 14), at, 'kayu', { p: [bx + x, t + 0.9, bz + z] }), b(tabung(0.03, 0.03, 0.9, 5), '#6b4a30', 'kayu', { p: [bx + x, t + 2, bz + z] }), b(kotak(0.6, 0.32, 0.03), '#ffce3d', 'kain', { p: [bx + x + 0.32, t + 2.25, bz + z] }),
  ];
  padat.push(
    b(kotak(3.4, 2.6, 4), tb, lapis('batu'), { p: [bx + 1.7, 1.3, bz] }), b(kotak(0.2, 1.7, 1.5), '#5a3a22', 'kayu', { p: [bx - 0.04, 0.85, bz] }), b(tabung(0.75, 0.75, 0.2, 16, 1).rotateZ(PI / 2), '#5a3a22', 'kayu', { p: [bx - 0.04, 1.7, bz] }),
    ...Array.from({ length: 5 }, (_, i) => b(kotak(0.5, 0.45, 0.45), terang(tb, 0.95), lapis('batu'), { p: [bx + 0.2, 2.8, bz - 1.6 + i * 0.8] })), b(kotak(2.4, 1.8, 2.4), terang(tb, 1.05), lapis('batu'), { p: [bx + 2, 3.4, bz] }), b(new THREE.ConeGeometry(2, 1.6, 4).rotateY(PI / 4), at, 'kayu', { p: [bx + 2, 5, bz] }),
    ...menaraKecil(0, -2, 3.2), ...menaraKecil(0, 2, 3.2), ...menaraKecil(3.4, -2, 3.8), ...menaraKecil(3.4, 2, 3.8),
  );
  // lampu taman di tikungan dan obor di gapura benteng; jalan batunya basah
  const cahaya = [];
  const [api, api2] = [['#ffb04a', '#ff9a4a', '#ffc070'][n], ['#ffd07a', '#ffb870', '#ffe0a0'][n]];
  for (let s = 2.5; s < T.panjang - 1; s += 4.6) {
    const p = T.titik(s);
    for (const k of [1, -1]) {
      const [x, z] = [p.x - p.dz * k * 1.85, p.z + p.dx * k * 1.85];
      if (jarakJalan(x, z) < 1.6 || P.tapak.some(([a, c]) => hypot(a - x, c - z) < 1.7)) continue;
      padat.push(b(tabung(0.05, 0.08, 1.5, 7), '#2d2a28', 'baja', { p: [x, 0.75, z] }), b(kotakHalus(0.3, 0.36, 0.3, 0.06), api2, [0, 0.5, 1.5, -1], { p: [x, 1.62, z] }), b(new THREE.ConeGeometry(0.3, 0.2, 4).rotateY(PI / 4), '#2d2a28', 'baja', { p: [x, 1.9, z] }));
      cahaya.push(terangTanah(x, z, 3.2, api, 1, 0.09));
      break;
    }
  }
  for (const z of [-2, 2]) padat.push(b(new THREE.ConeGeometry(0.17, 0.55, 8), api, [0, 0.5, 1.6, -1], { p: [bx + 0.05, 2.1, bz + z * 0.62] })), cahaya.push(terangTanah(bx - 1, bz + z * 0.8, 3, api, 1, 0.09));
  const petak = [];
  P.jalur.forEach(([x, z], i) => {
    const kotakAir = (l, p, a, c) => petak.push(new THREE.PlaneGeometry(l, p).rotateX(-PI / 2).translate(a, 0.075, c));
    kotakAir(2, 2, x, z);
    if (!i) return;
    const [a, c] = P.jalur[i - 1];
    kotakAir(x === a ? 2 : abs(x - a) - 2, x === a ? abs(z - c) - 2 : 2, (x + a) / 2, (z + c) / 2);
  });
  const air = mergeGeometries(petak);
  air.attributes.uv.array.fill(0.5);
  return [gabung(padat), gabung(daun), gabung(cahaya), air];
}

const kerah = (i) => ['#8c97a3', '#2f8fd8', '#ffb52e'][i - 1];
/** Menara: [bagian diam, bagian yang berputar]; kepala menghadap +z. */
const BENTUK = {
  ketapel: (t) => [gabung(b(kotakHalus(1.25, 0.5, 1.25, 0.1), '#8a5a34', 'kayu', { p: [0, 0.5, 0] }), b(tabung(0.42, 0.55, 0.9, 12), '#a56d3e', 'kayu', { p: [0, 1.1, 0] }), b(tabung(0.62, 0.62, 0.12, 16), kerah(t), 'baja', { p: [0, 1.5, 0] })), gabung([-1, 1].map((s) => b(tabung(0.08, 0.11, 1.1, 8), '#7a4a28', 'kayu', { p: [s * 0.38, 2.05, 0], r: [0, 0, -s * 0.3] })), b(kotakHalus(0.35, 0.3, 1.1, 0.08), '#8a5a34', 'kayu', { p: [0, 1.68, 0] }), b(gumpal(0.24 + t * 0.05, 1, 0.2, 3), '#8f938c', 'batu', { p: [0, 1.98, -0.15] }), [-1, 1].map((s) => b(kotak(0.05, 0.05, 0.75), '#e4d3a8', 'kain', { p: [s * 0.27, 2.35, -0.15], r: [0.75, s * 0.55, 0] })))],
  air: (t) => [gabung(b(tabung(0.95, 1.05, 0.5, 20), '#cfd9de', 'batu', { p: [0, 0.5, 0] }), b(tabung(0.8, 0.8, 0.1, 20), '#3fb6e8', [0.2, 0.08, 0.1, -1], { p: [0, 0.74, 0] }), b(tabung(0.22, 0.3, 1.1, 12), '#e6edf0', 'batu', { p: [0, 1.2, 0] }), b(tabung(0.62, 0.25, 0.25, 18), kerah(t), 'baja', { p: [0, 1.75, 0] }), b(tabung(0.52, 0.52, 0.08, 18), '#5fd0f5', [0.2, 0.08, 0.15, -1], { p: [0, 1.88, 0] })), gabung(b(bola(0.3 + t * 0.05, 16, 12), '#7fe0ff', [0.1, 0.05, 0.35, -1], { p: [0, 2.3, 0] }), b(tabung(0.09, 0.16, 0.55, 10).rotateX(PI / 2), '#dfe9ee', 'krom', { p: [0, 2.3, 0.45] }))],
  roket: (t) => [gabung(b(kotakHalus(1.3, 0.45, 1.3, 0.1), '#5b4a8a', 'plastik', { p: [0, 0.48, 0] }), b(tabung(0.35, 0.6, 0.7, 12), '#7461ab', 'plastik', { p: [0, 1, 0] }), b(tabung(0.66, 0.66, 0.12, 16), kerah(t), 'baja', { p: [0, 1.38, 0] })), gabung(b(kotakHalus(0.9, 0.35, 0.8, 0.1), '#41357a', 'plastik', { p: [0, 1.6, 0] }), Array.from({ length: t + 1 }, (_, i) => { const x = (i - t / 2) * 0.36; return [b(tabung(0.14, 0.14, 0.9, 10), ['#ef4f4a', '#ffce3d', '#3da5f4', '#43c97b'][i], 'plastik', { p: [x, 2.1, 0.2], r: [0.5, 0, 0] }), b(new THREE.ConeGeometry(0.19, 0.35, 10), '#fff6e0', 'plastik', { p: [x, 2.62, 0.48], r: [0.5, 0, 0] })]; }))],
};
const mata = (r, y, z, s) => [-1, 1].flatMap((k) => [b(bola(r, 12, 9), '#ffffff', 'plastik', { p: [k * s, y, z] }), b(bola(r * 0.55, 10, 8), '#1b2229', 'kaca', { p: [k * s, y, z + r * 0.62] })]);
/** Monster menghadap +z, tinggi sekitar 1, asalnya di tanah. */
const MONSTER = {
  lumpur: () => gabung(b(gumpal(0.62, 3, 0.12, 4), (_x, y) => terang('#7a5bd0', 0.75 + 0.35 * (y + 0.6)), [0.05, 0.16, 0.06, -1], { p: [0, 0.46, 0], s: [1.05, 0.88, 1] }), mata(0.17, 0.68, 0.44, 0.22), b(kapsul(0.05, 0.2, 4, 8).rotateZ(PI / 2), '#3a2470', 'plastik', { p: [0, 0.4, 0.6] })),
  kumbang: () => gabung(b(bola(0.5, 16, 12), (x) => new THREE.Color(abs(x) < 0.05 ? '#23303c' : '#ff7a2e'), 'cat', { p: [0, 0.48, -0.08], s: [1, 0.8, 1.15] }), b(bola(0.28, 12, 10), '#23303c', 'plastik', { p: [0, 0.45, 0.5] }), mata(0.11, 0.56, 0.7, 0.13), [-1, 1].flatMap((s) => [b(tabung(0.02, 0.02, 0.4, 5), '#23303c', 'plastik', { p: [s * 0.13, 0.82, 0.62], r: [0.5, 0, -s * 0.4] }), ...[-0.35, 0, 0.35].map((z) => b(tabung(0.04, 0.04, 0.4, 6), '#23303c', 'plastik', { p: [s * 0.5, 0.16, z], r: [0, 0, s * 0.7] }))])),
  gendut: () => gabung(b(gumpal(0.62, 3, 0.1, 8), (_x, y) => terang('#2fa38a', 0.72 + 0.35 * (y + 0.6)), [0.05, 0.16, 0.06, -1], { p: [0, 0.5, 0], s: [1.15, 0.92, 1.1] }), mata(0.13, 0.78, 0.5, 0.2), b(kapsul(0.05, 0.3, 4, 8).rotateZ(PI / 2), '#0f4f42', 'plastik', { p: [0, 0.5, 0.68] }), [-1, 1].map((s) => b(new THREE.ConeGeometry(0.11, 0.3, 8), '#f4e6b4', 'kulit', { p: [s * 0.34, 1.08, 0.05], r: [0, 0, -s * 0.35] }))),
  raja: () => gabung(b(gumpal(0.62, 3, 0.1, 12), (_x, y) => terang('#c2417e', 0.72 + 0.35 * (y + 0.6)), [0.05, 0.16, 0.08, -1], { p: [0, 0.5, 0], s: [1.15, 0.95, 1.1] }), mata(0.15, 0.74, 0.5, 0.21), b(kapsul(0.06, 0.34, 4, 8).rotateZ(PI / 2), '#5c1237', 'plastik', { p: [0, 0.44, 0.69] }), b(tabung(0.36, 0.32, 0.2, 14), '#ffc42e', 'krom', { p: [0, 1.12, 0] }), Array.from({ length: 6 }, (_, i) => b(new THREE.ConeGeometry(0.08, 0.22, 6), '#ffc42e', 'krom', { p: [cos(i * 1.047) * 0.32, 1.3, sin(i * 1.047) * 0.32] }))),
};
const PELURU = {
  ketapel: () => gabung(b(gumpal(0.2, 1, 0.2, 2), '#9a9f97', 'batu')),
  air: () => gabung(b(bola(0.2, 12, 9), '#7fe0ff', [0.1, 0.05, 0.5, -1])),
  roket: () => gabung(b(tabung(0.1, 0.1, 0.5, 8).rotateX(PI / 2), '#ef4f4a', 'plastik'), b(new THREE.ConeGeometry(0.14, 0.26, 8).rotateX(PI / 2), '#fff6e0', 'plastik', { p: [0, 0, 0.36] }), b(bola(0.13, 8, 6), '#ffd23c', 'pijar', { p: [0, 0, -0.32] })),
};

export async function mulai(K) {
  peta = (peta + 1) % PETA.length;
  const P = PETA[peta];
  const D = new Panggung(K.kanvas, { fov: 46, jauh: 170, luasBayang: 22 });
  D.suasana(SUASANA[peta]);
  const [padat, daun, cahaya, air] = lembah(peta, P);
  D.benda(cahaya, mCahaya, { bayang: false, terima: false });
  D.scene.add(D.sinema.lapisanBasah(0, 0, { geo: air, genang: 0.5, skala: 0.6, kuat: 1.2 }));
  D.titikCuaca = new THREE.Vector3(1, 5, 0);
  D.benda(padat);
  D.benda(daun, BAHAN.rimbun, { terima: false });
  const orang = D.orang(K.karakter);
  const [bx, bz] = P.jalur.at(-1);
  orang.obj.position.set(bx + 1.1, 2.6, bz + 1.1);
  orang.obj.rotation.y = -PI / 2;
  orang.obj.scale.multiplyScalar(0.8);

  const T = new Tempur(P);
  const jatah = max(2, Math.ceil(K.sisaSoal() / GELOMBANG));
  const S = { jatah: jatah + 1, cepat: 1, pilih: null, tapak: null, tamat: false, sorak: 0 };
  const monster = Object.fromEntries(Object.entries(MONSTER).map(([n, f]) => [n, D.banyak(f(), n === 'raja' ? 2 : 24)]));
  for (const m of Object.values(monster)) m.setColorAt(0, new THREE.Color('#fff'));
  const peluru = Object.fromEntries(Object.entries(PELURU).map(([n, f]) => [n, D.banyak(f(), 30)]));
  const polos = (w, o = {}) => new THREE.MeshBasicMaterial({ color: w, fog: false, ...o });
  const papan = [D.banyak(new THREE.PlaneGeometry(1, 0.16), 50, polos('#1b2229', { depthTest: false }), { bayang: false, terima: false }), D.banyak(new THREE.PlaneGeometry(1, 0.1), 50, polos('#ffffff', { depthTest: false }), { bayang: false, terima: false })];
  papan.forEach((m, i) => (m.renderOrder = 5 + i));
  papan[1].setColorAt(0, new THREE.Color('#fff'));
  const cincin = D.benda(new THREE.RingGeometry(0.95, 1, 64).rotateX(-PI / 2), polos('#ffffff', { transparent: true, opacity: 0.85, depthWrite: false }), { bayang: false, terima: false });
  const lingkar = D.benda(new THREE.CircleGeometry(1, 48).rotateX(-PI / 2), polos('#7dffd0', { transparent: true, opacity: 0.16, depthWrite: false }), { bayang: false, terima: false });
  cincin.visible = lingkar.visible = false;
  const tanda = D.banyak(new THREE.RingGeometry(0.62, 0.78, 32).rotateX(-PI / 2), P.tapak.length, polos('#ffe27a', { transparent: true, opacity: 0.9, depthWrite: false }), { bayang: false, terima: false });
  const rupa = new Map();
  const geo = new Map();
  const bentukMenara = (j, t) => geo.get(j + t) ?? geo.set(j + t, BENTUK[j](t)).get(j + t);

  // ── tampilan ──
  const tepi = { nyawa: pil('nyawa', null, 'Kekuatan benteng'), koin: pil('koin', koin(), 'Koin'), gel: pil('', ikon('bendera', 18), 'Gelombang') };
  const tSoal = h('button', { type: 'button', class: 'tbl kuning', onclick: () => void jawab() }, '');
  const tMulai = h('button', { type: 'button', class: 'tbl hijau', onclick: () => gelombang() }, '');
  const tCepat = h('button', { type: 'button', class: 'tbl polos', onclick: () => ((S.cepat = S.cepat === 1 ? 2 : 1), segar()) }, '');
  const bawah = h('div', { class: 'bawah' });
  K.hud.append(h('div', { class: 'hud-atas' }, tepi.nyawa.o, tepi.koin.o, tepi.gel.o, K.tombolMenu()), bawah);
  const hati = nyawa(1);
  hati.isi(1);
  tepi.nyawa.o.prepend(hati.o.firstChild);
  let tampil = '';
  function segar() {
    tepi.nyawa.isi(String(T.nyawa));
    tepi.koin.isi(String(T.koin));
    tepi.gel.isi(`${T.gelombang}/${GELOMBANG}`);
    const kunci = [S.tapak, S.pilih?.id, S.pilih?.tingkat, T.koin, T.berjalan, S.jatah, S.cepat, T.gelombang, S.tamat].join();
    if (kunci === tampil) return;
    tampil = kunci;
    if (S.tamat) return bawah.replaceChildren();
    if (S.tapak !== null && !S.pilih) {
      return bawah.replaceChildren(h('div', { class: 'menara-pilih kaca' }, ...Object.entries(MENARA).map(([j, M]) => h('button', { type: 'button', 'data-menara': j, disabled: T.koin < M.harga, onclick: () => pasang(j) }, M.nama, h('small', null, M.ket), h('small', null, `${M.harga} koin`))), h('button', { type: 'button', onclick: lepasPilih }, 'Batal')));
    }
    if (S.pilih) {
      const u = T.harga(S.pilih);
      return bawah.replaceChildren(h('div', { class: 'menara-pilih kaca' },
        h('button', { type: 'button', 'data-naik': '', disabled: u === null || T.koin < u, onclick: naik }, u === null ? 'Sudah maksimal' : `Perkuat ke ${S.pilih.tingkat + 1}`, u === null ? null : h('small', null, `${u} koin`)),
        h('button', { type: 'button', onclick: jual }, 'Jual', h('small', null, `+${T.nilaiJual(S.pilih)} koin`)), h('button', { type: 'button', onclick: lepasPilih }, 'Tutup')));
    }
    tSoal.textContent = S.jatah > 0 ? `Jawab soal +${K.sisaSoal() ? 70 : 45} koin` : 'Soal lagi setelah gelombang ini';
    tSoal.disabled = S.jatah <= 0;
    tMulai.textContent = `Mulai gelombang ${T.gelombang + 1}`;
    tCepat.textContent = S.cepat === 1 ? 'Percepat' : 'Kecepatan biasa';
    bawah.replaceChildren(...(T.berjalan ? [tSoal, tCepat] : [tSoal, tMulai]));
  }
  const lepasPilih = () => ((S.tapak = S.pilih = null), segar());
  function pasang(j) {
    const m = T.pasang(S.tapak, j);
    if (!m) return;
    const g = new THREE.Group();
    g.position.set(m.x, 0.2, m.z);
    const [a, c] = bentukMenara(j, 1).map((x) => {
      const o = new THREE.Mesh(x, BAHAN.serba);
      o.castShadow = o.receiveShadow = true;
      g.add(o);
      return o;
    });
    D.scene.add(g);
    rupa.set(m, { g, a, c, timbul: 0, tendang: 0 });
    K.suara.pantul();
    D.percik(m.x, 0.6, m.z, '#e9d9b0', 14, 3);
    lepasPilih();
  }
  function naik() {
    const m = S.pilih;
    if (!T.naik(m)) return;
    const r = rupa.get(m);
    [r.a.geometry, r.c.geometry] = bentukMenara(m.jenis, m.tingkat);
    r.timbul = 0.4;
    K.suara.mutiara();
    D.percik(m.x, 1.5, m.z, '#ffd54a', 18, 4);
    lepasPilih();
  }
  function jual() {
    D.scene.remove(rupa.get(S.pilih).g);
    rupa.delete(S.pilih);
    T.jual(S.pilih);
    lepasPilih();
  }
  function gelombang() {
    if (!T.mulaiGelombang()) return;
    S.jatah = T.gelombang < GELOMBANG ? jatah : 0;
    lepasPilih();
    K.suara.mulai();
    sebut(K.hud, T.gelombang === GELOMBANG ? 'Raja Lumpur datang!' : `Gelombang ${T.gelombang}`);
  }
  let G;
  let hidup = true;
  let jedaMenu = false;
  let jedaSoal = false;
  const atur = () => G.jeda(jedaMenu || jedaSoal);
  async function jawab() {
    if (S.jatah <= 0 || jedaSoal || S.tamat) return;
    jedaSoal = true;
    atur();
    const baru = K.sisaSoal() > 0;
    const j = await K.tanya();
    if (!hidup) return;
    jedaSoal = false;
    atur();
    if (!j) return;
    S.jatah--;
    const dapat = j.benar ? (baru ? 70 : 45) : 15;
    T.koin += dapat;
    S.sorak = j.benar ? 2 : 0;
    sebut(K.hud, j.benar ? `+${dapat} koin!` : `Tetap dapat ${dapat} koin. Semangat!`);
    D.percik(bx + 1.5, 4, bz, '#ffd54a', 26, 5);
    segar();
  }

  // ── sentuhan ──
  const sinar = new THREE.Raycaster();
  const v2 = new THREE.Vector2();
  const v3 = new THREE.Vector3();
  const datar = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.4);
  const ketuk = (e) => {
    if (jedaMenu || jedaSoal || S.tamat) return;
    const r = K.kanvas.getBoundingClientRect();
    sinar.setFromCamera(v2.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), D.kamera);
    if (!sinar.ray.intersectPlane(datar, v3)) return;
    let [i, d] = [-1, 1.9];
    P.tapak.forEach(([x, z], k) => { const j = hypot(x - v3.x, z - v3.z); if (j < d) [i, d] = [k, j]; });
    if (i < 0) return lepasPilih();
    K.suara.tekan();
    S.tapak = i;
    S.pilih = T.menara.find((m) => m.tapak === i) ?? null;
    segar();
  };
  K.kanvas.addEventListener('pointerdown', ketuk);

  // kamera memuat seluruh peta; di layar tegak dilihat dari sisi benteng
  D.saatUkur = (a) => {
    const k = D.kamera;
    k.fov = 46;
    k.updateProjectionMatrix();
    const tegak = a < 0.9;
    const arah = tegak ? new THREE.Vector3(0.62, 1, 0) : new THREE.Vector3(0, 1, 0.74);
    arah.normalize();
    const tengah = tegak ? new THREE.Vector3(1.2, 0, 0) : new THREE.Vector3(0.6, 0, 0.6);
    const sudut = [[-13, -7], [-13, 7], [17, -7], [17, 7]];
    for (let j = 16; j < 70; j += 0.5) {
      k.position.copy(tengah).addScaledVector(arah, j);
      k.lookAt(tengah);
      k.updateMatrixWorld();
      if (sudut.every(([x, z]) => (v3.set(x, 0.5, z).project(k), abs(v3.x) < 0.97 && v3.y < 0.86 && v3.y > (tegak ? -0.74 : -0.8)))) break;
    }
    D.scene.fog.near = k.position.length() + 14;
  };
  D.ukur();
  D.pusat = new THREE.Vector3(0, 0, 0);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const Y = new THREE.Vector3(0, 1, 0);
  const s3 = new THREE.Vector3();
  const C = new THREE.Color();
  let jam = 0;
  function langkah(dt) {
    jam += dt;
    if (!S.tamat) for (let i = 0; i < S.cepat; i++) T.langkah(dt);
    for (const k of T.kejadian.splice(0)) {
      if (k.jenis === 'tembak') (rupa.get(k.m).tendang = 1), k.m.jenis === 'air' && K.suara.gelembung();
      else if (k.jenis === 'kena') D.percik(k.x, 0.7, k.z, { ketapel: '#d9cdb4', air: '#8fe8ff', roket: ['#ff5b6e', '#ffce3d', '#5fd0ff'][Math.floor(Math.random() * 3)] }[k.senjata], k.senjata === 'roket' ? 20 : 6, k.senjata === 'roket' ? 5 : 2.5);
      else if (k.jenis === 'gugur') D.percik(k.x, 0.6, k.z, '#ffd54a', k.musuh === 'raja' ? 60 : 10, k.musuh === 'raja' ? 8 : 3.5), K.suara.mutiara();
      else if (k.jenis === 'bobol') D.percik(k.x, 1, k.z, '#ff5b4a', 16, 5), K.suara.salah();
    }
    const n = { lumpur: 0, kumbang: 0, gendut: 0, raja: 0 };
    let pn = 0;
    for (const e of T.musuh) {
      const M = MUSUH[e.jenis];
      const m = monster[e.jenis];
      if (n[e.jenis] >= m.instanceMatrix.count) continue;
      const g = e.jenis === 'kumbang' ? 1 + sin(jam * 22 + e.s) * 0.03 : 1 + sin(jam * 8 + e.s * 2) * 0.12;
      const [x, z] = [e.x - e.dz * e.sisi, e.z + e.dx * e.sisi];
      const u = M.besar * 1.75;
      m.setMatrixAt(n[e.jenis], m4.compose(v3.set(x, 0.05 + (e.jenis === 'kumbang' ? 0 : max(0, sin(jam * 8 + e.s * 2)) * 0.1), z), q.setFromAxisAngle(Y, Math.atan2(e.dx, e.dz)), s3.set(u / Math.sqrt(g), u * g, u / Math.sqrt(g))));
      m.setColorAt(n[e.jenis]++, C.set(e.kena > 0 ? '#ffb0a0' : e.lambat > 0 ? '#9fe0ff' : '#ffffff'));
      if (e.nyawa < e.penuh && pn < 50) {
        const l = 0.9 + M.besar * 0.8;
        const f = max(0, e.nyawa / e.penuh);
        q.copy(D.kamera.quaternion);
        v3.set(x, u * 1.25 + 0.35, z);
        papan[0].setMatrixAt(pn, m4.compose(v3, q, s3.set(l + 0.08, 1.3, 1)));
        s3.set(-(l * (1 - f)) / 2, 0, 0).applyQuaternion(q);
        papan[1].setMatrixAt(pn, m4.compose(v3.add(s3), q, s3.set(l * f, 1.2, 1)));
        papan[1].setColorAt(pn++, C.set(f > 0.5 ? '#4fe08a' : f > 0.25 ? '#ffce3d' : '#ff6b57'));
      }
    }
    for (const [k, m] of Object.entries(monster)) (m.count = n[k]), (m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true);
    for (const m of papan) (m.count = pn), (m.instanceMatrix.needsUpdate = true);
    papan[1].instanceColor.needsUpdate = true;
    const h2 = { ketapel: 0, air: 0, roket: 0 };
    for (const p of T.peluru) if (h2[p.jenis] < 30) peluru[p.jenis].setMatrixAt(h2[p.jenis]++, m4.compose(v3.set(p.x, p.y, p.z), q.setFromAxisAngle(Y, Math.atan2(p.dx ?? 0, p.dz ?? 1)), s3.set(1, 1, 1)));
    for (const [k, m] of Object.entries(peluru)) (m.count = h2[k]), (m.instanceMatrix.needsUpdate = true);
    for (const [m, r] of rupa) {
      r.timbul = min(1, r.timbul + dt * 3.5);
      r.tendang = max(0, r.tendang - dt * 6);
      const s = 1 + sin(r.timbul * PI) * 0.22;
      r.g.scale.set(s * r.timbul ** 0.3, s * min(1, r.timbul * 1.4), s * r.timbul ** 0.3);
      let d = m.arah - r.c.rotation.y;
      d = Math.atan2(sin(d), cos(d));
      r.c.rotation.y += d * min(1, dt * 12);
      r.c.position.set(-sin(r.c.rotation.y) * r.tendang * 0.16, 0, -cos(r.c.rotation.y) * r.tendang * 0.16);
    }
    // tapak kosong berkedip supaya anak tahu di mana menara dipasang
    let t = 0;
    const kosong = !T.berjalan || S.tapak !== null;
    if (kosong && !S.tamat) P.tapak.forEach(([x, z], i) => { if (T.menara.some((m) => m.tapak === i)) return; const s = 1 + sin(jam * 3.5 + i) * 0.1; tanda.setMatrixAt(t++, m4.compose(v3.set(x, 0.31, z), q.identity(), s3.set(s, 1, s))); });
    tanda.count = t;
    tanda.instanceMatrix.needsUpdate = true;
    const ada = S.tapak !== null;
    cincin.visible = lingkar.visible = ada;
    if (ada) {
      const [x, z] = P.tapak[S.tapak];
      const j = S.pilih ? T.jarak(S.pilih) : 5.2;
      for (const c of [cincin, lingkar]) c.position.set(x, 0.33, z), c.scale.set(j, 1, j);
    }
    S.sorak = max(0, S.sorak - dt);
    orang.gerak(dt, 'jalan', { v: 0, sorak: S.sorak > 0 || S.tamat === 'menang' ? 1 : 0 });
    segar();
    D.bingkai(dt);
    if (T.tamat && !S.tamat) {
      S.tamat = T.tamat;
      segar();
      setTimeout(() => hidup && K.selesai({ judul: T.tamat === 'menang' ? 'Benteng selamat!' : 'Benteng diterobos', menang: T.tamat === 'menang', skor: T.skor(), rincian: [['Peta', P.nama], ['Gelombang', `${T.gelombang} dari ${GELOMBANG}`], ['Monster dihalau', T.kalah]] }), 1300);
    }
  }
  segar();
  await D.siap();
  sebut(K.hud, `${P.nama}: ketuk lingkaran untuk memasang menara`);
  G = putaran(langkah);
  K.hud.game = { T, S, D, pilihTapak: (i) => ((S.tapak = i), (S.pilih = T.menara.find((m) => m.tapak === i) ?? null), segar()), pasang, gelombang, jawab };
  return {
    jeda: (x) => ((jedaMenu = x), atur()),
    henti() {
      hidup = false;
      G.henti();
      K.kanvas.removeEventListener('pointerdown', ketuk);
      D.buang();
    },
  };
}
