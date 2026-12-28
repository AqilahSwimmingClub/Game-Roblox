/** Peserta: unggah daftar siswa dari Excel/e-Rapor → siswa langsung muncul, masing-masing dengan satu kode masuk. */
import QRCode from 'qrcode';
import { h, api, btn, modal, toast, tabel, formDialog, field, input } from '../lib.js';
import { me } from '../sesi.js';

export interface Siswa {
  id: string;
  className: string;
  classKey: string;
  absen: number;
  nama: string;
  nisn: string;
  code: string;
}
export const listSiswa = async () => (await api<{ items: Siswa[] }>('/siswa')).items;

// ---------- membaca berkas (aturan yang sama dengan aplikasi CBT) ----------
export interface BarisSiswa {
  nama: string;
  kelas: string;
  nisn: string;
  absen?: number;
}
const rapi = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();
const kunci = (v: unknown) => rapi(v).toLowerCase().replace(/[^a-z]/g, '');
const NAMA = ['nama', 'namasiswa', 'namalengkap', 'namapesertadidik'];

export function bacaTabelSiswa(baris: unknown[][], kelasBawaan = ''): BarisSiswa[] {
  const k = baris.findIndex((r) => r.some((c) => NAMA.includes(kunci(c))));
  const isi = baris.slice(k + 1).filter((r) => r.some((c) => rapi(c)));
  let head = k < 0 ? ['nama', 'kelas', 'nisn'] : baris[k]!.map(kunci);
  // tempelan tanpa judul "1 | Adit": kolom pertama berisi nomor absen
  if (k < 0 && isi.length && isi.every((r) => /^\d{1,2}$/.test(rapi(r[0])) && rapi(r[1]))) head = ['absen', 'nama', 'kelas', 'nisn'];
  const kol = (...n: string[]) => head.findIndex((x) => n.includes(x));
  const i = { nama: kol(...NAMA), kelas: kol('kelas', 'rombel', 'rombelsaatini'), nisn: kol('nisn'), absen: kol('absen', 'noabsen', 'nomorabsen') };
  const ada = isi.some((r) => i.kelas >= 0 && rapi(r[i.kelas]));
  if (isi.length && !ada && !kelasBawaan) throw new Error('Daftar ini tidak punya kolom Kelas. Isi kelasnya di kotak Kelas.');
  return isi
    .filter((r) => rapi(r[i.nama]) && !/^contoh siswa$/i.test(rapi(r[i.nama])))
    .map((r) => {
      const absen = i.absen >= 0 ? Number(rapi(r[i.absen])) : 0;
      return { nama: rapi(r[i.nama]), kelas: (i.kelas >= 0 && rapi(r[i.kelas])) || kelasBawaan, nisn: i.nisn >= 0 ? rapi(r[i.nisn]) : '', ...(absen >= 1 && absen <= 99 ? { absen } : {}) };
    });
}
/** "TEMPLATE-DATA-SISWA-5B-GANJIL.xlsx" → "5B" */
export const tebakKelas = (nama: string) => (nama.match(/(?:^|[^0-9a-z])([1-6])[ _-]?([a-h])(?![0-9a-z])/i)?.slice(1).join('') ?? '').toUpperCase();
/** Tempelan: sel Excel (tab), atau "7 Raka" / "7. Raka" / "Raka, 5B, 0123". */
export const pecahTempelan = (t: string) =>
  t
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((l) => (l.includes('\t') ? l.split('\t') : /[;,]/.test(l) ? l.split(/[;,]/) : (/^\s*(\d{1,2})[.):\s]+(.+)$/.exec(l)?.slice(1) ?? [l])));

const pustaka = () => import('../vendor/xlsx.js');
async function bacaBerkas(f: File): Promise<string[][]> {
  const X = await pustaka();
  let wb;
  try {
    wb = /\.csv$/i.test(f.name) ? X.read(await f.text(), { type: 'string', raw: true }) : X.read(await f.arrayBuffer(), { type: 'array' });
  } catch {
    throw new Error('Berkas tidak bisa dibaca. Simpan ulang sebagai .xlsx lalu coba lagi.');
  }
  // lembar pertama yang punya kolom nama; bila tidak ada, lembar pertama
  const lembar = wb.SheetNames.map((n) => X.utils.sheet_to_json(wb.Sheets[n]!, { header: 1, raw: false, defval: '' }));
  return lembar.find((r) => r.some((b) => b.some((c) => NAMA.includes(kunci(c))))) ?? lembar[0] ?? [];
}
async function unduhTemplate() {
  const X = await pustaka();
  const wb = X.utils.book_new();
  X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Nama', 'Kelas', 'NISN', 'Absen'], ['Contoh Siswa', '5B', '0123456789', 1]]), 'Siswa');
  X.writeFile(wb, 'Template Siswa Djawas EduPlay.xlsx');
}

function dialogImpor(muat: () => Promise<void>) {
  const file = h('input', { type: 'file', accept: '.xlsx,.xls,.csv', 'aria-label': 'Pilih berkas siswa', 'data-field': 'berkas' });
  const tempel = h('textarea', { class: 'in', rows: 6, placeholder: 'Nama, Kelas, NISN', 'data-field': 'daftar' });
  const kelas = input('kelas', { maxlength: 40, placeholder: 'Contoh: 5B', value: me().classes.length === 1 ? me().classes[0] : '' });
  const kabar = h('p', { role: 'status', class: 'ok' });
  let rows: unknown[][] = [];
  let baris: BarisSiswa[] = [];
  const d = formDialog(
    'Impor siswa',
    [
      h('p', null, 'Berkas Excel perlu kolom ', h('b', null, 'Nama'), '. Data siswa dari e-Rapor bisa langsung dipakai. Kolom Kelas, NISN, dan Absen dibaca bila ada, kolom lain diabaikan.'),
      h('div', { class: 'aksi' }, h('span', { class: 'btn unggah' }, 'Pilih berkas Excel', file), btn('Unduh template', '', unduhTemplate)),
      field('Atau salin dari Excel dan tempel di sini', tempel),
      field('Kelas (diisi bila berkas tidak punya kolom Kelas)', kelas),
      kabar,
    ],
    'Impor',
    async () => {
      const r = await api<{ added: number; updated: number }>('/siswa/impor', { method: 'POST', json: { baris } });
      toast(`${r.added} siswa ditambahkan, ${r.updated} diperbarui.`);
      await muat();
    },
  );
  const baca = () => {
    d.err.textContent = '';
    baris = [];
    try {
      if (rows.length) baris = bacaTabelSiswa(rows, kelas.value.trim());
      if (rows.length && !baris.length) d.err.textContent = 'Tidak ada nama siswa yang terbaca.';
    } catch (e) {
      d.err.textContent = (e as Error).message;
    }
    d.kirim.disabled = !baris.length;
    kabar.textContent = baris.length ? `${baris.length} siswa terbaca, mulai dari ${baris[0]!.nama} (${baris[0]!.kelas}).` : '';
  };
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    if (!f) return;
    try {
      rows = await bacaBerkas(f);
      if (!kelas.value) kelas.value = tebakKelas(f.name);
      baca();
    } catch (e) {
      d.err.textContent = (e as Error).message;
    }
    file.value = '';
  });
  tempel.addEventListener('input', () => {
    rows = pecahTempelan(tempel.value);
    baca();
  });
  kelas.addEventListener('input', baca);
  baca();
}

function dialogSiswa(s: Siswa | null, muat: () => Promise<void>) {
  const nama = input('nama', { maxlength: 80, value: s?.nama ?? '' });
  const kelas = input('kelas', { maxlength: 40, placeholder: '5B', value: s?.className ?? (me().classes.length === 1 ? me().classes[0] : '') });
  const nisn = input('nisn', { inputmode: 'numeric', maxlength: 20, value: s?.nisn ?? '' });
  const absen = input('absen', { type: 'number', min: '1', max: '99', inputmode: 'numeric', value: s ? String(s.absen) : '', placeholder: 'Otomatis' });
  formDialog(
    s ? 'Ubah siswa' : 'Tambah siswa',
    [field('Nama', nama), h('div', { class: 'kisi' }, field('Kelas', kelas), field('NISN', nisn), field('Nomor absen', absen)), s ? null : h('p', { class: 'samar' }, 'Kode masuk dibuat otomatis dan berlaku untuk semua ujian.')],
    'Simpan',
    async () => {
      // pindah kelas tanpa mengubah nomor: biarkan server memberi nomor yang masih kosong
      const pindah = s && kelas.value.trim() !== s.className && Number(absen.value) === s.absen;
      await api('/siswa/impor', { method: 'POST', json: { baris: [{ id: s?.id, nama: nama.value, kelas: kelas.value, nisn: nisn.value, ...(absen.value && !pindah ? { absen: Number(absen.value) } : {}) }] } });
      toast('Data siswa disimpan.');
      await muat();
    },
  );
}

async function cetakKartu(judul: string, list: Siswa[]) {
  const kartu = await Promise.all(
    list.map(async (s) => {
      const qr = h('canvas');
      await QRCode.toCanvas(qr, `${window.location.origin}/?kode=${s.code}`, { width: 220, margin: 1, color: { dark: '#1E2A4A', light: '#FFFFFF' } });
      return h('div', { class: 'kartu-siswa' }, h('div', null, h('small', null, `${me().sekolah || 'Djawas EduPlay'} · Kelas ${s.className.replace(/^kelas\s+/i, '')}`), h('strong', null, s.nama), h('span', null, `Absen ${s.absen}`), h('b', { class: 'kode-kartu' }, s.code), h('small', null, window.location.host)), qr);
    }),
  );
  const m = modal(
    h(
      'div',
      { class: 'card col cetak', style: 'max-width:900px' },
      h('div', { class: 'row tanpa-cetak' }, h('h2', { class: 'grow', style: 'margin:0' }, `Kartu siswa ${judul}`), btn('Cetak / simpan PDF', 'utama', () => window.print()), btn('Tutup', '', () => m.close())),
      h('p', { class: 'muted tanpa-cetak' }, 'Siswa memindai QR atau mengetik kodenya di halaman game. Kode berlaku untuk semua ujian.'),
      h('div', { class: 'lembar-kartu' }, ...kartu),
    ),
  );
}

let saring = '';
export async function pesertaView(): Promise<HTMLElement> {
  let all: Siswa[] = [];
  const main = h('main');
  const muat = async () => {
    all = await listSiswa();
    gambar();
  };
  function gambar() {
    const kelas = [...new Set(all.map((s) => s.className))];
    if (!kelas.includes(saring)) saring = '';
    const list = all.filter((s) => !saring || s.className === saring);
    const pilih = h('select', { class: 'in', 'data-field': 'saring', onchange: () => ((saring = pilih.value), gambar()) }, h('option', { value: '' }, 'Semua kelas'), ...kelas.map((k) => h('option', { value: k, selected: k === saring }, k)));
    main.replaceChildren(
      h(
        'div',
        { class: 'judul' },
        h('div', null, h('h1', null, 'Peserta'), h('p', null, `${all.length} siswa, ${kelas.length} kelas`)),
        h('div', { class: 'aksi' }, btn('Cetak kartu', '', () => cetakKartu(saring || 'semua kelas', list), { disabled: !list.length }), btn('Impor dari Excel', '', () => dialogImpor(muat)), btn('Tambah siswa', 'utama', () => dialogSiswa(null, muat))),
      ),
      h(
        'section',
        { class: 'card col' },
        ...(all.length
          ? [
              h(
                'div',
                { class: 'judul' },
                field('Kelas', pilih),
                btn(`Hapus ${saring ? `kelas ${saring}` : 'semua'}`, 'merah', async () => {
                  if (!confirm(`Hapus ${list.length} siswa${saring ? ` kelas ${saring}` : ''}? Kode mereka tidak bisa dipakai lagi. Nilai ujian yang sudah ada tetap tersimpan.`)) return;
                  await api('/siswa/hapus', { method: 'POST', json: { ids: list.map((s) => s.id) } });
                  toast('Siswa dihapus.');
                  await muat();
                }),
              ),
              tabel(
                ['Absen', 'Nama', 'Kelas', 'NISN', 'Kode masuk', ''],
                list.map((s) => ({
                  attrs: { 'data-absen': String(s.absen) },
                  cells: [
                    String(s.absen),
                    h('strong', null, s.nama),
                    s.className,
                    s.nisn || '-',
                    h('b', { class: 'kode-siswa' }, s.code),
                    h(
                      'div',
                      { class: 'aksi' },
                      btn('Ubah', 'kecil', () => dialogSiswa(s, muat)),
                      btn('Ganti kode', 'kecil', async () => {
                        if (!confirm(`Buat kode baru untuk ${s.nama}? Kartu lamanya tidak berlaku lagi.`)) return;
                        await api(`/siswa/${s.id}/kode`, { method: 'POST' });
                        await muat();
                      }),
                      btn('Hapus', 'kecil merah', async () => {
                        if (!confirm(`Hapus ${s.nama}? Kodenya tidak bisa dipakai lagi. Nilai ujian yang sudah ada tetap tersimpan.`)) return;
                        await api('/siswa/hapus', { method: 'POST', json: { ids: [s.id] } });
                        toast('Siswa dihapus.');
                        await muat();
                      }),
                    ),
                  ],
                })),
                ['Absen'],
              ),
            ]
          : [h('p', { style: 'margin:0' }, 'Belum ada siswa. Impor dari Excel; berkas Data Siswa dari e-Rapor juga bisa dipakai. Kode masuk setiap siswa dibuat otomatis.')]),
      ),
    );
  }
  await muat();
  return main;
}
