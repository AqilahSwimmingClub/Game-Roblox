/** Bahan permukaan yang dipakai bersama di semua planet, dan cara merakit benda dari bagian-bagiannya. */
import * as THREE from 'three';
import { satukan } from '../../../ekspedisi/src/dunia/alat.js';

const tetap = (m) => ((m.userData.tetap = true), m); // tidak dibuang saat pindah planet
export const BAHAN = {
  logam: tetap(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.25 })),
  cat: tetap(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.15, roughness: 0.46 })),
  kain: tetap(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.82 })),
  kaca: tetap(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.24, metalness: 0.1, roughness: 0.04, envMapIntensity: 1.7, depthWrite: false })),
  pijar: tetap(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })),
};
/** { logam: [bagian…], cat: […], pijar: […] } → satu grup dengan paling banyak satu benda per bahan. */
export function rakit(isi, { bayang = true } = {}) {
  const g = new THREE.Group();
  for (const [nama, daftar] of Object.entries(isi)) {
    if (!daftar.flat(3).length) continue;
    const m = new THREE.Mesh(satukan(daftar), BAHAN[nama]);
    const padat = nama !== 'kaca' && nama !== 'pijar';
    m.castShadow = bayang && padat;
    m.receiveShadow = padat;
    if (nama === 'kaca') m.renderOrder = 2;
    g.add(m);
  }
  return g;
}
/** Gabungkan beberapa rakitan { bahan: bagian[] } menjadi satu, masing-masing digeser ke tempatnya. */
export function tempatkan(isi, x, y, z, arah = 0, s = 1) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, arah, 0)), new THREE.Vector3(s, s, s));
  return Object.fromEntries(Object.entries(isi).map(([k, l]) => [k, l.flat(3).map((g) => g.applyMatrix4(m))]));
}
export const kumpulkan = (semua) => {
  const out = { cat: [], logam: [], kain: [], kaca: [], pijar: [] };
  for (const s of semua) for (const [k, l] of Object.entries(s)) out[k].push(...l);
  return out;
};
