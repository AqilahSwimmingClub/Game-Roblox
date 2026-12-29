/** Peta kecil lintasan dan peta empat arena untuk guru. */
const simpan = new Map();
/** Garis lintasan yang pas di kotak seukuran u, dengan jarak tepi. */
function skala(L, u, tepi) {
  const kunci = `${L.arena.id}:${u}`;
  if (simpan.has(kunci)) return simpan.get(kunci);
  const [x, z] = [L.P.map((p) => p[0]), L.P.map((p) => p[2])];
  const [x0, x1, z0, z1] = [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)];
  const s = (u - tepi * 2) / Math.max(x1 - x0, z1 - z0);
  const [ox, oz] = [(u - (x1 - x0) * s) / 2 - x0 * s, (u - (z1 - z0) * s) / 2 - z0 * s];
  const garis = new Path2D();
  L.P.forEach((p, i) => garis[i ? 'lineTo' : 'moveTo'](ox + p[0] * s, oz + p[2] * s));
  garis.closePath();
  if (L.pintas) for (let d = L.pintas.d0 + 1; d < L.pintas.d1; d += 3) {
    const p = L.titik(d, L.pintasDi(d).l);
    garis[d < L.pintas.d0 + 2 ? 'moveTo' : 'lineTo'](ox + p.x * s, oz + p.z * s);
  }
  const hasil = { garis, ke: (d) => ((p) => [ox + p.x * s, oz + p.z * s])(L.di(d)) };
  simpan.set(kunci, hasil);
  return hasil;
}
/** titik = [{ d, warna, r, aku }] */
export function gambarLintasan(g, L, u, titik, { tepi = 14, tebal = 9, jalan = 'rgba(255,255,255,.92)', pinggir = 'rgba(10,18,44,.75)' } = {}) {
  const { garis, ke } = skala(L, u, tepi);
  g.lineJoin = 'round';
  g.strokeStyle = pinggir;
  g.lineWidth = tebal + 6;
  g.stroke(garis);
  g.strokeStyle = jalan;
  g.lineWidth = tebal;
  g.stroke(garis);
  const [sx, sy] = ke(0);
  g.fillStyle = '#e5342f';
  g.fillRect(sx - 3, sy - tebal * 0.8, 6, tebal * 1.6);
  for (const t of titik) {
    const [x, y] = ke(t.d);
    g.beginPath();
    g.arc(x, y, t.r ?? 5, 0, 7);
    g.fillStyle = t.warna;
    g.fill();
    g.lineWidth = t.aku ? 3 : 1.5;
    g.strokeStyle = t.aku ? '#101a3a' : 'rgba(10,18,44,.8)';
    g.stroke();
  }
}
