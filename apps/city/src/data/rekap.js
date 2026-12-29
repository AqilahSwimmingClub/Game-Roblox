/** Rekap nilai untuk guru: Nilai Ujian murni dari jawaban, Uang Kota terpisah. */
const aman = (s) => (/^[=+\-@]/.test(s) ? `'${s}` : s);
export const KET = 'Nilai Ujian = (bobot soal benar × 100% + bobot soal salah × 50%) ÷ bobot seluruh soal × 100; misi yang belum dikerjakan bernilai 0. Uang Kota berasal dari misi, bonus jawaban benar, dan aksi di jalan; hanya menentukan podium dan belanja di toko, tidak mengubah Nilai Ujian.';
export const rekap = (baris, meta) => ({
  ket: KET,
  kepala: ['No. Absen', 'Nama', 'Progres', 'Benar', 'Salah', 'Nilai Ujian (0-100)', 'Uang Kota', 'Peringkat Kota'],
  isi: [...baris].sort((a, b) => a.absen - b.absen).map((b) => [b.absen, aman(b.nama), `${b.selesai}/${meta.jumlah}`, b.benar, b.selesai - b.benar, b.nilai, b.skor, b.peringkat]),
});
