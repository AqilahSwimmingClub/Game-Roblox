/** Lari Rintangan: tiga jalur, geser untuk pindah, melompat, dan merunduk. Gerbang soal memberi nyawa dan kekuatan. */
import * as THREE from 'three';
import { BAHAN, b, bola, gabung, kotak, kotakHalus, tabung } from '../../../racing/src/dunia/bahan.js';
import { cemaraDaun, palemDaun, pohonDaun, rumputDaun, semakDaun } from '../../../racing/src/dunia/daun.js';
import { Panggung, benih, putaran, ringan } from '../dunia/mesin.js';
import { koin, nyawa, pil, sebut } from '../dunia/hud.js';
import { pejalanPadat } from '../../../city/src/dunia/orang3d.js';
import { ayam, batu, bonekaSalju, bukit, burung, kepiting, lampuJalan, lapis, payung, pinguin, perahu, peti, rumah, taruh, terang } from '../dunia/hias.js';
import { susunBaris, kena } from './baris.js';
import { deretGedung, fasad, gapura, mFasad, tepiJalan, tugu } from '../dunia/kota.js';
import { bahanNeon, kerucut, mCahaya, terangTanah } from '../dunia/sinema.js';
import { h, ikon } from '../../../ekspedisi/src/ui.js';

const { min, max, abs, sin, PI, floor, round } = Math;
const JARAK = 2.4;
const PETAK = 40; // panjang satu potong jalan
const NAMPAK = ringan ? 4 : 5;
const PANJANG_DUNIA = 6; // potong jalan sebelum dunianya berganti

const langit = (atas, tengah, bawah, cahaya, awanW, awan, surya) => ({ atas, tengah, bawah, cahaya, warnaAwan: awanW, awan, surya });
const jalan = { tepi: [] };
const DUNIA = [
  { nama: 'Kampung Sawah', a: { langit: langit('#2c4a86', '#f08a4e', '#ffc36e', '#ffb765', '#ffb48a', 0.5, [0.1, 0.13, 1]), arah: [0.55, 0.62, 0.1], hemi: ['#cfd6f2', '#8a6a3e', 0.62], matahari: 3.1, kabut: ['#f0a765', 40, 185], pajanan: 0.92, basah: 0.5, cuaca: 'debu', jalan, film: { bloom: 0.55, ambang: 1.1, sinar: 0.85, warnaSinar: '#ffbe70', gelap: '#1a1430', jenuh: 1.12 } } },
  { nama: 'Pantai Senja', a: { langit: langit('#23366f', '#e4577a', '#ffab62', '#ff9a5c', '#ff8f8a', 0.45, [-0.12, 0.1, 1]), arah: [-0.55, 0.6, 0.1], hemi: ['#d9c9f0', '#a8764e', 0.62], matahari: 2.9, kabut: ['#ec8a68', 45, 190], pajanan: 0.92, basah: 0.62, cuaca: 'debu', jalan, film: { bloom: 0.6, ambang: 1.1, sinar: 0.9, warnaSinar: '#ffa070', gelap: '#1c1238', jenuh: 1.14 } } },
  { nama: 'Kota Hujan', a: { langit: langit('#080b18', '#1d1a2c', '#5e3a1e', '#ffb45a', '#2a2230', 0.6, [0, 0.055, 1]), arah: [-0.07, 0.8, -0.85], hemi: ['#8da2d4', '#5a4638', 0.95], matahari: 2.7, kabut: ['#5a3818', 22, 165], pajanan: 1.05, basah: 1, cuaca: 'hujan', jalan, pantulNeon: true, malam: true, film: { bloom: 0.72, ambang: 1, sinar: 0.95, warnaSinar: '#ffb055', gelap: '#081a2c', terang: '#ffeccb', jenuh: 1.16, kontras: 1.1, vinyet: 0.45 } } },
  { nama: 'Puncak Salju', a: { langit: langit('#101c46', '#3f5fa6', '#f2a88a', '#ffc9a0', '#7f90c8', 0.4, [0.05, 0.1, 1]), arah: [0.4, 0.7, -0.35], hemi: ['#b4c6f4', '#8c9cc4', 0.95], matahari: 2.1, kabut: ['#8494c4', 34, 160], pajanan: 0.95, basah: 0.55, cuaca: 'salju', jalan, film: { bloom: 0.7, ambang: 1.05, sinar: 0.6, warnaSinar: '#ffc6a0', gelap: '#0e1a40', terang: '#fff0e4', jenuh: 1.1 } } },
];
/** Urutan dunia yang dilewati: mulai dari kota. */
const URUT = [2, 0, 1, 3];
const duniaKe = (n) => URUT[floor(max(0, n) / PANJANG_DUNIA) % URUT.length];

/** Satu potong dunia: geometri [padat, daun, fasad, neon, cahaya]. Titik asal di tengah jalan, awal potongan. */
function potong(d, varian) {
  const r = benih(d * 17 + varian * 101 + 5);
  const padat = [];
  const daun = [];
  const W = { padat, fasad: [], neon: [], cahaya: [] };
  const datar = (l, x, w, bahan, y = 0, p = PETAK, z = PETAK / 2) => padat.push(b(kotak(l, 0.4, p, 1, 1, 1), w, bahan, { p: [x, y - 0.2, z] }));
  const kiriKanan = (f) => [-1, 1].forEach((s) => f(s));
  const acak = (a, c) => a + r() * (c - a);
  const pasang = (ke, geo, x, z, a, s) => ke.push(...[geo].flat(Infinity).map((g) => taruh(g, x, 0, z, a, s)));
  const hadapJalan = (s) => (s > 0 ? PI : 0); // benda dibuat menghadap +x
  if (d === 0) {
    datar(120, 0, '#7fae4b', lapis('rumput'), -0.06);
    datar(8.2, 0, '#c9a574', lapis('tanah'));
    kiriKanan((s) => {
      padat.push(b(kotak(0.35, 0.3, PETAK), '#b8b2a2', lapis('batu'), { p: [s * 4.3, 0.05, PETAK / 2] }));
      for (let i = 0; i < 3; i++) {
        const z = i * 13.3 + 6.6;
        if (i === (varian + (s > 0 ? 1 : 0)) % 3) {
          pasang(padat, rumah(['#f1e2c4', '#dfeaf0', '#f3d3c0'][(varian + i) % 3], ['#b1492f', '#8f3f2c'][varian % 2]), s * 10.5, z, hadapJalan(s));
          pasang(daun, semakDaun('#5da63f', 0.8, 9), s * 6.4, z - 5, 0, 1);
        } else {
          // petak sawah berair dengan rumpun padi
          padat.push(b(kotak(13, 0.12, 11.4), ['#8fc05a', '#d9c65a', '#6fae62'][(i + varian) % 3], [0.1, 0.35, 0, -1], { p: [s * 13.5, 0.02, z] }), b(kotak(13.6, 0.32, 0.5), '#8a9a4a', lapis('rumput'), { p: [s * 13.5, 0.05, z + 5.9] }));
          for (let k = 0; k < 16; k++) pasang(daun, [rumputDaun(['#a9d25c', '#e8cf5e', '#8ccb6a'][(i + varian) % 3], 0.95, 2)], s * (8.2 + (k % 4) * 3), z - 4 + floor(k / 4) * 2.7, r() * 3, acak(0.9, 1.25));
        }
      }
      pasang(daun, palemDaun('#4aa53c', acak(6, 8)), s * acak(6, 7), acak(2, 38), r() * 6, 0.85);
      for (let k = 0; k < 2; k++) pasang(daun, pohonDaun(['#5fae3e', '#7cc552', '#4a9636'], { t: acak(3.6, 5), r: 2.3, benih: k + varian * 3 + 1, lebat: 0.75 }), s * acak(21, 30), acak(0, 40), r() * 6, acak(0.9, 1.3));
      padat.push(taruh(bukit(24, 14, '#6fa352', varian + 3), s * acak(62, 74), -2, acak(8, 32)));
    });
  } else if (d === 1) {
    datar(46, -22, '#f0dcae', lapis('pasir'), -0.05);
    datar(24, 9, '#f0dcae', lapis('pasir'), -0.05);
    datar(8.2, 0, '#c79a62', lapis('papan'));
    kiriKanan((s) => { for (let i = 0; i < 8; i++) padat.push(b(tabung(0.13, 0.15, 1.1, 7), '#8d6238', 'kayu', { p: [s * 4.3, 0.4, i * 5 + 2] })); padat.push(b(kotak(0.1, 0.1, PETAK), '#e9d9b0', 'kain', { p: [s * 4.3, 0.85, PETAK / 2] })); });
    // laut di kiri, garis buih di tepinya
    padat.push(b(kotak(90, 0.2, PETAK), (x) => new THREE.Color('#2fc4cf').lerp(new THREE.Color('#0f74c4'), min(1, max(0, (x - 17) / 45))), [0.15, 0.08, 0, -1], { p: [62, -0.14, PETAK / 2] }), b(kotak(1.3, 0.22, PETAK), '#f4fdff', 'salju', { p: [17.4, -0.1, PETAK / 2] }));
    for (let k = 0; k < 4; k++) pasang(daun, palemDaun('#45a441', acak(6.5, 9)), k % 2 ? -acak(6.4, 9) : acak(6.4, 11), k * 10 + acak(1, 7), r() * 6, 0.9);
    for (let k = 0; k < 3; k++) pasang(padat, payung(['#ef5b4c', '#2f8fd8', '#f5b32e'][(k + varian) % 3]), k === 2 ? acak(11, 14) : -acak(9, 14), k * 12 + acak(3, 9), r() * 6, 1.1);
    pasang(padat, perahu(['#d2452f', '#1f6fb5'][varian % 2]), acak(23, 32), acak(8, 30), acak(-0.6, 0.6), 1.3);
    pasang(padat, rumah('#fbf0d8', ['#c98d43', '#3b8f9c'][varian % 2], { l: 4.6, p: 6 }), -19, 12 + varian * 12, 0);
    for (let k = 0; k < 4; k++) padat.push(taruh(batu(acak(0.5, 1.1), '#a8a08c', k + varian), k % 2 ? acak(12, 16) : -acak(16, 26), 0.1, acak(1, 39)));
    padat.push(taruh(bukit(26, 15, '#5f9c58', varian + 9), -64, -2, 20));
  } else if (d === 2) {
    datar(60, 0, '#3a3a3e', lapis('beton'), -0.07);
    datar(8.2, 0, '#3b3d44', lapis('aspal'));
    for (const x of [-1.2, 1.2]) for (let i = 0; i < 7; i++) padat.push(b(kotak(0.14, 0.02, 2.6), '#d9d4c4', 'plastik', { p: [x, 0.012, i * 5.7 + 2.6] }));
    kiriKanan((s) => {
      tepiJalan(W, s, PETAK, r);
      deretGedung(W, s, PETAK, r, ringan);
      // menara jauh di belakang deretan
      for (let i = 0; i < 2; i++) W.fasad.push(fasad(s * acak(24, 30), i * 20 + 10, 13, acak(28, 52), 12, '#3f4250', r(), 0.3));
      pasang(daun, pohonDaun(['#4f7f3a', '#648f45', '#3d6a30'], { t: 3.3, r: 1.3, benih: varian + 2, lebat: 0.6 }), s * 6.3, 20 + s * 4, r() * 6, 0.8);
    });
    if (varian) gapura(W, 22);
  } else {
    datar(120, 0, '#f4f8fc', lapis('salju'), -0.05);
    datar(8.2, 0, '#c9d6e2', lapis('batu'));
    kiriKanan((s) => {
      padat.push(b(kotak(0.9, 0.5, PETAK), '#fbfdff', lapis('salju'), { p: [s * 4.6, 0.1, PETAK / 2] }));
      for (let k = 0; k < 6; k++) pasang(daun, cemaraDaun('#3d7a5a', true), s * (k % 2 ? acak(7, 10) : acak(14, 26)), k * 6.6 + acak(0, 4), r() * 6, acak(0.7, 1.15));
      for (let k = 0; k < 2; k++) padat.push(taruh(batu(acak(0.7, 1.4), '#9aa9b8', k + varian * 2), s * acak(6, 12), 0.2, acak(1, 39)));
      padat.push(taruh(bukit(27, 24, '#e6eff7', varian + (s > 0 ? 4 : 6)), s * acak(58, 68), -3, acak(8, 32)));
    });
    pasang(padat, bonekaSalju(), varian ? 7 : -7, 18, varian ? PI : 0, 1.15);
    pasang(padat, rumah('#9b6b43', '#eef5fb', { l: 5, p: 6.4 }), varian ? -12.5 : 12.5, 27, varian ? 0 : PI);
    padat.push(b(tabung(6, 6, 0.1, 20), '#a8dcf0', 'es', { p: [varian ? 15 : -15, 0.04, 9] }));
  }
  // lampu gantung kecil di dunia selain kota
  if (d !== 2) kiriKanan((s) => { for (let i = 0; i < 2; i++) {
    const z = i * 20 + (s > 0 ? 6 : 16);
    pasang(padat, lampuJalan(), s * 5, z, s > 0 ? PI : 0);
    W.cahaya.push(kerucut(s * 4.1, 4.45, z, 1.7, '#ffbe78', 0.34), terangTanah(s * 4, z, 2.6, '#ffb060', 0.34, 0.06));
  } });
  const isi = (l) => (l.length ? gabung(l.map((g) => (g.index ? g.toNonIndexed() : g))) : new THREE.BufferGeometry());
  return [gabung(padat), gabung(daun), isi(W.fasad), isi(W.neon), isi(W.cahaya)];
}

const belang = (l, y, z = 0) => Array.from({ length: 6 }, (_, i) => b(kotak(l / 6, 0.26, 0.09), i % 2 ? '#fff6e8' : '#e0402f', 'plastik', { p: [-l / 2 + (i + 0.5) * (l / 6), y, z] }));
const RINTANGAN = {
  rendah: () => gabung(belang(2.1, 0.72), belang(2.1, 0.36), [-1, 1].map((s) => [b(kotak(0.13, 0.95, 0.13), '#f0b429', 'plastik', { p: [s * 0.95, 0.47, 0] }), b(kotak(0.16, 0.1, 0.75), '#3b4550', 'karet', { p: [s * 0.95, 0.05, 0] }), b(bola(0.1, 8, 6), '#ffb52e', 'pijar', { p: [s * 0.95, 1.02, 0] })])),
  atas: () => gabung([-1, 1].map((s) => b(tabung(0.1, 0.13, 3, 8), '#7a4b28', 'kayu', { p: [s * 1.05, 1.5, 0] })), b(kotakHalus(2.5, 1.15, 0.24, 0.08), '#1e5fae', 'plastik', { p: [0, 1.95, 0] }), b(kotak(2.1, 0.75, 0.28), '#fff4d6', 'kain', { p: [0, 1.95, 0] }), [-1, 0, 1].map((i) => [-1, 1].map((s) => b(kotak(0.42, 0.11, 0.3), '#e0402f', 'plastik', { p: [i * 0.62 + s * 0.13, 1.95, 0], r: [0, 0, s * 0.75] }))), b(kotak(2.4, 0.12, 0.3), '#f0b429', 'plastik', { p: [0, 1.33, 0] })),
  penuh: () => gabung(peti(1.15).map((g) => g.translate(-0.5, 0.6, 0)), peti(1.05, '#c98b4a').map((g) => g.rotateY(0.2).translate(0.62, 0.55, 0.1)), peti(1, '#a86a34').map((g) => g.rotateY(-0.25).translate(0, 1.7, 0))),
  bajaj: () => gabung(
    b(kotakHalus(1.7, 0.75, 2.5, 0.22), '#1763b8', 'cat', { p: [0, 0.75, 0] }), b(kotakHalus(1.6, 0.16, 2.1, 0.07), '#ff9d1e', 'cat', { p: [0, 1.95, 0.12] }), b(kotakHalus(1.5, 0.8, 0.12, 0.05), '#9fd3ea', 'kaca', { p: [0, 1.5, -0.92], r: [-0.18, 0, 0] }),
    [-1, 1].flatMap((s) => [b(tabung(0.05, 0.05, 0.9, 6), '#ff9d1e', 'cat', { p: [s * 0.72, 1.5, 0.95] }), b(tabung(0.05, 0.05, 0.9, 6), '#ff9d1e', 'cat', { p: [s * 0.72, 1.5, -0.8] }), b(bola(0.14, 10, 8), '#fff3c0', 'pijar', { p: [s * 0.55, 0.85, -1.22] }), b(tabung(0.34, 0.34, 0.2, 14).rotateZ(PI / 2), '#1d2126', 'karet', { p: [s * 0.78, 0.34, 0.75] })]),
    b(tabung(0.34, 0.34, 0.2, 14).rotateZ(PI / 2), '#1d2126', 'karet', { p: [0, 0.34, -1.05] }), b(kotakHalus(1.3, 0.5, 0.5, 0.1), '#5a2d1c', 'kulit', { p: [0, 1.2, 0.55] })),
};
const tandaTanya = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#ffce3d';
  g.beginPath();
  g.arc(128, 128, 122, 0, 7);
  g.fill();
  g.lineWidth = 12;
  g.strokeStyle = '#fff';
  g.stroke();
  g.fillStyle = '#0b5d4a';
  g.font = '900 200px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('?', 128, 140);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

export async function mulai(K) {
  const D = new Panggung(K.kanvas, { fov: 62, jauh: 240 });
  D.suasana(DUNIA[URUT[0]].a);
  const petak = new Map();
  const ambilPetak = (d, v) => petak.get(`${d}${v}`) ?? petak.set(`${d}${v}`, potong(d, v)).get(`${d}${v}`);
  for (const d of URUT.slice(0, 2)) for (const v of [0, 1]) ambilPetak(d, v), await new Promise((r) => setTimeout(r));
  const jalan = Array.from({ length: NAMPAK + 1 }, () => [D.benda(new THREE.BufferGeometry(), BAHAN.serba), D.benda(new THREE.BufferGeometry(), BAHAN.rimbun, { terima: false }), D.benda(new THREE.BufferGeometry(), mFasad), ...[bahanNeon(), mCahaya].map((m) => D.benda(new THREE.BufferGeometry(), m, { bayang: false, terima: false }))]);
  jalan.forEach((j) => j.forEach((m) => (m.visible = false)));
  const mesh = Object.fromEntries(Object.entries(RINTANGAN).map(([n, f]) => [n, D.banyak(f(), 26)]));
  const mKoin = D.banyak(gabung(b(tabung(0.36, 0.36, 0.09, 18).rotateX(PI / 2), '#ffc42e', [0.75, 0.28, 0.25, -1]), b(tabung(0.24, 0.24, 0.13, 14).rotateX(PI / 2), '#ffe487', [0.6, 0.3, 0.35, -1])), 150, BAHAN.serba, { terima: false });
  // penghuni pinggir jalan dan burung: tiap dunia punya penghuninya sendiri
  const orangKota = [(K.karakter + 5) % 20, (K.karakter + 11) % 20];
  const huni = [[gabung(ayam()), gabung(ayam('#c9713a'))], [gabung(kepiting())], orangKota.map((k) => pejalanPadat(k).clone()), [gabung(pinguin())]].map((l) => l.map((g) => D.banyak(g, 16)));
  const mBurung = D.banyak(gabung(burung()), 9, BAHAN.serba, { terima: false });
  // gerbang soal
  const gerbang = new THREE.Group();
  const mTanya = new THREE.SpriteMaterial({ map: tandaTanya(), fog: false });
  const tanda = new THREE.Sprite(mTanya);
  tanda.scale.setScalar(2.6);
  tanda.position.y = 5.9;
  const mTirai = new THREE.MeshBasicMaterial({ color: '#7dffd0', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const tirai = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 4.4), mTirai);
  tirai.position.y = 2.2;
  const tiang = new THREE.Mesh(gabung([-1, 1].map((s) => [b(kotakHalus(0.9, 4.8, 0.9, 0.18), '#f4ead2', 'batu', { p: [s * 4.3, 2.4, 0] }), b(kotakHalus(1.25, 0.5, 1.25, 0.12), '#d99a2b', 'baja', { p: [s * 4.3, 0.25, 0] }), b(bola(0.45, 14, 10), '#ffce3d', 'redup', { p: [s * 4.3, 5.1, 0] })]), b(kotakHalus(9.6, 0.8, 0.8, 0.2), '#0f7a5e', 'plastik', { p: [0, 4.6, 0] })), BAHAN.serba);
  tiang.castShadow = true;
  gerbang.add(tiang, tirai, tanda);
  D.scene.add(gerbang);
  const orang = D.orang(K.karakter, { jet: true });
  const perisai = new THREE.Mesh(new THREE.SphereGeometry(1.25, 20, 14), new THREE.MeshBasicMaterial({ color: '#7fd8ff', transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }));
  D.scene.add(perisai);

  // jalan basah mengikuti pelari; di ujung jalan ada pendar cahaya dan tugu
  const basah = D.sinema.lapisanBasah(8.1, 170, { genang: 0.5, skala: 0.42 });
  D.scene.add(basah);
  const cakra = new THREE.Mesh(new THREE.PlaneGeometry(150, 90), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, uniforms: { w: { value: new THREE.Color('#ff9a3c') }, k: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform vec3 w; uniform float k; void main(){ float d = length(u * vec2(1., 1.)); gl_FragColor = vec4(w * k * (exp(-d * 5.5) * 3.4 + exp(-d * 2.4) * .5) * smoothstep(1., .55, d), 1.); }' }));
  cakra.rotation.y = PI;
  const mTugu = D.benda(gabung(tugu()), BAHAN.serba, { bayang: false, terima: false });
  D.scene.add(cakra);

  const S = { z: 0, x: 0, y: 0, vy: 0, jalur: 0, luncur: 0, laju: 9, nyawa: 3, koin: 0, kebal: 0, kuasa: null, sisaKuasa: 0, soal: 0, benar: 0, bangkit: 0, tamat: false, tunda: 2.4, dunia: URUT[0] };
  let r = benih((Date.now() % 1e6) + 3);
  let benda = [];
  let uang = [];
  let barisZ = 45;
  let gerbangZ = 150;
  const tepi = { koin: pil('koin', koin(), 'Koin'), jarak: pil('', ikon('lari', 20), 'Jarak'), nyawa: nyawa(3) };
  const kuasa = h('div', { class: 'kuasa kaca', hidden: true });
  const ajar = h('div', { class: 'ajar kaca' }, 'Geser layar: samping pindah jalur, atas melompat, bawah merunduk');
  K.hud.append(h('div', { class: 'hud-atas' }, tepi.nyawa.o, tepi.koin.o, tepi.jarak.o, K.tombolMenu()), kuasa, ajar);
  tepi.nyawa.isi(3);
  setTimeout(() => ajar.remove(), 7000);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sumbuY = new THREE.Vector3(0, 1, 0);
  const satu = new THREE.Vector3(1, 1, 1);
  const v3 = new THREE.Vector3();
  function isiJalan() {
    const awal = floor(S.z / PETAK) - 1;
    jalan.forEach((_, i) => {
      const n = awal + i;
      const j = jalan[((n % jalan.length) + jalan.length) % jalan.length];
      if (j.n === n) return;
      j.n = n;
      const d = duniaKe(n);
      const g = ambilPetak(d, abs(n) % 2);
      j.forEach((m, k) => ((m.geometry = g[k]), m.position.set(0, 0, n * PETAK), (m.visible = !!g[k].attributes.position), m.visible && !m.geometry.boundingSphere && m.geometry.computeBoundingSphere()));
    });
  }
  const jalurX = (j) => -j * JARAK;
  function isiRintangan() {
    while (barisZ < S.z + 120) {
      if (barisZ > gerbangZ - 16 && barisZ < gerbangZ + 26) {
        barisZ = gerbangZ + 26;
        continue;
      }
      const sulit = min(1, S.z / 1800);
      const jarak = S.laju * (1.45 - sulit * 0.35) + 3;
      if (r() < 0.16 && S.z > 60 && barisZ + 20 < gerbangZ - 16) {
        // bajaj datang dari depan: beri ruang kosong supaya tidak menembus rintangan lain
        const j = floor(r() * 3) - 1;
        benda.push({ jenis: 'bajaj', x: jalurX(j), z: barisZ + 18, gerak: 5 });
        deretKoin(((j + 2) % 3) - 1, barisZ - 2, 7);
        barisZ += 20 + jarak;
        continue;
      }
      const isi = susunBaris(r, sulit);
      isi.forEach((jenis, i) => jenis && benda.push({ jenis, x: jalurX(i - 1), z: barisZ }));
      const bebas = isi.map((x, i) => (x === 'penuh' ? null : i)).filter((x) => x !== null);
      const i = bebas[floor(r() * bebas.length)];
      if (r() < 0.75) isi[i] === 'rendah' ? busurKoin(i - 1, barisZ) : deretKoin(i - 1, barisZ - 4, 6, isi[i] === 'atas' ? 0.45 : 0.8);
      barisZ += jarak;
    }
  }
  const deretKoin = (j, z, n, y = 0.8) => { for (let i = 0; i < n; i++) uang.push({ x: jalurX(j), y, z: z + i * 1.5 }); };
  const busurKoin = (j, z) => { for (let i = -3; i <= 3; i++) uang.push({ x: jalurX(j), y: 2.1 - i * i * 0.14, z: z + i * 1.15 }); };
  function beriKuasa() {
    const n = ['magnet', 'perisai', 'terbang'][S.benar % 3];
    S.benar++;
    S.kuasa = n;
    S.sisaKuasa = S.lamaKuasa = { magnet: 10, perisai: 14, terbang: 7 }[n];
    const naik = S.nyawa < 3;
    if (naik) tepi.nyawa.isi(++S.nyawa);
    sebut(K.hud, `${naik ? 'Nyawa bertambah! ' : ''}${{ magnet: 'Magnet koin', perisai: 'Perisai pelindung', terbang: 'Terbang!' }[n]}`);
    kuasa.replaceChildren({ magnet: 'Magnet', perisai: 'Perisai', terbang: 'Terbang' }[n], h('i'));
    kuasa.hidden = false;
    if (n === 'terbang') for (let i = 0; i < 26; i++) uang.push({ x: jalurX(round(sin(i / 4))), y: 6.2, z: S.z + 14 + i * 2.4 });
  }
  function penghuni() {
    const t = performance.now() / 1000;
    const n = huni.map((l) => l.map(() => 0));
    for (let i = floor((S.z - 8) / 7); i < (S.z + (ringan ? 60 : 95)) / 7; i++) {
      if (i < 1) continue;
      const a = sin(i * 91.7) * 4371;
      const k = a - floor(a);
      if (k > 0.72) continue;
      const d = duniaKe(floor((i * 7) / PETAK));
      const s = i % 2 ? 1 : -1;
      const j = i % huni[d].length;
      const m = huni[d][j];
      if (n[d][j] >= 16) continue;
      // mondar-mandir sejajar jalan; yang dekat melompat girang saat pelari lewat
      const f = t * (0.35 + k * 0.4) + i;
      const x = s * (d === 2 ? 5.4 + k : 5.3 + k * 2.2);
      const dekat = abs(i * 7 - S.z) < 9;
      const y = (d === 2 ? 0.16 : 0) + abs(sin(t * (dekat ? 9 : 5) + i)) * (dekat ? 0.45 : d === 2 ? 0.03 : 0.09);
      q.setFromAxisAngle(sumbuY, dekat ? Math.atan2(S.x - x, S.z - i * 7) : Math.cos(f) > 0 ? 0 : PI);
      m.setMatrixAt(n[d][j]++, m4.compose(v3.set(x, y, i * 7 + sin(f) * 2.2), q, satu));
    }
    huni.forEach((l, d) => l.forEach((m, j) => ((m.count = n[d][j]), (m.instanceMatrix.needsUpdate = true))));
    mBurung.count = 9;
    for (let i = 0; i < 9; i++) {
      const p = (t * 7 + i * 31) % 150;
      const kepak = 1 + sin(t * 11 + i) * 0.55;
      mBurung.setMatrixAt(i, m4.compose(v3.set(p - 75, 10 + (i % 4) * 2.2 + sin(t + i) * 0.7, S.z + 38 + (i % 5) * 11), q.setFromAxisAngle(sumbuY, PI / 2), new THREE.Vector3(1.3, 1.3 * kepak, 1.3)));
    }
    mBurung.instanceMatrix.needsUpdate = true;
  }
  let P;
  let hidup = true;
  let jedaMenu = false;
  let jedaSoal = false;
  const atur = () => P.jeda(jedaMenu || jedaSoal);
  async function tanya(o) {
    jedaSoal = true;
    atur();
    const h2 = await K.tanya(o);
    if (!hidup) return null;
    jedaSoal = false;
    S.tunda = 1.1;
    atur();
    return h2;
  }
  async function diGerbang() {
    gerbangZ += 240 + min(120, S.z * 0.05);
    S.soal++;
    const j = await tanya({ wajib: true });
    if (!j) return;
    benda = benda.filter((o) => o.z > S.z + 24);
    if (j.benar) beriKuasa();
    else sebut(K.hud, 'Tetap semangat, lari lagi!');
    if (j.habis && j.baru) setTimeout(() => hidup && sebut(K.hud, 'Semua soal sudah terjawab!'), 2400);
  }
  async function jatuh() {
    if (S.kuasa === 'perisai') {
      S.kuasa = null;
      kuasa.hidden = true;
      S.kebal = 1.4;
      K.suara.pantul();
      D.percik(S.x, 1.2, S.z + 0.6, '#8fe0ff', 18, 5);
      return;
    }
    S.nyawa--;
    S.kebal = 2.2;
    S.laju = max(8, S.laju * 0.65);
    tepi.nyawa.isi(S.nyawa);
    K.suara.salah();
    D.percik(S.x, 1, S.z + 0.6, '#ff8d5c', 16, 5);
    if (S.nyawa > 0) return;
    if (S.bangkit < 3 || K.sisaSoal() > 0) {
      S.bangkit++;
      sebut(K.hud, 'Jawab soal untuk bangkit!');
      S.diam = true;
      await new Promise((x) => setTimeout(x, 900));
      if (!hidup) return;
      const j = await tanya({ wajib: true });
      S.diam = false;
      if (!j) return;
      if (j.benar) {
        S.nyawa = 2;
        tepi.nyawa.isi(2);
        benda = benda.filter((o) => o.z > S.z + 24);
        return sebut(K.hud, 'Bangkit lagi!');
      }
    }
    S.tamat = true;
    K.selesai({ judul: 'Lari selesai', skor: skor(), rincian: [['Jarak', `${floor(S.z)} meter`], ['Koin', S.koin]] });
  }
  const skor = () => floor(S.z) + S.koin * 5;

  // ── kendali ──
  const aksi = (a) => {
    if (S.tamat || S.diam || jedaMenu || jedaSoal) return;
    if (a === 'kiri' || a === 'kanan') {
      const j = max(-1, min(1, S.jalur + (a === 'kanan' ? 1 : -1)));
      if (j !== S.jalur) (S.jalur = j), K.suara.tekan();
    } else if (a === 'lompat') {
      if (S.y < 0.05 && S.kuasa !== 'terbang') (S.vy = 8.6), (S.luncur = 0), K.suara.lompat();
      else S.mauLompat = 0.16;
    } else {
      S.luncur = 0.75;
      if (S.y > 0.05) S.vy = min(S.vy, -14);
    }
  };
  let jari = null;
  const pasang = [];
  const dengar = (o, n, f) => (o.addEventListener(n, f), pasang.push(() => o.removeEventListener(n, f)));
  dengar(K.kanvas, 'pointerdown', (e) => (jari = { id: e.pointerId, x: e.clientX, y: e.clientY }));
  dengar(K.kanvas, 'pointermove', (e) => {
    if (jari?.id !== e.pointerId) return;
    const [dx, dy] = [e.clientX - jari.x, e.clientY - jari.y];
    if (max(abs(dx), abs(dy)) < 26) return;
    aksi(abs(dx) > abs(dy) ? (dx > 0 ? 'kanan' : 'kiri') : dy < 0 ? 'lompat' : 'luncur');
    jari = null; // satu geseran satu gerakan
  });
  for (const n of ['pointerup', 'pointercancel']) dengar(K.kanvas, n, () => (jari = null));
  dengar(window, 'keydown', (e) => {
    const a = { ArrowLeft: 'kiri', a: 'kiri', ArrowRight: 'kanan', d: 'kanan', ArrowUp: 'lompat', w: 'lompat', ' ': 'lompat', ArrowDown: 'luncur', s: 'luncur' }[e.key];
    if (a && !e.repeat && !document.querySelector('.tirai')) e.preventDefault(), aksi(a);
  });

  function langkah(dt) {
    const main_ = !S.tamat && !S.diam;
    S.tunda = max(0, S.tunda - dt);
    if (main_) S.laju += (min(17, 9.5 + S.z / 260) - S.laju) * min(1, dt * 0.6);
    const v = main_ ? S.laju * (S.tunda > 0 ? 0.55 : 1) : 0;
    S.z += v * dt;
    S.x += (jalurX(S.jalur) - S.x) * min(1, dt * 13);
    const terbang = S.kuasa === 'terbang';
    if (terbang) {
      S.y += ((S.sisaKuasa > 0.7 ? 5.4 : 0) - S.y) * min(1, dt * 3.5);
      S.vy = 0;
    } else {
      S.mauLompat = max(0, (S.mauLompat ?? 0) - dt);
      S.vy -= 23 * dt;
      S.y += S.vy * dt;
      if (S.y <= 0) {
        S.y = S.vy = 0;
        if (S.mauLompat > 0) (S.mauLompat = 0), aksi('lompat');
      }
    }
    S.luncur = max(0, S.luncur - dt);
    S.kebal = max(0, S.kebal - dt);
    if (S.kuasa) {
      S.sisaKuasa -= dt;
      kuasa.lastChild?.style.setProperty('--isi', `${max(0, S.sisaKuasa / S.lamaKuasa) * 100}%`);
      if (S.sisaKuasa <= 0) (S.kebal = max(S.kebal, terbang ? 1.5 : 0)), (S.kuasa = null), (kuasa.hidden = true);
    }
    isiJalan();
    isiRintangan();
    const d = duniaKe(floor(S.z / PETAK));
    if (d !== S.dunia) {
      S.dunia = d;
      sebut(K.hud, DUNIA[d].nama);
      D.pindah(DUNIA[d].a);
      // dunia sesudahnya disusun sekarang, jauh sebelum terlihat
      setTimeout(() => hidup && [0, 1].forEach((x) => ambilPetak(duniaKe(floor(S.z / PETAK) + PANJANG_DUNIA), x)), 1200);
    }
    D.warnai(DUNIA[d].a, min(1, dt * 1.2));
    if (main_ && S.z >= gerbangZ - 1) void diGerbang();
    gambar(dt, v);
  }
  function gambar(dt, v) {
    const hitung = { rendah: 0, atas: 0, penuh: 0, bajaj: 0 };
    const p = { x: S.x, y: S.y, rendah: S.luncur > 0 };
    benda = benda.filter((o) => o.z > S.z - 12);
    let tabrak = false;
    for (const o of benda) {
      if (o.gerak && o.z - S.z < 60 && v) o.z -= o.gerak * dt;
      if (v && !S.kebal && S.kuasa !== 'terbang' && kena(o, p, abs(o.z - S.z))) tabrak = true;
      const m = mesh[o.jenis];
      if (hitung[o.jenis] < 26) m.setMatrixAt(hitung[o.jenis]++, m4.makeTranslation(o.x, o.gerak ? abs(sin(S.z * 2)) * 0.03 : 0, o.z));
    }
    for (const [n, m] of Object.entries(mesh)) (m.count = hitung[n]), (m.instanceMatrix.needsUpdate = true);
    let n = 0;
    q.setFromAxisAngle(sumbuY, performance.now() / 320);
    const magnet = S.kuasa === 'magnet' ? 5.5 : S.kuasa === 'terbang' ? 2.4 : 0;
    uang = uang.filter((c) => {
      if (c.z < S.z - 6) return false;
      const [dx, dy, dz] = [S.x - c.x, S.y + 0.9 - c.y, S.z - c.z];
      const j = Math.hypot(dx, dy, dz);
      if (j < 1.05) {
        S.koin++;
        K.suara.tekan();
        D.percik(c.x, c.y, c.z, '#ffd54a', 4, 3);
        return false;
      }
      if (j < magnet) (c.x += dx * dt * 9), (c.y += dy * dt * 9), (c.z += dz * dt * 9 + v * dt);
      if (n < 150 && c.z < S.z + 95) mKoin.setMatrixAt(n++, m4.compose(v3.set(c.x, c.y, c.z), q, satu));
      return true;
    });
    mKoin.count = n;
    mKoin.instanceMatrix.needsUpdate = true;
    penghuni();
    basah.position.set(0, 0.035, S.z + 78);
    const kota = S.dunia === 2;
    const uk = cakra.material.uniforms.k;
    uk.value += ((kota ? 1 : 0) - uk.value) * min(1, dt * 1.5);
    cakra.visible = uk.value > 0.02;
    cakra.position.set(0, 7, S.z + 205);
    mTugu.visible = kota;
    mTugu.position.set(0, -2, S.z + 150);
    gerbang.position.z = gerbangZ;
    gerbang.visible = gerbangZ - S.z < 170;
    tanda.position.y = 6.1 + sin(performance.now() / 300) * 0.18;
    mTirai.opacity = 0.26 + sin(performance.now() / 240) * 0.09;
    // pelari
    const luncur = S.luncur > 0 && S.y < 0.4;
    const jenis = S.kuasa === 'terbang' ? 'jet' : S.y > 0.12 ? 'lompat' : luncur ? 'duduk' : 'jalan';
    orang.gerak(dt, S.diam || S.tamat ? 'duduk' : jenis, { v: max(v, 6), sayap: S.kuasa === 'terbang' });
    const rebah = luncur ? -0.32 : S.kuasa === 'terbang' ? 0.45 : 0;
    orang.obj.rotation.x += (rebah - orang.obj.rotation.x) * min(1, dt * 14);
    orang.obj.rotation.y = max(-0.5, min(0.5, (jalurX(S.jalur) - S.x) * 0.35));
    orang.obj.position.set(S.x, S.y - (luncur || S.diam || S.tamat ? 0.52 : 0), S.z);
    orang.obj.visible = !(S.kebal > 0 && !S.diam && floor(S.kebal * 11) % 2);
    orang.bulat.position.set(S.x, 0.03, S.z);
    perisai.visible = S.kuasa === 'perisai';
    perisai.position.set(S.x, S.y + 1, S.z);
    // kamera di belakang dan sedikit di atas
    const k = D.kamera;
    const tegak = k.aspect < 1;
    v3.set(S.x * 0.62, S.y * 0.75 + (tegak ? 4.2 : 3.1), S.z - (tegak ? 6 : 4.9));
    if (k.userData.siap) (k.position.x += (v3.x - k.position.x) * min(1, dt * 9)), (k.position.y += (v3.y - k.position.y) * min(1, dt * 6)), (k.position.z = v3.z);
    else (k.userData.siap = true), k.position.copy(v3);
    k.lookAt(k.position.x * 0.9 + S.x * 0.1, k.position.y - (tegak ? 2.6 : 2.15), S.z + 6);
    tepi.koin.isi(String(S.koin));
    tepi.jarak.isi(`${floor(S.z)} m`);
    D.bingkai(dt, orang.obj.position);
    if (tabrak) void jatuh();
  }
  langkah(0.016);
  await D.siap();
  K.suara.mulai();
  P = putaran(langkah);
  K.hud.game = { D, S, aksi, benda: () => benda, ke: (z) => (S.z = z), gerbang: () => gerbangZ };
  return {
    jeda: (x) => ((jedaMenu = x), atur()),
    henti() {
      hidup = false;
      P.henti();
      pasang.forEach((f) => f());
      mTanya.map.dispose();
      cakra.material.dispose();
      D.buang();
    },
  };
}
