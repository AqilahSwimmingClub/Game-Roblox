/** Gambar item dan tombol khas balapan. */
const G = {
  nitro: '<path d="M20 6h8v6l4 5v22a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4V17l4-5z" fill="#ff7a1a" stroke="#7a2a00" stroke-width="2"/><path d="M17 22h14v12H17z" fill="#fff"/><path d="m25 23-5 6h4l-2 5 6-7h-4z" fill="#ff4a1a"/><path d="M18 3h12v4H18z" fill="#cfd8e3"/>',
  perisai: '<circle cx="24" cy="24" r="19" fill="#38c8ff" opacity=".45" stroke="#d8f6ff" stroke-width="3"/><path d="M24 11l11 4v8c0 8-5 12-11 15-6-3-11-7-11-15v-8z" fill="#fff"/><path d="M24 15l7 3v5c0 6-3 9-7 11z" fill="#1fa2e0"/>',
  topeng: '<path d="M24 3l4 8h-8zM11 6l7 7-7 3zM37 6l-7 7 7 3z" fill="#4fd06a"/><path d="M12 12h24c2 14-3 28-12 33-9-5-14-19-12-33z" fill="#c4692f" stroke="#5a2a10" stroke-width="2"/><circle cx="18.500" cy="23" r="4.500" fill="#ffd23c"/><circle cx="29.500" cy="23" r="4.500" fill="#ffd23c"/><circle cx="18.500" cy="23" r="2" fill="#0b5a50"/><circle cx="29.500" cy="23" r="2" fill="#0b5a50"/><path d="M17 33c4 4 10 4 14 0" stroke="#ffd23c" stroke-width="3" fill="none" stroke-linecap="round"/>',
  roket: '<path d="M10 38l4-11 7 7zM8 40l-3 4 5-2z" fill="#ff9a1a"/><path d="M15 26C19 13 29 6 42 6c0 13-7 23-20 27z" fill="#f4f6fa" stroke="#39406a" stroke-width="2"/><path d="M33 7c3-1 6-1 9-1 0 3 0 6-1 9z" fill="#ff4f64"/><path d="M15 26l-7 2 6-9 6 .500zM22 33l-2 7 9-6-.500-6z" fill="#ff4f64"/><circle cx="29" cy="19" r="4" fill="#38c8ff" stroke="#39406a" stroke-width="2"/>',
  jeli: '<path d="M6 38c0-7 5-6 6-13C13 15 18 9 25 9s11 6 12 15c1 7 5 7 5 14 0 5-36 5-36 0z" fill="#a05cff" stroke="#4a1a9a" stroke-width="2"/><circle cx="19" cy="24" r="4" fill="#fff"/><circle cx="30" cy="24" r="4" fill="#fff"/><circle cx="20" cy="25" r="2" fill="#17181d"/><circle cx="29" cy="25" r="2" fill="#17181d"/><path d="M20 32c3 2 6 2 9 0" stroke="#fff" stroke-width="2.500" fill="none" stroke-linecap="round"/>',
  kiri: '<path d="M30 8 13 24l17 16" stroke="currentColor" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  kanan: '<path d="M18 8l17 16-17 16" stroke="currentColor" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  drift: '<path d="M8 40c2-18 12-28 30-29M30 4l9 7-8 8" stroke="currentColor" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 42c1-9 6-15 15-17" stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round" stroke-dasharray="1 8"/>',
  gas: '<path d="M24 7l15 17h-9v17H18V24H9z" fill="currentColor"/>',
};
export function gambar(n, ukuran = 48) {
  const s = document.createElement('span');
  s.className = 'ikon-balap';
  s.innerHTML = `<svg viewBox="0 0 48 48" width="${ukuran}" height="${ukuran}" aria-hidden="true">${G[n]}</svg>`;
  return s.firstChild;
}
