/**
 * Perender dunia berbasis chunk.
 * - Kotak layout digabung per chunk 100 m → satu draw call per material (bukan ribuan mesh).
 * - LOD: chunk di luar jarak pandang penuh hanya memuat kotak padat besar (siluet kota).
 * - Chunk di luar jarak LOD dibuang dari GPU (geometri di-dispose) → hemat memori HP.
 * - Pohon & lampu jalan memakai InstancedMesh per chunk.
 * - Frustum culling bawaan Three.js bekerja per chunk karena bounding sphere tiap chunk kecil.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Box, Disc, SceneId, Sign, Tree, Lamp } from '@eduverse/shared';
import { makeSignTexture } from './signs.js';
import { U, animate, hash2 } from './shared.js';
import { CHAMFER, fuse, paint, shadeMat, softDisc, toyBox, toyCyl, toyMaterial } from './toy.js';
import { SUN_OFFSET } from './engine.js';
import { SCATTER, TREE_COLOR, TREE_GEO, TREE_LOD, sharedFloraGeo, surfaceOf, treeKind, treeMat, type Prop, type TreeKind } from './flora.js';

export interface WorldData {
  boxes: Box[];
  discs: Disc[];
  signs: Sign[];
  trees: Tree[];
  lamps: Lamp[];
}

const CHUNK = 100;

type Level = 'none' | 'lod' | 'full';

interface Chunk {
  key: string;
  cx: number;
  cz: number;
  boxes: number[];
  bigBoxes: number[]; // untuk LOD
  discs: Disc[];
  signs: Sign[];
  trees: Tree[];
  lamps: Lamp[];
  level: Level;
  group: THREE.Group | null;
  /** Rumput, bunga, karang… hanya untuk chunk terdekat. */
  detail: THREE.Group | null;
}

/**
 * Tanah, dinding, jalan: variasi warna halus dari posisi dunia (bercak rumput, noda pasir) supaya bidang luas tidak
 * tampak polos. Hanya di fragmen; tanpa tekstur sehingga tidak menambah unduhan.
 */
/** Corak tanah per dunia: 1 = paving (Kota & Lobi), 2 = lumut (Hutan), 3 = kawah bulan (Angkasa), 0 = polos. */
const uTile = { value: 0 };

/** Kilau plastik murah untuk benda dunia (tanpa material PBR penuh): pantulan matahari + tepi langit. */
export function sheen(s: { uniforms: Record<string, THREE.IUniform>; fragmentShader: string }, gloss: string) {
  s.uniforms.uSun = U.sun;
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSun;').replace(
    '#include <opaque_fragment>',
    `#ifdef MAINAN
    {
      vec3 V = normalize(vViewPosition);
      vec3 H = normalize(V + normalize((viewMatrix * vec4(uSun, 0.0)).xyz));
      float gl = ${gloss};
      outgoingLight += directionalLights[0].color * (pow(max(dot(normal, H), 0.0), 60.0) * 0.16 * gl);
      outgoingLight += hemisphereLights[0].skyColor * (pow(1.0 - max(dot(normal, V), 0.0), 4.0) * 0.09 * gl);
    }
    #endif
    #include <opaque_fragment>`,
  );
}
const glossy: THREE.Material[] = [];
/** Kilau dimatikan pada kualitas Rendah. */
function setSheen(on: boolean) {
  for (const m of glossy) {
    const d = (m.defines ??= {});
    if (!!d.MAINAN === on) continue;
    if (on) d.MAINAN = '';
    else delete d.MAINAN;
    m.needsUpdate = true;
  }
}

function mottled(mat: THREE.MeshLambertMaterial): THREE.MeshLambertMaterial {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTile = uTile;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;\nvarying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;\nvUp = normal.y;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vW;
        varying float vUp;
        uniform float uTile;
        float h2(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float vn(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vUp > 0.5) {
          float n = vn(vW.xz * 0.07) * 0.6 + vn(vW.xz * 0.43 + 17.0) * 0.4;
          float green = step(diffuseColor.r * 1.15, diffuseColor.g);
          diffuseColor.rgb *= mix(0.94 + 0.12 * n, 0.78 + 0.44 * n, green);
          diffuseColor.r += green * 0.05 * (n - 0.4);
          float dist = length(vW - cameraPosition);
          float light = step(0.35, diffuseColor.r) * (1.0 - green);
          if (uTile > 0.5 && uTile < 1.5 && light > 0.5) {
            // paving block 0,5 × 0,25 m bersusun bata: nat memudar di kejauhan supaya tidak berkedip
            float near = 1.0 - smoothstep(5.0, 24.0, dist);
            vec2 q = vW.xz * vec2(2.0, 4.0);
            q.x += 0.5 * mod(floor(q.y), 2.0);
            vec2 f = abs(fract(q) - 0.5);
            float nat = max(smoothstep(0.455, 0.49, f.x), smoothstep(0.41, 0.48, f.y));
            diffuseColor.rgb *= 1.0 - near * (0.22 * nat + 0.10 * (h2(floor(q)) - 0.3));
            vec2 g = abs(fract(vW.xz * 0.25) - 0.5); // petak besar 4 m tetap terbaca dari jauh
            diffuseColor.rgb *= 1.0 - 0.10 * step(0.485, max(g.x, g.y)) * (1.0 - smoothstep(30.0, 80.0, dist));
          } else if (uTile > 2.5 && green < 0.5 && vW.y < 0.6 && dist < 120.0) {
            // kawah bulan: cekungan gelap + bibir terang di sisi yang menghadap matahari
            for (int k = 0; k < 2; k++) {
              float cs = k == 0 ? 11.0 : 4.3;
              vec2 cc = floor(vW.xz / cs) + float(k) * 31.0;
              vec2 o = (vec2(h2(cc), h2(cc + 5.0)) - 0.5) * 0.5;
              vec2 f = fract(vW.xz / cs) - 0.5 - o;
              float rr = 0.09 + 0.15 * h2(cc + 9.0);
              float d = length(f) / rr;
              float rim = smoothstep(0.7, 0.95, d) * (1.0 - smoothstep(0.98, 1.3, d));
              diffuseColor.rgb *= 1.0 - 0.20 * (1.0 - smoothstep(0.5, 0.95, d));
              diffuseColor.rgb *= 1.0 + rim * 0.5 * dot(f / max(0.001, length(f)), vec2(-0.8, -0.6));
            }
          }
          if (green > 0.5) diffuseColor.rgb *= 1.0 + 0.16 * (1.0 - smoothstep(4.0, 22.0, dist)) * (vn(vW.xz * 7.0) - 0.5);
          // pasir: riak halus
          float sand = step(0.6, diffuseColor.r) * step(diffuseColor.b * 1.35, diffuseColor.r) * (1.0 - green);
          diffuseColor.rgb *= 1.0 + sand * 0.07 * (1.0 - smoothstep(8.0, 40.0, dist)) * sin(vW.x * 5.0 + vW.z * 2.2 + 3.0 * vn(vW.xz * 0.6));
        }
        {
          // serat kayu untuk warna cokelat; lumut untuk batu abu-abu di Hutan
          // pita kaca biru pada dinding tegak → deretan jendela berkusen putih dengan pantulan miring
          vec3 cc3 = diffuseColor.rgb / max(0.001, diffuseColor.b);
          float win = step(vUp, 0.5) * step(0.28, cc3.r) * step(cc3.r, 0.57) * step(0.6, cc3.g) * step(cc3.g, 0.84) * step(cc3.r + 0.2, cc3.g);
          if (win > 0.5) {
            float u = (vW.x + vW.z) / 1.4;
            float dw = 1.0 - smoothstep(60.0, 140.0, length(vW - cameraPosition));
            float kusen = smoothstep(0.42, 0.455, abs(fract(u) - 0.5));
            float refl = smoothstep(0.45, 0.6, fract((vW.x + vW.z + vW.y * 1.3) * 0.23));
            vec3 kaca = mix(vec3(0.09, 0.24, 0.42), vec3(0.34, 0.62, 0.86), refl) * (0.9 + 0.25 * h2(vec2(floor(u), floor(vW.y / 3.0))));
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(kaca, vec3(0.86), kusen), dw);
          }
          float wood = step(diffuseColor.g * 1.35, diffuseColor.r) * step(diffuseColor.b * 1.25, diffuseColor.g) * step(diffuseColor.r, 0.62);
          vec2 wp = vUp > 0.5 ? vW.xz * vec2(1.3, 13.0) : vec2((vW.x + vW.z) * 13.0, vW.y * 1.1);
          if (wood > 0.5) diffuseColor.rgb *= 0.86 + 0.28 * vn(wp);
          float grey = 1.0 - smoothstep(0.03, 0.09, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));
          if (uTile > 1.5 && uTile < 2.5 && grey > 0.1) {
            float m = vn(vW.xz * 0.9 + vW.y * 0.7) * 0.65 + vn((vW.xz + vW.yy) * 3.1) * 0.35;
            m = smoothstep(vUp > 0.5 ? 0.34 : 0.55, 0.72, m) * grey * 0.85;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.30, 0.07) * (0.75 + 0.6 * vn(vW.xz * 8.0 + vW.y * 5.0)), m);
          }
        }
        diffuseColor.rgb = max(vec3(0.0), mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), diffuseColor.rgb, 1.22));`,
      );
    // tanah & rumput nyaris tak berkilau; dinding, atap, dan benda tegak seperti plastik cetak
    sheen(s, 'vUp > 0.5 ? 0.35 : 1.0');
  };
  mat.customProgramCacheKey = () => 'bercak';
  glossy.push(mat);
  return mat;
}

/** Air hidup: riak berjalan, kilau, dan warna yang berubah lembut. */
function livingWater(mat: THREE.MeshLambertMaterial): THREE.MeshLambertMaterial {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time;
    s.uniforms.uNight = U.night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;\nvarying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;\nvUp = normal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;\nvarying float vUp;\nuniform float uTime;\nuniform float uNight;').replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      if (abs(vUp) > 0.5) {
        vec2 p = vW.xz;
        float a = sin(p.x * 0.55 + uTime * 0.9 + sin(p.y * 0.35 + uTime * 0.5) * 1.6);
        float b = sin(p.y * 0.62 - uTime * 0.8 + sin(p.x * 0.41 - uTime * 0.4) * 1.7);
        float c = sin((p.x + p.y) * 0.23 + uTime * 0.35);
        float line = smoothstep(0.88, 1.0, 1.0 - abs(a + b) * 0.62) * (0.35 + 0.65 * smoothstep(-0.6, 0.8, c));
        diffuseColor.rgb *= 0.9 + 0.12 * c + 0.06 * a;
        diffuseColor.rgb += vec3(0.26, 0.33, 0.36) * line * (1.0 - 0.6 * uNight);
        diffuseColor.a = min(0.92, diffuseColor.a + line * 0.18);
      } else {
        // sisi tegak (air terjun): alur yang jatuh
        float s1 = sin(vW.y * 1.5 + uTime * 9.0 + sin(vW.z * 4.0 + vW.x * 4.0) * 2.4);
        float s2 = sin((vW.z + vW.x) * 6.0 + sin(vW.y * 0.6 + uTime * 3.0));
        diffuseColor.rgb += vec3(0.4) * smoothstep(0.35, 1.0, s1 * 0.6 + s2 * 0.4);
      }`,
    );
    // air lebih bening bila dilihat dari atas, lebih pekat & memantulkan langit di kejauhan
    sheen(s, '0.9');
    s.fragmentShader = s.fragmentShader.replace('#ifdef MAINAN', 'outgoingLight *= vec3(0.66, 1.06, 1.08); // pirus tropis\ndiffuseColor.a = clamp(diffuseColor.a * (0.9 + 0.35 * pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 2.0)), 0.0, 0.95);\n#ifdef MAINAN');
  };
  mat.customProgramCacheKey = () => 'air';
  glossy.push(mat);
  return mat;
}

function kaca(mat: THREE.MeshLambertMaterial) {
  mat.onBeforeCompile = (s) => {
    sheen(s, '2.6');
    s.fragmentShader = s.fragmentShader.replace('#ifdef MAINAN', 'diffuseColor.a = min(0.85, diffuseColor.a + 0.45 * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0));\n#ifdef MAINAN');
  };
  mat.customProgramCacheKey = () => 'kaca';
  glossy.push(mat);
  return mat;
}

const MAT = {
  solid: mottled(new THREE.MeshLambertMaterial({ vertexColors: true })),
  decor: mottled(new THREE.MeshLambertMaterial({ vertexColors: true })),
  glass: kaca(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.36, depthWrite: false })),
  neon: new THREE.MeshBasicMaterial({ vertexColors: true }),
  water: livingWater(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.74, depthWrite: false })),
};

const FACE_SHADE = [0.88, 0.88, 0.66, 1.0, 0.8, 0.95]; // −x +x −y +y −z +z (oklusi "voxel" lembut yang sudah dipanggang)

/** Jari-jari sudut tumpul sebuah kotak dunia; 0 = tetap tajam (tanah, jalan, dan pelat lebar agar tidak bercelah). */
function bevelOf(b: Box): number {
  const min = Math.min(b.sx, b.sy, b.sz);
  const top = b.y + b.sy / 2;
  const wide = Math.min(b.sx, b.sz);
  if (min < 0.08 || (wide > 1.8 && top < 0.35) || (wide > 20 && b.sy < 4) || (wide > 5 && b.sy < 0.45)) return 0;
  return Math.min(0.05 + 0.02 * Math.max(b.sx, b.sy, b.sz), min * 0.24, 0.3);
}

/** Gabungkan daftar kotak menjadi satu BufferGeometry ber-warna verteks; `bevel` = sudut membulat gaya mainan. */
export function mergeBoxes(boxes: Box[], indices: number[], bevel = false): THREE.BufferGeometry | null {
  if (!indices.length) return null;
  const n = indices.length;
  const pos = new Float32Array(n * 72);
  const nor = new Float32Array(n * 72);
  const col = new Float32Array(n * 72);
  const idx: number[] = [];
  const c = new THREE.Color();
  let v = 0;
  for (const bi of indices) {
    const b = boxes[bi]!;
    c.setHex(b.c); // ColorManagement Three.js sudah mengubah sRGB → linear
    const half = [b.sx / 2, b.sy / 2, b.sz / 2];
    const mid = [b.x, b.y, b.z];
    const r = bevel ? bevelOf(b) : 0;
    const base = v;
    // dinding yang menyentuh tanah sedikit gelap di kaki (oklusi kontak statis)
    const foot = b.sy > 1.5 && b.y - half[1]! < 0.4 && b.y - half[1]! > -0.5 ? 0.82 : 1;
    for (let q = 0; q < 8; q++)
      for (let a = 0; a < 3; a++, v++) {
        const s = FACE_SHADE[a * 2 + (q & (1 << a) ? 1 : 0)]! * (a !== 1 && !(q & 2) ? foot : 1);
        for (let k = 0; k < 3; k++) {
          const g = q & (1 << k) ? 1 : -1;
          pos[v * 3 + k] = mid[k]! + g * (k === a ? half[k]! : half[k]! - r);
          nor[v * 3 + k] = k === a ? g : 0;
        }
        col[v * 3] = c.r * s;
        col[v * 3 + 1] = c.g * s;
        col[v * 3 + 2] = c.b * s;
      }
    for (const i of CHAMFER.faces) idx.push(base + i);
    if (r > 0) for (const i of CHAMFER.edges) idx.push(base + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

// ───────────────── bayangan & buih yang dipanggang (statis) ─────────────────

/** Poligon cembung dengan tepi memudar → ditambahkan ke daftar titik. */
function softPoly(out: { pos: number[]; col: number[]; idx: number[] }, pts: [number, number][], y: number, feather: number, alpha: number, ringOnly = false) {
  const base = out.pos.length / 3;
  const n = pts.length;
  const cx = pts.reduce((a, p) => a + p[0], 0) / n;
  const cz = pts.reduce((a, p) => a + p[1], 0) / n;
  for (const [x, z] of pts) (out.pos.push(x, y, z), out.col.push(1, 1, 1, alpha));
  pts.forEach(([x, z], i) => {
    // geser keluar menurut rata-rata normal dua sisi
    const [ax, az] = pts[(i + n - 1) % n]!;
    const [bx, bz] = pts[(i + 1) % n]!;
    let nx = 0;
    let nz = 0;
    for (const [ux, uz] of [[x - ax, z - az], [bx - x, bz - z]] as const) {
      const l = Math.hypot(ux, uz) || 1;
      const s = ((x + ax) / 2 - cx) * uz - ((z + az) / 2 - cz) * ux >= 0 ? 1 : -1;
      nx += (uz / l) * s;
      nz += (-ux / l) * s;
    }
    const l = Math.hypot(nx, nz) || 1;
    out.pos.push(x + (nx / l) * feather, y, z + (nz / l) * feather);
    out.col.push(1, 1, 1, 0);
  });
  const tri = (a: number, b: number, c: number) => {
    const P = (i: number) => [out.pos[(base + i) * 3]!, out.pos[(base + i) * 3 + 2]!] as const;
    const [p, q, r] = [P(a), P(b), P(c)];
    const up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0; // menghadap ke atas
    out.idx.push(base + a, base + (up ? b : c), base + (up ? c : b));
  };
  if (!ringOnly) for (let i = 1; i < n - 1; i++) tri(0, i, i + 1);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tri(i, j, n + j);
    tri(i, n + j, n + i);
  }
}
function softGeo(o: { pos: number[]; col: number[]; idx: number[] }): THREE.BufferGeometry | null {
  if (!o.idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(o.col, 4));
  g.setIndex(o.idx);
  g.computeBoundingSphere();
  return g;
}
const SHX = SUN_OFFSET.x / SUN_OFFSET.y;
const SHZ = SUN_OFFSET.z / SUN_OFFSET.y;
/** Buih putih di garis air pulau, dermaga, dan karang: berdenyut mengikuti waktu. */
const foamMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
foamMat.onBeforeCompile = (s) => {
  s.uniforms.uTime = U.time;
  s.uniforms.uNight = U.night;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;\nuniform float uTime;\nuniform float uNight;').replace(
    '#include <color_fragment>',
    `#include <color_fragment>
    float d = diffuseColor.a; // 1 di bibir pantai → 0 di laut
    float w = sin(vW.x * 1.3 + sin(vW.z * 0.9) * 1.4) + sin(vW.z * 1.7 + vW.x * 0.6);
    float band = sin(d * 11.0 + uTime * 1.5 + w * 0.8);
    diffuseColor.a = smoothstep(0.0, 0.35, d) * max(smoothstep(0.35, 0.9, band) * d, smoothstep(0.78, 1.0, d + 0.06 * w)) * 0.85;
    diffuseColor.rgb = mix(vec3(1.0), vec3(0.45, 0.55, 0.8), uNight);`,
  );
};

const poleGeo = fuse([
  paint(toyCyl(0.09, 4.1, 10).translate(0, 2.05, 0), 0x37445c, 'plastik'),
  paint(toyCyl(0.24, 0.45, 12).translate(0, 0.22, 0), 0x37445c, 'plastik'),
  paint(toyCyl(0.15, 0.1, 10).translate(0, 3.0, 0), 0xe0b040, 'emas'),
  paint(toyCyl(0.44, 0.16, 14, 0.06, 0.2).translate(0, 4.66, 0), 0x37445c, 'plastik'),
]);
const bulbGeo = new THREE.SphereGeometry(0.3, 12, 9).translate(0, 4.36, 0);
const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
/** Lingkaran cahaya lampu jalan di tanah; hanya terlihat saat malam (skala 0 di siang hari). */
const poolGeo = new THREE.CircleGeometry(5.5, 14).rotateX(-Math.PI / 2).translate(0, 0.09, 0);
const poolMat = animate(new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }), 'transformed.xz *= uNight;', 'lampu');
const lodMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const keep = new Set<THREE.BufferGeometry>([...sharedFloraGeo, poleGeo, bulbGeo, poolGeo, softDisc]);

export class WorldView {
  readonly root = new THREE.Group();
  private chunks = new Map<string, Chunk>();
  private global: number[] = [];
  private lastUpdate = 0;
  private castShadow = false;
  viewDistance = 170;
  lodDistance = 340;
  /** Pengali jumlah rumput/bunga/karang (kualitas grafis). */
  density = 0.7;
  detailDistance = 25;
  /** Kotak yang disembunyikan sementara (rak rahasia yang bergeser). */
  hiddenBoxes = new Set<number>();

  constructor(
    readonly data: WorldData,
    scene: THREE.Scene,
    readonly theme: SceneId = 'kota',
  ) {
    scene.add(this.root);
    uTile.value = theme === 'kota' || theme === 'lobi' ? 1 : theme === 'hutan' ? 2 : theme === 'angkasa' ? 3 : 0;
    const get = (x: number, z: number) => {
      const cx = Math.floor(x / CHUNK);
      const cz = Math.floor(z / CHUNK);
      const key = `${cx},${cz}`;
      let ch = this.chunks.get(key);
      if (!ch) {
        ch = { key, cx, cz, boxes: [], bigBoxes: [], discs: [], signs: [], trees: [], lamps: [], level: 'none', group: null, detail: null };
        this.chunks.set(key, ch);
      }
      return ch;
    };
    data.boxes.forEach((b, i) => {
      if (b.sx > CHUNK * 0.9 || b.sz > CHUNK * 0.9) {
        this.global.push(i); // tanah & jalan panjang: selalu dimuat
        return;
      }
      const ch = get(b.x, b.z);
      ch.boxes.push(i);
      if (b.k === 'solid' && Math.max(b.sx, b.sy, b.sz) >= 3.5) ch.bigBoxes.push(i);
    });
    for (const d of data.discs) get(d.x, d.z).discs.push(d);
    for (const s of data.signs) get(s.x, s.z).signs.push(s);
    for (const t of data.trees) get(t.x, t.z).trees.push(t);
    for (const l of data.lamps) get(l.x, l.z).lamps.push(l);
    this.buildGlobal();
  }

  private meshesFor(indices: number[], group: THREE.Group, shadows: boolean, bevel = false) {
    const byKind: Record<string, number[]> = { solid: [], decor: [], glass: [], neon: [], water: [] };
    for (const i of indices) if (!this.hiddenBoxes.has(i)) byKind[this.data.boxes[i]!.k]!.push(i);
    for (const k of Object.keys(byKind)) {
      const g = mergeBoxes(this.data.boxes, byKind[k]!, bevel && (k === 'solid' || (k !== 'water' && k !== 'glass' && this.density > 0.5)));
      if (!g) continue;
      const m = new THREE.Mesh(g, MAT[k as keyof typeof MAT]);
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      // benda diam hanya MENERIMA bayangan dinamis (karakter & kendaraan); bayangannya sendiri sudah dipanggang (bakeGround)
      if (k === 'solid' || k === 'decor') m.receiveShadow = shadows;
      if (k === 'glass' || k === 'water') m.renderOrder = 2;
      group.add(m);
    }
  }

  private globalGroup = new THREE.Group();
  private buildGlobal() {
    this.root.add(this.globalGroup);
    this.meshesFor(this.global, this.globalGroup, false);
    this.globalGroup.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).receiveShadow = true;
    });
  }

  setShadows(on: boolean) {
    if (this.castShadow === on) return;
    this.castShadow = on;
    for (const ch of this.chunks.values()) if (ch.level === 'full') this.setLevel(ch, 'none');
  }

  private disposeGroup(g: THREE.Group) {
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh || (o as THREE.InstancedMesh).isInstancedMesh) {
        if (m.geometry && !keep.has(m.geometry)) m.geometry.dispose();
        if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
        const mat = m.material as THREE.Material & { map?: THREE.Texture };
        if (m.userData.ownMaterial) {
          mat.map?.dispose();
          mat.dispose();
        }
      }
    });
  }

  private setLevel(ch: Chunk, level: Level) {
    if (ch.level === level) return;
    if (ch.group) {
      this.root.remove(ch.group);
      this.disposeGroup(ch.group);
      ch.group = null;
    }
    ch.level = level;
    if (level === 'none') return;
    const g = new THREE.Group();
    g.name = `chunk ${ch.key} ${level}`;
    if (level === 'lod') {
      this.meshesFor(ch.bigBoxes, g, false);
      if (ch.trees.length) {
        const inst = new THREE.InstancedMesh(TREE_LOD, lodMat, ch.trees.length);
        const m = new THREE.Matrix4();
        const c = new THREE.Color();
        ch.trees.forEach((t, i) => {
          inst.setMatrixAt(i, m.makeScale(t.s, t.s, t.s).setPosition(t.x, t.y, t.z));
          inst.setColorAt(i, c.setHex(TREE_COLOR[treeKind(this.theme, t)]));
        });
        inst.computeBoundingSphere();
        g.add(inst);
      }
    } else {
      this.meshesFor(ch.boxes, g, this.castShadow, true);
      this.bakeGround(ch, g);
      this.plantTrees(ch, g);
      if (ch.lamps.length) {
        const n = ch.lamps.length;
        const poles = new THREE.InstancedMesh(poleGeo, toyMaterial(), n);
        const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, n);
        const m = new THREE.Matrix4();
        ch.lamps.forEach((l, i) => {
          m.makeTranslation(l.x, 0, l.z);
          poles.setMatrixAt(i, m);
          bulbs.setMatrixAt(i, m);
        });
        poles.computeBoundingSphere();
        bulbs.computeBoundingSphere();
        const pools = new THREE.InstancedMesh(poolGeo, poolMat, n);
        pools.instanceMatrix.copy(poles.instanceMatrix);
        pools.computeBoundingSphere();
        pools.renderOrder = 1;
        g.add(poles, bulbs, pools);
      }
      this.discsAndSigns(ch, g);
    }
    this.root.add(g);
    ch.group = g;
  }

  private plantTrees(ch: Chunk, g: THREE.Group) {
    const byKind = new Map<TreeKind, Tree[]>();
    for (const t of ch.trees) {
      const k = treeKind(this.theme, t);
      const l = byKind.get(k);
      if (l) l.push(t);
      else byKind.set(k, [t]);
    }
    const d = new THREE.Object3D();
    const c = new THREE.Color();
    for (const [k, list] of byKind) {
      const im = new THREE.InstancedMesh(TREE_GEO[k], treeMat, list.length);
      list.forEach((t, i) => {
        const r = hash2(t.x, t.z, 1);
        d.position.set(t.x, t.y, t.z);
        d.rotation.y = r * Math.PI * 2;
        d.scale.set(t.s, t.s * (0.88 + 0.3 * hash2(t.x, t.z, 2)), t.s);
        d.updateMatrix();
        im.setMatrixAt(i, d.matrix);
        im.setColorAt(i, c.setHSL(0, 0, 0.86 + 0.14 * r)); // terang-gelap sedikit berbeda tiap pohon
      });
      im.computeBoundingSphere();
      g.add(im);
    }
    if (!ch.trees.length) return;
    // bayangan tajuk pohon (bercak lembut, searah matahari)
    const shade = new THREE.InstancedMesh(softDisc, shadeMat, ch.trees.length);
    ch.trees.forEach((t, i) => {
      const w = t.s * 2.3;
      d.position.set(t.x - SHX * t.s * 2.2, t.y + 0.07, t.z - SHZ * t.s * 2.2);
      d.rotation.y = 0;
      d.scale.set(w, 1, w);
      d.updateMatrix();
      shade.setMatrixAt(i, d.matrix);
    });
    shade.computeBoundingSphere();
    shade.renderOrder = 1;
    g.add(shade);
  }

  /** Bayangan bangunan & buih pantai yang dihitung sekali saat chunk dimuat: tampak menapak tanpa peta bayangan. */
  private bakeGround(ch: Chunk, g: THREE.Group) {
    const shade = { pos: [], col: [], idx: [] };
    const foam = { pos: [], col: [], idx: [] };
    const all = ch.boxes.map((i) => this.data.boxes[i]!);
    const flat = [...all, ...this.global.map((i) => this.data.boxes[i]!)].filter((b) => (b.k === 'solid' || b.k === 'decor') && Math.min(b.sx, b.sz) > 1.5);
    for (const b of all) {
      if (b.k !== 'solid') continue;
      const y0 = b.y - b.sy / 2;
      const y1 = b.y + b.sy / 2;
      const hx = b.sx / 2;
      const hz = b.sz / 2;
      if (this.theme === 'laut' && y0 < -0.3 && y1 > -0.3 && y1 < 0.5 && Math.min(hx, hz) > 1) {
        softPoly(foam, [[b.x - hx, b.z - hz], [b.x + hx, b.z - hz], [b.x + hx, b.z + hz], [b.x - hx, b.z + hz]], 0.07, 2.6, 1, true);
        continue;
      }
      const h = y1 - y0;
      if (h < 0.9 || y0 < -0.6 || Math.max(b.sx, b.sz) < 0.5 || Math.min(b.sx, b.sz) > 60) continue;
      // tanah di bawah kaki kotak (trotoar, lantai, undakan)
      let ground = -Infinity;
      const px = b.x - hx - 0.4;
      const pz = b.z - hz - 0.4;
      for (const f of flat) {
        const t = f.y + f.sy / 2;
        if (f !== b && t <= y0 + 0.3 && t > ground && Math.abs(px - f.x) <= f.sx / 2 && Math.abs(pz - f.z) <= f.sz / 2) ground = t;
      }
      if (y0 - ground > 0.4) continue;
      const len = Math.min(h, 16);
      const dx = SHX * len;
      const dz = SHZ * len;
      softPoly(shade, [[b.x + hx, b.z - hz], [b.x + hx, b.z + hz], [b.x - hx, b.z + hz], [b.x - hx - dx, b.z + hz - dz], [b.x - hx - dx, b.z - hz - dz], [b.x + hx - dx, b.z - hz - dz]], ground + 0.035, 0.35 + Math.min(1.1, h * 0.12), 0.9);
    }
    for (const [o, mat, order] of [[shade, shadeMat, 1], [foam, foamMat, 3]] as const) {
      const geo = softGeo(o);
      if (!geo) continue;
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = order;
      g.add(m);
    }
  }

  /** Lingkaran/tabung dan papan nama: tabung & bingkai papan dilebur per chunk supaya hemat panggilan gambar. */
  private discsAndSigns(ch: Chunk, g: THREE.Group) {
    const toys: THREE.BufferGeometry[] = [];
    for (const d of ch.discs) {
      if (d.k === 'water' || d.k === 'glass') {
        g.add(discMesh(d));
        continue;
      }
      const flat = d.h < 0.2;
      const geo = flat ? new THREE.CylinderGeometry(d.r, d.r, d.h, d.r > 3 ? 32 : 18) : toyCyl(d.r, d.h, d.r > 1.5 ? 32 : 18, Math.min(0.18, d.r * 0.2, d.h * 0.3));
      if (d.axis === 'x') geo.rotateZ(Math.PI / 2);
      if (d.axis === 'z') geo.rotateX(Math.PI / 2);
      toys.push(paint(geo.translate(d.x, d.y, d.z), d.c, d.k === 'neon' ? 'lampu' : flat ? 'karet' : 'plastik'));
    }
    for (const s of ch.signs) {
      g.add(signMesh(s));
      const q = toyBox(s.w + 0.22, s.h + 0.22, 0.12, 0.05).rotateY(FACING_ROT[s.facing] ?? 0);
      toys.push(paint(q.translate(s.x, s.y, s.z), s.bg, 'kilap'));
    }
    if (!toys.length) return;
    const m = new THREE.Mesh(fuse(toys), toyMaterial());
    m.receiveShadow = this.castShadow;
    g.add(m);
  }

  private setDetail(ch: Chunk, on: boolean) {
    if (!!ch.detail === on) return;
    if (ch.detail) {
      this.root.remove(ch.detail);
      this.disposeGroup(ch.detail);
      ch.detail = null;
    } else {
      ch.detail = new THREE.Group();
      this.scatter(ch, ch.detail);
      this.root.add(ch.detail);
    }
  }

  /** Terapkan jumlah & jarak hiasan tanah (kualitas grafis). */
  setDensity(density: number, distance: number) {
    setSheen(density > 0.5); // Rendah (0,35): tanpa kilau
    if (this.density === density && this.detailDistance === distance) return;
    this.density = density;
    this.detailDistance = distance;
    for (const ch of this.chunks.values()) this.setDetail(ch, false);
  }

  /** Rumput, bunga, jamur, karang, kristal… di atas tanah yang cocok (bukan jalan, lantai, atau di dalam benda). */
  private scatter(ch: Chunk, g: THREE.Group) {
    const spec = SCATTER[this.theme];
    if (!spec || this.density <= 0) return;
    const X = ch.cx * CHUNK;
    const Z = ch.cz * CHUNK;
    const near = [...ch.boxes, ...this.global].map((i) => this.data.boxes[i]!).filter((b) => b.k !== 'water' && b.x + b.sx / 2 > X && b.x - b.sx / 2 < X + CHUNK && b.z + b.sz / 2 > Z && b.z - b.sz / 2 < Z + CHUNK);
    const discs = ch.discs.filter((d) => d.axis === 'y');
    const out = new Map<Prop, THREE.Matrix4[]>();
    const d = new THREE.Object3D();
    const n = Math.round(spec.n * this.density);
    // laut: dasar laut ada di bawah permukaan; pulau di atasnya
    for (let i = 0; i < n; i++) {
      const x = X + hash2(i, ch.cx, 5) * CHUNK;
      const z = Z + hash2(i, ch.cz, 9) * CHUNK;
      let top = -Infinity;
      let color = 0;
      for (const b of near) {
        const y1 = b.y + b.sy / 2;
        if (y1 >= top && y1 <= spec.yMax && Math.abs(x - b.x) <= b.sx / 2 && Math.abs(z - b.z) <= b.sz / 2) {
          top = y1;
          color = b.k === 'neon' ? 0 : b.c;
        }
      }
      if (top === -Infinity) continue;
      const surface = surfaceOf(color, top);
      if (!surface) continue;
      const m = 0.35;
      if (near.some((b) => b.y + b.sy / 2 > top + 0.005 && b.y - b.sy / 2 < top + 2.4 && Math.abs(x - b.x) < b.sx / 2 + m && Math.abs(z - b.z) < b.sz / 2 + m)) continue;
      if (discs.some((q) => q.y + q.h / 2 > top + 0.06 && q.y - q.h / 2 < top + 2.4 && Math.hypot(x - q.x, z - q.z) < q.r + m)) continue;
      const props = spec.props.filter((p) => p.on === surface);
      if (!props.length) continue;
      // bergerombol: satu petak 9 m condong ke jenis yang sama → padang bunga, kebun jamur
      const clump = hash2(Math.floor(x / 9), Math.floor(z / 9), 7);
      let r = ((hash2(x, z, 4) * 0.55 + clump * 0.45) % 1) * props.reduce((a, p) => a + p.w, 0);
      const prop = props.find((p) => (r -= p.w) < 0) ?? props[0]!;
      const s = prop.s[0] + hash2(x, z, 6) * (prop.s[1] - prop.s[0]);
      d.position.set(x, top, z);
      d.rotation.y = hash2(x, z, 8) * Math.PI * 2;
      d.scale.setScalar(s);
      d.updateMatrix();
      const l = out.get(prop);
      if (l) l.push(d.matrix.clone());
      else out.set(prop, [d.matrix.clone()]);
    }
    for (const [prop, list] of out) {
      const im = new THREE.InstancedMesh(prop.geo, prop.mat, list.length);
      list.forEach((m, i) => im.setMatrixAt(i, m));
      im.computeBoundingSphere();
      im.receiveShadow = this.castShadow;
      g.add(im);
    }
  }

  /** Bangun ulang satu chunk (mis. setelah kotak disembunyikan). */
  refreshAt(x: number, z: number) {
    const ch = this.chunks.get(`${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`);
    if (ch && ch.level !== 'none') {
      const lv = ch.level;
      this.setLevel(ch, 'none');
      this.setLevel(ch, lv);
    }
  }

  /** Muat/buang chunk sesuai posisi pemain (dipanggil tiap frame; bekerja 4×/detik). */
  update(x: number, z: number, t: number, force = false) {
    if (!force && t - this.lastUpdate < 0.25) return;
    this.lastUpdate = t;
    let builds = 0;
    const order = [...this.chunks.values()]
      .map((ch) => {
        const ccx = (ch.cx + 0.5) * CHUNK;
        const ccz = (ch.cz + 0.5) * CHUNK;
        const d = Math.max(0, Math.hypot(ccx - x, ccz - z) - CHUNK * 0.71);
        return { ch, d };
      })
      .sort((a, b) => a.d - b.d);
    for (const { ch, d } of order) {
      // hiasan tanah: histeresis 12 m agar tidak dibangun-buang di tepi jarak
      const near = d <= this.detailDistance + (ch.detail ? 12 : 0);
      if (!near) this.setDetail(ch, false);
      else if (!ch.detail && (force || builds < 2)) {
        this.setDetail(ch, true);
        builds++;
      }
      const want: Level = d <= this.viewDistance ? 'full' : d <= this.lodDistance ? 'lod' : 'none';
      if (want === ch.level) continue;
      // Batasi pembangunan per pembaruan agar tidak tersendat (kecuali paksa saat masuk dunia)
      if (want !== 'none' && !force && builds >= 3) continue;
      if (want !== 'none') builds++;
      this.setLevel(ch, want);
    }
  }

  stats() {
    let full = 0;
    let lod = 0;
    for (const ch of this.chunks.values()) {
      if (ch.level === 'full') full++;
      else if (ch.level === 'lod') lod++;
    }
    return { chunks: this.chunks.size, full, lod };
  }

  dispose() {
    for (const ch of this.chunks.values()) {
      this.setLevel(ch, 'none');
      this.setDetail(ch, false);
    }
    this.disposeGroup(this.globalGroup);
    this.root.removeFromParent();
  }
}

function discMesh(d: Disc): THREE.Mesh {
  const g = new THREE.CylinderGeometry(d.r, d.r, d.h, 20);
  const mat = d.k === 'neon' ? new THREE.MeshBasicMaterial({ color: d.c }) : new THREE.MeshLambertMaterial({ color: d.c, transparent: d.k === 'water', opacity: d.k === 'water' ? 0.7 : 1 });
  const m = new THREE.Mesh(g, mat);
  m.userData.ownMaterial = true;
  m.position.set(d.x, d.y, d.z);
  if (d.axis === 'x') m.rotation.z = Math.PI / 2;
  if (d.axis === 'z') m.rotation.x = Math.PI / 2;
  return m;
}

const FACING_ROT: Record<string, number> = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };

/** Tulisan papan nama (depan & belakang) dalam satu mesh; bingkainya digabung di `discsAndSigns`. */
function signMesh(s: Sign): THREE.Mesh {
  const front = new THREE.PlaneGeometry(s.w, s.h).translate(0, 0, 0.07);
  const back = new THREE.PlaneGeometry(s.w, s.h).rotateY(Math.PI).translate(0, 0, -0.07);
  const geo = mergeGeometries([front, back])!;
  front.dispose();
  back.dispose();
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: makeSignTexture(s.text, s.bg, s.fg, s.w / s.h) }));
  m.userData.ownMaterial = true;
  m.position.set(s.x, s.y, s.z);
  m.rotation.y = FACING_ROT[s.facing] ?? 0;
  return m;
}
