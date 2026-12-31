/** Potongan tampilan yang dipakai semua game offline. */
import { h } from '../../../ekspedisi/src/ui.js';

const gambar = (d, n) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: n, height: n, 'aria-hidden': 'true' })) s.setAttribute(k, v);
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d);
  p.setAttribute('fill', 'currentColor');
  p.setAttribute('fill-rule', 'evenodd');
  s.append(p);
  return s;
};
const HATI = 'M12 21C5 15.5 2 12 2 8a5.2 5.2 0 0 1 10-2.2A5.2 5.2 0 0 1 22 8c0 4-3 7.5-10 13z';
const KOIN = 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 3.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zm-1 2.5h2v8h-2z';
export const koin = (n = 20) => gambar(KOIN, n);
/** Angka di atas layar; isi(teks) hanya menyentuh DOM bila berubah. */
export function pil(kelas, ikonnya, label) {
  const b = h('span');
  const o = h('div', { class: `pil kaca ${kelas}`, role: 'img', 'aria-label': label }, ikonnya, b);
  let lama;
  return { o, isi: (t) => t !== lama && ((b.textContent = lama = t), o.setAttribute('aria-label', `${label}: ${t}`)) };
}
export function nyawa(maks) {
  const o = h('div', { class: 'pil kaca nyawa', role: 'img' });
  return { o, isi: (n) => (o.replaceChildren(...Array.from({ length: Math.max(maks, n) }, (_, i) => { const g = gambar(HATI, 21); if (i >= n) g.classList.add('kosong'); return g; })), o.setAttribute('aria-label', `Nyawa: ${n}`)) };
}
export function sebut(hud, teks) {
  hud.querySelector('.sebut')?.remove();
  const o = h('div', { class: 'sebut', role: 'status' }, teks);
  hud.append(o);
  setTimeout(() => o.remove(), 2300);
}
