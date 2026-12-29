/** Suara balap: mesin kart, musik, dan bunyi item. Semuanya dibuat langsung oleh browser, tanpa berkas. */
import { audio, bisu, nada, suara as dasar } from '../../../ekspedisi/src/main/suara.js';
import { AWALAN } from '../../../ekspedisi/src/data/nama.js';

export let musikMati = localStorage.getItem(`${AWALAN}.musik`) === '0';
export function aturMusik(mati) {
  musikMati = mati;
  localStorage.setItem(`${AWALAN}.musik`, mati ? '0' : '1');
}
let mesin;
let bunyiDesis;
/** Bunyi mesin mengikuti kecepatan; v = 0..1, drift 0..1. */
export function bunyiMesin(v, turbo, drift, hidup) {
  const { ctx, induk } = audio();
  if (!ctx) return;
  if (!mesin) {
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 500;
    g.gain.value = 0;
    const o = [1, 1.51, 0.5].map((x, i) => {
      const s = ctx.createOscillator();
      s.type = i ? 'square' : 'sawtooth';
      const k = ctx.createGain();
      k.gain.value = [0.5, 0.16, 0.34][i];
      s.connect(k).connect(f);
      s.start();
      return [s, x];
    });
    f.connect(g).connect(induk);
    const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.loop = true;
    const bf = ctx.createBiquadFilter();
    bf.type = 'bandpass';
    bf.frequency.value = 2400;
    bf.Q.value = 2.2;
    bunyiDesis = ctx.createGain();
    bunyiDesis.gain.value = 0;
    s.connect(bf).connect(bunyiDesis).connect(induk);
    s.start();
    mesin = { g, f, o };
  }
  const t = ctx.currentTime;
  const f = 46 + v * 118 + turbo * 46;
  for (const [s, x] of mesin.o) s.frequency.setTargetAtTime(f * x, t, 0.06);
  mesin.f.frequency.setTargetAtTime(320 + v * 900 + turbo * 700, t, 0.08);
  mesin.g.gain.setTargetAtTime(hidup ? 0.06 + v * 0.05 : 0, t, 0.1);
  bunyiDesis.gain.setTargetAtTime(hidup ? drift * 0.045 + turbo * 0.03 : 0, t, 0.06);
}

// musik: progresi pendek yang berganti nada dasar menurut arena
const AKOR = [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]];
let putar = null;
export function musik(dasarNada = 0, cepat = 138) {
  hentiMusik();
  const { ctx } = audio();
  if (!ctx) return;
  let langkah = 0;
  let nanti = ctx.currentTime + 0.1;
  const f = (n) => 220 * 2 ** ((n + dasarNada) / 12);
  const d = 60 / cepat / 2;
  putar = setInterval(() => {
    if (musikMati || bisu || ctx.state !== 'running' || document.hidden) return void (nanti = ctx.currentTime + 0.1);
    while (nanti < ctx.currentTime + 0.25) {
      const t = nanti - ctx.currentTime;
      const a = AKOR[Math.floor(langkah / 8) % 4];
      const s = langkah % 8;
      if (s % 2 === 0) nada(f(a[0]) / 4, t, d * 1.5, { tipe: 'triangle', keras: 0.15 });
      nada(f(a[[0, 1, 2, 1, 0, 2, 1, 2][s]] + (langkah % 32 > 23 ? 12 : 0)), t, d * 0.9, { tipe: 'square', keras: 0.022 });
      if (s === 2 || s === 6) nada(190, t, 0.08, { tipe: 'square', keras: 0.028, ke: 90 });
      if (langkah % 64 >= 32 && s % 4 === 0) nada(f(a[(langkah / 4) % 3 | 0] + 12), t, d * 3, { tipe: 'sine', keras: 0.07 });
      langkah++;
      nanti += d;
    }
  }, 100);
}
export function hentiMusik() {
  clearInterval(putar);
  putar = null;
}

export const suara = {
  ...dasar,
  hitung: () => nada(440, 0, 0.22, { tipe: 'square', keras: 0.12 }),
  mulai: () => (nada(880, 0, 0.7, { tipe: 'square', keras: 0.13 }), nada(1320, 0.02, 0.6, { keras: 0.12 })),
  kotak: () => [1400, 1900, 2500].forEach((f, i) => nada(f, i * 0.035, 0.13, { tipe: 'sine', keras: 0.15 })),
  dapatItem: () => [660, 880, 1100, 1320].forEach((f, i) => nada(f, i * 0.06, 0.12, { tipe: 'square', keras: 0.07 })),
  nitro: () => (nada(120, 0, 0.9, { tipe: 'sawtooth', keras: 0.15, ke: 640 }), nada(900, 0, 0.5, { tipe: 'sine', keras: 0.09, ke: 2200 })),
  miniTurbo: () => nada(260, 0, 0.35, { tipe: 'sawtooth', keras: 0.1, ke: 820 }),
  perisai: () => [523, 784, 1175].forEach((f, i) => nada(f, i * 0.07, 0.4, { tipe: 'sine', keras: 0.15 })),
  topeng: () => [392, 523, 659, 784, 1047].forEach((f, i) => nada(f, i * 0.08, 0.3, { tipe: 'square', keras: 0.07 })),
  roket: () => nada(300, 0, 0.7, { tipe: 'sawtooth', keras: 0.11, ke: 1200 }),
  bahaya: () => [0, 0.18, 0.36].forEach((t) => nada(1050, t, 0.1, { tipe: 'square', keras: 0.08 })),
  kena: () => (nada(500, 0, 0.6, { tipe: 'sine', keras: 0.25, ke: 110 }), nada(330, 0.1, 0.5, { keras: 0.16, ke: 90 })),
  tahan: () => [900, 1400].forEach((f, i) => nada(f, i * 0.05, 0.25, { tipe: 'sine', keras: 0.2 })),
  jeli: () => nada(240, 0, 0.3, { tipe: 'sine', keras: 0.24, ke: 480 }),
  pental: () => (nada(260, 0, 0.18, { tipe: 'triangle', keras: 0.24, ke: 520 }), nada(420, 0.14, 0.2, { tipe: 'sine', keras: 0.15, ke: 190 })),
  salahArah: () => [620, 440].forEach((f, i) => nada(f, i * 0.16, 0.13, { tipe: 'square', keras: 0.075 })),
  jemput: () => (nada(180, 0, 1, { tipe: 'sawtooth', keras: 0.06, ke: 260 }), [660, 990].forEach((f, i) => nada(f, 0.1 + i * 0.12, 0.25, { tipe: 'sine', keras: 0.13 }))),
  peti: () => [170, 120, 210].forEach((f, i) => nada(f, i * 0.045, 0.12, { tipe: 'square', keras: 0.11, ke: 60 })),
  pagar: () => nada(130, 0, 0.16, { tipe: 'triangle', keras: 0.2, ke: 70 }),
  lompat: () => nada(340, 0, 0.3, { tipe: 'sine', keras: 0.14, ke: 760 }),
  putaran: () => [784, 1047].forEach((f, i) => nada(f, i * 0.12, 0.22, { tipe: 'square', keras: 0.09 })),
  finis: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => nada(f, i * 0.12, 0.34, { tipe: 'square', keras: 0.09 })),
};
