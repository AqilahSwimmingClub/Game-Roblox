/**
 * Cuaca pulau. Jadwalnya dihitung dari jam server dan kode ruang, jadi semua HP melihat cuaca yang sama
 * tanpa menulis apa pun ke database. Cuaca hanya suasana: tidak mengubah kecepatan, soal, atau nilai.
 */
export const CUACA = {
  cerah: { nama: 'Cerah', awan: 0, hujan: 0, kabut: 0, pelangi: 0, angin: 1, petir: 0 },
  berawan: { nama: 'Berawan', awan: 0.6, hujan: 0, kabut: 0.1, pelangi: 0, angin: 1.7, petir: 0, kabar: 'Langit mulai mendung', fakta: 'Uap air laut naik, mendingin, lalu berkumpul menjadi awan.' },
  hujan: { nama: 'Hujan', awan: 0.85, hujan: 0.7, kabut: 0.3, pelangi: 0, angin: 1.9, petir: 0, kabar: 'Hujan turun!', fakta: 'Titik air di awan bergabung sampai berat, lalu jatuh sebagai hujan.' },
  badai: { nama: 'Hujan petir', awan: 1, hujan: 1, kabut: 0.45, pelangi: 0, angin: 3, petir: 1, kabar: 'Hujan petir!', fakta: 'Kilat terlihat lebih dulu karena cahaya lebih cepat daripada suara. Di dunia nyata, berteduhlah di dalam rumah, jangan di bawah pohon.' },
  kabut: { nama: 'Berkabut', awan: 0.45, hujan: 0, kabut: 1, pelangi: 0, angin: 0.5, petir: 0, kabar: 'Kabut turun', fakta: 'Kabut adalah awan yang sangat rendah: titik-titik air halus di dekat tanah.' },
  pelangi: { nama: 'Pelangi', awan: 0.12, hujan: 0, kabut: 0, pelangi: 1, angin: 1.1, petir: 0, kabar: 'Ada pelangi!', fakta: 'Cahaya matahari terurai menjadi banyak warna di titik-titik air hujan.' },
};
/** Satu babak = 4 menit: cerah, berawan, cuaca utama, lalu reda. */
const BABAK = 240;
const UTAMA = ['hujan', 'kabut', 'badai'];
/** detik = lama permainan berjalan menurut jam server. */
export function cuacaPada(detik, kode = '') {
  if (!(detik >= 0)) return 'cerah';
  const b = Math.floor(detik / BABAK);
  const d = detik % BABAK;
  if (d < 75) return 'cerah';
  if (d < 110) return 'berawan';
  let h = 0;
  for (const c of kode) h = (h * 31 + c.charCodeAt(0)) % 9973;
  // babak pertama selalu hujan supaya kelas yang bermain sebentar pun melihatnya
  const utama = b === 0 ? 'hujan' : UTAMA[(b + (h % 2 ? b : 0)) % 3];
  if (d < 190) return utama;
  return utama === 'kabut' ? 'cerah' : 'pelangi';
}
