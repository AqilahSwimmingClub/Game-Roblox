/**
 * Dua catatan yang tidak pernah tercampur:
 *   Nilai Ujian  = (bobot benar × 100% + bobot salah × 50%) ÷ bobot seluruh soal × 100; yang belum dijawab bernilai 0.
 *   Uang Kota    = upah misi + bonus jawaban benar + uang jalanan (drift, lompatan, koper rahasia). Hanya untuk toko dan podium.
 */
import { statusMisi } from '../../../ekspedisi/src/aturan.js';
import { antreanSoal } from '../../../racing/src/data/aturan.js';
import { bacaKota } from './pos.js';
export { antreanSoal };

export const BAGIAN_SALAH = 0.5;
export const UPAH = { benar: 150, salah: 60 };
/** Uang jalanan yang diakui: cukup untuk bersenang-senang, tidak cukup untuk mengalahkan teman yang rajin menjawab. */
export const batasJalanan = (selesai, jumlah) => 90 * (selesai + 1) + (jumlah && selesai >= jumlah ? 1200 : 0);

export const nilaiUjian = (bobotBenar, bobotSalah, bobotSemua) => (bobotSemua ? Math.round(((bobotBenar + bobotSalah * BAGIAN_SALAH) / bobotSemua) * 1000) / 10 : 0);

/** jawab = { idSoal: { p1, h1, t1 } }, poin = { idSoal: bobot }, jalanan = uang dari jalan. */
export function skorKota(jawab, poin, jalanan = 0) {
  const semua = Object.values(poin).reduce((a, b) => a + b, 0);
  const hasil = { benar: 0, salah: 0, selesai: 0, terakhir: null };
  let [bb, bs] = [0, 0];
  for (const [id, j] of Object.entries(jawab ?? {})) {
    if (poin[id] === undefined) continue;
    const s = statusMisi(j, false);
    if (!s.selesai) continue;
    hasil.selesai++;
    if (s.benar) hasil.benar++, (bb += poin[id]);
    else hasil.salah++, (bs += poin[id]);
    hasil.terakhir = Math.max(hasil.terakhir ?? 0, s.t ?? 0);
  }
  const dasar = hasil.benar * UPAH.benar + hasil.salah * UPAH.salah;
  const bonus = Math.round(Math.max(0, Math.min(jalanan || 0, batasJalanan(hasil.selesai, Object.keys(poin).length))));
  return { ...hasil, skor: dasar + bonus, dasar, bonus, nilai: nilaiUjian(bb, bs, semua) };
}

const JEDA_CATAT = 8000;
/** Dipasang ke Wasit (tablet guru): mencatat uang jalanan tiap siswa dari kiriman posisinya, lalu menghitung kedua catatan. */
export const ATURAN_KOTA = {
  kirimSkor: true, // server menyimpan seluruh Uang Kota apa adanya
  sendiri: true,
  pasang(wasit) {
    const { sesi } = wasit;
    let pos = {};
    let lalu = 0;
    let menunggu = null;
    const catat = () => {
      menunggu = null;
      const m = wasit.meta;
      if (!m?.mulai || m.status === 'selesai' || !wasit.masuk) return;
      lalu = Date.now();
      const beda = {};
      for (const [uid, teks] of Object.entries(pos)) {
        const absen = wasit.masuk[uid]?.absen;
        const o = absen && bacaKota(teks);
        // hanya naik: HP yang baru diganti mulai dari catatan ini, bukan dari nol
        if (o && o.uang > (m.uang?.[`a${absen}`] ?? 0)) beda[`${sesi.akar}/meta/uang/a${absen}`] = o.uang;
      }
      if (Object.keys(beda).length) sesi.toko.perbarui(beda).catch(() => {});
    };
    sesi.pantau('pos', (v) => {
      pos = { ...pos, ...(v ?? {}) };
      menunggu ??= setTimeout(catat, Math.max(0, lalu + JEDA_CATAT - Date.now()));
    });
  },
  skor(wasit) {
    return (uid, p) => skorKota(wasit.jawab[uid], wasit.poin, wasit.meta.uang?.[`a${p.absen}`]);
  },
};
