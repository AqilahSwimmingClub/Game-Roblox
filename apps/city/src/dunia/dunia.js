/** Mesin dunia terbuka: satu pulau besar tanpa layar muat antar-zona; sektor dimuat dan dibuang sambil jalan. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { jam } from '../../../racing/src/dunia/bahan.js';
import { Efek, garisCepat } from '../../../racing/src/dunia/efek.js';
import { mutu, siapkanTekstur } from '../../../racing/src/dunia/tekstur.js';
import { SEKTOR, SX, SZ, TENGARA, isiPulau } from '../peta/isi.js';
import { X0, Z0 } from '../peta/zona.js';
import { Hari, uNyala } from './hari.js';
import { Isi3D, Rumput } from './isi3d.js';
import { bahanTanah, buatJalan, buatLaut, petaSektor, tanahJauh, tanahSektor } from './tanah.js';
import { buatTengara } from './tengara.js';

/** tanah = jarak sektor tanah rinci, benda = jarak dasar benda kecil (m), kabut = pengali tebal kabut. */
export const KUALITAS = {
  rendah: { nama: 'Rendah', dpr: 1, bayangan: 0, rinci: 0.4, partikel: 0.3, antialias: false, tanah: [170, 330, 480], benda: 115, kabut: 1.75, pandang: 1700, dekat: 0, tekstur: 256 },
  sedang: { nama: 'Sedang', dpr: 1.4, bayangan: 1024, rinci: 0.72, partikel: 0.6, antialias: true, tanah: [230, 460, 700], benda: 170, kabut: 1.25, pandang: 2400, dekat: 3, tekstur: 512 },
  tinggi: { nama: 'Tinggi', dpr: 2, bayangan: 2048, rinci: 1, partikel: 1, antialias: true, tanah: [330, 640, 950], benda: 240, kabut: 1, pandang: 3200, dekat: 6, tekstur: 512 },
  ultra: { nama: 'Ultra', dpr: 2.5, bayangan: 2048, rinci: 1.25, partikel: 1.3, antialias: true, tanah: [450, 850, 1300], benda: 330, kabut: 0.85, pandang: 4200, dekat: 12, pendar: true, tekstur: 512 },
};
const { hypot, min, max, floor, round } = Math;
const jeda = () => new Promise((r) => setTimeout(r));

export class Dunia {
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
    this.scene.fog = new THREE.FogExp2('#c6e2f2', 0.0009);
    this.scene.environmentIntensity = 0.6;
    this.kamera = new THREE.PerspectiveCamera(62, 1.8, 0.35, k.pandang);
    this.hemi = new THREE.HemisphereLight();
    const s = (this.surya = new THREE.DirectionalLight());
    if (k.bayangan) {
      s.castShadow = true;
      s.shadow.mapSize.set(k.bayangan, k.bayangan);
      const j = (this.jBayang = 58);
      Object.assign(s.shadow.camera, { left: -j, right: j, top: j, bottom: -j, near: 1, far: 420 });
      s.shadow.bias = -0.0005;
      s.shadow.normalBias = 0.09;
    }
    this.garis = garisCepat();
    this.scene.add(this.hemi, s, s.target, this.kamera, this.garis);
    this.efek = new Efek(this.scene, k.partikel);
    this.laju = new THREE.Vector3();
    this.sektor = new Map();
    this.pantau = new ResizeObserver(() => this.ukur());
    this.pantau.observe(kanvas.parentElement);
    if (k.pendar) {
      this.susun = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
      this.susun.addPass(new RenderPass(this.scene, this.kamera));
      this.susun.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.5, 0.94));
      this.susun.addPass(new OutputPass());
    }
    this.ukur();
  }
  ukur() {
    const p = this.renderer.domElement.parentElement;
    if (!p) return;
    const [l, t] = [p.clientWidth || 2, p.clientHeight || 2];
    this.renderer.setSize(l, t, false);
    this.susun?.setPixelRatio(this.renderer.getPixelRatio());
    this.susun?.setSize(l, t);
    this.kamera.aspect = l / t;
    this.kamera.updateProjectionMatrix();
    this.garis.material.uniforms.rasio.value = l / t;
    this.tinggi = t * this.renderer.getPixelRatio();
  }
  /** Bangun dunia bertahap; maju(0–1) untuk bilah muat. */
  async siapkan(di, maju = () => {}) {
    const { k, scene } = this;
    maju(0.05);
    await siapkanTekstur(k.tekstur);
    await jeda();
    this.isi = isiPulau();
    maju(0.3);
    await jeda();
    if (this.mati) return;
    const { peta } = this.isi;
    this.bahanTanah = bahanTanah();
    this.jauhTanah = new THREE.Mesh(tanahJauh(peta), bahanTanah(true));
    this.laut = buatLaut(peta);
    petaSektor.image.data.fill(0);
    scene.add(this.jauhTanah, this.laut);
    maju(0.42);
    await jeda();
    if (this.mati) return;
    this.jalan = buatJalan(peta);
    scene.add(this.jalan);
    maju(0.55);
    await jeda();
    if (this.mati) return;
    this.tengara = buatTengara(TENGARA, peta, uNyala, k.bayangan > 0);
    scene.add(this.tengara.grup);
    maju(0.7);
    await jeda();
    if (this.mati) return;
    this.benda = new Isi3D(this.isi, k);
    scene.add(this.benda.obj);
    if (k.rinci > 0.5) scene.add((this.rumput = new Rumput(this.isi, k)).obj);
    this.hari = new Hari(this);
    maju(0.8);
    await jeda();
    this.pindah(di);
    maju(0.92);
  }
  /** Muat seketika semua sektor di sekitar satu titik (mulai main, bus kilat). */
  pindah({ x, z }) {
    for (let i = 0; i < 60 && this.#sektorTanah(x, z); i++);
    this.kamera.updateMatrixWorld();
    this.benda.langkah(x, z, this.kamera, true);
  }
  #sektorTanah(x, z) {
    const { k, sektor } = this;
    let pilih = null;
    let jd = 1e9;
    const [ci, cj] = [floor((x - X0) / SEKTOR), floor((z - Z0) / SEKTOR)];
    const R = Math.ceil(k.tanah[2] / SEKTOR) + 1;
    for (let j = max(0, cj - R); j <= min(SZ - 1, cj + R); j++)
      for (let i = max(0, ci - R); i <= min(SX - 1, ci + R); i++) {
        const [tx, tz] = [(i + 0.5) * SEKTOR + X0, (j + 0.5) * SEKTOR + Z0];
        const d = max(0, hypot(tx - x, tz - z) - SEKTOR * 0.5);
        const n = i + j * SX;
        const kini = sektor.get(n);
        const beri = kini ? 40 : 0; // supaya tidak bolak-balik di batas jarak
        const mutuT = d < k.tanah[0] + (kini?.l === 1 ? beri : 0) ? 1 : d < k.tanah[1] + (kini?.l <= 2 ? beri : 0) ? 2 : d < k.tanah[2] + beri ? 4 : 0;
        if ((kini?.l ?? 0) === mutuT) continue;
        if (!mutuT) this.#buangSektor(n);
        else if (d < jd) (jd = d), (pilih = [n, i, j, mutuT]);
      }
    for (const n of sektor.keys()) if (Math.abs((n % SX) - ci) > R || Math.abs(((n / SX) | 0) - cj) > R) this.#buangSektor(n);
    if (!pilih) return false;
    const [n, i, j, l] = pilih;
    const m = new THREE.Mesh(tanahSektor(this.isi.peta, i, j, l), this.bahanTanah);
    m.receiveShadow = k.bayangan > 0;
    this.#buangSektor(n, true);
    this.scene.add(m);
    sektor.set(n, { m, l });
    petaSektor.image.data[n * 4] = 255;
    petaSektor.needsUpdate = true;
    return true;
  }
  #buangSektor(n, ganti = false) {
    const s = this.sektor.get(n);
    if (!s) return;
    this.scene.remove(s.m);
    s.m.geometry.dispose();
    this.sektor.delete(n);
    if (!ganti) (petaSektor.image.data[n * 4] = 0), (petaSektor.needsUpdate = true);
  }
  async panaskan() {
    const { renderer: r, scene, kamera } = this;
    await r.compileAsync?.(scene, kamera).catch(() => {});
  }
  #jagaLancar(dt) {
    if (document.hidden || dt > 0.4) return;
    this.waktu = (this.waktu ?? 0) + dt;
    this.bingkai = (this.bingkai ?? 0) + 1;
    if (this.waktu < 2) return;
    this.fps = this.bingkai / this.waktu;
    this.waktu = this.bingkai = 0;
    if (this.fps < 26 && this.skala <= 0.62 && !this.berat) {
      this.lambat = (this.lambat ?? 0) + 1;
      if (this.lambat >= 2) (this.berat = true), (this.surya.castShadow = false), this.saatBerat?.();
    } else this.lambat = 0;
    const s = this.fps < 42 ? max(0.55, this.skala - 0.12) : this.fps > 57 ? min(1, this.skala + 0.06) : this.skala;
    if (s !== this.skala) {
      this.skala = s;
      this.renderer.setPixelRatio(this.dprDasar * s);
      this.ukur();
    }
  }
  /** fokus = { x, y, z, a, v, zona }; T = jam bersama (detik) untuk hari dan cuaca. */
  gambar(dt, fokus, T, cepat = 0) {
    dt = max(0, dt);
    jam.value += dt;
    this.#jagaLancar(dt);
    const { kamera, surya, k } = this;
    kamera.updateMatrixWorld();
    kamera.matrixWorldInverse.copy(kamera.matrixWorld).invert();
    this.#sektorTanah(fokus.x, fokus.z);
    this.benda.langkah(fokus.x, fokus.z, kamera);
    if (!this.berat) this.rumput?.langkah(fokus.x, fokus.z, fokus.y);
    this.tengara.gerak(T, fokus.x, fokus.z);
    this.laju.set(Math.sin(fokus.a) * fokus.v, 0, Math.cos(fokus.a) * fokus.v);
    this.hari.langkah(T, { zona: fokus.zona, y: fokus.y, laju: this.laju });
    // menyelam: air biru kehijauan yang membatasi pandangan, tanpa langit
    const selam = kamera.position.y < -0.1;
    this.laut.visible = this.hari.langit.visible = !selam;
    if (selam) {
      this.hari.hujan.visible = this.hari.salju.visible = false;
      const t = this.laut.material.uniforms.terang.value;
      this.scene.fog.color.setRGB(0.03 * t, 0.3 * t, 0.42 * t);
      this.scene.fog.density = 0.042;
      this.scene.background = this.scene.fog.color;
    } else this.scene.background = null;
    if (k.bayangan) {
      const g = (2 * this.jBayang) / k.bayangan * 8;
      const d = kamera.getWorldDirection(this.arahK ??= new THREE.Vector3());
      surya.target.position.set(round((fokus.x + d.x * 30) / g) * g, round(fokus.y / 4) * 4, round((fokus.z + d.z * 30) / g) * g);
    } else surya.target.position.set(fokus.x, fokus.y, fokus.z);
    surya.position.copy(surya.target.position).addScaledVector(this.hari.surya, 190);
    this.efek.langkah(dt, this.tinggi / (2 * Math.tan((kamera.fov * Math.PI) / 360)));
    const u = this.garis.material.uniforms;
    u.kuat.value += (cepat - u.kuat.value) * min(1, dt * 7);
    u.jam.value = jam.value;
    this.garis.visible = u.kuat.value > 0.03;
    if (this.susun) this.susun.render(dt);
    else this.renderer.render(this.scene, kamera);
  }
  buang() {
    this.mati = true;
    this.pantau.disconnect();
    this.hari?.buang();
    const mati = new Set();
    this.scene.traverse((x) => {
      if (x.isInstancedMesh) x.dispose();
      for (const y of [x.geometry, ...[x.material].flat()]) if (y) mati.add(y);
    });
    for (const y of mati) y.dispose();
    this.susun?.dispose();
    this.renderer.dispose();
  }
}
