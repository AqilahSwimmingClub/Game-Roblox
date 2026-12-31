/** Kejadian nyata di kelas yang tidak boleh menghilangkan atau menukar nilai siswa. */
import { describe, expect, it, vi } from 'vitest';
import { Sesi } from './data/sesi.js';
import { TokoLokal } from './data/toko-lokal.js';
import { Wasit, simpananTitipan } from './data/wasit.js';
import { SOAL_CONTOH } from './soal/contoh.js';

vi.mock('../../dashboard/src/lib.ts', () => ({ api: async () => ({}), getToken: () => 'x' }));
vi.mock('./soal/bank.js', () => ({ dariBank: () => null }));
const { Penyimpan } = await import('./guru/dashboard.js');
const tunggu = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const simpanan = () => {
  let isi = [];
  return { baca: () => structuredClone(isi), tulis: (d) => (isi = structuredClone(d)) };
};
async function ruang(mode = 'individu') {
  const t = new TokoLokal({ getItem: () => null, setItem() {} }, null, 'guru');
  const s = await Sesi.buat(t, { judul: 'Uji', mode, tim: ['merah', 'biru'], durasi: 10, ulang: true, soal: SOAL_CONTOH });
  const soal = await t.baca(`${s.akar}/soal`);
  const titip = simpanan();
  const sebagai = (uid) => ((t.uid = uid), s);
  return { t, s, soal, titip, sebagai, w: new Wasit(s, soal, () => {}, titip) };
}
const kiriman = (w, soal) => {
  const p = new Penyimpan('x', soal, w, () => {});
  p.henti();
  return p.isi();
};

describe('gangguan di kelas', () => {
  it('HP dipakai bergantian: jawaban siswa pertama tetap miliknya, siswa kedua mulai dari nol', async () => {
    const { t, s, sebagai, w } = await ruang();
    await sebagai('hp1').gabung({ nama: 'Ani', absen: 1 });
    await s.mulai(await s.meta());
    await s.jawab('q1', 'B', true);
    await s.gabung({ nama: 'Budi', absen: 2 });
    expect(t.uid).not.toBe('hp1');
    await tunggu();
    expect(w.baris.map((b) => [b.nama, b.skor])).toEqual([['Ani', 10], ['Budi', 0]]);
    w.henti();
  });
  it('salah ketik nomor absen sebelum menjawab: cukup diperbaiki, tidak jadi dua orang', async () => {
    const { t, s, sebagai, w } = await ruang();
    await sebagai('hp1').gabung({ nama: 'Ani', absen: 13 });
    await s.gabung({ nama: 'Ani', absen: 31 });
    await tunggu();
    expect(t.uid).toBe('hp1');
    expect(Object.values(w.masuk)).toEqual([{ nama: 'Ani', absen: 31 }]);
    expect(await t.baca(`${s.akar}/absen/13`)).toBeNull();
    w.henti();
  });
  it('ganti HP: jawaban disimpan selama siswa keluar, lalu dilanjutkan dengan waktu aslinya', async () => {
    const { t, s, soal, titip, sebagai, w } = await ruang();
    await sebagai('hp1').gabung({ nama: 'Ani Lestari', absen: 1 });
    await s.mulai(await s.meta());
    await s.jawab('q1', 'B', true);
    await s.jawab('q2', 'A', true); // salah sekali
    await tunggu();
    const waktu = w.jawab.hp1.q1.t1;
    await w.lepas('hp1');
    await tunggu();
    expect(await t.baca(`${s.akar}/absen/1`)).toBeNull();
    expect(w.baris).toMatchObject([{ nama: 'Ani Lestari', skor: 10, dilepas: true }]);
    expect(Object.keys(kiriman(w, soal).siswa[0].jawab)).toHaveLength(2); // tetap terkirim ke Dashboard walau siswanya tidak kembali
    // tablet guru dimuat ulang, lalu siswa masuk dari HP lain
    w.henti();
    const w2 = new Wasit(s, soal, () => {}, titip);
    await sebagai('hp2').gabung({ nama: 'ani lestari', absen: 1 });
    await tunggu(80);
    expect(w2.baris).toMatchObject([{ uid: 'hp2', skor: 10 }]);
    expect(w2.baris).toHaveLength(1);
    expect(w2.jawab.hp2.q1.t1).toBe(waktu);
    // kesempatan kedua di soal 2 tetap tinggal satu
    expect(await s.jawab('q2', 'C', true)).toMatchObject({ selesai: true, ke: 2 });
    w2.henti();
  });
  it('nomor absen siswa yang dilepas dipakai orang lain: jawabannya tidak pindah tangan, dan guru bisa menghapusnya', async () => {
    const { s, sebagai, w } = await ruang();
    await sebagai('hp1').gabung({ nama: 'Ani', absen: 1 });
    await s.mulai(await s.meta());
    await s.jawab('q1', 'B', true);
    await tunggu();
    await w.lepas('hp1');
    await sebagai('hp2').gabung({ nama: 'Budi', absen: 1 });
    await tunggu(80);
    expect(w.baris.map((b) => [b.nama, b.skor])).toEqual([['Budi', 0]]);
    await w.lepas('hp2');
    await tunggu();
    expect(w.baris.map((b) => b.nama)).toEqual(['Ani']);
    w.hapusTitipan(1);
    expect(w.baris).toEqual([]);
    w.henti();
  });
  it('kelompok: poin tim bertahan saat anggotanya ganti HP, dan ia kembali ke tim yang sama', async () => {
    const { t, s, sebagai, w } = await ruang('kelompok');
    await sebagai('hp1').gabung({ nama: 'Ani', absen: 1, tim: 'merah' });
    await s.mulai(await s.meta());
    await s.jawab('q1', 'B', true);
    const siapa = { nama: 'Ani', absen: 1, tim: 'biru' };
    await s.gabung(siapa); // keluar lalu mencoba pindah tim di tengah permainan
    expect(siapa.tim).toBe('merah');
    await tunggu();
    await w.lepas('hp1');
    await tunggu();
    expect((await s.meta()).skorTim.merah).toBe(10);
    await sebagai('hp2').gabung({ nama: 'Ani', absen: 1, tim: 'biru' });
    await tunggu(80);
    expect((await t.baca(`${s.akar}/peserta/hp2`)).tim).toBe('merah');
    expect((await s.meta()).skorTim).toEqual({ merah: 10 });
    w.henti();
  });
  it('sinyal putus setelah menekan JAWAB: jawabannya tetap dinilai, paling lambat saat permainan berakhir', async () => {
    const { t, s, sebagai, w } = await ruang();
    await sebagai('hp1').gabung({ nama: 'Ani', absen: 1 });
    await s.mulai(await s.meta());
    const p = `${s.akar}/jawab/hp1`;
    await t.perbarui({ [`${p}/q1/p1`]: 'B', [`${p}/q1/t1`]: Date.now(), [`${p}/q2/p1`]: 'A', [`${p}/q2/t1`]: Date.now() });
    await tunggu();
    expect(w.baris[0].skor).toBe(0);
    await w.akhiri();
    expect(await t.baca(p)).toMatchObject({ q1: { h1: true }, q2: { h1: false } });
    expect((await t.baca(`${s.akar}/papan`))[0].skor).toBe(10);
    w.henti();
  });
  it('penilaian berkala sedang berjalan saat permainan berakhir: jawaban yang datang sesudahnya tetap masuk papan', async () => {
    const { t, s, sebagai, w } = await ruang();
    await sebagai('hp1').gabung({ nama: 'Ani', absen: 1 });
    await s.mulai(await s.meta());
    const p = `${s.akar}/jawab/hp1`;
    await t.perbarui({ [`${p}/q2/p1`]: 'A', [`${p}/q2/t1`]: Date.now() });
    await tunggu();
    const baca = t.baca.bind(t);
    let lepas;
    t.baca = async (x) => (x.endsWith('/kunci') && (await new Promise((r) => (lepas = r))), baca(x)); // sinyal guru lambat
    void w.tuntaskan(0);
    await tunggu();
    await t.perbarui({ [`${p}/q1/p1`]: 'B', [`${p}/q1/t1`]: Date.now() });
    const akhir = w.akhiri();
    await tunggu();
    lepas();
    await akhir;
    expect((await baca(`${s.akar}/papan`))[0].skor).toBe(10);
    w.henti();
  });
  it('dua kelas dari satu browser: titipan siswa kelas lain tidak tertimpa', () => {
    const isi = {};
    vi.stubGlobal('localStorage', { getItem: (k) => isi[k] ?? null, setItem: (k, v) => (isi[k] = v) });
    const [a, b] = [simpananTitipan('k', 'AAAAAA'), simpananTitipan('k', 'BBBBBB')];
    isi.k = JSON.stringify({ kode: 'AAAAAA', daftar: [{ absen: 1 }] }); // bentuk lama tetap terbaca
    b.tulis([{ absen: 2 }]);
    expect([a.baca(), b.baca()]).toEqual([[{ absen: 1 }], [{ absen: 2 }]]);
    b.tulis([]);
    expect([a.baca(), b.baca()]).toEqual([[{ absen: 1 }], []]);
    vi.unstubAllGlobals();
  });
  it('kabar "tersimpan" menyebut keadaan yang dikirim: kiriman sesaat sebelum selesai bukan hasil akhir', async () => {
    const { s, soal, sebagai, w } = await ruang();
    await sebagai('hp1').gabung({ nama: 'Ani', absen: 1 });
    await s.mulai(await s.meta());
    await tunggu();
    const kabar = [];
    const p = new Penyimpan('x', soal, w, (k, _, keadaan) => k === 'tersimpan' && kabar.push(keadaan));
    p.henti();
    const kirim = p.kirim();
    await w.akhiri();
    await kirim;
    await p.tuntaskan();
    expect(kabar).toEqual(['berjalan', 'selesai']);
    w.henti();
  });
});
