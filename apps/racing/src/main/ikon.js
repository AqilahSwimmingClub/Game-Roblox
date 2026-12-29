/** Gambar item dan tombol khas balapan. */
const G = {
  nitro: '<path d="M20 6h8v6l4 5v22a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4V17l4-5z" fill="#ff7a1a" stroke="#7a2a00" stroke-width="2"/><path d="M17 22h14v12H17z" fill="#fff"/><path d="m25 23-5 6h4l-2 5 6-7h-4z" fill="#ff4a1a"/><path d="M18 3h12v4H18z" fill="#cfd8e3"/>',
  perisai: '<circle cx="24" cy="24" r="19" fill="#38c8ff" opacity=".45" stroke="#d8f6ff" stroke-width="3"/><path d="M24 11l11 4v8c0 8-5 12-11 15-6-3-11-7-11-15v-8z" fill="#fff"/><path d="M24 15l7 3v5c0 6-3 9-7 11z" fill="#1fa2e0"/>',
  topeng: '<path d="M24 3l4 8h-8zM11 6l7 7-7 3zM37 6l-7 7 7 3z" fill="#4fd06a"/><path d="M12 12h24c2 14-3 28-12 33-9-5-14-19-12-33z" fill="#c4692f" stroke="#5a2a10" stroke-width="2"/><circle cx="18.500" cy="23" r="4.500" fill="#ffd23c"/><circle cx="29.500" cy="23" r="4.500" fill="#ffd23c"/><circle cx="18.500" cy="23" r="2" fill="#0b5a50"/><circle cx="29.500" cy="23" r="2" fill="#0b5a50"/><path d="M17 33c4 4 10 4 14 0" stroke="#ffd23c" stroke-width="3" fill="none" stroke-linecap="round"/>',
  roket: '<path d="M10 38l4-11 7 7zM8 40l-3 4 5-2z" fill="#ff9a1a"/><path d="M15 26C19 13 29 6 42 6c0 13-7 23-20 27z" fill="#f4f6fa" stroke="#39406a" stroke-width="2"/><path d="M33 7c3-1 6-1 9-1 0 3 0 6-1 9z" fill="#ff4f64"/><path d="M15 26l-7 2 6-9 6 .500zM22 33l-2 7 9-6-.500-6z" fill="#ff4f64"/><circle cx="29" cy="19" r="4" fill="#38c8ff" stroke="#39406a" stroke-width="2"/>',
  jeli: '<path d="M7 14 24 6l17 8v20l-17 8-17-8z" fill="#7a2bd6" stroke="#35106b" stroke-width="2" stroke-linejoin="round"/><path d="M7 14l17 8 17-8M24 22v20" stroke="#35106b" stroke-width="2" fill="none"/><path d="M7 14 24 6l17 8-17 8z" fill="#a05cff"/><path d="M12 17c0 6 1 9 3 9s2-4 2-7zM30 19c0 8 1 12 3 12s3-8 3-15z" fill="#c79bff"/><text x="15.500" y="37" font-size="15" font-weight="900" font-family="Arial" fill="#fff" text-anchor="middle" transform="rotate(180 15.500 32)">?</text>',
  kiri: '<path d="M30 8 13 24l17 16" stroke="currentColor" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  kanan: '<path d="M18 8l17 16-17 16" stroke="currentColor" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  drift: '<path d="M8 40c2-18 12-28 30-29M30 4l9 7-8 8" stroke="currentColor" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 42c1-9 6-15 15-17" stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round" stroke-dasharray="1 8"/>',
  rem: '<path d="M24 41 9 24h9V7h12v17h9z" fill="currentColor"/>',
  balik: '<path d="M12 40V20a11 11 0 0 1 22 0v6h8L30 40 18 26h8v-6a3 3 0 0 0-6 0v20z" fill="#ff2b2b" stroke="#fff" stroke-width="2.500" stroke-linejoin="round"/>',
  gas: '<path d="M24 7l15 17h-9v17H18V24H9z" fill="currentColor"/>',
};
export function gambar(n, ukuran = 48) {
  const s = document.createElement('span');
  s.className = 'ikon-balap';
  s.innerHTML = `<svg viewBox="0 0 48 48" width="${ukuran}" height="${ukuran}" aria-hidden="true">${G[n]}</svg>`;
  return s.firstChild;
}
