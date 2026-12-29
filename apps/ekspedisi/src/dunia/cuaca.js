/**
 * Musim dan cuaca pulau. Jadwalnya dihitung dari jam server, jadi semua HP melihat cuaca yang sama
 * tanpa menulis apa pun ke database. Semuanya hanya suasana: tidak mengubah kecepatan, soal, atau nilai.
 */
export const CUACA = {
  cerah: { nama: 'Cerah', awan: 0, hujan: 0, kabut: 0, pelangi: 0, angin: 1, petir: 0 },
  berawan: { nama: 'Berawan', awan: 0.6, hujan: 0, kabut: 0.1, pelangi: 0, angin: 1.7, petir: 0, kabar: 'Langit mulai mendung', fakta: 'Uap air laut naik, mendingin, lalu berkumpul menjadi awan.' },
  hujan: { nama: 'Hujan', awan: 0.85, hujan: 0.7, kabut: 0.3, pelangi: 0, angin: 1.9, petir: 0, kabar: 'Hujan turun!', fakta: 'Titik air di awan bergabung sampai berat, lalu jatuh sebagai hujan.' },
  badai: { nama: 'Hujan petir', awan: 1, hujan: 1, kabut: 0.45, pelangi: 0, angin: 3, petir: 1, kabar: 'Hujan petir!', fakta: 'Kilat terlihat lebih dulu karena cahaya lebih cepat daripada suara. Di dunia nyata, berteduhlah di dalam rumah, jangan di bawah pohon.' },
  salju: { nama: 'Bersalju', awan: 0.7, hujan: 0, salju: 1, kabut: 0.5, pelangi: 0, angin: 0.8, petir: 0, kabar: 'Salju turun!', fakta: 'Salju adalah uap air yang membeku menjadi kristal es di awan. Kristalnya bersegi enam.' },
  kabut: { nama: 'Berkabut', awan: 0.45, hujan: 0, kabut: 1, pelangi: 0, angin: 0.5, petir: 0, kabar: 'Kabut turun', fakta: 'Kabut adalah awan yang sangat rendah: titik-titik air halus di dekat tanah.' },
  pelangi: { nama: 'Pelangi', awan: 0.12, hujan: 0, kabut: 0, pelangi: 1, angin: 1.1, petir: 0, kabar: 'Ada pelangi!', fakta: 'Cahaya matahari terurai menjadi banyak warna di titik-titik air hujan.' },
};
export const MUSIM = {
  panas: { nama: 'Musim panas', kabar: 'Musim panas', fakta: 'Pulau ajaib ini punya 4 musim! Indonesia sendiri hanya punya 2: kemarau dan hujan.' },
  gugur: { nama: 'Musim gugur', kabar: 'Musim gugur tiba!', fakta: 'Udara mendingin dan zat hijau daun berkurang, jadi warna kuning dan merahnya terlihat.' },
  dingin: { nama: 'Musim dingin', kabar: 'Musim dingin tiba!', fakta: 'Saat udara di bawah 0 °C, air membeku menjadi es dan salju.' },
  semi: { nama: 'Musim semi', kabar: 'Musim semi tiba!', fakta: 'Tumbuhan bertunas dan berbunga lagi. Musim berganti karena poros Bumi miring saat mengelilingi Matahari.' },
};
const URUTAN = Object.keys(MUSIM);
/** Cuaca utama tiap musim, di tahun ganjil dan genap. */
const UTAMA = { panas: ['badai', 'hujan'], gugur: ['kabut', 'badai'], dingin: ['salju', 'salju'], semi: ['hujan', 'hujan'] };
/** Lama satu musim (detik): seperempat durasi permainan, jadi keempat musim kebagian; paling singkat 2 dan paling lama 4 menit. */
export const lamaMusim = (menit) => Math.min(240, Math.max(120, ((menit || 16) * 60) / 4));
/** detik = lama permainan berjalan menurut jam server; menit = durasi permainan. */
export function iklimPada(detik, menit) {
  if (!(detik >= 0)) return { musim: 'panas', cuaca: 'cerah' };
  const lama = lamaMusim(menit);
  const b = Math.floor(detik / lama);
  const f = (detik % lama) / lama;
  const musim = URUTAN[b % 4];
  const utama = UTAMA[musim][Math.floor(b / 4) % 2];
  const cuaca = f < 0.3 ? 'cerah' : f < 0.45 ? 'berawan' : f < 0.8 ? utama : utama === 'hujan' || utama === 'badai' ? 'pelangi' : 'cerah';
  return { musim, cuaca };
}
