/** Suara kota: mesin tiap kendaraan, angin, ombak, hutan, dan bunyi permainan. Dibuat langsung oleh browser, tanpa berkas. */
import { audio, bisu, nada } from '../../../ekspedisi/src/main/suara.js';
import { suara as balap } from '../../../racing/src/main/suara.js';
export { aturMusik, hentiMusik, musik, musikMati } from '../../../racing/src/main/suara.js';

const derau = (ctx) => {
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource();
  s.buffer = b;
  s.loop = true;
  s.start();
  return s;
};
let M = null;
function siapkan() {
  const { ctx, induk } = audio();
  if (!ctx || M) return M;
  const saluran = (tipe, f, q = 0.7) => {
    const g = ctx.createGain();
    const s = ctx.createBiquadFilter();
    [s.type, s.frequency.value, s.Q.value, g.gain.value] = [tipe, f, q, 0];
    s.connect(g).connect(induk);
    return { s, g };
  };
  const mesin = saluran('lowpass', 500);
  const nadaMesin = [1, 1.51, 0.5].map((x, i) => {
    const o = ctx.createOscillator();
    const k = ctx.createGain();
    o.type = i ? 'square' : 'sawtooth';
    k.gain.value = [0.5, 0.16, 0.34][i];
    o.connect(k).connect(mesin.s);
    o.start();
    return [o, x];
  });
  const angin = saluran('bandpass', 700, 0.5);
  const desis = saluran('bandpass', 2400, 2.2);
  const alam = saluran('lowpass', 480, 0.4);
  for (const x of [angin, desis, alam]) derau(ctx).connect(x.s);
  // baling-baling helikopter: angin yang dipotong berirama
  const cacah = ctx.createOscillator();
  const kuat = ctx.createGain();
  const baling = saluran('lowpass', 260, 1.4);
  const potong = ctx.createGain();
  [cacah.type, cacah.frequency.value, kuat.gain.value, potong.gain.value] = ['sawtooth', 11, 0.5, 0.5];
  cacah.connect(kuat).connect(potong.gain);
  derau(ctx).connect(potong).connect(baling.s);
  cacah.start();
  return (M = { ctx, mesin, nadaMesin, angin, desis, alam, baling, cacah });
}
/** Dipanggil beberapa kali per detik. v = 0–1; nada dari jenis kendaraan; zona menentukan suara sekitar. */
export function bunyiJalan({ v = 0, turbo = 0, drift = 0, nada: n = 1, hidup = true, terbang = false, jet = false, baling = false, hover = false, zona = 'kota', hujan = 0, laut = 0 } = {}) {
  const m = siapkan();
  if (!m) return;
  const t = m.ctx.currentTime;
  const ke = (p, x, k = 0.1) => p.setTargetAtTime(x, t, k);
  const f = (hover ? 90 + v * 150 : 44 + v * 112 + turbo * 40) * n;
  for (const [o, x] of m.nadaMesin) ke(o.frequency, f * x, 0.07);
  ke(m.mesin.s.frequency, (hover ? 700 : 300) + v * 850 + turbo * 700);
  ke(m.mesin.g.gain, hidup && n ? (baling ? 0.03 : 0.05) + v * 0.04 : 0);
  ke(m.baling.g.gain, hidup && baling ? 0.34 : 0, 0.3);
  ke(m.cacah.frequency, 9 + v * 4);
  ke(m.angin.g.gain, hidup ? v * v * (terbang ? 0.12 : 0.05) : 0, 0.3);
  ke(m.angin.s.frequency, 500 + v * 900, 0.3);
  ke(m.desis.g.gain, hidup ? drift * 0.045 + turbo * 0.03 + (jet ? 0.07 : 0) : 0, 0.06);
  // ombak naik turun, desir hutan, dan gerimis memakai derau yang sama
  const ombak = laut * (0.05 + 0.035 * Math.sin(t * 0.7));
  ke(m.alam.g.gain, hidup ? ombak + hujan * 0.07 + (zona === 'hutan' ? 0.02 : zona === 'salju' ? 0.03 : 0.008) : 0, 0.5);
  ke(m.alam.s.frequency, hujan ? 2600 : laut > 0.3 ? 520 : 900, 0.6);
  if (hidup && !bisu && zona === 'hutan' && Math.random() < 0.02) kicau();
}
const kicau = () => {
  const d = 2200 + Math.random() * 1500;
  for (let i = 0; i < 3; i++) nada(d + i * 120, i * 0.11, 0.08, { tipe: 'sine', keras: 0.035, ke: d + 500 });
};
export const suara = {
  ...balap,
  langkah: () => nada(95 + Math.random() * 30, 0, 0.05, { tipe: 'triangle', keras: 0.05, ke: 60 }),
  loncat: () => nada(300, 0, 0.14, { tipe: 'sine', keras: 0.07, ke: 520 }),
  cebur: () => [520, 380, 260, 170].forEach((f, i) => nada(f, i * 0.05, 0.22, { tipe: 'sine', keras: 0.12, ke: f * 0.5 })),
  pintu: () => [210, 160].forEach((f, i) => nada(f, i * 0.07, 0.09, { tipe: 'square', keras: 0.05 })),
  koin: () => [1320, 1980].forEach((f, i) => nada(f, i * 0.05, 0.11, { tipe: 'square', keras: 0.04 })),
  gerbang: () => [784, 1175].forEach((f, i) => nada(f, i * 0.07, 0.2, { tipe: 'triangle', keras: 0.14 })),
  klakson: () => [0, 0.17].forEach((t) => (nada(415, t, 0.12, { tipe: 'square', keras: 0.06 }), nada(523, t, 0.12, { tipe: 'square', keras: 0.05 }))),
  misi: () => [392, 523, 659, 784].forEach((f, i) => nada(f, i * 0.09, 0.32, { tipe: 'triangle', keras: 0.13 })),
  lulus: () => [523, 659, 784, 1047, 1319].forEach((f, i) => nada(f, i * 0.1, 0.42, { tipe: 'square', keras: 0.075 })),
  separuh: () => [523, 494, 587].forEach((f, i) => nada(f, i * 0.14, 0.3, { tipe: 'triangle', keras: 0.13 })),
  beli: () => [880, 1175, 1568].forEach((f, i) => nada(f, i * 0.06, 0.16, { tipe: 'sine', keras: 0.13 })),
};
