/**
 * Perjalanan antarplanet: roket lepas landas → terowongan warp (planet lama dibuang, planet baru dibangun) → mendarat.
 * Berjalan sebagai satu fungsi per bingkai: langkah(dt, kamera) → true bila selesai.
 */
import * as THREE from 'three';
import { ROKET } from './tempat.js';

const NAIK = 3.4;
const WARP = 2.6;
const TURUN = 4.6;
const halus = (t) => t * t * (3 - 2 * t);
/** Kejadian untuk tampilan dan suara: 'naik', 'warp', 'tiba' (planet baru terlihat), 'mendarat'. */
export class Warp {
  constructor(semesta, tujuan, { kejadian = () => {}, pindah }) {
    Object.assign(this, { S: semesta, tujuan, kejadian, pindah });
    this.t = 0;
    this.tahap = 'naik';
    semesta.K.api.visible = true;
    semesta.siapTerbang(false);
    kejadian('naik');
    this.terowong = this.#terowongan();
  }
  #terowongan() {
    const s = new THREE.Scene();
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(3, 3, 120, 48, 1, true).rotateX(Math.PI / 2),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: 0 }, k: { value: 0 } },
        vertexShader: 'varying vec2 u; varying float j; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position, 1.); j = -p.z; gl_Position = projectionMatrix * p; }',
        fragmentShader: `varying vec2 u; varying float j; uniform float t, k;
          float a(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          void main(){
            vec3 w = vec3(0.);
            for (int i = 0; i < 3; i++) {
              float n = 70. + float(i) * 55.;
              float g = floor(u.x * n);
              float r = a(vec2(g, float(i)));
              float y = fract(u.y * (1.5 + r) + t * (.7 + r * 1.3) + r * 9.);
              float x = abs(fract(u.x * n) - .5);
              float b = smoothstep(.5, .1, x) * pow(y, 7.) * step(.45, r);
              w += b * mix(vec3(.35, .65, 1.), vec3(1., .92, 1.), a(vec2(g, 3.)));
            }
            float f = exp(-j * .035);
            w = w * f * 2.2 + vec3(.55, .8, 1.) * smoothstep(34., 60., j) * (.5 + .5 * k) + vec3(.06, .1, .3) * (1. - f);
            gl_FragColor = vec4(w * k, 1.);
          }`,
      }),
    );
    s.add(m);
    const kam = new THREE.PerspectiveCamera(78, 1, 0.1, 200);
    return { s, m, kam };
  }
  langkah(dt, kamera) {
    const { S } = this;
    this.t += dt;
    const kaki = (K) => K.roket.userData.y;
    if (this.tahap === 'naik') {
      const { roket } = S.K;
      const u = Math.min(1, this.t / NAIK);
      const goyang = u < 0.4 ? Math.sin(this.t * 70) * 0.035 : 0;
      const y = Math.max(0, u - 0.28) ** 2.6 * 260;
      S.K.dorong = Math.min(1.5, this.t * 1.6);
      roket.position.set(ROKET.x + goyang, kaki(S.K) + y, ROKET.z);
      kamera.position.set(ROKET.x + 9 + u * 3, kaki(S.K) + 2 + u * 2, ROKET.z + 21);
      kamera.lookAt(ROKET.x, kaki(S.K) + 6 + y * 0.86, ROKET.z);
      if (u === 1) {
        this.tahap = 'warp';
        this.t = 0;
        this.kejadian('warp');
        // satu bingkai terowongan digambar dulu, baru planet baru dibangun
        this.siap = new Promise((r) => setTimeout(r, 120)).then(() => this.pindah(this.tujuan)).then(() => (this.jadi = true)).catch((e) => ((this.galat = e), console.error(e)));
      }
      return false;
    }
    if (this.tahap === 'warp') {
      const { m, kam, s } = this.terowong;
      const k = Math.min(1, this.t * 2.5) * (this.jadi ? Math.min(1, Math.max(0, (WARP + 0.3 - this.t) * 3) + 0.15) : 1);
      m.material.uniforms.t.value += dt * 1.6;
      m.material.uniforms.k.value = k;
      m.rotation.z += dt * 0.35;
      kam.aspect = kamera.aspect;
      kam.fov = 70 + Math.min(30, this.t * 14);
      kam.updateProjectionMatrix();
      kam.rotation.z = Math.sin(this.t * 1.3) * 0.12;
      S.renderer.render(s, kam);
      if (this.galat) throw this.galat;
      if (this.jadi && this.t >= WARP) {
        this.tahap = 'turun';
        this.t = 0;
        S.siapTerbang(false);
        S.K.api.visible = true;
        this.kejadian('tiba');
      }
      return false;
    }
    const { roket } = S.K;
    const u = Math.min(1, this.t / TURUN);
    const y = (1 - halus(u ** 0.62)) * 95;
    S.K.dorong = 1.3 - u * 0.6;
    roket.position.set(ROKET.x, kaki(S.K) + y, ROKET.z);
    const a = 0.55 - u * 0.35;
    kamera.position.set(ROKET.x + Math.sin(a) * 34, kaki(S.K) + 9 - u * 3.5, ROKET.z + Math.cos(a) * 34);
    kamera.lookAt(ROKET.x, kaki(S.K) + 5 + y * 0.8, ROKET.z);
    if (u < 1) return false;
    S.K.api.visible = false;
    this.kejadian('mendarat');
    return true;
  }
  /** Selama warp, planetnya tidak digambar. */
  get diTerowongan() {
    return this.tahap === 'warp';
  }
  buang() {
    this.terowong.m.geometry.dispose();
    this.terowong.m.material.dispose();
  }
}
