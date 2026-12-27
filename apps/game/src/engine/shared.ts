/** Nilai bersama untuk shader dunia (waktu & tingkat malam) — satu objek, dipakai semua material. */
import * as THREE from 'three';

export const U = {
  time: { value: 0 },
  /** 0 = siang, 1 = malam. */
  night: { value: 0 },
  /** Arah lampu utama (dari permukaan ke matahari) — dipakai kilau plastik di dinding, air, dan pohon. */
  sun: { value: new THREE.Vector3(40, 90, 30).normalize() },
};

/** Buat angka acak 0..1 yang tetap untuk sebuah koordinat (hasil sama di semua perangkat). */
export function hash2(x: number, z: number, k = 0): number {
  const s = Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Tambahkan perpindahan titik di shader material Three.js bawaan. `body` memakai `transformed`, `uTime`, dan `iPos` (posisi instans). */
export function animate<T extends THREE.Material>(mat: T, body: string, key: string, header = ''): T {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time;
    s.uniforms.uNight = U.night;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime;\nuniform float uNight;\n${header}`).replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 iPos = instanceMatrix[3].xyz;
      #else
        vec3 iPos = modelMatrix[3].xyz;
      #endif
      ${body}`,
    );
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
