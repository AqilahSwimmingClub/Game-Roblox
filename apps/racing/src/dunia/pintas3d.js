/** Bentuk 3D jalan pintas: jalur di sisi dalam tikungan, jurang, tumpukan peti, papan nama, dan tumpukan ban. */
import * as THREE from 'three';
import { LEBAR, TEPI } from '../balap/fisika.js';
import { BAHAN, b, gabung, kotak, kotakHalus, tabung } from './bahan.js';
import { PINTAS } from './lintasan.js';

const o = new THREE.Object3D();
const w = PINTAS.lebar;

/** Permukaan jalur pintas dan pulau pemisahnya; memakai bahan jalan yang sama, uv.x diisi seolah tepi jalan utama. */
function permukaan(L, dari, sampai, layang) {
  const s = L.pintas.sisi;
  const n = Math.max(2, Math.round((sampai - dari) / 2));
  const dalam = TEPI + 0.66;
  const p = [];
  const u = [];
  const idx = [];
  const m = 8;
  for (let i = 0; i <= n; i++) {
    const d = dari + ((sampai - dari) * i) / n;
    const c = Math.abs(L.pintasDi(d).l);
    // [geser dari tengah jalur, tinggi]
    const titik = [[dalam - c, 0], [-w - 0.9, 0.16], [-w - 0.1, 0.05], [0, 0.05], [0, 0.05], [w + 0.1, 0.05], [w + 1, 0.05], [w + 1, layang ? -1.6 : -3]];
    titik.forEach(([x, h], j) => {
      const l = Math.max(dalam, c + x);
      const q = L.titik(d, s * l, l === dalam ? 0.02 : h);
      const y = l - c;
      p.push(q.x, q.y, q.z);
      u.push((j < 4 && y <= 0 ? -1 : 1) * (LEBAR - w + Math.abs(y)), d);
      if (i < n && j < m - 1 && j !== 3) {
        const k = i * m + j;
        s > 0 ? idx.push(k, k + 1, k + m, k + 1, k + m + 1, k + m) : idx.push(k, k + m, k + 1, k + 1, k + m, k + m + 1);
      }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function papanNama(jenis) {
  const k = document.createElement('canvas');
  k.width = 512;
  k.height = 192;
  const g = k.getContext('2d');
  g.fillStyle = '#f6c21c';
  g.fillRect(0, 0, 512, 192);
  g.strokeStyle = '#1a1c22';
  g.lineWidth = 12;
  g.strokeRect(12, 12, 488, 168);
  g.fillStyle = '#1a1c22';
  g.textAlign = 'center';
  g.font = '900 58px Arial, sans-serif';
  g.fillText('JALAN PINTAS', 256, 88, 450);
  g.font = '800 42px Arial, sans-serif';
  g.fillText(jenis === 'lompat' ? 'LOMPAT, NGEBUT!' : 'BUTUH NITRO!', 256, 146, 450);
  const t = new THREE.CanvasTexture(k);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Tumpukan ban merah-putih di luar tikungan dan di ujung pulau: empuk dan mudah dilihat. */
const ban = (n) => gabung(...[0, 1, 2].map((i) => b(new THREE.TorusGeometry(0.4, 0.2, n > 9 ? 7 : 5, n), i === 1 ? '#ffffff' : '#9a9a9a', 'karet', { p: [0, 0.2 + i * 0.36, 0], r: [Math.PI / 2, 0, i], s: [1, 1, 0.95] })));
export function buatBan(L, rinci) {
  const g = new THREE.Group();
  const isi = Array.from({ length: 9 }, () => []);
  const taruh = (d, l) => {
    const q = L.titik(d, l, 0);
    isi[Math.min(8, Math.floor((((d % L.panjang) + L.panjang) % L.panjang / L.panjang) * 9))].push([q.x, q.y, q.z, Math.floor(d / 3) % 2]);
  };
  const jarak = rinci > 0.6 ? 1.35 : 1.9;
  for (let d = 12; d < L.panjang - 12; d += jarak) {
    const k = L.lengkung(d);
    if (Math.abs(k) < 0.017) continue;
    const s = -Math.sign(k);
    const q = L.pintasDi(d);
    if (!(q && L.pintas.sisi === s)) taruh(d, s * (TEPI + 0.25));
  }
  const c = L.pintas;
  if (c)
    for (const arah of [1, -1]) {
      let d = arah > 0 ? c.d0 : c.d1;
      while (!L.pintasDi(d)?.pisah) d += arah * 0.5;
      for (let i = 0; i < 3; i++) for (let j = 0; j <= i; j++) taruh(d + arah * (i * 1.1 + 1), c.sisi * (TEPI + 0.65 + j * 0.9));
    }
  const geo = ban(rinci > 0.6 ? 13 : 9);
  const warna = [new THREE.Color('#e8312a'), new THREE.Color('#f4f4f4')];
  for (const daftar of isi) {
    if (!daftar.length) continue;
    const m = new THREE.InstancedMesh(geo, BAHAN.serba, daftar.length);
    daftar.forEach(([x, y, z, t], i) => {
      o.position.set(x, y, z);
      o.rotation.set(0, i, 0);
      o.scale.setScalar(1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, warna[t]);
    });
    m.computeBoundingSphere();
    m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

export function buatPintas(K, bahan) {
  const { L, a } = K;
  const c = L.pintas;
  const g = new THREE.Group();
  if (!c) return g;
  const layang = a.alam === 'layang';
  const ruas = c.jurang ? [[c.d0 + 0.5, c.jurang[0] - 1.6], [c.jurang[1] - 0.4, c.d1 - 0.5]] : [[c.d0 + 0.5, c.d1 - 0.5]];
  for (const [x, y] of ruas) {
    const m = new THREE.Mesh(permukaan(L, x, y, layang), bahan);
    m.receiveShadow = true;
    g.add(m);
  }
  const batu = a.tanah?.batu ?? a.jalan.bahu;
  const bagian = [];
  if (c.jurang) {
    // muka jurang di kedua ujung dan dinding pulau di sisi jalan utama
    for (const [d, dz] of [[ruas[0][1], -0.4], [ruas[1][0], 0.4]]) {
      const q = L.titik(d + dz, c.sisi * (PINTAS.jauh - 1), 0);
      bagian.push(b(kotak(w * 2 + 4, 9, 0.8), batu, 'batu', { p: [q.x, q.y - 4.62, q.z], r: [0, q.a, 0] }), b(kotakHalus(w * 2 + 2, 0.4, 0.5, 0.1), '#f6c21c', 'plastik', { p: [q.x, q.y - 0.25, q.z], r: [0, q.a, 0] }));
    }
    for (let d = ruas[0][1]; d < ruas[1][0] + 1; d += 2) {
      const e = L.pintasDi(d);
      const l = (TEPI + 0.5 + e.dalam) / 2;
      const q = L.titik(d, c.sisi * l, 0);
      bagian.push(b(kotak(e.dalam - TEPI + 0.4, 9, 2.6), batu, 'batu', { p: [q.x, q.y - 4.5, q.z], r: [0, q.a, 0] }));
    }
  } else {
    const kayu = [];
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        const x = (i - 1.5) * 1.95;
        kayu.push(b(kotakHalus(1.8, 1.8, 1.8, 0.06), ['#b9854a', '#a87439', '#c4935a'][(i + j) % 3], 'kayu', { p: [x, 0.95 + j * 1.85, 0], r: [0, (i * 7 + j * 3) % 2 ? 0.05 : -0.07, 0] }));
        for (const s of [-1, 1]) for (const y of [-0.7, 0.7]) kayu.push(b(kotak(1.86, 0.22, 0.1), '#6f4822', 'kayu', { p: [x, 0.95 + j * 1.85 + y, s * 0.92] }));
        kayu.push(b(kotak(0.2, 2, 0.08), '#6f4822', 'kayu', { p: [x, 0.95 + j * 1.85, -0.94], r: [0, 0, 0.75] }));
      }
    const m = new THREE.Mesh(gabung(kayu), BAHAN.serba);
    const q = L.titik(c.peti + 1, L.pintasDi(c.peti).l, 0);
    m.position.set(q.x, q.y, q.z);
    m.rotation.set(0, q.a, 0);
    m.castShadow = true;
    g.add(m);
    let pecah = null;
    K.animasi.push((t) => {
      if (K.petiPecah != null) (pecah = t), (K.petiPecah = null);
      if (pecah != null && t - pecah > 7) pecah = null;
      m.visible = pecah == null;
    });
  }
  // papan nama sebelum percabangan
  const q = L.titik(c.d0 + 3, c.sisi * (TEPI + 3.4), 0);
  for (const s of [-1, 1]) bagian.push(b(tabung(0.12, 0.14, 4.6, 7), '#5b6270', 'baja', { p: [q.x + Math.cos(q.a) * s * 1.8, q.y + 1.3, q.z - Math.sin(q.a) * s * 1.8] }));
  const papan = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.9), new THREE.MeshStandardMaterial({ map: papanNama(c.jenis), roughness: 0.6, emissive: '#ffffff', emissiveIntensity: a.malam ? 0.35 : 0.05, side: THREE.DoubleSide }));
  papan.material.emissiveMap = papan.material.map;
  papan.position.set(q.x, q.y + 3.6, q.z);
  papan.rotation.y = q.a + Math.PI;
  g.add(papan, Object.assign(new THREE.Mesh(gabung(bagian), BAHAN.serba), { receiveShadow: true }));
  return g;
}
