/** Partikel suasana yang sepenuhnya dihitung di GPU: titik-titik di kotak yang selalu membungkus kamera. */
import * as THREE from 'three';
import { U } from '../../engine/shared.js';

export interface DriftSpec {
  n: number;
  /** Ukuran kotak (m) di sekitar kamera. */
  box: [number, number, number];
  color: number;
  color2?: number;
  size: number;
  /** Kecepatan arah tetap (m/dtk). */
  vel: [number, number, number];
  sway: number;
  opacity: number;
  /** Berkedip (kunang-kunang, debu bintang). */
  twinkle?: number;
  shape?: 'bulat' | 'garis' | 'gelembung' | 'daun';
  /** Batas tinggi dunia: partikel di luar rentang ini disembunyikan. */
  y?: [number, number];
  add?: boolean;
}

export class Drift {
  readonly points: THREE.Points;
  private mat: THREE.ShaderMaterial;
  level = 0;

  constructor(
    readonly spec: DriftSpec,
    parent: THREE.Object3D,
    mult: number,
  ) {
    const n = Math.max(6, Math.round(spec.n * mult));
    const pos = new Float32Array(n * 3);
    const rnd = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos.set([Math.random() * spec.box[0], Math.random() * spec.box[1], Math.random() * spec.box[2]], i * 3);
      rnd[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aR', new THREE.BufferAttribute(rnd, 1));
    const shape = { bulat: 0, garis: 1, gelembung: 2, daun: 3 }[spec.shape ?? 'bulat'];
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: spec.add ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uTime: U.time, box: { value: new THREE.Vector3(...spec.box) }, vel: { value: new THREE.Vector3(...spec.vel) }, col: { value: new THREE.Color(spec.color) }, col2: { value: new THREE.Color(spec.color2 ?? spec.color) }, level: { value: 0 }, h: { value: 600 } },
      vertexShader: `
        uniform float uTime; uniform vec3 box; uniform vec3 vel; uniform float h; uniform vec3 col; uniform vec3 col2; uniform float level;
        attribute float aR; varying float vA; varying vec3 vC; varying float vR;
        void main() {
          vec3 p = position + vel * uTime * (0.8 + aR * 0.4);
          p.x += sin(uTime * (0.6 + aR) + aR * 40.0) * ${spec.sway.toFixed(2)};
          p.z += cos(uTime * (0.5 + aR * 0.8) + aR * 70.0) * ${spec.sway.toFixed(2)};
          p.y += sin(uTime * (0.7 + aR * 0.6) + aR * 20.0) * ${(spec.sway * 0.4).toFixed(2)};
          p = mod(p - cameraPosition, box) - box * 0.5;
          float edge = 1.0 - smoothstep(0.36, 0.5, max(abs(p.x) / box.x, abs(p.z) / box.z));
          vec3 w = p + cameraPosition;
          float inY = ${spec.y ? `step(${spec.y[0].toFixed(2)}, w.y) * step(w.y, ${spec.y[1].toFixed(2)})` : '1.0'};
          float tw = ${spec.twinkle ? `0.5 + 0.5 * sin(uTime * ${spec.twinkle.toFixed(2)} * (0.6 + aR) + aR * 90.0)` : '1.0'};
          vA = edge * inY * tw * level * ${spec.opacity.toFixed(2)};
          vC = mix(col, col2, fract(aR * 7.0));
          vR = aR * 6.28 + uTime * (aR - 0.5) * 4.0;
          vec4 mv = viewMatrix * vec4(w, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = vA < 0.01 ? 0.0 : clamp(${spec.size.toFixed(3)} * h / -mv.z, 1.0, 64.0) * (0.6 + 0.8 * aR);
        }`,
      fragmentShader: `
        varying float vA; varying vec3 vC; varying float vR;
        void main() {
          vec2 q = gl_PointCoord - 0.5; float a = 1.0;
          ${shape === 0 ? 'a = smoothstep(0.5, 0.08, length(q));' : shape === 1 ? 'a = smoothstep(0.045, 0.0, abs(q.x)) * smoothstep(0.5, 0.2, abs(q.y));' : shape === 2 ? 'float r = length(q); a = smoothstep(0.5, 0.45, r) * (0.18 + smoothstep(0.32, 0.46, r)) + smoothstep(0.12, 0.05, length(q + 0.17));' : 'float cs = cos(vR); float sn = sin(vR); q = mat2(cs, -sn, sn, cs) * q; a = step(length(q * vec2(1.0, 2.1)), 0.46);'}
          if (a * vA < 0.02) discard;
          gl_FragColor = vec4(vC, a * vA);
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
    parent.add(this.points);
  }

  update(dt: number, want: number, pixelHeight: number) {
    this.level += Math.max(-dt * 0.7, Math.min(dt * 0.7, want - this.level));
    this.points.visible = this.level > 0.01;
    this.mat.uniforms.level!.value = this.level;
    this.mat.uniforms.h!.value = pixelHeight;
  }

  dispose() {
    this.points.removeFromParent();
    this.points.geometry.dispose();
    this.mat.dispose();
  }
}
