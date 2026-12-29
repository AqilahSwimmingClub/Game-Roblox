/**
 * Fisika kart di ruang lintasan: d = jarak menyusuri jalan, l = geseran ke kanan dari tengah, psi = arah kart terhadap jalan.
 * Kart tidak mungkin keluar peta atau tersangkut, dan bebannya sangat ringan untuk HP.
 */
export const LEBAR = 8.6; // setengah lebar jalan
export const TEPI = 11; // pagar
const { abs, sign, min, max, sin, cos } = Math;
const jepit = (x, a, b) => max(a, min(b, x));

export const kartBaru = (isi = {}) => ({ d: 0, l: 0, psi: 0, v: 0, h: 0, vh: 0, vl: 0, setir: 0, drift: 0, isi: 0, turbo: 0, kuat: 0, kena: 0, udara: 0, ...isi });
/** Tingkat percikan drift: 0 belum, 1 biru, 2 oranye. */
export const tingkatDrift = (k) => (k.isi > 1.35 ? 2 : k.isi > 0.6 ? 1 : 0);
export function beriTurbo(k, lama, kuat = 0.32) {
  k.turbo = max(k.turbo, lama);
  k.kuat = max(k.kuat, kuat);
}

/**
 * Satu langkah kecil (dt ≤ 1/30). m = masukan { belok −1..1, gas, drift }, L = lintasan, S = statistik.
 * o = { cengkeram, gravitasi, batas (pengali kecepatan), otomatis } — otomatis: kart berjalan sendiri pelan selama kuis.
 */
export function langkah(k, m, dt, L, S, o = {}) {
  const kejadian = [];
  const { cengkeram = 9, gravitasi = 26, batas = 1, otomatis = false, tujuL = 0 } = o;
  const lk = L.lengkung(k.d);
  let belok = k.kena > 0 ? 0 : jepit(m.belok, -1, 1);
  let gas = m.gas && k.kena <= 0;
  if (otomatis) {
    belok = jepit((tujuL - k.l) * 0.16 - k.psi * 1.6, -1, 1);
    gas = true;
  }
  k.setir += (belok - k.setir) * min(1, dt * 9);
  k.kena = max(0, k.kena - dt);
  const diTanah = k.h <= 0;

  // drift: ditahan sambil berbelok; dilepas saat percikannya sudah menyala = mini-turbo
  if (m.drift && !otomatis && k.kena <= 0) {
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
  const bahu = abs(k.l) > LEBAR + 0.4 && diTanah;
  k.turbo = max(0, k.turbo - dt);
  if (!k.turbo) k.kuat = 0;
  const puncak = S.vmaks * batas * (1 + k.kuat) * (bahu && !k.turbo ? 0.62 : 1);
  if (k.kena > 0) k.v += (S.vmaks * 0.2 - k.v) * min(1, dt * 3.4);
  else if (!gas && !k.turbo) k.v = max(0, k.v - (6 + k.v * 0.28) * dt);
  else if (k.v < puncak) k.v = min(puncak, k.v + S.tarikan * (k.turbo ? 2.6 : 1) * (1.12 - k.v / puncak) * dt);
  else k.v += (puncak - k.v) * min(1, dt * (batas < 0.6 ? 4.5 : 1.5));

  // arah: sebagian tikungan diikuti otomatis supaya anak yang baru pertama main pun tetap di jalan
  const pegang = diTanah ? 1 : 0.35;
  const laju = min(1, k.v / 13);
  const putar = k.drift ? (k.drift * 0.62 + belok * 0.72) * S.belok * 1.06 : k.setir * S.belok;
  const maju = (k.v * cos(k.psi)) / max(0.35, 1 - lk * jepit(k.l, -TEPI, TEPI));
  k.psi += (putar * laju * pegang - lk * maju * (otomatis ? 0.08 : 0.42)) * dt;
  if (!k.drift && (otomatis || abs(belok) < 0.1)) k.psi -= k.psi * min(1, dt * (otomatis ? 3 : 2.1));
  k.psi = jepit(k.psi, -0.85, 0.85);
  k.vl += (k.v * sin(k.psi) - k.vl) * min(1, dt * (diTanah ? cengkeram : 2) * (k.drift ? 0.62 : 1));
  const dulu = k.d;
  k.d += maju * dt;
  k.l += k.vl * dt;
  if (abs(k.l) > TEPI) {
    const s = sign(k.l);
    if (k.vl * s > 3) {
      kejadian.push('pagar');
      k.v *= 0.86;
    }
    k.l = s * TEPI;
    k.vl = -s * abs(k.vl) * 0.3;
    k.psi = -s * min(0.12, abs(k.psi));
    k.drift = 0;
    k.isi = 0;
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
