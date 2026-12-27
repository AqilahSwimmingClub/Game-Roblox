/**
 * Perender dunia berbasis chunk.
 * - Kotak layout digabung per chunk 100 m → satu draw call per material (bukan ribuan mesh).
 * - LOD: chunk di luar jarak pandang penuh hanya memuat kotak padat besar (siluet kota).
 * - Chunk di luar jarak LOD dibuang dari GPU (geometri di-dispose) → hemat memori HP.
 * - Pohon & lampu jalan memakai InstancedMesh per chunk.
 * - Frustum culling bawaan Three.js bekerja per chunk karena bounding sphere tiap chunk kecil.
 */
import * as THREE from 'three';
import type { Box, Disc, SceneId, Sign, Tree, Lamp } from '@eduverse/shared';
import { makeSignTexture } from './signs.js';
import { U, animate, hash2 } from './shared.js';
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
/** Pola ubin di trotoar & plaza (hanya Kota dan Lobi). */
const uTile = { value: 0 };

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
          // ubin 2 m: sambungan tipis + kotak selang-seling, memudar di kejauhan
          vec2 g = abs(fract(vW.xz * 0.5) - 0.5);
          float near = 1.0 - smoothstep(18.0, 60.0, length(vW - cameraPosition));
          float light = step(0.35, diffuseColor.r) * (1.0 - green) * uTile * near;
          vec2 q = floor(vW.xz * 0.5);
          diffuseColor.rgb *= 1.0 - light * (0.16 * step(0.475, max(g.x, g.y)) + 0.07 * mod(q.x + q.y, 2.0));
        }
        diffuseColor.rgb = max(vec3(0.0), mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), diffuseColor.rgb, 1.22));`,
      );
  };
  mat.customProgramCacheKey = () => 'bercak';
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
  };
  mat.customProgramCacheKey = () => 'air';
  return mat;
}

const MAT = {
  solid: mottled(new THREE.MeshLambertMaterial({ vertexColors: true })),
  decor: mottled(new THREE.MeshLambertMaterial({ vertexColors: true })),
  glass: new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false }),
  neon: new THREE.MeshBasicMaterial({ vertexColors: true }),
  water: livingWater(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.74, depthWrite: false })),
};

const FACE_SHADE = [0.86, 0.86, 1.0, 0.62, 0.93, 0.78]; // +x −x +y −y +z −z (pencahayaan "voxel" lembut)

/** Gabungkan daftar kotak menjadi satu BufferGeometry ber-warna verteks. */
export function mergeBoxes(boxes: Box[], indices: number[], shade = true): THREE.BufferGeometry | null {
  if (!indices.length) return null;
  const n = indices.length;
  const pos = new Float32Array(n * 24 * 3);
  const nor = new Float32Array(n * 24 * 3);
  const col = new Float32Array(n * 24 * 3);
  const idx = new Uint32Array(n * 36);
  const c = new THREE.Color();
  let v = 0;
  let ii = 0;
  const faces: [number[], number[][]][] = [
    [[1, 0, 0], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]],
    [[-1, 0, 0], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]]],
    [[0, 1, 0], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]],
    [[0, -1, 0], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]]],
    [[0, 0, 1], [[1, -1, 1], [1, 1, 1], [-1, 1, 1], [-1, -1, 1]]],
    [[0, 0, -1], [[-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]]],
  ];
  for (const bi of indices) {
    const b = boxes[bi]!;
    c.setHex(b.c); // ColorManagement Three.js sudah mengubah sRGB → linear
    const hx = b.sx / 2;
    const hy = b.sy / 2;
    const hz = b.sz / 2;
    faces.forEach(([nrm, corners], fi) => {
      const s = shade ? FACE_SHADE[fi]! : 1;
      const base = v;
      for (const cr of corners) {
        pos[v * 3] = b.x + cr[0]! * hx;
        pos[v * 3 + 1] = b.y + cr[1]! * hy;
        pos[v * 3 + 2] = b.z + cr[2]! * hz;
        nor[v * 3] = nrm[0]!;
        nor[v * 3 + 1] = nrm[1]!;
        nor[v * 3 + 2] = nrm[2]!;
        col[v * 3] = c.r * s;
        col[v * 3 + 1] = c.g * s;
        col[v * 3 + 2] = c.b * s;
        v++;
      }
      // berlawanan arah jarum jam dilihat dari luar → sisi depan menghadap normal
      idx[ii++] = base;
      idx[ii++] = base + 1;
      idx[ii++] = base + 2;
      idx[ii++] = base;
      idx[ii++] = base + 2;
      idx[ii++] = base + 3;
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

const poleGeo = new THREE.BoxGeometry(0.22, 4.2, 0.22).translate(0, 2.1, 0);
const bulbGeo = new THREE.BoxGeometry(0.7, 0.35, 0.7).translate(0, 4.3, 0);
const poleMat = new THREE.MeshLambertMaterial({ color: 0x4a5670 });
const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
/** Lingkaran cahaya lampu jalan di tanah; hanya terlihat saat malam (skala 0 di siang hari). */
const poolGeo = new THREE.CircleGeometry(5.5, 14).rotateX(-Math.PI / 2).translate(0, 0.09, 0);
const poolMat = animate(new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }), 'transformed.xz *= uNight;', 'lampu');
const lodMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const keep = new Set<THREE.BufferGeometry>([...sharedFloraGeo, poleGeo, bulbGeo, poolGeo]);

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
    uTile.value = theme === 'kota' || theme === 'lobi' ? 1 : 0;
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

  private meshesFor(indices: number[], group: THREE.Group, shadows: boolean) {
    const byKind: Record<string, number[]> = { solid: [], decor: [], glass: [], neon: [], water: [] };
    for (const i of indices) if (!this.hiddenBoxes.has(i)) byKind[this.data.boxes[i]!.k]!.push(i);
    for (const k of Object.keys(byKind)) {
      const g = mergeBoxes(this.data.boxes, byKind[k]!);
      if (!g) continue;
      const m = new THREE.Mesh(g, MAT[k as keyof typeof MAT]);
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      if (k === 'solid') {
        m.castShadow = shadows;
        m.receiveShadow = shadows;
      } else if (k === 'decor') m.receiveShadow = shadows;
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
      this.meshesFor(ch.boxes, g, this.castShadow);
      this.plantTrees(ch, g);
      if (ch.lamps.length) {
        const n = ch.lamps.length;
        const poles = new THREE.InstancedMesh(poleGeo, poleMat, n);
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
      for (const d of ch.discs) g.add(discMesh(d));
      for (const s of ch.signs) g.add(signMesh(s));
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
      im.castShadow = this.castShadow;
      g.add(im);
    }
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

function signMesh(s: Sign): THREE.Group {
  const g = new THREE.Group();
  const tex = makeSignTexture(s.text, s.bg, s.fg, s.w / s.h);
  for (const back of [0, 1]) {
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), mat);
    m.userData.ownMaterial = true; // dispose tekstur dua kali aman di Three.js
    m.rotation.y = back ? Math.PI : 0;
    m.position.z = back ? -0.03 : 0.03;
    g.add(m);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.15, s.h + 0.15, 0.05), new THREE.MeshLambertMaterial({ color: s.bg }));
  board.userData.ownMaterial = true;
  g.add(board);
  g.position.set(s.x, s.y, s.z);
  g.rotation.y = FACING_ROT[s.facing] ?? 0;
  return g;
}
