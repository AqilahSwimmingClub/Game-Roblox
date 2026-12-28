/** Wasit: berjalan di tablet guru (atau di HP saat coba sendiri). Menghitung skor semua siswa dan menulis papan peringkat. */
import { hitungSkor, sisaWaktu, urutkan } from '../aturan.js';

const JEDA_PAPAN = 3000;
export class Wasit {
  constructor(sesi, soal, berubah = () => {}) {
    this.sesi = sesi;
    this.berubah = berubah;
    this.poin = Object.fromEntries(Object.entries(soal).map(([id, s]) => [id, s.poin]));
    this.baris = [];
    this.peserta = {};
    this.jawab = {};
    sesi.pantau('peserta', (v) => ((this.peserta = v ?? {}), this.#hitung()));
    sesi.pantau('jawab', (v) => ((this.jawab = v ?? {}), this.#hitung()));
    sesi.pantau('meta', (v) => ((this.meta = v), this.#hitung()));
    this.jam = setInterval(() => {
      const m = this.meta;
      // beri 1,5 detik agar jawaban yang dikirim pada detik terakhir ikut terhitung
      if (m?.status === 'berjalan' && sisaWaktu(m, sesi.sekarang()) <= 0 && sesi.sekarang() > m.berakhir + 1500) void this.akhiri();
    }, 500);
  }
  #hitung() {
    if (!this.meta) return;
    this.baris = urutkan(Object.entries(this.peserta).map(([uid, p]) => ({ uid, nama: p.nama, absen: p.absen, tim: p.tim ?? null, ...hitungSkor(this.jawab[uid], this.poin, this.meta.ulang) })));
    this.berubah(this.baris);
    if (this.meta.status !== 'selesai') this.jadwal ??= setTimeout(() => this.kirim(), JEDA_PAPAN);
  }
  kirim() {
    clearTimeout(this.jadwal);
    this.jadwal = null;
    const isi = this.baris.map(({ uid, nama, absen, tim, skor, selesai, benar, terakhir }) => ({ uid, nama, absen, tim, skor, selesai, benar, terakhir }));
    const teks = JSON.stringify(isi);
    if (teks === this.lama) return Promise.resolve();
    this.lama = teks;
    return this.sesi.kirimPapan(isi).catch(() => (this.lama = ''));
  }
  async akhiri() {
    if (this.berakhir) return;
    this.berakhir = true;
    try {
      await this.kirim();
      await this.sesi.akhiri();
    } catch (e) {
      this.berakhir = false;
      throw e;
    }
  }
  henti() {
    clearInterval(this.jam);
    clearTimeout(this.jadwal);
  }
}
