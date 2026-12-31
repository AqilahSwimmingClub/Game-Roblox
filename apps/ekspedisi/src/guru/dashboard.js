/** Sambungan ke Dashboard Djawas EduPlay: soal dan daftar siswa diambil dari server, jawabannya dikirim kembali ke sana. */
import { api, getToken } from '../../../dashboard/src/lib.ts';
import { dariBank } from '../soal/bank.js';

export const DASHBOARD = '/guru/';
export const hasil = (id) => `${DASHBOARD}#/sesi/${id}/hasil`;

const panggil = async (jalur, opsi) => {
  try {
    return await api(jalur, opsi);
  } catch (e) {
    if (e.status === 401) location.href = `${DASHBOARD}#/masuk`;
    throw e;
  }
};

export async function ambilUjian(id) {
  if (!getToken()) {
    location.href = `${DASHBOARD}#/masuk`;
    throw new Error('Masuk ke Dashboard dulu.');
  }
  const d = await panggil(`/sessions/${id}/ekspedisi`);
  const soal = d.soal.map((q, i) => ({ ...dariBank(q, i)?.soal, id: q.id })).filter((q) => q.tipe);
  return { ...d, soal };
}
export const hapusUjian = (id) => panggil(`/sessions/${id}`, { method: 'DELETE' });

const JEDA = 15_000;
/** Kirim pilihan jawaban semua siswa secara berkala; server yang menilai. Saat permainan selesai dicoba terus sampai tersimpan. */
export class Penyimpan {
  constructor(id, soal, wasit, kabar) {
    Object.assign(this, { id, wasit, kabar });
    this.idAsli = Object.fromEntries(Object.entries(soal).map(([q, s]) => [q, s.idSoal]));
    this.lama = '';
    this.jam = setInterval(() => void this.kirim(), JEDA);
  }
  isi() {
    const w = this.wasit;
    if (!w.meta || !w.adaPeserta || !w.adaJawab) return null;
    const angka = (v) => (typeof v === 'number' ? v : undefined);
    const baris = w.aturan ? Object.fromEntries(w.baris.map((b) => [b.uid, b])) : {};
    return {
      status: w.meta.status,
      mulai: angka(w.meta.mulai) ?? null,
      siswa: Object.entries(w.peserta).map(([uid, p]) => ({
        absen: p.absen,
        nama: p.nama,
        tim: p.tim ?? null,
        ...(baris[uid] ? { balap: { bonus: w.aturan.kirimSkor ? baris[uid].skor : baris[uid].bonus, ke: baris[uid].peringkat } } : {}),
        jawab: Object.fromEntries(Object.entries(w.jawab[uid] ?? {}).filter(([q]) => this.idAsli[q]).map(([q, j]) => [this.idAsli[q], { p1: j.p1, t1: angka(j.t1), p2: j.p2, t2: angka(j.t2) }])),
      })),
    };
  }
  /** true = semua yang ada sudah tersimpan di server. */
  async kirim() {
    if (this.sibuk) return this.sibuk;
    const isi = this.isi();
    if (!isi) return false;
    const teks = JSON.stringify(isi);
    if (teks === this.lama) return true;
    this.sibuk = (async () => {
      try {
        this.kabar('simpan');
        // login habis di tengah ujian: halaman ini tidak boleh ditinggalkan, permainan tetap diatur dari sini
        await api(`/sessions/${this.id}/ekspedisi`, { method: 'POST', json: isi, tetap: true });
        this.lama = teks;
        this.kabar('tersimpan', '', isi.status);
        return true;
      } catch (e) {
        this.kabar(e.status === 401 ? 'login' : 'gagal', e.message);
        return false;
      } finally {
        this.sibuk = null;
      }
    })();
    return this.sibuk;
  }
  /** Kirim keadaan paling akhir, juga bila kiriman sebelumnya masih berjalan. */
  async tuntaskan() {
    await this.sibuk;
    return this.kirim();
  }
  henti() {
    clearInterval(this.jam);
  }
}
