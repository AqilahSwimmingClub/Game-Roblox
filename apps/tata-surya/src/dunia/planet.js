/** Wajah keempat tujuan: warna, cahaya, langit, tanah, dan ciri khas masing-masing. */
import * as THREE from 'three';
import { bagian, bola as bolaGeo, kotakHalus, satukan, tabung } from '../../../ekspedisi/src/dunia/alat.js';
import { derau } from '../../../ekspedisi/src/dunia/derau.js';
import { acakBenih } from '../../../ekspedisi/src/aturan.js';
import { arah, bahanTanah, batu, bintangJatuh, bola, butiran, jam, kilau, langit, pantulan, surya, tanah } from './alam.js';
import { rakit } from './bahan.js';
import { POHON, SAYUR, batang } from './bangunan.js';
import { pusaran } from './petualangan.js';
import { JEMBATAN, KUBAH, LOKASI, LORONG, PLATFORM, SEMBUR, esMars, keLembah, keLorong, tempat, tinggi } from './tempat.js';

const { sin, cos, PI, min, max } = Math;
const pijar = (p) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...p });

const halus = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const dekat = (l, x, z, dalam, luar) => halus(luar, dalam, Math.hypot(x - l.x, z - l.z));
const campurW = (w, v, k) => (k ? w.map((a, i) => a + (a * v[i] - a) * k) : w);
/** Lantai gua redup; sekitarnya biasa. */
const gelapGua = (id, x, z) => { const d = keLorong(id, x, z); return d < 0 ? 0 : halus(LORONG[id].w + 1.5, LORONG[id].w - 1, d); };

/** Langit hitam berbintang. */
function bintang(K, terang = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 24), new THREE.MeshBasicMaterial({ map: K.tek.langit, side: THREE.BackSide, fog: false, depthWrite: false, color: new THREE.Color(terang, terang, terang) }));
  m.rotation.set(0.5, 2.2, 0.3);
  m.renderOrder = -10;
  K.langit.add(m);
}

export const SUSUN = {
  // =============== BULAN ===============
  bulan: {
    tekstur: { warna: 'bulan-warna', normal: 'bulan-normal', langit: 'bintang', bola: 'bumi' },
    cahaya: { arah: [0.62, 0.42, 0.45], surya: 0xfff8ec, kuat: 4.1, langit: 0x8fa6c8, tanah: 0x4c4a48, kuatLangit: 0.62, kabut: 0x07090d, tebalKabut: 0.0013, latar: 0x000000, pajanan: 1.0 },
    bangun(K, S) {
      bintang(K);
      surya(K, S, 0xfffaf0, 70);
      bola(K, { r: 92, jarak: 560, arah: arah(-0.3, 0.4, -1), peta: K.tek.bola, atmosfer: 0x5fa8ff, miring: [0.25, 0, 0.4], putar: 2.3, surya: S, terang: 1.5 });
      bintangJatuh(K);
      const mat = bahanTanah({ ...K.tek, ukuran: 11, kuat: 1.5, kasar: 0.9, pantul: 0.12 });
      tanah(K, 'bulan', mat, (x, z, _y, n) => {
        const g = 0.62 + derau(x / 24, z / 24) * 0.26 + (derau(x / 6 + 9, z / 6) - 0.5) * 0.1 - (1 - n) * 0.35;
        return [g, g * 0.985, g * 0.965];
      });
      batu(K, tempat('bulan').batu, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, map: K.tek.warna, envMapIntensity: 0.12 }), (b) => {
        const g = 0.62 + b.w * 0.3;
        return [g, g * 0.98, g * 0.95];
      });
      // jejak kaki dan roda di sekitar basecamp
      const r = acakBenih(5);
      const jejak = new THREE.InstancedMesh(new THREE.CircleGeometry(0.15, 10).scale(1, 1.9, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x17171a, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 150);
      const o = new THREE.Object3D();
      let [x, z, a] = [0, 8, 2];
      for (let i = 0; i < 150; i++) {
        if (i % 30 === 0) [x, z, a] = [(r() - 0.5) * 20, (r() - 0.5) * 16 + 2, r() * 6];
        a += (r() - 0.5) * 0.5;
        x += sin(a) * 0.62;
        z += cos(a) * 0.62;
        o.position.set(x + cos(a) * (i % 2 ? 0.17 : -0.17), tinggi('bulan', x, z) + 0.03, z - sin(a) * (i % 2 ? 0.17 : -0.17));
        o.rotation.y = a;
        o.updateMatrix();
        jejak.setMatrixAt(i, o.matrix);
      }
      K.scene.add(jejak);
      butiran(K, { n: 90, warna: 0xdfe6f2, ukuran: 0.02, tebal: 0.35 });
      K.pantul = pantulan(K.renderer, { atas: 0x020308, tengah: 0x1a2740, bawah: 0x8a8782, surya: S, warnaSurya: 0xfff6e6, kuat: 26 });
    },
  },

  // =============== MARS ===============
  mars: {
    tekstur: { warna: 'mars-warna', normal: 'mars-normal', awan: 'awan' },
    cahaya: { arah: [-0.55, 0.46, -0.62], surya: 0xffdcb4, kuat: 3.5, langit: 0xf3c19a, tanah: 0xa1542f, kuatLangit: 1.25, kabut: 0xdb9a68, tebalKabut: 0.004, pajanan: 0.98 },
    bangun(K, S) {
      K.badai = langit(K, { puncak: 0x9a6a52, cakrawala: 0xdb9a68, bawah: 0xb8714a, halo: 0xd8ecff, surya: S, kuatHalo: 0.55, pita: 0.5, awan: K.tek.awan });
      const mat = bahanTanah({ ...K.tek, ukuran: 10, kuat: 1.35, kasar: 0.9, pantul: 0.3 });
      tanah(K, 'mars', mat, (x, z, y, n) => {
        const g = 0.78 + derau(x / 26, z / 26) * 0.34;
        // tebing: lapisan batuan terang-gelap
        const c = max(0, min(1, (0.86 - n) * 4.5));
        const l = 0.62 + 0.3 * sin(y * 2.3 + derau(x / 9, z / 9) * 3) + 0.12 * sin(y * 6.1);
        let w = [g * (1 - c) + c * l * 0.92, g * (1 - c) * 0.86 + c * l * 0.62, g * (1 - c) * 0.72 + c * l * 0.48];
        // tiap wilayah berona sendiri: gumuk basal gelap, dasar danau pucat, dan hamparan oker atau merah tua
        const jauh = halus(70, 130, Math.hypot(x, z));
        const n2 = derau(x / 85 + 12, z / 85 + 4);
        w = campurW(w, [1.18, 1.22, 1.05], halus(0.56, 0.72, n2) * jauh);
        w = campurW(w, [0.66, 0.6, 0.62], halus(0.42, 0.26, n2) * jauh);
        w = campurW(w, [0.62, 0.62, 0.72], dekat(LOKASI.mars[6], x, z, 58, 100));
        w = campurW(w, [1.25, 1.5, 1.7], dekat(LOKASI.mars[8], x, z, 30, 50));
        w = campurW(w, [0.3, 0.3, 0.36], gelapGua('mars', x, z));
        // tudung es di kutub: warna di atas 1 untuk mengalahkan merahnya tekstur
        const e = esMars(x, z);
        return e ? [1.3, 2.9, 7.5].map((v, i) => w[i] + (v * (0.8 + g * 0.2) - w[i]) * e) : w;
      });
      batu(K, tempat('mars').batu, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, map: K.tek.warna, envMapIntensity: 0.3 }), (b) => {
        const g = 0.5 + b.w * 0.42;
        return [g, g * 0.74, g * 0.58];
      }, { lonjong: 0.72 });
      this.kubah(K);
      butiran(K, { n: 900, warna: 0xe9b07c, ukuran: 0.05, angin: [7, 0.2, 2.6], tebal: 0.4 });
      // selimut debu tipis yang bergerak dekat tanah
      const debu = [];
      for (let i = 0; i < 16; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: kilau(), color: 0xe0a070, transparent: true, opacity: 0.13, depthWrite: false }));
        s.scale.set(40 + (i % 4) * 9, 11 + (i % 3) * 4, 1);
        debu.push(s);
        K.scene.add(s);
      }
      // pusaran debu yang berkelana; yang mendekatinya ikut terangkat
      const pusar = [0, 1, 2, 3].map((i) => pusaran(K, { tinggi: 26, bawah: 0.7, atas: 3.6, warna: 0xe2a472, f: i * 2.1 }));
      K.pusar = pusar.map((m) => m.position);
      K.animasi.push((t) => {
        debu.forEach((s, i) => {
          // selalu di sekitar pemain
          const kam = K.semesta.kamera.position;
          const lipat = (v, n) => ((((v + n) % (n * 2)) + n * 2) % (n * 2)) - n;
          const dx = lipat(i * 47 + t * (3 + (i % 3)) - kam.x, 120);
          const dz = lipat(i * 83 - kam.z, 110);
          const x = kam.x + dx;
          const z = kam.z + dz;
          s.position.set(x, tinggi('mars', x, z) + 3.2, z);
          s.material.opacity = (0.13 + (K.kuat ?? 0) * 0.3) * min(1, (120 - Math.abs(dx)) / 30, (110 - Math.abs(dz)) / 30);
        });
        pusar.forEach((m, i) => {
          const a = t * 0.045 + i * 2.8;
          const [x, z] = [cos(a) * (70 + i * 62), sin(a * 1.3) * (80 + i * 58)];
          m.position.set(x, tinggi('mars', x, z) - 0.5, z);
          m.rotation.y = -t * 2.2;
        });
      });
      K.pantul = pantulan(K.renderer, { atas: 0x9a6a52, tengah: 0xe0a878, bawah: 0x8a4526, surya: S, warnaSurya: 0xffe8cc, kuat: 16 });
    },
    /** Kubah kaca berisi kebun. */
    kubah(K) {
      const y = tinggi('mars', KUBAH.x, KUBAH.z);
      const R = KUBAH.r;
      const g = new THREE.Group();
      g.position.set(KUBAH.x, y, KUBAH.z);
      const kaca = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 18, 0, PI * 2, 0, PI / 2), new THREE.MeshStandardMaterial({ color: 0x4fe08a, emissive: 0x0f5a2c, emissiveIntensity: 0.5, transparent: true, opacity: 0.24, roughness: 0.04, metalness: 0.15, envMapIntensity: 2, side: THREE.DoubleSide, depthWrite: false }));
      kaca.renderOrder = 4;
      g.add(kaca);
      const rusuk = [bagian(new THREE.TorusGeometry(R, 0.28, 10, 72, PI * 2 - 0.36), 0xdfe4e8, { p: [0, 0.2, 0], r: [PI / 2, 0, 0.18] })];
      for (let i = 0; i < 12; i++) rusuk.push(bagian(new THREE.TorusGeometry(R + 0.02, 0.09, 6, 30, PI / 2), 0xe9edf0, { r: [0, (i / 12) * PI * 2 + 0.26, 0] }));
      for (const h of [0.34, 0.66]) rusuk.push(bagian(new THREE.TorusGeometry(R * cos(h * 1.25), 0.075, 6, 60), 0xe9edf0, { p: [0, R * sin(h * 1.25), 0], r: [PI / 2, 0, 0] }));
      // gerbang masuk di sisi +x
      const cat = [-1, 1].map((s) => bagian(kotakHalus(1.6, 3.7, 0.5, 0.12), 0xf0f2f4, { p: [R + 0.1, 1.8, s * 2.55] }));
      cat.push(bagian(kotakHalus(1.8, 0.7, 5.6, 0.16), 0xf0f2f4, { p: [R + 0.1, 3.85, 0] }));
      // bedeng tanaman melingkar
      const kain = [bagian(tabung(R - 0.35, R - 0.35, 0.1, 48), 0x6a4a34, { p: [0, 0.05, 0] }), bagian(tabung(3, 3, 0.14, 30), 0x9a8a78, { p: [-4, 0.07, 0] })];
      const petak = [];
      for (const [r, n] of [[10.4, 15], [6.6, 9]])
        for (let i = 0; i < n; i++) {
          const a = (i / n) * PI * 2 + 0.3;
          if (cos(a) > 0.86 || (Math.hypot(cos(a) * r + 4, sin(a) * r) < 3.8)) continue;
          petak.push([cos(a) * r, sin(a) * r, a]);
          cat.push(bagian(kotakHalus(1.5, 0.46, 2.7, 0.08), 0xe8ecef, { p: [cos(a) * r, 0.25, sin(a) * r], r: [0, -a, 0] }));
          kain.push(bagian(kotakHalus(1.28, 0.12, 2.46, 0.03), 0x4b3222, { p: [cos(a) * r, 0.47, sin(a) * r], r: [0, -a, 0] }));
        }
      g.add(rakit({ logam: rusuk, cat, kain, pijar: [bagian(kotakHalus(0.1, 0.16, 3.6, 0.03), 0x7dffb0, { p: [R + 1.03, 3.85, 0] }), ...[0, 1, 2, 3].map((i) => bagian(bolaGeo(0.22, 10, 7), 0xfff2c8, { p: [cos(i * 1.57 + 0.8) * 6, 6.6, sin(i * 1.57 + 0.8) * 6] }))] }));
      const hijau = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide, emissive: 0x16300e, emissiveIntensity: 0.6 });
      const o = new THREE.Object3D();
      const r = acakBenih(12);
      const tanam = (geo, titik) => {
        const m = new THREE.InstancedMesh(geo, hijau, titik.length);
        titik.forEach(([x, h, z, s], i) => {
          o.position.set(x, h, z);
          o.rotation.y = r() * 6;
          o.scale.setScalar(s);
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
        });
        m.castShadow = true;
        g.add(m);
      };
      tanam(satukan(POHON()), petak.filter((_, i) => i % 3 === 1).map(([x, z]) => [x, 0.45, z, 1 + r() * 0.5]));
      tanam(satukan(SAYUR()), petak.filter((_, i) => i % 3 !== 1).flatMap(([x, z, a]) => [-0.95, -0.32, 0.32, 0.95].flatMap((u) => [-0.32, 0.32].map((w) => [x + cos(a) * w - sin(a) * u, 0.5, z + sin(a) * w + cos(a) * u, 0.85 + r() * 0.5]))));
      K.scene.add(g);
    },
  },

  // =============== JUPITER ===============
  jupiter: {
    tekstur: { awan: 'awan', logam: 'logam-warna', normal: 'logam-normal' },
    cahaya: { arah: [0.5, 0.36, -0.78], surya: 0xffdca8, kuat: 2.9, langit: 0xe8c8b0, tanah: 0xa0562a, kuatLangit: 0.95, kabut: 0xd99658, tebalKabut: 0.002, pajanan: 0.88 },
    bangun(K, S) {
      langit(K, { puncak: 0x4b3a5c, cakrawala: 0xd99658, bawah: 0xb8713c, halo: 0xfff0cc, surya: S, kuatHalo: 0.85, pita: 0.75, awan: K.tek.awan });
      const petir = { value: 0 };
      const letakPetir = { value: new THREE.Vector2() };
      const seragam = { t: jam, peta: { value: K.tek.awan }, s: { value: S }, petir, lp: letakPetir, kabut: { value: new THREE.Color(0xd99658) } };
      // ---- lautan awan: jaring bergelombang, warna pita Jupiter, bayangan dari kemiringan gumpalan
      const n = K.k.awan;
      const laut = new THREE.Mesh(
        new THREE.PlaneGeometry(1500, 1500, n, n).rotateX(-PI / 2),
        new THREE.ShaderMaterial({
          fog: false, uniforms: seragam,
          vertexShader: `varying vec3 p; varying float k; uniform float t; uniform sampler2D peta;
            void main(){
              vec4 w = modelMatrix * vec4(position, 1.);
              vec2 u = w.xz / 420.;
              float a = texture2D(peta, u + vec2(t * .0022, 0.)).r, b = texture2D(peta, u * 2.7 - vec2(t * .0031, .3)).g;
              k = a * .62 + b * .38;
              w.y += (k - .5) * 46. - 6.;
              p = w.xyz;
              gl_Position = projectionMatrix * viewMatrix * w;
            }`,
          fragmentShader: `varying vec3 p; varying float k; uniform float t, petir; uniform vec2 lp; uniform vec3 s, kabut; uniform sampler2D peta;
            float h(vec2 u){ return texture2D(peta, u + vec2(t * .0022, 0.)).r * .5 + texture2D(peta, u * 2.7 - vec2(t * .0031, .3)).g * .28 + texture2D(peta, u * 8.3 + vec2(t * .006, t * .002)).g * .15 + texture2D(peta, u * 21. - t * .009).r * .07; }
            void main(){
              vec2 u = p.xz / 420.;
              // pusaran badai: koordinat diputar di sekitar titiknya
              vec2 q = p.xz - vec2(-210., -250.);
              float r = length(q * vec2(.72, 1.)) / 130.;
              float a = exp(-r * r) * 3.2;
              q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
              u = mix(u, (q + vec2(-210., -250.)) / 420., smoothstep(1.7, .6, r));
              float e = .006, c = h(u);
              vec3 N = normalize(vec3((h(u - vec2(e, 0.)) - h(u + vec2(e, 0.))) * 5.4, 1., (h(u - vec2(0., e)) - h(u + vec2(0., e))) * 5.4));
              float pita = sin(p.z * .021 + texture2D(peta, u * .7).b * 5.) * .5 + .5;
              vec3 w = mix(vec3(.30, .10, .035), vec3(.66, .29, .10), smoothstep(.34, .6, c));
              w = mix(w, vec3(.93, .69, .42), smoothstep(.6, .92, c + pita * .22 - .08));
              w = mix(w, vec3(.72, .26, .13), smoothstep(1.05, .35, r) * .7);
              float l = max(0., dot(N, normalize(s + vec3(0., .25, 0.))));
              w *= .26 + l * .92;
              float j = length(p - cameraPosition);
              float tembus = pow(max(0., dot(normalize(p - cameraPosition), s)), 5.);
              w += vec3(1., .72, .42) * tembus * smoothstep(.5, .8, c) * .4;
              float f = exp(-length(p.xz - lp) / 60.);
              w += vec3(.72, .78, 1.) * petir * f * (1.2 + c * 2.5);
              w = mix(w, kabut, 1. - exp(-j * j * .0000028));
              gl_FragColor = vec4(w, 1.);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`,
        }),
      );
      laut.position.y = -34;
      laut.frustumCulled = false;
      K.scene.add(laut);
      const sel = 1500 / n; // jaring ikut pemain, digeser per petak supaya gelombangnya tidak bergetar
      K.animasi.push(() => {
        const c = K.semesta.kamera.position;
        laut.position.x = Math.round(c.x / sel) * sel;
        laut.position.z = Math.round(c.z / sel) * sel;
      });
      // ---- menara awan menjulang di kejauhan
      const r = acakBenih(66);
      const gumpalan = new THREE.IcosahedronGeometry(1, K.k.rinci < 0.5 ? 3 : 4);
      const o = new THREE.Object3D();
      const isi = [];
      for (let i = 0; i < 15; i++) {
        const a = (i / 15) * PI * 2 + r() * 0.3;
        const d = 345 + r() * 200;
        const s = 24 + r() * 26;
        const m = 4 + Math.floor(r() * 5);
        for (let j = 0; j < m; j++) isi.push([cos(a) * d + (r() - 0.5) * s * 2.2, -34 + j * s * 0.4 + r() * 8, sin(a) * d + (r() - 0.5) * s * 2.2, s * (1 - (j / m) * 0.55) * (0.75 + r() * 0.5)]);
      }
      const menara = new THREE.InstancedMesh(
        gumpalan,
        new THREE.ShaderMaterial({
          fog: false, uniforms: seragam,
          vertexShader: `varying vec3 p, n; uniform sampler2D peta; uniform float t;
            void main(){
              vec4 w = instanceMatrix * vec4(position, 1.);
              vec3 N = normalize(position);
              float s = length(instanceMatrix[0].xyz);
              float g = texture2D(peta, (w.xz + w.y * .8) / 170. + t * .0009).g * .6 + texture2D(peta, (w.zy + w.x) / 90.).g * .3;
              w.xyz += N * (g - .45) * s * .75;
              p = w.xyz; n = N;
              gl_Position = projectionMatrix * viewMatrix * w;
            }`,
          fragmentShader: `varying vec3 p, n; uniform vec3 s, kabut; uniform sampler2D peta; uniform float petir, t; uniform vec2 lp;
            void main(){
              float g = texture2D(peta, (p.xz + p.y * .8) / 60.).g * .6 + texture2D(peta, (p.zy + p.x) / 34.).g * .4;
              vec3 N = normalize(n + (g - .5) * .9);
              float l = dot(N, s) * .5 + .5;
              vec3 w = mix(vec3(.36, .14, .06), vec3(.95, .68, .42), smoothstep(.2, .98, l) * .85 + (g - .5) * .6);
              w += vec3(.7, .76, 1.) * petir * exp(-length(p.xz - lp) / 55.) * 1.6;
              float j = length(p - cameraPosition);
              w = mix(w, kabut, max(1. - exp(-j * j * .0000034), smoothstep(-8., -36., p.y) * .75));
              gl_FragColor = vec4(w, 1.);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`,
        }),
        isi.length,
      );
      isi.forEach(([x, y, z, s], i) => {
        o.position.set(x, y, z);
        o.scale.set(s * 1.25, s * 0.8, s * 1.25);
        o.updateMatrix();
        menara.setMatrixAt(i, o.matrix);
      });
      menara.frustumCulled = false;
      K.scene.add(menara);
      // ---- kilat: garis patah + cahaya di dalam awan
      const garis = new THREE.Mesh(new THREE.BufferGeometry(), pijar({ color: 0xdfe8ff, side: THREE.DoubleSide, toneMapped: false }));
      garis.frustumCulled = false;
      K.scene.add(garis);
      const buatKilat = () => {
        const a = r() * PI * 2;
        const d = 285 + r() * 160;
        const [x, z] = [cos(a) * d, sin(a) * d];
        letakPetir.value.set(x, z);
        const P = [];
        const cabang = (px, py, n1, l, tebal) => {
          for (let i = 0; i < n1; i++) {
            const [qx, qy] = [px + (r() - 0.5) * 14, py - l * (0.6 + r() * 0.8)];
            const [ux, uz] = [-sin(a), cos(a)]; // selalu menghadap pusat stasiun
            const b = (u, y, t) => [x + ux * (u + t), y, z + uz * (u + t)];
            P.push(...b(px, py, -tebal), ...b(px, py, tebal), ...b(qx, qy, tebal), ...b(px, py, -tebal), ...b(qx, qy, tebal), ...b(qx, qy, -tebal));
            if (tebal > 0.3 && r() < 0.35) cabang(qx, qy, 3, l * 0.7, tebal * 0.45);
            [px, py] = [qx, qy];
          }
        };
        cabang(0, 62 + r() * 25, 9, 10.5, 0.55);
        garis.geometry.dispose();
        garis.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
        K.semesta.guntur?.(d);
      };
      let nanti = 2.5;
      let umur = 9;
      K.animasi.push((t, dt) => {
        umur += dt;
        if (t > nanti) {
          nanti = t + (3.5 + r() * 6) * (1 - (K.kuat ?? 0) * 0.8);
          umur = 0;
          buatKilat();
        }
        petir.value = umur < 0.7 ? Math.exp(-umur * 5) * (0.6 + 0.4 * sin(umur * 60)) : 0;
        garis.material.opacity = umur < 0.35 ? 1 - umur * 2.6 : 0;
        garis.visible = umur < 0.35;
      });
      this.platform(K);
      butiran(K, { n: 260, warna: 0xffe6c4, ukuran: 0.06, angin: [5, 0.4, 1.2], tebal: 0.3 });
      K.pantul = pantulan(K.renderer, { atas: 0x7a6478, tengah: 0xf0c894, bawah: 0xa35a2c, surya: S, warnaSurya: 0xffecc8, kuat: 20 });
    },
    platform(K) {
      const { logam, normal } = K.tek;
      const lantai = new THREE.MeshStandardMaterial({ map: logam, normalMap: normal, vertexColors: true, metalness: 0.55, roughness: 0.42, envMapIntensity: 0.9 });
      const bagianLantai = [];
      // rangka dikelompokkan per arah supaya yang di belakang kamera tidak digambar
      const kelompok = Array.from({ length: 15 }, () => ({ logam: [], cat: [], pijar: [], kain: [] }));
      const pagar = Array.from({ length: 15 }, () => []); // pagar hanya digambar dari dekat
      const pusatK = Array.from({ length: 15 }, () => []);
      const pohon = [];
      const RONA = { pusat: [0.4, 0.43, 0.48], logam: [0.4, 0.43, 0.48], surya: [0.14, 0.24, 0.5], kaca: [0.2, 0.52, 0.58], mangkuk: [0.62, 0.36, 0.2], taman: [0.4, 0.43, 0.48] };
      for (const [i, p] of PLATFORM.entries()) {
        const ke = i ? (i < 16 ? 1 : 7) + Math.floor(((Math.atan2(p.x, p.z + 8) + PI) / (PI * 2)) * (i < 16 ? 5.999 : 7.999)) : 0;
        const { logam: rangka, cat, pijar: terang, kain } = kelompok[ke];
        pusatK[ke].push(p);
        const g = p.g ? new THREE.RingGeometry(0.01, p.r, 40, 12).rotateX(-PI / 2) : new THREE.CircleGeometry(p.r, 48).rotateX(-PI / 2);
        if (p.g) {
          const a = g.attributes.position;
          for (let k = 0; k < a.count; k++) a.setY(k, tinggi('jupiter', p.x + a.getX(k) * 0.999, p.z + a.getZ(k) * 0.999) - p.y);
          g.computeVertexNormals();
        }
        if (p.ragam === 'taman') {
          // rumput di atas lantai logam, pohon di lerengnya
          const rumput = new THREE.RingGeometry(0.01, p.r * 0.9, 40, 12).rotateX(-PI / 2);
          const a = rumput.attributes.position;
          for (let k = 0; k < a.count; k++) a.setY(k, tinggi('jupiter', p.x + a.getX(k), p.z + a.getZ(k)) - p.y + 0.03);
          rumput.computeVertexNormals();
          kain.push(bagian(rumput, (x, _y, z) => new THREE.Color(0x2f6b2c).lerp(new THREE.Color(0x86bf4c), derau(x / 2.2 + i * 9 + 50, z / 2.2 + 50)), { p: [p.x, p.y, p.z] }));
          for (let k = 0; k < 14; k++) {
            const [q, d] = [k * 2.4, p.r * (0.3 + (k % 5) * 0.12)];
            const [x, z] = [p.x + cos(q) * d, p.z + sin(q) * d];
            if (i !== 30 || Math.hypot(x - p.x, z - p.z) > 5) pohon.push([x, tinggi('jupiter', x, z), z, 1.2 + (k % 4) * 0.35]);
          }
        }
        if (p.ragam === 'mangkuk') for (const [f, w] of [[0.94, 0xffc02e], [0.6, 0xff6a3a], [0.3, 0x58dcff]]) terang.push(bagian(new THREE.TorusGeometry(p.r * f, 0.1, 4, 48), w, { p: [p.x, tinggi('jupiter', p.x + p.r * f, p.z) + 0.05, p.z], r: [PI / 2, 0, 0] }));
        if (p.ragam === 'surya' || p.ragam === 'kaca') for (let k = 0; k < 6; k++) terang.push(bagian(new THREE.BoxGeometry(p.r * 1.7, 0.02, 0.09), p.ragam === 'surya' ? 0x6f9cff : 0x8dfff0, { p: [p.x, p.y + 0.02, p.z], r: [0, (k / 6) * PI, 0] }));
        const w = new Float32Array(g.attributes.position.count * 3);
        for (let k = 0; k < g.attributes.position.count; k++) {
          const d = k ? 1 : 0;
          w.set(d || p.g ? RONA[p.ragam] : [0.5, 0.53, 0.58], k * 3);
          g.attributes.uv.setXY(k, g.attributes.position.getX(k) / 8, g.attributes.position.getZ(k) / 8);
        }
        g.setAttribute('color', new THREE.BufferAttribute(w, 3));
        if (p.g < 0) for (let k = 0; k < w.length / 3; k++) if (Math.floor(((Math.atan2(g.attributes.position.getZ(k), g.attributes.position.getX(k)) + PI) / (PI * 2)) * 10) % 2) w.set([0.2, 0.32, 0.5], k * 3);
        g.translate(p.x, p.y, p.z);
        bagianLantai.push(g.toNonIndexed());
        const T = { p: [p.x, p.y, p.z] };
        const di = (y) => ({ p: [p.x, p.y + y, p.z] });
        rangka.push(bagian(new THREE.CylinderGeometry(p.r + 0.5, p.r + 0.2, 0.9, 48, 1, true), 0xaab4be, di(-0.42)), bagian(new THREE.RingGeometry(p.r - 0.1, p.r + 0.5, 48).rotateX(-PI / 2), 0xc6ced6, di(0.03)), bagian(new THREE.CylinderGeometry(p.r + 0.2, p.r * 0.42, 4.6, 32, 1, true), 0x6f7984, di(-3.1)), bagian(tabung(p.r * 0.42, p.r * 0.3, 2.4, 24), 0x4b545e, di(-6.4)));
        terang.push(bagian(new THREE.TorusGeometry(p.r + 0.42, 0.09, 4, 40), i ? 0x58dcff : 0xffb648, { p: [p.x, p.y - 0.25, p.z], r: [PI / 2, 0, 0] }), bagian(tabung(p.r * 0.27, p.r * 0.2, 0.5, 24), 0x7fe4ff, di(-7.7)));
        // pagar kecuali di mulut jembatan
        const buka = JEMBATAN.flatMap((j) => (j.a === i ? [[j.x0, j.z0]] : j.b === i ? [[j.x1, j.z1]] : [])).map(([x, z]) => Math.atan2(z - p.z, x - p.x));
        const m = Math.round(p.r * 2.4);
        const ada = Array.from({ length: m }, (_, k) => {
          const a = (k / m) * PI * 2;
          return buka.every((b) => Math.abs(Math.atan2(sin(a - b), cos(a - b))) > 3.5 / p.r);
        });
        for (let k = 0; k < m; k++) {
          if (!ada[k]) continue;
          const t = (q, y) => [p.x + cos((q / m) * PI * 2) * (p.r + 0.15), p.y + y, p.z + sin((q / m) * PI * 2) * (p.r + 0.15)];
          pagar[ke].push(batang(t(k, 0), t(k, 1.05), 0.045, 0xd5dce2, 4));
          if (ada[(k + 1) % m]) for (const y of [0.55, 1.05]) pagar[ke].push(batang(t(k, y), t(k + 1, y), 0.035, 0xd5dce2, 3));
        }
        if (!i) for (let k = 0; k < 28; k++) cat.push(bagian(new THREE.BoxGeometry(0.5, 0.02, 2), k % 2 ? 0xf2b52c : 0x2b3138, { p: [T.p[0] + cos((k / 28) * PI * 2) * 25.6, 0.015, T.p[2] + sin((k / 28) * PI * 2) * 25.6], r: [0, -(k / 28) * PI * 2, 0] }));
      }
      const m = new THREE.Mesh(satukanSemua(bagianLantai), lantai);
      m.receiveShadow = true;
      K.scene.add(m, ...kelompok.map((l) => rakit(l)));
      const pagar3 = pagar.map((l) => rakit({ logam: l }, { bayang: false }));
      K.scene.add(...pagar3);
      K.animasi.push(() => {
        const c = K.semesta.kamera.position;
        pagar3.forEach((g, i) => (g.visible = pusatK[i].some((p) => Math.hypot(p.x - c.x, p.z - c.z) < 90 + K.k.rinci * 90)));
      });
      const hijau = new THREE.InstancedMesh(satukan(POHON()), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), pohon.length);
      const o = new THREE.Object3D();
      pohon.forEach(([x, y, z, s], i) => {
        o.position.set(x, y - 0.05, z);
        o.rotation.y = i * 1.7;
        o.scale.setScalar(s);
        o.updateMatrix();
        hijau.setMatrixAt(i, o.matrix);
      });
      hijau.castShadow = true;
      hijau.frustumCulled = false;
      K.scene.add(hijau);
      // jembatan energi
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { t: jam },
        vertexShader: 'varying vec2 u; varying float j; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position, 1.); j = -p.z; gl_Position = projectionMatrix * p; }',
        fragmentShader: `varying vec2 u; varying float j; uniform float t;
          void main(){
            float tepi = pow(abs(u.x - .5) * 2., 5.);
            float g = smoothstep(.72, 1., sin(u.y * 1.9 - t * 4.)) * .5;
            vec2 q = vec2(u.x * 5.2, u.y * .95); q.x += mod(floor(q.y), 2.) * .5;
            vec2 f = abs(fract(q) - .5);
            float sel = smoothstep(.43, .5, max(f.x, f.y)) * smoothstep(120., 20., j);
            vec3 w = mix(vec3(.05, .42, .85), vec3(.55, .95, 1.), tepi + g * .6 + sel * .5);
            gl_FragColor = vec4(w * (1. + tepi * .8), .42 + tepi * .5 + g * .3 + sel * .25);
            #include <colorspace_fragment>
          }`,
      });
      const P = [];
      const U = [];
      for (const j of JEMBATAN) {
        const [sx, sz] = [-j.uz * j.lebar * 1.08, j.ux * j.lebar * 1.08];
        const q = [[j.x0 + sx, j.y0, j.z0 + sz, 0, 0], [j.x0 - sx, j.y0, j.z0 - sz, 1, 0], [j.x1 + sx, j.y1, j.z1 + sz, 0, j.panjang], [j.x1 - sx, j.y1, j.z1 - sz, 1, j.panjang]];
        for (const k of [0, 2, 1, 1, 2, 3]) P.push(q[k][0], q[k][1] + 0.05, q[k][2]), U.push(q[k][3], q[k][4]);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2));
      const jembatan = new THREE.Mesh(g, mat);
      jembatan.renderOrder = 1;
      K.scene.add(jembatan);
    },
  },

  // =============== SATURNUS ===============
  saturnus: {
    tekstur: { warna: 'es-warna', normal: 'es-normal', langit: 'bintang', bola: 'saturnus', cincin: 'cincin' },
    cahaya: { arah: [0.72, 0.4, 0.5], surya: 0xf2f6ff, kuat: 3.1, langit: 0xb4c4e2, tanah: 0x9aa9bc, kuatLangit: 0.85, kabut: 0x16243f, tebalKabut: 0.0021, latar: 0x03060f, pajanan: 0.95 },
    bangun(K, S) {
      bintang(K, 0.9);
      surya(K, S, 0xeaf2ff, 42);
      const A = arah(-0.28, 0.44, -1);
      const R = 128;
      const J = 600;
      const M = [0.42, 0, -0.42];
      const { grup } = bola(K, { r: R, jarak: J, arah: A, peta: K.tek.bola, miring: M, surya: S, terang: 1.3, redup: 0.012 });
      const cincin = new THREE.Mesh(
        new THREE.RingGeometry(R * 1.24, R * 2.27, 160, 1),
        new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { peta: { value: K.tek.cincin }, s: { value: S }, r0: { value: R * 1.24 }, r1: { value: R * 2.27 }, R: { value: R } },
          vertexShader: 'varying float r; varying vec3 p; void main(){ r = length(position.xy); p = mat3(modelMatrix) * position / length(modelMatrix[0].xyz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader: `varying float r; varying vec3 p; uniform sampler2D peta; uniform vec3 s; uniform float r0, r1, R;
            void main(){
              vec4 w = texture2D(peta, vec2((r - r0) / (r1 - r0), .5));
              // bayangan planet jatuh di cincin
              float d = dot(p, s);
              float j = length(p - s * d);
              float b = d < 0. ? smoothstep(R * .96, R * 1.05, j) : 1.;
              gl_FragColor = vec4(w.rgb * (.05 + b * 1.25), w.a);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`,
        }),
      );
      cincin.rotation.set(...M);
      cincin.rotateX(PI / 2);
      cincin.renderOrder = -4;
      grup.add(cincin);
      bintangJatuh(K);
      const mat = bahanTanah({ ...K.tek, ukuran: 13, kuat: 0.9, kasar: 0.36, logam: 0.06, pantul: 0.85 });
      const danau = LOKASI.saturnus[2];
      tanah(K, 'saturnus', mat, (x, z, _y, n) => {
        const s = max(0, min(1, (n - 0.8) * 5.5));
        const g = 0.6 + derau(x / 22 + 4, z / 22) * 0.34;
        // danau beku: es bening kebiruan
        const d = max(0, min(1, (danau.r - 2 - Math.hypot(x - danau.x, z - danau.z)) / 5));
        if (d) return [[0.86, 0.3], [0.82, 0.68], [0.82, 0.95]].map(([a, b], i) => g * (a + s * [0.42, 0.34, 0.24][i]) * (1 - d) + b * (0.75 + g * 0.35) * d);
        let w = [g * (0.86 + s * 0.42), g * (0.82 + s * 0.34), g * (0.82 + s * 0.24)];
        // wilayah berona sendiri: es bertabur tholin jingga, es ungu, dan es toska di lembah dan sekitar gua
        const jauh = halus(75, 135, Math.hypot(x, z));
        const n2 = derau(x / 80 + 7, z / 80 + 21);
        w = campurW(w, [1.12, 0.74, 0.46], halus(0.58, 0.76, n2) * jauh);
        w = campurW(w, [0.88, 0.8, 1.14], halus(0.4, 0.24, n2) * jauh);
        w = campurW(w, [0.45, 1.05, 1.3], halus(14, 5, keLembah(x, z)));
        w = campurW(w, [0.5, 0.85, 1.2], dekat(LOKASI.saturnus[8], x, z, 24, 62));
        w = campurW(w, [1.15, 1.15, 1.2], dekat(LOKASI.saturnus[6], x, z, 20, 70));
        w = campurW(w, [0.32, 0.5, 0.8], gelapGua('saturnus', x, z));
        return w;
      });
      // batu es biasa + gugus kristal biru
      const kristal = {
        geo: (j) => satukan(Array.from({ length: 5 + j }, (_, i) => {
          const t = i ? 0.9 + ((i * 37) % 10) / 9 : 2.6;
          const a = i * 2.4 + j;
          return [bagian(new THREE.CylinderGeometry(0.26, 0.34, t, 6), (_x, y) => new THREE.Color(0x6fb4ea).lerp(new THREE.Color(0xeaf8ff), max(0, min(1, y / 2.4))), { p: [i ? sin(a) * 0.55 : 0, t * 0.42, i ? cos(a) * 0.55 : 0], r: [i ? cos(a) * 0.45 : 0, 0, i ? -sin(a) * 0.45 : 0] }), bagian(new THREE.ConeGeometry(0.26, 0.42, 6), 0xf2fbff, { p: [i ? sin(a) * (0.55 + sin(0.45) * t * 0.62) : 0, t * (i ? 0.88 : 0.92) + (i ? 0.1 : 0.21), i ? cos(a) * (0.55 + sin(0.45) * t * 0.62) : 0], r: [i ? cos(a) * 0.45 : 0, 0, i ? -sin(a) * 0.45 : 0] })];
        })),
        mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.86, emissive: 0x1c5aa0, emissiveIntensity: 0.32, envMapIntensity: 1.6, flatShading: true }),
      };
      batu(K, tempat('saturnus').batu, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.05, envMapIntensity: 0.9 }), (b) => {
        const g = 0.72 + b.w * 0.28;
        return [g * 0.8, g * 0.92, g * 1.05];
      }, { bentukBesar: kristal });
      // semburan uap es dari retakan
      const n = Math.round(60 * (0.4 + K.k.partikel));
      const p = new Float32Array(SEMBUR.length * n * 3);
      const f = new Float32Array(SEMBUR.length * n);
      const besar = new Float32Array(f.length);
      SEMBUR.forEach((s, i) => {
        const y = tinggi('saturnus', s.x, s.z);
        for (let k = 0; k < n; k++) p.set([s.x, y, s.z], (i * n + k) * 3), (f[i * n + k] = k / n + i * 13), (besar[i * n + k] = (s.naik ?? 21) / 21);
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.setAttribute('f', new THREE.BufferAttribute(f, 1));
      g.setAttribute('b', new THREE.BufferAttribute(besar, 1));
      const uap = new THREE.Points(g, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { t: jam, peta: { value: kilau() } },
        vertexShader: 'attribute float f, b; varying float o; uniform float t; void main(){ float u = fract(f + t * .16); float i = floor(f); vec3 q = position; float a = f * 91.7; q.y += u * 21. * b * (.8 + .4 * sin(i)); q.xz += vec2(cos(a), sin(a)) * (.25 + u * u * 5.) * b; vec4 v = viewMatrix * vec4(q, 1.); o = (1. - u) * smoothstep(0., .08, u) * .035 * (.6 + b * .5); gl_PointSize = min(150., 700. * b * (.7 + u * 3.2) / -v.z); gl_Position = projectionMatrix * v; }',
        fragmentShader: 'varying float o; uniform sampler2D peta; void main(){ gl_FragColor = vec4(vec3(.72, .87, 1.) * texture2D(peta, gl_PointCoord).r * o, 1.); }',
      }));
      uap.frustumCulled = false;
      K.scene.add(uap);
      butiran(K, { n: 700, warna: 0xd8efff, ukuran: 0.032, angin: [0.5, -0.5, 0.2], kelip: 5, tebal: 1.6 });
      K.pantul = pantulan(K.renderer, { atas: 0x0a1630, tengah: 0x4a6a9c, bawah: 0xb8d4ee, surya: S, warnaSurya: 0xf4f8ff, kuat: 24 });
    },
  },
};
/** Gabung bentuk yang punya uv (lantai bertekstur). */
function satukanSemua(daftar) {
  const g = new THREE.BufferGeometry();
  for (const [n, k] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
    const a = new Float32Array(daftar.reduce((s, x) => s + x.attributes[n].array.length, 0));
    let i = 0;
    for (const x of daftar) a.set(x.attributes[n].array, i), (i += x.attributes[n].array.length);
    g.setAttribute(n, new THREE.BufferAttribute(a, k));
  }
  return g;
}
