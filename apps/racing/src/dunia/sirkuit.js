/** Mesin dunia balap: memuat satu arena, menggambar, dan membuang arena sebelumnya dari memori HP. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { TEPI } from '../balap/fisika.js';
import { ARENA } from './arena.js';
import { BAHAN, angin, b, gabung, jam, kotak, tabung } from './bahan.js';
import { buatCuaca } from './cuaca.js';
import { Efek, garisCepat } from './efek.js';
import { gerbangStart, hiasi } from './hias.js';
import { Medan, buatCairan, buatJalan, buatPagar, pita } from './jalan.js';
import { buatBan, buatPintas } from './pintas3d.js';
import { Rintangan3D } from './rintangan3d.js';
import { bendaLangit, kubah, pantulan } from './langit.js';
import { Lintasan } from './lintasan.js';
import { mutu, siapkanTekstur } from './tekstur.js';
import { majukanGelembung } from './pembalap3d.js';

export const KUALITAS = {
  rendah: { nama: 'Rendah', dpr: 1, bayangan: 0, rinci: 0.4, partikel: 0.35, antialias: false, kartJauh: 0, bulu: 0, tekstur: 256 },
  sedang: { nama: 'Sedang', dpr: 1.4, bayangan: 1024, rinci: 0.72, partikel: 0.65, antialias: true, kartJauh: 18, bulu: 5, tekstur: 512 },
  tinggi: { nama: 'Tinggi', dpr: 2, bayangan: 2048, rinci: 1, partikel: 1, antialias: true, kartJauh: 34, bulu: 10, tekstur: 512 },
  ultra: { nama: 'Ultra', dpr: 2.5, bayangan: 2048, rinci: 1.25, partikel: 1.3, antialias: true, kartJauh: 60, pendar: true, bulu: 16, tekstur: 512 },
};
const { sin, cos, min, max } = Math;
const DEBU = { pasir: 1, es: 1 };
const jeda = () => new Promise((r) => setTimeout(r));

export class Sirkuit {
  constructor(kanvas, tingkat = 'sedang') {
    const k = (this.k = KUALITAS[tingkat] ?? KUALITAS.sedang);
    this.tingkat = tingkat;
    mutu.ringan = k.rinci < 0.5;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: kanvas, antialias: k.antialias && !k.pendar, powerPreference: 'high-performance' }));
    this.dprDasar = min(window.devicePixelRatio || 1, k.dpr);
    this.skala = 1;
    r.setPixelRatio(this.dprDasar);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = k.bayangan > 0;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0, 0.004);
    this.kamera = new THREE.PerspectiveCamera(62, 1.8, 0.2, 3200);
    this.hemi = new THREE.HemisphereLight();
    const s = (this.surya = new THREE.DirectionalLight());
    if (k.bayangan) {
      s.castShadow = true;
      s.shadow.mapSize.set(k.bayangan, k.bayangan);
      const j = 42;
      Object.assign(s.shadow.camera, { left: -j, right: j, top: j, bottom: -j, near: 1, far: 240 });
      s.shadow.bias = -0.0004;
      s.shadow.normalBias = 0.06;
    }
    this.garis = garisCepat();
    this.scene.add(this.hemi, s, s.target, this.kamera, this.garis);
    this.efek = new Efek(this.scene, k.partikel);
    this.tetap = new Set(this.scene.children);
    this.pantau = new ResizeObserver(() => this.ukur());
    this.pantau.observe(kanvas.parentElement);
    if (k.pendar) {
      this.susun = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
      this.pendar = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.34, 0.5, 0.92);
      this.susun.addPass(new RenderPass(this.scene, this.kamera));
      this.susun.addPass(this.pendar);
      this.susun.addPass(new OutputPass());
    }
    this.ukur();
    this.t0 = {};
    this.laju = new THREE.Vector3();
    this.goyang = 0;
  }
  ukur() {
    const p = this.renderer.domElement.parentElement;
    const [l, t] = [p.clientWidth || 2, p.clientHeight || 2];
    this.renderer.setSize(l, t, false);
    this.susun?.setPixelRatio(this.renderer.getPixelRatio());
    this.susun?.setSize(l, t);
    this.kamera.aspect = l / t;
    this.kamera.updateProjectionMatrix();
    this.garis.material.uniforms.rasio.value = l / t;
    this.tinggi = t * this.renderer.getPixelRatio();
  }

  async muat(id, maju = () => {}) {
    this.lepas();
    const a = ARENA[id];
    const giliran = (this.giliran = (this.giliran ?? 0) + 1);
    const batal = () => giliran !== this.giliran;
    const { scene, k } = this;
    await siapkanTekstur(k.tekstur);
    if (batal()) return;
    const L = new Lintasan(a);
    const K = { id, a, L, scene, k, rinci: k.rinci, animasi: [], M: new Medan(L, a) };
    // langit, cahaya, kabut
    const sr = (this.arahSurya = new THREE.Vector3(...a.langit.surya).normalize());
    scene.fog.color.set(a.kabut[0]);
    scene.fog.density = a.kabut[1];
    this.renderer.toneMappingExposure = a.pajanan;
    this.surya.color.set(a.langit.cahaya);
    this.surya.intensity = a.langit.kuat;
    [this.hemi.color, this.hemi.groundColor].forEach((c, i) => c.set(a.hemi[i]));
    this.hemi.intensity = a.hemi[2] * 0.75;
    K.pantul = pantulan(this.renderer, a).target;
    scene.environment = K.pantul.texture;
    scene.environmentIntensity = a.malam ? 0.95 : 0.7;
    K.langit = kubah(a);
    K.langit.renderOrder = 2;
    scene.add(K.langit);
    maju(0.15);
    await jeda();
    if (batal()) return K.pantul.dispose();
    this.K = K;
    // jalan dan medan
    const jalan = buatJalan(L, a, k.rinci);
    scene.add(jalan, buatPagar(L, a, k.rinci), buatBan(L, k.rinci), buatPintas(K, jalan.material));
    K.rintang = new Rintangan3D(K, this.efek);
    if (a.alam === 'tanah') scene.add(K.M.bangun(k.rinci));
    const cair = buatCairan(a, K.M);
    if (cair) scene.add(cair);
    this.#bendaJalan(K);
    scene.add(gerbangStart(L, a));
    maju(0.45);
    await jeda();
    if (batal()) return;
    hiasi(K);
    maju(0.75);
    await jeda();
    if (batal()) return;
    if (a.cuaca) scene.add((K.cuaca = buatCuaca(a.cuaca, k.partikel)));
    angin.value = a.cuaca?.jenis === 'daun' ? 1.8 : a.cuaca?.jenis === 'salju' || a.cuaca?.petir ? 1.6 : 1;
    if (a.cuaca?.petir) this.#siapkanPetir(K);
    K.benda = await bendaLangit(a, sr).catch(() => new THREE.Group()); // gambar planet gagal diunduh: arena tetap bisa dimainkan
    if (batal()) return;
    scene.add(K.benda);
    if (a.malam && k.bayangan) {
      const l = (K.lampu = new THREE.SpotLight('#fff0cf', 260, 60, 0.62, 0.7, 1.4));
      scene.add(l, l.target);
    }
    scene.traverse((o) => {
      if (!this.tetap.has(o) && !o.userData.gerak && o.matrixAutoUpdate && !o.isLight) o.updateMatrix();
    });
    this.kam = null;
    await this.#kompilasi(batal);
    if (batal()) return;
    maju(1);
    return K;
  }

  /**
   * Siapkan semua bahan sebelum tirai dibuka. Tidak memakai renderer.compileAsync: bila sebuah bahan dibuang selagi ditunggu
   * (papan nama teman yang keluar), janjinya tidak pernah selesai dan siswa macet di layar pemuatan.
   */
  async #kompilasi(batal) {
    try {
      const { renderer: r } = this;
      const bahan = [...r.compile(this.scene, this.kamera)];
      const siap = (m) => r.properties.get(m).currentProgram?.isReady() ?? true;
      for (const t = performance.now(); !batal() && performance.now() - t < 10_000 && !bahan.every(siap); ) await new Promise((ok) => setTimeout(ok, 20));
    } catch (e) {
      console.warn('kompilasi', e); // dikompilasi saat pertama digambar
    }
  }

  /** Tanjakan lompat, papan pendorong, dan tiang jembatan. */
  #bendaJalan({ L, a, scene }) {
    const PANAH = (w1, w2, pijar) => {
      const m = new THREE.ShaderMaterial({
        fog: true, side: THREE.DoubleSide, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), jam, w1: { value: new THREE.Color(w1) }, w2: { value: new THREE.Color(w2) }, p: { value: pijar } },
        vertexShader: '#include <fog_pars_vertex>\nvarying vec2 v; void main(){ v = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
        fragmentShader: `#include <fog_pars_fragment>
          varying vec2 v; uniform float jam, p; uniform vec3 w1, w2; void main(){ float s = fract(v.y * .62 - abs(v.x) * .55 - jam * 2.2); float k = smoothstep(.0, .06, s) * smoothstep(.5, .44, s); float t = smoothstep(2.1, 2.3, abs(v.x)); vec3 c = mix(w1, w2, k) * mix(1., p, max(k, t)); gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      });
      m.uniforms.jam = jam;
      return m;
    };
    const dorong = PANAH('#0b3a66', '#35e8ff', 1.7);
    const lompat = PANAH('#8a2a06', '#ffb21a', 1.5);
    for (const { d, l, lebar } of L.benda.dorong) scene.add(new THREE.Mesh(pita(L, [[l + lebar, 0.09], [l, 0.12], [l - lebar, 0.09]], { dari: d - 2.6, sampai: d + 2.6, langkah: 0.8 }), dorong));
    for (const { d, l, lebar } of L.benda.lompat) {
      const n = 9;
      const p = [];
      const u = [];
      const i = [];
      for (let j = 0; j <= n; j++) {
        const h = 1.15 * (j / n) ** 1.6 + 0.06;
        for (const [x, y] of [[lebar, -0.3], [lebar, h], [-lebar, h], [-lebar, -0.3]]) {
          const q = L.titik(d - 6 + (6 * j) / n, l + x, y);
          p.push(q.x, q.y, q.z);
          u.push(x, j * 0.66);
        }
        if (j) for (let k = 0; k < 3; k++) i.push((j - 1) * 4 + k, j * 4 + k, j * 4 + k + 1, (j - 1) * 4 + k, j * 4 + k + 1, (j - 1) * 4 + k + 1);
      }
      i.push(n * 4, n * 4 + 1, n * 4 + 2, n * 4, n * 4 + 2, n * 4 + 3);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      g.setIndex(i);
      scene.add(new THREE.Mesh(g, lompat));
    }
    const w = { hutan: '#5c4632', sawah: '#8a6238', rawa: '#4a3828', gunung: '#3a2f30' }[a.id] ?? '#8a7460';
    const bagian = [];
    for (const [f0, f1, dalam] of a.jembatan ?? [])
      for (let d = f0 * L.panjang; d < f1 * L.panjang; d += 7) {
        const q = L.titik(d);
        for (const s of [-1, 1]) {
          const t = L.titik(d, s * (TEPI - 1));
          bagian.push(b(tabung(0.45, 0.6, dalam + 6, 8), w, 'kayu', { p: [t.x, t.y - dalam / 2 - 3.6, t.z] }));
        }
        bagian.push(b(kotak(TEPI * 2, 0.7, 0.7), w, 'kayu', { p: [q.x, q.y - 2.7, q.z], r: [0, q.a, 0] }));
      }
    if (bagian.length) scene.add(new THREE.Mesh(gabung(bagian), BAHAN.serba));
  }

  /** Kilat lembut: paling sering sekali dalam 6 detik, tidak berkedip cepat. */
  #siapkanPetir(K) {
    const g = new THREE.BufferGeometry();
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#dfeaff', fog: false, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    m.visible = false;
    m.frustumCulled = false;
    this.scene.add(m);
    let nanti = 4;
    let sisa = 0;
    const dasar = this.hemi.intensity;
    K.animasi.push((t, dt) => {
      nanti -= dt;
      if (nanti <= 0) {
        nanti = 6.5 + Math.random() * 7;
        sisa = 0.5;
        const a = Math.atan2(this.kamera.matrixWorld.elements[8] * -1, this.kamera.matrixWorld.elements[10] * -1) + (Math.random() - 0.5) * 1.1;
        const [x, z] = [this.kamera.position.x + sin(a) * 420, this.kamera.position.z + cos(a) * 420];
        const p = [];
        let [gx, y] = [0, 260];
        while (y > 0) {
          const [nx, ny] = [gx + (Math.random() - 0.5) * 40, y - 18 - Math.random() * 18];
          const l = 2.4 * (y / 260) + 0.5;
          const di = (q, h) => [x + cos(a) * q, h, z - sin(a) * q];
          p.push(...di(gx - l, y), ...di(gx + l, y), ...di(nx + l, ny), ...di(gx - l, y), ...di(nx + l, ny), ...di(nx - l, ny));
          [gx, y] = [nx, ny];
        }
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        this.saatPetir?.();
      }
      sisa = max(0, sisa - dt);
      const f = (sisa / 0.5) ** 1.6;
      m.visible = sisa > 0.12;
      m.material.opacity = f;
      this.hemi.intensity = dasar * (1 + f * 1.8);
    });
  }

  /** Letakkan kart pada koordinat lintasan. */
  letakkan(kart, { d, l, h = 0, psi = 0 }) {
    const { L } = this.K;
    const t = L.titik(d, l, h + this.naik(d, l), this.t0);
    const o = kart.obj;
    o.position.set(t.x, t.y, t.z);
    o.rotation.set(-L.tanjak(d) * (h > 0 ? 0.3 : 1) - (this.naik(d, l) > 0.1 ? 0.2 : 0), t.a - psi, t.miring);
    return t;
  }
  /** Tinggi tambahan saat berada di atas tanjakan lompat. */
  naik(d, l) {
    const { L } = this.K;
    for (const r of L.benda.lompat) {
      const s = (((r.d - d) % L.panjang) + L.panjang) % L.panjang;
      if (s < 6 && Math.abs(l - r.l) < r.lebar) return 1.15 * (1 - s / 6) ** 1.6;
    }
    return 0;
  }
  /** Kamera mengikuti kart. o = { turbo, jauh, balik, guncang, dt } */
  ikuti({ d, l, h = 0, psi = 0, v = 0, turbo = 0 }, dt, { mode = 'kejar', t = 0 } = {}) {
    const { L } = this.K;
    const kam = this.kamera;
    if (mode === 'pamer') {
      const q = L.titik(d, l, 0);
      const s = q.a + 0.55 + t * 0.35;
      kam.position.set(q.x + sin(s) * 6.6, q.y + 2.7, q.z + cos(s) * 6.6);
      kam.lookAt(q.x, q.y + 1, q.z);
      this.kam = null;
      return;
    }
    if (mode === 'terbang') {
      const p = L.titik(d, 0, 0);
      const [px, py, pz, pa] = [p.x, p.y, p.z, p.a];
      this.dKamera = d;
      kam.position.set(px - cos(pa) * 7, py + 10 + sin(t * 0.3) * 3, pz + sin(pa) * 7);
      const q = L.titik(d + 34, 0, 1);
      kam.lookAt(q.x, q.y, q.z);
      this.kam = null;
      return;
    }
    const K = (this.kam ??= { l, h: 0, psi: 0, jarak: 6.4, fov: 62, baru: true });
    const lunak = (x, y, c) => x + (y - x) * min(1, dt * c);
    K.l = lunak(K.l, l, 7);
    K.h = lunak(K.h, h + this.naik(d, l), 8);
    K.psi += Math.atan2(sin(psi - K.psi), cos(psi - K.psi)) * min(1, dt * 5);
    this.dKamera = d;
    K.jarak = lunak(K.jarak, 6.1 + min(1, max(0, v) / 36) * 0.9 + (turbo > 0 ? 0.9 : 0), 3);
    K.fov = lunak(K.fov, 60 + min(1, v / 36) * 5 + (turbo > 0 ? 9 : 0), 4);
    // saat kart berbalik, kamera berputar ke belakang punggungnya
    const balik = 1 - cos(K.psi) > 0.35 ? min(1, (0.65 - cos(K.psi)) * 1.6) : 0;
    const p = L.titik(d - K.jarak * (1 - balik + balik * cos(K.psi)), K.l * 0.93 - sin(K.psi) * K.jarak * (0.55 + balik * 0.45), 3.05 + K.h * 0.75);
    kam.position.set(p.x, p.y, p.z);
    const q = L.titik(d + 8 * (1 - balik + balik * cos(K.psi)), K.l * 0.86 + sin(K.psi) * (4 + balik * 4), 1.15 + K.h * 0.6);
    this.goyang = max(0, this.goyang - dt * 1.8);
    const g = this.goyang ** 2 * 0.35;
    kam.position.x += sin(jam.value * 71) * g;
    kam.position.y += sin(jam.value * 83) * g;
    kam.up.set(0, 1, 0);
    kam.lookAt(q.x, q.y, q.z);
    kam.rotateZ(-K.psi * 0.07 - q.miring * 0.35);
    if (Math.abs(kam.fov - K.fov) > 0.05) (kam.fov = K.fov), kam.updateProjectionMatrix();
    if (this.K.lampu) {
      const f = L.titik(d + 1, l, 1.2);
      this.K.lampu.position.set(f.x, f.y, f.z);
      const e = L.titik(d + 18, l + sin(psi) * 12, 0);
      this.K.lampu.target.position.set(e.x, e.y, e.z);
    }
  }

  #jagaLancar(dt) {
    this.bingkai = (this.bingkai ?? 0) + 1;
    this.lama = (this.lama ?? 0) + dt;
    if (this.lama < 2) return;
    this.fps = this.bingkai / this.lama;
    this.bingkai = this.lama = 0;
    // resolusi sudah paling kecil tetapi masih tersendat 6 detik: bayangan dimatikan
    this.sendat = this.skala <= 0.5 && this.fps < 28 ? (this.sendat ?? 0) + 1 : 0;
    if (this.sendat >= 3 && !this.berat) {
      this.berat = true;
      this.surya.castShadow = false;
      this.saatBerat?.();
    }
    const s = this.fps < 44 ? max(0.5, this.skala - 0.12) : this.fps > 57 ? min(1, this.skala + 0.06) : this.skala;
    if (s !== this.skala) {
      this.skala = s;
      this.renderer.setPixelRatio(this.dprDasar * s);
      this.ukur();
    }
  }
  gambar(dt, fokus, { cepat = 0, laju } = {}) {
    dt = max(0, dt);
    jam.value += dt;
    this.#jagaLancar(dt);
    if (!this.K) return;
    const { K, kamera, surya } = this;
    for (const f of K.animasi) f(jam.value, dt);
    K.benda?.userData.gerak?.(jam.value);
    K.rintang.gerak(this.T ?? jam.value, this.dKamera ?? 0, dt);
    majukanGelembung(jam.value);
    if (fokus) {
      const g = 2;
      const depan = kamera.getWorldDirection(this.laju);
      surya.target.position.set(Math.round((fokus.x + depan.x * 22) / g) * g, fokus.y, Math.round((fokus.z + depan.z * 22) / g) * g);
      surya.position.copy(surya.target.position).addScaledVector(this.arahSurya, 110);
    }
    K.langit.position.copy(kamera.position);
    K.benda?.position.set(kamera.position.x * 0.9, 0, kamera.position.z * 0.9);
    if (K.a.langit.benda === 'inti') K.benda?.position.set(0, 0, 0);
    this.laju.set(0, 0, 0);
    if (laju) this.laju.set(sin(laju.a) * laju.v, 0, cos(laju.a) * laju.v);
    K.cuaca?.userData.langkah(kamera, this.laju, this.tinggi);
    this.efek.langkah(dt, this.tinggi / (2 * Math.tan((kamera.fov * Math.PI) / 360)));
    const u = this.garis.material.uniforms;
    u.kuat.value += (cepat - u.kuat.value) * min(1, dt * 7);
    u.jam.value = jam.value;
    this.garis.visible = u.kuat.value > 0.03;
    if (this.susun) this.susun.render(dt);
    else this.renderer.render(this.scene, kamera);
  }

  lepas() {
    this.giliran = (this.giliran ?? 0) + 1;
    const K = this.K;
    this.K = null;
    this.efek.bersih();
    K?.pantul?.dispose();
    const mati = new Set();
    for (const o of [...this.scene.children]) {
      if (this.tetap.has(o) || o.userData.kart) continue;
      this.scene.remove(o);
      o.traverse((x) => {
        if (x.isInstancedMesh) x.dispose();
        for (const y of [x.geometry, ...[x.material].flat()]) if (y && !y.userData?.tetap) mati.add(y);
      });
    }
    for (const y of mati) {
      if (y.isMaterial) for (const v of [...Object.values(y), ...Object.values(y.uniforms ?? {}).map((q) => q.value)]) if (v?.isTexture) v.dispose();
      y.dispose();
    }
  }
  buang() {
    this.pantau.disconnect();
    this.lepas();
    this.susun?.dispose();
    this.renderer.dispose();
  }
}
export const berdebu = (a) => (DEBU[a.jalan.pola] ? a.jalan.bahu : null);
