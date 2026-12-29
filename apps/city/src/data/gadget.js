/** Alat bantu yang didapat setelah menjawab benar. Semuanya untuk diri sendiri; tidak ada yang mengganggu teman. */
export const GADGET = {
  nitro: { nama: 'Nitro', ikon: 'nitro', warna: '#ff8a1a' },
  heli: { nama: 'Panggil Heli', ikon: 'heli', warna: '#5fb4e8' },
  drone: { nama: 'Drone Antar', ikon: 'drone', warna: '#4fc27a' },
};
/** Siswa yang tertinggal waktunya lebih sering mendapat drone pengantar. */
export function pilihGadget(tertinggal, acak = Math.random) {
  const r = acak();
  if (tertinggal) return r < 0.6 ? 'drone' : r < 0.85 ? 'heli' : 'nitro';
  return r < 0.5 ? 'nitro' : r < 0.8 ? 'heli' : 'drone';
}
