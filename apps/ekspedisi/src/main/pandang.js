/** Kamera tidak pernah terhalang benda besar: dipakai Ekspedisi Pulau dan Jelajah Tata Surya. */
/**
 * Bagian garis pemain → kamera yang bebas (0..1). kena(x, y, z) = titik itu di dalam benda besar?
 * Diperiksa tiap ±25 cm; sepertiga meter pertama diabaikan karena itu badan pemain sendiri.
 */
export function bebasPandang(kena, dari, ke) {
  const d = Math.hypot(ke.x - dari.x, ke.y - dari.y, ke.z - dari.z);
  for (let j = 0.35; j < d; j += 0.25) {
    const f = j / d;
    if (kena(dari.x + (ke.x - dari.x) * f, dari.y + (ke.y - dari.y) * f, dari.z + (ke.z - dari.z) * f)) return Math.max(0, (j - 0.3) / d);
  }
  return 1;
}
/**
 * Bila pandangan terhalang, kamera `p` ditarik ke depan benda itu (sedikit naik supaya tidak menempel di punggung).
 * Mengembalikan arah putar yang membuka pandangan: −1, 0, atau 1.
 */
export function bukaPandang(kena, kepala, p) {
  const f = bebasPandang(kena, kepala, p);
  if (f >= 1) return 0;
  const [dx, dy, dz] = [p.x - kepala.x, p.y - kepala.y, p.z - kepala.z];
  const d = Math.hypot(dx, dy, dz);
  const m = Math.min(1, Math.max(f, 1.1 / d));
  const lebih = Math.max(0, 1 - (m * d) / 3.2) * 0.9;
  Object.assign(p, { x: kepala.x + dx * m, y: kepala.y + dy * m + lebih, z: kepala.z + dz * m });
  if (m * d > 3.4) return 0;
  // sisi mana yang lebih lapang?
  const sisi = (a) => bebasPandang(kena, kepala, { x: kepala.x + dx * Math.cos(a) + dz * Math.sin(a), y: kepala.y + dy, z: kepala.z - dx * Math.sin(a) + dz * Math.cos(a) });
  return sisi(0.8) >= sisi(-0.8) ? 1 : -1;
}
