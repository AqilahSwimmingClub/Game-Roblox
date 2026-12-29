/** Tanah, laut, dan jalan. Tanah digambar per sektor 250 m: rinci di dekat pemain, kasar di kejauhan. */
import * as THREE from 'three';
import { DERAU, jam } from '../../../racing/src/dunia/bahan.js';
import { LAPIS, RINCI, mutu, uDetail } from '../../../racing/src/dunia/tekstur.js';
import { derau, halus } from '../../../ekspedisi/src/dunia/derau.js';
import { NX, NZ, SEL } from '../peta/peta.js';
import { LEBAR, PANJANG, PUNCAK, X0, Z0, zonaDi } from '../peta/zona.js';
import { PELATARAN, SEKTOR, SX, SZ } from '../peta/isi.js';

const { min, max, floor, hypot, sin, cos } = Math;
const C = (x) => new THREE.Color(x);
/** Letak di peta 0–1 untuk shader. */
const UV = `vec2(${(-X0).toFixed(1)}, ${(-Z0).toFixed(1)})) / vec2(${LEBAR.toFixed(1)}, ${PANJANG.toFixed(1)})`;
const PETAK = SEKTOR / SEL; // 40 petak tiap sektor
export const uBasah = { value: 0 };

const W = { rumput: C('#5c8a3a'), rumput2: C('#8a9f4e'), hutan: C('#36652a'), hutan2: C('#5d7d35'), pasir: C('#e6cf98'), dasar: C('#a9a273'), salju: C('#f2f7ff'), cadas: C('#8b7d70'), cadasSalju: C('#7f8796'), bandara: C('#8f9d56'), masa: C('#5f9470'), taman: C('#5d8c3b') };
const t1 = new THREE.Color();
/** Warna dan campuran permukaan (rumput, pasir, cadas, salju) di satu titik. */
function rupa(x, z, h, curam, warna, i, campuran) {
  const zona = zonaDi(x, z).id;
  const n = derau(x / 37 + 11, z / 37) * 0.6 + derau(x / 11 + 3, z / 11 + 70) * 0.4;
  const [a, b] = zona === 'hutan' ? [W.hutan, W.hutan2] : zona === 'bandara' ? [W.bandara, W.rumput2] : zona === 'masa' ? [W.masa, W.rumput2] : zona === 'kota' ? [W.taman, W.rumput] : [W.rumput, W.rumput2];
  t1.copy(a).lerp(b, n);
  const gunung = halus(660, 520, hypot(x - PUNCAK[0], z - PUNCAK[1]));
  const salju = Math.max(halus(22, 44, h + (n - 0.5) * 22) * gunung, halus(105, 60, hypot(x - 160, z + 2020)));
  const pasir = h < 1 ? 1 : halus(4.6, 2.2, h + (n - 0.5) * 1.8) ;
  const cadas = halus(0.55, 0.95, curam) * (1 - pasir * 0.6);
  if (pasir > 0) t1.lerp(W.pasir, pasir);
  if (h < 0) t1.lerp(W.dasar, halus(0, -5, h));
  if (salju > 0) t1.lerp(W.salju, salju);
  if (cadas > 0) t1.lerp(gunung > 0.3 ? W.cadasSalju : W.cadas, cadas);
  const terang = 0.74 + n * 0.3 + (salju + pasir) * 0.14;
  warna[i * 3] = t1.r * terang;
  warna[i * 3 + 1] = t1.g * terang;
  warna[i * 3 + 2] = t1.b * terang;
  const r = max(0, 1 - pasir - salju - cadas);
  campuran.set([r, pasir * (1 - salju) * (1 - cadas), cadas, salju * (1 - cadas)], i * 4);
}
/** Potongan tanah: `lompat` = petak yang dilewati (1 rinci, 4 kasar); tepinya diberi rok supaya tidak ada celah. */
export function petakTanah(peta, i0, j0, n, lompat, rok = 6, nz = n) {
  const m = n / lompat + 1;
  const p = nz / lompat + 1;
  const jumlah = m * p + (rok ? (m + p) * 2 : 0);
  const [P, Nn, Wn, S] = [new Float32Array(jumlah * 3), new Float32Array(jumlah * 3), new Float32Array(jumlah * 3), new Float32Array(jumlah * 4)];
  const M = NX + 1;
  const H = (i, j) => peta.h[max(0, min(NZ, j)) * M + max(0, min(NX, i))];
  for (let j = 0, c = 0; j < p; j++)
    for (let i = 0; i < m; i++, c++) {
      const [u, v] = [i0 + i * lompat, j0 + j * lompat];
      const [x, z, h] = [u * SEL + X0, v * SEL + Z0, H(u, v)];
      const [gx, gz] = [(H(u + lompat, v) - H(u - lompat, v)) / (2 * SEL * lompat), (H(u, v + lompat) - H(u, v - lompat)) / (2 * SEL * lompat)];
      const q = 1 / hypot(gx, 1, gz);
      P.set([x, h, z], c * 3);
      Nn.set([-gx * q, q, -gz * q], c * 3);
      rupa(x, z, h, hypot(gx, gz), Wn, c, S);
    }
  const isi = [];
  for (let j = 0; j < p - 1; j++) for (let i = 0; i < m - 1; i++) {
    const a = j * m + i;
    isi.push(a, a + m, a + 1, a + 1, a + m, a + m + 1);
  }
  let c = m * p;
  const tepi = rok ? [[(k) => k, 0, m], [(k) => (p - 1) * m + k, 1, m], [(k) => k * m, 1, p], [(k) => k * m + m - 1, 0, p]] : [];
  for (const [di, balik, banyak] of tepi) {
    for (let k = 0; k < banyak; k++) {
      const a = di(k);
      P.set([P[a * 3], P[a * 3 + 1] - rok, P[a * 3 + 2]], (c + k) * 3);
      Nn.set(Nn.subarray(a * 3, a * 3 + 3), (c + k) * 3);
      Wn.set(Wn.subarray(a * 3, a * 3 + 3), (c + k) * 3);
      S.set(S.subarray(a * 4, a * 4 + 4), (c + k) * 4);
      if (k < banyak - 1) isi.push(...(balik ? [a, c + k, di(k + 1), di(k + 1), c + k, c + k + 1] : [a, di(k + 1), c + k, di(k + 1), c + k + 1, c + k]));
    }
    c += banyak;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
  g.setAttribute('color', new THREE.BufferAttribute(Wn, 3));
  g.setAttribute('campur', new THREE.BufferAttribute(S, 4));
  g.setIndex(isi);
  return g;
}
/** peta sektor yang sudah punya tanah rinci; tanah kejauhan berlubang di sana. */
export const petaSektor = new THREE.DataTexture(new Uint8Array(SX * SZ * 4), SX, SZ);
export function bahanTanah(jauh = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uDetail, uBasah, uSektor: { value: petaSektor } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 campur; varying vec4 vC; varying vec3 vD;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = campur; vD = position;');
    const lap = [LAPIS.rumput, LAPIS.pasir, LAPIS.cadas, LAPIS.salju];
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vC; varying vec3 vD; uniform float uBasah; uniform sampler2D uSektor; ${jauh ? '' : RINCI}\nvec3 gR = vec3(.5, 0., 0.);`)
      .replace('#include <color_fragment>', jauh ? `#include <color_fragment>
        if (texture2D(uSektor, (vD.xz + ${UV}).r > .5) discard;` : `#include <color_fragment>
        { vec2 q = vD.xz; vec2 dx = dFdx(q), dy = dFdy(q); float jauhnya = length(vViewPosition);
          ${mutu.ringan ? `int k = vC.x > .5 ? ${lap[0]} : vC.y > .5 ? ${lap[1]} : vC.z > .5 ? ${lap[2]} : ${lap[3]}; float sk = SKALA[k]; gR = rinciGrad(q * sk, dx * sk, dy * sk, k);`
          : `gR = vec3(0.); ${lap.map((k, i) => `if (vC[${i}] > .03) { float sk = SKALA[${k}]; gR += vC[${i}] * (rinciGrad(q * sk, dx * sk, dy * sk, ${k}) * .65 + rinciGrad(q * sk * .23, dx * sk * .23, dy * sk * .23, ${k}) * .35); }`).join(' ')}`}
          float kuat = mix(1.5, .5, smoothstep(30., 260., jauhnya)); diffuseColor.rgb *= 1. + (gR.x - .5) * kuat * (1. - vC.w * .5); diffuseColor.rgb *= 1. - uBasah * .22; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness - uBasah * .25 - vC.w * .2;')
      .replace('#include <normal_fragment_maps>', jauh || mutu.ringan ? '' : 'normal = lekukkan(-vViewPosition, normal, gR.yz * (1. - vC.w * .5));');
  };
  m.customProgramCacheKey = () => `tanah${jauh}${mutu.ringan}`;
  m.userData.tetap = true;
  return m;
}
/** Tanah kasar seluruh pulau untuk kejauhan. */
export const tanahJauh = (peta) => petakTanah(peta, 0, 0, NX, 8, 0, NZ);
export const tanahSektor = (peta, i, j, lompat) => petakTanah(peta, i * PETAK, j * PETAK, PETAK, lompat);

// ---------- laut ----------
export function buatLaut(peta) {
  // petanya cukup tiap 12,5 m
  const [M, L] = [NX / 2 + 1, NZ / 2 + 1];
  const isi = new Uint8Array(M * L);
  for (let c = 0; c < isi.length; c++) isi[c] = max(0, min(255, ((peta.h[((c / M) | 0) * 2 * (NX + 1) + (c % M) * 2] + 16) / 20) * 255));
  const dalam = new THREE.DataTexture(isi, M, L, THREE.RedFormat);
  Object.assign(dalam, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, unpackAlignment: 1, needsUpdate: true });
  const u = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), dalam: { value: dalam }, jam, langit: { value: C('#8fcaf2') }, puncak: { value: C('#2f80d8') }, cahaya: { value: C('#fff') }, surya: { value: new THREE.Vector3(0, 1, 0) }, terang: { value: 1 }, angin: { value: 1 },
  };
  const m = new THREE.ShaderMaterial({
    fog: true, transparent: true, uniforms: u,
    vertexShader: '#include <common>\n#include <fog_pars_vertex>\nvarying vec3 d; void main(){ vec4 w = modelMatrix * vec4(position, 1.); d = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nvarying vec3 d; uniform sampler2D dalam; uniform float jam, terang, angin; uniform vec3 langit, puncak, cahaya, surya; ${DERAU}
      float ombak(vec2 p) { return derau(p + jam * vec2(.35, .22)) * .6 + derau(p * 2.3 - jam * vec2(.3, .5)) * .4; }
      void main(){
        vec2 u = (d.xz + ${UV}; vec2 k = clamp(u, 0., 1.);
        float dl = -(texture2D(dalam, k).r * 20. - 16.); if (k != u) dl = 16.;
        vec3 v = normalize(cameraPosition - d); float j = length(cameraPosition - d);
        ${mutu.ringan ? 'vec3 n = vec3(0., 1., 0.); float o = derau(d.xz * .1 + jam * .3); n.xz += (o - .5) * .16;' : `vec2 q = d.xz * .16; float o = ombak(q); float e = .22; vec3 n = normalize(vec3((o - ombak(q + vec2(e, 0.))) * .9 * angin, 1., (o - ombak(q + vec2(0., e))) * .9 * angin)); n = normalize(mix(n, vec3(0., 1., 0.), smoothstep(120., 900., j)));`}
        vec3 dangkal = vec3(.10, .60, .62), sedang = vec3(.02, .30, .50), biru = vec3(.008, .13, .33);
        vec3 w = mix(mix(dangkal, sedang, smoothstep(.4, 4.5, dl)), biru, smoothstep(4., 13., dl)) * terang * (.85 + .3 * o);
        float f = .03 + .75 * pow(1. - max(dot(v, n), 0.), 4.);
        vec3 r = reflect(-v, n); w = mix(w, mix(langit, puncak, clamp(r.y * 1.4, 0., 1.)), f);
        w += cahaya * (pow(max(dot(r, surya), 0.), 220.) * 1.6 + pow(max(dot(r, surya), 0.), 24.) * .12);
        float buih = smoothstep(.95, .1, dl + (derau(d.xz * .5 + jam * .4) - .5) * .9 + sin(jam * .9 + d.x * .05 + d.z * .04) * .3) * (.55 + .45 * derau(d.xz * 1.7 - jam * .5));
        w = mix(w, vec3(.95, .99, 1.) * (terang * .8 + .2), clamp(buih, 0., 1.) * .85 + smoothstep(.72, .8, o) * .12 * angin);
        gl_FragColor = vec4(w, mix(.62, .96, smoothstep(0., 2.6, dl)) );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  Object.assign(m.uniforms, { jam });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(12000, 14000).rotateX(-Math.PI / 2), m);
  o.renderOrder = 1;
  o.frustumCulled = false;
  return o;
}

// ---------- jalan ----------
const JENIS = { jalan: 0, bulevar: 1, raya: 1, tanah: 2, salju: 3, jembatan: 4, kayu: 5, layang: 6, landasan: 7 };
const TROTOAR = 8, SISI = 9, SIMPANG = 10, PENDAR = 11, KERB = 12, LATAR = 13;
const BLOK = 500;
/** Semua jalan, trotoar, pagar jembatan, dan simpang; dikelompokkan per blok 500 m supaya yang di luar pandangan tidak digambar. */
export function buatJalan(peta) {
  const blok = new Map();
  const di = (x, z) => {
    const k = `${floor(x / BLOK)},${floor(z / BLOK)}`;
    if (!blok.has(k)) blok.set(k, { p: [], n: [], j: [], i: [] });
    return blok.get(k);
  };
  const titik = (B, x, y, z, nx, ny, nz, u, v, jenis, ujung) => (B.p.push(x, y, z), B.n.push(nx, ny, nz), B.j.push(u, v, jenis, ujung), B.p.length / 3 - 1);
  const lapisAtas = (e) => 0.02 + (e.i % 5) * 0.012;
  for (const e of peta.ruas) {
    const [L, jn] = [e.lebar / 2, JENIS[e.jenis]];
    const naik = lapisAtas(e);
    // [geser, tinggi, jenis, normal samping] – pasangan bertetangga membentuk satu pita
    const pita = [[[-L, naik, jn, 0], [0, naik + (e.melayang ? 0 : 0.05), jn, 0]], [[0, naik + (e.melayang ? 0 : 0.05), jn, 0], [L, naik, jn, 0]]];
    if (e.melayang) {
      const dalam = e.jenis === 'kayu' ? 0.5 : 1.3;
      for (const s of [-1, 1]) {
        const [a, b] = [[s * L, naik, SISI, s], [s * L, -dalam, SISI, s]];
        pita.push(s > 0 ? [a, b] : [b, a]);
        const pagar = [[s * (L - 0.1), 1.15, e.jenis === 'layang' ? PENDAR : KERB, -s], [s * (L - 0.1), e.jenis === 'layang' ? 0.85 : 0.75, e.jenis === 'layang' ? PENDAR : KERB, -s]];
        pita.push(pagar, [pagar[1], pagar[0]]);
      }
      pita.push([[L, -dalam, SISI, 0], [-L, -dalam, SISI, 0]]);
    } else if (e.jenis !== 'tanah' && e.jenis !== 'salju' && e.jenis !== 'landasan') {
      const lebar = e.tepi === 'gedung' || e.jenis === 'bulevar' || BUND.includes(e.a) ? 4.4 : 0;
      if (lebar) for (const s of [-1, 1]) {
        if (BUND.includes(e.a) && s < 0) continue; // sisi dalam bundaran
        const isi = [[s * L, 0, KERB, -s], [s * L, 0.17, KERB, -s], [s * L, 0.17, TROTOAR, 0], [s * (L + lebar), 0.17, TROTOAR, 0], [s * (L + lebar), 0.17, KERB, s], [s * (L + lebar), -0.9, KERB, s]];
        for (let k = 0; k < 6; k += 2) pita.push(s > 0 ? [isi[k + 1], isi[k]].reverse() : [isi[k + 1], isi[k]]);
      }
    }
    for (const [a, b] of pita) {
      const samping = a[2] === TROTOAR || (a[2] === KERB && !e.melayang);
      let lalu = null;
      for (let k = 0; k <= e.n; k++) {
        const s = k * e.langkah;
        const ujung = min(s, e.total - s);
        if (samping && ujung < 13 && !BUND.includes(e.a)) {
          lalu = null;
          continue;
        }
        const B = di(e.x[min(k, e.n - 1)], e.z[min(k, e.n - 1)]);
        const [c, d] = [cos(e.arah[k]), -sin(e.arah[k])];
        const tanjak = (e.y[min(e.n, k + 1)] - e.y[max(0, k - 1)]) / ((min(e.n, k + 1) - max(0, k - 1)) * e.langkah);
        const buat = (q) => titik(B, e.x[k] + c * q[0], e.y[k] + q[1], e.z[k] + d * q[0], q[3] ? c * q[3] : -sin(e.arah[k]) * tanjak, q[3] ? 0 : a === pita.at(-1)[0] && e.melayang ? -1 : 1, q[3] ? d * q[3] : -cos(e.arah[k]) * tanjak, q[0], s, q[2], ujung);
        const kini = [buat(a), buat(b), B];
        if (lalu) {
          let [p, q] = lalu;
          if (lalu[2] !== B) {
            // pindah blok: titik sebelumnya disalin
            const salin = (i) => (B.p.push(...lalu[2].p.slice(i * 3, i * 3 + 3)), B.n.push(...lalu[2].n.slice(i * 3, i * 3 + 3)), B.j.push(...lalu[2].j.slice(i * 4, i * 4 + 4)), B.p.length / 3 - 1);
            [p, q] = [salin(p), salin(q)];
          }
          B.i.push(p, kini[0], q, q, kini[0], kini[1]);
        }
        lalu = kini;
      }
    }
  }
  // pelataran beton mengikuti petak tanah
  for (const [x0, z0, x1, z1] of PELATARAN)
    for (let x = x0; x < x1; x += SEL)
      for (let z = z0; z < z1; z += SEL) {
        const B = di(x, z);
        const v = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => titik(B, x + a * SEL, peta.tanah(x + a * SEL, z + b * SEL) + 0.1, z + b * SEL, 0, 1, 0, x + a * SEL, z + b * SEL, LATAR, 99));
        B.i.push(v[0], v[2], v[1], v[1], v[2], v[3]);
      }
  // simpang: cakram datar yang menutup pertemuan jalan
  for (const s of Object.values(peta.simpang)) {
    if (!s.ruas.length) continue;
    const besar = max(...s.ruas.map((e) => (e.jenis === 'landasan' ? 15 : e.lebar)));
    const alam = s.ruas.filter((e) => ['tanah', 'salju', 'kayu'].includes(e.jenis));
    const jn = alam.length > s.ruas.length / 2 ? JENIS[alam[0].jenis === 'kayu' ? 'tanah' : alam[0].jenis] : SIMPANG;
    const r = BUND.includes(s.id) ? besar * 0.62 : s.ruas.length === 1 ? besar * 0.9 : besar * 0.72;
    const B = di(s.x, s.z);
    const y = s.y + 0.09;
    const c = titik(B, s.x, y, s.z, 0, 1, 0, 0, 0, jn, 0);
    const n = 20;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const q = titik(B, s.x + sin(a) * r, y - 0.05, s.z + cos(a) * r, 0, 1, 0, sin(a) * r, cos(a) * r, jn, 0);
      if (i) B.i.push(c, q - 1, q);
    }
  }
  const bahan = bahanJalan();
  const grup = new THREE.Group();
  for (const B of blok.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
    g.setAttribute('j', new THREE.Float32BufferAttribute(B.j, 4));
    g.setIndex(B.i);
    const m = new THREE.Mesh(g, bahan);
    m.receiveShadow = true;
    grup.add(m);
  }
  return grup;
}
const BUND = ['rn', 're', 'rs', 'rw'];
function bahanJalan() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uDetail, uBasah, uJam: jam });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 j; varying vec4 vJ; flat varying float vK; varying vec3 vD;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvJ = j; vK = j.z; vD = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vJ; flat varying float vK; varying vec3 vD; uniform float uBasah, uJam; ${RINCI} ${DERAU}
        vec3 gR; float gGenang = 0.; vec3 gPijar = vec3(0.); float gLicin = .92;
        float garis(float x, float l) { float w = fwidth(x) * .75; return 1. - smoothstep(l - w, l + w, abs(x)); }`)
      .replace('#include <color_fragment>', `
        int k = int(vK + .5); float u = vJ.x, v = vJ.y, uj = vJ.w; vec3 w; int lap = ${LAPIS.aspal}; vec2 q = vD.xz; float putih = 0., kuning = 0.;
        float titik = step(.5, fract(v / 9.));
        if (k == 0 || k == 1 || k == 4 || k == 10 || k == 7 || k == 6) {
          w = k == 4 ? vec3(.20, .20, .21) : k == 7 ? vec3(.115, .12, .13) : k == 6 ? vec3(.05, .06, .11) : vec3(.085, .088, .098); float L = k == 1 ? 9.5 : k == 7 ? 22. : k == 6 || k == 4 ? 7. : 6.5;
          float b = step(12., uj);
          if (k != 10) putih = garis(abs(u) - L + .45, .1) * step(9., uj);
          if (k == 0 || k == 4) putih += garis(u, .09) * titik * b;
          if (k == 1) { kuning = garis(abs(u) - .28, .09) * b; putih += garis(abs(u) - 4.8, .08) * titik * b; }
          if ((k == 0 || k == 1) && uj > 11.2 && uj < 14.4) putih = max(putih, step(.5, fract(u / 1.25)) * step(abs(u), L - .8));
          if (k == 7) { putih = garis(u, .35) * step(.45, fract(v / 46.)) + garis(abs(u) - L + 1.4, .3); if (uj > 24. && uj < 62.) putih += step(.5, fract(u / 3.6)) * step(abs(u), 18.) * step(2.4, abs(u)); if (uj > 120. && uj < 162.) putih += step(abs(abs(u) - 9.), 2.); }
        } else if (k == 2) { lap = ${LAPIS.tanah}; float jl = exp(-pow((abs(u) - 1.5) * 1.6, 2.)); w = mix(vec3(.33, .205, .11), vec3(.23, .14, .075), jl * .8); w = mix(w, vec3(.16, .26, .07), smoothstep(3.6, 5., abs(u) + derau(q * .4) * 1.2)); }
        else if (k == 3) { lap = ${LAPIS.salju}; float jl = exp(-pow((abs(u) - 1.6) * 1.5, 2.)); w = mix(vec3(.62, .72, .86), vec3(.40, .50, .66), jl * .7); w = mix(w, vec3(.86, .92, 1.), smoothstep(4.2, 5.8, abs(u) + derau(q * .3) * 1.4)); gLicin = .34; }
        else if (k == 5) { lap = ${LAPIS.papan}; q = vec2(v, u); w = vec3(.36, .22, .12) * (.82 + .3 * acak(vec2(floor(v / .55), 2.))) * (1. - .55 * garis(fract(v / .55) - .5, .47) * 0. - .5 * step(.92, fract(v / .55))); }
        else if (k == 8) { lap = ${LAPIS.beton}; vec2 g = abs(fract(vec2(u, v) / 1.5) - .5); w = vec3(.52, .47, .42) * (.94 + .1 * acak(floor(vec2(u, v) / 1.5))) * (1. - .28 * step(.478, max(g.x, g.y))); }
        else if (k == 13) { lap = ${LAPIS.beton}; vec2 g = abs(fract(vec2(u, v) / 7.) - .5); w = vec3(.33, .335, .34) * (.93 + .1 * acak(floor(vec2(u, v) / 7.))) * (1. - .35 * step(.492, max(g.x, g.y))); }
        else if (k == 9) { lap = ${LAPIS.beton}; q = vec2(v, vD.y); w = vec3(.36, .37, .39); }
        else if (k == 11) { w = vec3(.02); float al = .6 + .4 * sin(v * .12 - uJam * 3.); gPijar = mix(vec3(.05, .75, 1.3), vec3(.95, .2, 1.3), .5 + .5 * sin(v * .02)) * al * 1.5; }
        else { lap = ${LAPIS.beton}; w = vec3(.62, .61, .58); }
        float sk = SKALA[lap]; gR = rinciUv(q * sk, lap);
        ${mutu.ringan ? '' : 'if (k < 9 || k == 10 || k == 13) { vec3 r2 = rinciUv(q * .07, lap); gR.x = gR.x * .65 + r2.x * .35; }'}
        w *= 1. + (gR.x - .5) * 1.3;
        if (k == 6) { float t = garis(abs(u) - 6.2, .16) + garis(u, .1) * titik; gPijar = vec3(.1, .8, 1.25) * t * 1.3; }
        float aus = .72 + .4 * gR.x; w = mix(w, vec3(.78), clamp(putih, 0., 1.) * aus); w = mix(w, vec3(.85, .55, .05), clamp(kuning, 0., 1.) * aus);
        if (uBasah > .01 && k != 9 && k != 11) { float g = derau(vD.xz * .12) * .7 + derau(vD.xz * .4) * .3; gGenang = smoothstep(1. - uBasah * .62, 1.05 - uBasah * .5, g) * (k == 13 ? 1. : step(abs(u), 6.)); w *= 1. - uBasah * .35; }
        diffuseColor.rgb = w;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(clamp(gLicin * (1.1 - .2 * gR.x) - uBasah * .3, .2, 1.), .05, gGenang);')
      .replace('#include <normal_fragment_maps>', mutu.ringan ? '' : 'normal = lekukkan(-vViewPosition, normal, gR.yz * (1. - gGenang) * .8);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gPijar;');
  };
  m.customProgramCacheKey = () => `jalankota${mutu.ringan}`;
  return m;
}
/** Letak tiang penyangga jembatan dan jalan layang: [x, y atas, z, arah, tinggi, jenis]. */
export function tiangJembatan(peta) {
  const isi = [];
  for (const e of peta.ruas) {
    if (!e.melayang) continue;
    const jarak = e.jenis === 'kayu' ? 14 : 34;
    for (let s = jarak * 0.7; s < e.total - jarak * 0.5; s += jarak) {
      const p = peta.titik(e, s);
      const dasar = peta.tanah(p.x, p.z);
      if (p.y - dasar < 2.6) continue;
      // jangan menancap di jalan lain di bawahnya
      if (e.jenis === 'layang' && peta.jalanDi(p.x, p.z, p.y - 5, 1, {})) continue;
      isi.push({ x: p.x, y: p.y - 1, z: p.z, a: p.a, t: p.y - 1 - dasar + 1.5, jenis: e.jenis });
    }
  }
  return isi;
}

