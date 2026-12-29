/** Permukaan jalan, pagar, medan, dan cairan (laut, sungai, lava, lautan awan). */
import * as THREE from 'three';
import { derau } from '../../../ekspedisi/src/dunia/derau.js';
import { LEBAR, TEPI } from '../balap/fisika.js';
import { DERAU_CEPAT, LAPIS, RINCI, mutu, uAcak, uDetail } from './tekstur.js';
import { BAHAN, DERAU, b, gabung, gumpal, jam, kotak, kotakHalus, tabung, taruh } from './bahan.js';

const POLA = { aspal: 0, beton: 1, batu: 2, kayu: 3, pasir: 4, es: 5, kaca: 6, logam: 7 };
/** Lapis detail tiap pola jalan; −1 = tanpa foto. */
const LAPIS_JALAN = { aspal: 0, beton: 1, batu: 1, kayu: 5, pasir: 8, es: 9, kaca: -1, logam: 10 };
/** Lapis tanah tiap arena: [dekat jalan, jauh, lereng curam]. */
const { tanah, rumput, lumut, batu, cadas, pasir, salju, beton } = LAPIS;
const LAPIS_TANAH = { pantai: [pasir, rumput, cadas], hutan: [tanah, rumput, lumut], sawah: [rumput, rumput, tanah], gunung: [cadas, batu, batu], neon: [beton, beton, beton], lampion: [tanah, rumput, batu], pelabuhan: [beton, beton, batu], gurun: [pasir, pasir, cadas], salju: [salju, salju, batu], rawa: [tanah, rumput, lumut], ngarai: [tanah, rumput, cadas], bulan: [batu, batu, batu] };
const W = new THREE.Color();
const w = (x) => new THREE.Color(x);

/** Pita yang menyusuri lintasan. profil = [[geser, tinggi], …]; tiap titik menyimpan (geser, jarak) untuk dipakai shader. */
export function pita(L, profil, { dari = 0, sampai = L.panjang, langkah = L.langkah * 2 } = {}) {
  const n = Math.max(2, Math.round((sampai - dari) / langkah));
  const m = profil.length;
  const p = new Float32Array((n + 1) * m * 3);
  const u = new Float32Array((n + 1) * m * 2);
  const idx = [];
  const t = {};
  for (let i = 0; i <= n; i++) {
    const s = dari + ((sampai - dari) * i) / n;
    for (let j = 0; j < m; j++) {
      const [l, h] = profil[j];
      L.titik(s, l, h, t);
      const k = i * m + j;
      p.set([t.x, t.y, t.z], k * 3);
      u.set([l, s], k * 2);
      if (i < n && j < m - 1) idx.push(k, k + 1, k + m, k + 1, k + m + 1, k + m);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function bahanJalan(a, rinci) {
  const j = a.jalan;
  const m = new THREE.MeshStandardMaterial({ roughness: j.kasar, metalness: j.pola === 'logam' ? 0.85 : j.pola === 'kaca' ? 0.5 : 0, side: a.alam === 'layang' ? THREE.DoubleSide : THREE.FrontSide });
  const u = { uJam: jam, uW1: { value: w(j.warna) }, uW2: { value: w(j.kedua) }, uBahu: { value: w(j.bahu) }, uT1: { value: w(j.tepi[0]) }, uT2: { value: w(j.tepi[1]) }, uBasah: { value: j.basah }, uPijar: { value: j.pijar ?? 0 }, uRetak: { value: w(j.retak ?? '#000') }, uDetail, uAcak };
  const lap = LAPIS_JALAN[j.pola];
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vJ; varying vec3 vDunia;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvJ = uv; vDunia = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        #define POLA ${POLA[j.pola]}
        varying vec2 vJ; varying vec3 vDunia; uniform float uJam, uBasah, uPijar; uniform vec3 uW1, uW2, uBahu, uT1, uT2, uRetak; ${DERAU_CEPAT} ${RINCI}
        vec3 gRinci; float gKasar; float gGenang; vec3 gPijar; vec2 gRiak;`)
      .replace('#include <color_fragment>', `
        float l = vJ.x, d = vJ.y, al = abs(l); vec2 q = vDunia.xz; vec4 dq = vec4(dFdx(q), dFdy(q));
        float besar = derau(q * .11), halus = derau(q * 1.7) * .6 + derau(q * 5.3) * .4;
        float jauh = smoothstep(90., 20., length(vViewPosition));
        vec3 c = mix(uW1, uW2, clamp(halus * .55 + besar * .5 - .12, 0., 1.)); gKasar = .9 + halus * .2; gPijar = vec3(0.); gRiak = vec2(0.);
        float jalan = 1. - smoothstep(${LEBAR.toFixed(1)}, ${(LEBAR + 0.05).toFixed(2)}, al);
        gRinci = vec3(.5, 0., 0.);
        #if ${lap} >= 0
          // dua ukuran digabung supaya ulangan gambar tidak kentara
          gRinci = rinciUv(${j.pola === 'kayu' ? 'vec2(l * .25, d * .2583)' : `q * ${{ aspal: '1.05', beton: '.24', batu: '.5', pasir: '.16', es: '.12', logam: '.4' }[j.pola] ?? '.4'}`}, ${lap < 0 ? 0 : lap});
          ${mutu.ringan ? '' : `vec3 r2 = rinciUv(mat2(.8, .6, -.6, .8) * q * ${j.pola === 'kayu' ? '.21' : '.093'}, ${j.pola === 'aspal' ? 1 : lap < 0 ? 0 : lap}); gRinci.x += (r2.x - .5) * .8; gRinci.yz += r2.yz * .5;`}
          c *= 1. + (gRinci.x - .5) * ${{ aspal: '1.55', kayu: '1.9', es: '.7', logam: '.9', pasir: '1.1' }[j.pola] ?? '1.5'};
        #endif
        #if POLA == 0
          // tambalan, retak rambut, dan jalur ban yang lebih gelap
          float tambal = smoothstep(.66, .69, derau(q * .07 + 40.)); c *= 1. - .16 * tambal; float rt = derau(q * .55 + derau(q * 1.9) * .5); c *= 1. - .38 * smoothstep(.022, .0, abs(rt - .5)) * smoothstep(.5, .7, besar) * jauh;
          c = mix(c, c * .72, smoothstep(.9, .1, abs(al - 2.7)) * .45);
        #elif POLA == 1
          vec2 k = vec2(l, d) / vec2(4.3, 7.); vec2 f = abs(fract(k) - .5); c *= .94 + .1 * acak(floor(k)); c *= 1. - .45 * smoothstep(.485, .497, max(f.x, f.y)) * jauh;
        #elif POLA == 2
          vec2 k = vec2(l * .8 + step(1., mod(floor(d * 1.1), 2.)) * .5, d * 1.1); vec2 f = abs(fract(k) - .5); c *= .78 + .4 * acak(floor(k)); float nat = smoothstep(.38, .48, max(f.x, f.y)); c *= 1. - .5 * nat * jauh; gKasar += nat * .3;
        #elif POLA == 3
          float k = d * 1.55; float f = abs(fract(k) - .5); c *= .8 + .36 * acak(vec2(floor(k), floor(l / 6. + acak(vec2(floor(k), 2.))))); c *= .9 + .2 * derau(vec2(l * .7, d * 9.)); c *= 1. - .6 * smoothstep(.45, .49, f) * jauh;
        #elif POLA == 4
          c = mix(c, c * .82, smoothstep(1.2, .2, abs(al - 2.6)) * .55);
        #elif POLA == 5
          float retak = smoothstep(.035, .0, abs(derau(q * .32 + derau(q * .9) * .5) - .5)) + .6 * smoothstep(.03, .0, abs(derau(q * .8 + 7.) - .5)); c = mix(c, vec3(1.), clamp(retak, 0., 1.) * .5); float salju = smoothstep(.52, .8, besar * .6 + halus * .4 + smoothstep(5., 8.6, al) * .3); c = mix(c, vec3(.94, .97, 1.), salju); gKasar = mix(.7, 3.6, salju);
        #elif POLA == 6
          vec2 k = vec2(l, d) / 2.866; vec2 f = abs(fract(k) - .5); float gr = smoothstep(.462, .492, max(f.x, f.y)); c = mix(c * .55, uW2, gr * .6); gPijar += uW2 * gr * .55 * uPijar + uT2 * pow(max(0., sin(d * .06 - uJam * 3.)), 24.) * .5 * uPijar;
        #elif POLA == 7
          vec2 k = vec2(l, d) / vec2(2.866, 4.); vec2 f = abs(fract(k) - .5); float sela = smoothstep(.468, .492, max(f.x, f.y)); c *= .8 + .35 * acak(floor(k)); c *= 1. - .6 * sela; gKasar = .7 + .7 * acak(floor(k) + 3.); float led = smoothstep(.09, .04, abs(al - 4.3)); gPijar += mix(uT1, uT2, step(0., l)) * led * step(.35, fract(d * .08 - uJam * 1.6)) * uPijar;
        #endif
        #if POLA < 3
          float putih = smoothstep(.11, .06, abs(l)) * step(.5, fract(d / 7.)) + smoothstep(.1, .05, abs(al - ${(LEBAR - 0.45).toFixed(2)}));
          c = mix(c, vec3(.92), clamp(putih, 0., 1.) * clamp(.42 + gRinci.x * .75, 0., .95));
        #endif
        float bara = dot(uRetak, vec3(1.)) > 0. ? smoothstep(.022, .0, abs(derau(q * .23 + derau(q * .8) * .6) - .5)) * smoothstep(.45, .7, besar) : 0.; gPijar += uRetak * bara * (1.6 + .6 * sin(uJam * 1.5 + besar * 20.));
        // genangan: air tenang yang memantulkan langit
        gGenang = uBasah * smoothstep(1.02 - uBasah * .62, 1.12 - uBasah * .5, derau(q * .13 + 11.) * .72 + derau(q * .41) * .4) * jalan;
        float lembap = uBasah * .55; c *= 1. - .42 * max(lembap, gGenang);
        gRiak = (vec2(derau(q * 3. + uJam * 1.4), derau(q * 3. - uJam * 1.1 + 30.)) - .5) * gGenang * .1;
        // bahu dan kerb
        vec3 rb = al > ${(LEBAR + 0.95).toFixed(2)} ? rinciGrad(q * .3, dq.xy * .3, dq.zw * .3, ${(LAPIS_TANAH[a.id] ?? [beton])[0]}) : vec3(.5, 0., 0.); vec3 bahu = uBahu * (.8 + .16 * besar + (rb.x - .3) * .85); if (al > ${(LEBAR + 0.95).toFixed(2)}) gRinci = rb; float selang = step(.5, fract(d / 4.6));
        vec3 kerb = mix(uT1, uT2, selang) * (.78 + .22 * smoothstep(.2, .7, gRinci.x + besar * .4)) * (1. - .3 * smoothstep(.47, .5, abs(fract(d / 2.3) - .5)));
        float diKerb = step(${LEBAR.toFixed(1)}, al) * step(al, ${(LEBAR + 0.95).toFixed(2)});
        c = mix(c, bahu, step(${(LEBAR + 0.95).toFixed(2)}, al)); c = mix(c, kerb, diKerb); gKasar = mix(gKasar, .9, 1. - jalan); gPijar += kerb * diKerb * uPijar * .75;
        // garis start kotak-kotak
        float mulai = step(d, 2.4) * jalan; c = mix(c, vec3(step(.5, fract((floor(l / .8) + floor(d / .8)) * .5))), mulai * .95);
        c *= mix(.35, 1., smoothstep(-.7, .1, normalize(vNormal).y + 1.));
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness * gKasar * (1.2 - .4 * gRinci.x) * (1. - uBasah * .35), .05, 1.); roughnessFactor = mix(roughnessFactor, .05, gGenang);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${mutu.ringan ? '' : 'normal = lekukkan(-vViewPosition, normal, gRinci.yz * (1. - gGenang));'}
        normal = normalize(normal - (viewMatrix * vec4(gRiak.x, 0., gRiak.y, 0.)).xyz);`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gPijar;');
  };
  m.customProgramCacheKey = () => `jalan-${j.pola}-${rinci > 0.5}-${a.alam}`;
  return m;
}

export function buatJalan(L, a, rinci) {
  const layang = a.alam === 'layang';
  const B = TEPI + 0.7;
  const R = LEBAR;
  const bawah = layang ? -1.5 : -2.6;
  const profil = [[-B, bawah], [-B, 0.02], [-R - 0.95, 0.02], [-R - 0.5, 0.09], [-R, 0], [-R / 2, 0.03], [0, 0.05], [R / 2, 0.03], [R, 0], [R + 0.5, 0.09], [R + 0.95, 0.02], [B, 0.02], [B, bawah]];
  if (layang) profil.push([B * 0.55, bawah - 1.3], [-B * 0.55, bawah - 1.3], [-B, bawah]);
  const m = new THREE.Mesh(pita(L, profil), bahanJalan(a, rinci));
  m.receiveShadow = true;
  return m;
}

// ---------- pagar ----------
/** Pagar di kiri dan kanan jalan; dipotong per bagian supaya yang di luar pandangan tidak digambar. */
export function buatPagar(L, a, rinci) {
  const g = new THREE.Group();
  const [t1, t2] = a.jalan.tepi;
  const x = TEPI + 0.45;
  const POT = 12;
  const tiang = {
    kayu: () => gabung(b(tabung(0.13, 0.16, 1.3, 8), '#7a5433', 'batang', { p: [0, 0.55, 0] }), b(kotakHalus(0.14, 0.2, 4.1, 0.04), '#8d6540', 'kayu', { p: [0, 0.95, 2] }), b(kotakHalus(0.12, 0.18, 4.1, 0.04), '#7d5836', 'kayu', { p: [0, 0.48, 2] })),
    bambu: () => gabung(b(tabung(0.1, 0.11, 1.5, 7), '#b9a24a', 'kayu', { p: [0, 0.6, 0] }), ...[0.35, 0.75, 1.12].map((y) => b(tabung(0.065, 0.065, 4.1, 6), '#cdb659', 'kayu', { p: [0, y, 2], r: [Math.PI / 2, 0, 0] }))),
    beton: () => gabung(b(kotakHalus(0.55, 0.95, 3.9, 0.12), t1, 'beton', { p: [0, 0.4, 2] }), b(kotakHalus(0.6, 0.22, 3.9, 0.05), t2, 'plastik', { p: [0, 0.72, 2] })),
    batu: () => gabung(...[0, 1, 2].map((i) => b(gumpal(0.78 + (i % 2) * 0.22, 2, 0.9, i * 4), i % 2 ? a.tanah.batu : W.set(a.tanah.batu).multiplyScalar(0.8).getHex(), 'batu', { p: [0, 0.2, i * 1.35], r: [i, i * 2, 0], s: [0.8, 0.85, 1] }))),
    salju: () => gabung(b(new THREE.CapsuleGeometry(0.62, 3.4, 4, 8), '#f4f9fd', 'salju', { p: [0, 0.18, 2], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.95] }), b(tabung(0.07, 0.07, 1.9, 6), '#ff5a3a', 'plastik', { p: [0, 0.9, 0] }), b(tabung(0.075, 0.075, 0.3, 6), '#ffffff', 'plastik', { p: [0, 1.5, 0] })),
    neon: () => gabung(b(kotakHalus(0.35, 0.75, 3.95, 0.08), '#232838', 'baja', { p: [0, 0.3, 2] }), b(kotak(0.4, 0.12, 3.95), t1, 'pijar', { p: [0, 0.74, 2] }), b(kotak(0.38, 0.06, 3.95), t2, 'pijar', { p: [0, 0.42, 2] })),
    lampion: () => gabung(b(tabung(0.1, 0.13, 1.1, 7), '#8a2a22', 'kayu', { p: [0, 0.5, 0] }), b(kotakHalus(0.12, 0.16, 4.1, 0.04), '#b83a2c', 'kayu', { p: [0, 0.92, 2] }), b(kotakHalus(0.1, 0.5, 3.6, 0.04), '#d8a24a', 'kayu', { p: [0, 0.5, 2], s: [0.5, 1, 1] })),
    es: () => gabung(...[0, 1, 2].map((i) => b(new THREE.OctahedronGeometry(0.62 + (i % 2) * 0.3, 0), ['#bcd4ff', '#e6efff', '#cfc4ff'][i], 'es', { p: [0, 0.35, i * 1.35], r: [0, i, 0.15 * (i - 1)], s: [0.7, 1.5, 0.8] }))),
  }[a.pagar]();
  /** Pagar di jarak d: [sisi, geser, jenis]. Terbuka di mulut jalan pintas, lalu mengapit jalurnya dan pulaunya. */
  const sisiPagar = (d) => {
    const q = L.pintasDi(d);
    if (!q || q.luar < TEPI) return [[-1, x, 'u'], [1, x, 'u']];
    const { sisi, jurang } = L.pintas;
    const isi = [[-sisi, x, 'u']];
    if (q.pisah) isi.push([sisi, x, 'u'], [sisi, Math.max(x + 0.3, q.dalam - 0.35), 'd']);
    if (!jurang || q.s < jurang[0] - 5 || q.s > jurang[1]) isi.push([sisi, q.luar + 0.45, 'l']);
    return isi;
  };
  const n = Math.floor(L.panjang / 4.05);
  const o = new THREE.Object3D();
  o.rotation.order = 'YXZ';
  const t = {};
  for (let k = 0; k < POT; k++) {
    const [i0, i1] = [Math.floor((n * k) / POT), Math.floor((n * (k + 1)) / POT)];
    const m = new THREE.InstancedMesh(tiang, BAHAN.serba, (i1 - i0) * 4);
    let q = 0;
    for (let i = i0; i < i1; i++)
      for (const [s, x, jenis] of sisiPagar((i / n) * L.panjang)) {
        const d = (i / n) * L.panjang;
        L.titik(d, s * x, 0, t);
        const [x0, y0, z0] = [t.x, t.y, t.z];
        const [, x1] = sisiPagar(d + L.panjang / n).find((e) => e[2] === jenis && e[0] === s) ?? [0, x];
        L.titik(d + L.panjang / n, s * x1, 0, t);
        const p = Math.hypot(t.x - x0, t.z - z0);
        o.position.set(x0, y0, z0);
        o.rotation.set(-Math.atan2(t.y - y0, p), Math.atan2(t.x - x0, t.z - z0), 0);
        o.scale.set(1, 1, p / 4);
        o.updateMatrix();
        m.setMatrixAt(q++, o.matrix);
      }
    m.count = q;
    m.computeBoundingSphere();
    m.castShadow = rinci > 0.7;
    m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

// ---------- medan ----------
export class Medan {
  constructor(L, a) {
    Object.assign(this, { L, a });
    const p = L.P;
    this.x0 = Math.min(...p.map((q) => q[0])) - 150;
    this.x1 = Math.max(...p.map((q) => q[0])) + 150;
    this.z0 = Math.min(...p.map((q) => q[2])) - 150;
    this.z1 = Math.max(...p.map((q) => q[2])) + 150;
    this.layang = a.alam === 'layang';
  }
  #bukit(x, z, r) {
    const { tanah: t } = this.a;
    const n = derau(x * 0.017 + 50, z * 0.017 + 50) * 0.68 + derau(x * 0.051 + 9, z * 0.051 + 9) * 0.24 + derau(x * 0.13, z * 0.13) * 0.08;
    let h = (n - 0.42) * t.ombak * (0.7 + Math.min(1.6, r / 75));
    if (t.gumuk) h += Math.abs(Math.sin(x * 0.028 + derau(x * 0.01, z * 0.01) * 6)) * 6;
    if (t.kawah) {
      const [cx, cz] = [Math.round(x / 62), Math.round(z / 62)];
      const [ox, oz] = [derau(cx * 7.1 + 90, cz * 3.3 + 90) - 0.5, derau(cx * 2.7 + 60, cz * 8.9 + 60) - 0.5];
      const s = Math.hypot(x - (cx + ox * 0.5) * 62, z - (cz + oz * 0.5) * 62) / (9 + 15 * derau(cx * 5 + 40, cz * 5 + 40));
      h += s < 1 ? -4.5 * (1 - s * s) + 1.6 * s : 1.6 * Math.exp(-(s - 1) * 3.5);
    }
    return h - t.turun * Math.min(1, Math.max(0, (r - 26) / 60));
  }
  /** Tinggi tanah di (x, z); r = jarak ke tengah jalan. */
  tinggi(x, z, dekat = this.L.dekat(x, z)) {
    const { L, a } = this;
    const { i, r } = dekat;
    const y = L.P[i][1];
    const f = i / L.n;
    let turun = 0;
    for (const [d0, d1, dalam] of a.jembatan ?? []) {
      const t = (f - d0) / (d1 - d0);
      if (t > 0 && t < 1) turun = Math.max(turun, dalam * Math.min(1, Math.sin(Math.PI * t) * 1.7));
    }
    // jalan pintas ikut diratakan; jurangnya digali
    const pt = L.dekatPintas(x, z, dekat);
    const diPintas = pt && pt.l > 0 && pt.q.luar > TEPI;
    if (diPintas && L.pintas.jurang) {
      const g = L.pintas.jurang;
      const s = pt.q.s;
      if (s > g[0] - 2 && s < g[1] + 1 && pt.l > pt.q.dalam - 1 && pt.l < pt.q.luar + 5) turun = Math.max(turun, y - Math.min(y - 8, (a.cair?.y ?? 1e9) - 2));
    }
    const pinggir = Math.max(TEPI, diPintas ? pt.q.luar : 0) + 2.6;
    const t = Math.min(1, Math.max(0, (r - pinggir) / 34));
    const campur = t * t * (3 - 2 * t);
    let h = y * (1 - campur * 0.55) + this.#bukit(x, z, r) * campur;
    if (a.tanah.teras) {
      const s = a.tanah.teras;
      const q = h / s;
      const u = q - Math.floor(q);
      h = (Math.floor(q) + Math.min(1, Math.max(0, (u - 0.72) / 0.28))) * s * campur + h * (1 - campur);
    }
    return Math.min(h, r < pinggir + 5 ? y - 0.8 - Math.abs(L.miring[i]) * pinggir : 1e9) - turun; // tidak menembus jalan yang miring
  }
  bangun(rinci) {
    const { tanah: T, cair } = this.a;
    const n = Math.round(96 + 64 * rinci);
    const g = new THREE.PlaneGeometry(this.x1 - this.x0, this.z1 - this.z0, n, n).rotateX(-Math.PI / 2);
    g.translate((this.x0 + this.x1) / 2, 0, (this.z0 + this.z1) / 2);
    const p = g.attributes.position;
    const c = new Float32Array(p.count * 3);
    const [dekat, jauh, batu] = [w(T.dekat), w(T.jauh), w(T.batu)];
    const R = new Float32Array(p.count);
    const B = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const q = this.L.dekat(p.getX(i), p.getZ(i), 3);
      R[i] = q.r;
      p.setY(i, this.tinggi(p.getX(i), p.getZ(i), q));
    }
    g.computeVertexNormals();
    const N = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const curam = 1 - N.getY(i);
      B[i * 2] = Math.min(1, Math.max(0, (R[i] - 16) / 26));
      B[i * 2 + 1] = Math.min(1, Math.max(0, (curam - 0.1) * 5));
      W.copy(dekat).lerp(jauh, B[i * 2]).lerp(batu, B[i * 2 + 1]);
      if (cair && p.getY(i) < cair.y + 1.4) W.lerp(cair.jenis === 'lava' ? w('#3a1a12') : dekat, 0.75);
      W.multiplyScalar(0.86 + 0.28 * derau(p.getX(i) * 0.09 + 20, p.getZ(i) * 0.09 + 20));
      W.toArray(c, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.setAttribute('bobot', new THREE.BufferAttribute(B, 2));
    const lap = LAPIS_TANAH[this.a.id];
    const licin = this.a.jalan.pola === 'es' ? 0.62 : this.a.jalan.basah > 0.6 ? 0.55 : 0.95;
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: licin });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uDetail, uAcak });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 bobot; varying vec2 vBobot; varying vec3 vDunia; varying vec3 vN0;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDunia = position; vN0 = normal; vBobot = bobot;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vBobot; varying vec3 vDunia; varying vec3 vN0; ${DERAU_CEPAT} ${RINCI}\nvec3 gRinci;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          { vec2 q = vDunia.xz; float n = derau(q * .23) * .6 + derau(q * .9) * .4; float bj = smoothstep(.25, .75, vBobot.x + (n - .5) * .7), bb = smoothstep(.2, .7, vBobot.y + (n - .5) * .4);
            vec4 dq = vec4(dFdx(q), dFdy(q)) * .8;
            ${lap[1] !== lap[0] ? `if (bj < .99) gRinci = rinciGrad(q * SKALA[${lap[0]}] * .8, dq.xy * SKALA[${lap[0]}], dq.zw * SKALA[${lap[0]}], ${lap[0]});
            if (bj > .01) gRinci = mix(gRinci, rinciGrad(q * SKALA[${lap[1]}] * .8, dq.xy * SKALA[${lap[1]}], dq.zw * SKALA[${lap[1]}], ${lap[1]}), bj);` : `gRinci = rinciUv(q * SKALA[${lap[0]}] * .8, ${lap[0]});`}
            ${mutu.ringan ? '' : `vec3 pd = vDunia, dx3 = dFdx(pd), dy3 = dFdy(pd); if (bb > .02) { vec3 an = abs(vN0); vec2 qs = an.x > an.z ? pd.zy : pd.xy; vec2 d1 = an.x > an.z ? dx3.zy : dx3.xy, d2 = an.x > an.z ? dy3.zy : dy3.xy; float sk = SKALA[${lap[2]}] * .7; gRinci = mix(gRinci, rinciGrad(qs * sk, d1 * sk, d2 * sk, ${lap[2]}), bb); }
            vec3 r2 = rinciUv(mat2(.8, .6, -.6, .8) * q * .047, ${lap[1]}); gRinci.x += (r2.x - .5) * .7; gRinci.yz += r2.yz * .6;`}
            diffuseColor.rgb *= (1. + (gRinci.x - .5) * 1.9) * (.84 + .32 * n); }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness * (1.2 - .4 * gRinci.x), .05, 1.);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${mutu.ringan ? '' : 'normal = lekukkan(-vViewPosition, normal, gRinci.yz);'}`);
    };
    m.customProgramCacheKey = () => `medan-${lap}`;
    const o = new THREE.Mesh(g, m);
    o.receiveShadow = true;
    o.renderOrder = 1; // setelah benda di depannya, supaya titik yang tertutup tidak dihitung dua kali
    return o;
  }
}

// ---------- cairan ----------
export function buatCairan(a, M) {
  const C = a.cair;
  if (!C) return null;
  const besar = 2600;
  const g = new THREE.PlaneGeometry(besar, besar, 1, 1).rotateX(-Math.PI / 2);
  g.translate((M.x0 + M.x1) / 2, C.y, (M.z0 + M.z1) / 2);
  let m;
  if (C.jenis === 'air') {
    m = new THREE.MeshStandardMaterial({ color: C.warna, roughness: 0.07, metalness: 0.05, transparent: true, opacity: 0.9 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uJam: jam, uDalam: { value: w(C.dalam) }, uP: { value: new THREE.Vector2((M.x0 + M.x1) / 2, (M.z0 + M.z1) / 2) } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDunia;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDunia = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vDunia; uniform float uJam; uniform vec3 uDalam; uniform vec2 uP; ${DERAU}`)
        .replace('#include <color_fragment>', 'vec2 q = vDunia.xz; diffuseColor.rgb = mix(diffuseColor.rgb, uDalam, smoothstep(110., 420., length(q - uP)) * .85 + .15 * derau(q * .05 + uJam * .05)); float buih = smoothstep(.79, .84, derau(q * .22 + uJam * .25) * .6 + derau(q * .7 - uJam * .3) * .42); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), buih * .5);')
        .replace('#include <normal_fragment_maps>', `vec2 r1 = q * .35 + uJam * vec2(.5, .3), r2 = q * .95 - uJam * vec2(.4, .7); vec2 gr = vec2(derau(r1 + vec2(.3, 0.)) - derau(r1), derau(r1 + vec2(0., .3)) - derau(r1)) * .5 + vec2(derau(r2 + vec2(.3, 0.)) - derau(r2), derau(r2 + vec2(0., .3)) - derau(r2)) * .32;
          normal = normalize(normal - (viewMatrix * vec4(gr.x, 0., gr.y, 0.)).xyz * smoothstep(420., 20., length(vViewPosition)));`);
    };
    m.customProgramCacheKey = () => 'air';
  } else {
    const lava = C.jenis === 'lava';
    m = new THREE.ShaderMaterial({
      fog: true,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), jam, w1: { value: w(lava ? '#ff5a10' : C.warna) }, w2: { value: w(lava ? '#2a0f0c' : C.dalam) } },
      vertexShader: '#include <fog_pars_vertex>\nvarying vec3 p; void main(){ p = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: `#include <fog_pars_fragment>
        varying vec3 p; uniform float jam; uniform vec3 w1, w2; ${DERAU}
        void main(){ vec2 q = p.xz * ${lava ? '.055' : '.012'}; float t = jam * ${lava ? '.12' : '.06'};
          float n = derau(q + t + derau(q * 2.1 - t) * 1.2) * .55 + derau(q * 2.7 - t * 1.3) * .28 + derau(q * 6.1 + t) * .17;
          ${lava ? 'float k = smoothstep(.62, .38, n); vec3 c = mix(w2, w1 * 1.7, k) + vec3(1.4, .8, .2) * smoothstep(.42, .3, n);' : 'float k = smoothstep(.25, .78, n); vec3 c = mix(w2, w1, k) * (.84 + .24 * smoothstep(.45, .85, n));'}
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    if (lava) m.uniforms.jam = jam;
  }
  if (m.uniforms) m.uniforms.jam = jam; // clone tidak boleh memutus jam bersama
  return Object.assign(new THREE.Mesh(g, m), { renderOrder: 1 });
}
