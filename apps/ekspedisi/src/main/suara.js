/** Semua suara dibuat langsung oleh browser (tanpa berkas audio). */
let ctx;
let induk;
let latar;
export let bisu = localStorage.getItem('ekspedisi.bisu') === '1';
export function siapkanSuara() {
  if (!ctx) {
    const A = window.AudioContext ?? window.webkitAudioContext;
    if (!A) return;
    ctx = new A();
    induk = ctx.createGain();
    induk.gain.value = bisu ? 0 : 0.5;
    induk.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
}
export function aturBisu(v) {
  bisu = v;
  localStorage.setItem('ekspedisi.bisu', v ? '1' : '0');
  if (induk) induk.gain.value = v ? 0 : 0.5;
}
export function nada(f, mulai, lama, { tipe = 'triangle', keras = 0.28, ke } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + mulai;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = tipe;
  o.frequency.setValueAtTime(f, t);
  if (ke) o.frequency.exponentialRampToValueAtTime(ke, t + lama);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(keras, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + lama);
  o.connect(g).connect(induk);
  o.start(t);
  o.stop(t + lama + 0.05);
}
export const suara = {
  tekan: () => nada(620, 0, 0.07, { keras: 0.12 }),
  lompat: () => nada(300, 0, 0.18, { tipe: 'sine', keras: 0.2, ke: 640 }),
  buka: () => [392, 523].forEach((f, i) => nada(f, i * 0.07, 0.16, { keras: 0.18 })),
  benar: () => [523, 659, 784, 1047, 1319].forEach((f, i) => nada(f, i * 0.085, 0.34)),
  salah: () => [392, 349].forEach((f, i) => nada(f, i * 0.17, 0.3, { tipe: 'sine', keras: 0.2 })),
  streak: () => [784, 988, 1175, 1568, 1976].forEach((f, i) => nada(f, 0.35 + i * 0.065, 0.3, { tipe: 'square', keras: 0.09 })),
  mulai: () => [523, 523, 523, 784].forEach((f, i) => nada(f, i * 0.2, i === 3 ? 0.7 : 0.16)),
  cebur: () => nada(420, 0, 0.35, { tipe: 'sine', keras: 0.25, ke: 90 }),
  pantul: () => nada(180, 0, 0.32, { tipe: 'sine', keras: 0.3, ke: 900 }),
  mutiara: () => [988, 1319, 1760].forEach((f, i) => nada(f, i * 0.06, 0.25, { tipe: 'sine', keras: 0.2 })),
  gelembung: () => [0, 1, 2].forEach((i) => nada(260 + Math.random() * 260, i * 0.09, 0.09, { tipe: 'sine', keras: 0.07, ke: 900 })),
  luncur: () => nada(240, 0, 1.4, { tipe: 'sine', keras: 0.12, ke: 720 }),
  juara: () => [[523, 0, 0.22], [523, 0.22, 0.1], [523, 0.36, 0.1], [659, 0.5, 0.3], [784, 0.8, 0.3], [659, 1.1, 0.2], [784, 1.3, 0.9], [1047, 1.3, 1.2]].forEach(([f, t, l]) => (nada(f, t, l, { keras: 0.26 }), nada(f / 2, t, l, { tipe: 'sawtooth', keras: 0.06 }))),
};
/** Suara hewan: [frekuensi awal, akhir, mulai, lama, tipe, keras]. */
const HEWAN = {
  trex: [[150, 52, 0, 1.5, 'sawtooth', 0.34], [98, 38, 0.05, 1.7, 'square', 0.16], [210, 70, 0.1, 1.1, 'sawtooth', 0.12]],
  raptor: [[900, 1500, 0, 0.14, 'sawtooth', 0.05], [1100, 700, 0.18, 0.2, 'sawtooth', 0.05]],
  brakio: [[120, 190, 0, 0.9, 'triangle', 0.3], [190, 95, 0.8, 1.2, 'triangle', 0.26]],
  triseratops: [[170, 105, 0, 0.6, 'sawtooth', 0.14], [140, 90, 0.7, 0.5, 'sawtooth', 0.1]],
  pteranodon: [[1500, 850, 0, 0.35, 'sawtooth', 0.045], [1350, 760, 0.42, 0.4, 'sawtooth', 0.035]],
  gajah: [[330, 720, 0, 0.35, 'sawtooth', 0.12], [720, 480, 0.33, 0.7, 'sawtooth', 0.12]],
  harimau: [[130, 74, 0, 0.8, 'sawtooth', 0.2], [96, 60, 0.1, 0.8, 'square', 0.07]],
  ayam: [[620, 780, 0, 0.09, 'triangle', 0.1], [600, 760, 0.17, 0.09, 'triangle', 0.1], [700, 980, 0.36, 0.22, 'triangle', 0.12]],
  kambing: [[430, 400, 0, 0.1, 'sawtooth', 0.07], [450, 400, 0.12, 0.1, 'sawtooth', 0.07], [450, 390, 0.24, 0.3, 'sawtooth', 0.07]],
  paus: [[180, 330, 0, 1.4, 'sine', 0.24], [330, 150, 1.3, 1.6, 'sine', 0.22]],
};
suara.satwa = (jenis, keras = 1) => HEWAN[jenis]?.forEach(([a, b, t, l, tipe, k]) => nada(a, t, l, { tipe, keras: Math.max(0.001, k * keras), ke: b }));
/** Derau panjang yang diulang; `lembut` 0..1 = makin berat bunyinya. */
function derau(lembut) {
  const b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = b.getChannelData(0);
  let l = 0;
  for (let i = 0; i < d.length; i++) d[i] = l = l * lembut + (Math.random() * 2 - 1) * (1 - lembut) * (1 + lembut * 3);
  return b;
}
let rintik;
/** Bunyi hujan yang terus-menerus; kuat 0..1. */
export function hujan(kuat) {
  if (!ctx || (!rintik && kuat < 0.02)) return;
  if (!rintik) {
    const s = ctx.createBufferSource();
    s.buffer = derau(0.35);
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2300;
    f.Q.value = 0.4;
    const g = ctx.createGain();
    g.gain.value = 0;
    s.connect(f).connect(g).connect(induk);
    s.start();
    rintik = { g, kuat: 0 };
  }
  if (Math.abs(rintik.kuat - kuat) < 0.02) return;
  rintik.kuat = kuat;
  rintik.g.gain.setTargetAtTime(kuat < 0.03 ? 0 : kuat * 0.2, ctx.currentTime, 0.4);
}
/** Gemuruh guntur dari jauh: pelan-pelan masuk, tidak mengagetkan. */
export function guntur() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const s = ctx.createBufferSource();
  s.buffer = derau(0.97);
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(260, t);
  f.frequency.exponentialRampToValueAtTime(70, t + 2.8);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.8, t + 0.25);
  g.gain.exponentialRampToValueAtTime(0.35, t + 0.8);
  g.gain.exponentialRampToValueAtTime(0.5, t + 1.1);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 2.9);
  s.connect(f).connect(g).connect(induk);
  s.start(t);
  s.stop(t + 3);
}
/** Debur ombak dan kicau burung; kencangnya mengikuti jarak ke laut (0..1). */
export function suasana(laut, kicau = true) {
  if (!ctx) return;
  if (!latar) {
    const b = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const d = b.getChannelData(0);
    let l = 0;
    for (let i = 0; i < d.length; i++) d[i] = l = l * 0.97 + (Math.random() * 2 - 1) * 0.06;
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.loop = true;
    const g = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    lfo.frequency.value = 0.14;
    lg.gain.value = 0.12;
    g.gain.value = 0;
    lfo.connect(lg).connect(g.gain);
    s.connect(g).connect(induk);
    s.start();
    lfo.start();
    latar = { g, lg, kicau: 0 };
  }
  latar.g.gain.setTargetAtTime(0.05 + laut * 0.3, ctx.currentTime, 0.6);
  latar.lg.gain.setTargetAtTime(0.03 + laut * 0.16, ctx.currentTime, 0.6);
  if (kicau && laut < 0.5 && ctx.currentTime > latar.kicau) {
    latar.kicau = ctx.currentTime + 3 + Math.random() * 6;
    const f = 2100 + Math.random() * 1100;
    for (let i = 0; i < 3; i++) nada(f, i * 0.13, 0.09, { tipe: 'sine', keras: 0.035, ke: f * 1.25 });
  }
}
/** Dipakai game lain yang menambah suaranya sendiri. */
export const audio = () => ({ ctx, induk });
