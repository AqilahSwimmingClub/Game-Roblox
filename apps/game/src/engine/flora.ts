/**
 * Tumbuhan & hiasan tanah low-poly. Setiap jenis = SATU geometri berwarna verteks → satu draw call per jenis per chunk.
 * Jenis pohon dipilih dari koordinatnya, jadi semua siswa melihat hutan yang sama tanpa data tambahan dari server.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SceneId, Tree } from '@eduverse/shared';
import { animate, hash2 } from './shared.js';
import { CHAMFER, toyBox, toyCyl } from './toy.js';

/** Cat satu bentuk dengan warna polos; bagian bawah sedikit lebih gelap agar bervolume. */
export function part(g: THREE.BufferGeometry, color: number, m?: { at?: number[]; rot?: number[]; scale?: number[] }, shade = 0.25): THREE.BufferGeometry {
  const smooth = !!g.userData.halus;
  const n = g.index ? g.toNonIndexed() : g;
  if (n !== g) g.dispose();
  n.deleteAttribute('uv');
  if (m?.scale) n.scale(m.scale[0]!, m.scale[1]!, m.scale[2]!);
  if (m?.rot) n.rotateX(m.rot[0]!).rotateY(m.rot[1]!).rotateZ(m.rot[2]!);
  if (m?.at) n.translate(m.at[0]!, m.at[1]!, m.at[2]!);
  if (!smooth) n.computeVertexNormals();
  n.computeBoundingBox();
  const p = n.getAttribute('position');
  const { min, max } = n.boundingBox!;
  const c = new THREE.Color(color);
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const s = 1 - shade + (shade * (p.getY(i) - min.y)) / Math.max(0.01, max.y - min.y);
    col.set([c.r * s, c.g * s, c.b * s], i * 3);
  }
  n.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return n;
}
export function join(...g: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const m = mergeGeometries(g)!;
  for (const x of g) x.dispose();
  m.computeBoundingSphere();
  return m;
}
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const halus = (g: THREE.BufferGeometry) => ((g.userData.halus = true), g);
/** Gumpalan halus (normal bola) — tanpa segi tajam. */
export const blob = (r: number, d = 1) => {
  const g = new THREE.IcosahedronGeometry(r, d);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) g.getAttribute('normal').setXYZ(i, p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r);
  return halus(g);
};
/** Balok gembul bersudut sangat bulat: tajuk pohon, semak, dan batu bergaya mainan. */
export const puff = (w: number, h: number, d: number, k = 0.34) => {
  const min = Math.min(w, h, d);
  if (min > 1.65 && k < 0.4) return halus(toyBox(w, h, d, min * k));
  // bagian kecil & daun: 44 segitiga saja, dibulatkan lewat normal halus
  const g = new THREE.BufferGeometry();
  const half = [w / 2, h / 2, d / 2];
  const r = min * k;
  const pos: number[] = [];
  const nor: number[] = [];
  for (let q = 0; q < 8; q++)
    for (let a = 0; a < 3; a++) {
      const v = [0, 1, 2].map((i) => (q & (1 << i) ? 1 : -1) * (i === a ? half[i]! : half[i]! - r));
      const n = [0, 1, 2].map((i) => (q & (1 << i) ? 1 : -1) * (i === a ? 1 : 0.32));
      const l = Math.hypot(n[0]!, n[1]!, n[2]!);
      pos.push(...v);
      nor.push(...n.map((e) => e / l));
    }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex([...CHAMFER.faces, ...CHAMFER.edges]);
  return halus(g);
};
export const cone = (r: number, h: number, n = 7) => new THREE.ConeGeometry(r, h, n);
export const cyl = (a: number, b: number, h: number, n = 9) => halus(toyCyl(b, h, n, Math.min(a, h) * 0.18, a));

const BARK = 0x8a5a38;
const trunk = (h: number, c = BARK, r = 0.34) => part(cyl(r * 0.7, r * 1.25, h, 10), c, { at: [0, h / 2, 0] }, 0.35);

const palm = (() => {
  const g = [part(cyl(0.22, 0.42, 3.4), 0xa97c50, { at: [0.06, 1.7, 0] }), part(cyl(0.17, 0.22, 2.4), 0xb58a5c, { rot: [0, 0, -0.16], at: [0.26, 4.4, 0] })];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const x = Math.cos(a);
    const z = Math.sin(a);
    g.push(part(puff(1.75, 0.16, 0.66, 0.45), i % 2 ? 0x4fae4a : 0x67c356, { rot: [0, 0, 0.2], at: [0.95, 5.75, 0] }).rotateY(-a).translate(0.4, 0, 0));
    g.push(part(puff(1.6, 0.13, 0.48, 0.45), i % 2 ? 0x429a40 : 0x58b34c, { rot: [0, 0, -0.5], at: [2.35, 5.55, 0] }).rotateY(-a).translate(0.4, 0, 0));
    if (i % 3 === 0) g.push(part(blob(0.24, 0), 0x7a4a22, { at: [0.4 + x * 0.35, 5.45, z * 0.35] }));
  }
  return join(...g);
})();

const T = {
  bulat: join(trunk(2.8), part(puff(3.1, 2.3, 3.1), 0x4fb257, { at: [0, 3.6, 0] }), part(puff(2, 1.7, 2), 0x6cc765, { rot: [0, 0.5, 0], at: [0.75, 4.85, 0.3] }), part(puff(1.6, 1.3, 1.6), 0x5dbb5c, { rot: [0, -0.4, 0.1], at: [-1.15, 4.4, -0.45] }), part(puff(1.3, 1, 1.3), 0x7ad070, { at: [0.2, 3.2, 1.35] })),
  sakura: join(trunk(2.6, 0x7a5242), part(puff(3.3, 2, 3.3), 0xf7a8c8, { at: [0, 3.6, 0] }), part(puff(1.9, 1.6, 1.9), 0xffc6dc, { rot: [0, 0.5, 0], at: [-0.8, 4.65, 0.35] }), part(puff(1.6, 1.3, 1.6), 0xf28cb6, { rot: [0, 0.3, 0], at: [1.1, 4.4, -0.4] }), part(puff(1.1, 0.9, 1.1), 0xffd9e8, { at: [0.5, 3.1, 1.4] })),
  tabebuya: join(trunk(2.9, 0x8d6a4a), part(puff(3, 2.1, 3), 0xffd24a, { at: [0, 3.8, 0] }), part(puff(1.9, 1.6, 1.9), 0xffe27a, { rot: [0, 0.6, 0], at: [0.7, 4.95, 0.2] }), part(puff(1.4, 1.1, 1.4), 0xffc02e, { at: [-1.1, 4.3, -0.3] })),
  cemara: join(trunk(1.8, 0x7a4e2d), ...[0, 1, 2, 3].map((i) => part(halus(toyCyl(1.7 - i * 0.38, 1.35, 12, 0.3, 0.75 - i * 0.2)), [0x2f8f56, 0x3aa264, 0x46b06f, 0x55c07e][i]!, { at: [0, 2.15 + i * 1.02, 0] }))),
  rimba: join(
    trunk(5.2, 0x7b5636, 0.42),
    ...[0, 1, 2].map((i) => part(box(0.16, 1.5, 0.95), 0x6d4a2e, { at: [0, 0.7, 0.55] }).rotateY((i / 3) * Math.PI * 2)),
    part(puff(5, 1.7, 5, 0.42), 0x2f8a45, { at: [0, 5.7, 0] }),
    part(puff(3.3, 1.5, 3.3, 0.42), 0x48a853, { rot: [0, 0.6, 0], at: [0.5, 6.85, 0.3] }),
    part(puff(2, 1.1, 2, 0.42), 0x5cbc60, { rot: [0, 0.2, 0], at: [-1.7, 5.2, -1.4] }),
    ...[0, 1, 2, 3].map((i) => part(box(0.07, 2.2, 0.07), 0x6fbf4c, { at: [Math.cos(i * 1.7) * 1.7, 4.2, Math.sin(i * 1.7) * 1.7] })),
  ),
  pisang: join(
    trunk(2.6, 0x9bbf5a, 0.3),
    ...[0, 1, 2, 3, 4, 5].map((i) => part(puff(2.35, 0.14, 0.78, 0.45), i % 2 ? 0x7fd05a : 0x5fb84c, { rot: [0, 0, i % 2 ? 0.55 : 0.15], at: [1.15, 3 + (i % 2) * 0.35, 0] }).rotateY((i / 6) * Math.PI * 2)),
    part(box(0.35, 0.7, 0.35), 0xffd84a, { at: [0.45, 2.3, 0] }),
  ),
  gugur: join(trunk(2.8), part(puff(3, 2.4, 3), 0xe98b3a, { at: [0, 3.7, 0] }), part(puff(1.9, 1.6, 1.9), 0xf6b04c, { rot: [0, 0.5, 0], at: [0.75, 4.9, 0.3] }), part(puff(1.5, 1.2, 1.5), 0xd9642f, { rot: [0, -0.4, 0], at: [-1.1, 4.3, -0.3] })),
  palem: palm,
} as const;
export type TreeKind = keyof typeof T;
export const TREE_GEO: Record<TreeKind, THREE.BufferGeometry> = T;

/** Siluet jauh (LOD): satu gumpalan, warnanya mengikuti jenis pohon. */
export const TREE_LOD = join(part(puff(3, 2.8, 3, 0.4), 0xffffff, { at: [0, 4, 0] }));
export const TREE_COLOR: Record<TreeKind, number> = { bulat: 0x55b85a, sakura: 0xf7a8c8, tabebuya: 0xffd24a, cemara: 0x369a5d, rimba: 0x3a964b, pisang: 0x6fc453, gugur: 0xe98b3a, palem: 0x5ab84e };

/** Jenis pohon di suatu tempat: bergerombol per kawasan supaya tiap sudut dunia punya wajah sendiri. */
export function treeKind(scene: SceneId, t: Tree): TreeKind {
  const r = hash2(t.x, t.z);
  const grove = hash2(Math.floor(t.x / 70), Math.floor(t.z / 70), 3); // gerombol 70 m
  if (scene === 'laut') return 'palem';
  if (scene === 'hutan') {
    if (t.y > 1) return 'rimba';
    if (t.z > 138) return r < 0.45 ? 'cemara' : r < 0.8 ? 'gugur' : 'bulat'; // selatan sungai: hutan musim gugur
    if (t.x < -40) return r < 0.62 ? 'rimba' : r < 0.86 ? 'pisang' : 'palem';
    return r < 0.5 ? 'bulat' : r < 0.8 ? 'cemara' : 'rimba';
  }
  if (scene === 'lobi') return r < 0.4 ? 'sakura' : r < 0.7 ? 'tabebuya' : 'bulat';
  if (grove < 0.22) return r < 0.75 ? 'sakura' : 'bulat';
  if (grove < 0.42) return r < 0.75 ? 'tabebuya' : 'bulat';
  if (grove < 0.56) return r < 0.7 ? 'palem' : 'bulat';
  return r < 0.65 ? 'bulat' : r < 0.85 ? 'cemara' : 'gugur';
}

export const treeMat = animate(new THREE.MeshLambertMaterial({ vertexColors: true }), `float sw = max(0.0, transformed.y - 2.0) * 0.035; transformed.x += sin(uTime * 1.3 + iPos.x * 0.4 + iPos.z * 0.3) * sw; transformed.z += cos(uTime * 1.1 + iPos.x * 0.3) * sw * 0.7;`, 'pohon');
const grassMat = animate(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), `float sg = transformed.y * transformed.y * 0.28; transformed.x += sin(uTime * 2.1 + iPos.x * 0.6 + iPos.z * 0.5) * sg; transformed.z += cos(uTime * 1.7 + iPos.z * 0.7) * sg * 0.6;`, 'rumput');
const weedMat = animate(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), `float ss = transformed.y * 0.13; transformed.x += sin(uTime * 1.1 + transformed.y * 0.9 + iPos.x) * ss; transformed.z += cos(uTime * 0.9 + transformed.y * 0.8 + iPos.z) * ss;`, 'rumputlaut');
const rockMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const glowMat = animate(new THREE.MeshBasicMaterial({ vertexColors: true }), `transformed *= 1.0 + 0.05 * sin(uTime * 2.0 + iPos.x + iPos.z);`, 'kilau');

/** Helai rumput: segitiga tipis yang mekar dari satu titik. */
function blades(n: number, h: number, colors: number[], w = 0.09): THREE.BufferGeometry {
  const g: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + i;
    const hh = h * (0.7 + 0.3 * ((i * 7) % 5) / 4);
    const lean = 0.35 * hh;
    const t = new THREE.BufferGeometry();
    const px = Math.cos(a);
    const pz = Math.sin(a);
    t.setAttribute('position', new THREE.BufferAttribute(new Float32Array([px * 0.06 - pz * w, 0, pz * 0.06 + px * w, px * 0.06 + pz * w, 0, pz * 0.06 - px * w, px * lean, hh, pz * lean]), 3));
    const p = part(t, colors[i % colors.length]!, undefined, 0.45);
    // normal ke atas: rumput menyatu dengan cahaya tanah
    const nn = p.getAttribute('normal');
    for (let k = 0; k < nn.count; k++) nn.setXYZ(k, 0, 1, 0);
    g.push(p);
  }
  return join(...g);
}
const flower = (petal: number, mid = 0xffe066) =>
  join(
    blades(3, 0.35, [0x4fae4a]),
    part(box(0.05, 0.5, 0.05), 0x4fae4a, { at: [0, 0.25, 0] }),
    ...[0, 1, 2, 3].map((i) => part(box(0.2, 0.06, 0.16), petal, { rot: [0, 0, 0.3], at: [0.15, 0.53, 0] }).rotateY((i / 4) * Math.PI * 2)),
    part(box(0.14, 0.12, 0.14), mid, { at: [0, 0.55, 0] }),
  );

export interface Prop {
  geo: THREE.BufferGeometry;
  mat: THREE.Material;
  /** Peluang relatif di antara hiasan yang cocok dengan permukaan itu. */
  w: number;
  s: [number, number];
  on: Surface;
}
export type Surface = 'rumput' | 'pasir' | 'dasarlaut' | 'bulan';

const P = {
  rumput: { geo: blades(7, 0.55, [0x6ac25a, 0x58b04e, 0x7ed069]), mat: grassMat },
  ilalang: { geo: blades(9, 1.05, [0x5aa84c, 0x76bd58, 0x4a9a48], 0.1), mat: grassMat },
  bungaMerah: { geo: flower(0xff6b7d), mat: grassMat },
  bungaUngu: { geo: flower(0xb58cff), mat: grassMat },
  bungaPutih: { geo: flower(0xffffff, 0xffc93c), mat: grassMat },
  bungaKuning: { geo: flower(0xffd84a, 0xff9f40), mat: grassMat },
  semak: { geo: join(part(puff(1.3, 0.9, 1.2), 0x4aa652, { at: [0, 0.4, 0] }), part(puff(0.8, 0.7, 0.8), 0x62bd60, { rot: [0, 0.5, 0], at: [0.45, 0.62, 0.2] }), part(blob(0.09, 0), 0xff5d6c, { at: [0.2, 0.85, 0.45] }), part(blob(0.09, 0), 0xff5d6c, { at: [-0.35, 0.7, 0.4] })), mat: rockMat },
  pakis: { geo: join(...[0, 1, 2, 3, 4, 5].map((i) => part(box(1.05, 0.04, 0.3), i % 2 ? 0x3f9e4c : 0x57b757, { rot: [0, 0, 0.6], at: [0.45, 0.35, 0] }).rotateY((i / 6) * Math.PI * 2))), mat: grassMat },
  jamur: { geo: join(part(cyl(0.1, 0.14, 0.42), 0xfff3dc, { at: [0, 0.21, 0] }), part(cyl(0.12, 0.4, 0.3, 12), 0xf0503c, { at: [0, 0.54, 0] }), part(blob(0.06, 0), 0xffffff, { at: [0.18, 0.66, 0.12] }), part(blob(0.05, 0), 0xffffff, { at: [-0.12, 0.68, 0.16] }), part(cyl(0.07, 0.09, 0.26), 0xfff3dc, { at: [0.36, 0.13, 0.1] }), part(cyl(0.07, 0.23, 0.2, 10), 0xf0503c, { at: [0.36, 0.34, 0.1] })), mat: rockMat },
  jamurNeon: { geo: join(part(cyl(0.08, 0.12, 0.5), 0xbff7ff, { at: [0, 0.25, 0] }), part(cone(0.36, 0.26, 8), 0x4fe3d0, { at: [0, 0.6, 0] })), mat: glowMat },
  batu: { geo: join(part(puff(1.15, 0.7, 0.95, 0.3), 0x9ea49c, { rot: [0.06, 0.2, 0.08], at: [0, 0.22, 0] }), part(puff(0.55, 0.42, 0.5, 0.3), 0x8b9189, { rot: [0, 0.7, 0], at: [0.68, 0.12, 0.2] }), part(puff(0.8, 0.14, 0.66, 0.45), 0x6fae4e, { rot: [0.06, 0.2, 0.08], at: [-0.04, 0.56, 0] })), mat: rockMat },
  kayu: { geo: join(part(cyl(0.3, 0.34, 2.6, 8), 0x7a5236, { rot: [0, 0, Math.PI / 2], at: [0, 0.28, 0] }), part(blob(0.26, 0), 0x6dbb55, { at: [0.4, 0.55, 0], scale: [1.6, 0.4, 1] })), mat: rockMat },
  kerang: { geo: join(part(cone(0.3, 0.12, 6), 0xffd1c4, { rot: [0.3, 0, 0], at: [0, 0.07, 0] }), part(blob(0.12, 0), 0xfff1ea, { at: [0.4, 0.08, 0.2] })), mat: rockMat },
  bintangLaut: { geo: join(...[0, 1, 2, 3, 4].map((i) => part(box(0.5, 0.12, 0.2), 0xff8757, { at: [0.25, 0.07, 0] }).rotateY((i / 5) * Math.PI * 2))), mat: rockMat },
  lamun: { geo: blades(8, 1.6, [0x3fae6b, 0x57c57c, 0x2f955b], 0.12), mat: weedMat },
  kelp: { geo: join(...[0, 1, 2].map((i) => part(box(0.32, 5.5, 0.05), i % 2 ? 0x5fae3f : 0x4a9a48, { at: [i * 0.45 - 0.4, 2.75, (i % 2) * 0.4] }, 0.5)), ...[0, 1, 2, 3, 4, 5].map((i) => part(box(0.8, 0.28, 0.05), 0x7cc653, { rot: [0, 0, i % 2 ? 0.5 : -0.5], at: [i % 2 ? 0.45 : -0.6, 0.9 + i * 0.8, 0] }))), mat: weedMat },
  karangKipas: { geo: join(part(box(0.2, 0.5, 0.2), 0xd9527d, { at: [0, 0.25, 0] }), ...[-2, -1, 0, 1, 2].map((i) => part(box(0.16, 1.5 - Math.abs(i) * 0.2, 0.12), 0xf56f9b, { rot: [0, 0, -i * 0.36], at: [i * 0.42, 1.05, 0] }))), mat: rockMat },
  karangTabung: { geo: join(...[0, 1, 2, 3, 4].map((i) => part(cyl(0.24, 0.17, 0.8 + (i % 3) * 0.5, 8), i % 2 ? 0xffb14a : 0xff9331, { at: [Math.cos(i * 1.3) * 0.4, 0.4 + (i % 3) * 0.25, Math.sin(i * 1.3) * 0.4] }, 0.4))), mat: rockMat },
  karangOtak: { geo: join(part(blob(0.75), 0x9b7bea, { at: [0, 0.3, 0], scale: [1.2, 0.75, 1.2] }), part(blob(0.4), 0xb89cf5, { at: [0.8, 0.2, 0.3] })), mat: rockMat },
  karangCabang: { geo: join(...[0, 1, 2, 3, 4, 5].map((i) => part(cyl(0.05, 0.1, 1.2 + (i % 3) * 0.3, 5), i % 2 ? 0x4fd8c4 : 0x35c0ae, { rot: [0, 0, -0.5], at: [0.3, 0.6, 0] }).rotateY(i * 1.05))), mat: rockMat },
  anemon: { geo: join(part(cyl(0.35, 0.45, 0.35, 8), 0xe86fa8, { at: [0, 0.17, 0] }), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => part(cyl(0.05, 0.07, 0.7, 5), i % 2 ? 0xffd1ea : 0xffa8d8, { rot: [0, 0, -0.35], at: [0.28, 0.62, 0] }).rotateY(i * 0.785))), mat: weedMat },
  batuBulan: { geo: join(part(puff(1.3, 0.8, 1.1, 0.32), 0xa7adba, { rot: [0.08, 0.3, 0.1], at: [0, 0.22, 0] }), part(puff(0.6, 0.45, 0.55, 0.32), 0x8d94a3, { rot: [0, 0.6, 0], at: [0.82, 0.1, -0.2] })), mat: rockMat },
  kristalBiru: { geo: join(part(cone(0.26, 1.5, 5), 0x6fe9ff, { rot: [0, 0, 0.12], at: [0, 0.7, 0] }), part(cone(0.18, 0.95, 5), 0x9df3ff, { rot: [0, 0, -0.4], at: [0.35, 0.4, 0] }), part(cone(0.16, 0.8, 5), 0x4cc9f5, { rot: [0.4, 0, 0.2], at: [-0.25, 0.35, 0.2] })), mat: glowMat },
  kristalUngu: { geo: join(part(cone(0.3, 1.9, 5), 0xc59bff, { at: [0, 0.9, 0] }), part(cone(0.2, 1.1, 5), 0xf0a6ff, { rot: [0, 0, -0.45], at: [0.4, 0.45, 0] })), mat: glowMat },
  bungaAlien: { geo: join(part(cyl(0.06, 0.12, 1.5, 6), 0x3fbfa8, { at: [0, 0.75, 0] }), part(blob(0.36), 0xff8ad6, { at: [0, 1.65, 0] }), ...[0, 1, 2, 3, 4].map((i) => part(box(0.7, 0.05, 0.24), 0x6ff0c8, { rot: [0, 0, 0.35], at: [0.42, 0.25, 0] }).rotateY(i * 1.257))), mat: glowMat },
} as const;
const pick = (id: keyof typeof P, on: Surface, w: number, s: [number, number] = [0.8, 1.3]): Prop => ({ ...P[id], on, w, s });

/** Hiasan tanah tiap dunia. `n` = jumlah titik per chunk 100 m pada kualitas Tinggi. */
export const SCATTER: Partial<Record<SceneId, { n: number; props: Prop[]; yMax: number }>> = {
  lobi: { n: 900, yMax: 1, props: [pick('rumput', 'rumput', 8), pick('bungaMerah', 'rumput', 1), pick('bungaPutih', 'rumput', 1), pick('bungaUngu', 'rumput', 1)] },
  kota: { n: 1500, yMax: 1, props: [pick('rumput', 'rumput', 12), pick('bungaMerah', 'rumput', 1), pick('bungaKuning', 'rumput', 1.2), pick('bungaPutih', 'rumput', 1), pick('bungaUngu', 'rumput', 0.7), pick('semak', 'rumput', 0.6, [0.8, 1.6])] },
  hutan: { n: 1500, yMax: 1, props: [pick('ilalang', 'rumput', 8), pick('rumput', 'rumput', 8), pick('pakis', 'rumput', 3.5, [0.9, 2]), pick('semak', 'rumput', 1, [0.9, 2]), pick('jamur', 'rumput', 0.9, [0.8, 2]), pick('jamurNeon', 'rumput', 0.5, [0.7, 1.4]), pick('batu', 'rumput', 0.7, [0.7, 2.2]), pick('kayu', 'rumput', 0.25), pick('bungaPutih', 'rumput', 0.8), pick('bungaUngu', 'rumput', 0.8)] },
  laut: {
    n: 560,
    yMax: 2,
    props: [
      pick('rumput', 'rumput', 8),
      pick('bungaMerah', 'rumput', 1.4),
      pick('bungaKuning', 'rumput', 1),
      pick('kerang', 'pasir', 1),
      pick('bintangLaut', 'pasir', 0.8),
      pick('lamun', 'dasarlaut', 6, [0.7, 1.6]),
      pick('kelp', 'dasarlaut', 0.6, [0.7, 1.7]),
      pick('karangKipas', 'dasarlaut', 1.4, [0.8, 2.2]),
      pick('karangTabung', 'dasarlaut', 1.2, [0.8, 2.2]),
      pick('karangOtak', 'dasarlaut', 1, [0.7, 2]),
      pick('karangCabang', 'dasarlaut', 1.4, [0.8, 2.2]),
      pick('anemon', 'dasarlaut', 1, [0.8, 1.6]),
      pick('bintangLaut', 'dasarlaut', 0.9),
      pick('batu', 'dasarlaut', 0.8, [0.8, 2.6]),
    ],
  },
  angkasa: { n: 420, yMax: 1, props: [pick('rumput', 'rumput', 6), pick('bungaMerah', 'rumput', 2), pick('bungaKuning', 'rumput', 2), pick('bungaAlien', 'rumput', 2), pick('batuBulan', 'bulan', 7, [0.3, 1.5]), pick('kristalBiru', 'bulan', 1.3, [0.7, 2]), pick('kristalUngu', 'bulan', 1, [0.7, 2]), pick('bungaAlien', 'bulan', 0.9, [0.8, 1.7])] },
};

/** Jenis permukaan dari warna tanahnya. */
export function surfaceOf(hex: number, y: number): Surface | null {
  const r = hex >> 16;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  if (g > r * 1.08 && g > b * 1.15) return 'rumput';
  if (r > 200 && g > 180 && b < 200 && r - b > 35) return y < -5 ? 'dasarlaut' : 'pasir';
  if (Math.max(r, g, b) - Math.min(r, g, b) < 26 && r > 110) return 'bulan';
  return null;
}

export const sharedFloraGeo = new Set<THREE.BufferGeometry>([...Object.values(TREE_GEO), TREE_LOD, ...Object.values(P).map((p) => p.geo)]);
