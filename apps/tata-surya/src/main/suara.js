/** Suara khas angkasa, dibuat langsung oleh browser. */
import { nada, suara as dasar } from '../../../ekspedisi/src/main/suara.js';

export const suara = {
  ...dasar,
  sel: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => (nada(f, i * 0.07, 0.32, { keras: 0.24 }), nada(f * 2, i * 0.07 + 0.03, 0.2, { tipe: 'sine', keras: 0.07 }))),
  sampel: () => [1047, 1397, 1760, 2093].forEach((f, i) => nada(f, i * 0.055, 0.22, { tipe: 'sine', keras: 0.16 })),
  temu: () => [659, 988, 1319, 1976].forEach((f, i) => (nada(f, i * 0.11, 0.6, { tipe: 'sine', keras: 0.18 }), nada(f / 2, i * 0.11, 0.5, { tipe: 'triangle', keras: 0.12 }))),
  lontar: () => nada(170, 0, 0.55, { tipe: 'sine', keras: 0.3, ke: 900 }),
  panggil: () => [880, 1175].forEach((f, i) => nada(f, i * 0.09, 0.16, { tipe: 'sine', keras: 0.16 })),
  luncur: () => (nada(240, 0, 1.4, { tipe: 'sine', keras: 0.22, ke: 1100 }), nada(120, 0, 1.6, { tipe: 'triangle', keras: 0.16, ke: 420 })),
  jet: () => nada(95 + Math.random() * 30, 0, 0.16, { tipe: 'sawtooth', keras: 0.07, ke: 70 }),
  gerbang: (i) => [0, 7].forEach((n, k) => nada(523 * 2 ** (((i % 12) + n) / 12), k * 0.06, 0.22, { tipe: 'triangle', keras: 0.2 })),
  siap: () => [392, 523, 659, 784, 1047].forEach((f, i) => nada(f, 0.4 + i * 0.12, 0.5, { tipe: 'triangle', keras: 0.2 })),
  roket: () => {
    for (let i = 0; i < 26; i++) nada(46 + Math.random() * 50, i * 0.12, 0.3, { tipe: 'sawtooth', keras: 0.05 + Math.min(0.12, i * 0.007) });
    nada(60, 0.6, 3, { tipe: 'sawtooth', keras: 0.12, ke: 210 });
  },
  warp: () => {
    nada(110, 0, 2.6, { tipe: 'sawtooth', keras: 0.1, ke: 1760 });
    nada(220, 0.1, 2.5, { tipe: 'sine', keras: 0.18, ke: 2640 });
    nada(2200, 2.5, 0.7, { tipe: 'sine', keras: 0.14, ke: 180 });
  },
  darat: () => [98, 65].forEach((f, i) => nada(f, i * 0.09, 0.5, { tipe: 'sine', keras: 0.34, ke: 38 })),
  guntur: (keras) => [0, 0.12, 0.3, 0.55].forEach((t, i) => nada(80 - i * 9, t, 0.9, { tipe: 'sawtooth', keras: 0.09 * keras, ke: 32 })),
  tolak: () => nada(180, 0, 0.18, { tipe: 'square', keras: 0.06, ke: 130 }),
};
