/** Peta pulau dari atas: gambar dasarnya dibuat sekali, dipakai minimap HP dan peta besar guru. */
import { CANDI, DERMAGA, GUA, JEMBATAN, LUAS, keJalur, kePantai, tinggiTanah, zonaDi } from './pulau.js';

let dasar;
export function petaDasar(n = 260) {
  if (dasar) return dasar;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  const d = g.createImageData(n, n);
  const W = { pantai: [246, 224, 168], hutan: [96, 168, 76], sungai: [132, 184, 88], candi: [168, 178, 128] };
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i / n - 0.5) * LUAS;
      const z = (j / n - 0.5) * LUAS;
      const h = tinggiTanah(x, z);
      let w;
      if (h < 0) w = h > -1 ? [126, 222, 206] : [52, 168, 186];
      else {
        w = W[zonaDi(x, z)];
        const terang = 1 + Math.max(-0.22, Math.min(0.18, (h - tinggiTanah(x + 2, z + 2)) * -0.12));
        w = w.map((v) => v * terang);
        if (kePantai(x, z) > 5 && keJalur(x, z) < 1.6) w = [222, 184, 128];
      }
      d.data.set([...w, 255], (j * n + i) * 4);
    }
  g.putImageData(d, 0, 0);
  const ke = (x) => (x / LUAS + 0.5) * n;
  g.fillStyle = '#8a5a30';
  g.fillRect(ke(JEMBATAN.x) - 2, ke(JEMBATAN.z1), 4, ke(JEMBATAN.z0) - ke(JEMBATAN.z1));
  g.fillRect(ke(DERMAGA.x) - 2, ke(DERMAGA.z0), 4, ke(DERMAGA.z1) - ke(DERMAGA.z0));
  g.fillStyle = '#77705c';
  g.fillRect(ke(CANDI.x) - 10, ke(CANDI.z) - 11, 20, 16);
  g.fillStyle = '#7b5bd6';
  g.beginPath();
  g.arc(ke(GUA.x), ke(GUA.z), 5, 0, 7);
  g.fill();
  return (dasar = c);
}
/** Gambar peta ke kanvas: pusat (x,z), radius meter. titik = [{x,z,warna,r,bentuk,arah}] */
export function gambarPeta(kanvas, { x = 0, z = 0, radius = LUAS / 2, titik = [] }) {
  const g = kanvas.getContext('2d');
  const n = kanvas.width;
  const b = petaDasar();
  const s = b.width / LUAS;
  g.fillStyle = '#34a8ba';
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
