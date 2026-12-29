/** Alat tampilan bersama halaman siswa dan guru. */
import { h } from '../../dashboard/src/lib.ts';
import { rich, richInline } from '../../dashboard/src/rich.ts';
export { h, rich, richInline };
export const el = (id) => document.getElementById(id);

const JALUR = {
  energi: 'M13 2L4 14h6l-1 8 9-12h-6z',
  kilat: 'M4 5l7 7-7 7v-4.2L6.8 12 4 9.2zm8 0l7 7-7 7v-4.2l2.8-2.8L12 9.2z',
  roket: 'M12 1.5c3 2.4 4.4 5.6 4.4 9.4l2.6 3.2v4.4l-4-2.2H9l-4 2.2v-4.4l2.6-3.2c0-3.8 1.4-7 4.4-9.4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM10.2 17.4h3.6L12 22.5z',
  rover: 'M4 8h6V5h5l3 3v3h3v4H3v-4h1zm8-1v2h4l-2-2zM5.5 15.6a2.4 2.4 0 1 1 0 4.8 2.4 2.4 0 0 1 0-4.8zm6.5 0a2.4 2.4 0 1 1 0 4.8 2.4 2.4 0 0 1 0-4.8zm6.5 0a2.4 2.4 0 1 1 0 4.8 2.4 2.4 0 0 1 0-4.8z',
  hover: 'M2 11l7-1 2-4h3l-1 4 9 2-5 3H6zM6 17h4l-2 4zm8 0h4l-2 4z',
  lompat: 'M12 3l7 8h-4v5H9v-5H5zM7 19h10v2H7z',
  lari: 'M13 2a2.2 2.2 0 1 1 0 4.4A2.2 2.2 0 0 1 13 2zM9.5 8.2L13 7.4l2.6 3.4 3.1.8-.4 1.8-4-1-1.1-1.4-.9 3.2 2.9 2.7.6 5.1-2 .2-.6-4.4-3.3-3-1.6 3.7L4 21.2l-1-1.6 3.7-2.5 2-6-1.6.9-.9 2.7-1.8-.6 1.2-3.7z',
  jip: 'M3 11l2-5h9l3 5h3a1 1 0 0 1 1 1v5h-2a2.5 2.5 0 0 1-5 0H10a2.5 2.5 0 0 1-5 0H3zm3.3-3L5.4 11H9V8zM11 8v3h3.6l-1.8-3zM7.5 15.8a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zm9 0a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z',
  perahu: 'M11 2v12H4zm2 3c3 2 5 5 5.5 9H13zM2 16h20l-3 5H5z',
  selam: 'M12 2h2v9h4l-5 6-5-6h4zM3 18c2 0 2 1.5 4.5 1.5S10 18 12 18s2 1.5 4.5 1.5S19 18 21 18v2c-2 0-2 1.5-4.5 1.5S14 20 12 20s-2 1.5-4.5 1.5S5 20 3 20z',
  luncur: 'M2 3l20 6-.5 1.8L13 8.3V11h2l1 5-2 6h-2l1-6-2-2-2 3-4 3-1-1.6 3-2.4 2-5h2V7.7L1.5 4.8z',
  mutiara: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zm-2.5 3.2a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6z',
  menu: 'M4 6h16v2.4H4zM4 10.8h16v2.4H4zM4 15.6h16V18H4z',
  bendera: 'M5 2h2v1.2h12l-3.2 4.4L19 12H7v10H5z',
  permata: 'M7 3h10l5 6-10 12L2 9zM8 5L5 9h4.2zm8 0l-1.2 4H19zM12 5l-1.4 4h2.8zM5.4 11L10 16.5 8.6 11zm5.3 0L12 16.8 13.3 11zm4.7 0L14 16.5 18.6 11z',
  cerah: 'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4zM4.9 3.5 7.7 6.300 6.300 7.700 3.500 4.900zM17.700 16.300l2.800 2.800-1.400 1.400-2.800-2.800zM19.100 3.500l1.400 1.400-2.800 2.800-1.400-1.400zM6.300 16.300l1.400 1.400-2.800 2.800-1.400-1.400z',
  berawan: 'M7 19a5 5 0 0 1-.6-9.960A6 6 0 0 1 18 10.100 4.500 4.500 0 0 1 17.500 19z',
  hujan: 'M7 14a4.500 4.500 0 0 1-.5-8.970A5.500 5.500 0 0 1 17 6.100 4 4 0 0 1 17 14zM7.500 16h2l-1.500 5H6zM12 16h2l-1.500 5h-2zM16.500 16h2L17 21h-2z',
  badai: 'M7 13a4.500 4.500 0 0 1-.5-8.970A5.500 5.500 0 0 1 17 5.100 4 4 0 0 1 17 13h-2.500l1-2h-4L9 17h3l-1.500 6 6-8h-3l1-2z',
  kabut: 'M4 5h16v2H4zM2 9h14v2H2zM18 9h4v2h-4zM4 13h16v2H4zM2 17h5v2H2zM9 17h13v2H9z',
  pelangi: 'M1 19a11 11 0 0 1 22 0h-3a8 8 0 0 0-16 0zM6 19a6 6 0 0 1 12 0h-2.500a3.500 3.500 0 0 0-7 0z',
  salju: 'M11 1h2v4.200l2.300-1.300 1 1.700L13 7.500v2.800l2.400-1.400.1-3.800h2l-.1 2.700 3.700-2.100 1 1.700-3.700 2.100 2.300 1.300-1 1.700-3.300-1.900L14 12l2.400 1.400 3.300-1.900 1 1.700-2.300 1.300 3.700 2.100-1 1.700-3.700-2.100.1 2.700h-2l-.1-3.800L13 13.700v2.800l3.300 1.900-1 1.700-2.300-1.300V23h-2v-4.200l-2.300 1.300-1-1.700 3.300-1.900v-2.800l-2.400 1.400-.1 3.800h-2l.1-2.700-3.700 2.100-1-1.700 3.700-2.100-2.300-1.300 1-1.700 3.300 1.900L10 12l-2.400-1.400-3.300 1.900-1-1.700 2.300-1.300-3.700-2.100 1-1.700 3.700 2.100-.1-2.700h2l.1 3.800 2.400 1.400V7.500L7.700 5.600l1-1.700L11 5.200z',
  jam: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1 4v7l5 3 1-1.7-4-2.3V6z',
  bintang: 'M12 2l3 6.6 7 .8-5.2 4.8 1.4 7L12 17.7 5.8 21.2l1.4-7L2 9.4l7-.8z',
};
export function ikon(n, ukuran = 24) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('width', ukuran);
  s.setAttribute('height', ukuran);
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', JALUR[n]);
  p.setAttribute('fill', 'currentColor');
  p.setAttribute('fill-rule', 'evenodd');
  s.append(p);
  return s;
}
export const HURUF = 'ABCDEF';
/** Kunci/jawaban dalam bentuk yang enak dibaca. */
export function bacaKunci(soal, k) {
  if (soal.tipe === 'bs') return k.split(',').map((v, i) => `${i + 1}. ${(soal.label ?? ['Benar', 'Salah'])[v === 'B' ? 0 : 1]}`).join(' · ');
  return k.split(',').map((x) => `${x}. ${soal.opsi[HURUF.indexOf(x)] || 'gambar'}`).join('\n');
}

/** Kertas warna-warni; berhenti sendiri. */
export function konfeti(induk, detik = 7) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = h('canvas', { class: 'konfeti', 'aria-hidden': 'true' });
  induk.append(c);
  const w = (c.width = innerWidth);
  const t = (c.height = innerHeight);
  const g = c.getContext('2d');
  const W = ['#ffce3d', '#ef5b5b', '#3da5f4', '#43c97b', '#b57bee', '#fff'];
  const k = Array.from({ length: 130 }, (_, i) => ({ x: Math.random() * w, y: -Math.random() * t, v: 90 + Math.random() * 130, s: 5 + Math.random() * 7, a: Math.random() * 6, w: W[i % 6] }));
  const mulai = performance.now();
  let lalu = mulai;
  const f = (n) => {
    const dt = Math.min(0.05, (n - lalu) / 1000);
    lalu = n;
    const habis = n - mulai > detik * 1000;
    g.clearRect(0, 0, w, t);
    let ada = false;
    for (const p of k) {
      p.y += p.v * dt;
      p.a += dt * 4;
      if (p.y > t + 10 && !habis) p.y = -10;
      if (p.y < t + 10) ada = true;
      g.save();
      g.translate(p.x + Math.sin(p.a) * 12, p.y);
      g.rotate(p.a);
      g.fillStyle = p.w;
      g.fillRect(-p.s / 2, (-p.s / 3) * Math.cos(p.a * 1.6), p.s, p.s * 0.66 * Math.abs(Math.cos(p.a * 1.6)) + 1);
      g.restore();
    }
    if (ada && c.isConnected) requestAnimationFrame(f);
    else c.remove();
  };
  requestAnimationFrame(f);
}
