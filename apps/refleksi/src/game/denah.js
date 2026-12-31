/** Denah labirin tanpa gambar: lorong acak, gerbang soal di satu-satunya jalan menuju peti emas, peti kecil di jalan buntu, dan penjaga. */
const { floor, min, max, hypot } = Math;
export const PETAK = 4;
export const TEBAL = 0.5;
const ARAH = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const TINGKAT = [
  { nama: 'Candi Berlumut', l: 6, t: 5, gerbang: 3, penjaga: 1 },
  { nama: 'Gua Kristal', l: 7, t: 6, gerbang: 4, penjaga: 2 },
  { nama: 'Istana Es', l: 8, t: 7, gerbang: 4, penjaga: 3 },
];
const kunci = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);

export function buatDenah({ l, t, gerbang, penjaga }, r) {
  const n = l * t;
  const no = (x, y) => y * l + x;
  const tetangga = (i) => ARAH.map(([dx, dy]) => [(i % l) + dx, floor(i / l) + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < l && y < t).map(([x, y]) => no(x, y));
  const buka = new Set();
  const lihat = new Set([0]);
  const tumpuk = [0];
  while (tumpuk.length) {
    const i = tumpuk.at(-1);
    const p = tetangga(i).filter((x) => !lihat.has(x));
    if (!p.length) {
      tumpuk.pop();
      continue;
    }
    const j = p[floor(r() * p.length)];
    buka.add(kunci(i, j));
    lihat.add(j);
    tumpuk.push(j);
  }
  const jelajah = (dari, tutup = new Set()) => {
    const asal = new Map([[dari, null]]);
    const antre = [dari];
    for (const i of antre) for (const j of tetangga(i)) if (buka.has(kunci(i, j)) && !tutup.has(kunci(i, j)) && !asal.has(j)) asal.set(j, i), antre.push(j);
    return { asal, terjauh: antre.at(-1) };
  };
  const mulai = 0;
  const { asal, terjauh: akhir } = jelajah(mulai);
  const jalan = [];
  for (let i = akhir; i !== null; i = asal.get(i)) jalan.unshift(i);
  const g = min(gerbang, jalan.length - 2);
  const pintu = Array.from({ length: g }, (_, i) => {
    const k = max(1, Math.round(((i + 1) * (jalan.length - 1)) / (g + 1)));
    return { dari: jalan[k - 1], ke: jalan[k], kunci: kunci(jalan[k - 1], jalan[k]) };
  }).filter((p, i, d) => d.findIndex((x) => x.kunci === p.kunci) === i);
  // ruang = bagian labirin di antara dua gerbang
  const tutup = new Set(pintu.map((p) => p.kunci));
  const ruang = new Array(n).fill(-1);
  [mulai, ...pintu.map((p) => p.ke)].forEach((i, k) => { for (const j of jelajah(i, tutup).asal.keys()) ruang[j] = k; });
  // beberapa jalan tembus di dalam ruang yang sama, supaya tidak melelahkan dan bisa menghindari penjaga
  for (let i = 0; i < n; i++) for (const j of tetangga(i)) if (j > i && ruang[i] === ruang[j] && !buka.has(kunci(i, j)) && r() < 0.16) buka.add(kunci(i, j));
  const cabang = (i) => tetangga(i).filter((j) => buka.has(kunci(i, j))).length;
  const buntu = Array.from({ length: n }, (_, i) => i).filter((i) => i !== mulai && i !== akhir && cabang(i) === 1);
  const peti = buntu.slice(0, 6);
  // penjaga mondar-mandir di lorong lurus, tidak di petak tempat pemain muncul
  const muncul = new Set([mulai, ...pintu.flatMap((p) => [p.ke, p.dari])]);
  const lorong = [];
  for (let i = 0; i < n; i++)
    for (const [dx, dy] of [ARAH[0], ARAH[1]]) {
      const p = [i];
      let [x, y] = [i % l, floor(i / l)];
      while (x + dx < l && y + dy < t && buka.has(kunci(no(x, y), no(x + dx, y + dy))) && !tutup.has(kunci(no(x, y), no(x + dx, y + dy)))) p.push(no((x += dx), (y += dy)));
      if (p.length >= 3 && !p.some((q) => muncul.has(q))) lorong.push(p);
    }
  lorong.sort((a, b) => b.length - a.length || a[0] - b[0]);
  const jaga = [];
  for (const p of lorong) if (jaga.length < penjaga && !jaga.some((q) => q.some((x) => p.includes(x)))) jaga.push(p);
  // dinding: garis antara dua petak yang tidak tembus, dan tepi luar
  const dinding = [];
  const pusat = (i) => [(i % l) * PETAK, floor(i / l) * PETAK];
  for (let y = 0; y < t; y++) for (let x = 0; x <= l; x++) if (x === 0 || x === l || !buka.has(kunci(no(x - 1, y), no(x, y)))) dinding.push({ x: x * PETAK - PETAK / 2, z: y * PETAK, tegak: true });
  for (let y = 0; y <= t; y++) for (let x = 0; x < l; x++) if (y === 0 || y === t || !buka.has(kunci(no(x, y - 1), no(x, y)))) dinding.push({ x: x * PETAK, z: y * PETAK - PETAK / 2, tegak: false });
  for (const p of pintu) {
    const [[a, b], [c, d]] = [pusat(p.dari), pusat(p.ke)];
    Object.assign(p, { x: (a + c) / 2, z: (b + d) / 2, tegak: a !== c, terbuka: false });
  }
  return { l, t, mulai, akhir, jalan, pintu, ruang, buka, peti, jaga, dinding, pusat, petakDi: (x, z) => no(max(0, min(l - 1, Math.round(x / PETAK))), max(0, min(t - 1, Math.round(z / PETAK)))) };
}
/** Geser lingkaran (jari-jari r) keluar dari dinding dan gerbang tertutup. Mengembalikan [x, z, gerbang yang tersentuh]. */
export function dorong(d, x, z, r) {
  let sentuh = null;
  for (let ulang = 0; ulang < 2; ulang++)
    for (const w of [...d.dinding, ...d.pintu]) {
      if (w.terbuka) continue;
      const [a, b] = w.tegak ? [TEBAL / 2, PETAK / 2 + TEBAL / 2] : [PETAK / 2 + TEBAL / 2, TEBAL / 2];
      const [px, pz] = [max(w.x - a, min(w.x + a, x)), max(w.z - b, min(w.z + b, z))];
      const [dx, dz] = [x - px, z - pz];
      const j = hypot(dx, dz);
      if (j >= r) continue;
      if (w.dari !== undefined) sentuh = w;
      if (j > 1e-6) (x = px + (dx / j) * r), (z = pz + (dz / j) * r);
      else if (w.tegak) x = w.x + (x < w.x ? -1 : 1) * (a + r);
      else z = w.z + (z < w.z ? -1 : 1) * (b + r);
    }
  return [x, z, sentuh];
}
