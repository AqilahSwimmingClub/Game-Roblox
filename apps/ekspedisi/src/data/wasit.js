/** Wasit: berjalan di tablet guru (atau di HP saat coba sendiri). Menghitung skor semua siswa dan menulis papan peringkat; di mode kelompok juga hasil tiap soal per tim (meta/milik, meta/skorTim). */
import { hitungSkor, jawabDari, milikTim, sisaWaktu, urutkan } from '../aturan.js';

const JEDA_PAPAN = 3000;
const sama = (a, b) => ['u', 'b', 'k', 't', 'p'].every((k) => a?.[k] === b?.[k]) && !a === !b;
export class Wasit {
  constructor(sesi, soal, berubah = () => {}) {
    this.sesi = sesi;
    this.berubah = berubah;
    this.poin = Object.fromEntries(Object.entries(soal).map(([id, s]) => [id, s.poin]));
    this.baris = [];
    this.peserta = {};
    this.jawab = {};
    sesi.pantau('peserta', (v) => ((this.peserta = v ?? {}), (this.adaPeserta = true), this.#hitung()));
    sesi.pantau('jawab', (v) => ((this.jawab = v ?? {}), (this.adaJawab = true), this.#hitung()));
    sesi.pantau('meta', (v) => ((this.meta = v), this.#hitung()));
    this.jam = setInterval(() => {
      const m = this.meta;
      // beri 1,5 detik agar jawaban yang dikirim pada detik terakhir ikut terhitung
      if (m?.status === 'berjalan' && sisaWaktu(m, sesi.sekarang()) <= 0 && sesi.sekarang() > m.berakhir + 1500) void this.akhiri();
    }, 500);
  }
  #hitung() {
    // tunggu semuanya termuat, supaya halaman yang baru dibuka tidak menghapus hasil yang sudah ada
    if (!this.meta || !this.adaPeserta || !this.adaJawab) return;
    const milik = this.meta.mode === 'kelompok' ? this.#tim() : null;
    this.baris = urutkan(Object.entries(this.peserta).map(([uid, p]) => ({ uid, nama: p.nama, absen: p.absen, tim: p.tim ?? null, ...hitungSkor(milik ? jawabDari(milik[p.tim], uid) : this.jawab[uid], this.poin, this.meta.ulang) })));
    this.berubah(this.baris);
    if (milik) this.#kirimTim(milik);
    if (this.meta.status !== 'selesai') this.jadwal ??= setTimeout(() => this.kirim(), JEDA_PAPAN);
  }
  #tim() {
    return Object.fromEntries((this.meta.tim ?? []).map((id) => [id, milikTim(this.jawab, Object.keys(this.peserta).filter((u) => this.peserta[u].tim === id), this.meta.ulang)]));
  }
  /** Hanya bagian yang berubah yang ditulis: datanya diterima semua HP. */
  #kirimTim(milik) {
    if (this.meta.status === 'selesai') return;
    const beda = {};
    for (const [tim, isi] of Object.entries(milik)) {
      const lama = this.meta.milik?.[tim] ?? {};
      for (const q of new Set([...Object.keys(lama), ...Object.keys(isi)])) {
        const baru = isi[q] ?? null;
        if (!sama(lama[q] ?? null, baru)) beda[`${this.sesi.akar}/meta/milik/${tim}/${q}`] = baru;
      }
      const skor = this.baris.reduce((n, b) => n + (b.tim === tim ? b.skor : 0), 0);
      if ((this.meta.skorTim?.[tim] ?? 0) !== skor) beda[`${this.sesi.akar}/meta/skorTim/${tim}`] = skor;
    }
    const teks = JSON.stringify(beda);
    if (teks === '{}') return void (this.timLama = '');
    if (teks === this.timLama) return; // sudah dikirim, tinggal menunggu kembali
    this.timLama = teks;
    this.sesi.toko.perbarui(beda).catch(() => (this.timLama = ''));
  }
  kirim() {
    clearTimeout(this.jadwal);
    this.jadwal = null;
    const isi = this.baris.map(({ uid, nama, absen, tim, skor, dasar, selesai, benar, terakhir }) => ({ uid, nama, absen, tim, skor, dasar, selesai, benar, terakhir }));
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
