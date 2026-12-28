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
function nada(f, mulai, lama, { tipe = 'triangle', keras = 0.28, ke } = {}) {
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
/** Debur ombak dan kicau burung; kencangnya mengikuti jarak ke laut (0..1). */
export function suasana(laut) {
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
  if (laut < 0.5 && ctx.currentTime > latar.kicau) {
    latar.kicau = ctx.currentTime + 3 + Math.random() * 6;
    const f = 2100 + Math.random() * 1100;
    for (let i = 0; i < 3; i++) nada(f, i * 0.13, 0.09, { tipe: 'sine', keras: 0.035, ke: f * 1.25 });
  }
}
