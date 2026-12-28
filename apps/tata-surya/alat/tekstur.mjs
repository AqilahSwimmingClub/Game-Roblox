/**
 * Membuat semua gambar di public/tekstur/ (permukaan planet, bintang, awan Jupiter, cincin Saturnus) dengan hitungan, tanpa foto berhak cipta.
 * Bumi: foto "Blue Marble" NASA (domain publik) dari paket npm three-globe. Pakai: node alat/tekstur.mjs <earth-blue-marble.jpg>
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const keluar = new URL('../public/tekstur/', import.meta.url).pathname;
const bumi = process.argv[2] && `data:image/jpeg;base64,${fs.readFileSync(process.argv[2]).toString('base64')}`;
const b = await chromium.launch();
const p = await b.newPage();
p.on('console', (m) => console.log(m.text()));
const hasil = await p.evaluate(async (bumi) => {
  const { floor, sin, cos, PI, min, max, abs, sqrt, hypot, exp } = Math;
  const jepit = (v, a = 0, b = 1) => min(b, max(a, v));
  const halus = (a, b, v) => ((v = jepit((v - a) / (b - a))), v * v * (3 - 2 * v));
  const acak = (n) => {
    let s = n >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const h = (i, j, s) => {
    let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1274126177);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  /** Derau gradien yang bersambung di tepi: berulang tiap px × py. */
  const derau = (x, y, px, py, s) => {
    const i = floor(x), j = floor(y), u = x - i, v = y - j;
    const m = (a, n) => ((a % n) + n) % n;
    const g = (a, b) => {
      const t = h(m(i + a, px), m(j + b, py), s) * 2 * PI;
      return cos(t) * (u - a) + sin(t) * (v - b);
    };
    const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    const a = f(u), c = f(v);
    return (1 - c) * ((1 - a) * g(0, 0) + a * g(1, 0)) + c * ((1 - a) * g(0, 1) + a * g(1, 1));
  };
  const fbm = (u, v, p, okt, s, py = p, k = 0.5) => {
    let n = 0, a = 1, t = 0, q = 1;
    for (let o = 0; o < okt; o++, q *= 2, a *= k) (n += derau(u * p * q, v * py * q, p * q, py * q, s + o) * a), (t += a);
    return (n / t) * 1.5; // kira-kira −1..1
  };
  const gambar = (w, t, f, mutu = 0.86) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: t });
    const g = c.getContext('2d');
    const d = g.createImageData(w, t);
    for (let y = 0; y < t; y++)
      for (let x = 0; x < w; x++) {
        const [r, gg, b, a = 1] = f(x / w, y / t, x, y);
        const i = (y * w + x) * 4;
        d.data[i] = r * 255; d.data[i + 1] = gg * 255; d.data[i + 2] = b * 255; d.data[i + 3] = a * 255;
      }
    g.putImageData(d, 0, 0);
    return { c, g, url: (m = mutu) => c.toDataURL('image/webp', m) };
  };
  const out = {};
  const N = 512;
  /** Dari peta ketinggian → gambar warna dan gambar normal. */
  const tanah = (nama, tinggi, warna, kuat) => {
    const H = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = tinggi(x / N, y / N);
    const at = (x, y) => H[((y + N) % N) * N + ((x + N) % N)];
    out[`${nama}-warna`] = gambar(N, N, (u, v, x, y) => {
      // lekukan sedikit lebih gelap (cahaya sulit masuk)
      const rata = (at(x - 5, y) + at(x + 5, y) + at(x, y - 5) + at(x, y + 5)) / 4;
      const ao = jepit(1 + (at(x, y) - rata) * 5, 0.62, 1.22);
      return warna(u, v, at(x, y)).map((w) => jepit(w * ao));
    }).url();
    out[`${nama}-normal`] = gambar(N, N, (_u, _v, x, y) => {
      const dx = (at(x - 1, y) - at(x + 1, y)) * kuat, dy = (at(x, y - 1) - at(x, y + 1)) * kuat;
      const l = hypot(dx, dy, 1);
      return [dx / l / 2 + 0.5, -dy / l / 2 + 0.5, 1 / l / 2 + 0.5];
    }).url(0.92);
  };
  const jarakT = (a, b) => { const d = abs(a - b); return min(d, 1 - d); };
  const cekungan = (benih, n, r0, r1) => {
    const r = acak(benih);
    return Array.from({ length: n }, () => ({ x: r(), y: r(), r: r0 + (r1 - r0) * r() ** 3, k: 0.5 + r() * 0.5 }));
  };
  const kawah = (daftar) => (u, v) => {
    let t = 0;
    for (const c of daftar) {
      const d = hypot(jarakT(u, c.x), jarakT(v, c.y)) / c.r;
      if (d < 1.7) t += c.k * c.r * (d < 1 ? (d * d - 1) * 1.1 + 0.32 * exp(-((d - 1) ** 2) * 18) : 0.32 * exp(-((d - 1) ** 2) * 9));
    }
    return t;
  };
  const kerikil = (daftar) => (u, v) => {
    let t = 0;
    for (const c of daftar) {
      const d = hypot(jarakT(u, c.x), jarakT(v, c.y)) / c.r;
      if (d < 1) t = max(t, sqrt(1 - d * d) * c.r * c.k);
    }
    return t;
  };

  // Bulan: debu abu-abu, kawah mikro, kerikil
  {
    const kw = kawah(cekungan(3, 90, 0.008, 0.075));
    const kr = kerikil(cekungan(8, 420, 0.002, 0.012));
    tanah('bulan', (u, v) => fbm(u, v, 5, 6, 11) * 0.03 + kw(u, v) * 1.1 + kr(u, v) * 1.3 + fbm(u, v, 90, 2, 31) * 0.0035, (u, v, t) => {
      const g = 0.6 + fbm(u, v, 4, 5, 51) * 0.13 + fbm(u, v, 60, 3, 71) * 0.1 + t * 1.2;
      return [g * 1.0, g * 0.985, g * 0.96];
    }, 95);
  }
  // Mars: pasir beriak ditiup angin, batu kecil
  {
    const kr = kerikil(cekungan(18, 520, 0.002, 0.016));
    tanah('mars', (u, v) => {
      const lengkung = fbm(u, v, 3, 3, 5) * 0.9;
      const riak = sin((v * 15 + lengkung) * 2 * PI) * 0.5 + 0.5;
      return fbm(u, v, 5, 5, 21) * 0.028 + riak ** 1.6 * 0.011 * halus(-0.45, 0.35, fbm(u, v, 3, 2, 91)) + kr(u, v) * 1.5 + fbm(u, v, 100, 2, 33) * 0.0028;
    }, (u, v, t) => {
      const g = 0.86 + fbm(u, v, 4, 5, 44) * 0.2 + fbm(u, v, 70, 3, 61) * 0.12 + t * 2;
      const gelap = halus(0.1, 0.6, fbm(u, v, 5, 4, 81));
      return [g * (0.96 - gelap * 0.18), g * (0.63 - gelap * 0.1), g * (0.43 - gelap * 0.04)];
    }, 95);
  }
  // Es: retakan halus, permukaan licin, bercak salju
  {
    const r = acak(77);
    const T = Array.from({ length: 34 }, () => [r(), r()]);
    const retak = (u, v) => {
      let a = 9, b = 9;
      const gu = u + fbm(u, v, 6, 3, 7) * 0.02, gv = v + fbm(u, v, 6, 3, 17) * 0.02;
      for (const [x, y] of T) { const d = hypot(jarakT((gu + 1) % 1, x), jarakT((gv + 1) % 1, y)); if (d < a) (b = a), (a = d); else if (d < b) b = d; }
      return b - a;
    };
    const kr = kerikil(cekungan(28, 260, 0.002, 0.013));
    tanah('es', (u, v) => fbm(u, v, 5, 5, 41) * 0.024 - exp(-retak(u, v) * 95) * 0.022 + kr(u, v) * 1.2 + fbm(u, v, 80, 2, 35) * 0.0022, (u, v) => {
      const s = halus(-0.2, 0.45, fbm(u, v, 4, 5, 55));
      const c = exp(-retak(u, v) * 70);
      const g = 0.8 + fbm(u, v, 60, 3, 65) * 0.09;
      return [g * (0.74 + s * 0.27) - c * 0.24, g * (0.88 + s * 0.16) - c * 0.12, g * (1.04 + s * 0.04) - c * 0.01];
    }, 80);
  }
  // panel logam stasiun: sambungan pelat dan goresan
  {
    const r = acak(9);
    const pelat = [];
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) pelat.push(0.86 + r() * 0.14);
    const tepi = (u, v) => { const a = min((u * 4) % 1, 1 - ((u * 4) % 1)), b = min((v * 4) % 1, 1 - ((v * 4) % 1)); return min(a, b); };
    tanah('logam', (u, v) => -halus(0.035, 0.012, tepi(u, v)) * 0.012 + (hypot(((u * 4) % 1) - 0.1, ((v * 4) % 1) - 0.1) < 0.022 || hypot(((u * 4) % 1) - 0.9, ((v * 4) % 1) - 0.9) < 0.022 ? 0.008 : 0), (u, v) => {
      const g = pelat[floor(v * 4) * 4 + floor(u * 4)] + fbm(u, v, 5, 5, 3) * 0.07 + derau(u * 6, v * 200, 6, 200, 4) * 0.05 - halus(0.04, 0.01, tepi(u, v)) * 0.35;
      return [g * 0.97, g * 0.985, g];
    }, 60);
  }
  // langit penuh bintang dengan Bimasakti
  {
    const W = 2048, T = 1024;
    const { g, url } = gambar(W, T, (u, v) => {
      const b = (v - 0.5 - 0.17 * sin(u * 2 * PI + 0.7)) * 2;
      const pita = exp(-(b * b) * 26), inti = exp(-(b * b) * 90) * (0.4 + 0.6 * exp(-((u - 0.62) ** 2) * 34));
      const awan = halus(-0.55, 0.75, fbm(u, v, 8, 6, 5, 4)), debu = halus(0.02, 0.5, fbm(u, v, 12, 6, 25, 6)) * exp(-(b * b) * 160);
      const t = (pita * 0.12 * awan + inti * 0.34 * awan) * (1 - debu * 0.8);
      const n = halus(0.15, 0.9, fbm(u, v, 4, 5, 65, 2)) * 0.018;
      return [t * 0.95 + n * 0.8 + 0.004, t * 0.86 + n * 0.5 + 0.005, t * 0.98 + n * 1.5 + 0.012];
    });
    const r = acak(5);
    const W2 = ['#fff', '#cfe0ff', '#ffe9cf', '#ffd2b0', '#e6eeff'];
    for (let i = 0; i < 5200; i++) {
      const x = r() * W, lat = Math.asin(r() * 2 - 1) / PI + 0.5, dekat = r() < 0.4;
      const y = dekat ? (0.5 + 0.17 * sin((x / W) * 2 * PI + 0.7) + (r() + r() + r() - 1.5) * 0.12) * T : lat * T;
      const m = r() ** 9;
      g.globalAlpha = 0.25 + r() * 0.75;
      g.fillStyle = W2[floor(r() * 5)];
      const l = 1 / max(0.3, sin((y / T) * PI)); // bintang tetap bulat di dekat kutub
      g.beginPath(); g.ellipse(x, y, (0.4 + m * 0.75) * l, 0.4 + m * 0.75, 0, 0, 7); g.fill();
      if (m > 0.8) { const q = g.createRadialGradient(x, y, 0, x, y, 9); q.addColorStop(0, 'rgba(190,215,255,.5)'); q.addColorStop(1, 'rgba(190,215,255,0)'); g.globalAlpha = 0.7; g.fillStyle = q; g.fillRect(x - 9, y - 9, 18, 18); }
    }
    out.bintang = url(0.88);
  }
  // awan Jupiter: R bentuk besar, G gumpalan, B serat
  out.awan = gambar(512, 512, (u, v) => {
    const l = fbm(u, v, 3, 4, 13) * 0.22, m = fbm(u, v, 3, 4, 23) * 0.22;
    const s = (n) => jepit(n * 0.62 + 0.5);
    return [s(fbm(u + l, v + m, 4, 6, 3)), s(1 - abs(fbm(u + m, v + l, 6, 6, 43)) * 2.6), s(fbm(u + l * 0.6, v + m * 0.2, 3, 6, 63, 14))];
  }, 0.9).url();
  // pita Saturnus (lintang) dan cincinnya (dari dalam ke luar)
  const pita = (daftar, t) => { const i = min(daftar.length - 2, floor(t * (daftar.length - 1))), f = halus(0, 1, t * (daftar.length - 1) - i); return daftar[i].map((w, k) => w + (daftar[i + 1][k] - w) * f); };
  const SAT = [[0.5, 0.48, 0.42], [0.66, 0.6, 0.46], [0.8, 0.7, 0.5], [0.72, 0.6, 0.42], [0.9, 0.8, 0.6], [0.82, 0.7, 0.5], [0.96, 0.87, 0.68], [0.88, 0.76, 0.55], [0.94, 0.84, 0.62], [0.78, 0.66, 0.47], [0.86, 0.76, 0.56], [0.68, 0.6, 0.45], [0.54, 0.5, 0.42]];
  out.saturnus = gambar(1024, 512, (u, v) => {
    const t = jepit(v + fbm(u, v, 5, 4, 3, 8) * 0.009);
    const w = pita(SAT, t), g = 1 + fbm(0.5, t, 1, 5, 33, 26) * 0.11 + fbm(u, v, 5, 4, 53, 30) * 0.04;
    return w.map((x) => jepit(x * g));
  }).url();
  out.cincin = gambar(1024, 8, (u) => {
    const serat = 0.72 + fbm(u, 0.3, 24, 6, 9, 24, 0.75) * 0.42;
    // cincin C, B, celah Cassini, A dengan celah Encke
    let a = u < 0.24 ? halus(0, 0.24, u) * 0.34 : u < 0.62 ? 0.96 : u < 0.68 ? 0.05 : u < 0.98 ? 0.8 : halus(1, 0.98, u) * 0.8;
    if (abs(u - 0.89) < 0.006) a = 0.04;
    const g = (u < 0.24 ? 0.6 : u < 0.62 ? 0.95 : 0.78) * (0.8 + serat * 0.25);
    return [jepit(g), jepit(g * 0.92), jepit(g * 0.79), jepit(a * (0.55 + serat * 0.55))];
  }, 0.95).url();
  // Jupiter dari jauh, untuk gambar peta bintang
  const JUP = [[0.5, 0.44, 0.4], [0.62, 0.55, 0.48], [0.8, 0.72, 0.6], [0.62, 0.42, 0.28], [0.92, 0.86, 0.75], [0.96, 0.9, 0.78], [0.66, 0.4, 0.25], [0.74, 0.5, 0.33], [0.95, 0.88, 0.76], [0.8, 0.66, 0.5], [0.88, 0.8, 0.68], [0.62, 0.54, 0.48], [0.5, 0.45, 0.42]];
  out.jupiter = gambar(512, 256, (u, v) => {
    const d = hypot((u - 0.36) / 0.07, (v - 0.66) / 0.075);
    const t = jepit(v + fbm(u, v, 9, 5, 3, 9) * 0.03 + (d < 2 ? (v - 0.66) * exp(-d * d) * 0.5 : 0));
    const g = 1 + fbm(u, v, 8, 5, 53, 26) * 0.14;
    const m = exp(-(d ** 4));
    return pita(JUP, t).map((x, k) => jepit((x * (1 - m) + [0.78, 0.36, 0.22][k] * m) * g));
  }).url();
  if (bumi) {
    const im = new Image();
    im.src = bumi;
    await im.decode();
    const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 512 });
    const g = c.getContext('2d');
    g.drawImage(im, 0, 0, 1024, 512);
    const d = g.getImageData(0, 0, 1024, 512);
    for (let y = 0; y < 512; y++)
      for (let x = 0; x < 1024; x++) {
        const i = (y * 1024 + x) * 4, u = x / 1024, v = y / 512, L = abs(v - 0.5) * 2;
        const l = fbm(u, v, 4, 3, 8, 2) * 0.09;
        // awan: banyak di khatulistiwa dan lintang tengah, berputar mengikuti angin
        const aw = halus(0.12, 0.62, fbm(u + l, v + l * 0.6, 8, 7, 15, 7) + 0.22 * exp(-((L - 0.6) ** 2) * 14) + 0.12 * exp(-(L ** 2) * 60)) * 0.94;
        const [r, gg, b] = [0, 1, 2].map((k) => (d.data[i + k] / 255) ** 0.82);
        const dasar = [r * 1.0, gg * 1.06, b * 1.18];
        for (let k = 0; k < 3; k++) d.data[i + k] = jepit(dasar[k] * (1 - aw) + aw * [0.97, 0.98, 1][k]) * 255;
      }
    g.putImageData(d, 0, 0);
    out.bumi = c.toDataURL('image/webp', 0.86);
  }
  return out;
}, bumi);
await b.close();
for (const [n, u] of Object.entries(hasil)) {
  const isi = Buffer.from(u.split(',')[1], 'base64');
  fs.writeFileSync(`${keluar}${n}.webp`, isi);
  console.log(n, `${Math.round(isi.length / 1024)} KB`);
}
