/** Pencari jalan untuk robot uji: rute kaki (berjalan, tangga, lompat rendah) dari peta yang sama dengan yang dipakai game. */
const { worldLayout } = await import('../../packages/shared/dist/index.js');
const CELL = 0.6;
const BADAN = { step: 0.42, height: 1.75 };
const peta = new Map();

function solids(world) {
  if (peta.has(world)) return peta.get(world);
  const k = worldLayout(world);
  const grid = new Map();
  const add = (a) => {
    for (let i = Math.floor(a.x0 / 8); i <= Math.floor(a.x1 / 8); i++)
      for (let j = Math.floor(a.z0 / 8); j <= Math.floor(a.z1 / 8); j++) {
        const key = i * 4096 + j;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(a);
      }
  };
  for (const b of k.boxes) if (b.k !== 'decor') add({ x0: b.x - b.sx / 2, x1: b.x + b.sx / 2, y0: b.y - b.sy / 2, y1: b.y + b.sy / 2, z0: b.z - b.sz / 2, z1: b.z + b.sz / 2 });
  for (const d of k.discs) if (d.k !== 'decor' && d.axis === 'y') add({ x0: d.x - d.r, x1: d.x + d.r, y0: d.y - d.h / 2, y1: d.y + d.h / 2, z0: d.z - d.r, z1: d.z + d.r });
  const m = { water: k.water, gerbang: k.living?.rifts ?? [], near: (x, z) => grid.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)) ?? [] };
  peta.set(world, m);
  return m;
}

/** Titik-titik belok dari `a` ke dekat `b`, atau null bila tidak ada jalan. Diutamakan yang berjarak aman dari tembok. */
export const rute = (world, a, b, dekat = 1.2) => cari(world, a, b, dekat, 1) ?? cari(world, a, b, dekat + 0.8, 0.42);

function cari(world, a, b, dekat, r) {
  const m = solids(world);
  const kotak = (x, z) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].flatMap(([dx, dz]) => m.near(x + dx, z + dz));
  const stand = (x, z, y) => {
    if (m.water.some((w) => x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1 && y < w.surface + 0.3)) return null; // hindari air
    if (m.gerbang.some((w) => Math.hypot(x - w.x, z - w.z) < 3.2 && Math.abs(y - w.y) < 4 && Math.hypot(a.x - w.x, a.z - w.z) > 3.2)) return null; // gerbang memindahkan pemain atau membuka menu dunia
    let g = -Infinity;
    for (const s of m.near(x, z)) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && s.y1 <= y + 0.45 && s.y1 > g) g = s.y1;
    if (g < y - 4) return null;
    for (const s of kotak(x, z)) {
      if (s.y1 <= g + BADAN.step || s.y0 >= g + BADAN.height) continue;
      const cx = Math.max(s.x0, Math.min(x, s.x1));
      const cz = Math.max(s.z0, Math.min(z, s.z1));
      const rr = Math.hypot(x - a.x, z - a.z) < 2.5 ? 0.42 : r; // di sekitar titik berangkat boleh mepet
      if ((x - cx) ** 2 + (z - cz) ** 2 < rr ** 2) return null;
    }
    return g;
  };
  const batas = { x0: Math.min(a.x, b.x) - 70, x1: Math.max(a.x, b.x) + 70, z0: Math.min(a.z, b.z) - 70, z1: Math.max(a.z, b.z) + 70 };
  // Terarah ke tujuan (A* dengan ember biaya), jadi hanya sebagian kecil peta yang diperiksa
  const seen = new Set();
  const list = [];
  const ember = [];
  const taruh = (x, y, z, from, langkah) => {
    const f = Math.floor(langkah + (Math.abs(x - b.x) + Math.abs(z - b.z)) / CELL);
    (ember[f] ??= []).push(list.length);
    list.push({ x, y, z, from, langkah });
  };
  taruh(a.x, a.y, a.z, -1, 0);
  for (let f = 0; f < ember.length; f++) {
    while (ember[f]?.length) {
      const n = ember[f].pop();
      const p = list[n];
      if (Math.hypot(p.x - b.x, p.z - b.z) < dekat && Math.abs(p.y - b.y) < 2.5) {
        const jalan = [];
        for (let i = n; i >= 0; i = list[i].from) jalan.unshift(list[i]);
        return jalan.filter((_, i) => i % 4 === 3 || i === jalan.length - 1).map(({ x, z }) => ({ x, z }));
      }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = p.x + dx * CELL;
        const z = p.z + dz * CELL;
        if (x < batas.x0 || x > batas.x1 || z < batas.z0 || z > batas.z1) continue;
        const key = ((Math.round((x - a.x) / CELL) + 2000) * 4000 + Math.round((z - a.z) / CELL) + 2000) * 512 + Math.round(p.y * 4) + 64;
        if (seen.has(key)) continue;
        seen.add(key);
        const g = stand(x, z, p.y);
        if (g !== null) taruh(x, g, z, n, p.langkah + 1);
      }
    }
  }
  return null;
}
