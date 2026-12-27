/** Arsip Nilai: rekap semua ujian yang sudah selesai, satu baris per siswa dan satu kolom per ujian. */
import { h, api, btn, tabel, field, download, angka } from '../lib.js';

interface Arsip {
  ujian: { id: string; judul: string; mapel: string; dibuat: string }[];
  siswa: { id: string; nama: string; kelas: string; nisn: string }[];
  nilai: { siswaId: string; ujianId: string; nilai: number }[];
}
const tanggal = (d: string) => new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
const pilihan = { mapel: '', kelas: '' };

export async function arsipView(): Promise<HTMLElement> {
  const a = await api<Arsip>('/arsip');
  const mapel = [...new Set(a.ujian.map((u) => u.mapel))];
  const kelas = [...new Set(a.siswa.map((s) => s.kelas))];
  const nilai = new Map(a.nilai.map((n) => [`${n.siswaId}|${n.ujianId}`, n.nilai]));
  const isi = h('section', { class: 'card col' });
  const pilih = (k: 'mapel' | 'kelas', opsi: [string, string][]) => {
    const s = h('select', { class: 'in', 'data-field': k }, ...opsi.map(([v, t]) => h('option', { value: v, selected: pilihan[k] === v }, t)));
    s.addEventListener('change', () => {
      pilihan[k] = s.value;
      gambar();
    });
    return s;
  };
  function gambar() {
    if (!mapel.includes(pilihan.mapel)) pilihan.mapel = mapel[0] ?? '';
    if (!kelas.includes(pilihan.kelas)) pilihan.kelas = '';
    if (!mapel.length) return void isi.replaceChildren(h('p', { style: 'margin:0' }, 'Belum ada ujian yang selesai dimainkan. Nilai masuk ke sini sendiri setelah permainan diakhiri.'));
    const siswa = a.siswa.filter((s) => !pilihan.kelas || s.kelas === pilihan.kelas);
    const ujian = a.ujian.filter((u) => u.mapel === pilihan.mapel && siswa.some((s) => nilai.has(`${s.id}|${u.id}`)));
    const sel = (n: number | null | undefined) => (n === null || n === undefined ? '-' : angka(n));
    const t = tabel(
      ['No', 'Nama', 'Kelas', ...ujian.map((u) => u.judul), 'Rata-rata'],
      siswa.map((s, i) => {
        const n = ujian.map((u) => nilai.get(`${s.id}|${u.id}`));
        const ada = n.filter((x): x is number => x !== undefined);
        return { cells: [String(i + 1), h('strong', null, s.nama), s.kelas, ...n.map(sel), h('strong', null, sel(ada.length ? Math.round((ada.reduce((x, y) => x + y, 0) / ada.length) * 10) / 10 : null))] };
      }),
      ['No', 'Rata-rata', ...ujian.map((u) => u.judul)],
    );
    t.querySelectorAll('th').forEach((th, i) => {
      const u = ujian[i - 3];
      if (u) th.replaceChildren(h('a', { href: `#/sesi/${u.id}/hasil` }, u.judul), h('br'), h('small', null, tanggal(u.dibuat)));
    });
    isi.replaceChildren(
      h('div', { class: 'kisi' }, field('Mata pelajaran', pilih('mapel', mapel.map((m) => [m, m]))), field('Kelas', pilih('kelas', [['', 'Semua kelas'], ...kelas.map((k): [string, string] => [k, k])]))),
      t,
      h('p', { class: 'samar' }, 'Tanda - berarti siswa belum ikut ujian itu, dan tidak dihitung dalam rata-rata. Unduhan Excel berisi semua mata pelajaran untuk kelas yang dipilih.'),
    );
  }
  gambar();
  return h(
    'main',
    null,
    h('div', { class: 'judul' }, h('div', null, h('h1', null, 'Arsip Nilai'), h('p', null, 'Rekap nilai semua ujian untuk bahan rapor.')), btn('Unduh Excel', 'utama', () => download(`/arsip.xlsx?kelas=${encodeURIComponent(pilihan.kelas)}`, 'Arsip Nilai.xlsx'), { disabled: !mapel.length })),
    isi,
  );
}
