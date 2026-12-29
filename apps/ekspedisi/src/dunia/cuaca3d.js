/** Tampilan cuaca: langit, cahaya, kabut, hujan, percikan, petir, dan pelangi. Semuanya berubah perlahan. */
import * as THREE from 'three';
import { angin, waktu } from './alat.js';
import { CUACA } from './cuaca.js';
import { GUA, tinggiTanah } from './pulau.js';

const CERAH = new THREE.Color(0xb9e4e0);
const MENDUNG = new THREE.Color(0x8b9ca5);
const PUTIH = new THREE.Color(0xc9d3d4);
const AIR = new THREE.Color(0x1c93b4);
const AWAN = new THREE.Color(0xffffff);
const AWAN_GELAP = new THREE.Color(0x77838c);
const PANCAR = new THREE.Color(0xbfe0f2);
const PANCAR_GELAP = new THREE.Color(0x5a666f);
const TITIK = { rendah: [420, 16], sedang: [1100, 48], tinggi: [1900, 80] };
const KUNCI = ['awan', 'hujan', 'kabut', 'pelangi', 'angin', 'petir'];

export class Cuaca3D {
  /** bunyi: { hujan(kuat), guntur() } dipasang oleh permainan. */
  constructor(d) {
    this.d = d;
    this.nama = 'cerah';
    this.kini = { ...CUACA.cerah };
    this.basah = 0;
    this.kilat = 0;
    this.tungguKilat = 4;
    this.warnaKabut = CERAH.clone();
    this.terang = { surya: d.surya.intensity, langit: d.cahayaLangit.intensity };
    const [n, p] = TITIK[d.tingkat] ?? TITIK.sedang;
    this.#hujan(n);
    this.#percik(p);
    this.#sambaran();
  }
  /** langsung = tanpa peralihan (baru masuk di tengah permainan, atau podium). */
  atur(nama, langsung = false) {
    if (!CUACA[nama]) return;
    this.nama = nama;
    if (!langsung) return;
    for (const k of KUNCI) this.kini[k] = CUACA[nama][k];
    this.basah = this.kini.hujan;
  }

  #hujan(n) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    const a = new Float32Array(n * 4);
    for (let i = 0; i < a.length; i++) a[i] = Math.random();
    g.setAttribute('acak', new THREE.InstancedBufferAttribute(a, 4));
    this.jumlah = n;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uWaktu: waktu, condong: { value: 0.1 } },
      vertexShader: `attribute vec4 acak; uniform float uWaktu; uniform float condong; varying float a;
        void main(){ vec3 kotak = vec3(34., 22., 34.);
          vec3 laju = vec3(condong, -1., condong * .4);
          float cepat = 19. + acak.w * 7.;
          vec3 q = mod(acak.xyz * kotak + laju * cepat * uWaktu - cameraPosition, kotak) - kotak * .5;
          vec3 pusat = cameraPosition + q;
          vec3 sumbu = normalize(laju);
          vec3 samping = normalize(cross(sumbu, normalize(q + vec3(.0001))));
          float jarak = length(q);
          vec3 p = pusat + sumbu * position.y * (.7 + acak.w * .6) + samping * position.x * (.007 + jarak * .0016);
          a = smoothstep(1.2, 3., jarak) * smoothstep(17., 12., length(q.xz)) * (.45 + .65 * position.y);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(.88, .94, .98, a * .62); }',
    });
    const m = (this.tetes = new THREE.Mesh(g, mat));
    m.frustumCulled = false;
    m.renderOrder = 4;
    m.visible = false;
    this.d.scene.add(m);
  }

  /** Percikan kecil di tanah dan air sekitar pemain. */
  #percik(n) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('umur', new THREE.BufferAttribute(new Float32Array(n).map(() => Math.random()), 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { rapat: { value: this.d.dprDasar }, kuat: { value: 0 } },
      vertexShader: `attribute float umur; uniform float rapat; varying float u;
        void main(){ u = umur; vec4 v = modelViewMatrix * vec4(position, 1.);
          gl_PointSize = rapat * (60. + 170. * umur) / max(1., -v.z); gl_Position = projectionMatrix * v; }`,
      fragmentShader: `uniform float kuat; varying float u;
        void main(){ vec2 p = (gl_PointCoord - .5) * vec2(2., 4.6); float r = length(p);
          float c = smoothstep(.55, .8, r) * smoothstep(1., .85, r);
          gl_FragColor = vec4(.92, .97, 1., c * (1. - u) * kuat * .75); }`,
    });
    this.percik = new THREE.Points(g, mat);
    this.percik.frustumCulled = false;
    this.percik.renderOrder = 3;
    this.percik.visible = false;
    this.d.scene.add(this.percik);
  }
  #gerakPercik(dt, f) {
    const { position: P, umur: U } = this.percik.geometry.attributes;
    for (let i = 0; i < U.count; i++) {
      let u = U.getX(i) + dt * 2.6;
      if (u >= 1) {
        u %= 1;
        const a = Math.random() * 6.283;
        const r = 1 + Math.sqrt(Math.random()) * 13;
        const x = f.x + Math.cos(a) * r;
        const z = f.z + Math.sin(a) * r;
        const diGua = Math.hypot(x - GUA.x, z - GUA.z) < 9;
        P.setXYZ(i, x, diGua ? -90 : Math.max(tinggiTanah(x, z), 0) + 0.07, z);
      }
      U.setX(i, u);
    }
    P.needsUpdate = U.needsUpdate = true;
  }

  /** Garis petir jauh di atas laut. */
  #sambaran() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 2 * 3), 3));
    const idx = [];
    for (let i = 0; i < 13; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    g.setIndex(idx);
    this.petir = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xf2f4ff, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.petir.frustumCulled = false;
    this.petir.visible = false;
    this.d.scene.add(this.petir);
  }
  menyambar() {
    this.kilat = 1;
    const { kamera } = this.d;
    const lihat = kamera.getWorldDirection(new THREE.Vector3());
    const a = Math.atan2(lihat.x, lihat.z) + (Math.random() - 0.5) * 1.2;
    const P = this.petir.geometry.attributes.position;
    let x = 0;
    for (let i = 0; i < 14; i++) {
      const l = 1.5 * (1 - i / 16);
      P.setXYZ(i * 2, x - l, 130 - i * 10, 0);
      P.setXYZ(i * 2 + 1, x + l, 130 - i * 10, 0);
      x += (Math.random() - 0.5) * 18;
    }
    P.needsUpdate = true;
    this.petir.position.set(kamera.position.x + Math.sin(a) * 300, 0, kamera.position.z + Math.cos(a) * 300);
    this.petir.rotation.y = a;
    const jeda = 900 + Math.random() * 1500; // guntur menyusul kilat
    setTimeout(() => this.bunyi?.guntur(), jeda);
  }

  gambar(dt, fokus) {
    const { d, kini } = this;
    const tuju = CUACA[this.nama];
    const l = 1 - Math.exp(-dt / 4);
    for (const k of KUNCI) kini[k] += (tuju[k] - kini[k]) * l;
    this.basah += (Math.min(1, kini.hujan * 1.4) - this.basah) * (1 - Math.exp(-dt / (kini.hujan > this.basah ? 6 : 25)));
    // kilat: satu kedip lembut, paling cepat tiap 7 detik (aman untuk mata)
    this.kilat = Math.max(0, this.kilat - dt * 2.2);
    if (kini.petir > 0.7 && !d.selam && (this.tungguKilat -= dt) < 0) {
      this.tungguKilat = 7 + Math.random() * 7;
      this.menyambar();
    }
    const kedip = d.selam ? 0 : this.kilat * this.kilat;
    this.petir.visible = !d.selam && this.kilat > 0.35;
    this.petir.material.opacity = kedip;

    d.surya.intensity = this.terang.surya * (1 - 0.88 * kini.awan);
    d.cahayaLangit.intensity = this.terang.langit * (1 - 0.25 * kini.awan) + kedip * 0.9;
    angin.value = kini.angin;
    this.warnaKabut.copy(CERAH).lerp(MENDUNG, kini.awan).lerp(PUTIH, Math.max(0, kini.kabut - 0.5) * 1.5);
    const kabut = d.scene.fog;
    if (d.selam) {
      kabut.color.copy(AIR).multiplyScalar(1 - 0.3 * kini.awan);
      kabut.density = 0.026;
      d.scene.background?.copy(kabut.color);
    } else {
      kabut.color.copy(this.warnaKabut);
      kabut.density = d.k.kabut * (1 + kini.kabut * 2.6);
    }
    const u = d.kubah.material.uniforms;
    u.kabut.value.copy(this.warnaKabut);
    u.mendung.value = Math.min(1, kini.awan * 1.05 + kini.kabut * 0.4);
    u.pelangi.value = kini.pelangi * kini.pelangi;
    u.kilat.value = kedip;
    d.awan.material.color.copy(AWAN).lerp(AWAN_GELAP, kini.awan);
    d.awan.material.emissive.copy(PANCAR).lerp(PANCAR_GELAP, kini.awan);
    d.awan.material.emissiveIntensity = 0.55 + kedip * 0.6;
    d.skalaAwan = 1 + kini.awan * 0.8;
    d.cerah.value = 1 - Math.min(1, kini.awan * 1.3);
    d.uHujan.value = kini.hujan;
    d.uAwan.value = kini.awan;
    d.matTanah.color.setScalar(1 - 0.24 * this.basah);
    d.matTanah.roughness = 0.96 - 0.4 * this.basah;

    const diGua = !!fokus && fokus.y > 5 && Math.hypot(fokus.x - GUA.x, fokus.z - GUA.z) < 8;
    const turun = kini.hujan > 0.04 && !d.selam;
    this.tetes.visible = turun && !diGua;
    this.percik.visible = turun;
    if (turun) {
      this.tetes.geometry.instanceCount = Math.ceil(this.jumlah * kini.hujan);
      this.tetes.material.uniforms.condong.value = 0.12;
      this.percik.material.uniforms.kuat.value = Math.min(1, kini.hujan * 1.3);
      if (fokus) this.#gerakPercik(dt, fokus);
    }
    this.bunyi?.hujan(kini.hujan * (d.selam ? 0.25 : diGua ? 0.5 : 1));
  }
}
