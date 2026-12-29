/** Rekap nilai untuk guru: Nilai Ujian murni dari jawaban, Poin Game dan Peringkat Balap terpisah. */
import { TIM } from '../../../ekspedisi/src/aturan.js';

const aman = (s) => (/^[=+\-@]/.test(s) ? `'${s}` : s);
export const KET = 'Nilai Ujian = jumlah benar ÷ jumlah soal × 100, soal yang tidak dijawab dihitung salah. Poin Game = 10 × poin soal yang benar ditambah bonus finis tiap arena, dan menentukan Peringkat Balap. Poin Game tidak mengubah Nilai Ujian.';
export function rekap(baris, meta) {
  const tim = meta.mode === 'kelompok';
  return {
    ket: KET,
    kepala: ['No. Absen', 'Nama', ...(tim ? ['Tim'] : []), 'Soal Terjawab', 'Benar', 'Salah', 'Nilai Ujian (0-100)', 'Poin Game', 'Peringkat Balap'],
    isi: [...baris].sort((a, b) => a.absen - b.absen).map((b) => [b.absen, aman(b.nama), ...(tim ? [b.tim ? TIM[b.tim].nama : ''] : []), `${b.selesai}/${meta.jumlah}`, b.benar, b.selesai - b.benar, b.nilai, b.skor, b.peringkat]),
  };
}
