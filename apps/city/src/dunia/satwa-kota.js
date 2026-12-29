/** Bentuk hewan yang hanya ada di Djawas City. Cara merakitnya sama dengan satwa ekspedisi: satu jenis = satu geometri = satu kali gambar. */
import * as alat from '../../../ekspedisi/src/dunia/alat.js';
import { EKOR, KAKI, KEPALA, batang, bentukSatwa, kaki4, kepak, kerucut, kulit, mata, satukan, selaput, semua } from '../../../ekspedisi/src/dunia/satwa-bentuk.js';

const { PI } = Math;
const { bagian } = alat;
const HITAM = 0x15181c;
let halus = 1;
const bola = (r, a = 12, b = 9) => alat.bola(r, Math.max(6, Math.round(a * halus)), Math.max(5, Math.round(b * halus)));
const tabung = (a, b, t, n = 10) => alat.tabung(a, b, t, Math.max(5, Math.round(n * halus)));
const dua = (f) => [-1, 1].map(f);
/** Hewan berkaki empat: badan lonjong, leher, kepala bermoncong, telinga, ekor. */
function berkaki({ w, wm = w, r, y, p, kepala: [ky, kz, kr], moncong = 1, telinga, hidung = HITAM, ekor, kaki, leher = 0.75, lagi = [], dikepala = [] }) {
  const poros = [0, y + r * 0.3, p * 0.36];
  return satukan([
    bagian(bola(r, 18, 12), w, { p: [0, y, 0], s: [0.86, 1, p / (2 * r)] }),
    bagian(bola(r * 0.92, 12, 9), w, { p: [0, y + r * 0.02, -p * 0.26], s: [0.95, 1, 1] }),
    semua([
      batang([0, y + r * 0.1, p * 0.3], [0, ky - kr * 0.2, kz - kr * 0.3], r * leher, kr * 0.75, w), bagian(bola(kr, 14, 10), w, { p: [0, ky, kz], s: [0.95, 0.95, 1.05] }),
      bagian(bola(kr * 0.56, 10, 8), wm, { p: [0, ky - kr * 0.26, kz + kr * (0.6 + 0.35 * moncong)], s: [0.9, 0.75, 0.75 + moncong * 0.55] }), bagian(bola(kr * 0.17, 7, 6), hidung, { p: [0, ky - kr * 0.1, kz + kr * (1.02 + 0.65 * moncong)], s: [1.3, 0.9, 0.8] }),
      mata(kr * 0.62, ky + kr * 0.22, kz + kr * 0.66, kr * 0.15), telinga(ky, kz, kr), dikepala,
    ], KEPALA, poros, 0.75),
    ekor, kaki4({ zd: p * 0.31, zb: -p * 0.33, y: y - r * 0.25, w, ...kaki }), lagi,
  ]);
}
const runcing = (w, dalam, t = 0.95) => (ky, kz, kr) => dua((s) => [kerucut(kr * 0.36, kr * t, w, { p: [s * kr * 0.56, ky + kr * 0.98, kz - kr * 0.1], r: [0, 0, -s * 0.22] }, 6), kerucut(kr * 0.2, kr * t * 0.7, dalam, { p: [s * kr * 0.55, ky + kr * 0.94, kz + kr * 0.05], r: [0.1, 0, -s * 0.22] }, 5)]);
const bulat = (w) => (ky, kz, kr) => dua((s) => bagian(bola(kr * 0.3, 8, 6), w, { p: [s * kr * 0.66, ky + kr * 0.78, kz - kr * 0.1], s: [1, 1, 0.5] }));

function kucing() {
  const oranye = kulit(0xd98a3d, 0xf6e2c4, 0.17, 0.3);
  const belang = (x, y, z) => (y > 0.24 && Math.sin(z * 42) > 0.55 ? alat.warna(0xa85f22) : oranye(x, y, z));
  return berkaki({ w: belang, wm: 0xfbf1e2, r: 0.105, y: 0.255, p: 0.44, kepala: [0.4, 0.27, 0.088], moncong: 0.15, hidung: 0xd97b7b, telinga: runcing(0xd98a3d, 0xf0b9a4), kaki: { x: 0.062, r: 0.022, telapak: 0xfbf1e2, ayun: 0.7 }, ekor: semua([batang([0, 0.3, -0.2], [0, 0.42, -0.36], 0.026, 0.023, 0xd98a3d, 7), batang([0, 0.42, -0.36], [0, 0.56, -0.38], 0.023, 0.02, 0xa85f22, 7)], EKOR, [0, 0.3, -0.2], 0.55) });
}
function anjing() {
  const w = kulit(0xc58a4e, 0xf5ead8, 0.36, 0.54);
  return berkaki({ w, wm: 0xf7eedd, r: 0.17, y: 0.48, p: 0.78, kepala: [0.76, 0.46, 0.135], moncong: 0.75, telinga: runcing(0xb4783e, 0xf0c9a8), kaki: { x: 0.1, r: 0.036, telapak: 0xf7eedd, ayun: 0.65 }, ekor: semua([batang([0, 0.58, -0.36], [0, 0.78, -0.45], 0.05, 0.045, 0xc58a4e, 7), batang([0, 0.78, -0.45], [0, 0.82, -0.33], 0.045, 0.025, 0xf5ead8, 7)], EKOR, [0, 0.58, -0.36], 0.8), lagi: [bagian(tabung(0.105, 0.115, 0.045, 12), 0xd23b3b, { p: [0, 0.63, 0.35], r: [0.75, 0, 0] })] });
}
function rubah() {
  const w = kulit(0xf3f7fc, 0xffffff, 0.2, 0.4, 0.07);
  return berkaki({ w, r: 0.15, y: 0.37, p: 0.66, kepala: [0.56, 0.4, 0.12], moncong: 0.8, telinga: runcing(0xe9eff7, 0xc9d2de, 0.85), kaki: { x: 0.085, r: 0.03, telapak: 0xdfe6ef, ayun: 0.7 }, ekor: semua([batang([0, 0.4, -0.3], [0, 0.3, -0.56], 0.06, 0.1, 0xf3f7fc), batang([0, 0.3, -0.56], [0, 0.26, -0.78], 0.1, 0.03, 0xffffff)], EKOR, [0, 0.4, -0.3], 0.4) });
}
function beruang() {
  const w = kulit(0xf4efe2, 0xffffff, 0.6, 1, 0.08);
  return berkaki({ w, r: 0.5, y: 0.98, p: 1.95, kepala: [1.28, 1.2, 0.27], moncong: 0.7, leher: 0.66, telinga: bulat(0xf0eadb), kaki: { x: 0.3, r: 0.14, telapak: 0xe6dfcf, ayun: 0.42, lebar: 1.15 }, ekor: bagian(bola(0.1, 8, 6), 0xf4efe2, { p: [0, 1.12, -1] }) });
}
function sapi() {
  const dasar = kulit(0xf7f4ee, 0xffffff, 0.6, 1);
  const w = (x, y, z) => (Math.sin(x * 5.1 + 1) + Math.sin(z * 4.3 + 0.6) + Math.sin(y * 6 + z * 2) > 0.75 ? alat.warna(0x2c2622) : dasar(x, y, z));
  return berkaki({
    w, wm: 0xe9b8a4, r: 0.42, y: 0.98, p: 1.75, kepala: [1.28, 1.13, 0.2], moncong: 1, hidung: 0x8d5a4c, telinga: (ky, kz, kr) => dua((s) => [bagian(bola(0.1, 8, 6), 0x2c2622, { p: [s * 0.25, ky + 0.06, kz - 0.06], s: [1.3, 0.6, 0.45] }), batang([s * 0.1, ky + kr * 0.8, kz - 0.05], [s * 0.2, ky + kr * 1.6, kz], 0.03, 0.012, 0xe9dfc6, 6)]),
    kaki: { x: 0.24, r: 0.07, telapak: 0x3a302a, ayun: 0.45 }, ekor: semua([batang([0, 1.2, -0.85], [0, 0.62, -0.96], 0.028, 0.02, 0xf7f4ee, 6), bagian(bola(0.06, 7, 6), 0x2c2622, { p: [0, 0.58, -0.96], s: [1, 1.6, 1] })], EKOR, [0, 1.2, -0.85], 0.5), lagi: [bagian(bola(0.16, 9, 7), 0xf0bfae, { p: [0, 0.6, -0.42], s: [1, 0.6, 1.1] })],
  });
}
function kelinci() {
  const w = kulit(0xb9a48c, 0xf5efe6, 0.08, 0.2);
  return satukan([
    bagian(bola(0.12, 14, 10), w, { p: [0, 0.14, -0.02], s: [0.88, 0.95, 1.3] }), bagian(bola(0.045, 8, 6), 0xffffff, { p: [0, 0.16, -0.18] }),
    semua([bagian(bola(0.08, 12, 9), w, { p: [0, 0.27, 0.13] }), bagian(bola(0.04, 8, 6), 0xf5efe6, { p: [0, 0.245, 0.19] }), bagian(bola(0.013, 6, 5), 0xd98a8a, { p: [0, 0.262, 0.227] }), mata(0.062, 0.29, 0.165, 0.014), dua((s) => [batang([s * 0.03, 0.33, 0.11], [s * 0.055, 0.5, 0.06], 0.024, 0.017, 0xb9a48c, 6), batang([s * 0.032, 0.34, 0.122], [s * 0.054, 0.48, 0.075], 0.014, 0.01, 0xe8b9b0, 5)])], KEPALA, [0, 0.2, 0.08], 0.7),
    dua((s) => [semua([bagian(bola(0.06, 9, 7), w, { p: [s * 0.08, 0.1, -0.07], s: [0.7, 1, 1.2] }), bagian(bola(0.03, 7, 5), 0xf5efe6, { p: [s * 0.08, 0.025, -0.02], s: [0.9, 0.7, 2.1] })], KAKI, [s * 0.08, 0.12, -0.08], 0.5), semua([batang([s * 0.045, 0.11, 0.1], [s * 0.045, 0.02, 0.12], 0.022, 0.018, 0xf5efe6, 6)], KAKI, [s * 0.045, 0.12, 0.1], 0.5, PI)]),
  ]);
}
function pinguin() {
  const w = (x, y, z) => alat.warna(z > 0.05 + Math.abs(x) * 0.5 && y < 0.72 ? 0xf8fbff : 0x20262f);
  return satukan([
    bagian(alat.bola(0.23, Math.max(12, 20 * halus), Math.max(10, 16 * halus)), w, { p: [0, 0.42, 0], s: [0.92, 1.55, 0.88] }),
    semua([bagian(bola(0.145, 14, 11), 0x20262f, { p: [0, 0.83, 0.01] }), dua((s) => bagian(bola(0.06, 9, 7), 0xffc53d, { p: [s * 0.095, 0.8, 0.055], s: [0.7, 1.2, 0.8] })), kerucut(0.035, 0.15, 0xf08a24, { p: [0, 0.82, 0.19], r: [PI / 2 + 0.1, 0, 0] }), mata(0.075, 0.875, 0.105, 0.018)], KEPALA, [0, 0.72, 0], 0.7),
    dua((s) => semua([bagian(bola(0.15, 9, 7), 0x20262f, { p: [s * 0.235, 0.42, -0.01], s: [0.24, 1.35, 0.62], r: [0, 0, s * 0.2] })], KAKI, [s * 0.2, 0.62, 0], 0.5, s > 0 ? PI : 0)),
    dua((s) => semua([bagian(bola(0.07, 9, 6), 0xf08a24, { p: [s * 0.09, 0.03, 0.08], s: [0.95, 0.42, 1.5] })], KAKI, [s * 0.09, 0.2, 0], 0.55, s > 0 ? PI : 0)),
    kerucut(0.06, 0.16, 0x20262f, { p: [0, 0.12, -0.2], r: [-2.2, 0, 0] }),
  ]);
}
function anjinglaut() {
  const w = kulit(0x7f8a96, 0xd9e0e6, 0.08, 0.42);
  return satukan([
    bagian(alat.bola(0.27, Math.max(12, 20 * halus), Math.max(8, 13 * halus)), w, { p: [0, 0.27, 0], s: [1, 0.92, 2.3] }), batang([0, 0.24, -0.4], [0, 0.14, -0.86], 0.18, 0.06, w),
    semua([batang([0, 0.3, 0.36], [0, 0.58, 0.6], 0.21, 0.15, w), bagian(bola(0.17, 13, 10), w, { p: [0, 0.62, 0.64] }), dua((s) => bagian(bola(0.065, 9, 7), 0xe8edf1, { p: [s * 0.045, 0.575, 0.79] })), bagian(bola(0.03, 7, 6), HITAM, { p: [0, 0.625, 0.825] }), mata(0.098, 0.68, 0.755, 0.034)], KEPALA, [0, 0.3, 0.3], 0.35),
    dua((s) => [semua([bagian(bola(0.16, 9, 7), 0x6b7581, { p: [s * 0.33, 0.08, 0.22], s: [1.25, 0.28, 0.66], r: [0, s * 0.5, 0] })], KAKI, [s * 0.2, 0.16, 0.2], 0.4), semua([bagian(bola(0.13, 9, 7), 0x6b7581, { p: [s * 0.1, 0.13, -0.98], s: [0.6, 0.24, 1.3], r: [0, s * 0.35, 0] })], EKOR, [0, 0.14, -0.8], 0.35)]),
  ]);
}
function penyu() {
  const kulitP = kulit(0x6f8f52, 0xd6d9a4, 0.06, 0.24);
  const cangkang = (x, y, z) => alat.warna(Math.abs(Math.sin(x * 13)) < 0.24 || Math.abs(Math.sin(z * 10 + 0.8)) < 0.22 ? 0x4c5a30 : 0x8a7a3e);
  return satukan([
    bagian(alat.bola(0.42, 20, 12), cangkang, { p: [0, 0.22, 0], s: [0.92, 0.46, 1.18] }), bagian(bola(0.4, 14, 7), 0xd6cf98, { p: [0, 0.16, 0], s: [0.96, 0.24, 1.2] }),
    semua([batang([0, 0.18, 0.4], [0, 0.26, 0.62], 0.09, 0.08, kulitP), bagian(bola(0.115, 12, 9), kulitP, { p: [0, 0.28, 0.68], s: [0.9, 0.85, 1.15] }), mata(0.078, 0.32, 0.74, 0.02)], KEPALA, [0, 0.2, 0.42], 0.3),
    dua((s) => [semua([bagian(bola(0.2, 10, 7), kulitP, { p: [s * 0.5, 0.1, 0.3], s: [1.35, 0.2, 0.55], r: [0, s * 0.7, 0] })], KAKI, [s * 0.32, 0.14, 0.26], 0.5, s > 0 ? PI : 0), semua([bagian(bola(0.13, 9, 6), kulitP, { p: [s * 0.34, 0.09, -0.42], s: [1, 0.25, 0.8] })], KAKI, [s * 0.26, 0.12, -0.38], 0.5, s > 0 ? 0 : PI)]),
  ]);
}
/** Burung kecil: di tanah sayapnya terlipat, di udara terbentang dan mengepak. */
function burung({ atas, perut, kepala, paruh, sayap, ujung, r, kaki }, terbang) {
  const w = kulit(atas, perut, r * 1.4, r * 2.2, 0.08);
  const y = terbang ? 0 : r * 1.9;
  return satukan([
    bagian(bola(r, 13, 9), terbang ? kulit(atas, perut, -r * 0.4, r * 0.4, 0.08) : w, { p: [0, y, 0], s: [0.8, 0.85, 1.55], r: [terbang ? 0 : -0.25, 0, 0] }), kerucut(r * 0.62, r * 1.5, atas, { p: [0, y - r * 0.05, -r * 1.9], r: [-PI / 2, 0, 0], s: [1, 1, 0.35] }, 6),
    semua([batang([0, y + r * 0.2, r * 0.9], [0, y + r * (terbang ? 0.45 : 1.15), r * 1.45], r * 0.55, r * 0.42, kepala, 7), bagian(bola(r * 0.52, 11, 8), kepala, { p: [0, y + r * (terbang ? 0.5 : 1.25), r * 1.55] }), kerucut(r * 0.16, r * 0.62, paruh, { p: [0, y + r * (terbang ? 0.45 : 1.18), r * 2.2], r: [PI / 2, 0, 0] }, 6), mata(r * 0.4, y + r * (terbang ? 0.62 : 1.37), r * 1.75, r * 0.1)], KEPALA, [0, y + r * 0.2, r * 0.9], terbang ? 0 : 1.1),
    terbang
      ? kepak((s) => { const d = [[0, r * 0.7], [s * r * 2.6, r * 1], [s * r * 5.2, r * 0.1]]; const b = [[0, -r * 0.9], [s * r * 2.6, -r * 0.55], [s * r * 5.2, -r * 0.3]]; return [selaput(d.slice(0, 2), b.slice(0, 2), sayap, y + r * 0.3), selaput(d.slice(1), b.slice(1), ujung, y + r * 0.3)]; }, r * 0.3, y + r * 0.3, 0, 0.75)
      : [dua((s) => [bagian(bola(r * 0.8, 10, 7), sayap, { p: [s * r * 0.62, y + r * 0.1, -r * 0.35], s: [0.3, 0.72, 1.7], r: [-0.25, 0, 0] }), kerucut(r * 0.2, r * 0.9, ujung, { p: [s * r * 0.55, y - r * 0.2, -r * 1.9], r: [-PI / 2 - 0.15, 0, 0] }, 5)]), dua((s) => semua([batang([s * r * 0.35, r * 1.2, 0], [s * r * 0.35, r * 0.06, r * 0.1], r * 0.09, r * 0.07, kaki, 5), bagian(bola(r * 0.2, 6, 5), kaki, { p: [s * r * 0.35, r * 0.06, r * 0.28], s: [1.1, 0.3, 1.5] })], KAKI, [s * r * 0.35, r * 1.2, 0], 0.7, s > 0 ? PI : 0))],
  ]);
}
const CAMAR = { atas: 0xf4f7fa, perut: 0xffffff, kepala: 0xffffff, paruh: 0xf3a82a, sayap: 0xa9b6c4, ujung: 0x2a2f38, kaki: 0xf3a82a, r: 0.13 };
const MERPATI = { atas: 0x8f9bab, perut: 0xb7c0cb, kepala: 0x4f6a78, paruh: 0x3a3a3f, sayap: 0xaab4c1, ujung: 0x59636f, kaki: 0xd46a5c, r: 0.095 };
function lumba() {
  const w = kulit(0x5b7690, 0xeef3f7, -0.12, 0.14, 0.06);
  return satukan([
    bagian(alat.bola(0.34, 20, 13), w, { s: [0.88, 0.95, 2.7] }), batang([0, 0.02, -0.6], [0, 0.03, -1.35], 0.24, 0.07, w),
    bagian(bola(0.22, 13, 10), w, { p: [0, 0.04, 0.78] }), batang([0, -0.04, 0.9], [0, -0.06, 1.24], 0.09, 0.055, w), mata(0.2, 0.05, 0.84, 0.026),
    kerucut(0.17, 0.42, 0x4d667e, { p: [0, 0.42, -0.08], r: [-0.6, 0, 0], s: [0.28, 1, 1.2] }), dua((s) => bagian(bola(0.18, 9, 6), 0x4d667e, { p: [s * 0.4, -0.14, 0.3], s: [1.2, 0.2, 0.55], r: [0, s * 0.6, s * 0.35] })),
    semua(dua((s) => bagian(bola(0.2, 9, 6), 0x4d667e, { p: [s * 0.2, 0.03, -1.45], s: [1.15, 0.18, 0.6], r: [0, -s * 0.55, 0] })), EKOR, [0, 0.03, -1.3], 0.15),
  ]);
}
function ikan() {
  const w = (x, y, z) => alat.warna(Math.abs(z - 0.07) < 0.025 || Math.abs(z + 0.07) < 0.022 ? 0xffffff : 0xff8a24);
  return satukan([bagian(alat.bola(0.13, 14, 12), w, { s: [0.42, 0.85, 1.35] }), semua([kerucut(0.1, 0.13, 0xffb03a, { p: [0, 0, -0.22], r: [PI / 2, 0, 0], s: [0.25, 1, 1] }, 6)], EKOR, [0, 0, -0.16], 1.4), kerucut(0.07, 0.11, 0xffb03a, { p: [0, 0.12, -0.02], r: [-0.5, 0, 0], s: [0.2, 1, 1] }, 5), mata(0.042, 0.025, 0.12, 0.016)]);
}
function robot() {
  return satukan([
    bagian(alat.kotak(0.5, 0.42, 0.72), 0xf2f5f9, { p: [0, 0.42, 0] }), bagian(alat.kotak(0.52, 0.06, 0.74), 0x2fa8c8, { p: [0, 0.6, 0] }), bagian(alat.kotak(0.4, 0.16, 0.03), 0x111a26, { p: [0, 0.46, 0.37] }), dua((s) => bagian(bola(0.04, 9, 7), 0x5ff0ff, { p: [s * 0.1, 0.47, 0.385] })),
    batang([0.18, 0.62, -0.26], [0.18, 1.05, -0.3], 0.012, 0.012, 0x7d8896, 5), bagian(bola(0.04, 8, 6), 0xff7a3d, { p: [0.18, 1.08, -0.3] }), [-0.24, 0, 0.24].map((z) => dua((s) => bagian(tabung(0.12, 0.12, 0.08, 12), 0x23272e, { p: [s * 0.27, 0.12, z], r: [0, 0, PI / 2] }))),
  ]);
}
const BENTUK = { kucing, anjing, rubah, beruang, sapi, kelinci, pinguin, anjinglaut, penyu, lumba, ikan, robot, camar: () => burung(CAMAR), merpati: () => burung(MERPATI), camarT: () => burung(CAMAR, true), merpatiT: () => burung(MERPATI, true) };
const simpan = new Map();
/** Geometri hewan; akhiran T = burung yang sedang terbang. */
export function bentukHewan(jenis, ringan = false) {
  const kunci = `${jenis}${ringan}`;
  if (!simpan.has(kunci)) {
    halus = ringan ? 0.6 : 1;
    const g = BENTUK[jenis]?.() ?? bentukSatwa(jenis, ringan);
    g.userData.tetap = true;
    simpan.set(kunci, g);
  }
  return simpan.get(kunci);
}
