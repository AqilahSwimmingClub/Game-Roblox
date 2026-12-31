/** Tugas Refleksi: PR yang dimainkan siswa di rumah tanpa internet. Membuat, membagikan, mengatur batas waktu, dan membaca kirimannya. */
import QRCode from 'qrcode';
import { MISI_MAX, type KirimanRefleksi } from '@eduverse/shared';
import { h, api, btn, formDialog, field, input, modal, toast, tabel, angka } from '../lib.js';
import { listSiswa } from './peserta.js';
import { listPaket, paketIds, paketName } from './questions.js';
import { acak, namaKelas } from './ujian.js';

export interface Tugas {
  id: string;
  judul: string;
  kelas: string;
  kode: string;
  tenggat: string | null;
}
export const NAMA_OFFLINE: Record<string, string> = { lari: 'Lari Rintangan', benteng: 'Jaga Benteng', labirin: 'Harta Karun Labirin' };
export const hariJam = (iso: string) => new Date(iso).toLocaleString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const lokal = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
/** Isian batas waktu; dikosongkan = tanpa batas. */
const isianTenggat = (awal: Date | null) => input('tenggat', { type: 'datetime-local', value: awal ? lokal(awal) : '' });
const bacaTenggat = (i: HTMLInputElement) => (i.value ? new Date(i.value).toISOString() : null);

export function bagikanTugas(t: Tugas) {
  const link = `${location.origin}/refleksi/?kode=${t.kode}`;
  const pesan = `Tugas Refleksi: ${t.judul}\n${namaKelas(t.kelas)}\n\n1. Buka ${link}\n2. Ketik kode di kartumu, tunggu sampai tertulis semua game sudah tersimpan.\n3. Main game apa saja, internet boleh dimatikan.\n4. Isi Buku Catatan, sambungkan internet, lalu tekan Kirim Nilai.${t.tenggat ? `\n\nKumpulkan sebelum ${hariJam(t.tenggat)}.` : ''}`;
  const qr = h('canvas', { role: 'img', 'aria-label': `QR alamat ${link}` });
  void QRCode.toCanvas(qr, link, { width: 190, margin: 1, color: { dark: '#0b1a30', light: '#FFFFFF' } }).catch(() => undefined);
  const m = modal(
    h(
      'div',
      { class: 'card col bagikan' },
      h('h2', null, `Bagikan ${t.judul}`),
      h('p', null, 'Kirim pesan ini ke grup orang tua. Siswa masuk dengan kode di kartunya masing-masing, jadi nilainya langsung tercatat atas namanya.'),
      h('textarea', { class: 'in', readonly: true, rows: 9, 'aria-label': 'Pesan untuk grup kelas' }, pesan),
      qr,
      h(
        'div',
        { class: 'kaki-dialog' },
        btn('Tutup', '', () => m.close()),
        navigator.share ? btn('Bagikan', '', () => navigator.share({ text: pesan }).catch(() => undefined)) : null,
        btn('Salin pesan', 'utama', async () => {
          await navigator.clipboard.writeText(pesan).catch(() => Promise.reject(new Error('Tidak bisa menyalin otomatis. Tekan lama pesannya, lalu pilih Salin.')));
          toast('Pesan disalin');
        }),
      ),
    ),
  );
}

export async function buatTugas(selesai: () => Promise<void> | void) {
  const [semua, siswa] = await Promise.all([listPaket(), listSiswa()]);
  const paket = semua.filter((p) => p.n > 0);
  if (!paket.length) {
    toast('Bank Soal masih kosong. Buat paket soal dulu.', true);
    location.hash = '#/soal';
    return;
  }
  const kelas = [...new Set(siswa.map((s) => s.className))].map((k) => ({ k, n: siswa.filter((s) => s.className === k).length }));
  if (!kelas.length) {
    toast('Isi daftar siswa dulu. Tugas diambil dengan kode di kartu siswa.', true);
    location.hash = '#/peserta';
    return;
  }
  const pilih = h('select', { class: 'in', 'data-field': 'paket' }, ...paket.map((p, i) => h('option', { value: String(i) }, `${paketName(p)} (${p.n} soal)${p.ownerName ? ` — ${p.ownerName}` : ''}`)));
  const judul = input('judul', { maxlength: 100 });
  const jumlah = input('jumlah', { type: 'number', min: '1', max: String(MISI_MAX), inputmode: 'numeric' });
  const penilaian = h('select', { class: 'in', 'data-field': 'penilaian' }, h('option', { value: 'penuh' }, 'Harus benar semua untuk mendapat nilai'), h('option', { value: 'sebagian' }, 'Nilai sebagian sesuai jumlah yang benar'));
  const batas = new Date();
  batas.setDate(batas.getDate() + 3);
  batas.setHours(20, 0, 0, 0);
  const tenggat = isianTenggat(batas);
  const pilihKelas = kelas.map(({ k, n }) => {
    const i = h('input', { type: 'checkbox', checked: kelas.length === 1, 'data-field': `kelas-${k}` });
    return { k, i, el: h('label', { class: 'check' }, i, `${k} (${n} siswa)`) };
  });
  const p = () => paket[Number(pilih.value)]!;
  const ganti = () => {
    judul.value = paketName(p()).slice(0, 100);
    jumlah.value = p().n > MISI_MAX ? String(MISI_MAX) : '';
    jumlah.placeholder = `Semua (${p().n} soal)`;
  };
  pilih.addEventListener('change', ganti);
  ganti();
  formDialog(
    'Buat Tugas Refleksi',
    [
      h('p', null, 'Siswa mengambil soal sekali, lalu bermain di rumah tanpa internet. Nilai dan catatannya masuk ke sini setelah siswa menekan Kirim Nilai.'),
      field('Paket soal', pilih),
      field('Nama tugas', judul),
      h('fieldset', null, h('legend', null, 'Kelas'), h('div', { class: 'cek-kisi' }, ...pilihKelas.map((x) => x.el))),
      h('div', { class: 'kisi' }, field('Kumpulkan sebelum', tenggat, 'Kosongkan bila tanpa batas waktu.'), field('Jumlah soal', jumlah, 'Kosongkan bila semua soal dipakai.')),
      field('Penilaian soal PG kompleks dan Benar/Salah', penilaian),
      h('p', { class: 'samar' }, 'Yang dinilai jawaban pertama tiap soal. Siswa boleh mengulang untuk belajar. Soal isian dan menjodohkan dilewati.'),
    ],
    'Buat tugas',
    async () => {
      const k = pilihKelas.filter((x) => x.i.checked).map((x) => x.k);
      if (!k.length) throw new Error('Pilih minimal satu kelas.');
      if (tenggat.value && new Date(tenggat.value).getTime() < Date.now()) throw new Error('Batas waktunya sudah lewat. Pilih waktu yang akan datang.');
      const pk = p();
      const ids = await paketIds(pk);
      const n = Math.min(Number(jumlah.value) || ids.length, MISI_MAX);
      const nama = judul.value.trim() || paketName(pk).slice(0, 100);
      const r = await api<{ id: string; code: string; dilewati?: number }>(`/sessions${pk.owner ? `?pemilik=${pk.owner}` : ''}`, {
        method: 'POST',
        json: { title: nama, kelas: k, questionIds: n < ids.length ? acak(ids).slice(0, n) : ids, settings: { questionMode: 'misi', game: 'refleksi', penilaian: penilaian.value, tenggat: bacaTenggat(tenggat) } },
      });
      if (r.dilewati) toast(`${r.dilewati} soal isian atau menjodohkan dilewati.`);
      await selesai();
      bagikanTugas({ id: r.id, judul: nama, kelas: k.join(', '), kode: r.code, tenggat: bacaTenggat(tenggat) });
    },
    '38rem',
  );
}

export const ubahTenggat = (t: Tugas, selesai: () => Promise<void>) => {
  const i = isianTenggat(t.tenggat ? new Date(t.tenggat) : null);
  formDialog('Batas waktu', [field('Kumpulkan sebelum', i, 'Kosongkan bila tanpa batas waktu. Kiriman yang lewat batas tetap diterima dan ditandai terlambat.')], 'Simpan', async () => {
    await api(`/sessions/${t.id}/refleksi`, { method: 'POST', json: { tenggat: bacaTenggat(i) } });
    toast('Batas waktu disimpan');
    await selesai();
  });
};
export async function tutupTugas(id: string, tutup: boolean, selesai: () => Promise<void>) {
  if (tutup && !confirm('Tutup tugas ini? Kiriman baru tidak diterima lagi sampai Anda membukanya kembali. Nilai yang sudah masuk tetap ada.')) return;
  await api(`/sessions/${id}/refleksi`, { method: 'POST', json: { tutup } });
  toast(tutup ? 'Tugas ditutup' : 'Tugas dibuka lagi');
  await selesai();
}

interface BarisTugas {
  nama: string;
  kelas: string;
  ikut: boolean;
  refleksi?: KirimanRefleksi;
}
/** Yang belum mengumpulkan, dan catatan yang ditulis siswa sendiri. */
export function catatanSiswa(baris: BarisTugas[]) {
  const belum = baris.filter((b) => !b.ikut);
  const isi = baris.filter((b) => b.refleksi && (b.refleksi.belajar || b.refleksi.belum));
  return [
    h('section', { class: 'card col', 'data-bagian': 'belum' }, h('h2', null, 'Belum mengumpulkan'), belum.length ? h('ul', { class: 'daftar-belum' }, ...belum.map((b) => h('li', null, `${b.nama} (${b.kelas})`))) : h('p', null, baris.length ? 'Semua siswa sudah mengumpulkan.' : 'Belum ada siswa di kelas ini.')),
    h(
      'section',
      { class: 'card col', 'data-bagian': 'catatan' },
      h('h2', null, 'Catatan siswa'),
      isi.length ? tabel(['Nama', 'Hari ini saya belajar', 'Yang belum saya paham'], isi.map((b) => ({ cells: [h('strong', null, b.nama), b.refleksi!.belajar || '-', b.refleksi!.belum || '-'] }))) : h('p', null, 'Belum ada catatan yang masuk.'),
    ),
  ];
}
export const skorGame = (k?: KirimanRefleksi) => Object.entries(k?.skor ?? {}).map(([g, n]) => `${NAMA_OFFLINE[g] ?? g} ${angka(n)}`).join(', ') || '-';
