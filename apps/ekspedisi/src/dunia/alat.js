/** Pembantu membuat bentuk 3D: warna menempel di titik (vertex color) sehingga satu benda = satu kali gambar. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { derau } from './derau.js';

export const warna = (w) => new THREE.Color(w);
const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();

/** Beri warna dan letak. `w` = warna, atau fungsi (x,y,z,ny) → THREE.Color. */
export function bagian(geo, w, { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
  const k = typeof s === 'number' ? [s, s, s] : s;
  g.applyMatrix4(m4.compose(new THREE.Vector3(...p), q.setFromEuler(e.set(...r)), new THREE.Vector3(...k)));
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const col = new Float32Array(pos.count * 3);
  const tetap = typeof w === 'function' ? null : warna(w);
  for (let i = 0; i < pos.count; i++) (tetap ?? w(pos.getX(i), pos.getY(i), pos.getZ(i), nor.getY(i))).toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
export const satukan = (daftar) => mergeGeometries(daftar.flat(3), false);

export const kotak = (a, b, c) => new THREE.BoxGeometry(a, b, c);
export const bola = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
export const tabung = (r1, r2, t, n = 10) => new THREE.CylinderGeometry(r1, r2, t, n);
export const kapsul = (r, t, a = 5, b = 10) => new THREE.CapsuleGeometry(r, t, a, b);

/** Kotak dengan sudut tumpul (kesan mainan mahal). */
export function kotakHalus(a, b, c, r = 0.08) {
  const g = new THREE.BoxGeometry(a, b, c, 3, 3, 3);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const v = new THREE.Vector3();
  const d = new THREE.Vector3();
  const h = [a / 2 - r, b / 2 - r, c / 2 - r];
  const u = [a / 6, b / 6, c / 6];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const inti = new THREE.Vector3(...['x', 'y', 'z'].map((k, j) => (Math.abs(v[k]) > u[j] + 1e-4 ? Math.sign(v[k]) * h[j] : (v[k] / u[j]) * h[j] * 0.9)));
    d.subVectors(v, inti);
    // titik di tengah sisi hanya menonjol searah sisinya
    for (const [j, k] of ['x', 'y', 'z'].entries()) if (Math.abs(v[k]) <= u[j] + 1e-4) d[k] = 0;
    d.normalize();
    p.setXYZ(i, inti.x + d.x * r, inti.y + d.y * r, inti.z + d.z * r);
    n.setXYZ(i, d.x, d.y, d.z);
  }
  return g;
}

/** Pangkas tonjolan mendatar gumpalan sampai `maks`, supaya batu yang terlihat sama besar dengan yang menghalangi. */
export function rampingkan(g, maks) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const d = Math.hypot(p.getX(i), p.getZ(i));
    if (d > maks) p.setX(i, (p.getX(i) * maks) / d), p.setZ(i, (p.getZ(i) * maks) / d);
  }
  g.computeVertexNormals();
  return g;
}
/** Gumpalan tak rata (batu, tajuk pohon). */
export function gumpal(r, detail, kasar, benih = 0) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.attributes.position;
  const n = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const f = 1 + (derau(v.x * 1.7 / r + benih + 40, v.z * 1.7 / r + v.y * 1.3 / r + 40) - 0.5) * kasar;
    v.multiplyScalar(f);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  if (kasar > 0.5) g.computeVertexNormals();
  else {
    for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).normalize().toArray(n, i * 3);
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  }
  return g;
}

/** Helai daun melengkung dari pangkal ke +x. */
export function helai(panjang, lebar, turun, ruas = 5, lipat = 0.25) {
  const v = [];
  const at = (i) => {
    const t = i / ruas;
    return { x: panjang * t * (1 - 0.12 * t), y: panjang * (0.35 * t - turun * t * t), w: lebar * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) };
  };
  for (let i = 0; i < ruas; i++) {
    const a = at(i);
    const b = at(i + 1);
    for (const s of [1, -1]) {
      const A = [a.x, a.y, 0];
      const B = [b.x, b.y, 0];
      const C = [b.x, b.y - b.w * lipat, s * b.w];
      const D = [a.x, a.y - a.w * lipat, s * a.w];
      v.push(...(s > 0 ? [A, D, C, A, C, B] : [A, C, D, A, B, C]).flat());
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
}

export const waktu = { value: 0 };
/** Kencangnya angin; 1 = biasa. Diatur oleh cuaca. */
export const angin = { value: 1 };
/** Material standar; `angin` membuat daun bergoyang di kartu grafis (tanpa beban CPU). */
/** Kekuatan musim: x = gugur, y = dingin, z = semi (semuanya 0 = musim panas). */
export const musim = { value: new THREE.Vector3() };
/**
 * Warna musim, dipasang setelah `normal` diketahui: bagian hijau menjadi jingga atau berbunga, permukaan yang menghadap ke atas bersalju.
 * acak = angka 0..1 per pohon; daun = seberapa kuat bagian hijaunya berubah; tebal = tebal salju.
 */
export const warnaMusim = (acak, daun = '1.', tebal = '1.') => `
  if (uMusim.x + uMusim.y + uMusim.z > .01) {
    vec3 cm = diffuseColor.rgb; float am = ${acak};
    float hijau = smoothstep(0., .14, (cm.g - max(cm.r, cm.b)) / max(cm.g, .001)) * ${daun};
    vec3 gugur = am < .5 ? mix(vec3(.95, .30, .03), vec3(1., .62, .06), am * 2.) : mix(vec3(1., .5, .04), vec3(.72, .09, .03), am * 2. - 1.);
    cm = mix(cm, gugur * (.35 + diffuseColor.g * 1.5), hijau * uMusim.x);
    vec3 semi = am > .55 ? vec3(1., .5, .66) * (.5 + diffuseColor.g * 1.2) : diffuseColor.rgb * vec3(1.35, 1.25, .9);
    cm = mix(cm, semi, hijau * uMusim.z);
    float atas = dot(viewMatrix[1].xyz, normal);
    cm = mix(cm, vec3(.34, .42, .40) * (.5 + diffuseColor.g), hijau * uMusim.y * .55);
    cm = mix(cm, vec3(.86, .92, 1.), smoothstep(.12, .62, atas) * uMusim.y * ${tebal});
    diffuseColor.rgb = cm;
  }`;
/** musim: 'daun' = hijaunya berganti warna, berbunga, dan bersalju; 'rumput' = sama tanpa bunga; 'salju' = hanya bersalju. */
export function bahan({ angin: ayun = 0, musim: ikut, ...o } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, ...o });
  if (ayun || ikut) {
    m.onBeforeCompile = (s) => {
      s.uniforms.uWaktu = waktu;
      s.uniforms.uAngin = angin;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWaktu; uniform float uAngin;').replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float fase = instanceMatrix[3].x * .31 + instanceMatrix[3].z * .23;
        #else
          float fase = 0.;
        #endif
        float ayun = ${ayun.toFixed(3)} * uAngin * max(0., position.y - .2);
        transformed.x += sin(uWaktu * 1.5 + fase) * ayun;
        transformed.z += cos(uWaktu * 1.15 + fase * 1.7) * ayun * .7;
        ${ikut ? 'vAcak = fract(sin(fase * 127.1) * 437.5);' : ''}`,
      );
      if (!ikut) return;
      s.uniforms.uMusim = musim;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAcak;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vAcak; uniform vec3 uMusim;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${warnaMusim(ikut === 'rumput' ? '(vAcak * .5)' : 'vAcak', ikut === 'salju' ? '0.' : '1.', ikut === 'salju' ? '.85' : '.95')}`);
    };
    m.customProgramCacheKey = () => `angin${ayun}${ikut ?? ''}`;
  }
  return m;
}

/** Bercak halus untuk tanah & batu; dibuat sendiri supaya tidak ada berkas gambar yang diunduh. */
export function teksturBercak(ulang, kuat = 46, ukuran = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = ukuran;
  const g = c.getContext('2d');
  const d = g.createImageData(ukuran, ukuran);
  let s = 7;
  const acak = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < ukuran * ukuran; i++) {
    const v = 255 - kuat * acak() * acak();
    d.data.set([v, v, v, 255], i * 4);
  }
  g.putImageData(d, 0, 0);
  for (let i = 0; i < 420; i++) {
    g.fillStyle = `rgba(${acak() > 0.5 ? '255,255,255' : '70,70,60'},${0.05 + acak() * 0.1})`;
    g.beginPath();
    g.ellipse(acak() * ukuran, acak() * ukuran, 2 + acak() * 9, 1 + acak() * 5, acak() * 3, 0, 7);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(ulang, ulang);
  t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** Lingkaran cahaya lembut untuk kilau obor, kristal, dan partikel. */
export function teksturKilau() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,.55)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
