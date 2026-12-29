/** Gambar khas kota; gambar item dipakai bersama Djawas Racing. */
import { gambar as dasar } from '../../../racing/src/main/ikon.js';
const garis = (d, t = 4.5) => `<path d="${d}" stroke="currentColor" stroke-width="${t}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const isi = (d, w = 'currentColor') => `<path d="${d}" fill="${w}"/>`;
const G = {
  paket: isi('M24 4 43 13v22L24 44 5 35V13z', '#d99a4e') + isi('M24 4 43 13 24 22 5 13z', '#f1bd78') + isi('M20 6l19 9v7l-5-2v-5L15 8z', '#fff3da') + garis('M24 22v22', 2),
  tolong: isi('M24 42C9 32 4 24 4 16a10 10 0 0 1 20-3 10 10 0 0 1 20 3c0 8-5 16-20 26z', '#ff5d73') + isi('M21 15h6v6h6v6h-6v6h-6v-6h-6v-6h6z', '#fff'),
  bendera: isi('M9 5h5v38H9z', '#dfe7f5') + isi('M14 7h26l-6 9 6 9H14z', '#fff') + isi('M14 7h9v9h-9zM32 7h8l-6 9h-2zM23 16h9v9h-9z', '#1d2f60'),
  kapsul: isi('M24 4 40 18 24 44 8 18z', '#b07bff') + isi('M24 4 32 18H16z', '#e2ccff') + isi('M16 18h16l-8 26z', '#8a4df0'),
  lompat: garis('M6 40c8 0 10-22 22-26') + isi('M42 8 27 9l9 12z') + garis('M34 40h8', 4),
  peta: isi('M4 10l13-5 14 5 13-5v33l-13 5-14-5-13 5z', '#eaf3da') + isi('M17 5l14 5v33l-14-5z', '#bcd8ef') + garis('M9 32c6-10 14 2 18-8s8-6 12-10', 3.4).replace('currentColor', '#ff6a2a'),
  garasi: isi('M4 20 24 6l20 14v23H4z') + isi('M11 24h26v19H11z', '#12315a') + isi('M14 34l3-6h14l3 6v6H14z', '#ffc531') + '<circle cx="18" cy="40" r="2.500" fill="#fff"/><circle cx="30" cy="40" r="2.500" fill="#fff"/>',
  reset: garis('M38 14A17 17 0 1 0 41 27', 5) + isi('M42 5v14H28z'),
  ganti: garis('M9 18h26M29 10l8 8-8 8M39 32H13M19 24l-8 8 8 8', 4.4),
  naik: garis('M24 40V10M11 22 24 9l13 13', 6),
  turun: garis('M24 8v30M11 26l13 13 13-13', 6),
  koin: '<circle cx="24" cy="24" r="19" fill="#f2a80c"/><circle cx="24" cy="24" r="15" fill="#ffd23c"/>' + isi('M20 13h9a7 7 0 0 1 3 13 7 7 0 0 1-4 10h-8zm5 5v5h3a2.500 2.500 0 0 0 0-5zm0 9v5h3a2.500 2.500 0 0 0 0-5z', '#b26a00'),
  drone: garis('M8 12h12M28 12h12M14 12v7M34 12v7', 4) + isi('M12 19h24l-4 9H16z') + garis('M24 28v7M17 40h14l-2-5H19z', 3),
  sport: isi('M3 30l5-5 9-2 7-6h11l6 7 4 2v7H3z') + '<circle cx="13" cy="33" r="5" fill="#fff"/><circle cx="36" cy="33" r="5" fill="#fff"/>',
  buggy: isi('M5 28h7l5-13h15l6 13h6v5H5z') + isi('M19 18h11l4 10H15z', '#12315a') + '<circle cx="12" cy="34" r="7" fill="#fff"/><circle cx="36" cy="34" r="7" fill="#fff"/>',
  bus: isi('M5 11h35l4 11v14H5z') + isi('M9 15h7v8H9zM19 15h7v8h-7zM29 15h8l2 8H29z', '#12315a') + '<circle cx="14" cy="36" r="5" fill="#fff"/><circle cx="34" cy="36" r="5" fill="#fff"/>',
  hover: isi('M4 24l14-3 6-8h7l-3 8 16 4-7 7H12z') + garis('M12 39h6M22 41h8M34 39h5', 3.4),
  amfibi: isi('M4 26h40l-6 11H11zM15 14h13l6 10H15z') + garis('M4 43c5 0 5-3 10-3s5 3 10 3 5-3 10-3 5 3 10 3', 3),
  heli: isi('M10 18h22l11 2v4H32c0 8-3 12-10 12h-5C9 36 6 30 6 25c0-4 2-7 4-7z') + garis('M4 10h32M20 10v7M12 42h20', 3.400) + isi('M10 22h9v8H8c0-4 1-6 2-8z', '#12315a'),
  vtol: isi('M24 4c3 4 4 9 4 14l16 8v5l-16-3-1 8 5 4v3l-8-2-8 2v-3l5-4-1-8-16 3v-5l16-8c0-5 1-10 4-14z'),
};
export function gambar(n, ukuran = 48) {
  if (!G[n]) return dasar(n, ukuran);
  const s = document.createElement('span');
  s.innerHTML = `<svg viewBox="0 0 48 48" width="${ukuran}" height="${ukuran}" aria-hidden="true">${G[n]}</svg>`;
  return s.firstChild;
}
