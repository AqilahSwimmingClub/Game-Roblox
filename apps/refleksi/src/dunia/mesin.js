/** Panggung 3D bersama semua game offline: satu penggambar, cahaya, langit, dan penyesuaian mutu supaya HP lemah tetap lancar. */
import * as THREE from 'three';
import { Orang3D } from '../../../city/src/dunia/orang3d.js';
import { BAHAN, angin, b, bola, gabung, jam } from '../../../racing/src/dunia/bahan.js';
import { kubah, pantulan } from '../../../racing/src/dunia/langit.js';
import { mutu, siapkanTekstur } from '../../../racing/src/dunia/tekstur.js';
import { Cuaca, Sinema } from './sinema.js';

const { min, max } = Math;
const uji = new URLSearchParams(location.search).get('mutu');
const lemah = uji ? uji !== 'tinggi' : (navigator.deviceMemory ?? 8) <= 3 || (navigator.hardwareConcurrency ?? 8) <= 4;
export const ringan = lemah;
mutu.ringan = lemah;

let r;
const penggambar = (kanvas) => {
  if (r) return r;
  r = new THREE.WebGLRenderer({ canvas: kanvas, antialias: false, powerPreference: 'high-performance' });
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.shadowMap.enabled = !lemah;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  return r;
};
const bayangBulat = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const d = g.createRadialGradient(32, 32, 4, 32, 32, 31);
  d.addColorStop(0, 'rgba(0,0,0,.5)');
  d.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = d;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
};

export class Panggung {
  constructor(kanvas, { fov = 60, jauh = 260, luasBayang = 26 } = {}) {
    this.r = penggambar(kanvas);
    this.scene = new THREE.Scene();
    this.kamera = new THREE.PerspectiveCamera(fov, 1.8, 0.3, jauh);
    this.fov = fov;
    this.hemi = new THREE.HemisphereLight();
    const s = (this.surya = new THREE.DirectionalLight());
    s.castShadow = !lemah;
    s.shadow.mapSize.set(1024, 1024);
    Object.assign(s.shadow.camera, { left: -luasBayang, right: luasBayang, top: luasBayang, bottom: -luasBayang, near: 1, far: 140 });
    s.shadow.bias = -0.0006;
    s.shadow.normalBias = 0.06;
    this.scene.add(this.hemi, s, s.target, this.kamera);
    // ?mutu= tinggi | rendah | dasar, untuk uji; selain itu menyesuaikan sendiri dengan kecepatan HP
    this.sinema = new Sinema(this.r, uji === 'dasar' ? 0 : lemah ? 1 : 2);
    this.cuaca = new Cuaca(this.scene, lemah);
    this.scene.fog = new THREE.Fog('#cfe6f2', 40, jauh * 0.7);
    this.dpr = min(window.devicePixelRatio || 1, lemah ? 1 : 1.75);
    this.skala = 1;
    this.lama = [];
    this.pantau = new ResizeObserver(() => this.ukur());
    this.pantau.observe(kanvas.parentElement);
    this.arah = new THREE.Vector3(0.4, 1, -0.3);
    this.sumber = new THREE.Vector3(0, 0.2, 1);
    this.ukur();
  }
  ukur() {
    const p = this.r.domElement.parentElement;
    const [l, t] = [p.clientWidth || 2, p.clientHeight || 2];
    this.r.setPixelRatio(this.dpr * this.skala);
    this.r.setSize(l, t, false);
    this.sinema.ukur(l, t, this.dpr * this.skala);
    this.kamera.aspect = l / t;
    // layar tegak: sudut pandang melebar supaya sisi kiri dan kanan tetap terlihat
    this.kamera.fov = l < t ? min(82, this.fov * 1.28) : this.fov;
    this.kamera.updateProjectionMatrix();
    this.saatUkur?.(l / t);
  }
  /** Ganti matahari, langit, pantulan, dan cuaca sekaligus; warnanya menyusul lewat warnai(). */
  pindah(a) {
    this.pantul?.dispose();
    this.pantul = pantulan(this.r, a).target;
    this.scene.environment = this.pantul.texture;
    this.cuaca.jenis(a.cuaca ?? null);
  }
  /** a = { arah: arah cahaya bila berbeda dari letak matahari, film: setelan sinema, basah: 0–1, cuaca, langit: {atas, tengah, bawah, cahaya, warnaAwan, awan, surya, bintang}, hemi: [atas, bawah, kuat], matahari: kuat, kabut: [warna, dekat, jauh], pajanan }. */
  suasana(a) {
    const l = a.langit;
    this.kubah?.removeFromParent();
    this.kubah = kubah(a);
    this.kubah.scale.setScalar(this.kamera.far / 1700);
    this.scene.add(this.kubah);
    this.pantul?.dispose();
    this.pantul = pantulan(this.r, a).target;
    this.scene.environment = this.pantul.texture;
    this.cuaca.jenis(a.cuaca ?? null);
    this.warnai(a);
    this.arah.set(...(a.arah ?? l.surya)).normalize();
    this.sumber.set(...l.surya).normalize();
  }
  warnai(a, f = 1) {
    const C = (this.c ??= new THREE.Color());
    this.surya.color.lerp(C.set(a.langit.cahaya), f);
    this.surya.intensity += (a.matahari - this.surya.intensity) * f;
    this.hemi.color.lerp(C.set(a.hemi[0]), f);
    this.hemi.groundColor.lerp(C.set(a.hemi[1]), f);
    this.hemi.intensity += (a.hemi[2] - this.hemi.intensity) * f;
    const k = this.scene.fog;
    k.color.lerp(C.set(a.kabut[0]), f);
    k.near += (a.kabut[1] - k.near) * f;
    k.far += (a.kabut[2] - k.far) * f;
    this.r.toneMappingExposure += ((a.pajanan ?? 1) - this.r.toneMappingExposure) * f;
    const u = this.kubah.material.uniforms;
    for (const [n, w] of [['atas', a.langit.atas], ['tengah', a.langit.tengah], ['bawah', a.langit.bawah], ['cahaya', a.langit.cahaya], ['awanW', a.langit.warnaAwan]]) u[n].value.lerp(C.set(w), f);
    this.sinema.setel(a.film, f);
    const B = this.sinema.uBasah;
    B.kuat.value += ((a.basah ?? 0) - B.kuat.value) * f;
    B.hujan.value = a.cuaca === 'hujan' ? 1 : 0;
    if (f < 1 && a.arah) this.arah.lerp((this.v3 ??= new THREE.Vector3()).set(...a.arah).normalize(), f).normalize();
    this.sumber.lerp((this.v4 ??= new THREE.Vector3()).set(...a.langit.surya).normalize(), f);
    u.surya.value.copy(this.sumber).normalize();
    u.awan.value += (a.langit.awan - u.awan.value) * f;
    u.bintang.value += ((a.langit.bintang ?? 0) - u.bintang.value) * f;
  }
  /** Benda dari geometri gabungan; bahan serba guna bila tidak disebut. */
  benda(geo, bahan = BAHAN.serba, { bayang = true, terima = true } = {}) {
    const m = new THREE.Mesh(geo, bahan);
    m.castShadow = bayang;
    m.receiveShadow = terima;
    this.scene.add(m);
    return m;
  }
  banyak(geo, n, bahan = BAHAN.serba, { bayang = true, terima = true } = {}) {
    const m = new THREE.InstancedMesh(geo, bahan, n);
    m.castShadow = bayang;
    m.receiveShadow = terima;
    m.frustumCulled = false;
    m.count = 0;
    this.scene.add(m);
    return m;
  }
  orang(k, { jet = false } = {}) {
    const o = new Orang3D(k, (g) => {
      const m = new THREE.Mesh(g, BAHAN.serba);
      m.castShadow = !lemah;
      return m;
    }, { rinci: lemah ? 0.6 : 1, pakaiJet: jet });
    o.bulat = this.bulat(0.55);
    this.scene.add(o.obj);
    return o;
  }
  /** Bayangan bulat di tanah, untuk HP yang bayangan sungguhannya dimatikan. */
  bulat(j) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(j * 2, j * 2).rotateX(-Math.PI / 2), (this.mBulat ??= new THREE.MeshBasicMaterial({ map: bayangBulat(), transparent: true, depthWrite: false })));
    m.visible = lemah;
    m.renderOrder = 1;
    this.scene.add(m);
    return m;
  }
  /** Percikan kecil: panen koin, menara menembak, peti terbuka. */
  percik(x, y, z, warna = '#ffd54a', n = 12, kuat = 4) {
    if (!this.butir) {
      this.butir = Array.from({ length: 90 }, () => ({ u: 0 }));
      this.mButir = this.banyak(gabung(b(bola(0.09, 6, 5), '#ffffff', 'pijar')), 90, BAHAN.serba, { bayang: false, terima: false });
      this.mButir.setColorAt(0, new THREE.Color('#fff'));
      this.iButir = 0;
    }
    for (let i = 0; i < (lemah ? n / 2 : n); i++) {
      const p = this.butir[this.iButir++ % 90];
      const s = Math.random() * 6.28;
      Object.assign(p, { x, y, z, vx: Math.cos(s) * kuat * Math.random(), vz: Math.sin(s) * kuat * Math.random(), vy: kuat * (0.5 + Math.random()), u: 0.7, w: warna });
    }
  }
  #butiran(dt) {
    if (!this.butir) return;
    let n = 0;
    const m = (this.m4 ??= new THREE.Matrix4());
    for (const p of this.butir) {
      if (p.u <= 0) continue;
      p.u -= dt;
      p.vy -= 12 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const s = max(0, p.u / 0.7);
      this.mButir.setMatrixAt(n, m.makeScale(s, s, s).setPosition(p.x, p.y, p.z));
      this.mButir.setColorAt(n++, this.c.set(p.w));
    }
    this.mButir.count = n;
    this.mButir.instanceMatrix.needsUpdate = this.mButir.instanceColor.needsUpdate = true;
  }
  async siap() {
    await siapkanTekstur(lemah ? 256 : 512);
    // gambar pertama menyusun semua program kartu grafis; dilakukan sebelum layar muat ditutup
    this.bingkai(0);
  }
  /** Gambar satu bingkai; pusat = titik yang diikuti cahaya dan bayangan. */
  bingkai(dt, pusat = this.pusat) {
    jam.value += dt;
    angin.value = 1;
    this.#butiran(dt);
    if (pusat) {
      // digeser per petak bayangan supaya tepi bayangan tidak bergetar
      const q = 0.5;
      const [x, z] = [Math.round(pusat.x / q) * q, Math.round(pusat.z / q) * q];
      this.surya.target.position.set(x, 0, z);
      this.surya.position.set(x, 0, z).addScaledVector(this.arah, 70);
    }
    if (this.kubah) this.kubah.position.copy(this.kamera.position);
    // hujan mengikuti arah pandang; di game yang dilihat dari atas, mengelilingi titik pusatnya
    if (this.titikCuaca) this.cuaca.m.material.uniforms.pusat.value.copy(this.titikCuaca);
    else if (pusat) this.cuaca.m.material.uniforms.pusat.value.set(this.kamera.position.x, this.kamera.position.y, this.kamera.position.z).addScaledVector(this.kamera.getWorldDirection((this.v5 ??= new THREE.Vector3())), 12);
    this.sinema.gambar(this.scene, this.kamera, this.sumber, [this.cuaca.m]);
    this.#mutu(dt);
  }
  #mutu(dt) {
    if (!dt || dt > 0.2 || uji) return;
    this.lama.push(dt);
    if (this.lama.length < 45) return;
    const rata = [...this.lama].sort((x, y) => x - y)[22];
    this.lama.length = 0;
    // urutan penghematan: pantulan cermin, ketajaman, bayangan, lalu seluruh lapisan film
    if (rata > 0.025 && this.sinema.tingkat === 2) (this.sinema.tingkat = 1), this.ukur();
    else if (rata > 0.027 && this.skala > 0.6) (this.skala = max(0.6, this.skala - 0.13)), this.ukur();
    else if (rata > 0.036 && this.surya.castShadow) this.surya.castShadow = false;
    else if (rata > 0.04 && this.sinema.tingkat) (this.sinema.tingkat = 0), this.ukur();
  }
  buang() {
    this.pantau.disconnect();
    this.sinema.buang();
    this.pantul?.dispose();
    this.kubah?.material.dispose();
    this.cuaca.m.material.dispose();
    this.scene.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      o.geometry?.dispose();
    });
    this.surya.shadow.map?.dispose();
    this.mBulat?.map.dispose();
    this.mBulat?.dispose();
    this.r.renderLists.dispose();
  }
}

/** Putaran gambar yang berhenti saat dijeda. fn(dt) dalam detik; dt dibatasi supaya benda tidak menembus sesudah tersendat. */
export function putaran(fn) {
  let id = 0;
  let lalu = 0;
  let jeda = false;
  const f = (n) => {
    id = requestAnimationFrame(f);
    const dt = min(0.05, (n - lalu) / 1000 || 0.016);
    lalu = n;
    if (!jeda) fn(dt);
  };
  id = requestAnimationFrame((n) => ((lalu = n), f(n)));
  return { henti: () => cancelAnimationFrame(id), jeda: (v) => (jeda = v) };
}
/** Bilangan acak berbenih, supaya dunia yang sama tersusun sama. */
export const benih = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
