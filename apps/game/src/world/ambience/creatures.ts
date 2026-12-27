/**
 * Makhluk & benda bergerak tiap dunia. Satu kawanan = satu InstancedMesh (satu draw call); kepakan sayap dan
 * lambaian ekor dihitung di GPU. Hanya hiasan: tidak bertabrakan, tidak dikirim ke server.
 */
import * as THREE from 'three';
import type { SceneId } from '@eduverse/shared';
import { animate } from '../../engine/shared.js';
import { blob, box, cone, cyl, join, part } from '../../engine/flora.js';
import type { CollisionWorld } from '../../engine/collision.js';

type Waktu = 'siang' | 'malam' | 'selalu';
interface Species {
  geo: () => THREE.BufferGeometry;
  /** sayap: ujung ±x mengepak · ekor: badan meliuk ke samping · ubur: badan mengembang · diam */
  move: 'sayap' | 'ekor' | 'mengepakPelan' | 'ubur' | 'diam';
  freq: number;
  amp: number;
  n: number;
  /** Jarak hidup dari pemain (m). */
  R: number;
  y: [number, number];
  speed: [number, number];
  turn: number;
  size: [number, number];
  /** Anggota per kawanan yang berjalan bersama. */
  school: number;
  when: Waktu;
  /** Berjalan di tanah; `hop` = tinggi lompatan. */
  hop?: number;
  tint?: number[];
  glow?: boolean;
  /** Lumba-lumba: meloncat keluar air. */
  leap?: boolean;
  /** Boleh melayang berputar pelan (balon, astronaut). */
  spin?: number;
}

const bird = (body: number, wing: number, beak = 0xffa53a) => () =>
  join(part(box(0.24, 0.24, 0.8), body), part(box(0.2, 0.2, 0.26), body, { at: [0, 0.12, 0.46] }), part(box(0.08, 0.07, 0.18), beak, { at: [0, 0.1, 0.66] }), part(box(0.95, 0.05, 0.42), wing, { at: [0.55, 0.06, 0] }), part(box(0.95, 0.05, 0.42), wing, { at: [-0.55, 0.06, 0] }), part(box(0.3, 0.04, 0.3), wing, { at: [0, 0.02, -0.5] }));
const fish = (body: number, stripe: number) => () =>
  join(part(blob(0.4), body, { scale: [0.42, 0.75, 1.15] }), part(box(0.3, 0.5, 0.14), stripe, { at: [0, 0, 0.05] }), part(box(0.05, 0.6, 0.36), stripe, { at: [0, 0, -0.55] }), part(box(0.05, 0.24, 0.36), stripe, { at: [0, 0.34, 0] }), part(box(0.36, 0.09, 0.09), 0x16203a, { at: [0, 0.08, 0.32] }));

const G = {
  penyu: () => join(part(blob(0.8), 0x4f9b57, { scale: [1, 0.5, 1.2] }), part(blob(0.72), 0x9c7a45, { at: [0, -0.08, 0], scale: [1, 0.35, 1.2] }), part(blob(0.27), 0x7fc67c, { at: [0, 0.05, 1.1] }), part(box(0.95, 0.09, 0.42), 0x7fc67c, { at: [0.95, -0.05, 0.5] }), part(box(0.95, 0.09, 0.42), 0x7fc67c, { at: [-0.95, -0.05, 0.5] }), part(box(0.4, 0.08, 0.3), 0x7fc67c, { at: [0.6, -0.05, -0.8] }), part(box(0.4, 0.08, 0.3), 0x7fc67c, { at: [-0.6, -0.05, -0.8] })),
  pari: () => join(part(blob(0.9), 0x3d5a8c, { scale: [1, 0.25, 1.1] }), part(box(1.5, 0.1, 0.9), 0x46679c, { at: [1.2, 0, 0] }), part(box(1.5, 0.1, 0.9), 0x46679c, { at: [-1.2, 0, 0] }), part(box(0.08, 0.08, 2), 0x2f466e, { at: [0, 0, -1.7] })),
  paus: () => join(part(blob(3.2, 2), 0x40699c, { scale: [0.85, 0.75, 2.3] }), part(blob(2.7, 2), 0xdce9f5, { at: [0, -0.75, 0.9], scale: [0.85, 0.6, 2.1] }), part(box(4.6, 0.35, 1.7), 0x355a88, { at: [0, 0.3, -8.4] }), part(box(0.5, 1, 1.5), 0x355a88, { at: [0, 2.5, -2.6] }), part(box(2.6, 0.25, 1.1), 0x355a88, { rot: [0, 0, -0.4], at: [3, -1.2, 2] }), part(box(2.6, 0.25, 1.1), 0x355a88, { rot: [0, 0, 0.4], at: [-3, -1.2, 2] }), part(box(5.1, 0.4, 0.4), 0x101a30, { at: [0, 0, 5] })),
  hiu: () => join(part(blob(0.8), 0x7f93a8, { scale: [0.8, 0.8, 2.6] }), part(blob(0.66), 0xe8eef4, { at: [0, -0.2, 0.2], scale: [0.8, 0.7, 2.5] }), part(cone(0.35, 0.8, 4), 0x6b7f94, { at: [0, 0.85, 0] }), part(box(0.1, 1.2, 0.5), 0x6b7f94, { at: [0, 0.1, -2.2] }), part(box(1.9, 0.08, 0.5), 0x6b7f94, { at: [0, -0.2, 0.5] })),
  ubur: () => join(part(new THREE.SphereGeometry(0.6, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0xf3b6ff, undefined, 0.1), ...[0, 1, 2, 3, 4, 5].map((i) => part(box(0.06, 1.5, 0.06), 0xffd9f5, { at: [Math.cos(i * 1.05) * 0.36, -0.7, Math.sin(i * 1.05) * 0.36] }))),
  lumba: () => join(part(blob(0.5), 0x5f8fbd, { scale: [0.8, 0.85, 2.4] }), part(blob(0.4), 0xe5f0f8, { at: [0, -0.14, 0.1], scale: [0.8, 0.7, 2.3] }), part(cone(0.14, 0.5, 5), 0x5f8fbd, { rot: [Math.PI / 2, 0, 0], at: [0, -0.05, 1.35] }), part(cone(0.18, 0.45, 4), 0x4c7aa6, { at: [0, 0.55, -0.1] }), part(box(0.9, 0.07, 0.3), 0x4c7aa6, { at: [0, 0, -1.2] })),
  kupu: () => join(part(box(0.05, 0.05, 0.3), 0x2b2238), part(box(0.3, 0.02, 0.22), 0xffffff, { at: [0.17, 0, 0.07] }), part(box(0.3, 0.02, 0.22), 0xffffff, { at: [-0.17, 0, 0.07] }), part(box(0.2, 0.02, 0.18), 0xf1f1f1, { at: [0.12, 0, -0.12] }), part(box(0.2, 0.02, 0.18), 0xf1f1f1, { at: [-0.12, 0, -0.12] })),
  rusa: () => join(part(box(0.5, 0.55, 1.15), 0xb9763f, { at: [0, 1, 0] }), part(box(0.24, 0.6, 0.26), 0xb9763f, { rot: [0.35, 0, 0], at: [0, 1.45, 0.6] }), part(box(0.28, 0.3, 0.5), 0xc4854c, { at: [0, 1.8, 0.8] }), ...[-1, 1].flatMap((s) => [part(box(0.05, 0.5, 0.05), 0xe8d3b0, { rot: [0, 0, -s * 0.35], at: [s * 0.18, 2.15, 0.65] }), part(box(0.05, 0.28, 0.05), 0xe8d3b0, { rot: [0, 0, s * 0.5], at: [s * 0.2, 2.25, 0.7] })]), ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => part(box(0.12, 0.75, 0.12), 0x8f5a2f, { at: [a! * 0.17, 0.37, b! * 0.42] })), part(box(0.18, 0.2, 0.1), 0xffffff, { at: [0, 1.15, -0.6] })),
  kelinci: () => join(part(blob(0.32), 0xf4efe8, { at: [0, 0.3, 0], scale: [0.9, 0.9, 1.2] }), part(blob(0.2), 0xf4efe8, { at: [0, 0.55, 0.32] }), part(box(0.08, 0.36, 0.05), 0xffd7df, { at: [0.09, 0.85, 0.28] }), part(box(0.08, 0.36, 0.05), 0xffd7df, { at: [-0.09, 0.85, 0.28] }), part(blob(0.1, 0), 0xffffff, { at: [0, 0.35, -0.38] })),
  kucing: () => join(part(box(0.28, 0.3, 0.7), 0xf0a04b, { at: [0, 0.42, 0] }), part(box(0.3, 0.28, 0.28), 0xf5b061, { at: [0, 0.65, 0.42] }), part(cone(0.07, 0.14, 4), 0xf0a04b, { at: [0.1, 0.86, 0.42] }), part(cone(0.07, 0.14, 4), 0xf0a04b, { at: [-0.1, 0.86, 0.42] }), part(box(0.07, 0.5, 0.07), 0xd98932, { rot: [-0.4, 0, 0], at: [0, 0.75, -0.42] }), ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => part(box(0.08, 0.3, 0.08), 0xfff1dc, { at: [a! * 0.09, 0.15, b! * 0.25] }))),
  balon: () => {
    const g = [part(box(1.8, 1.2, 1.8), 0xb07a45, { at: [0, 0, 0] })];
    const c = [0xff5d5d, 0xffd93d, 0x4d96ff, 0xffffff, 0x6bcb77, 0xff9f40, 0xb76ef0, 0xffffff];
    c.forEach((h, i) => g.push(part(new THREE.SphereGeometry(4, 3, 9, (i / 8) * Math.PI * 2, Math.PI / 4), h, { at: [0, 7.6, 0], scale: [1, 1.1, 1] }, 0.12)));
    for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) g.push(part(box(0.07, 3.4, 0.07), 0x6b4a2c, { at: [x * 1.2, 2, z * 1.2] }));
    return join(...g);
  },
  alien: () => join(part(blob(0.42), 0x7be08a, { at: [0, 0.5, 0] }), part(blob(0.36), 0x8ef09c, { at: [0, 1.05, 0] }), part(blob(0.14), 0xffffff, { at: [0, 1.12, 0.3] }), part(blob(0.07, 0), 0x141a33, { at: [0, 1.12, 0.43] }), part(box(0.04, 0.35, 0.04), 0x57b968, { at: [0.14, 1.5, 0] }), part(box(0.04, 0.35, 0.04), 0x57b968, { at: [-0.14, 1.5, 0] }), part(blob(0.08, 0), 0xffe14a, { at: [0.14, 1.7, 0] }), part(blob(0.08, 0), 0xffe14a, { at: [-0.14, 1.7, 0] }), part(box(0.16, 0.12, 0.28), 0x57b968, { at: [0.2, 0.06, 0.05] }), part(box(0.16, 0.12, 0.28), 0x57b968, { at: [-0.2, 0.06, 0.05] })),
  ufo: () => join(part(cyl(1.3, 3.2, 0.7, 16), 0xc7d0e0), part(cyl(3.2, 1.6, 0.6, 16), 0x8d9ab5, { at: [0, -0.62, 0] }), part(new THREE.SphereGeometry(1.25, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0x8ff2ff, { at: [0, 0.35, 0] }, 0.1), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => part(blob(0.2, 0), i % 2 ? 0xffe14a : 0xff7ac6, { at: [Math.cos(i * 0.785) * 2.8, -0.28, Math.sin(i * 0.785) * 2.8] }, 0))),
  satelit: () => join(part(box(1, 1, 1.6), 0xe6ebf2), part(box(3.2, 0.06, 1.3), 0x3f66c4, { at: [2.3, 0, 0] }), part(box(3.2, 0.06, 1.3), 0x3f66c4, { at: [-2.3, 0, 0] }), part(cone(0.6, 0.5, 10), 0xffffff, { rot: [-Math.PI / 2, 0, 0], at: [0, 0, 1.05] }), part(box(0.1, 1, 0.1), 0xffc93c, { at: [0, 0.9, 0] })),
  astronaut: () => join(part(box(0.8, 0.95, 0.5), 0xf4f7fb), part(blob(0.46), 0xffffff, { at: [0, 0.85, 0] }), part(box(0.6, 0.4, 0.2), 0x2b4a86, { at: [0, 0.87, 0.36] }), part(box(0.62, 0.8, 0.34), 0xc8d1de, { at: [0, 0.05, -0.4] }), part(box(0.24, 0.85, 0.24), 0xf4f7fb, { rot: [0, 0, 0.9], at: [0.75, 0.2, 0] }), part(box(0.24, 0.85, 0.24), 0xf4f7fb, { rot: [0, 0, -0.5], at: [-0.65, -0.05, 0] }), part(box(0.28, 0.85, 0.28), 0xe9eef5, { rot: [0.3, 0, 0], at: [0.22, -0.85, 0.1] }), part(box(0.28, 0.85, 0.28), 0xe9eef5, { rot: [-0.3, 0, 0], at: [-0.22, -0.85, -0.1] }), part(box(0.3, 0.12, 0.05), 0xe74c3c, { at: [0.15, 0.2, 0.27] })),
};

const FISH_TINT = undefined;
const base = { when: 'selalu' as Waktu, turn: 1.2, school: 6 };
/** Penghuni tiap dunia. `n` untuk kualitas Tinggi. */
const LIFE: Partial<Record<SceneId, Species[]>> = {
  lobi: [
    { ...base, geo: bird(0xffffff, 0xe9f1fb), move: 'sayap', freq: 9, amp: 0.7, n: 8, R: 60, y: [14, 24], speed: [5, 7], size: [0.9, 1.2], school: 8, when: 'siang' },
    { ...base, geo: G.kupu, move: 'sayap', freq: 16, amp: 1.3, n: 14, R: 24, y: [0.8, 2.6], speed: [0.8, 1.6], turn: 4, size: [0.9, 1.4], school: 1, tint: [0xff8fb8, 0xffd84a, 0x7fc8ff, 0xc59bff], when: 'siang' },
    { ...base, geo: G.balon, move: 'diam', freq: 0, amp: 0, n: 3, R: 120, y: [26, 44], speed: [0.8, 1.4], turn: 0.1, size: [0.9, 1.3], school: 1 },
  ],
  kota: [
    { ...base, geo: bird(0xf6f8fb, 0xcfd8e6), move: 'sayap', freq: 10, amp: 0.7, n: 16, R: 85, y: [12, 26], speed: [6, 8], size: [0.9, 1.2], school: 8, when: 'siang' },
    { ...base, geo: G.kupu, move: 'sayap', freq: 16, amp: 1.3, n: 14, R: 24, y: [0.6, 2.4], speed: [0.8, 1.6], turn: 4, size: [0.9, 1.4], school: 1, tint: [0xff8fb8, 0xffd84a, 0x7fc8ff, 0xff9f40], when: 'siang' },
    { ...base, geo: G.balon, move: 'diam', freq: 0, amp: 0, n: 5, R: 190, y: [34, 62], speed: [1, 1.8], turn: 0.1, size: [0.9, 1.5], school: 1 },
    { ...base, geo: G.kucing, move: 'diam', freq: 0, amp: 0, n: 5, R: 48, y: [0, 0], speed: [0.9, 1.6], turn: 1.6, size: [0.9, 1.15], school: 1, hop: 0.08, tint: [0xffffff, 0xb9b0a8, 0x8a7f78] },
  ],
  hutan: [
    { ...base, geo: bird(0xe2453c, 0x2f7fe0), move: 'sayap', freq: 9, amp: 0.8, n: 12, R: 70, y: [8, 17], speed: [5, 7], size: [1, 1.35], school: 4, when: 'siang' },
    { ...base, geo: bird(0x3fb457, 0xffd24a), move: 'sayap', freq: 10, amp: 0.8, n: 6, R: 60, y: [6, 13], speed: [4, 6], size: [0.8, 1], school: 3, when: 'siang' },
    { ...base, geo: bird(0x3a3148, 0x4b4060, 0x3a3148), move: 'sayap', freq: 14, amp: 0.9, n: 12, R: 55, y: [6, 14], speed: [6, 9], turn: 3, size: [0.7, 0.9], school: 6, when: 'malam' },
    { ...base, geo: G.kupu, move: 'sayap', freq: 15, amp: 1.3, n: 26, R: 26, y: [0.6, 3], speed: [0.8, 1.7], turn: 4, size: [1, 1.8], school: 1, tint: [0x5fb8ff, 0xffd84a, 0xff8a4a, 0xc59bff], when: 'siang' },
    { ...base, geo: G.rusa, move: 'diam', freq: 0, amp: 0, n: 7, R: 62, y: [0, 0], speed: [1.2, 2.2], turn: 0.9, size: [0.85, 1.15], school: 3, hop: 0.14 },
    { ...base, geo: G.kelinci, move: 'diam', freq: 0, amp: 0, n: 8, R: 40, y: [0, 0], speed: [1.4, 2.6], turn: 2, size: [0.9, 1.3], school: 2, hop: 0.45, tint: [0xffffff, 0xd9b48a, 0xb7a89a] },
  ],
  laut: [
    { ...base, geo: bird(0xffffff, 0xf1f5fa), move: 'sayap', freq: 5, amp: 0.55, n: 12, R: 80, y: [7, 18], speed: [5, 7], size: [1, 1.35], school: 6, when: 'siang' },
    { ...base, geo: G.lumba, move: 'diam', freq: 0, amp: 0, n: 5, R: 85, y: [-1.5, -1.5], speed: [8, 9], turn: 0.35, size: [1, 1.3], school: 5, leap: true },
    { ...base, geo: fish(0xff8a2a, 0xffffff), move: 'ekor', freq: 11, amp: 0.3, n: 34, R: 34, y: [-12.5, -4], speed: [1.6, 2.6], size: [0.7, 1.1], school: 17, tint: FISH_TINT },
    { ...base, geo: fish(0x2f7ff0, 0xffe14a), move: 'ekor', freq: 11, amp: 0.3, n: 40, R: 36, y: [-11, -2.5], speed: [2, 3], size: [0.7, 1.1], school: 20 },
    { ...base, geo: fish(0xffdc3d, 0x23304f), move: 'ekor', freq: 10, amp: 0.3, n: 24, R: 32, y: [-13, -6], speed: [1.4, 2.2], size: [0.8, 1.3], school: 12 },
    { ...base, geo: fish(0xe667b0, 0x8b5cf6), move: 'ekor', freq: 10, amp: 0.3, n: 18, R: 30, y: [-12, -5], speed: [1.4, 2.2], size: [0.9, 1.5], school: 6 },
    { ...base, geo: G.penyu, move: 'mengepakPelan', freq: 2.4, amp: 0.4, n: 5, R: 48, y: [-11, -3], speed: [1, 1.6], turn: 0.4, size: [0.9, 1.5], school: 2 },
    { ...base, geo: G.pari, move: 'mengepakPelan', freq: 2, amp: 0.35, n: 3, R: 52, y: [-10, -4], speed: [1.6, 2.4], turn: 0.4, size: [1, 1.7], school: 1 },
    { ...base, geo: G.ubur, move: 'ubur', freq: 2.2, amp: 0.16, n: 16, R: 38, y: [-11, -2.5], speed: [0.15, 0.4], turn: 0.5, size: [0.6, 1.5], school: 4, glow: true, tint: [0xffffff, 0x9ff0ff, 0xffc2e2] },
    { ...base, geo: G.hiu, move: 'ekor', freq: 4, amp: 0.12, n: 1, R: 62, y: [-9, -6], speed: [2.6, 3], turn: 0.3, size: [1.1, 1.3], school: 1 },
    { ...base, geo: G.paus, move: 'ekor', freq: 1.2, amp: 0.02, n: 1, R: 74, y: [-7.5, -6.5], speed: [2, 2.2], turn: 0.18, size: [1, 1], school: 1 },
  ],
  angkasa: [
    { ...base, geo: G.alien, move: 'diam', freq: 0, amp: 0, n: 8, R: 46, y: [0, 0], speed: [1, 1.9], turn: 1.6, size: [0.9, 1.5], school: 2, hop: 1.1, tint: [0xffffff, 0xffb3e6, 0x9fd8ff, 0xffe08a] },
    { ...base, geo: G.ufo, move: 'diam', freq: 0, amp: 0, n: 2, R: 130, y: [20, 34], speed: [7, 11], turn: 0.5, size: [1, 1.5], school: 1, spin: 1.5 },
    { ...base, geo: G.satelit, move: 'diam', freq: 0, amp: 0, n: 3, R: 160, y: [40, 66], speed: [3, 5], turn: 0.05, size: [1.2, 1.8], school: 1, spin: 0.25 },
    { ...base, geo: G.astronaut, move: 'diam', freq: 0, amp: 0, n: 3, R: 70, y: [6, 15], speed: [0.4, 0.8], turn: 0.2, size: [1, 1.2], school: 1, spin: 0.4 },
  ],
};

const BODY: Record<Species['move'], string> = {
  sayap: 'transformed.y += abs(transformed.x) * sin(uTime * FREQ + aPhase) * AMP;',
  mengepakPelan: 'transformed.y += max(0.0, abs(transformed.x) - 0.5) * sin(uTime * FREQ + aPhase) * AMP;',
  ekor: 'transformed.x += sin(uTime * FREQ + aPhase - transformed.z * 2.2) * AMP * max(0.0, 0.5 - transformed.z);',
  ubur: 'float pu = sin(uTime * FREQ + aPhase); transformed.xz *= 1.0 + pu * AMP; transformed.y *= 1.0 - pu * AMP * 0.6; transformed.x += sin(uTime * 1.3 + transformed.y * 2.0 + aPhase) * 0.12 * max(0.0, -transformed.y);',
  diam: '',
};

interface Agent {
  x: number;
  y: number;
  z: number;
  h: number;
  v: number;
  ty: number;
  s: number;
  ph: number;
  turnTo: number;
  think: number;
}

class Swarm {
  readonly mesh: THREE.InstancedMesh;
  private a: Agent[] = [];
  private o = new THREE.Object3D();
  private placed = false;
  private fade = 0;

  constructor(
    readonly sp: Species,
    n: number,
    parent: THREE.Object3D,
    key: string,
  ) {
    const mat = sp.glow ? new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8 }) : new THREE.MeshLambertMaterial({ vertexColors: true });
    const code = BODY[sp.move].replaceAll('FREQ', sp.freq.toFixed(3)).replaceAll('AMP', sp.amp.toFixed(3));
    const geo = sp.geo();
    animate(mat, code, `hewan:${key}`, 'attribute float aPhase;');
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    const ph = new Float32Array(n);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      ph[i] = Math.random() * 6.28;
      this.a.push({ x: 0, y: 0, z: 0, h: 0, v: rnd(sp.speed), ty: rnd(sp.y), s: rnd(sp.size), ph: ph[i]!, turnTo: 0, think: Math.random() });
      if (sp.tint) this.mesh.setColorAt(i, c.setHex(sp.tint[i % sp.tint.length]!));
    }
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(ph, 1));
    this.mesh.frustumCulled = false; // posisinya selalu di sekitar pemain
    parent.add(this.mesh);
  }

  /** Letakkan satu kawanan di sekitar pemain. */
  private place(i: number, px: number, pz: number, first: boolean) {
    const lead = i - (i % this.sp.school);
    const l = this.a[lead]!;
    const a = this.a[i]!;
    if (i === lead) {
      const ang = Math.random() * Math.PI * 2;
      const d = this.sp.R * (first ? 0.25 + Math.random() * 0.6 : 0.85);
      a.x = px + Math.cos(ang) * d;
      a.z = pz + Math.sin(ang) * d;
      a.h = first ? Math.random() * 6.28 : Math.atan2(px - a.x, pz - a.z) + (Math.random() - 0.5) * 1.4;
      a.ty = rnd(this.sp.y);
    } else {
      const sp = 1.4 + this.sp.size[1] * 0.9;
      a.x = l.x + (Math.random() - 0.5) * sp * 3;
      a.z = l.z + (Math.random() - 0.5) * sp * 3;
      a.h = l.h;
      a.ty = Math.max(this.sp.y[0], Math.min(this.sp.y[1], l.ty + (Math.random() - 0.5) * 2.4));
      a.v = l.v * (0.95 + Math.random() * 0.1);
    }
    a.y = a.ty;
    a.turnTo = a.h;
  }

  update(dt: number, t: number, px: number, pz: number, night: number, under: boolean, col: CollisionWorld, half: number) {
    const sp = this.sp;
    const on = sp.when === 'selalu' ? 1 : sp.when === 'malam' ? (night > 0.6 ? 1 : 0) : night < 0.6 ? 1 : 0;
    this.fade += Math.max(-dt, Math.min(dt, on - this.fade));
    // hewan laut dalam hanya dihitung saat pemain di bawah air (dari atas tidak terlihat)
    const deep = sp.y[1] < -1 && !sp.leap;
    this.mesh.visible = this.fade > 0.01 && !(deep && !under && sp.y[1] < -6.6) && !(under && sp.y[0] > 2);
    if (!this.mesh.visible) return;
    if (!this.placed) {
      this.a.forEach((_, i) => this.place(i, px, pz, true));
      this.placed = true;
    }
    for (let i = 0; i < this.a.length; i++) {
      const a = this.a[i]!;
      const lead = i % sp.school === 0;
      const d = Math.hypot(a.x - px, a.z - pz);
      if (d > sp.R * 1.25) {
        this.place(i, px, pz, false);
        continue;
      }
      a.think -= dt;
      if (a.think <= 0) {
        a.think = 0.5 + Math.random() * 1.2;
        const l = this.a[i - (i % sp.school)]!;
        if (lead) {
          a.turnTo += (Math.random() - 0.5) * sp.turn;
          if (d > sp.R * 0.85) a.turnTo = Math.atan2(px - a.x, pz - a.z) + (Math.random() - 0.5);
          if (Math.random() < 0.3) a.ty = rnd(sp.y);
        } else {
          const dl = Math.hypot(l.x - a.x, l.z - a.z);
          a.turnTo = dl > 2 + sp.size[1] * 2.4 ? Math.atan2(l.x - a.x, l.z - a.z) : l.turnTo + (Math.random() - 0.5) * 0.35;
        }
        // jangan menembus bangunan, karang besar, atau tepi dunia; hewan darat tidak masuk air
        const look = 2.5 + a.v * 0.7;
        const nx = a.x + Math.sin(a.turnTo) * look;
        const nz = a.z + Math.cos(a.turnTo) * look;
        const ground = sp.hop !== undefined;
        if (Math.abs(nx) > half - 3 || Math.abs(nz) > half - 3 || (ground && col.waterAt(nx, nz)) || col.pointBlocked(nx, ground ? 0.7 : a.y, nz, scratch)) a.turnTo += 1.6 + Math.random();
      }
      let dh = a.turnTo - a.h;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      a.h += Math.max(-1, Math.min(1, dh)) * dt * Math.max(0.6, sp.turn * 1.5);
      a.x += Math.sin(a.h) * a.v * dt;
      a.z += Math.cos(a.h) * a.v * dt;
      let pitch = 0;
      if (sp.hop !== undefined) a.y = Math.abs(Math.sin(t * (sp.hop > 0.3 ? 3.4 : 6) + a.ph)) * sp.hop;
      else if (sp.leap) {
        const w = t * 1.15 + (i % sp.school) * 0.45;
        a.y = -1.2 + Math.sin(w) * 2.9;
        pitch = -Math.cos(w) * 0.85;
      } else a.y += (a.ty + Math.sin(t * 0.7 + a.ph) * 0.35 - a.y) * Math.min(1, dt * 0.8);
      this.o.position.set(a.x, a.y, a.z);
      this.o.rotation.set(pitch, sp.spin ? t * sp.spin + a.ph : a.h, sp.spin ? Math.sin(t * 0.5 + a.ph) * 0.2 : -dh * 0.4, 'YXZ');
      this.o.scale.setScalar(a.s * this.fade);
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
const scratch: never[] = [];
const rnd = (r: [number, number]) => r[0] + Math.random() * (r[1] - r[0]);

export class Creatures {
  private swarms: Swarm[] = [];
  constructor(parent: THREE.Object3D, scene: SceneId, particles: number) {
    (LIFE[scene] ?? []).forEach((sp, i) => {
      // kawanan utuh: kualitas rendah mengurangi jumlah, bukan jenisnya
      const n = Math.max(1, Math.round(sp.n * (0.3 + 0.7 * particles)));
      this.swarms.push(new Swarm(sp, n, parent, `${scene}${i}`));
    });
  }
  update(dt: number, t: number, px: number, pz: number, night: number, under: boolean, col: CollisionWorld, half: number) {
    const h = Math.min(dt, 0.1);
    for (const s of this.swarms) s.update(h, t, px, pz, night, under, col, half);
  }
  dispose() {
    for (const s of this.swarms) s.dispose();
    this.swarms = [];
  }
}
