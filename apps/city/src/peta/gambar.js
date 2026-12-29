/** Peta 2D pulau: dipakai minimap dan peta besar siswa serta pemantauan guru. */
import { peta } from './peta.js';
import { HALTE, LEBAR, PANJANG, X0, Z0, ZONA, zonaDi } from './zona.js';

const WARNA = { kota: [139, 190, 110], pantai: [150, 196, 104], hutan: [70, 138, 66], bandara: [176, 188, 116], salju: [236, 243, 252], masa: [122, 176, 150] };
const JALAN = { jalan: ['#4a5062', 14], bulevar: ['#3d4356', 20], raya: ['#3d4356', 26], tanah: ['#9b7448', 10], salju: ['#9fb4d2', 11], jembatan: ['#5b6275', 13], kayu: ['#8a5f39', 9], layang: ['#7a5cff', 14], landasan: ['#2d3240', 40] };
/** Petanya memanjang ke bawah: tinggi = lebar × BANDING. */
export const BANDING = PANJANG / LEBAR;
export const PADAX = (x, u) => ((x - X0) / LEBAR) * u;
export const PADAZ = (z, u) => ((z - Z0) / LEBAR) * u;
const simpan = new Map();
/** Kanvas peta dasar selebar u; dibuat sekali. */
export function petaDasar(u = 1024) {
  if (simpan.has(u)) return simpan.get(u);
  const P = peta();
  const c = document.createElement('canvas');
  c.width = u;
  c.height = Math.round(u * BANDING);
  const g = c.getContext('2d');
  const n = Math.min(u, 480);
  const t = Math.round(n * BANDING);
  const d = g.createImageData(n, t);
  for (let j = 0; j < t; j++)
    for (let i = 0; i < n; i++) {
      const [x, z] = [((i + 0.5) / n) * LEBAR + X0, ((j + 0.5) / n) * LEBAR + Z0];
      const h = P.tanah(x, z);
      let w;
      if (h < 0) w = h > -2.5 ? [96, 200, 220] : [54, 146, 204];
      else if (h < 3) w = [238, 218, 164];
      else {
        const s = zonaDi(x, z).id;
        w = s === 'salju' && h < 24 ? [140, 178, 120] : WARNA[s];
        const terang = 1 + Math.max(-0.22, Math.min(0.22, (h - P.tanah(x + 7, z + 7)) * 0.05));
        w = w.map((v) => v * terang);
      }
      d.data.set([...w, 255], (j * n + i) * 4);
    }
  const kecil = document.createElement('canvas');
  kecil.width = n;
  kecil.height = t;
  kecil.getContext('2d').putImageData(d, 0, 0);
  g.imageSmoothingEnabled = true;
  g.drawImage(kecil, 0, 0, u, c.height);
  g.lineCap = g.lineJoin = 'round';
  const jalur = (e, tebal, warna) => {
    g.strokeStyle = warna;
    g.lineWidth = Math.max(1.4, (tebal / LEBAR) * u);
    g.beginPath();
    for (let k = 0; k <= e.n; k += 3) g[k ? 'lineTo' : 'moveTo'](PADAX(e.x[k], u), PADAZ(e.z[k], u));
    g.lineTo(PADAX(e.x[e.n], u), PADAZ(e.z[e.n], u));
    g.stroke();
  };
  const urut = [...P.ruas].sort((a, b) => (a.melayang ? 1 : 0) - (b.melayang ? 1 : 0));
  for (const e of urut) jalur(e, JALAN[e.jenis][1] + 9, 'rgba(255,255,255,.75)');
  for (const e of urut) jalur(e, JALAN[e.jenis][1], JALAN[e.jenis][0]);
  simpan.set(u, c);
  return c;
}
export function titik(g, x, y, r, warna, tepi = '#fff') {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = warna;
  g.fill();
  g.lineWidth = r * 0.32;
  g.strokeStyle = tepi;
  g.stroke();
}
export function panah(g, x, y, r, a, warna = '#ffd23c') {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  g.moveTo(0, -r * 1.25);
  g.lineTo(r * 0.85, r);
  g.lineTo(0, r * 0.45);
  g.lineTo(-r * 0.85, r);
  g.closePath();
  g.fillStyle = warna;
  g.strokeStyle = '#10203c';
  g.lineWidth = r * 0.28;
  g.stroke();
  g.fill();
  g.restore();
}
/**
 * Minimap berputar mengikuti arah pemain. o = { x, z, a, rute [[x,y,z]…], tujuan {x,z}, warna, teman [{x,z,warna}] }; jangkau = meter dari tengah ke tepi.
 */
export function minimap(g, u, o, jangkau = 170) {
  const D = petaDasar(1536);
  const s = u / 2 / jangkau;
  const ke = (x, z) => [(x - o.x) * s, (z - o.z) * s];
  g.save();
  g.clearRect(0, 0, u, u);
  g.beginPath();
  g.roundRect(3, 3, u - 6, u - 6, u * 0.1);
  g.clip();
  g.fillStyle = '#3692cc';
  g.fillRect(0, 0, u, u);
  g.translate(u / 2, u / 2);
  // arah maju pemain (sin a, cos a) dibuat menghadap ke atas layar
  g.rotate(Math.PI + o.a);
  const p = (LEBAR * s) / D.width;
  g.save();
  const [px, pz] = ke(X0, Z0);
  g.translate(px, pz);
  g.scale(p, p);
  g.drawImage(D, 0, 0);
  g.restore();
  g.fillStyle = 'rgba(16,24,36,.34)'; // diredupkan supaya rute dan titiknya menonjol
  g.fillRect(-u, -u, 2 * u, 2 * u);
  if (o.rute?.length > 1) {
    g.strokeStyle = o.warna ?? '#ffb71c';
    g.lineWidth = u * 0.035;
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(0, 0);
    for (const [x, , z] of o.rute) {
      const [a, b] = ke(x, z);
      g.lineTo(a, b);
      if (Math.hypot(a, b) > u) break;
    }
    g.stroke();
  }
  for (const t of o.teman ?? []) {
    const [a, b] = ke(t.x, t.z);
    if (Math.hypot(a, b) < u / 2) titik(g, a, b, u * 0.026, t.warna);
  }
  if (o.tujuan) {
    let [a, b] = ke(o.tujuan.x, o.tujuan.z);
    const d = Math.hypot(a, b);
    const m = u / 2 - u * 0.075;
    if (d > m) [a, b] = [(a / d) * m, (b / d) * m];
    titik(g, a, b, u * 0.05, o.warna ?? '#ffb71c', '#10203c');
  }
  g.restore();
  panah(g, u / 2, u / 2, u * 0.055, 0);
  g.strokeStyle = 'rgba(12,16,24,.85)';
  g.lineWidth = 6;
  g.beginPath();
  g.roundRect(3, 3, u - 6, u - 6, u * 0.1);
  g.stroke();
}
/** Kanvas selebar u, setinggi u × BANDING. Peta utuh dengan nama zona, halte, dan siapa saja di mana. */
export function petaPenuh(g, u, { orang = [], aku = null, tujuan = null, rute = null, halte = true, warna } = {}) {
  g.clearRect(0, 0, u, u * BANDING);
  g.drawImage(petaDasar(1024), 0, 0, u, u * BANDING);
  const px = (v) => PADAX(v, u);
  const pz = (v) => PADAZ(v, u);
  if (rute?.length > 1) {
    g.strokeStyle = warna ?? '#ffb71c';
    g.lineWidth = u * 0.009;
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    rute.forEach(([x, , z], i) => g[i ? 'lineTo' : 'moveTo'](px(x), pz(z)));
    g.stroke();
  }
  if (halte) for (const h of HALTE) {
    const s = peta().simpang[h.id];
    titik(g, px(s.x), pz(s.z), u * 0.009, '#1f4fa8');
  }
  for (const o of orang) titik(g, px(o.x), pz(o.z), u * 0.017, o.warna);
  g.textAlign = 'center';
  g.font = `800 ${Math.round(u * 0.05)}px "Plus Jakarta Sans", Montserrat, Arial, sans-serif`;
  g.lineWidth = u * 0.009;
  g.lineJoin = 'round';
  for (const z of ZONA) {
    const [x, y] = [px(z.pusat[0]), pz(z.pusat[1]) - u * 0.045];
    g.strokeStyle = 'rgba(16,32,60,.85)';
    g.strokeText(z.pendek, x, y);
    g.fillStyle = '#fff';
    g.fillText(z.pendek, x, y);
  }
  if (tujuan) titik(g, px(tujuan.x), pz(tujuan.z), u * 0.016, warna ?? '#ffb71c', '#10203c');
  if (aku) panah(g, px(aku.x), pz(aku.z), u * 0.02, Math.PI - aku.a);
}
