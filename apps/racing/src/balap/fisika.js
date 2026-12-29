import { bungkus } from '../dunia/lintasan.js';
/**
 * Fisika kart di ruang lintasan: d = jarak menyusuri jalan, l = geseran ke kanan dari tengah, psi = arah kart terhadap jalan.
 * Kart tidak mungkin keluar peta atau tersangkut, dan bebannya sangat ringan untuk HP.
 */
export const LEBAR = 8.6; // setengah lebar jalan
export const TEPI = 11; // pagar
const { abs, sign, min, max, sin, cos, atan, floor, PI } = Math;
const MUNDUR = 8; // kecepatan mundur paling tinggi
const TAHAN_BALIK = 1.1; // detik setir penuh ditahan sebelum kart boleh berbalik
const jepit = (x, a, b) => max(a, min(b, x));

export const kartBaru = (isi = {}) => ({ d: 0, l: 0, psi: 0, v: 0, h: 0, vh: 0, vl: 0, setir: 0, drift: 0, isi: 0, turbo: 0, kuat: 0, kena: 0, udara: 0, tahan: 0, balik: false, pintas: null, maju: 0, ...isi });
/** Tingkat percikan drift: 0 belum, 1 biru, 2 oranye. */
export const tingkatDrift = (k) => (k.isi > 1.35 ? 2 : k.isi > 0.6 ? 1 : 0);
export function beriTurbo(k, lama, kuat = 0.32) {
  k.turbo = max(k.turbo, lama);
  k.kuat = max(k.kuat, kuat);
}

/**
 * Satu langkah kecil (dt ≤ 1/30). m = masukan { belok −1..1, gas, drift, rem }, L = lintasan, S = statistik.
 * o = { cengkeram, gravitasi, batas (pengali kecepatan), otomatis, tujuL, angin, tembus } — otomatis: kart berjalan sendiri pelan selama kuis;
 * tembus: kebal, peti di jalan pintas tidak menghambat.
 */
export function langkah(k, m, dt, L, S, o = {}) {
  const kejadian = [];
  const { cengkeram = 9, gravitasi = 26, batas = 1, otomatis = false, tujuL = 0, angin = 0, tembus = false } = o;
  const lk = L.lengkung(k.d);
  const tepi = L.batas(k.d, k.l, k.pintas);
  k.pintas = tepi.pintas && tepi.q.pisah ? true : null;
  // arah jalur: 0 di jalan utama, serong saat jalan pintas menjauh atau kembali
  const rekat = max(0.3, 1 - lk * k.l);
  const psi0 = tepi.pintas ? atan(tepi.q.dl / rekat) : 0;
  const tengah = tepi.pintas ? tepi.q.l : 0;
  let belok = k.kena > 0 ? 0 : jepit(m.belok, -1, 1);
  let gas = m.gas && k.kena <= 0 && !m.rem;
  if (otomatis) {
    belok = jepit(((tepi.pintas ? tengah : tujuL) - k.l) * 0.16 - bungkus(k.psi - psi0) * 1.6, -1, 1);
    gas = true;
  }
  const rem = m.rem && !otomatis && k.kena <= 0;
  k.setir += (belok - k.setir) * min(1, dt * 9);
  k.kena = max(0, k.kena - dt);
  const diTanah = k.h <= 0;

  // drift: ditahan sambil berbelok; dilepas saat percikannya sudah menyala = mini-turbo
  if (m.drift && !otomatis && k.kena <= 0 && !rem) {
    if (!k.drift && abs(belok) > 0.25 && k.v > 14 && diTanah) (k.drift = sign(belok)), kejadian.push('drift');
    if (k.drift && k.v < 9) (k.drift = 0), (k.isi = 0);
  } else if (k.drift) {
    const t = tingkatDrift(k);
    if (t && !otomatis && k.kena <= 0) beriTurbo(k, t === 2 ? 1.5 : 0.75, t === 2 ? 0.36 : 0.28), kejadian.push(t === 2 ? 'turbo2' : 'turbo1');
    k.drift = 0;
    k.isi = 0;
  }
  if (k.drift) k.isi += dt * S.drift * (0.75 + 0.45 * max(0, belok * k.drift));

  // kecepatan
  const bahu = !tepi.pintas && abs(k.l) > LEBAR + 0.4 && diTanah;
  k.turbo = max(0, k.turbo - dt);
  if (!k.turbo) k.kuat = 0;
  const puncak = S.vmaks * batas * (1 + k.kuat) * (bahu && !k.turbo ? 0.62 : 1);
  if (k.kena > 0) k.v += (S.vmaks * 0.2 - k.v) * min(1, dt * 3.4);
  else if (rem) (k.v = max(-MUNDUR, k.v - (k.v > 0 ? 30 : 11) * dt)), (k.turbo = 0);
  else if (!gas && !k.turbo) k.v = k.v > 0 ? max(0, k.v - (6 + k.v * 0.28) * dt) : min(0, k.v + 9 * dt);
  else if (k.v < puncak) k.v = min(puncak, k.v + S.tarikan * (k.turbo ? 2.6 : 1) * (k.v < 0 ? 2 : 1.12 - k.v / puncak) * dt);
  else k.v += (puncak - k.v) * min(1, dt * (batas < 0.6 ? 4.5 : 1.5));

  // arah: sebagian tikungan diikuti otomatis supaya anak yang baru pertama main pun tetap di jalan
  const pegang = diTanah ? 1 : 0.35;
  const laju = min(1, abs(k.v) / 13) * (k.v < 0 ? -1 : 1);
  const putar = k.drift ? (k.drift * 0.62 + belok * 0.72) * S.belok * 1.06 : k.setir * S.belok;
  const maju = (k.v * cos(k.psi)) / rekat;
  k.maju = maju;
  k.psi += (putar * laju * pegang - lk * maju * (otomatis ? 0.08 : 0.42)) * dt;
  // tanpa menyetir, kart lurus sendiri: ke depan, atau ke belakang bila sudah terlanjur berbalik
  const lurus = abs(bungkus(k.psi - psi0)) > 2 && !otomatis ? PI : psi0;
  if (!k.drift && (otomatis || abs(belok) < 0.1 || (tepi.pintas && abs(belok) < 0.5))) k.psi -= bungkus(k.psi - lurus) * min(1, dt * (otomatis ? 3 : 2.1));
  // di jalur pintas kart dituntun halus ke tengah jalur supaya tidak menggesek pulau
  if (tepi.pintas && !k.balik) {
    k.psi += bungkus(psi0 - k.psi) * min(1, dt * 3.2);
    k.l += jepit(tengah - k.l, -4, 4) * dt * 1.6;
  }
  k.psi = bungkus(k.psi);
  // Kart hanya bisa berbalik bila setir penuh ditahan lama; belokan biasa tidak pernah membuat anak salah arah.
  const menekan = abs(belok) > 0.9 && !k.drift && !k.pintas && (abs(k.psi) > 0.6 ? k.psi * belok > 0 : k.l * belok > 0 && min(k.l - tepi.kiri, tepi.kanan - k.l) < 1.2);
  k.tahan = menekan ? k.tahan + dt : max(0, k.tahan - dt * 3);
  if (k.tahan > TAHAN_BALIK) k.balik = true;
  else if (abs(k.psi) < 0.8) k.balik = false;
  if (!k.balik && abs(k.psi) < 1.5) k.psi = k.pintas ? jepit(k.psi, psi0 - 0.4, psi0 + 0.4) : jepit(k.psi, -0.85, 0.85);
  k.vl += (k.v * sin(k.psi) + angin - k.vl) * min(1, dt * (diTanah ? cengkeram : 2) * (k.drift ? 0.62 : 1));
  const dulu = k.d;
  k.d += maju * dt;
  k.l += k.vl * dt;

  // tepi empuk: kart dipantulkan pelan kembali ke jalan, tidak pernah keluar peta
  const [bk, bn] = [tepi.kiri, tepi.kanan];
  if (k.l < bk || k.l > bn) {
    const s = k.l > bn ? 1 : -1;
    const keras = k.vl * s > 3.5;
    if (keras) {
      kejadian.push('pagar');
      k.v *= 0.9;
    }
    k.l = s > 0 ? bn : bk;
    k.vl = -s * min(6, abs(k.vl) * 0.45);
    if (k.balik || abs(k.psi) > 1.5) k.v = min(k.v, 9);
    else k.psi = psi0 - s * min(0.14, abs(k.psi - psi0));
    if (keras) (k.drift = 0), (k.isi = 0);
  }

  // jalan pintas: jurang yang harus dilompati, atau tumpukan peti yang hanya tembus dengan Nitro
  if (k.pintas && L.pintas) {
    const c = L.pintas;
    const p = L.panjang;
    const s = ((k.d % p) + p) % p;
    if (c.jurang && s > c.jurang[0] && s < c.jurang[1] && k.h <= 0) kejadian.push('jatuh');
    if (c.peti && maju > 0 && floor((k.d - c.peti) / p) > floor((dulu - c.peti) / p)) kejadian.push(tembus || (k.turbo > 0 && k.kuat > 0.4) ? 'petiTembus' : 'petiTabrak');
  }

  // tanjakan lompat dan papan pendorong
  for (const r of L.lewat('lompat', dulu, k.d)) if (diTanah && abs(k.l - r.l) < r.lebar) (k.vh = (r.kuat ?? 1) * (4.6 + k.v * 0.13)), (k.h = 0.01), (k.udara = 0), kejadian.push('lompat');
  for (const r of L.lewat('dorong', dulu, k.d)) if (diTanah && abs(k.l - r.l) < r.lebar) beriTurbo(k, 1.1, 0.34), kejadian.push('dorong');
  if (k.h > 0) {
    k.udara += dt;
    k.vh -= gravitasi * dt;
    k.h += k.vh * dt;
    if (k.h <= 0) {
      k.h = 0;
      k.vh = 0;
      if (k.udara > 0.5) beriTurbo(k, 0.55, 0.24), kejadian.push('darat');
    }
  }
  return kejadian;
}
/** Tersentuh rintangan: terpental ringan ke samping dan melambat sekitar satu detik. arah = −1 kiri, 1 kanan. */
export function pental(k, arah, kuat = 1) {
  Object.assign(k, { kena: 0.95 * kuat, drift: 0, isi: 0, turbo: 0, kuat: 0, vl: arah * 7 * kuat, vh: 4.2 * kuat, h: max(k.h, 0.02), udara: 0, v: min(k.v, 13) });
}
