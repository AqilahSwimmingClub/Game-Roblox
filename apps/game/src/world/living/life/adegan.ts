/**
 * Adegan kehidupan sehari-hari: pola gerak yang dipakai ulang di keempat dunia
 * (berbaris, melingkar, main bola, kejar-kejaran, bolak-balik membawa barang, bekerja, bulu tangkis, layangan, …).
 * Semua koordinat di sini relatif terhadap titik adegan; `K` memindahkannya ke dunia.
 */
import type { Alat, Gaya } from '../../../engine/gaya.js';
import { warna, type Orang, type Panggung } from './panggung.js';

export interface Tempat {
  x: number;
  y: number;
  z: number;
  ry: number;
  /** Acak yang selalu sama untuk adegan yang sama. */
  r: () => number;
  /** Warga di dunia ini memakai baju antariksa. */
  antariksa: boolean;
}

export interface Adegan {
  orang: Orang[];
  /** Gambar satu frame. `k` 0..1: besar warga saat muncul/menghilang. */
  gambar(p: Panggung, t: number, dt: number, k: number): void;
}
export type Buat = (c: Tempat) => Adegan;

const BAJU = [0xe74c3c, 0x3ba7ff, 0xffc93c, 0x2fbf71, 0x8b5cf6, 0xff8a3d, 0xf4f8ff, 0xe86fa8, 0x1fb6d9];
const CELANA = [0x1e2a4a, 0x334155, 0x7c5c3b, 0x475569, 0x1d4ed8];
const KULIT = [0xf1c27d, 0xe0ac69, 0xc68642, 0x9a6432, 0xf0c8a0];
const ANAK = 0.72;
const pilih = <T,>(r: () => number, a: readonly T[]) => a[Math.floor(r() * a.length)]!;
const { sin, cos, PI, hypot, atan2, floor, abs, min, max } = Math;

export interface Rupa {
  anak?: boolean;
  /** Seragam merah-putih SD. */
  sd?: boolean;
  pramuka?: boolean;
  baju?: number;
  celana?: number;
  caping?: boolean;
  topi?: number;
}

export function warga(c: Tempat, g: Gaya, o: Rupa & { duduk?: number | null; alat?: Alat; fase?: number } = {}): Orang {
  const { r } = c;
  const putri = r() < 0.45;
  const w: Orang = {
    x: c.x,
    y: c.y,
    z: c.z,
    h: c.ry,
    s: o.anak || o.sd || o.pramuka ? ANAK + r() * 0.08 : 0.96 + r() * 0.08,
    baju: warna(o.baju ?? (o.sd ? 0xfafcff : o.pramuka ? 0xb98a55 : pilih(r, BAJU))),
    celana: warna(o.celana ?? (o.sd ? 0xc0322f : o.pramuka ? 0x6b4527 : pilih(r, CELANA))),
    kulit: warna(pilih(r, KULIT)),
    g,
    duduk: o.duduk ?? null,
    fase: o.fase ?? r() * 8,
    ...(o.alat ? { alat: o.alat } : {}),
  };
  if (c.antariksa) {
    w.helm = true;
    w.baju = warna(o.baju ?? pilih(r, [0xf4f8ff, 0xf4f8ff, 0xff8a3d, 0x8fd0ff]));
    w.celana = w.baju;
  } else if (o.caping) w.caping = true;
  else if (o.topi !== undefined) w.topi = warna(o.topi);
  else if (o.sd && !putri) w.topi = warna(0xc0322f);
  else if (putri && r() < 0.7) w.kerudung = warna(o.sd ? 0xfafcff : pilih(r, [0xf4f8ff, 0xe86fa8, 0x8b5cf6, 0x1fb6d9, 0xffd9a0, 0x2c8f6b]));
  return w;
}

/** Titik lokal → dunia. */
function di(c: Tempat, x: number, z: number): [number, number] {
  const s = sin(c.ry);
  const k = cos(c.ry);
  return [c.x + x * k + z * s, c.z - x * s + z * k];
}
function pasang(c: Tempat, o: Orang, x: number, z: number, h: number) {
  [o.x, o.z] = di(c, x, z);
  o.h = c.ry + h;
  return o;
}
const belok = (o: Orang, h: number, dt: number) => {
  let d = h - o.h;
  while (d > PI) d -= 2 * PI;
  while (d < -PI) d += 2 * PI;
  o.h += d * min(1, dt * 7);
};

/** Baris rapi: senam, upacara, latihan pramuka. Pemimpin berdiri di depan menghadap barisan. */
export const baris =
  (o: { n: number; kolom: number; jarak?: number; g: Gaya; pemimpin?: Gaya; rupa?: Rupa; rupaPemimpin?: Rupa }): Buat =>
  (c) => {
    const j = o.jarak ?? 1.9;
    const orang: Orang[] = [];
    if (o.pemimpin) orang.push(pasang(c, warga(c, o.pemimpin, { fase: 0, ...o.rupaPemimpin }), 0, j * 1.7, PI));
    for (let i = 0; i < o.n; i++) {
      const w = warga(c, o.g, { fase: 0, ...o.rupa });
      orang.push(pasang(c, w, ((i % o.kolom) - (o.kolom - 1) / 2) * j, -floor(i / o.kolom) * j, 0));
    }
    return { orang, gambar: (p, t, _dt, k) => orang.forEach((w) => p.orang(w, t, k)) };
  };

/** Melingkar menghadap ke tengah: piknik, api unggun, mendengar cerita, mengobrol. */
export const lingkar =
  (o: { n: number; r: number; g: Gaya[]; duduk?: number | null; alat?: Alat[]; rupa?: Rupa[]; tengah?: (p: Panggung, c: Tempat, t: number) => void }): Buat =>
  (c) => {
    const orang = Array.from({ length: o.n }, (_, i) => {
      const a = (i / o.n) * PI * 2 + 0.4;
      const alat = o.alat?.[i % o.alat.length];
      const w = warga(c, o.g[i % o.g.length]!, { duduk: o.duduk ?? null, ...(alat ? { alat } : {}), ...o.rupa?.[i % o.rupa.length] });
      return pasang(c, w, sin(a) * o.r, cos(a) * o.r, a + PI);
    });
    return {
      orang,
      gambar: (p, t, _dt, k) => {
        orang.forEach((w) => p.orang(w, t, k));
        o.tengah?.(p, c, t);
      },
    };
  };

/** Sepak bola sungguhan: yang terdekat mengejar dan menendang bola, yang lain menjaga posisi. */
export const mainBola =
  (o: { n: number; r: number; ringan?: boolean; rupa?: Rupa; gawang?: boolean }): Buat =>
  (c) => {
    const orang = Array.from({ length: o.n }, (_, i) => {
      const w = warga(c, 'lari', { anak: true, baju: i % 2 ? 0xe74c3c : 0x3ba7ff, ...o.rupa });
      const a = (i / o.n) * PI * 2;
      [w.x, w.z] = [c.x + sin(a) * o.r * 0.6, c.z + cos(a) * o.r * 0.6];
      return w;
    });
    const b = { x: c.x, y: 0.22, z: c.z, vx: 1, vy: 0, vz: 1 };
    let jeda = 0;
    let sorak = 0;
    const g = o.ringan ? 2.4 : 14;
    return {
      orang,
      gambar: (p, t, dt, k) => {
        jeda -= dt;
        sorak -= dt;
        b.vy -= g * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        if (b.y < 0.22) {
          b.y = 0.22;
          b.vy = abs(b.vy) > 1 ? abs(b.vy) * 0.5 : 0;
          const gesek = Math.exp(-dt * 1.1);
          b.vx *= gesek;
          b.vz *= gesek;
        }
        const jauh = hypot(b.x - c.x, b.z - c.z);
        if (jauh > o.r) {
          // bola keluar lapangan / gol: sorak sebentar lalu bola kembali ke tengah
          if (o.gawang && abs(b.x - c.x) < 2.6) sorak = 1.8;
          b.vx = ((c.x - b.x) / jauh) * 4;
          b.vz = ((c.z - b.z) / jauh) * 4;
        }
        let dekat = orang[0]!;
        for (const w of orang) if (hypot(w.x - b.x, w.z - b.z) < hypot(dekat.x - b.x, dekat.z - b.z)) dekat = w;
        orang.forEach((w, i) => {
          const a = (i / o.n) * PI * 2 + sin(t * 0.3 + i) * 0.6;
          const kejar = w === dekat;
          const tx = kejar ? b.x : c.x + sin(a) * o.r * 0.62 + (b.x - c.x) * 0.35;
          const tz = kejar ? b.z : c.z + cos(a) * o.r * 0.62 + (b.z - c.z) * 0.35;
          const d = hypot(tx - w.x, tz - w.z);
          const laju = sorak > 0 ? 0 : kejar ? 3.6 : 2.3;
          if (d > 0.7 && laju) {
            const n = min(d, laju * dt);
            w.x += ((tx - w.x) / d) * n;
            w.z += ((tz - w.z) / d) * n;
            w.g = 'lari';
            belok(w, atan2(tx - w.x, tz - w.z), dt);
          } else {
            w.g = sorak > 0 ? 'sorak' : kejar ? 'tendang' : 'diam';
            belok(w, atan2(b.x - w.x, b.z - w.z), dt);
          }
          if (kejar && d < 0.9 && jeda <= 0 && b.y < 1) {
            // operan ke arah kawan satu tim atau tembakan ke gawang
            const tujuan = c.r() < 0.35 && o.gawang ? { x: c.x + (c.r() - 0.5) * 3, z: c.z + (i % 2 ? 1 : -1) * (o.r + 1) } : orang[(i + 2) % o.n]!;
            const l = hypot(tujuan.x - b.x, tujuan.z - b.z) || 1;
            const v = 6 + c.r() * 3;
            b.vx = ((tujuan.x - b.x) / l) * v;
            b.vz = ((tujuan.z - b.z) / l) * v;
            b.vy = 1.5 + c.r() * 3.5;
            jeda = 0.6;
          }
          p.orang(w, t, k);
        });
        p.bola(b.x, c.y + b.y, b.z, 0.22, 0xffffff);
        p.kotak(b.x, c.y + b.y, b.z, 0.3, 0.3, 0.3, 0x1e2a4a, b.z * 2, 0, b.x * 2);
        if (o.gawang)
          for (const s of [-1, 1]) {
            for (const q of [-1, 1]) p.kotak(c.x + q * 2.2, c.y + 1, c.z + s * o.r, 0.14, 2, 0.14, 0xffffff);
            p.kotak(c.x, c.y + 2, c.z + s * o.r, 4.5, 0.14, 0.14, 0xffffff);
          }
      },
    };
  };

/** Kejar-kejaran: yang "jaga" (bertopi merah) mengejar, tertangkap → bergantian. */
export const kejar =
  (o: { n: number; r: number; rupa?: Rupa }): Buat =>
  (c) => {
    const orang = Array.from({ length: o.n }, (_, i) => {
      const w = warga(c, 'lari', { anak: true, ...o.rupa });
      const a = (i / o.n) * PI * 2;
      [w.x, w.z] = [c.x + sin(a) * o.r * 0.7, c.z + cos(a) * o.r * 0.7];
      return w;
    });
    let jaga = 0;
    let jeda = 1.5;
    return {
      orang,
      gambar: (p, t, dt, k) => {
        jeda -= dt;
        const j = orang[jaga]!;
        let sasaran = -1;
        let sd = Infinity;
        orang.forEach((w, i) => {
          const d = hypot(w.x - j.x, w.z - j.z);
          if (i !== jaga && d < sd) (sd = d), (sasaran = i);
        });
        orang.forEach((w, i) => {
          let dx: number;
          let dz: number;
          let v = 2.6;
          if (i === jaga) {
            const s = orang[sasaran]!;
            dx = s.x - w.x;
            dz = s.z - w.z;
            v = jeda > 0 ? 0 : 3.7;
          } else {
            const d = hypot(w.x - j.x, w.z - j.z);
            dx = w.x - j.x;
            dz = w.z - j.z;
            const rx = w.x - c.x;
            const rz = w.z - c.z;
            const rr = hypot(rx, rz);
            // di tepi arena: menyusuri lingkaran, bukan menembus keluar
            if (rr > o.r * 0.8) {
              const arah = dx * -rz + dz * rx > 0 ? 1 : -1;
              dx = -rz * arah - rx * 0.5;
              dz = rx * arah - rz * 0.5;
            }
            if (d > 6) v = 0;
          }
          const l = hypot(dx, dz);
          if (v && l > 0.05) {
            w.x += (dx / l) * v * dt;
            w.z += (dz / l) * v * dt;
            w.g = 'lari';
            belok(w, atan2(dx, dz), dt);
          } else {
            w.g = i === jaga ? 'diam' : 'lompat';
            belok(w, atan2(j.x - w.x, j.z - w.z), dt);
          }
          p.orang(w, t, k);
          if (i === jaga) p.kotak(w.x, w.y + 2.05 * w.s * k, w.z, 0.44, 0.12, 0.42, 0xe74c3c, 0, w.h, 0);
        });
        if (jeda <= 0 && sd < 0.8) {
          jaga = sasaran;
          jeda = 1.6;
        }
      },
    };
  };

export interface Rute {
  /** Titik-titik lokal yang dilalui berulang. */
  titik: [number, number][];
  /** Gerakan saat berhenti di tiap titik (null = lewat saja) dan lamanya. */
  henti?: (Gaya | null)[];
  lama?: number;
  laju?: number;
}
/** Berjalan bolak-balik sambil membawa barang, berhenti sebentar di tiap ujung. */
export const bolakBalik =
  (o: Rute & { n: number; bawa?: (Alat | null)[]; jalan?: Gaya; rupa?: Rupa[]; anjing?: boolean }): Buat =>
  (c) => {
    const N = o.titik.length;
    const ruas = o.titik.map((a, i) => hypot(o.titik[(i + 1) % N]![0] - a[0], o.titik[(i + 1) % N]![1] - a[1]));
    const laju = o.laju ?? 1.3;
    const lama = o.lama ?? 5;
    const tunggu = o.titik.map((_, i) => (o.henti?.[i] ? lama : 0));
    const total = ruas.reduce((a, b) => a + b, 0) / laju + tunggu.reduce((a, b) => a + b, 0);
    const orang = Array.from({ length: o.n }, (_, i) => warga(c, 'jalan', { ...o.rupa?.[i % o.rupa.length] }));
    return {
      orang,
      gambar: (p, t, dt, k) => {
        orang.forEach((w, i) => {
          let u = (((t + (i / o.n) * total) % total) + total) % total;
          let s = 0;
          while (true) {
            if (u < tunggu[s]!) break;
            u -= tunggu[s]!;
            if (u < ruas[s]! / laju) break;
            u -= ruas[s]! / laju;
            s = (s + 1) % N;
          }
          const a = o.titik[s]!;
          const b = o.titik[(s + 1) % N]!;
          const diam = u < tunggu[s]!;
          const f = diam ? 0 : (u * laju) / ruas[s]!;
          // sisi kiri jalur agar yang berpapasan tidak bertumpuk
          const nx = ((b[1] - a[1]) / (ruas[s] || 1)) * 0.45;
          const nz = (-(b[0] - a[0]) / (ruas[s] || 1)) * 0.45;
          [w.x, w.z] = di(c, a[0] + (b[0] - a[0]) * f + nx, a[1] + (b[1] - a[1]) * f + nz);
          const sebelum = o.titik[(s + N - 1) % N]!;
          belok(w, c.ry + (diam ? atan2(a[0] - sebelum[0], a[1] - sebelum[1]) : atan2(b[0] - a[0], b[1] - a[1])), dt);
          const alat = o.bawa?.[s % o.bawa.length] ?? null;
          w.g = diam ? o.henti![s]! : (o.jalan ?? (alat === 'peti' || alat === 'kayu' ? 'bawa' : 'jalan'));
          if (alat && !diam) w.alat = alat;
          else delete w.alat;
          p.orang(w, t, k);
          if (o.anjing && i % 2 === 0) hewan(p, w.x + sin(w.h) * 1.3 + cos(w.h) * 0.5, c.y, w.z + cos(w.h) * 1.3 - sin(w.h) * 0.5, w.h + sin(t * 2) * 0.15, t, 0xc98a4b, k);
        });
      },
    };
  };

/** Anjing/kucing/kambing kecil dari beberapa kotak. */
export function hewan(p: Panggung, x: number, y: number, z: number, h: number, t: number, c: number, k = 1, jalan = true) {
  const f = (dx: number, dz: number): [number, number] => [x + (dx * cos(h) + dz * sin(h)) * k, z + (-dx * sin(h) + dz * cos(h)) * k];
  const kotak = (dx: number, dy: number, dz: number, w: number, hh: number, d: number, warnaKotak: number, rx = 0) => {
    const [a, b] = f(dx, dz);
    p.kotak(a, y + dy * k, b, w * k, hh * k, d * k, warnaKotak, rx, h, 0);
  };
  const s = jalan ? sin(t * 11) * 0.5 : 0;
  kotak(0, 0.46, 0, 0.34, 0.32, 0.72, c);
  kotak(0, 0.72, 0.42, 0.32, 0.32, 0.36, c);
  kotak(0, 0.66, 0.64, 0.16, 0.14, 0.16, 0x33241c);
  kotak(0, 0.7, -0.44, 0.1, 0.32, 0.1, c, 0.5 + sin(t * 9) * 0.3);
  for (const a of [-1, 1]) {
    kotak(a * 0.12, 0.17, 0.24, 0.1, 0.34, 0.1, c, s * a);
    kotak(a * 0.12, 0.17, -0.24, 0.1, 0.34, 0.1, c, -s * a);
    kotak(a * 0.13, 0.93, 0.4, 0.09, 0.16, 0.08, 0x7a4e2d);
  }
}

export interface Pekerja {
  x: number;
  z: number;
  h?: number;
  g: Gaya;
  alat?: Alat;
  duduk?: number;
  /** Bergeser pelan bolak-balik sejauh ini (menyapu, menyiram). */
  geser?: number;
  rupa?: Rupa;
}
/** Orang yang bekerja di tempatnya masing-masing, dengan percikan air/daun/bunga api sesuai alatnya. */
export const kerja =
  (daftar: Pekerja[], tambahan?: (p: Panggung, c: Tempat, t: number) => void): Buat =>
  (c) => {
    const orang = daftar.map((d) => pasang(c, warga(c, d.g, { duduk: d.duduk ?? null, ...(d.alat ? { alat: d.alat } : {}), ...d.rupa }), d.x, d.z, d.h ?? 0));
    return {
      orang,
      gambar: (p, t, dt, k) => {
        orang.forEach((w, i) => {
          const d = daftar[i]!;
          if (d.geser) {
            // jalan pelan menyusuri tempat kerja, berbalik di ujung
            const u = sin(t * 0.22 + i * 2) * d.geser;
            [w.x, w.z] = di(c, d.x + u, d.z);
            belok(w, c.ry + (d.h ?? 0) + (cos(t * 0.22 + i * 2) > 0 ? 0.5 : -0.5), dt);
          }
          p.orang(w, t, k);
          const fx = sin(w.h);
          const fz = cos(w.h);
          const kiri: [number, number] = [cos(w.h), -sin(w.h)];
          if (d.alat === 'siram') for (let n = 0; n < 6; n++) {
            const u = (t * 1.6 + n / 6) % 1;
            p.bola(w.x + fx * (1.25 + u * 0.5) + kiri[0] * (0.42 + (n % 3) * 0.08 - 0.08), w.y + (0.95 - u * 0.9) * k, w.z + fz * (1.25 + u * 0.5) + kiri[1] * 0.42, 0.045, 0x6fd3ff);
          }
          else if (d.alat === 'sapu') for (let n = 0; n < 5; n++) {
            const u = (t * 0.8 + n / 5) % 1;
            p.kotak(w.x + fx * (1 + u * 0.9) + kiri[0] * (n - 2) * 0.2, w.y + 0.06 + sin(u * PI) * 0.28, w.z + fz * (1 + u * 0.9) + kiri[1] * (n - 2) * 0.2, 0.16, 0.03, 0.12, n % 2 ? 0xe0a030 : 0x8fb23a, t * 3 + n, n, 0);
          }
          else if (d.alat === 'las' && sin(t * 1.3 + i) > -0.3) for (let n = 0; n < 7; n++) {
            const u = (t * 2.2 + n / 7) % 1;
            const a = n * 2.4 + floor(t * 2.2 + n / 7);
            p.bola(w.x + fx * 1.15 + sin(a) * u * 0.7, w.y + 0.85 + (u - u * u * 1.6) * 0.9, w.z + fz * 1.15 + cos(a) * u * 0.7, 0.05 * (1 - u * 0.6), n % 2 ? 0xffe27a : 0xffffff);
          }
        });
        tambahan?.(p, c, t);
      },
    };
  };

/** Saling memukul kok/bola lewat net: 1 lawan 1 atau 2 lawan 2. */
export const raket =
  (o: { pasangan: 1 | 2; voli?: boolean; ringan?: boolean; rupa?: Rupa }): Buat =>
  (c) => {
    const J = o.voli ? 3.4 : 3;
    const orang: Orang[] = [];
    for (const s of [-1, 1]) for (let i = 0; i < o.pasangan; i++) orang.push(pasang(c, warga(c, 'diam', { ...(o.voli ? {} : { alat: 'raket' as const }), ...o.rupa }), (i - (o.pasangan - 1) / 2) * 2.6, s * J, s < 0 ? 0 : PI));
    const T = o.ringan ? 2.2 : 1.25;
    return {
      orang,
      gambar: (p, t, _dt, k) => {
        const n = floor(t / T);
        const u = t / T - n;
        const pos = (m: number) => {
          const sisi = m % 2;
          return orang[sisi * o.pasangan + (floor(m / 2) % o.pasangan)]!;
        };
        const a = pos(n);
        const b = pos(n + 1);
        orang.forEach((w) => {
          const memukul = (w === a && u < 0.22) || (w === b && u > 0.86);
          w.g = memukul ? (o.voli ? 'sorak' : 'pukul') : 'diam';
          p.orang(w, t, k);
        });
        const y = 1.9 + sin(u * PI) * (o.voli ? 2.2 : 2.6);
        p.bola(a.x + (b.x - a.x) * u, c.y + y, a.z + (b.z - a.z) * u, o.voli ? 0.2 : 0.09, o.voli ? 0xffe27a : 0xffffff);
        // net
        const [x0, z0] = di(c, -3, 0);
        const [x1, z1] = di(c, 3, 0);
        for (const [x, z] of [[x0, z0], [x1, z1]] as const) p.kotak(x, c.y + 1, z, 0.12, 2, 0.12, 0x596273);
        for (const h of [1.2, 1.5, 1.8]) p.kotak(c.x, c.y + h, c.z, 6, 0.05, 0.05, 0xffffff, 0, c.ry, 0);
      },
    };
  };

/** Bermain layang-layang: layangan warna-warni meliuk di langit dengan ekor. */
export const layangan =
  (o: { n: number; rupa?: Rupa }): Buat =>
  (c) => {
    const orang = Array.from({ length: o.n }, (_, i) => pasang(c, warga(c, 'layangan', { anak: i > 0, ...o.rupa }), (i - (o.n - 1) / 2) * 5, 0, (i - 1) * 0.25));
    return {
      orang,
      gambar: (p, t, _dt, k) => {
        orang.forEach((w, i) => {
          p.orang(w, t, k);
          const x = w.x + sin(w.h) * 9 + sin(t * 0.7 + i * 2) * 3;
          const z = w.z + cos(w.h) * 9 + cos(t * 0.5 + i) * 2;
          const y = c.y + 14 + i * 1.5 + sin(t * 1.1 + i * 3) * 1.8;
          const col = [0xe74c3c, 0xffc93c, 0x8b5cf6, 0x2fbf71][i % 4]!;
          p.kotak(x, y, z, 1.7, 1.7, 0.08, col, -0.5, w.h, PI / 4 + sin(t * 2 + i) * 0.2);
          p.kotak(x, y, z, 0.12, 2.3, 0.12, 0xffffff, -0.5, w.h, sin(t * 2 + i) * 0.2);
          for (let n = 1; n < 6; n++) p.kotak(x + sin(t * 3 + n) * 0.2 * n, y - 1 - n * 0.55, z + cos(t * 2 + n) * 0.1 * n, 0.3, 0.16, 0.06, n % 2 ? 0xffffff : col, 0, w.h, sin(t * 4 + n));
          p.garis(w.x + sin(w.h) * 0.6, w.y + 1.7 * w.s, w.z + cos(w.h) * 0.6, x, y, z, 0.03, 0xffffff);
        });
      },
    };
  };

/** Lompat tali: dua memutar, satu melompat, sisanya antre sambil bertepuk. */
export const lompatTali =
  (rupa: Rupa): Buat =>
  (c) => {
    const orang = [pasang(c, warga(c, 'ngobrol', rupa), -2.6, 0, PI / 2), pasang(c, warga(c, 'ngobrol', rupa), 2.6, 0, -PI / 2), pasang(c, warga(c, 'lompat', { ...rupa, fase: 0 }), 0, 0, 0), pasang(c, warga(c, 'tepuk', rupa), 1.4, 2.4, PI), pasang(c, warga(c, 'tepuk', rupa), -1.2, 2.6, PI)];
    return {
      orang,
      gambar: (p, t, _dt, k) => {
        orang.forEach((w) => p.orang(w, t, k));
        const a = t * 10 + PI / 2; // tali di bawah saat pelompat di udara
        let lx = 0;
        let ly = 0;
        let lz = 0;
        for (let n = 0; n <= 10; n++) {
          const u = n / 10;
          const l = sin(u * PI) * 1.05;
          const [x, z] = di(c, -2.2 + u * 4.4, sin(a) * l * 0.8);
          const y = c.y + max(0.05, 0.95 + cos(a) * l);
          if (n) p.garis(lx, ly, lz, x, y, z, 0.05, 0xff8a3d);
          [lx, ly, lz] = [x, y, z];
        }
      },
    };
  };

/** Pembeli di lapak pedagang: datang, memesan, menerima belanjaan, pulang. */
export const pembeli =
  (n: number, kanan: number, rupa: Rupa[]): Buat =>
  bolakBalik({ n, titik: [[kanan * 1.35, 2.9], [kanan * 3.5, 6], [kanan * 9, 8.5], [kanan * 4, 9]], henti: ['ngobrol', null, null, null], lama: 7, bawa: ['belanja', 'belanja', null, null], rupa });

export const gabung =
  (...b: Buat[]): Buat =>
  (c) => {
    const a = b.map((f) => f(c));
    return { orang: a.flatMap((x) => x.orang), gambar: (p, t, dt, k) => a.forEach((x) => x.gambar(p, t, dt, k)) };
  };
/** Geser sebuah adegan dari titik pusatnya. */
export const geser =
  (x: number, z: number, h: number, b: Buat): Buat =>
  (c) => {
    const [gx, gz] = di(c, x, z);
    return b({ ...c, x: gx, z: gz, ry: c.ry + h });
  };
/** Benda bergerak milik adegan (api, jemuran, layar) tanpa orang. */
export const benda =
  (f: (p: Panggung, c: Tempat, t: number) => void): Buat =>
  (c) => ({ orang: [], gambar: (p, t) => f(p, c, t) });

/** Kotak pada koordinat lokal adegan. */
export function letak(p: Panggung, c: Tempat, x: number, y: number, z: number, w: number, h: number, d: number, col: number, rx = 0, ry = 0, rz = 0) {
  const [a, b] = di(c, x, z);
  p.kotak(a, c.y + y, b, w, h, d, col, rx, c.ry + ry, rz);
}
export function bulat(p: Panggung, c: Tempat, x: number, y: number, z: number, r: number, col: number) {
  const [a, b] = di(c, x, z);
  p.bola(a, c.y + y, b, r, col);
}
