/**
 * Wasit: berjalan di tablet guru (atau di HP saat coba sendiri). Menghitung skor semua siswa dan menulis papan peringkat; di mode kelompok juga hasil tiap soal per tim (meta/milik, meta/skorTim).
 * Siswa yang dilepas (HP mati, ganti HP) tidak kehilangan jawaban: jawabannya dititipkan di sini dan dikembalikan saat ia masuk lagi.
 */
import { bersihNama, hitungSkor, jawabDari, milikTim, sisaWaktu, urutkan } from '../aturan.js';
import { TANDA_WAKTU } from './toko-lokal.js';

const JEDA_PAPAN = 3000;
const JEDA_NILAI = 4000; // jawaban tanpa hasil selama ini = sinyal siswa putus sebelum hasilnya tercatat
const sama = (a, b) => ['u', 'b', 'k', 't', 'p'].every((k) => a?.[k] === b?.[k]) && !a === !b;
const depan = (nama) => bersihNama(nama).toLowerCase().split(' ')[0];
const MAKS_TITIPAN = 12; // ruang terakhir yang titipannya disimpan
const bacaSemua = (kunci) => {
  try {
    const d = JSON.parse(localStorage.getItem(kunci));
    if (d?.ruang) return d.ruang;
    return d?.kode ? [{ kode: d.kode, daftar: d.daftar }] : []; // bentuk lama: satu ruang saja
  } catch {
    return [];
  }
};
/** Titipan disimpan di browser guru, jadi tetap ada bila halamannya dimuat ulang. Tiap ruang punya tempat sendiri: dua kelas bisa bermain bersamaan dari satu browser. */
export const simpananTitipan = (kunci, kode) => ({
  baca: () => bacaSemua(kunci).find((r) => r.kode === kode)?.daftar ?? [],
  tulis(daftar) {
    try {
      const lain = bacaSemua(kunci).filter((r) => r.kode !== kode);
      localStorage.setItem(kunci, JSON.stringify({ ruang: [...lain, ...(daftar.length ? [{ kode, daftar }] : [])].slice(-MAKS_TITIPAN) }));
    } catch {
      /* penuh: titipan tetap ada selama halaman terbuka */
    }
  },
});

export class Wasit {
  /** aturan (boleh kosong) = cara menilai game lain: { sendiri: setiap siswa punya jawabannya sendiri juga di mode kelompok, pasang(wasit), skor(wasit) → (uid, peserta) => baris skor }. */
  constructor(sesi, soal, berubah = () => {}, simpan = null, aturan = null) {
    this.sesi = sesi;
    this.aturan = aturan;
    this.berubah = berubah;
    this.simpan = simpan;
    this.titipan = simpan?.baca() ?? [];
    this.poin = Object.fromEntries(Object.entries(soal).map(([id, s]) => [id, s.poin]));
    this.baris = [];
    this.peserta = {};
    this.jawab = {};
    this.asli = {};
    sesi.pantau('peserta', (v) => ((this.masuk = v ?? {}), (this.adaPeserta = true), this.#hitung(), void this.#kembalikan()));
    sesi.pantau('jawab', (v) => ((this.asli = v ?? {}), (this.adaJawab = true), this.#hitung()));
    sesi.pantau('meta', (v) => ((this.meta = v), this.#hitung()));
    aturan?.pasang?.(this);
    this.jam = setInterval(() => {
      const m = this.meta;
      // beri 1,5 detik agar jawaban yang dikirim pada detik terakhir ikut terhitung
      if (m?.status === 'berjalan' && sisaWaktu(m, sesi.sekarang()) <= 0 && sesi.sekarang() > m.berakhir + 1500) void this.akhiri().catch(() => {});
      else if (m && m.status !== 'lobi') void this.tuntaskan(), void this.#kembalikan();
    }, 500);
  }
  /** Peserta dan jawaban yang dihitung: yang ada di ruang, ditambah titipan siswa yang belum masuk lagi. */
  #gabung() {
    this.peserta = { ...this.masuk };
    this.jawab = { ...this.asli };
    const dipakai = new Set(Object.values(this.masuk).map((p) => p.absen));
    for (const t of this.titipan) {
      if (t.ke) {
        // sudah dikembalikan: waktu menjawabnya tetap yang asli
        const kini = this.asli[t.ke];
        if (kini) this.jawab[t.ke] = Object.fromEntries(Object.entries(kini).map(([q, j]) => [q, t.jawab[q]?.p1 === j.p1 ? { ...j, ...(t.jawab[q].t1 ? { t1: t.jawab[q].t1 } : {}), ...(t.jawab[q].t2 && t.jawab[q].p2 === j.p2 ? { t2: t.jawab[q].t2 } : {}) } : j]));
      } else if (!dipakai.has(t.absen)) {
        this.peserta[`lepas-${t.absen}`] = { nama: t.nama, absen: t.absen, tim: t.tim, dilepas: true };
        this.jawab[`lepas-${t.absen}`] = t.jawab;
      }
    }
  }
  #hitung() {
    // tunggu semuanya termuat, supaya halaman yang baru dibuka tidak menghapus hasil yang sudah ada
    if (!this.meta || !this.adaPeserta || !this.adaJawab) return;
    this.#gabung();
    const milik = this.meta.mode === 'kelompok' && !this.aturan?.sendiri ? this.#tim() : null;
    const skor = this.aturan?.skor(this) ?? ((uid, p) => hitungSkor(milik ? jawabDari(milik[p.tim], uid) : this.jawab[uid], this.poin, this.meta.ulang));
    this.baris = urutkan(Object.entries(this.peserta).map(([uid, p]) => ({ uid, nama: p.nama, absen: p.absen, tim: p.tim ?? null, ...(p.dilepas ? { dilepas: true } : {}), ...skor(uid, p) })));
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

  // ---------- siswa yang dilepas ----------
  /** Lepaskan siswa supaya nomor absennya bisa dipakai lagi (ganti HP, salah nama). Jawabannya dititipkan dulu. */
  async lepas(uid) {
    const p = this.masuk[uid];
    if (!p) return;
    const jawab = this.jawab[uid];
    const lain = this.titipan.filter((t) => t.ke !== uid && !(t.absen === p.absen && !t.ke && jawab));
    this.#simpanTitipan(jawab ? [...lain, { nama: p.nama, absen: p.absen, tim: p.tim ?? null, jawab }] : lain);
    await this.sesi.keluarkan(uid, p.absen);
  }
  hapusTitipan(absen) {
    this.#simpanTitipan(this.titipan.filter((t) => t.ke || t.absen !== absen));
    this.#hitung();
  }
  #simpanTitipan(daftar) {
    this.titipan = daftar;
    this.simpan?.tulis(daftar);
  }
  /** Siswa yang dilepas masuk lagi (nomor absen dan nama depan sama): jawabannya dipasang lagi di tanda pengenalnya yang baru. */
  async #kembalikan() {
    if (!this.adaPeserta || this.meta?.status === 'selesai') return;
    for (const t of this.titipan) {
      if (t.ke) continue;
      const [uid] = Object.entries(this.masuk).find(([, p]) => p.absen === t.absen && depan(p.nama) === depan(t.nama)) ?? [];
      if (!uid) continue;
      t.ke = uid;
      try {
        const { toko, akar } = this.sesi;
        const ada = (await toko.baca(`${akar}/jawab/${uid}`)) ?? {};
        const [pilihan, hasil] = [{}, {}];
        if (t.tim && this.masuk[uid]?.tim !== t.tim) pilihan[`${akar}/peserta/${uid}/tim`] = t.tim;
        for (const [q, j] of Object.entries(t.jawab)) {
          if (ada[q]) continue;
          for (const n of [1, 2]) {
            if (j[`p${n}`] === undefined) continue;
            pilihan[`${akar}/jawab/${uid}/${q}/p${n}`] = j[`p${n}`];
            pilihan[`${akar}/jawab/${uid}/${q}/t${n}`] = TANDA_WAKTU;
            if (typeof j[`h${n}`] === 'boolean') hasil[`${akar}/jawab/${uid}/${q}/h${n}`] = j[`h${n}`];
          }
        }
        if (Object.keys(pilihan).length) await toko.perbarui(pilihan);
        if (Object.keys(hasil).length) await toko.perbarui(hasil);
        this.#simpanTitipan(this.titipan);
        this.#hitung();
      } catch (e) {
        t.ke = undefined; // dicoba lagi pada perubahan berikutnya
        console.error(e);
      }
    }
  }

  /** Jawaban yang tercatat tetapi hasilnya belum (sinyal siswa putus di tengah): dinilai di sini supaya tetap dihitung. */
  async tuntaskan(umur = JEDA_NILAI) {
    if (this.menilai) return this.menilai;
    const kini = this.sesi.sekarang();
    const daftar = [];
    for (const [uid, isi] of Object.entries(this.asli))
      for (const [q, j] of Object.entries(isi))
        for (const n of [1, 2]) if (j[`p${n}`] !== undefined && typeof j[`h${n}`] !== 'boolean' && kini - (j[`t${n}`] ?? 0) >= umur) daftar.push([`${this.sesi.akar}/jawab/${uid}/${q}/h${n}`, q, j[`p${n}`]]);
    if (!daftar.length) return;
    this.menilai = (async () => {
      try {
        const { toko, akar } = this.sesi;
        this.kunci ??= await toko.baca(`${akar}/kunci`);
        // satu per satu: hasil yang sudah lebih dulu tercatat tidak menggagalkan yang lain
        await Promise.all(daftar.map(([p, q, pilih]) => toko.tulis(p, this.kunci?.[q]?.k === pilih).catch(() => {})));
      } catch (e) {
        console.error(e);
      } finally {
        this.menilai = null;
      }
    })();
    return this.menilai;
  }

  kirim() {
    clearTimeout(this.jadwal);
    this.jadwal = null;
    const isi = this.baris.map(({ uid, nama, absen, tim, skor, dasar, selesai, benar, terakhir, nilai }) => ({ uid, nama, absen, tim, skor, dasar, selesai, benar, terakhir, ...(this.aturan ? { nilai } : {}) }));
    const teks = JSON.stringify(isi);
    if (teks === this.lama) return Promise.resolve();
    this.lama = teks;
    return this.sesi.kirimPapan(isi).catch(() => (this.lama = ''));
  }
  async akhiri() {
    if (this.berakhir) return;
    this.berakhir = true;
    try {
      await this.menilai; // penilaian berkala yang sedang berjalan belum tentu memuat jawaban terakhir
      await this.tuntaskan(0);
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
