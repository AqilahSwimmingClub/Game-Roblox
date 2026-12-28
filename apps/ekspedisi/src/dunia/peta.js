/** Peta pulau dari atas: gambar dasarnya dibuat sekali, dipakai minimap HP dan peta besar guru. */
import { CANDI, GUA, GUNUNG, JEMBATAN, LUAS, RUMAH, SEMUA_DERMAGA, keJalur, kePantai, tinggiTanah, zonaDi } from './pulau.js';

let dasar;
export function petaDasar(n = 340) {
  if (dasar) return dasar;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  const d = g.createImageData(n, n);
  const W = { pantai: [246, 224, 168], hutan: [96, 168, 76], sungai: [132, 184, 88], candi: [168, 178, 128], desa: [178, 194, 92], gunung: [136, 150, 88], pulau: [214, 190, 118] };
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i / n - 0.5) * LUAS;
      const z = (j / n - 0.5) * LUAS;
      const h = tinggiTanah(x, z);
      let w;
      if (h < 0) w = h > -1 ? [126, 222, 206] : h > -5 ? [52, 168, 186] : [34, 134, 168];
      else {
        const d = kePantai(x, z);
        const zona = zonaDi(x, z);
        w = d < 15 && zona !== 'sungai' ? W.pantai : W[zona === 'pantai' ? 'hutan' : zona];
        // peralihan hutan → desa / gunung dibuat lembut
        const alih = Math.min(1, Math.max(0, (Math.abs(x) - 74) / 34));
        if (d >= 15 && zona !== 'pulau' && alih > 0 && alih < 1) w = W.hutan.map((v, k) => v + (W[x > 0 ? 'desa' : 'gunung'][k] - v) * alih);
        const terang = 1 + Math.max(-0.22, Math.min(0.18, (h - tinggiTanah(x + 2, z + 2)) * -0.12));
        w = w.map((v) => v * terang);
        const kg = Math.hypot(x - GUNUNG.x, z - GUNUNG.z);
        if (kg < 36) w = [112, 98, 92].map((v) => v * terang);
        if (kg < 6) w = [255, 112, 40];
        if (kePantai(x, z) > 5 && keJalur(x, z) < 1.6) w = [222, 184, 128];
      }
      d.data.set([...w, 255], (j * n + i) * 4);
    }
  g.putImageData(d, 0, 0);
  const ke = (x) => (x / LUAS + 0.5) * n;
  g.fillStyle = '#8a5a30';
  g.fillRect(ke(JEMBATAN.x) - 2, ke(JEMBATAN.z1), 4, ke(JEMBATAN.z0) - ke(JEMBATAN.z1));
  for (const p of SEMUA_DERMAGA) g.fillRect(ke(p.x) - 1.5, ke(p.z0), 3, ke(p.z1) - ke(p.z0));
  g.fillStyle = '#c2553a';
  for (const p of RUMAH) g.fillRect(ke(p.x) - 2, ke(p.z) - 2, 4, 4);
  g.fillStyle = '#77705c';
  g.fillRect(ke(CANDI.x) - 6, ke(CANDI.z) - 7, 12, 10);
  g.fillStyle = '#7b5bd6';
  g.beginPath();
  g.arc(ke(GUA.x), ke(GUA.z), 3.5, 0, 7);
  g.fill();
  return (dasar = c);
}
const NAMA = [['Titik Mulai', 0, 74], ['Hutan Hujan', 4, 8], ['Candi', 0, -96], ['Gua Kristal', -52, -84], ['Gunung Api', -138, 24], ['Desa Nelayan', 140, 28], ['Laguna · menyelam', 16, 176], ['Mercusuar', -92, 236], ['Pulau Harta Karun', 104, 244]];
export function namaTempat(kanvas, { x, z, radius }) {
  const g = kanvas.getContext('2d');
  const k = kanvas.width / (radius * 2);
  g.font = '700 25px "Segoe UI", Roboto, Arial, sans-serif';
  g.textAlign = 'center';
  g.lineJoin = 'round';
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(10,44,54,.85)';
  g.fillStyle = '#fff';
  for (const [n, a, b] of NAMA) {
    g.strokeText(n, (a - x + radius) * k, (b - z + radius) * k);
    g.fillText(n, (a - x + radius) * k, (b - z + radius) * k);
  }
}
/** Gambar peta ke kanvas: pusat (x,z), radius meter. titik = [{x,z,warna,r,bentuk,arah}] */
export function gambarPeta(kanvas, { x = 0, z = 0, radius = LUAS / 2, titik = [] }) {
  const g = kanvas.getContext('2d');
  const n = kanvas.width;
  const b = petaDasar();
  const s = b.width / LUAS;
  g.fillStyle = 'rgb(34,134,168)';
  g.fillRect(0, 0, n, n);
  g.imageSmoothingEnabled = true;
  const k = n / (radius * 2);
  g.drawImage(b, 0, 0, b.width, b.height, (-LUAS / 2 - x + radius) * k, (-LUAS / 2 - z + radius) * k, (b.width / s) * k, (b.width / s) * k);
  for (const t of titik) {
    let px = (t.x - x + radius) * k;
    let py = (t.z - z + radius) * k;
    if (t.tepi) {
      const dx = px - n / 2;
      const dy = py - n / 2;
      const d = Math.hypot(dx, dy);
      const maks = n / 2 - t.r - 4;
      if (d > maks) [px, py] = [n / 2 + (dx / d) * maks, n / 2 + (dy / d) * maks];
    }
    g.save();
    g.translate(px, py);
    g.fillStyle = t.warna;
    g.strokeStyle = '#fff';
    g.lineWidth = Math.max(1.5, t.r * 0.28);
    g.beginPath();
    if (t.bentuk === 'panah') {
      g.rotate(Math.PI - t.arah);
      g.moveTo(0, -t.r * 1.4);
      g.lineTo(t.r, t.r);
      g.lineTo(0, t.r * 0.5);
      g.lineTo(-t.r, t.r);
      g.closePath();
    } else if (t.bentuk === 'bintang') for (let i = 0; i < 10; i++) g.lineTo(Math.sin((i / 5) * Math.PI) * t.r * (i % 2 ? 0.5 : 1.15), -Math.cos((i / 5) * Math.PI) * t.r * (i % 2 ? 0.5 : 1.15)), i === 9 && g.closePath();
    else g.arc(0, 0, t.r, 0, 7);
    g.stroke();
    g.fill();
    g.restore();
  }
}
