/**
 * Semua urusan data permainan. Tampilan (guru & siswa) hanya memakai kelas ini, tidak pernah menyentuh database langsung.
 *
 * sesi/{KODE}/
 *   meta      judul, mode, tim, durasi, ulang, status, mulai, berakhir, sisaMs, jumlah, guru
 *             kelompok: milik { tim: { idSoal: hasil } } dan skorTim { tim: poin }, ditulis tablet guru
 *   soal      isi soal tanpa kunci (terbaca siswa setelah permainan dimulai)
 *   kunci     { k: "B", b: "pembahasan" } (siswa hanya bisa membaca kunci soal yang sudah ia selesaikan)
 *   peserta   { nama, absen, tim }          absen   { nomor: uid }     hadir   { uid: true }
 *   pos       "x,z,arah,gerak"              jawab   { uid: { idSoal: { p1, h1, t1, p2, h2, t2 } } }
 *   papan     peringkat ringkas yang dihitung tablet guru
 */
import { bersihKode, bersihNama, kodeAcak, sisaWaktu, statusMisi } from '../aturan.js';
import { TANDA_WAKTU, TokoLokal, bersihkanDemo } from './toko-lokal.js';

const ditolak = (e) => /permission[_ -]?denied/i.test(`${e?.code} ${e?.message}`);

export const firebaseTerisi = (k = globalThis.EKSPEDISI_FIREBASE) => !!k?.databaseURL && !/GANTI_/.test(JSON.stringify(k));

/** Pilih database: Firebase bila sudah diisi, selain itu Mode Demo. */
export async function bukaToko({ demo = false, peran = 'siswa' } = {}) {
  let toko;
  if (!demo && firebaseTerisi()) toko = new (await import('./toko-firebase.js')).TokoFirebase(globalThis.EKSPEDISI_FIREBASE);
  else {
    // tiap tab siswa = satu siswa; tab guru selalu guru yang sama
    let uid = peran === 'guru' ? 'guru-demo' : sessionStorage.getItem('ekspedisi.uid');
    if (!uid) sessionStorage.setItem('ekspedisi.uid', (uid = `s${Math.random().toString(36).slice(2, 10)}`));
    toko = new TokoLokal(localStorage, new BroadcastChannel('ekspedisi.demo'), uid);
  }
  await toko.siap();
  return toko;
}

export class Sesi {
  constructor(toko, kode) {
    this.toko = toko;
    this.kode = bersihKode(kode);
    this.akar = `sesi/${this.kode}`;
    this.lepas = [];
  }
  get uid() {
    return this.toko.uid;
  }
  sekarang() {
    return this.toko.sekarang();
  }
  pantau(anak, cb, galat) {
    const stop = this.toko.pantau(`${this.akar}/${anak}`, cb, galat);
    this.lepas.push(stop);
    return stop;
  }
  tutup() {
    for (const f of this.lepas.splice(0)) f();
  }

  // ---------- guru ----------
  /** soal = hasil bacaSoal(): { id, tipe, teks, bacaan, opsi, kunci, pembahasan, poin, zona, … } */
  static async buat(toko, { kode: tetap, judul, mode, tim, durasi, ulang, soal }) {
    if (toko.jenis === 'demo') await bersihkanDemo(toko);
    let kode = tetap ?? kodeAcak(); // ujian dari Dashboard memakai kodenya sendiri
    for (let i = 0; !tetap && i < 5 && (await toko.baca(`sesi/${kode}/meta`)); i++) kode = kodeAcak();
    const isi = {};
    const kunci = {};
    soal.forEach((s, i) => {
      const { kunci: k, pembahasan, id, ...tampil } = s;
      isi[`q${i + 1}`] = JSON.parse(JSON.stringify({ ...tampil, no: i + 1, idSoal: String(id ?? i + 1) }));
      kunci[`q${i + 1}`] = { k, b: pembahasan ?? '' };
    });
    // meta dulu: aturan database memeriksa pemilik sesi dari sini
    await toko.tulis(`sesi/${kode}/meta`, { guru: toko.uid, judul: bersihNama(judul) || 'Ekspedisi Pulau', mode, tim: mode === 'kelompok' ? tim : null, durasi, ulang, status: 'lobi', jumlah: soal.length, dibuat: TANDA_WAKTU });
    await toko.perbarui({ [`sesi/${kode}/soal`]: isi, [`sesi/${kode}/kunci`]: kunci });
    return new Sesi(toko, kode);
  }
  async mulai(meta) {
    // berakhir memakai jam server, jadi semua HP melihat waktu yang sama
    const t = this.sekarang();
    await this.toko.perbarui({ [`${this.akar}/meta/status`]: 'berjalan', [`${this.akar}/meta/mulai`]: t, [`${this.akar}/meta/berakhir`]: t + meta.durasi * 60_000 });
  }
  async jeda(meta) {
    await this.toko.perbarui({ [`${this.akar}/meta/status`]: 'jeda', [`${this.akar}/meta/sisaMs`]: sisaWaktu(meta, this.sekarang()) });
  }
  async lanjut(meta) {
    await this.toko.perbarui({ [`${this.akar}/meta/status`]: 'berjalan', [`${this.akar}/meta/berakhir`]: this.sekarang() + (meta.sisaMs ?? 0), [`${this.akar}/meta/sisaMs`]: null });
  }
  async akhiri() {
    await this.toko.tulis(`${this.akar}/meta/status`, 'selesai');
  }
  async kirimPapan(baris) {
    await this.toko.tulis(`${this.akar}/papan`, baris);
  }
  /** Lepaskan siswa (salah nama, ganti HP). Nomor absennya bisa dipakai lagi. */
  async keluarkan(uid, absen) {
    await this.toko.perbarui({ [`${this.akar}/peserta/${uid}`]: null, [`${this.akar}/absen/${absen}`]: null, [`${this.akar}/hadir/${uid}`]: null, [`${this.akar}/pos/${uid}`]: null, [`${this.akar}/jawab/${uid}`]: null });
  }
  async hapus() {
    await this.toko.tulis(this.akar, null);
  }

  // ---------- siswa ----------
  async meta() {
    return this.toko.baca(`${this.akar}/meta`);
  }
  async gabung({ nama, absen, tim }) {
    const meta = await this.meta();
    if (!meta) throw new Error('Kode ruang tidak ditemukan. Cek lagi kode di layar guru.');
    const lama = await this.toko.baca(`${this.akar}/peserta/${this.uid}`);
    if (meta.status === 'selesai') throw new Error('Permainan di ruang ini sudah selesai.');
    if (lama && lama.absen !== absen) await this.toko.perbarui({ [`${this.akar}/absen/${lama.absen}`]: null });
    const pemegang = await this.toko.baca(`${this.akar}/absen/${absen}`);
    if (pemegang && pemegang !== this.uid) throw new Error(`Nomor absen ${absen} sudah dipakai. Bila itu nomormu, minta guru menekan "Lepas" di samping namamu.`);
    try {
      if (!pemegang) await this.toko.tulis(`${this.akar}/absen/${absen}`, this.uid);
    } catch (e) {
      if (ditolak(e)) throw new Error(`Nomor absen ${absen} baru saja dipakai teman lain.`);
      throw e;
    }
    await this.toko.tulis(`${this.akar}/peserta/${this.uid}`, JSON.parse(JSON.stringify({ nama: bersihNama(nama), absen, tim: meta.mode === 'kelompok' ? tim : undefined })));
    this.tandaiHadir();
    return meta;
  }
  tandaiHadir() {
    this.toko.saatPutus(`${this.akar}/hadir/${this.uid}`);
    this.toko.saatPutus(`${this.akar}/pos/${this.uid}`);
    return this.toko.tulis(`${this.akar}/hadir/${this.uid}`, true).catch(() => {});
  }
  /** y hanya dikirim saat tidak berpijak (menyelam, meluncur). */
  kirimPosisi(x, z, arah, gerak, y) {
    return this.toko.tulis(`${this.akar}/pos/${this.uid}`, `${x.toFixed(1)},${z.toFixed(1)},${arah.toFixed(1)},${gerak}${y === undefined ? '' : `,${y.toFixed(1)}`}`).catch(() => {});
  }
  /**
   * Jawab satu soal. Pilihan dicatat dulu dan tidak bisa diganti; lalu database sendiri yang memutuskan benar/salah,
   * jadi kunci tidak pernah dikirim ke HP sebelum soalnya selesai.
   * Aman diulang setelah sinyal putus: langkah yang sudah tercatat dilewati.
   */
  async jawab(idSoal, pilih, ulang, uid = this.uid) {
    const p = `${this.akar}/jawab/${uid}/${idSoal}`;
    let j = (await this.toko.baca(p)) ?? {};
    const st = statusMisi(j, ulang);
    if (!st.selesai) {
      const n = st.ke;
      if (j[`p${n}`] === undefined) await this.toko.perbarui({ [`${p}/p${n}`]: pilih, [`${p}/t${n}`]: TANDA_WAKTU });
      try {
        await this.toko.tulis(`${p}/h${n}`, true);
      } catch (e) {
        if (!ditolak(e)) throw e;
        await this.toko.tulis(`${p}/h${n}`, false);
      }
      j = await this.toko.baca(p);
    }
    const akhir = statusMisi(j, ulang);
    const kunci = akhir.selesai ? await this.toko.baca(`${this.akar}/kunci/${idSoal}`) : null;
    return { ...akhir, catatan: j, kunci };
  }
}
