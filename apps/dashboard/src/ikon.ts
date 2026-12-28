/** Ikon garis untuk menu dan tombol (satu gaya: garis 1.8, ujung bulat). */
const JALUR = {
  ujian: '<path d="M3 11.2 12 4l9 7.2"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>',
  soal: '<path d="M4 5.5C6.6 4 9.4 4 12 5.8c2.6-1.8 5.4-1.8 8-.3V19c-2.6-1.4-5.4-1.4-8 .4-2.6-1.8-5.4-1.8-8-.4z"/><path d="M12 5.8v13.6"/>',
  peserta: '<circle cx="9" cy="8.2" r="3.4"/><path d="M2.8 19.5c.5-3.7 2.9-5.6 6.2-5.6s5.7 1.9 6.2 5.6"/><path d="M15.6 5.2a3.2 3.2 0 0 1 0 6M17.6 14.3c2.1.7 3.3 2.5 3.6 5.2"/>',
  arsip: '<path d="M5 20V10.5M12 20V4.5M19 20v-6.5"/>',
  guru: '<path d="m2.5 9 9.5-4.5L21.5 9 12 13.5z"/><path d="M6.5 11.2v4.6c3.2 2.6 7.8 2.6 11 0v-4.6M21.5 9v5.5"/>',
  pengaturan: '<circle cx="12" cy="12" r="3.1"/><path d="M12 2.8v2.7M12 18.5v2.7M2.8 12h2.7M18.5 12h2.7M5.5 5.5l1.9 1.9M16.6 16.6l1.9 1.9M18.5 5.5l-1.9 1.9M7.4 16.6l-1.9 1.9"/>',
  keluar: '<path d="M13.5 4H6v16h7.5"/><path d="M10.5 12H21M17.5 8.5 21 12l-3.5 3.5"/>',
  cari: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.6 15.6 4.9 4.9"/>',
  surat: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m4 7.5 8 6 8-6"/>',
  kunci: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  main: '<path d="M8.5 6.2v11.6L18 12z" fill="currentColor"/>',
  cara: '<circle cx="12" cy="12" r="8.5"/><path d="M9.7 9.6a2.4 2.4 0 1 1 3.5 2.2c-.8.4-1.2.9-1.2 1.8"/><path d="M12 16.7v.1"/>',
  semua: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  menunggu: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.2l3.3 2"/>',
  selesai: '<circle cx="12" cy="12" r="8.5"/><path d="m8 12.3 2.7 2.7L16 9.5"/>',
} as const;
export type NamaIkon = keyof typeof JALUR;
export function ikon(nama: NamaIkon): HTMLElement {
  const s = document.createElement('span');
  s.className = 'ikon';
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${JALUR[nama]}</svg>`;
  return s;
}
