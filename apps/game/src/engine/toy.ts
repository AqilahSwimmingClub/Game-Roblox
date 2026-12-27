/**
 * Gaya "mainan fisik" EDUVERSE: bentuk bersudut bulat + material plastik ABS, kain, logam, dan karet.
 *
 * Hemat untuk HP: warna DAN sifat permukaan (kasar, logam, lapisan bening, menyala) disimpan per titik sudut, sehingga
 * satu karakter/kendaraan cukup memakai SATU material bersama walau bagiannya berbeda-beda bahannya.
 * - Rendah  : Lambert polos (tanpa pantulan).
 * - Sedang  : MeshStandardMaterial (kasar/logam + pantulan studio kecil).
 * - Tinggi  : MeshPhysicalMaterial (ditambah lapisan bening/clearcoat).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { QualityLevel } from './quality.js';
import { U } from './shared.js';

export type Finish = 'plastik' | 'kilap' | 'kain' | 'emas' | 'krom' | 'karet' | 'kulit' | 'lampu' | 'panel';
/** [kasar, logam, lapisan bening, menyala] */
export const FINISH: Record<Finish, [number, number, number, number]> = {
  plastik: [0.45, 0, 0.15, 0], // badan figurin: plastik semi-matte
  kilap: [0.22, 0, 0.9, 0], // bodi kendaraan: plastik/cat mengilap
  kain: [0.85, 0, 0, 0], // batik & seragam
  emas: [0.2, 0.85, 0.2, 0], // pin, bros, gesper
  krom: [0.16, 0.92, 0, 0],
  karet: [0.92, 0, 0, 0],
  kulit: [0.62, 0, 0.1, 0], // jok
  lampu: [0.25, 0, 0.6, 0.85], // mika lampu
  panel: [0.18, 0.35, 0.8, 0], // panel surya
};

// ───────────────────────── bentuk ─────────────────────────

/** Topologi kotak bersudut tumpul: 24 titik (8 sudut × 3 sumbu); 12 segitiga sisi, lalu 32 segitiga pinggiran. */
export const CHAMFER = (() => {
  const id = (c: number, a: number) => c * 3 + a;
  const sgn = (c: number, a: number) => (c & (1 << a) ? 1 : -1);
  const at = (c: number, a: number, r: number) => [0, 1, 2].map((k) => sgn(c, k) * (k === a ? 1 : 1 - r));
  const faces: number[] = [];
  const edges: number[] = [];
  const push = (out: number[], v: [number, number][]) => {
    // putar agar menghadap keluar
    const [p, q, s] = v.map(([c, a]) => at(c, a, 0.2)) as [number[], number[], number[]];
    const u = q.map((x, i) => x - p[i]!);
    const w = s.map((x, i) => x - p[i]!);
    const n = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!];
    const out3 = n[0]! * (p[0]! + q[0]! + s[0]!) + n[1]! * (p[1]! + q[1]! + s[1]!) + n[2]! * (p[2]! + q[2]! + s[2]!) > 0;
    const t = v.map(([c, a]) => id(c, a));
    out.push(...(out3 ? [t[0]!, t[1]!, t[2]!] : [t[0]!, t[2]!, t[1]!]));
  };
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3;
    const d = (a + 2) % 3;
    for (const s of [0, 1]) {
      const c = (i: number, j: number) => (s << a) | (i << b) | (j << d);
      push(faces, [[c(0, 0), a], [c(1, 0), a], [c(1, 1), a]]);
      push(faces, [[c(0, 0), a], [c(1, 1), a], [c(0, 1), a]]);
    }
    // rusuk sejajar sumbu a, di antara sisi b dan d
    for (const i of [0, 1])
      for (const j of [0, 1]) {
        const c0 = (i << b) | (j << d);
        const c1 = c0 | (1 << a);
        push(edges, [[c0, b], [c1, b], [c1, d]]);
        push(edges, [[c0, b], [c1, d], [c0, d]]);
      }
  }
  for (let c = 0; c < 8; c++) push(edges, [[c, 0], [c, 1], [c, 2]]);
  return { faces, edges, sgn };
})();

/** Kotak tumpul ringan (44 segitiga): normalnya halus di pinggir sehingga tampak membulat. */
function chamferBox(w: number, h: number, d: number, r: number) {
  const half = [w / 2, h / 2, d / 2];
  const pos = new Float32Array(72);
  const nor = new Float32Array(72);
  for (let c = 0; c < 8; c++)
    for (let a = 0; a < 3; a++)
      for (let k = 0; k < 3; k++) {
        const s = CHAMFER.sgn(c, k);
        pos[(c * 3 + a) * 3 + k] = s * (k === a ? half[k]! : half[k]! - r);
        nor[(c * 3 + a) * 3 + k] = k === a ? s : 0;
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex([...CHAMFER.faces, ...CHAMFER.edges]);
  return g;
}

/** Kotak bersudut bulat sungguhan (k = jumlah ruas tiap seperempat busur ÷ 2; k=1 → 108 segitiga). */
function arcBox(w: number, h: number, d: number, r: number, k: number) {
  const half = [w / 2, h / 2, d / 2];
  const ang: number[] = [];
  for (let i = 0; i <= k; i++) ang.push(-Math.PI / 4 + (i / k) * (Math.PI / 4));
  for (let i = 0; i <= k; i++) ang.push((i / k) * (Math.PI / 4));
  const m = ang.length;
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3;
    const e = (a + 2) % 3;
    for (const s of [-1, 1]) {
      const base = pos.length / 3;
      for (let i = 0; i < m; i++)
        for (let j = 0; j < m; j++) {
          const n = [0, 0, 0];
          n[a] = s;
          n[b] = Math.tan(ang[i]!);
          n[e] = Math.tan(ang[j]!);
          const l = Math.hypot(n[0]!, n[1]!, n[2]!);
          const inner = [0, 0, 0];
          inner[a] = s * (half[a]! - r);
          inner[b] = (i < m / 2 ? -1 : 1) * (half[b]! - r);
          inner[e] = (j < m / 2 ? -1 : 1) * (half[e]! - r);
          for (let q = 0; q < 3; q++) {
            pos.push(inner[q]! + (n[q]! / l) * r);
            nor.push(n[q]! / l);
          }
        }
      for (let i = 0; i < m - 1; i++)
        for (let j = 0; j < m - 1; j++) {
          const p = base + i * m + j;
          const t = [p, p + m, p + m + 1, p, p + m + 1, p + 1];
          if (s < 0) t.reverse();
          idx.push(...t);
        }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** Kotak mainan: sudut membulat sesuai ukuran; pelat tipis tetap tajam supaya hemat segitiga. */
export function toyBox(w: number, h: number, d: number, radius?: number): THREE.BufferGeometry {
  const min = Math.min(w, h, d);
  const r = Math.min(min * 0.49, radius ?? Math.min(0.12, min * 0.26));
  if (min < 0.05 || r < 0.006) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.deleteAttribute('uv');
    g.clearGroups();
    return g;
  }
  return min < 0.2 && (radius ?? 0) < 0.08 ? chamferBox(w, h, d, r) : arcBox(w, h, d, r, 1);
}

/** Silinder bertepi tumpul (roda, badan roket, bantal). Sumbu Y. */
export function toyCyl(r: number, h: number, seg = 18, bevel = Math.min(r, h) * 0.22, rTop = r): THREE.BufferGeometry {
  const b = Math.min(bevel, h / 2 - 1e-3, r * 0.5);
  const p = [new THREE.Vector2(0.0001, -h / 2), new THREE.Vector2(r - b, -h / 2), new THREE.Vector2(r - b * 0.3, -h / 2 + b * 0.3), new THREE.Vector2(r, -h / 2 + b), new THREE.Vector2(rTop, h / 2 - b), new THREE.Vector2(rTop - b * 0.3, h / 2 - b * 0.3), new THREE.Vector2(rTop - b, h / 2), new THREE.Vector2(0.0001, h / 2)];
  const g = new THREE.LatheGeometry(p, seg);
  g.deleteAttribute('uv');
  return g;
}

/** Beri warna + bahan pada sebuah bentuk. */
export function paint(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, finish: Finish = 'plastik'): THREE.BufferGeometry {
  const n = g.getAttribute('position').count;
  const c = new THREE.Color(color);
  const f = FINISH[finish];
  const col = new Float32Array(n * 3);
  const pbr = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    col.set([c.r, c.g, c.b], i * 3);
    pbr.set(f, i * 4);
  }
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aPbr', new THREE.BufferAttribute(pbr, 4));
  return g;
}

/** Gabungkan bentuk-bentuk bercat menjadi satu geometri (semuanya dibuang setelahnya). */
export function fuse(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = list.map((g) => {
    if (g.index) return g;
    const n = g.getAttribute('position').count;
    g.setIndex(Array.from({ length: n }, (_, i) => i));
    return g;
  });
  const m = mergeGeometries(flat, false)!;
  for (const g of list) g.dispose();
  m.computeBoundingSphere();
  return m;
}

// ───────────────────────── material ─────────────────────────

type Trio = [flat: THREE.Material, standard: THREE.Material, physical: THREE.Material];
let tier = 0;
const trios: Trio[] = [];
const lit = new Set<THREE.MeshStandardMaterial>();

/** Daftarkan tiga versi satu material; `now()` memberi versi yang sesuai kualitas grafis saat ini. */
export function toyTrio(flat: THREE.Material, standard: THREE.MeshStandardMaterial, physical: THREE.MeshStandardMaterial = standard): () => THREE.Material {
  const t: Trio = [flat, standard, physical];
  for (const m of t) {
    m.userData.shared = true;
    m.userData.trio = trios.length;
  }
  lit.add(standard).add(physical);
  for (const m of [standard, physical]) m.envMap = env;
  trios.push(t);
  return () => t[tier]!;
}

function vertexPbr<T extends THREE.Material>(mat: T, key: string): T {
  const full = key !== 'datar';
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPbr;\nvarying vec4 vPbr;\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr = aPbr;\nvObj = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPbr;\nvarying vec3 vObj;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vPbr.w;');
    if (!full) return;
    s.fragmentShader = s.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPbr.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.y;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // serat kain halus, hanya terlihat dari dekat
        float kain = step(0.8, vPbr.x) * step(vPbr.x, 0.88) * (1.0 - smoothstep(3.0, 7.0, vViewPosition.z));
        diffuseColor.rgb *= 1.0 + kain * 0.07 * sin(vObj.x * 190.0 + vObj.z * 190.0) * sin(vObj.y * 190.0);`,
      )
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>${key === 'fisik' ? '\nmaterial.clearcoat = vPbr.z;' : ''}`);
  };
  mat.customProgramCacheKey = () => `mainan-${key}`;
  return mat;
}

let env: THREE.Texture | null = null;

/** Material utama semua karakter, kendaraan, dan benda mainan (geometri harus lewat `paint`). */
export const toyMaterial = toyTrio(
  vertexPbr(new THREE.MeshLambertMaterial({ vertexColors: true }), 'datar'),
  vertexPbr(new THREE.MeshStandardMaterial({ vertexColors: true }), 'standar'),
  vertexPbr(new THREE.MeshPhysicalMaterial({ vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.12 }), 'fisik'),
);
/** Kaca/mika bening kendaraan & helm. */
export const toyGlass = toyTrio(
  new THREE.MeshLambertMaterial({ color: 0xa9dcff, transparent: true, opacity: 0.55, depthWrite: false }),
  new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.5, roughness: 0.06, metalness: 0.1, depthWrite: false }),
);

/** Pantulan "studio foto mainan": langit biru pastel, lantai hangat, tiga lampu kotak lembut. Dibuat sekali (64 px). */
function studio(renderer: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene();
  const dome = new THREE.SphereGeometry(10, 16, 12);
  const p = dome.getAttribute('position');
  const col = new Float32Array(p.count * 3);
  const a = new THREE.Color(0x9cc9f2);
  const b = new THREE.Color(0xe9d3b0);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    c.copy(b).lerp(a, THREE.MathUtils.smoothstep(p.getY(i), -3, 4)).multiplyScalar(0.75);
    col.set([c.r, c.g, c.b], i * 3);
  }
  dome.setAttribute('color', new THREE.BufferAttribute(col, 3));
  s.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const lamp = (w: number, h: number, x: number, y: number, z: number, k: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    (m.material as THREE.MeshBasicMaterial).color.setScalar(k);
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  lamp(5, 4, 4, 7, 3, 7);
  lamp(3, 5, -7, 3, 3, 3);
  lamp(5, 2, 0, 4, -8, 4);
  const gen = new THREE.PMREMGenerator(renderer);
  const t = gen.fromScene(s, 0.03).texture;
  gen.dispose();
  s.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  return t;
}

/** Ganti kualitas material di seluruh adegan. */
export function setToyLevel(level: QualityLevel, renderer: THREE.WebGLRenderer, scene: THREE.Object3D) {
  tier = level === 'rendah' ? 0 : level === 'sedang' ? 1 : 2;
  if (tier > 0 && !env) {
    env = studio(renderer);
    for (const m of lit) {
      m.envMap = env;
      m.needsUpdate = true;
    }
  }
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    const id = m.isMesh ? ((m.material as THREE.Material).userData?.trio as number | undefined) : undefined;
    if (id !== undefined) m.material = trios[id]![tier]!;
  });
}

/** Pakai versi polos di perender lain (kartu & pratinjau karakter), karena pantulan hanya milik perender utama. */
export function flatToy(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    const id = m.isMesh ? ((m.material as THREE.Material).userData?.trio as number | undefined) : undefined;
    if (id !== undefined) m.material = trios[id]![0];
  });
}

/** Pantulan meredup saat malam (dipanggil tiap frame; hanya mengubah angka). */
export function tuneToy() {
  const k = 0.42 - 0.2 * U.night.value;
  for (const m of lit) m.envMapIntensity = k;
}

// ───────────────────────── bayangan lembut di tanah ─────────────────────────

/** Bercak lembut (alfa memudar ke tepi) untuk bayangan statis; dipakai pohon, karakter, dan kendaraan. */
export const softDisc = (() => {
  const n = 16;
  const pos: number[] = [0, 0, 0];
  const col: number[] = [1, 1, 1, 1];
  const idx: number[] = [];
  for (const [r, a] of [[0.55, 0.8], [1, 0]] as const)
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      pos.push(Math.cos(t) * r, 0, Math.sin(t) * r);
      col.push(1, 1, 1, a);
    }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    idx.push(0, 1 + j, 1 + i, 1 + i, 1 + j, 1 + n + j, 1 + i, 1 + n + j, 1 + n + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
})();
export const shadeMat = new THREE.MeshBasicMaterial({ color: 0x141b38, vertexColors: true, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
shadeMat.userData.shared = true;

/** Bayangan bulat di bawah benda bergerak; hanya tampil bila bayangan dinamis mati. */
export function blobShadow(rx: number, rz = rx): THREE.Mesh {
  const m = new THREE.Mesh(softDisc, shadeMat);
  m.scale.set(rx, 1, rz);
  m.position.y = 0.04;
  m.renderOrder = 1;
  m.userData.blob = true;
  m.visible = blobOn;
  return m;
}
let blobOn = true;
export function setBlobShadows(on: boolean, scene: THREE.Object3D) {
  blobOn = on;
  scene.traverse((o) => {
    if (o.userData.blob) o.visible = on;
  });
}
export const blobsOn = () => blobOn;
