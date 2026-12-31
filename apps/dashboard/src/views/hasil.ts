/** Hasil ujian seperti di aplikasi CBT: nilai 0–100 & capaian, analisis soal, lembar jawaban, Excel, dan PDF untuk orang tua. */
import { gameOffline, gameTablet, type KirimanRefleksi } from '@eduverse/shared';
import { h, api, btn, modal, toast, tabel, formDialog, field, input, download, angka, fmtDate, apiUrl, getToken } from '../lib.js';
import { me } from '../sesi.js';
import { linkPantau, namaKelas } from './ujian.js';
import { bagikanTugas, catatanSiswa, hariJam, skorGame, tutupTugas, ubahTenggat } from './tugas.js';

interface Nilai {
  id: string;
  nama: string;
  kelas: string;
  ikut: boolean;
  poin: number;
  benar: number;
  dijawab: number;
  total: number;
  nilai: number | null;
  capaian: string;
  waktu: string;
  balap?: { poin: number; ke: number };
  refleksi?: KirimanRefleksi;
}
interface Analisis {
  no: number;
  tanya: string;
  bentuk: string;
  kunci: string;
  benar: number;
  n: number;
  pilih: string;
}
interface Hasil {
  ujian: { id: string; judul: string; kelas: string; status: string; mapel: string; misi: boolean; tampilNilai: boolean; game: string; mode: string; kode: string; tenggat: string | null };
  baris: Nilai[];
  analisis: Analisis[];
  lembar: Record<string, { j: string; ket: 'benar' | 'kedua' | 'sebagian' | 'salah' | 'kosong'; poin: number }[]>;
}
const KET = { benar: 'Benar', kedua: 'Benar (kesempatan kedua)', sebagian: 'Benar sebagian', salah: 'Salah', kosong: 'Belum dikerjakan' };
const potong = (t: string, n: number) => (t.length > n ? `${t.slice(0, n)}…` : t);

function lembarJawab(d: Hasil, b: Nilai) {
  const l = d.lembar[b.id] ?? [];
  const m = modal(
    h(
      'div',
      { class: 'card col' },
      h('h2', null, `${b.nama}, nilai ${angka(b.nilai ?? 0)}`),
      tabel(
        ['No', 'Pertanyaan', 'Jawaban', 'Kunci', 'Hasil'],
        d.analisis.map((a, i) => ({ cells: [String(a.no), potong(a.tanya, 80), l[i]?.j ?? '-', a.kunci, h('span', { class: l[i]?.ket === 'benar' || l[i]?.ket === 'kedua' ? 'ok' : l[i]?.ket === 'salah' ? 'err' : 'samar' }, KET[l[i]?.ket ?? 'kosong'])] })),
        ['No'],
      ),
      h('div', { class: 'kaki-dialog' }, btn('Tutup', '', () => m.close())),
    ),
  );
}

/** Satu kelas per berkas, tanpa NISN dan tanpa jawaban. */
function dialogPdf(d: Hasil) {
  const ingat = (k: string, v?: string) => {
    try {
      if (v !== undefined) localStorage.setItem(k, v);
      return localStorage.getItem(k);
    } catch {
      return null; // penyimpanan browser dimatikan
    }
  };
  const kelas = [...new Set(d.baris.map((b) => b.kelas))].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  const pilih = h('select', { class: 'in', 'data-field': 'kelas' }, ...kelas.map((k) => h('option', { value: k }, k)));
  const guru = input('guru', { maxlength: 60, value: ingat('eduverse.pdf.guru') ?? me().name });
  const kertas = h('select', { class: 'in', 'data-field': 'kertas' }, ...[['A4', 'A4 (21 × 29,7 cm)'], ['F4', 'F4 / Folio (21,5 × 33 cm)']].map(([v, t]) => h('option', { value: v, selected: ingat('eduverse.pdf.kertas') === v }, t!)));
  const cap = h('input', { type: 'checkbox', checked: true });
  const siapkan = () => {
    ingat('eduverse.pdf.guru', guru.value.trim());
    ingat('eduverse.pdf.kertas', kertas.value);
    const q = new URLSearchParams({ kelas: pilih.value, guru: guru.value.trim(), kertas: kertas.value, capaian: cap.checked ? '1' : '0' });
    return { path: `/sessions/${d.ujian.id}/export.pdf?${q}`, nama: `Hasil ${d.ujian.judul} ${pilih.value}.pdf`.replace(/[\\/:*?"<>|]+/g, '-') };
  };
  const bisaBagi = !!navigator.canShare?.({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] });
  const dlg = formDialog(
    'PDF untuk orang tua',
    [
      h('p', null, 'Berisi nama, jumlah benar, dan nilai siswa. NISN dan kode masuk tidak ikut.'),
      kelas.length > 1 ? field('Kelas', pilih, 'Satu berkas untuk satu kelas, supaya nilai kelas lain tidak ikut terkirim.') : null,
      field('Nama guru', guru, 'Untuk tanda tangan. Kosongkan bila tidak perlu.'),
      field('Ukuran kertas', kertas),
      h('label', { class: 'check' }, cap, 'Tampilkan capaian (Sangat Baik, Baik, Cukup, Kurang)'),
    ],
    'Unduh PDF',
    async () => {
      const { path, nama } = siapkan();
      await download(path, nama, nama);
    },
  );
  if (!bisaBagi) return;
  // berkas disiapkan lebih dulu; membagikannya butuh ketukan baru di sebagian HP
  const bagi = btn('Bagikan', '', async () => {
    const { path, nama } = siapkan();
    const res = await fetch(apiUrl(path), { headers: { authorization: `Bearer ${getToken()}` } });
    if (!res.ok) throw new Error('PDF belum bisa dibuat. Coba lagi.');
    try {
      await navigator.share({ files: [new File([await res.blob()], nama, { type: 'application/pdf' })], title: nama });
      dlg.close();
    } catch (e) {
      if ((e as Error).name !== 'AbortError') dlg.err.textContent = 'Tidak bisa membagikan langsung dari sini. Tekan Unduh PDF, lalu kirim berkasnya dari WhatsApp.';
    }
  });
  dlg.kirim.before(bagi);
}

export async function hasilView(id: string): Promise<HTMLElement> {
  const main = h('main');
  async function muat() {
    const d = await api<Hasil>(`/sessions/${id}/hasil`);
    const u = d.ujian;
    const pr = gameOffline(u.game);
    const tugas = { id, judul: u.judul, kelas: u.kelas, kode: u.kode, tenggat: u.tenggat };
    const kota = u.game === 'city';
    const balapan = u.game === 'racing' || kota;
    const [sebutan, urutan] = kota ? ['Uang Kota', 'Peringkat Kota'] : ['Poin Game', 'Peringkat Balap'];
    const nilai = d.baris.filter((b) => b.ikut).sort((a, b) => b.nilai! - a.nilai! || a.nama.localeCompare(b.nama));
    const belum = d.baris.length - nilai.length;
    const rata = nilai.length ? Math.round((nilai.reduce((a, b) => a + b.nilai!, 0) / nilai.length) * 10) / 10 : 0;
    main.replaceChildren(
      h(
        'div',
        { class: 'judul' },
        h('div', null, h('h1', null, `Hasil ${u.judul}`), h('p', null, `${u.mapel ? `${u.mapel}. ` : ''}${namaKelas(u.kelas)}.${pr ? ` Tugas Refleksi${u.tenggat ? `, dikumpulkan sebelum ${hariJam(u.tenggat)}` : ', tanpa batas waktu'}.` : ''}`)),
        h(
          'div',
          { class: 'aksi' },
          ...(pr
            ? [u.status === 'selesai' ? null : btn('Bagikan', '', () => bagikanTugas(tugas)), btn('Ubah batas waktu', '', () => ubahTenggat(tugas, muat)), btn(u.status === 'selesai' ? 'Buka lagi' : 'Tutup tugas', '', () => tutupTugas(id, u.status !== 'selesai', muat))]
            : [h('a', { class: 'btn', href: linkPantau(id, u.game) }, 'Pantau')]),
          gameTablet(u.game) || pr ? null : h('a', { class: 'btn', href: `#/sesi/${id}/papan` }, 'Papan Peringkat'),
          gameTablet(u.game) || pr
            ? null
            : btn(u.tampilNilai ? 'Sembunyikan nilai dari siswa' : 'Tampilkan nilai ke siswa', '', async () => {
                await api(`/sessions/${id}`, { method: 'PATCH', json: { settings: { tampilNilai: !u.tampilNilai } } });
                toast(u.tampilNilai ? 'Nilai disembunyikan dari siswa.' : 'Siswa sekarang dapat melihat nilainya.');
                await muat();
              }),
          u.misi
            ? btn('Perbarui kunci dan bobot', '', async () => {
                if (!confirm('Perbarui kunci dan bobot dari Bank Soal?\n\nGunakan ini setelah membetulkan kunci atau mengatur bobot di Bank Soal. Nilai semua siswa dihitung ulang.')) return;
                const r = await api<{ updated: number; skipped: number }>(`/sessions/${id}/sinkron`, { method: 'POST' });
                toast(`${r.updated} soal diperbarui.${r.skipped ? ` ${r.skipped} soal dilewati.` : ''}`);
                await muat();
              })
            : null,
          btn('Unduh Excel', '', () => download(`/sessions/${id}/export.xlsx`, `Hasil ${u.judul}.xlsx`, `Hasil ${u.judul}.xlsx`), { disabled: !nilai.length }),
          btn('PDF untuk orang tua', 'utama', () => dialogPdf(d), { disabled: !nilai.length }),
          u.status === 'selesai'
            ? btn(pr ? 'Hapus tugas' : 'Hapus ujian', 'merah', async () => {
                if (!confirm(`Hapus "${u.judul}"?\n\nSemua jawaban dan nilainya dihapus permanen, ${pr ? 'termasuk catatan siswa' : 'termasuk dari Arsip Nilai'}. Pastikan Excel dan PDF sudah diunduh. Paket soal dan data siswa tetap ada.`)) return;
                await api(`/sessions/${id}`, { method: 'DELETE' });
                toast(pr ? 'Tugas dihapus.' : 'Ujian dihapus.');
                location.hash = '#/';
              })
            : null,
        ),
      ),
      ...(u.status === 'selesai' ? [] : [h('p', { class: 'catatan' }, pr ? 'Tugas masih dibuka. Nilai di bawah berasal dari HP siswa yang sudah menekan Kirim Nilai. Soal yang belum dijawab bernilai 0.' : 'Permainan belum diakhiri, jadi nilai di bawah masih bisa berubah.')]),
      ...(u.mode === 'kelompok' && gameTablet(u.game) ? [h('p', { class: 'catatan' }, u.game === 'racing' ? 'Mode Cup: nilai di bawah adalah hasil tiap siswa sendiri. Permainan kelompok tidak dimasukkan ke Arsip Nilai.' : 'Permainan kelompok: semua anggota mendapat nilai timnya, jadi tidak dimasukkan ke Arsip Nilai.')] : []),
      ...(balapan ? [h('p', { class: 'catatan' }, kota ? 'Nilai = (bobot benar × 100% + bobot salah × 50%) ÷ bobot semua soal × 100; yang belum dijawab bernilai 0. Uang Kota hanya untuk permainan dan tidak mengubah nilai.' : 'Nilai = jumlah benar ÷ jumlah soal × 100. Poin Game (dengan bonus finis) hanya untuk Peringkat Balap dan tidak mengubah nilai.')] : []),
      h(
        'section',
        { class: 'card col' },
        h('div', { class: 'judul' }, h('h2', null, 'Nilai siswa'), h('p', null, `${nilai.length} siswa ${pr ? 'sudah mengumpulkan' : 'ikut'}, ${belum} belum${pr ? '' : ' ikut'}${nilai.length ? `. Rata-rata ${angka(rata)}, tertinggi ${angka(nilai[0]!.nilai!)}, terendah ${angka(nilai.at(-1)!.nilai!)}` : ''}`)),
        nilai.length
          ? tabel(
              ['No', 'Nama', 'Kelas', 'Benar', 'Nilai', 'Capaian', ...(balapan ? ['Terjawab', sebutan, urutan] : pr ? ['Terjawab', 'Dikirim', 'Skor game'] : ['Waktu']), ''],
              nilai.map((b, i) => ({ attrs: { 'data-nilai': b.nama }, cells: [String(i + 1), h('strong', null, b.nama), b.kelas, `${b.benar}/${b.total}`, h('strong', null, angka(b.nilai!)), b.capaian, ...(balapan ? [`${b.dijawab}/${b.total}`, String(b.balap?.poin ?? 0), String(b.balap?.ke ?? '-')] : pr ? [`${b.dijawab}/${b.total}`, h('span', null, b.refleksi ? fmtDate(b.refleksi.kirim) : '-', b.refleksi?.telat ? h('span', { class: 'cap awas' }, 'Terlambat') : null), skorGame(b.refleksi)] : [b.waktu]), btn('Lihat jawaban', 'kecil', () => lembarJawab(d, b))] })),
              ['No', 'Benar', 'Nilai', 'Terjawab', sebutan, urutan],
            )
          : h('p', null, pr ? 'Belum ada siswa yang mengirim nilai.' : 'Belum ada siswa yang bermain.'),
      ),
      ...(pr ? catatanSiswa(d.baris) : []),
      h(
        'section',
        { class: 'card col' },
        h('h2', null, 'Analisis soal'),
        h('p', { class: 'samar' }, 'Soal dengan persentase rendah perlu dibahas ulang, atau kuncinya perlu diperiksa.'),
        d.analisis.length
          ? tabel(
              ['No', 'Pertanyaan', 'Bentuk', 'Kunci', 'Dijawab benar', 'Pilihan siswa'],
              d.analisis.map((a) => {
                const p = a.n ? Math.round((a.benar / a.n) * 100) : 0;
                return { cells: [String(a.no), potong(a.tanya, 90), a.bentuk, potong(a.kunci, 60), a.n ? h('span', { class: 'persen' }, h('progress', { max: 100, value: p }), `${p}% (${a.benar}/${a.n})`) : '-', a.n ? a.pilih : ''] };
              }),
              ['No'],
            )
          : h('p', null, 'Belum ada soal yang dijawab.'),
        h('p', { class: 'samar' }, 'Pilihan siswa menghitung jawaban pertamanya. Hurufnya mengikuti urutan di Bank Soal, walaupun di layar siswa urutannya diacak.'),
      ),
    );
  }
  await muat();
  return main;
}
