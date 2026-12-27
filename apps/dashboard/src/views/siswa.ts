/** Siswa: daftar kelas tetap, satu kode masuk pribadi per siswa (berlaku di semua sesi), dan kartu cetak ber-QR. */
import QRCode from 'qrcode';
import { h, api, btn, modal, toast } from '../lib.js';

export interface Siswa {
  id: string;
  className: string;
  classKey: string;
  absen: number;
  nama: string;
  code: string;
}
export const listSiswa = async () => (await api<{ items: Siswa[] }>('/siswa')).items;
/** Sama dengan classKey di server: "Kelas 5 B" = "5b". */
export const kelasKey = (name: string) => name.toLowerCase().replace(/\bkelas\b/g, '').replace(/[^\p{L}\p{N}]/gu, '') || name.trim().toLowerCase();

/** Baris "7 Raka", "7. Raka", atau dua sel Excel. Tanpa nomor → diberi nomor urut dari `mulai`. */
export function bacaDaftar(text: string, mulai = 1): { absen: number; nama: string }[] {
  let next = mulai;
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !/^(no|nomor|absen|no\.? absen)\b.*nama/i.test(l))
    .map((l) => {
      const m = /^(\d{1,2})[\s.,:;)\t-]+(.+)$/.exec(l);
      const absen = m ? Number(m[1]) : next;
      next = absen + 1;
      return { absen, nama: (m ? m[2]! : l).trim() };
    });
}

const kartuLink = (code: string) => `${window.location.origin}/?kode=${code}`;

async function cetakKartu(kelas: string, list: Siswa[]) {
  const kartu = await Promise.all(
    list.map(async (s) => {
      const qr = h('canvas') as HTMLCanvasElement;
      await QRCode.toCanvas(qr, kartuLink(s.code), { width: 220, margin: 1, color: { dark: '#1E2A4A', light: '#FFFFFF' } });
      return h('div', { class: 'kartu-siswa' }, h('div', null, h('small', null, `EDUVERSE · Kelas ${kelas}`), h('strong', null, s.nama), h('span', null, `Absen ${s.absen}`), h('b', { class: 'kode-kartu' }, s.code), h('small', null, window.location.host)), qr);
    }),
  );
  const m = modal(
    h(
      'div',
      { class: 'card col cetak', style: 'max-width:900px' },
      h('div', { class: 'row tanpa-cetak' }, h('h2', { class: 'grow', style: 'margin:0' }, `Kartu siswa ${kelas}`), btn('Cetak / simpan PDF', 'utama', () => window.print()), btn('Tutup', 'putih', () => m.close())),
      h('p', { class: 'muted tanpa-cetak', style: 'margin:0' }, 'Siswa memindai QR atau mengetik kodenya di halaman game. Kode berlaku untuk semua sesi kelas ini.'),
      h('div', { class: 'lembar-kartu' }, ...kartu),
    ),
  );
}

export async function siswaView(): Promise<HTMLElement> {
  let all = await listSiswa();
  const isi = h('div', { class: 'col', style: 'gap:1rem' });
  const muat = async () => {
    all = await listSiswa();
    render();
  };

  function tambah(kelas = '') {
    const err = h('div', { class: 'err' });
    const cls = h('input', { class: 'in', placeholder: 'mis. 5B', maxlength: 40, value: kelas, 'data-field': 'kelas' }) as HTMLInputElement;
    const ta = h('textarea', { class: 'in', rows: 10, placeholder: '1 Adit\n2 Bima\n3 Citra', 'data-field': 'daftar' }) as HTMLTextAreaElement;
    const m = modal(
      h(
        'div',
        { class: 'card col', style: 'max-width:560px' },
        h('h2', null, kelas ? `Tambah atau ubah siswa ${kelas}` : 'Tambah kelas'),
        h('label', { class: 'f' }, 'Nama kelas', cls),
        h('label', { class: 'f' }, 'Daftar siswa', ta),
        h('p', { class: 'muted', style: 'margin:0' }, 'Satu siswa per baris: nomor absen lalu nama panggilan. Bisa ditempel langsung dari Excel. Nomor absen yang sudah ada hanya berganti nama; kodenya tetap.'),
        err,
        h(
          'div',
          { class: 'row' },
          btn('Simpan & buat kode', 'utama', async () => {
            err.textContent = '';
            const sudah = all.filter((s) => s.classKey === kelasKey(cls.value));
            const siswa = bacaDaftar(ta.value, Math.max(0, ...sudah.map((s) => s.absen)) + 1);
            try {
              const r = await api<{ saved: number }>('/siswa', { method: 'POST', json: { className: cls.value.trim(), siswa } });
              m.close();
              toast(`${r.saved} siswa disimpan`);
              await muat();
            } catch (e) {
              err.textContent = (e as Error).message;
            }
          }),
          btn('Batal', 'putih', () => m.close()),
        ),
      ),
    );
  }

  function render() {
    const kelas = new Map<string, Siswa[]>();
    for (const s of all) kelas.set(s.classKey, [...(kelas.get(s.classKey) ?? []), s]);
    isi.replaceChildren(
      ...(kelas.size
        ? [...kelas.values()].map((list) => {
            const nama = list[0]!.className;
            return h(
              'section',
              { class: 'card col', 'data-kelas': nama },
              h(
                'div',
                { class: 'row' },
                h('h2', { class: 'grow', style: 'margin:0' }, `Kelas ${nama.replace(/^kelas\s+/i, '')} (${list.length} siswa)`),
                btn('Cetak kartu', 'utama', () => cetakKartu(nama, list)),
                btn('Tambah / ubah', 'putih', () => tambah(nama)),
                btn('Hapus kelas', 'merah kecil', async () => {
                  if (!confirm(`Hapus ${list.length} siswa kelas ${nama}? Kode mereka tidak bisa dipakai lagi. Nilai di sesi lama tetap tersimpan.`)) return;
                  await api('/siswa/hapus', { method: 'POST', json: { ids: list.map((s) => s.id) } });
                  await muat();
                }),
              ),
              h(
                'div',
                { class: 'daftar-siswa' },
                ...list.map((s) =>
                  h(
                    'div',
                    { class: 'baris-siswa', 'data-absen': String(s.absen) },
                    h('span', { class: 'no' }, String(s.absen)),
                    h('strong', null, s.nama),
                    h('b', { class: 'kode-siswa' }, s.code),
                    btn('Ganti kode', 'kecil', async () => {
                      if (!confirm(`Buat kode baru untuk ${s.nama}? Kartu lamanya tidak berlaku lagi.`)) return;
                      await api(`/siswa/${s.id}/kode`, { method: 'POST' });
                      await muat();
                    }),
                    btn('Hapus', 'kecil merah', async () => {
                      if (!confirm(`Hapus ${s.nama} dari kelas ${nama}?`)) return;
                      await api('/siswa/hapus', { method: 'POST', json: { ids: [s.id] } });
                      await muat();
                    }),
                  ),
                ),
              ),
            );
          })
        : [h('div', { class: 'card col' }, h('h2', null, 'Belum ada siswa'), h('p', { class: 'muted', style: 'margin:0' }, 'Tempel daftar kelas sekali saja. Setiap siswa mendapat satu kode yang dipakai terus di semua permainan.'), btn('Tambah kelas', 'utama', () => tambah()))]),
    );
  }
  render();
  return h('main', null, h('div', { class: 'row' }, h('div', { class: 'grow' }, h('h1', null, 'Siswa'), h('div', { class: 'muted' }, 'Satu siswa, satu kode. Kodenya sama di semua sesi.')), btn('Tambah kelas', 'utama', () => tambah())), isi);
}
