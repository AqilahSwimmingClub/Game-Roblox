/** Dunia 3D pulau: cahaya, langit, tanah, laut, tumbuhan, jembatan, candi, gua, dan partikel. */
import * as THREE from 'three';
import { bagian, bahan, bola, gumpal, helai, kotak, kotakHalus, rampingkan, satukan, tabung, teksturBercak, teksturKilau, musim, waktu, warna, warnaMusim } from './alat.js';
import { Cuaca3D } from './cuaca3d.js';
import { Satwa } from './satwa.js';
import { tambahWilayah } from './wilayah.js';
import { BATU_GUA, CANDI, GUA, GUNUNG, JEMBATAN, LUAS, MULAI, SEMUA_DERMAGA, TANAMAN, TINGKAT, derau, keJalur, kePantai, keSungai, tinggiJembatan, tinggiTanah, zonaDi } from './pulau.js';

export const KUALITAS = {
  rendah: { dpr: 1, bayangan: 0, ruas: 224, lihat: 135, kabut: 0.0074, tumbuh: 0.35, partikel: 60, sinar: false, antialias: false, lampu: 0 },
  sedang: { dpr: 1.5, bayangan: 1024, ruas: 336, lihat: 200, kabut: 0.0056, tumbuh: 0.7, partikel: 160, sinar: true, antialias: true, lampu: 1 },
  tinggi: { dpr: 2, bayangan: 2048, ruas: 448, lihat: 260, kabut: 0.0048, tumbuh: 1, partikel: 300, sinar: true, antialias: true, lampu: 3 },
};
const KABUT = 0xb9e4e0;
const PETAK = 8; // tanah dibagi 8 × 8 petak
const LIHAT = 300; // lebih jauh dari ini sudah tertutup kabut
const ARAH_SURYA = new THREE.Vector3(0.55, 0.78, 0.42).normalize();
const sementara = new THREE.Object3D();
const batu = (x, y, z, ny) => {
  const g = 0.17 + derau(x * 1.9 + 20, z * 1.9 + y * 2.3 + 20) * 0.2;
  const c = new THREE.Color(g * 1.04, g * 0.96, g * 0.8);
  return ny > 0.45 && derau(x * 0.8 + 50, z * 0.8 + 50) > 0.42 ? c.lerp(warna(0x6f9a45), 0.65) : c;
};

export class Dunia {
  constructor(kanvas, tingkat = 'sedang') {
    const k = (this.k = KUALITAS[tingkat] ?? KUALITAS.sedang);
    this.tingkat = tingkat;
    this.renderer = new THREE.WebGLRenderer({ canvas: kanvas, antialias: k.antialias, powerPreference: 'high-performance' });
    this.dprDasar = Math.min(window.devicePixelRatio || 1, k.dpr);
    this.skala = 1;
    this.renderer.setPixelRatio(this.dprDasar);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = k.bayangan > 0;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(KABUT, k.kabut);
    this.kamera = new THREE.PerspectiveCamera(58, 1, 0.15, 620);
    this.kilau = teksturKilau();
    this.animasi = [];
    this.cerah = { value: 1 }; // sinar matahari: 0 saat mendung
    this.uHujan = { value: 0 };
    this.uAwan = { value: 0 };
    this.skalaAwan = 1;
    this.#cahaya();
    this.#langit();
    this.#tanah();
    this.#laut();
    this.#tumbuhan();
    this.#dermaga();
    this.#jembatan();
    this.#candi();
    this.#gua();
    tambahWilayah(this);
    this.satwa = new Satwa(this);
    if (k.sinar) this.#sinarHutan();
    this.#partikel();
    this.cuaca = new Cuaca3D(this);
    this.ukur();
    this.pantau = new ResizeObserver(() => this.ukur());
    this.pantau.observe(kanvas.parentElement);
  }

  ukur() {
    const el = this.renderer.domElement.parentElement;
    const w = Math.max(1, el.clientWidth);
    const h = Math.max(1, el.clientHeight);
    this.renderer.setSize(w, h, false);
    this.kamera.aspect = w / h;
    this.kamera.fov = w / h > 1.9 ? 52 : 58;
    this.kamera.updateProjectionMatrix();
  }

  /** Menjaga kelancaran: bila HP kewalahan, ketajaman diturunkan sedikit demi sedikit, dan dinaikkan lagi bila longgar. */
  #jagaLancar(dt) {
    this.bingkai = (this.bingkai ?? 0) + 1;
    this.lama = (this.lama ?? 0) + dt;
    if (this.lama < 2) return;
    this.fps = this.bingkai / this.lama;
    this.bingkai = this.lama = 0;
    const s = this.fps < 42 ? Math.max(0.55, this.skala - 0.12) : this.fps > 56 ? Math.min(1, this.skala + 0.06) : this.skala;
    if (s !== this.skala) {
      this.skala = s;
      this.renderer.setPixelRatio(this.dprDasar * s);
      this.ukur();
    }
  }

  gambar(dt, fokus) {
    waktu.value += dt;
    this.#jagaLancar(dt);
    for (const f of this.animasi) f(waktu.value, dt);
    if (fokus) {
      // bayangan mengikuti pemain, digeser per kotak agar tepinya tidak bergetar
      const g = 1.5;
      this.surya.target.position.set(Math.round(fokus.x / g) * g, fokus.y, Math.round(fokus.z / g) * g);
      this.surya.position.copy(this.surya.target.position).addScaledVector(ARAH_SURYA, 70);
      this.debu.position.copy(fokus);
      this.kubah.position.set(this.kamera.position.x, 0, this.kamera.position.z);
    }
    this.#bawahAir(this.kamera.position.y < 0);
    this.cuaca.gambar(dt, fokus);
    this.renderer.render(this.scene, this.kamera);
  }

  /** Di bawah permukaan: tanpa langit, gelembung menggantikan debu cahaya. Warna kabutnya diatur cuaca. */
  #bawahAir(ya) {
    if (ya === this.selam) return;
    this.selam = ya;
    this.scene.background = ya ? new THREE.Color() : null;
    this.kubah.visible = this.awan.visible = !ya;
    this.debu.material.uniforms.air.value = ya ? 1 : 0;
  }

  jaring(geo, mat, { bayang = true, terima = true } = {}) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = bayang;
    m.receiveShadow = terima;
    this.scene.add(m);
    return m;
  }

  #cahaya() {
    this.scene.add((this.cahayaLangit = new THREE.HemisphereLight(0x9fdcff, 0xb7c46a, 1.85)));
    const s = (this.surya = new THREE.DirectionalLight(0xfff0cf, 2.7));
    s.position.copy(ARAH_SURYA).multiplyScalar(70);
    if (this.k.bayangan) {
      s.castShadow = true;
      s.shadow.mapSize.set(this.k.bayangan, this.k.bayangan);
      const r = this.k.bayangan > 1500 ? 42 : 32;
      Object.assign(s.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 5, far: 150 });
      s.shadow.bias = -0.0006;
      s.shadow.normalBias = 0.06;
    }
    this.scene.add(s, s.target);
  }

  #langit() {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { surya: { value: ARAH_SURYA }, lawan: { value: new THREE.Vector3(-ARAH_SURYA.x, -0.1, -ARAH_SURYA.z).normalize() }, kabut: { value: new THREE.Color(KABUT) }, mendung: { value: 0 }, pelangi: { value: 0 }, kilat: { value: 0 } },
      vertexShader: 'varying vec3 a; void main(){ a = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 a; uniform vec3 surya; uniform vec3 lawan; uniform vec3 kabut; uniform float mendung; uniform float pelangi; uniform float kilat;
        void main(){ vec3 d = normalize(a); float t = clamp(d.y, 0., 1.);
          vec3 c = mix(vec3(.74,.92,.90), vec3(.36,.73,.95), smoothstep(0., .28, t));
          c = mix(c, vec3(.13,.45,.84), smoothstep(.22, .95, t));
          float s = max(dot(d, surya), 0.);
          c += vec3(1.,.87,.6) * (pow(s, 8.) * .22 + pow(s, 420.) * 1.6) * (1. - mendung);
          if (mendung > .001) {
            float g = sin(d.x * 5. + sin(d.z * 7.)) * sin(d.z * 6. + sin(d.x * 4.) * 1.4) + .5 * sin(d.x * 13. + d.z * 9.) * sin(d.z * 15. - d.x * 6.);
            c = mix(c, kabut * (1. - smoothstep(.0, .5, t) * (.28 + g * .1)), mendung);
          }
          if (pelangi > .001) {
            float b = (acos(clamp(dot(d, lawan), -1., 1.)) - .66) / .085; // 0 = ungu (dalam), 1 = merah (luar)
            vec3 w = clamp(abs(mod((1. - b) * 4.6 + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.);
            c = mix(c, w * .85 + .12, smoothstep(-.05, .2, b) * smoothstep(1.05, .85, b) * smoothstep(-.02, .12, d.y) * pelangi * .5);
          }
          c += vec3(.75, .8, 1.) * kilat * .22;
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    });
    this.kubah = new THREE.Mesh(new THREE.SphereGeometry(560, 24, 14), mat);
    this.kubah.renderOrder = -2;
    this.scene.add(this.kubah);
    // awan gumpalan
    const awan = satukan([[0, 0, 0, 9], [9, -1, 2, 7], [-9, -1.5, 1, 7], [4, 3, -2, 6], [-4, 2.5, 0, 6], [16, -3, 0, 4.5], [-16, -3, 0, 4.5]].map(([x, y, z, r]) => bagian(bola(r, 10, 8), 0xffffff, { p: [x, y, z], s: [1, 0.62, 1] })));
    const m = (this.awan = new THREE.InstancedMesh(awan, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xbfe0f2, emissiveIntensity: 0.55, roughness: 1, fog: false }), 13));
    const letak = Array.from({ length: 13 }, (_, i) => ({ a: (i / 13) * 6.283 + (i % 3) * 0.2, r: 330 + (i % 4) * 45, y: 105 + ((i * 37) % 70), s: 1 + ((i * 13) % 10) / 8 }));
    this.animasi.push((t) => {
      letak.forEach((c, i) => {
        const a = c.a + t * 0.0025;
        sementara.position.set(Math.cos(a) * c.r, c.y, Math.sin(a) * c.r);
        sementara.rotation.set(0, -a + 1.57, 0);
        sementara.scale.setScalar(c.s * this.skalaAwan);
        sementara.updateMatrix();
        m.setMatrixAt(i, sementara.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    });
    m.frustumCulled = false;
    this.scene.add(m);
  }

  #tanah() {
    // tinggi seluruh dunia dihitung sekali; dipakai tanah, kedalaman air, dan arah cahaya permukaan
    const n = this.k.ruas;
    const m = n + 1;
    const sel = LUAS / n;
    const T = (this.tinggi = new Float32Array(m * m));
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) T[j * m + i] = tinggiTanah(i * sel - LUAS / 2, j * sel - LUAS / 2);
    const di = (i, j) => T[Math.min(n, Math.max(0, j)) * m + Math.min(n, Math.max(0, i))];
    const C = Object.fromEntries(Object.entries({ pasir: 0xf6e3b4, basah: 0xd9bd86, rumput: 0x74b943, rumput2: 0x4f9a37, hutan: 0x3f7f35, padang: 0xa9c24a, jalan: 0xcfa468, tebing: 0x9a8a70, tebing2: 0x7a705f, abu: 0x5d5049, abu2: 0x41383a, batu: 0xa39b86, dasar: 0xe2d6a4, dasar2: 0x8fc0a0 }).map(([k, v]) => [k, warna(v)]));
    const halus = THREE.MathUtils.smoothstep;
    const c = new THREE.Color();
    const cat = (x, y, z, ny) => {
      const r = derau(x / 9, z / 9);
      const r2 = derau(x / 2.6 + 9, z / 2.6);
      if (y < -1.8) return c.copy(C.dasar).lerp(C.dasar2, r * 0.8).multiplyScalar(0.86 + r2 * 0.2);
      const d = kePantai(x, z);
      const zona = zonaDi(x, z);
      c.copy(C.rumput).lerp(C.rumput2, r);
      if (zona === 'hutan') c.lerp(C.hutan, 0.5 * halus(d, 24, 40));
      if (x > 78) c.lerp(C.padang, halus(x, 78, 108) * (0.35 + r2 * 0.4));
      if (zona === 'candi') c.lerp(C.batu, 0.35 * r2);
      c.lerp(C.pasir, 1 - halus(d + (r - 0.5) * 10, 13, 22));
      const kg = Math.hypot(x - GUNUNG.x, z - GUNUNG.z);
      if (kg < 60) c.lerp(r2 > 0.5 ? C.abu : C.abu2, 1 - halus(kg + (r - 0.5) * 14, 26, 46));
      if (keSungai(x, z) > 9) c.lerp(C.jalan, (1 - halus(keJalur(x, z) + (r2 - 0.5) * 1.3, 1.2, 2.5)) * 0.85);
      if (kg > 46) c.lerp(r2 > 0.5 ? C.tebing : C.tebing2, halus(1 - ny, 0.2, 0.42));
      if (y < 0.35) c.lerp(C.basah, halus(0.35 - y, 0, 0.45) * 0.8);
      if (y < -0.7) c.lerp(C.dasar, halus(-0.7 - y, 0, 1.1));
      return c.multiplyScalar(0.93 + r2 * 0.12);
    };
    const mat = (this.matTanah = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, map: teksturBercak(150) }));
    mat.onBeforeCompile = (s) => {
      // jala cahaya yang bergerak di dasar laut
      s.uniforms.uWaktu = waktu;
      s.uniforms.uMusim = musim;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDunia;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDunia = (modelMatrix * vec4(position, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDunia; uniform float uWaktu; uniform vec3 uMusim;').replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vDunia.y < -.3) { vec2 q = vDunia.xz * .75; float T = uWaktu * .8;
          for (int i = 0; i < 3; i++) q += .6 * vec2(sin(q.y * 1.3 + T), cos(q.x * 1.2 - T * .9));
          float j = pow(abs(sin(q.x) * sin(q.y)), .35);
          diffuseColor.rgb *= 1. + (1. - j) * 1.5 * smoothstep(-.3, -1.6, vDunia.y) * smoothstep(-13., -5., vDunia.y); }`,
      ).replace(
        '#include <normal_fragment_maps>',
        // jalan setapak dan pasir hanya tertutup salju tipis, supaya jalannya tetap terbaca
        `#include <normal_fragment_maps>
        ${warnaMusim('(.22 + .2 * sin(vDunia.x * .21 + sin(vDunia.z * .17) * 2.))', '.8', '(mix(.42, .92, smoothstep(0., .14, (diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) / max(diffuseColor.g, .001))) * smoothstep(.15, 1.4, vDunia.y))')}`,
      );
    };
    // satu petak: titik (p+1)² + tepi yang dilipat ke bawah supaya sambungan antarpetak tidak berlubang
    const p = n / PETAK;
    const indeks = (langkah) => {
      const a = [];
      const w = p + 1;
      for (let j = 0; j < p; j += langkah)
        for (let i = 0; i < p; i += langkah) {
          const [q, u, v, x] = [j * w + i, j * w + i + langkah, (j + langkah) * w + i, (j + langkah) * w + i + langkah];
          a.push(q, v, u, u, v, x);
        }
      const tepi = [(k) => k, (k) => p * w + k, (k) => k * w, (k) => k * w + p];
      tepi.forEach((f, s) => {
        for (let k = 0; k < p; k += langkah) {
          const [q, u, v, x] = [f(k), f(k + langkah), w * w + s * w + k, w * w + s * w + k + langkah];
          a.push(...(s === 0 || s === 3 ? [q, u, v, u, x, v] : [q, v, u, u, v, x]));
        }
      });
      return new THREE.BufferAttribute(new Uint16Array(a), 1);
    };
    const kasar = p % 4 ? 3 : 4;
    const I = { 1: indeks(1), 2: indeks(2), [kasar]: indeks(kasar) };
    for (let pj = 0; pj < PETAK; pj++)
      for (let pi = 0; pi < PETAK; pi++) {
        const w = p + 1;
        const jml = w * w + 4 * w;
        const pos = new Float32Array(jml * 3);
        const nor = new Float32Array(jml * 3);
        const col = new Float32Array(jml * 3);
        const uv = new Float32Array(jml * 2);
        let puncak = -99;
        const isi = (k, i, j, turun) => {
          const [gi, gj] = [pi * p + i, pj * p + j];
          const [x, y, z] = [gi * sel - LUAS / 2, di(gi, gj), gj * sel - LUAS / 2];
          puncak = Math.max(puncak, y);
          const nx = di(gi - 1, gj) - di(gi + 1, gj);
          const nz = di(gi, gj - 1) - di(gi, gj + 1);
          const l = Math.hypot(nx, 2 * sel, nz);
          pos.set([x, y - turun, z], k * 3);
          nor.set([nx / l, (2 * sel) / l, nz / l], k * 3);
          cat(x, y, z, (2 * sel) / l).toArray(col, k * 3);
          uv.set([x / LUAS, z / LUAS], k * 2);
        };
        for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) isi(j * w + i, i, j, 0);
        for (let k = 0; k < w; k++) [[k, 0], [k, p], [0, k], [p, k]].forEach(([i, j], s) => isi(w * w + s * w + k, i, j, 2));
        const A = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 3), color: new THREE.BufferAttribute(col, 3), uv: new THREE.BufferAttribute(uv, 2) };
        const laut = puncak < -1.5;
        const susun = (idx) => {
          const g = new THREE.BufferGeometry();
          for (const [k, v] of Object.entries(A)) g.setAttribute(k, v);
          return g.setIndex(idx);
        };
        const dekat = susun(I[laut ? 2 : 1]);
        const jauh = susun(I[laut ? kasar : 2]);
        const mesh = this.jaring(dekat, mat, { bayang: false });
        dekat.computeBoundingSphere();
        jauh.boundingSphere = dekat.boundingSphere;
        const { center, radius } = dekat.boundingSphere;
        this.animasi.push(() => {
          const d = center.distanceTo(this.kamera.position) - radius;
          mesh.visible = d < (this.selam ? 110 : LIHAT);
          mesh.geometry = d < (this.tingkat === 'rendah' ? 30 : 55) ? dekat : jauh;
        });
      }
  }

  #laut() {
    const n = this.k.ruas + 1;
    const isi = new Uint16Array(n * n);
    for (let i = 0; i < isi.length; i++) isi[i] = THREE.DataUtils.toHalfFloat(-this.tinggi[i]);
    const dalam = new THREE.DataTexture(isi, n, n, THREE.RedFormat, THREE.HalfFloatType);
    dalam.minFilter = dalam.magFilter = THREE.LinearFilter;
    dalam.needsUpdate = true;
    this.tinggi = null;
    const g = new THREE.PlaneGeometry(LUAS, LUAS, 90, 90).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      // baris tepi ditarik jauh ke cakrawala
      const jauh = (v) => (Math.abs(v) > LUAS / 2 - 0.1 ? v * 2.4 : v);
      p.setX(i, jauh(p.getX(i)));
      p.setZ(i, jauh(p.getZ(i)));
    }
    const mat = new THREE.MeshStandardMaterial({ color: 0x35cbbd, transparent: true, roughness: 0.16, metalness: 0.05, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
    mat.onBeforeCompile = (s) => {
      s.uniforms.uWaktu = waktu;
      Object.assign(s.uniforms, { dalam: { value: dalam }, uHujan: this.uHujan, uAwan: this.uAwan });
      const ambil = `(texture2D(dalam, (vXZ / ${LUAS.toFixed(1)} + .5) * ${((n - 1) / n).toFixed(6)} + ${(0.5 / n).toFixed(6)}).r)`;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vXZ; uniform float uWaktu; uniform float uAwan;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vXZ = position.xz;
          transformed.y += (sin(position.x * .16 + uWaktu * 1.1) + sin(position.z * .21 - uWaktu * .9)) * (.05 + uAwan * .06);`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vXZ; uniform float uWaktu; uniform float uHujan; uniform float uAwan; uniform sampler2D dalam;')
        .replace('#include <normal_fragment_maps>', `
          vec2 q = vXZ; float T = uWaktu;
          float gx = cos(q.x*.9 + T*1.3 + sin(q.y*.5)) * .5 + cos(q.x*2.3 - q.y*1.1 + T*1.9) * .3 + cos((q.x+q.y)*3.7 - T*2.6)*.16;
          float gz = cos(q.y*.8 - T*1.1 + sin(q.x*.6)) * .5 + cos(q.y*2.6 + q.x*1.3 - T*1.7) * .3 + cos((q.y-q.x)*3.3 + T*2.3)*.16;
          float redup = 1. / (1. + length(vViewPosition) * .03);
          gx *= 1. + uAwan * .8; gz *= 1. + uAwan * .8;
          if (uHujan > .02 && length(vViewPosition) < 45.) {
            // lingkaran riak kecil tempat titik hujan jatuh
            vec2 sel = floor(vXZ * .9); vec2 r = fract(vXZ * .9) - .5;
            float h = fract(sin(dot(sel, vec2(12.9, 78.2))) * 4375.5);
            float u = fract(uWaktu * 1.3 + h * 7.);
            vec2 e = r - (vec2(h, fract(h * 17.)) - .5) * .4;
            float j = length(e);
            float riak = sin((j - u * .4) * 55.) * smoothstep(.09, 0., abs(j - u * .4)) * (1. - u) * uHujan * 3.;
            gx += e.x / max(j, .01) * riak; gz += e.y / max(j, .01) * riak;
          }
          normal = normalize(normal + (viewMatrix * vec4(gx, 0., gz, 0.)).xyz * .17 * redup);`)
        .replace('#include <color_fragment>', `
          float vDalam = ${ambil};
          if (vDalam < -.35) discard;
          float d = max(vDalam, 0.);
          diffuseColor.rgb = mix(vec3(.36,.87,.78), vec3(.02,.47,.60), smoothstep(.2, 4.6, d));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.01,.27,.48), smoothstep(5., 12., d));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .5, .2))) * vec3(.8, .95, 1.), uAwan * .5);
          float tepi = vDalam + sin(vXZ.x * .7 + vXZ.y * .4) * .07;
          float gel = sin(tepi * 6.5 - uWaktu * 1.25 + sin(vXZ.x * .21) * 1.6);
          float busa = smoothstep(.72, .97, gel) * (1. - smoothstep(.15, 1.15, tepi)) + (1. - smoothstep(.0, .13, tepi)) * .8;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), clamp(busa, 0., 1.) * .85);
          diffuseColor.a = clamp(mix(.4, .9, smoothstep(.0, 5., d)) + busa * .4, 0., 1.) * smoothstep(-.35, -.02, vDalam);
          if (cameraPosition.y < 0.) { diffuseColor.rgb = vec3(.1); diffuseColor.a = .8; }`)
        .replace('#include <emissivemap_fragment>', 'if (cameraPosition.y < 0.) totalEmissiveRadiance = mix(vec3(.10, .55, .68), vec3(.55, .95, 1.), .5 + .5 * sin(vXZ.x * 1.1 + uWaktu) * cos(vXZ.y * .9 - uWaktu * .8));');
    };
    const m = this.jaring(g, mat, { bayang: false });
    m.renderOrder = 1;
    m.frustumCulled = false;
  }

  /** Kawanan benda sama, dibagi per petak supaya yang tidak terlihat tidak digambar. */
  kawanan(geo, mat, daftar, { bayang = true, jauh = this.k.lihat, letak } = {}) {
    const petak = new Map();
    for (const t of daftar) {
      const k = `${Math.floor(t.x / 44)},${Math.floor(t.z / 44)}`;
      petak.has(k) ? petak.get(k).push(t) : petak.set(k, [t]);
    }
    for (const isi of petak.values()) {
      const m = new THREE.InstancedMesh(geo, mat, isi.length);
      isi.forEach((t, i) => {
        sementara.position.set(t.x, t.y, t.z);
        sementara.rotation.set(0, t.a, 0);
        sementara.scale.setScalar(t.s);
        letak?.(t, sementara);
        sementara.updateMatrix();
        m.setMatrixAt(i, sementara.matrix);
        m.setColorAt(i, warna(0xffffff).multiplyScalar(0.84 + t.w * 0.28));
      });
      m.castShadow = bayang;
      m.receiveShadow = true;
      m.computeBoundingSphere();
      this.scene.add(m);
      const { center: c, radius: r } = m.boundingSphere;
      this.animasi.push(() => (m.visible = c.distanceTo(this.kamera.position) < Math.min(jauh, this.selam ? 80 : 999) + r));
    }
  }

  #tumbuhan() {
    const f = this.k.tumbuh;
    const ambil = (l, k) => l.slice(0, Math.ceil(l.length * k));
    const tajuk = (a, b, y0, y1) => (x, y, z, ny) => warna(a).lerp(warna(b), THREE.MathUtils.clamp((y - y0) / (y1 - y0), 0, 1) * 0.7 + Math.max(0, ny) * 0.3);
    const det = this.tingkat === 'rendah' ? 1 : 2;
    const pohon = (benih, hijau) => {
      const kulit = (x, y) => warna(0x6d4a2c).lerp(warna(0x8f6a40), derau(x * 6 + 9, y * 3 + benih));
      const b = [bagian(tabung(0.2, 0.44, 4.2, 9), kulit, { p: [0, 2, 0] })];
      for (let i = 0; i < 4; i++) b.push(bagian(tabung(0.06, 0.26, 1.1, 6), kulit, { p: [Math.cos(i * 1.57 + benih) * 0.42, 0.32, Math.sin(i * 1.57 + benih) * 0.42], r: [Math.sin(i * 1.57 + benih) * -0.75, 0, Math.cos(i * 1.57 + benih) * 0.75] }));
      const gump = [[0, 5.3, 0, 1.75], [1.25, 4.5, 0.35, 1.2], [-1.15, 4.6, 0.55, 1.25], [0.2, 4.35, -1.25, 1.2], [-0.25, 4.2, 1.3, 1.05], [0.55, 6.3, -0.2, 1.05]];
      if (det === 1) gump.splice(3, 2);
      gump.forEach(([x, y, z, r], i) => b.push(bagian(gumpal(r, det, 0.42, i * 3 + benih), tajuk(...hijau, 3.4, 7.1), { p: [x, y, z], s: [1.08, 0.82, 1.08] })));
      return satukan(b);
    };
    const kelapa = () => {
      const b = [];
      const lengkung = (t) => [0.95 * t * t, 5.6 * t];
      for (let i = 0; i < 7; i++) {
        const [x0, y0] = lengkung(i / 7);
        const [x1, y1] = lengkung((i + 1) / 7);
        b.push(bagian(tabung(0.15 - i * 0.006, 0.2 - i * 0.009, Math.hypot(x1 - x0, y1 - y0) + 0.05, 6), i % 2 ? 0xa98252 : 0x977043, { p: [(x0 + x1) / 2, (y0 + y1) / 2, 0], r: [0, 0, -Math.atan2(x1 - x0, y1 - y0)] }));
      }
      const [px, py] = lengkung(1);
      for (let i = 0; i < 10; i++) b.push(bagian(helai(2.9, 0.42, i % 2 ? 0.52 : 0.74, 5, 0.6), (x, y) => warna(i % 2 ? 0x59a83c : 0x3f8a33).lerp(warna(0xb9d95c), THREE.MathUtils.clamp((Math.hypot(x - px) - 0.6) / 3, 0, 0.6)), { p: [px, py, 0], r: [0, (i / 10) * 6.283, 0] }));
      for (let i = 0; i < 4; i++) b.push(bagian(bola(0.17, 6, 4), 0x7b5a2e, { p: [px + Math.cos(i * 1.7) * 0.24, py - 0.16, Math.sin(i * 1.7) * 0.24] }));
      return satukan(b);
    };
    const kelapaMat = bahan({ angin: 0.022, musim: 'salju', side: THREE.DoubleSide }); // kelapa tetap hijau sepanjang tahun
    const daun = bahan({ angin: 0.022, musim: 'rumput', side: THREE.DoubleSide });
    const pohonMat = bahan({ angin: 0.011, musim: 'daun' });
    this.kawanan(pohon(1, [0x2f7a34, 0x86c94c]), pohonMat, TANAMAN.pohon.filter((_, i) => i % 3));
    this.kawanan(pohon(5, [0x2c6b42, 0x5fb35a]), pohonMat, TANAMAN.pohon.filter((_, i) => i % 3 === 0));
    this.kawanan(kelapa(), kelapaMat, TANAMAN.kelapa);
    this.kawanan(satukan([bagian(gumpal(1, det === 1 ? 1 : 2, 0.62, 3), batu, { s: [1.05, 0.72, 0.92] }), bagian(gumpal(0.42, 1, 0.62, 8), batu, { p: [0.95, -0.05, 0.4] })]), bahan({ roughness: 0.95, musim: 'salju' }), TANAMAN.batu, { letak: (t, o) => (o.position.y -= 0.12 * t.s) });
    const pakis = satukan(Array.from({ length: 8 }, (_, i) => bagian(helai(0.95, 0.15, 0.62, 3, 0.4), (x, y, z) => warna(0x2f8a3a).lerp(warna(0x9ad653), Math.min(1, Math.hypot(x, z))), { r: [0, i * 0.785 + 0.2, 0.35] })));
    this.kawanan(pakis, daun, ambil(TANAMAN.pakis, f), { bayang: false, jauh: 62 });
    const rumput = satukan(
      Array.from({ length: 7 }, (_, i) => {
        const a = i * 2.4;
        const g = new THREE.ConeGeometry(0.045, 0.5 + (i % 3) * 0.14, 3, 1, true).translate(0, 0.25, 0);
        return bagian(g, (x, y) => warna(0x4f9a37).lerp(warna(0xb5e06a), Math.min(1, y * 1.7)), { p: [Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16], r: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35] });
      }),
    );
    const rumputMat = bahan({ angin: 0.14, musim: 'rumput' });
    this.kawanan(rumput, rumputMat, ambil(TANAMAN.rumput, f), { bayang: false, jauh: 46 });
    [0xff6f91, 0xffc93c, 0xffffff, 0xb388ff].forEach((w, k) => {
      const b = [];
      for (const [x, z, h] of [[0, 0, 0.42], [0.2, 0.12, 0.32], [-0.16, 0.16, 0.36]]) {
        b.push(bagian(tabung(0.012, 0.016, h, 3), 0x4f9a37, { p: [x, h / 2, z] }));
        for (let i = 0; i < 5; i++) b.push(bagian(bola(0.05, 4, 3), w, { p: [x + Math.cos(i * 1.257) * 0.062, h, z + Math.sin(i * 1.257) * 0.062], s: [1, 0.45, 1] }));
        b.push(bagian(bola(0.036, 4, 3), 0xffb300, { p: [x, h + 0.02, z] }));
      }
      this.kawanan(satukan(b), rumputMat, ambil(TANAMAN.bunga, f).filter((_, i) => i % 4 === k), { bayang: false, jauh: 52 });
    });
  }

  #dermaga() {
    const b = [];
    const kayu = (i) => [0xb98754, 0xa87646, 0xc4935e][i % 3];
    for (const { x, z0, z1, lebar, y, utara } of SEMUA_DERMAGA) {
    for (let z = z0, i = 0; z < z1; z += 0.62, i++) b.push(bagian(kotak(lebar, 0.13, 0.54), kayu(i), { p: [x, y - 0.065, z + 0.3], r: [0, ((i * 7) % 5) * 0.008 - 0.016, 0] }));
    for (const s of [-1, 1]) {
      b.push(bagian(kotak(0.16, 0.18, z1 - z0), 0x7f5733, { p: [x + s * (lebar / 2 - 0.25), y - 0.22, (z0 + z1) / 2] }));
      for (let z = z0 + 1; z <= z1; z += 5) {
        b.push(bagian(tabung(0.15, 0.18, 5.4, 8), 0x7a5230, { p: [x + s * (lebar / 2 + 0.05), y - 1.8, z] }));
        b.push(bagian(tabung(0.18, 0.18, 0.12, 8), 0xe9d7a8, { p: [x + s * (lebar / 2 + 0.05), y + 0.95, z] }));
      }
    }
    // peti dan tong perbekalan
    b.push(bagian(kotakHalus(0.9, 0.8, 0.9), 0xc08a4c, { p: [x + 0.9, y + 0.4, utara ? z0 + 2 : z1 - 2] }), bagian(tabung(0.36, 0.36, 0.95, 12), 0x8b5a2f, { p: [x - 0.95, y + 0.48, utara ? z0 + 3 : z1 - 3] }));
    }
    this.jaring(satukan(b), bahan({ musim: 'salju' }));
  }

  #jembatan() {
    const { x, z0, z1, lebar } = JEMBATAN;
    const b = [];
    const n = 30;
    for (let i = 0; i < n; i++) {
      const z = z1 + ((i + 0.5) / n) * (z0 - z1);
      const miring = (tinggiJembatan(z + 0.2) - tinggiJembatan(z - 0.2)) / 0.4;
      b.push(bagian(kotakHalus(lebar, 0.12, 0.56, 0.04), [0xb07c48, 0x9b6a3b, 0xbf8b55][i % 3], { p: [x + ((i * 7) % 3) * 0.03, tinggiJembatan(z) - 0.06, z], r: [-Math.atan(miring), 0, 0] }));
    }
    for (const s of [-1, 1]) {
      const tali = (naik, tebal, w) => {
        const pts = Array.from({ length: 13 }, (_, i) => {
          const z = z1 + (i / 12) * (z0 - z1);
          return new THREE.Vector3(x + s * (lebar / 2 + 0.06), tinggiJembatan(z) + naik + (naik > 0.5 ? Math.abs(i - 6) * 0.07 : 0), z);
        });
        b.push(bagian(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 26, tebal, 5), w));
      };
      tali(1.05, 0.055, 0xd9b36c);
      tali(-0.1, 0.06, 0xb98f50);
      for (let i = 1; i < 12; i++) {
        const z = z1 + (i / 12) * (z0 - z1);
        const h = 1.12 + Math.abs(i - 6) * 0.07;
        b.push(bagian(tabung(0.025, 0.025, h, 4), 0xd9b36c, { p: [x + s * (lebar / 2 + 0.06), tinggiJembatan(z) - 0.1 + h / 2, z] }));
      }
      for (const z of [z0 + 0.3, z1 - 0.3]) {
        b.push(bagian(tabung(0.2, 0.26, 3.4, 9), 0x7a5230, { p: [x + s * 1.75, JEMBATAN.y + 1.2, z] }), bagian(tabung(0.29, 0.24, 0.24, 9), 0xe2a33c, { p: [x + s * 1.75, JEMBATAN.y + 2.95, z] }));
        for (const y of [1.0, 1.25]) b.push(bagian(new THREE.TorusGeometry(0.25, 0.05, 5, 12), 0xe9cf93, { p: [x + s * 1.75, JEMBATAN.y + y, z], r: [Math.PI / 2, 0, 0] }));
      }
    }
    this.jaring(satukan(b), bahan({ musim: 'salju' }));
  }

  /** Obor: tiang di mesh gabungan, apinya bersama-sama dalam satu kawanan. */
  obor(daftar) {
    const g = new THREE.ConeGeometry(0.2, 0.75, 8, 3).translate(0, 0.3, 0);
    const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xffa32b, toneMapped: false }), daftar.length * 2);
    m.frustumCulled = false;
    const kilau = daftar.map(([x, y, z]) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.kilau, color: 0xff9a3c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
      s.position.set(x, y + 0.3, z);
      this.scene.add(s);
      return s;
    });
    const inti = warna(0xffe9a0);
    daftar.forEach((_, i) => {
      m.setColorAt(i * 2, warna(0xffffff));
      m.setColorAt(i * 2 + 1, inti);
    });
    this.scene.add(m);
    this.animasi.push((t) => {
      daftar.forEach(([x, y, z], i) => {
        const k = 1 + Math.sin(t * 11 + i * 2.1) * 0.12 + Math.sin(t * 17 + i) * 0.08;
        for (const j of [0, 1]) {
          sementara.position.set(x, y + j * 0.02, z);
          sementara.rotation.set(Math.sin(t * 7 + i) * 0.1, t * 3 + i, Math.cos(t * 6 + i) * 0.1);
          sementara.scale.set(j ? 0.55 : 1, k * (j ? 0.6 : 1), j ? 0.55 : 1);
          sementara.updateMatrix();
          m.setMatrixAt(i * 2 + j, sementara.matrix);
        }
        kilau[i].scale.setScalar(2.5 * k);
      });
      m.instanceMatrix.needsUpdate = true;
    });
    daftar.slice(0, this.k.lampu).forEach(([x, y, z]) => {
      const l = new THREE.PointLight(0xff9a3c, 26, 15, 1.8);
      l.position.set(x, y + 0.6, z);
      this.scene.add(l);
      this.animasi.push((t) => (l.intensity = 24 + Math.sin(t * 12 + x) * 4));
    });
  }

  #candi() {
    const { x, y } = CANDI;
    const z = CANDI.z - 3;
    const b = [];
    for (let i = 0; i < TINGKAT; i++) {
      const lx = 11 - i * 1.9;
      const lz = 9 - i * 1.6;
      const yy = y + i * 0.8;
      b.push(bagian(kotak(lx * 2, 0.8, lz * 2), batu, { p: [x, yy + 0.4, z] }));
      b.push(bagian(kotak(lx * 2 + 0.24, 0.16, lz * 2 + 0.24), (a, h, c, n) => batu(a, h, c, n).multiplyScalar(1.45), { p: [x, yy + 0.72, z] }));
      // relung hias dan stupa kecil di sudut
      for (let k = -2; k <= 2; k++) if (k) for (const s of [-1, 1]) b.push(bagian(kotak(lx * 0.24, 0.38, 0.08), 0x6e6857, { p: [x + k * lx * 0.36, yy + 0.36, z + s * (lz + 0.03)] }));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.push(bagian(bola(0.42, 10, 6), batu, { p: [x + sx * (lx - 0.6), yy + 0.92, z + sz * (lz - 0.6)], s: [1, 0.9, 1] }), bagian(tabung(0.05, 0.13, 0.6, 7), batu, { p: [x + sx * (lx - 0.6), yy + 1.5, z + sz * (lz - 0.6)] }));
      // anak tangga setengah tingkat
      b.push(bagian(kotak(3.4, 0.4, lz * 2 + 1.5), (a, h, c, n) => batu(a, h, c, n).multiplyScalar(1.3), { p: [x, yy + 0.2, z] }));
    }
    // bangunan puncak bertiang, atap bertingkat
    const p = y + TINGKAT * 0.8;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.push(bagian(tabung(0.24, 0.3, 2.9, 10), batu, { p: [x + sx * 1.75, p + 1.45, z + sz * 1.05] }));
    [[4.8, 3.3, 0.36], [4, 2.7, 0.5], [3.1, 2.1, 0.5], [2.1, 1.5, 0.5]].reduce((h, [a, c, t]) => {
      b.push(bagian(kotak(a, t, c), batu, { p: [x, h + t / 2, z] }));
      return h + t;
    }, p + 2.9);
    b.push(bagian(bola(0.75, 12, 8), batu, { p: [x, p + 5, z] }), bagian(new THREE.ConeGeometry(0.2, 1.5, 8), 0xe2b13c, { p: [x, p + 6.3, z] }));
    // gerbang batu kuno
    const gz = CANDI.z + 13;
    for (const s of [-1, 1]) {
      for (const [r, t, h] of [[2.3, 1, 0.5], [1.8, 3.6, 2.8], [2.1, 0.4, 4.8], [1.6, 0.9, 5.4], [1.1, 0.8, 6.2], [0.6, 0.8, 7]]) b.push(bagian(kotak(r, t, r * 0.85), batu, { p: [x + s * 3.6, y + h, gz] }));
      b.push(bagian(tabung(0.09, 0.12, 1.5, 7), 0x6e4a2a, { p: [x + s * 2.45, y + 2.6, gz + 1], r: [0.2, 0, 0] }), bagian(tabung(0.24, 0.13, 0.3, 9), 0x4a3a2c, { p: [x + s * 2.45, y + 3.4, gz + 1.15] }));
    }
    b.push(bagian(kotak(6.4, 0.7, 1.35), batu, { p: [x, y + 5.3, gz] }), bagian(kotak(4.6, 0.5, 1.1), batu, { p: [x, y + 5.9, gz] }));
    for (const s of [-1, 1]) for (const [a, c] of [[7.5, 5], [7.5, -10]]) b.push(bagian(tabung(0.26, 0.36, 1.7, 9), batu, { p: [x + s * a, y + 0.85, z + c + 7] }), bagian(tabung(0.46, 0.26, 0.34, 10), 0x5b5144, { p: [x + s * a, y + 1.85, z + c + 7] }));
    this.jaring(satukan(b), bahan({ roughness: 0.95, musim: 'salju' }));

    // batu permata puncak + lambang gerbang: menyala penuh setelah misi gerbang selesai
    this.permata = new THREE.Mesh(new THREE.OctahedronGeometry(0.62), new THREE.MeshStandardMaterial({ color: 0x6ff0e0, emissive: 0x1fd6c4, emissiveIntensity: 1.1, roughness: 0.15, metalness: 0.2 }));
    this.permata.position.set(x, p + 1.7, z);
    this.lambang = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.11, 8, 6), new THREE.MeshStandardMaterial({ color: 0x9d8f6c, emissive: 0xffc24a, emissiveIntensity: 0.08 }));
    this.lambang.position.set(x, y + 5.45, gz + 0.72);
    this.scene.add(this.permata, this.lambang);
    this.animasi.push((t) => {
      this.permata.rotation.y = t * 0.8;
      this.permata.position.y = p + 1.7 + Math.sin(t * 1.4) * 0.14;
    });
    this.obor([
      [x - 2.45, y + 3.6, gz + 1.2],
      [x + 2.45, y + 3.6, gz + 1.2],
      [GUA.x + 9.2, GUA.y + 2, GUA.z + 4.5],
      ...[-1, 1].flatMap((s) => [5, -10].map((c) => [x + s * 7.5, y + 2, z + c + 7])),
    ]);
  }
  /** Misi gerbang candi selesai → lambangnya menyala permanen. */
  nyalakanGerbang() {
    this.lambang.material.emissiveIntensity = 2.6;
    this.permata.material.emissiveIntensity = 2.4;
  }

  #gua() {
    const b = [];
    const gelap = (x, y, z, n) => batu(x, y, z, n).multiplyScalar(0.8);
    BATU_GUA.forEach((g, i) => b.push(bagian(rampingkan(gumpal(1, 2, 0.62, i * 5), (g.r + 0.2) / 3.2), gelap, { p: [g.x, GUA.y + g.h * 0.32, g.z], s: [3.2, g.h * 0.72, 3.2], r: [0, i, 0] })));
    // atap menggantung di sisi belakang
    for (const [dx, dz, s] of [[-5, -2.4, 4.2], [-2.4, -6, 4], [-5.2, 3, 3.4]]) b.push(bagian(gumpal(1, 2, 0.6, dx), gelap, { p: [GUA.x + dx, GUA.y + 8.6, GUA.z + dz], s: [s, 1.7, s] }));
    b.push(bagian(tabung(0.1, 0.14, 1.9, 7), 0x6e4a2a, { p: [GUA.x + 9.2, GUA.y + 0.9, GUA.z + 4.5] }), bagian(tabung(0.24, 0.13, 0.3, 9), 0x4a3a2c, { p: [GUA.x + 9.2, GUA.y + 1.85, GUA.z + 4.5] }));
    this.jaring(satukan(b), bahan({ roughness: 0.95, musim: 'salju' }));
    // rumpun kristal bercahaya
    const kristal = [[0x5ef2ff, 0x19bfe0], [0xd18bff, 0x8a3df0], [0x7dffb0, 0x1fc873]];
    kristal.forEach(([w, e], k) => {
      const c = [];
      for (let i = k; i < 24; i += 3) {
        const a = 1.15 + (i / 24) * 4.1;
        const r = 5.2 + ((i * 7) % 5) * 0.38;
        const h = 0.9 + ((i * 11) % 7) * 0.26;
        const o = { p: [GUA.x + Math.cos(a) * r, GUA.y + h * 0.42, GUA.z + Math.sin(a) * r], r: [Math.sin(a) * -0.3, i, Math.cos(a) * 0.3] };
        c.push(bagian(tabung(0.13, 0.22, h, 6), w, o), bagian(new THREE.ConeGeometry(0.13, 0.32, 6).translate(0, h / 2 + 0.16, 0), 0xffffff, o));
      }
      // kristal sepanjang jalan ke gua
      [[-24, -57], [-31, -68], [-20, -66]].forEach(([x, z], j) => j === k && c.push(bagian(tabung(0.14, 0.26, 1.5, 6), w, { p: [x, tinggiTanah(x, z) + 0.6, z], r: [0.2, 0, 0.15] }), bagian(tabung(0.1, 0.18, 0.9, 6), w, { p: [x + 0.4, tinggiTanah(x, z) + 0.35, z + 0.2], r: [-0.2, 0, -0.4] })));
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: e, emissiveIntensity: 1, roughness: 0.12, metalness: 0.1, flatShading: true });
      this.jaring(satukan(c), mat, { terima: false });
      this.animasi.push((t) => (mat.emissiveIntensity = 0.95 + Math.sin(t * 1.6 + k * 2) * 0.4));
      // cahayanya rebah di lantai; bila tegak, terpotong lantai dan terlihat bergaris lurus
      const s = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.kilau, color: e, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.26, polygonOffset: true, polygonOffsetFactor: -2 }));
      const a = 1.7 + k * 1.4;
      s.position.set(GUA.x + Math.cos(a) * 4.4, GUA.y + 0.07, GUA.z + Math.sin(a) * 4.4);
      this.scene.add(s);
    });
    if (this.k.lampu > 1) {
      const l = new THREE.PointLight(0x55d8ff, 40, 17, 1.7);
      l.position.set(GUA.x - 2, GUA.y + 3.4, GUA.z);
      this.scene.add(l);
    }
  }

  /** Berkas sinar matahari di sela pohon. */
  #sinarHutan() {
    const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uWaktu: waktu, cerah: this.cerah },
      vertexShader: `varying vec2 u; varying float f; varying float jarak;
        void main(){ u = uv; vec4 dasar = modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.);
          f = dasar.x; vec3 k = normalize(vec3(cameraPosition.x - dasar.x, 0., cameraPosition.z - dasar.z));
          vec3 kanan = vec3(k.z, 0., -k.x); float lebar = length(instanceMatrix[0].xyz); float tinggi = length(instanceMatrix[1].xyz);
          vec3 p = dasar.xyz + kanan * position.x * lebar + vec3(${ARAH_SURYA.x.toFixed(3)}, ${ARAH_SURYA.y.toFixed(3)}, ${ARAH_SURYA.z.toFixed(3)}) * position.y * tinggi;
          jarak = distance(cameraPosition, dasar.xyz);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: `varying vec2 u; varying float f; varying float jarak; uniform float uWaktu; uniform float cerah;
        void main(){ float a = cerah * smoothstep(0., .5, u.x) * smoothstep(1., .5, u.x) * smoothstep(0., .18, u.y) * smoothstep(1., .45, u.y);
          a *= (.16 + .06 * sin(uWaktu * .6 + f)) * smoothstep(3., 12., jarak) * smoothstep(75., 45., jarak);
          gl_FragColor = vec4(1., .93, .66, a); }`,
    });
    const titik = TANAMAN.pohon.filter((t) => zonaDi(t.x, t.z) === 'hutan').filter((_, i) => i % 7 === 0);
    const m = new THREE.InstancedMesh(g, mat, titik.length);
    titik.forEach((t, i) => {
      sementara.position.set(t.x + 2.6, t.y, t.z + 2);
      sementara.rotation.set(0, 0, 0);
      sementara.scale.set(2 + t.w * 2.4, 13, 1);
      sementara.updateMatrix();
      m.setMatrixAt(i, sementara.matrix);
    });
    m.frustumCulled = false;
    m.renderOrder = 3;
    this.scene.add(m);
  }

  /** Debu cahaya & biji bunga yang melayang di sekitar pemain. */
  #partikel() {
    const n = this.k.partikel;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) p[i] = Math.random() * 44;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uWaktu: waktu, peta: { value: this.kilau }, rapat: { value: this.dprDasar }, air: { value: 0 }, cerah: this.cerah },
      vertexShader: `uniform float uWaktu; uniform float rapat; uniform float air; varying float a;
        void main(){ vec3 pusat = modelMatrix[3].xyz; vec3 q = position;
          q.x += uWaktu * .5 + sin(uWaktu * .4 + position.y) * 1.2; q.y = q.y * .25 + sin(uWaktu * .5 + position.x) * .7; q.z += cos(uWaktu * .35 + position.x) * 1.2;
          q.y = mix(q.y, mod(position.y + uWaktu * (.7 + fract(position.x) * .8) - pusat.y, 12.) - 6., air);
          q.xz = mod(q.xz - pusat.xz, 44.) - 22.;
          vec4 v = viewMatrix * vec4(pusat + q, 1.);
          a = (.45 + .55 * sin(uWaktu * 1.4 + position.x * 9.)) * smoothstep(22., 15., length(q.xz));
          gl_PointSize = rapat * (55. + 35. * fract(position.x * 7.)) / max(1., -v.z); gl_Position = projectionMatrix * v; }`,
      fragmentShader: 'uniform sampler2D peta; uniform float cerah; uniform float air; varying float a; void main(){ gl_FragColor = vec4(mix(vec3(1., .95, .62), vec3(.7, .95, 1.), air), texture2D(peta, gl_PointCoord).a * max(a, 0.) * .8 * max(cerah, air)); }',
    });
    this.debu = new THREE.Points(g, mat);
    this.debu.frustumCulled = false;
    this.debu.position.set(MULAI.x, 3, MULAI.z);
    this.scene.add(this.debu);
  }

  buang() {
    this.pantau.disconnect();
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) m?.dispose?.();
    });
    this.renderer.dispose();
  }
}
