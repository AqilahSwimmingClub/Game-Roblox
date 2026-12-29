/**
 * Detail permukaan dari satu gambar abu-abu berisi 16 lapis (alat/tekstur.py). Tiap lapis: r = terang-gelap, gb = kemiringan,
 * jadi satu pengambilan contoh memberi warna, lekuk, dan kekasaran sekaligus; warnanya tetap dari tiap arena.
 */
import * as THREE from 'three';

export const LAPIS = { aspal: 0, beton: 1, batu: 2, lumut: 3, kulitKayu: 4, papan: 5, tanah: 6, rumput: 7, pasir: 8, salju: 9, logam: 10, kain: 11, bulu: 12, cadas: 13, sisik: 14, kulit: 15 };
/** Pengulangan per meter dan kuat lekuk (m) tiap lapis. */
const SKALA = [0.55, 0.3, 0.16, 0.22, 0.5, 0.42, 0.34, 0.5, 0.2, 0.16, 0.5, 2.6, 1.7, 0.18, 2.2, 1.6];
const LEKUK = [0.02, 0.02, 0.16, 0.12, 0.07, 0.03, 0.05, 0.05, 0.07, 0.12, 0.004, 0.004, 0.012, 0.11, 0.008, 0.004];
const larik = (d) => `float[16](${d.map((x) => x.toFixed(4)).join(',')})`;

export const uDetail = { value: null };
export const uDaun = { value: null };
/** Mutu Rendah: tanpa lekuk cahaya dan satu contoh gambar per titik. Diisi Sirkuit sebelum bahan pertama dikompilasi. */
export const mutu = { ringan: false };
/** Derau dari gambar kecil: satu pengambilan contoh, jauh lebih murah daripada empat hitungan acak. */
const kotakAcak = new Uint8Array(128 * 128);
for (let i = 0, x = 12345; i < kotakAcak.length; i++) (x = (x * 1103515245 + 12345) & 0x7fffffff), (kotakAcak[i] = x >> 16);
const gambarAcak = new THREE.DataTexture(kotakAcak, 128, 128, THREE.RedFormat);
Object.assign(gambarAcak, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
export const uAcak = { value: gambarAcak };
export const DERAU_CEPAT = `
  uniform sampler2D uAcak;
  float acak(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float derau(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return textureLod(uAcak, (i + f + .5) / 128., 0.).r; }`;
/** Dipasang di awal shader. rinciTri = detail pada titik p (m) dengan sisi terdekat ke arah n; rinciUv = detail pada koordinat uv. */
export const RINCI = `
  precision highp sampler2DArray; uniform sampler2DArray uDetail;
  const float SKALA[16] = ${larik(SKALA)}; const float LEKUK[16] = ${larik(LEKUK)};
  // hasil: x = terang-gelap 0..1, yz = lekuk per piksel layar
  vec3 rinciGrad(vec2 u, vec2 dx, vec2 dy, int k) { vec3 t = textureGrad(uDetail, vec3(u, float(k)), dx, dy).rgb; vec2 g = (t.gb - .5) * 2. * LEKUK[k] * 40.; return vec3(t.r, dot(g, dx), dot(g, dy)); }
  vec3 rinciUv(vec2 u, int k) { return rinciGrad(u, dFdx(u), dFdy(u), k); }
  vec3 rinciTri(vec3 p, vec3 n, int k, float s) { vec3 a = abs(n); p *= SKALA[k] * s; vec3 dx = dFdx(p), dy = dFdy(p);
    return a.y > a.x && a.y > a.z ? rinciGrad(p.xz, dx.xz, dy.xz, k) : a.x > a.z ? rinciGrad(p.zy, dx.zy, dy.zy, k) : rinciGrad(p.xy, dx.xy, dy.xy, k); }
  vec3 lekukkan(vec3 pos, vec3 nn, vec2 dh) { vec3 sx = dFdx(pos), sy = dFdy(pos); vec3 r1 = cross(sy, nn), r2 = cross(nn, sx); float det = dot(sx, r1); vec3 g = sign(det) * (dh.x * r1 + dh.y * r2); return normalize(max(abs(det), 1e-7) * nn - g); }`;

let janji;
const muatGambar = (nama) => new Promise((ya, tidak) => {
  const g = new Image();
  g.onload = () => ya(g);
  g.onerror = tidak;
  g.src = `${import.meta.env.BASE_URL}tekstur/${nama}`;
});
/** u = ukuran lapis (256 di HP lemah, 512 lainnya). Dimuat sekali; gagal mengunduh = permukaan polos, permainan tetap jalan. */
export function siapkanTekstur(u = 512) {
  return (janji ??= Promise.all([muatGambar('detail.webp'), muatGambar('daun.webp')]).then(([g, d]) => {
    const k = document.createElement('canvas');
    k.width = k.height = u;
    const c = k.getContext('2d', { willReadFrequently: true });
    const isi = new Uint8Array(u * u * 4 * 16);
    const s = g.width / 4;
    for (let l = 0; l < 16; l++) {
      c.drawImage(g, (l % 4) * s, Math.floor(l / 4) * s, s, s, 0, 0, u, u);
      const p = c.getImageData(0, 0, u, u).data;
      const a = l * u * u * 4;
      const kuat = u / 40 / 2;
      for (let y = 0; y < u; y++)
        for (let x = 0; x < u; x++) {
          const i = (y * u + x) * 4;
          const h = p[i];
          const o = a + i;
          isi[o] = h;
          isi[o + 1] = 127.5 + (p[(y * u + ((x + 1) % u)) * 4] - h) * kuat * 0.5;
          isi[o + 2] = 127.5 + (p[(((y + 1) % u) * u + x) * 4] - h) * kuat * 0.5;
          isi[o + 3] = 255;
        }
    }
    const t = new THREE.DataArrayTexture(isi, u, u, 16);
    Object.assign(t, { format: THREE.RGBAFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: u > 256 ? 2 : 1, needsUpdate: true });
    uDetail.value = t;
    const daun = new THREE.Texture(d);
    Object.assign(daun, { colorSpace: THREE.SRGBColorSpace, anisotropy: 1, needsUpdate: true });
    uDaun.value = daun;
  }).catch(() => {
    janji = null;
  }));
}
