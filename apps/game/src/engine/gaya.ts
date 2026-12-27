/**
 * Gerak tubuh kegiatan sehari-hari (menyapu, memancing, senam, makan, …).
 * Dipakai bersama oleh warga (digambar massal) dan karakter siswa (AvatarMesh), sehingga gerakannya sama persis.
 * Sudut lengan & kaki: negatif = ke depan. Alat digambar relatif terhadap badan, bukan tangan, agar murah di HP.
 */
export type Gaya =
  | 'diam' | 'jalan' | 'lari' | 'senam' | 'sapu' | 'siram' | 'pancing' | 'makan' | 'duduk' | 'tendang' | 'palu' | 'baca' | 'cangkul'
  | 'layani' | 'atur' | 'ngobrol' | 'tepuk' | 'hormat' | 'bawa' | 'gitar' | 'foto' | 'lambai' | 'jongkok' | 'pukul' | 'tarik' | 'lompat' | 'layangan' | 'sorak';

export interface Pose {
  kakiL: number;
  kakiR: number;
  lenganL: number;
  lenganR: number;
  /** Bukaan lengan ke samping. */
  sampingL: number;
  sampingR: number;
  condong: number;
  naik: number;
  kepala: number;
  toleh: number;
  /** Ayunan alat (radian). */
  alat: number;
}
const P: Pose = { kakiL: 0, kakiR: 0, lenganL: 0, lenganR: 0, sampingL: 0, sampingR: 0, condong: 0, naik: 0, kepala: 0, toleh: 0, alat: 0 };
const { sin, cos, abs, floor, max } = Math;

/** Pose satu gerakan pada waktu t (detik). `duduk` = tinggi tempat duduk (m); 0 = lesehan. Hasil dipakai ulang tiap panggilan. */
export function gaya(g: Gaya, t: number, duduk: number | null = null): Pose {
  P.kakiL = P.kakiR = P.lenganL = P.lenganR = P.sampingL = P.sampingR = P.condong = P.naik = P.kepala = P.toleh = P.alat = 0;
  switch (g) {
    case 'jalan':
    case 'bawa':
      P.kakiL = sin(t * 7) * 0.6;
      P.kakiR = -P.kakiL;
      P.naik = abs(cos(t * 7)) * 0.04;
      P.lenganL = g === 'bawa' ? -1.35 : -P.kakiL;
      P.lenganR = g === 'bawa' ? -1.35 : P.kakiL;
      break;
    case 'lari':
      P.kakiL = sin(t * 12) * 0.95;
      P.kakiR = -P.kakiL;
      P.lenganL = -P.kakiL;
      P.lenganR = P.kakiL;
      P.naik = abs(cos(t * 12)) * 0.09;
      P.condong = 0.14;
      break;
    case 'senam': {
      const f = t * 4;
      const s = sin(f);
      switch (floor(t / 5) % 4) {
        case 0: // tepuk bintang
          P.sampingL = -1.3 - s * 1.3;
          P.sampingR = -P.sampingL;
          P.naik = max(0, s) * 0.22;
          break;
        case 1: // rentang ke atas
          P.lenganL = P.lenganR = -1.5 - s * 1.4;
          break;
        case 2: // jalan di tempat
          P.kakiL = -max(0, s) * 1.2;
          P.kakiR = -max(0, -s) * 1.2;
          P.lenganL = max(0, s) * 0.8 - 0.4;
          P.lenganR = max(0, -s) * 0.8 - 0.4;
          break;
        default: // membungkuk
          P.condong = 0.35 + s * 0.35;
          P.lenganL = P.lenganR = -1.2 - s * 0.6;
      }
      break;
    }
    case 'sapu':
      P.alat = sin(t * 3.4) * 0.45;
      P.lenganR = -1 + P.alat * 0.35;
      P.lenganL = -0.75 - P.alat * 0.35;
      P.sampingL = 0.35;
      P.condong = 0.16;
      P.kepala = 0.25;
      break;
    case 'siram':
      P.lenganR = -1.15;
      P.alat = 0.12 + sin(t * 1.4) * 0.1;
      P.kepala = 0.25;
      break;
    case 'pancing':
      P.alat = max(0, sin(t * 0.7) - 0.85) * 3;
      P.lenganL = P.lenganR = -1.05 - P.alat;
      P.sampingL = 0.35;
      P.sampingR = -0.35;
      break;
    case 'makan': {
      const s = max(0, sin(t * 2.2));
      P.lenganR = -0.9 - s * 1.25;
      P.sampingR = -s * 0.5;
      P.lenganL = -0.95;
      P.kepala = 0.12 + s * 0.08;
      break;
    }
    case 'tendang': {
      const s = sin(t * 5);
      P.kakiR = -s * 1.1;
      P.kakiL = 0.15;
      P.lenganL = -s * 0.7;
      P.lenganR = s * 0.6;
      P.condong = -0.08;
      break;
    }
    case 'palu':
      P.alat = abs(sin(t * 4.5));
      P.lenganR = -0.75 - P.alat * 1.5;
      P.lenganL = -0.8;
      P.condong = 0.18;
      P.kepala = 0.2;
      break;
    case 'baca':
      P.lenganL = P.lenganR = -1.15;
      P.sampingL = 0.3;
      P.sampingR = -0.3;
      P.kepala = 0.32 + sin(t * 0.8) * 0.05;
      break;
    case 'cangkul':
      P.alat = 0.5 + 0.5 * sin(t * 3);
      P.lenganL = P.lenganR = -0.7 - P.alat * 1.7;
      P.sampingL = 0.25;
      P.sampingR = -0.25;
      P.condong = 0.38 - P.alat * 0.3;
      break;
    case 'layani':
      P.lenganR = -1 - sin(t * 5) * 0.28;
      P.lenganL = -1 + sin(t * 5) * 0.28;
      P.sampingR = -0.25 + cos(t * 5) * 0.2;
      P.kepala = 0.16;
      P.toleh = sin(t * 0.7) * 0.4;
      break;
    case 'atur': {
      const k = floor(t / 3) % 3;
      P.lenganR = k === 0 ? -1.6 : k === 1 ? 0 : -2.6 + sin(t * 6) * 0.3;
      P.sampingR = k === 1 ? 1.5 : 0;
      P.sampingL = k === 1 ? -1.5 : 0;
      P.toleh = sin(t * 0.8) * 0.7;
      break;
    }
    case 'ngobrol': {
      const s = sin(t * 1.1) > 0 ? 1 : 0;
      P.lenganR = s * (-0.9 - sin(t * 5) * 0.35);
      P.lenganL = (1 - s) * (-0.35 - sin(t * 3) * 0.15);
      P.kepala = sin(t * 3) * 0.08;
      P.toleh = sin(t * 0.9) * 0.3;
      break;
    }
    case 'tepuk':
      P.lenganL = P.lenganR = -1.3;
      P.sampingL = 0.22 + sin(t * 8) * 0.22;
      P.sampingR = -P.sampingL;
      P.toleh = sin(t * 2) * 0.12;
      break;
    case 'sorak':
      P.lenganL = P.lenganR = -2.7;
      P.sampingL = sin(t * 7) * 0.25;
      P.sampingR = -P.sampingL;
      P.naik = abs(sin(t * 7)) * 0.2;
      break;
    case 'hormat':
      P.lenganR = -2.35;
      P.sampingR = -0.55;
      break;
    case 'gitar':
      P.lenganR = -0.85 + sin(t * 9) * 0.14;
      P.sampingR = -0.55;
      P.lenganL = -1.1;
      P.sampingL = 0.1;
      P.toleh = sin(t * 2) * 0.2;
      break;
    case 'foto':
      P.lenganL = P.lenganR = -1.75;
      P.sampingL = 0.3;
      P.sampingR = -0.3;
      break;
    case 'lambai':
      P.lenganR = -2.8;
      P.sampingR = sin(t * 9) * 0.4;
      break;
    case 'jongkok':
      P.naik = -0.4;
      P.kakiL = -1.1;
      P.kakiR = -0.5;
      P.condong = 0.3;
      P.lenganL = -0.9 - sin(t * 4) * 0.25;
      P.lenganR = -0.9 + sin(t * 4) * 0.25;
      P.kepala = 0.1;
      break;
    case 'pukul':
      P.lenganR = -2.7;
      P.sampingR = 0.2;
      break;
    case 'tarik': {
      const s = sin(t * 2);
      P.lenganL = P.lenganR = -1.35 + s * 0.35;
      P.condong = -0.12 - s * 0.16;
      P.kakiL = -0.35;
      P.kakiR = 0.25;
      break;
    }
    case 'lompat':
      P.naik = abs(sin(t * 5)) * 0.42;
      P.lenganL = P.lenganR = -0.6 - P.naik * 2;
      break;
    case 'layangan':
      P.lenganR = -2 + sin(t * 2.4) * 0.35;
      P.lenganL = -1.5 - sin(t * 2.4) * 0.35;
      P.kepala = -0.45;
      break;
    default:
      P.naik = sin(t * 2) * 0.012;
      P.toleh = sin(t * 0.7) * 0.15;
  }
  if (g === 'duduk') P.lenganL = P.lenganR = -0.4;
  if (duduk !== null) {
    P.kakiL = P.kakiR = -1.5;
    P.naik = duduk - 0.64;
    P.condong *= 0.3;
  }
  return P;
}

/** Emote bernomor (dikirim ke teman satu kelas). 0–5 = roda emote lama; 6–15 bisa dilakukan siswa; 16+ khusus warga. */
export const GAYA_EMOTE: Record<number, { g: Gaya; duduk?: number; alat?: Alat }> = {
  6: { g: 'senam' },
  7: { g: 'sapu', alat: 'sapu' },
  8: { g: 'siram', alat: 'siram' },
  9: { g: 'pancing', alat: 'pancing' },
  10: { g: 'makan', duduk: 0, alat: 'piring' },
  11: { g: 'tepuk', duduk: 0 },
  12: { g: 'tendang', alat: 'bola' },
  13: { g: 'palu', alat: 'palu' },
  14: { g: 'baca', duduk: 0, alat: 'buku' },
  15: { g: 'cangkul', alat: 'cangkul' },
  16: { g: 'layani' },
  17: { g: 'atur' },
  18: { g: 'ngobrol' },
};

export type Alat = 'sapu' | 'siram' | 'pancing' | 'piring' | 'bola' | 'palu' | 'buku' | 'cangkul' | 'gitar' | 'kamera' | 'peti' | 'koper' | 'tas' | 'belanja' | 'kayu' | 'raket' | 'las';
/** Potongan alat: kotak [x, y, z, lebar, tinggi, dalam, warna, putarX, putarZ] di ruang badan. */
export type Potong = [number, number, number, number, number, number, number, number, number];
export const ALAT: Record<Alat, { ayun: 'x' | 'z' | null; bagian: Potong[] }> = {
  sapu: { ayun: 'z', bagian: [[0.12, 0.85, 0.5, 0.06, 1.5, 0.06, 0xb07a45, -0.35, 0], [0.12, 0.16, 0.76, 0.42, 0.3, 0.14, 0xe0b040, -0.35, 0]] },
  siram: { ayun: 'x', bagian: [[0.42, 0.92, 0.72, 0.3, 0.32, 0.34, 0x2fbf71, 0, 0], [0.42, 0.98, 1.02, 0.07, 0.07, 0.42, 0x23945a, -0.4, 0], [0.42, 1.14, 0.7, 0.06, 0.08, 0.3, 0x23945a, 0, 0]] },
  pancing: { ayun: 'x', bagian: [[0, 1.75, 1.55, 0.05, 0.05, 2.5, 0x8b5a3c, -0.5, 0], [0, 1.02, 0.5, 0.1, 0.1, 0.35, 0x1e2a4a, -0.5, 0]] },
  piring: { ayun: null, bagian: [[-0.3, 1.08, 0.58, 0.42, 0.06, 0.42, 0xffffff, 0, 0], [-0.3, 1.14, 0.58, 0.28, 0.1, 0.28, 0xffc93c, 0, 0]] },
  bola: { ayun: null, bagian: [[0.2, 0.2, 0.95, 0.36, 0.36, 0.36, 0xffffff, 0.6, 0.6]] },
  palu: { ayun: 'x', bagian: [[0.42, 1.12, 0.62, 0.07, 0.07, 0.6, 0xb07a45, 0, 0], [0.42, 1.12, 0.94, 0.12, 0.3, 0.14, 0x596273, 0, 0]] },
  buku: { ayun: null, bagian: [[-0.17, 1.12, 0.6, 0.32, 0.42, 0.05, 0x3ba7ff, -0.7, 0], [0.17, 1.12, 0.6, 0.32, 0.42, 0.05, 0xffffff, -0.7, 0]] },
  cangkul: { ayun: 'x', bagian: [[0, 0.95, 0.85, 0.07, 0.07, 1.3, 0xb07a45, 0.25, 0], [0, 0.68, 1.48, 0.3, 0.34, 0.06, 0x596273, 0.25, 0]] },
  gitar: { ayun: null, bagian: [[0.16, 0.98, 0.34, 0.5, 0.46, 0.16, 0xc98a4b, 0, 0.2], [-0.35, 1.12, 0.34, 0.62, 0.09, 0.07, 0x7a4e2d, 0, -0.15]] },
  kamera: { ayun: null, bagian: [[0, 1.72, 0.5, 0.34, 0.24, 0.18, 0x20252f, 0, 0], [0, 1.72, 0.64, 0.16, 0.16, 0.16, 0x596273, 0, 0]] },
  peti: { ayun: null, bagian: [[0, 1.12, 0.72, 0.8, 0.5, 0.55, 0xc98a4b, 0, 0], [0, 1.4, 0.72, 0.66, 0.14, 0.44, 0x2fbf71, 0, 0]] },
  koper: { ayun: null, bagian: [[0.46, 0.42, -0.42, 0.3, 0.68, 0.46, 0x8b5cf6, 0, 0], [0.46, 0.95, -0.32, 0.22, 0.42, 0.05, 0x20252f, 0.25, 0]] },
  tas: { ayun: null, bagian: [[0, 1.16, -0.32, 0.5, 0.58, 0.28, 0xe74c3c, 0, 0], [0, 1.0, -0.48, 0.36, 0.26, 0.1, 0xffc93c, 0, 0]] },
  belanja: { ayun: null, bagian: [[0.46, 0.62, 0.05, 0.34, 0.4, 0.26, 0xff8a3d, 0, 0], [0.46, 0.86, 0.05, 0.24, 0.14, 0.18, 0x2fbf71, 0, 0]] },
  kayu: { ayun: null, bagian: [[0, 1.1, 0.62, 1.1, 0.18, 0.18, 0x8b5a3c, 0, 0], [0, 1.27, 0.55, 1.05, 0.18, 0.18, 0xa06a42, 0, 0], [0, 1.27, 0.72, 1, 0.18, 0.18, 0x7a4e2d, 0, 0]] },
  raket: { ayun: null, bagian: [[0.42, 2.28, 0.32, 0.06, 0.4, 0.06, 0x1e2a4a, 0.3, 0], [0.42, 2.64, 0.42, 0.36, 0.42, 0.04, 0xffc93c, 0.3, 0]] },
  las: { ayun: null, bagian: [[0.3, 1.02, 0.7, 0.12, 0.12, 0.42, 0xff8a3d, 0, 0]] },
};
