/** Mesin 3D: satu kanvas untuk semua planet. muat(id) membuang planet lama dan membangun yang baru; empat dunia tidak pernah ada bersamaan. */
import * as THREE from 'three';
import { bagian, satukan, waktu } from '../../../ekspedisi/src/dunia/alat.js';
import { unduhUlang } from '../../../ekspedisi/src/layar.js';
import { BAHAN, kumpulkan, rakit, tempatkan } from './bahan.js';
import { PRA, landasan, roket } from './bangunan.js';
import { hidupkan } from './hidup.js';
import { petualangan } from './petualangan.js';
import './landmark.js';
import { jam, kilau } from './alam.js';
import { BANGUNAN, MULAI, PLANET, ROKET, nomorPlanet, tempat, tinggi } from './tempat.js';
import { SUSUN } from './planet.js';

export const KUALITAS = {
  rendah: { dpr: 1, bayangan: 0, rinci: 0.45, partikel: 0.35, antialias: false, awan: 96 },
  sedang: { dpr: 1.5, bayangan: 1024, rinci: 0.8, partikel: 0.7, antialias: true, awan: 128 },
  tinggi: { dpr: 2, bayangan: 2048, rinci: 1, partikel: 1, antialias: true, awan: 176 },
};
THREE.Cache.enabled = true;
const pemuat = new THREE.TextureLoader();
const v = new THREE.Vector3();

export class Semesta {
  constructor(kanvas, tingkat = 'sedang') {
    const k = (this.k = KUALITAS[tingkat] ?? KUALITAS.sedang);
    this.tingkat = tingkat;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: kanvas, antialias: k.antialias, powerPreference: 'high-performance' }));
    this.dprDasar = Math.min(window.devicePixelRatio || 1, k.dpr);
    this.skala = 1;
    r.setPixelRatio(this.dprDasar);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = k.bayangan > 0;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0, 0.004);
    this.kamera = new THREE.PerspectiveCamera(58, 1, 0.15, 2600);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
    const s = (this.surya = new THREE.DirectionalLight(0xffffff, 3));
    if (k.bayangan) {
      s.castShadow = true;
      s.shadow.mapSize.set(k.bayangan, k.bayangan);
      const j = k.bayangan > 1500 ? 40 : 30;
      Object.assign(s.shadow.camera, { left: -j, right: j, top: j, bottom: -j, near: 5, far: 190 });
      s.shadow.bias = -0.0005;
      s.shadow.normalBias = 0.05;
    }
    this.scene.add(this.hemi, s, s.target);
    this.arahSurya = new THREE.Vector3(0.5, 0.8, 0.3).normalize();
    this.ukur();
    this.pantau = new ResizeObserver(() => this.ukur());
    this.pantau.observe(kanvas.parentElement);
  }

  ukur() {
    const el = this.renderer.domElement.parentElement;
    const [l, t] = [Math.max(1, el.clientWidth), Math.max(1, el.clientHeight)];
    this.renderer.setSize(l, t, false);
    this.kamera.aspect = l / t;
    this.kamera.fov = l / t > 1.9 ? 53 : 58;
    this.kamera.updateProjectionMatrix();
  }

  /** Gambar permukaan dari public/tekstur. Yang dipakai semua planet (logam) disimpan; lainnya dibuang bersama planetnya. */
  async #tekstur(nama, { warna = false, ulang = true } = {}) {
    const t = await unduhUlang(() => pemuat.loadAsync(`${import.meta.env.BASE_URL}tekstur/${nama}.webp`), () => this.sinyalLemah?.());
    if (warna) t.colorSpace = THREE.SRGBColorSpace;
    if (ulang) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = nama === 'cincin' ? 16 : this.k.dpr > 1 ? 4 : 2;
    return t;
  }

  /** Buang planet lama, bangun planet `id`. */
  async muat(id) {
    const s = SUSUN[id];
    const nama = Object.entries(s.tekstur);
    const gambar = Object.fromEntries(await Promise.all(nama.map(async ([k, n]) => [k, await this.#tekstur(n, { warna: /^(warna|langit|bola|cincin|logam)$/.test(k), ulang: !/^(bola|cincin)$/.test(k) })])));
    this.lepas();
    this.id = id;
    this.ke = nomorPlanet(id);
    const K = (this.K = { id, scene: new THREE.Group(), langit: new THREE.Group(), animasi: [], k: this.k, renderer: this.renderer, tek: gambar, semesta: this });
    K.langit.scale.setScalar(1.7); // benda langit selalu lebih jauh daripada gunung terjauh
    K.scene.add(K.langit);
    this.renderer.toneMappingExposure = s.cahaya.pajanan;
    const c = s.cahaya;
    this.arahSurya.set(...c.arah).normalize();
    this.surya.color.set(c.surya);
    this.surya.intensity = c.kuat;
    this.hemi.color.set(c.langit);
    this.hemi.groundColor.set(c.tanah);
    this.hemi.intensity = c.kuatLangit;
    this.scene.fog.color.set(c.kabut);
    this.scene.fog.density = c.tebalKabut;
    this.scene.background = new THREE.Color(c.latar ?? c.kabut);
    BAHAN.pijar.fog = true;
    s.bangun(K, this.arahSurya);
    this.#bangunan(K);
    this.#sampel(K);
    hidupkan(K);
    petualangan(K);
    this.scene.environment = K.pantul?.texture ?? null;
    this.scene.add(K.scene);
    this.siapTerbang(false);
    return K;
  }

  /** Bangunan, landasan, dan roket. Semua bangunan digabung: beberapa kali gambar saja. */
  #bangunan(K) {
    const h = (x, z) => tinggi(K.id, x, z);
    // digabung per tempat supaya yang di luar pandangan tidak ikut digambar
    const kelompok = new Map([[-1, []]]);
    for (const b of BANGUNAN[K.id]) {
      const l = b.lokasi ?? (K.id === 'jupiter' && Math.hypot(b.x, b.z + 8) > 40 ? 100 + Math.floor((Math.atan2(b.x, b.z) + Math.PI) / 1.6) : -1);
      if (!kelompok.has(l)) kelompok.set(l, []);
      kelompok.get(l).push(tempatkan(PRA[b.j](K.id), b.x, h(b.x, b.z) - 0.04, b.z, b.a ?? Math.atan2(MULAI.x - b.x, MULAI.z - b.z), b.s ?? 1));
    }
    const y = h(ROKET.x, ROKET.z);
    kelompok.get(-1).push(tempatkan(landasan(), ROKET.x, y, ROKET.z));
    for (const l of kelompok.values()) K.scene.add(rakit(kumpulkan(l)));
    const r = (K.roket = new THREE.Group());
    r.add(rakit(roket()));
    r.position.set(ROKET.x, y + 0.28, ROKET.z);
    r.userData.y = r.position.y;
    // semburan api: dua kerucut bercahaya yang bergetar
    const api = (K.api = new THREE.Group());
    for (const [r1, p, w] of [[0.85, 6.5, 0xff8a2a], [0.45, 4, 0xfff0c0]]) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(r1, p, 18, 1, true).rotateX(Math.PI).translate(0, -p / 2 + 0.8, 0), new THREE.MeshBasicMaterial({ color: w, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
      api.add(m);
    }
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: kilau(), color: 0xffa040, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    g.scale.setScalar(11);
    api.add(g);
    api.visible = false;
    r.add(api);
    K.scene.add(r);
    // portal: cincin dan pilar cahaya yang menyala setelah misi planet ini selesai
    const portal = (K.portal = new THREE.Group());
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { t: jam, w: { value: new THREE.Color(0x35f0a0) } },
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 u; uniform float t; uniform vec3 w; void main(){ float a = pow(1. - u.y, 2.2); float s = .45 + .55 * smoothstep(.55, 1., sin(u.x * 75.4 + u.y * 9. - t * 2.)); s += smoothstep(.9, 1., sin(u.y * 26. - t * 4.)) * .8; gl_FragColor = vec4(w * a * s * .62, 1.); }',
    });
    portal.add(new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 34, 48, 1, true).translate(0, 17, 0), mat));
    const cincin = new THREE.Mesh(satukan([bagian(new THREE.TorusGeometry(5.6, 0.12, 8, 64), 0x5dffb8, { r: [Math.PI / 2, 0, 0] })]), BAHAN.pijar);
    portal.add(cincin);
    portal.position.set(ROKET.x, y + 0.35, ROKET.z);
    K.scene.add(portal);
    K.animasi.push((t) => {
      cincin.position.y = 0.3 + (Math.sin(t * 1.4) + 1) * 1.1;
      if (!api.visible) return;
      api.scale.set(1 + Math.sin(t * 61) * 0.09, (K.dorong ?? 1) * (1 + Math.sin(t * 47) * 0.12), 1 + Math.cos(t * 53) * 0.09);
    });
  }
  siapTerbang(ya) {
    this.K.portal.visible = ya;
  }
  /** Kristal tersembunyi untuk dikumpulkan. */
  #sampel(K) {
    const T = tempat(K.id).sampel;
    this.sampel ??= {};
    const dapat = (this.sampel[K.id] ??= new Set());
    const m = new THREE.InstancedMesh(satukan([bagian(new THREE.OctahedronGeometry(0.3), 0xffffff, { s: [0.7, 1.35, 0.7] })]), new THREE.MeshStandardMaterial({ vertexColors: true, color: PLANET[this.ke].id === 'saturnus' ? 0xffb0f0 : 0x7ff5ff, emissive: PLANET[this.ke].id === 'saturnus' ? 0xc040a0 : 0x18a8d8, emissiveIntensity: 1.1, metalness: 0.2, roughness: 0.1 }), T.length);
    m.frustumCulled = false;
    const o = new THREE.Object3D();
    K.animasi.push((t) => {
      T.forEach((p, i) => {
        o.position.set(p.x, p.y + 0.95 + Math.sin(t * 2 + i) * 0.12, p.z);
        o.rotation.y = t + i;
        o.scale.setScalar(dapat.has(i) ? 0.0001 : 1);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    });
    K.scene.add(m);
  }

  lepas() {
    const K = this.K;
    if (!K) return;
    this.scene.remove(K.scene);
    this.scene.environment = null;
    K.scene.traverse((o) => {
      o.geometry?.dispose();
      o.dispose?.(); // InstancedMesh
      for (const m of [o.material].flat()) if (m && !m.userData.tetap) m.dispose();
    });
    for (const t of Object.values(K.tek)) t.dispose();
    K.pantul?.dispose();
    this.renderer.renderLists.dispose();
    this.K = null;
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
    dt = Math.max(0, dt); // bingkai pertama bisa bertanda waktu lebih awal
    jam.value += dt;
    waktu.value = jam.value;
    this.#jagaLancar(dt);
    if (!this.K) return;
    for (const f of this.K.animasi) f(jam.value, dt);
    if (fokus) {
      const g = 1.5; // digeser per kotak supaya tepi bayangan tidak bergetar
      this.surya.target.position.set(Math.round(fokus.x / g) * g, fokus.y, Math.round(fokus.z / g) * g);
      this.surya.position.copy(this.surya.target.position).addScaledVector(this.arahSurya, 90);
    }
    this.K.langit.position.copy(this.kamera.getWorldPosition(v));
    this.renderer.render(this.scene, this.kamera);
  }
  buang() {
    this.pantau.disconnect();
    this.lepas();
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      o.dispose?.();
      for (const m of [o.material].flat()) m?.dispose?.();
    });
    this.renderer.dispose();
  }
}
