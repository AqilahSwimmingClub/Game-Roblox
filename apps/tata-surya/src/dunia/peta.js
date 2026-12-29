/** Radar bulat di HP dan peta empat planet di tablet guru. */
import { JEMBATAN, LAYANG, PLANET, PLATFORM, ROKET, batas, lebar, tempat, tinggi } from './tempat.js';

const WARNA = { bulan: [126, 130, 138], mars: [188, 92, 50], saturnus: [138, 170, 206] };
const dasar = {};
function petaDasar(id, n = 280) {
  if (dasar[id]) return dasar[id];
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  const LEBAR = lebar(id);
  const s = n / (LEBAR * 2);
  const ke = (v) => (v + LEBAR) * s;
  if (id === 'jupiter') {
    const l = g.createLinearGradient(0, 0, n, n);
    ['#8a4a20', '#c07a3e', '#9a5426', '#d49a5c', '#8a4a20'].forEach((w, i) => l.addColorStop(i / 4, w));
    g.fillStyle = l;
    g.fillRect(0, 0, n, n);
    g.strokeStyle = '#6fd8ff';
    g.lineWidth = 5.4 * s;
    for (const j of JEMBATAN) g.beginPath(), g.moveTo(ke(j.x0), ke(j.z0)), g.lineTo(ke(j.x1), ke(j.z1)), g.stroke();
    g.fillStyle = '#56616d';
    for (const p of PLATFORM) g.beginPath(), g.arc(ke(p.x), ke(p.z), p.r * s, 0, 7), g.fill();
  } else {
    const d = g.createImageData(n, n);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const [x, z] = [i / s - LEBAR, j / s - LEBAR];
        const terang = 0.82 + Math.max(-0.4, Math.min(0.45, (tinggi(id, x + 2, z + 2) - tinggi(id, x, z)) * -0.2)) - (Math.hypot(x, z) > batas(id) ? 0.32 : 0);
        d.data.set([...WARNA[id].map((v) => v * terang), 255], (j * n + i) * 4);
      }
    g.putImageData(d, 0, 0);
  }
  // luncuran: garis putus-putus dari pangkal ke ujung; jembatan dan batu melayang
  g.lineWidth = Math.max(1.4, 2.6 * s);
  g.setLineDash([4, 3]);
  g.strokeStyle = 'rgba(180,255,235,.85)';
  for (const l of tempat(id).luncur) {
    g.beginPath();
    l.titik.forEach(([x, , z]) => g.lineTo(ke(x), ke(z)));
    g.stroke();
  }
  g.setLineDash([]);
  g.fillStyle = g.strokeStyle = 'rgba(235,240,245,.8)';
  for (const p of LAYANG[id]) {
    g.beginPath();
    if (p.r) g.arc(ke(p.x), ke(p.z), p.r * s, 0, 7), g.fill();
    else g.moveTo(ke(p.x0), ke(p.z0)), g.lineTo(ke(p.x1), ke(p.z1)), g.stroke();
  }
  g.fillStyle = '#e5484d';
  g.beginPath();
  g.arc(ke(ROKET.x), ke(ROKET.z), 7 * s, 0, 7);
  g.fill();
  return (dasar[id] = c);
}
function titikkan(g, px, py, t) {
  g.save();
  g.translate(px, py);
  g.fillStyle = t.warna;
  g.strokeStyle = t.garis ?? '#fff';
  g.lineWidth = Math.max(1.5, t.r * 0.28);
  g.beginPath();
  if (t.bentuk === 'panah') {
    g.moveTo(0, -t.r * 1.4);
    g.lineTo(t.r, t.r);
    g.lineTo(0, t.r * 0.5);
    g.lineTo(-t.r, t.r);
    g.closePath();
  } else if (t.bentuk === 'bintang') {
    for (let i = 0; i < 10; i++) g.lineTo(Math.sin((i / 5) * Math.PI) * t.r * (i % 2 ? 0.5 : 1.15), -Math.cos((i / 5) * Math.PI) * t.r * (i % 2 ? 0.5 : 1.15));
    g.closePath();
  } else if (t.bentuk === 'tanya') {
    g.arc(0, 0, t.r, 0, 7);
    g.fill();
    g.stroke();
    g.fillStyle = '#fff';
    g.font = `800 ${Math.round(t.r * 1.5)}px "Plus Jakarta Sans", "Segoe UI", Roboto, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(t.huruf ?? '?', 0, t.r * 0.08);
    return void g.restore();
  } else g.arc(0, 0, t.r, 0, 7);
  g.stroke();
  g.fill();
  g.restore();
}
/** Radar berputar mengikuti kamera: atas = arah pandang. */
export function gambarRadar(kanvas, id, { x, z, yaw, arah, radius = 62, titik, sapuan = 0 }) {
  const g = kanvas.getContext('2d');
  const n = kanvas.width;
  const k = n / (radius * 2);
  const b = petaDasar(id);
  const LEBAR = lebar(id);
  g.fillStyle = '#0b1626';
  g.fillRect(0, 0, n, n);
  g.save();
  g.translate(n / 2, n / 2);
  g.rotate(yaw);
  g.globalAlpha = 0.72;
  g.drawImage(b, (-LEBAR - x) * k, (-LEBAR - z) * k, LEBAR * 2 * k, LEBAR * 2 * k);
  g.restore();
  g.strokeStyle = 'rgba(120,230,255,.4)';
  g.lineWidth = 1.5;
  for (const r of [0.33, 0.66]) g.beginPath(), g.arc(n / 2, n / 2, (n / 2) * r, 0, 7), g.stroke();
  const s = g.createConicGradient?.(sapuan, n / 2, n / 2);
  if (s) {
    s.addColorStop(0, 'rgba(110,235,255,0)');
    s.addColorStop(0.82, 'rgba(110,235,255,0)');
    s.addColorStop(1, 'rgba(110,235,255,.42)');
    g.fillStyle = s;
    g.fillRect(0, 0, n, n);
  }
  const [c, d] = [Math.cos(yaw), Math.sin(yaw)];
  for (const t of titik) {
    const [dx, dz] = [(t.x - x) * k, (t.z - z) * k];
    let [px, py] = [dx * c - dz * d, dx * d + dz * c];
    const j = Math.hypot(px, py);
    const maks = n / 2 - t.r - 5;
    if (j > maks) {
      if (!t.tepi) continue;
      [px, py] = [(px / j) * maks, (py / j) * maks];
    }
    titikkan(g, n / 2 + px, n / 2 + py, t);
  }
  g.save();
  g.translate(n / 2, n / 2);
  g.rotate(yaw - arah + Math.PI);
  titikkan(g, 0, 0, { bentuk: 'panah', r: 11, warna: '#35c8ff' });
  g.restore();
}
/** Peta seluruh planet (utara di atas) untuk siswa. */
export function gambarPeta(kanvas, id, titik, arah) {
  const g = kanvas.getContext('2d');
  const n = kanvas.width;
  const LEBAR = lebar(id);
  const r = batas(id) + 8;
  const k = n / (r * 2);
  g.fillStyle = '#0b1626';
  g.fillRect(0, 0, n, n);
  g.drawImage(petaDasar(id), (r - LEBAR) * k, (r - LEBAR) * k, LEBAR * 2 * k, LEBAR * 2 * k);
  for (const t of titik) {
    const [x, y] = [(t.x + r) * k, (t.z + r) * k];
    if (t.bentuk === 'panah') {
      g.save();
      g.translate(x, y);
      g.rotate(Math.PI - arah);
      titikkan(g, 0, 0, t);
      g.restore();
    } else titikkan(g, x, y, t);
  }
}
/** Empat peta kecil dengan posisi siswa, untuk tablet guru. */
export function gambarSemua(kanvas, siswa, misi) {
  const g = kanvas.getContext('2d');
  const n = kanvas.width / 2;
  g.fillStyle = '#0b1626';
  g.fillRect(0, 0, n * 2, n * 2);
  PLANET.forEach((p, i) => {
    const [ox, oy] = [(i % 2) * n, Math.floor(i / 2) * n];
    const LEBAR = lebar(p.id);
    const r = batas(p.id) + 4;
    const k = (n - 8) / (r * 2);
    const ke = (v) => (v + r) * k;
    g.save();
    g.translate(ox + 4, oy + 4);
    g.beginPath();
    g.roundRect(0, 0, n - 8, n - 8, 18);
    g.clip();
    g.drawImage(petaDasar(p.id), (r - LEBAR) * k, (r - LEBAR) * k, LEBAR * 2 * k, LEBAR * 2 * k);
    for (const m of misi) if (m.planet === i) titikkan(g, ke(m.x), ke(m.z), { bentuk: 'bintang', r: 8, warna: '#ffb700' });
    const di = siswa.filter((s) => (s.planet ?? 0) === i);
    for (const s of di) titikkan(g, ke(s.x), ke(s.z), { r: 7, warna: s.warna });
    const teks = `${p.nama} · ${di.length} siswa`;
    g.font = '700 21px "Plus Jakarta Sans", "Segoe UI", Roboto, sans-serif';
    g.fillStyle = 'rgba(8,16,30,.78)';
    g.beginPath();
    g.roundRect(10, 10, g.measureText(teks).width + 24, 36, 12);
    g.fill();
    g.fillStyle = '#fff';
    g.fillText(teks, 22, 35);
    g.restore();
  });
}
