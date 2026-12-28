/** Pengaturan: nama sekolah & batas capaian (admin), ganti password, dan keterangan cadangan data. */
import { h, api, btn, field, input, sandi, setToken, toast } from '../lib.js';
import { me, muatSaya } from '../sesi.js';

const mb = (b: number) => `${(b / 1048576).toLocaleString('id-ID', { maximumFractionDigits: b < 10485760 ? 1 : 0 })} MB`;

/** Pemakaian database online, supaya paket gratis tidak penuh diam-diam. */
function penyimpanan(): HTMLElement {
  const isi = h('div', { class: 'col' }, h('p', { class: 'samar', style: 'margin:0' }, 'Menghitung…'));
  void api<{ total: number; soal: number; hasil: number; jumlahSoal: number; bergambar: number; batas: number }>('/penyimpanan')
    .then((d) => {
      const persen = d.batas ? Math.round((d.total / d.batas) * 100) : 0;
      isi.replaceChildren(
        h('p', { style: 'margin:0', 'data-terpakai': '' }, h('b', null, d.batas ? `${mb(d.total)} terpakai dari ${mb(d.batas)} (${persen}%)` : `${mb(d.total)} terpakai`)),
        ...(d.batas ? [h('progress', { max: '100', value: String(persen), 'aria-label': 'Penyimpanan terpakai', style: 'width:100%' })] : []),
        h('p', { style: 'margin:0' }, `Bank Soal ${mb(d.soal)} untuk ${d.jumlahSoal} soal (${d.bergambar} bergambar). Ujian dan hasilnya ${mb(d.hasil)}.`),
        ...(persen >= 80 ? [h('p', { class: 'err', style: 'margin:0' }, 'Hampir penuh. Unduh Excel hasil ujian lama, lalu hapus ujian dan paket soal yang tidak dipakai.')] : []),
        h('p', { class: 'samar', style: 'margin:0' }, 'Berkas Word dan Excel yang diunggah tidak disimpan, hanya soalnya. Gambar diperkecil otomatis.'),
      );
    })
    .catch(() => isi.replaceChildren(h('p', { class: 'samar', style: 'margin:0' }, 'Pemakaian belum bisa dihitung.')));
  return h('section', { class: 'card col' }, h('h2', null, 'Penyimpanan online'), isi);
}

export function pengaturanView(segarkan: () => void): HTMLElement {
  const s = me();
  const sekolah = input('sekolah', { maxlength: 100, value: s.sekolah, placeholder: 'SD Negeri …' });
  const batas = (['istimewa', 'baik', 'memadai'] as const).map((k) => ({ k, el: input(k, { type: 'number', min: '1', max: '100', inputmode: 'numeric', value: String(s.batas[k]) }) }));
  const { el: kolomLama, i: lama } = sandi('lama', { autocomplete: 'current-password' });
  const { el: kolomBaru, i: baru } = sandi('baru', { autocomplete: 'new-password' });
  return h(
    'main',
    null,
    h('div', { class: 'judul' }, h('h1', null, 'Pengaturan')),
    s.admin
      ? h(
          'section',
          { class: 'card col' },
          h('h2', null, 'Sekolah dan capaian'),
          field('Nama sekolah', sekolah),
          h('p', { style: 'margin:0' }, 'Nilai terendah untuk setiap capaian (skala 0 sampai 100). Di bawah Cukup disebut Kurang.'),
          h('div', { class: 'kisi' }, ...batas.map(({ k, el }) => field({ istimewa: 'Sangat Baik', baik: 'Baik', memadai: 'Cukup' }[k], el))),
          h('div', null, btn('Simpan', 'utama', async () => {
            await api('/pengaturan', { method: 'PUT', json: { sekolah: sekolah.value, batas: Object.fromEntries(batas.map(({ k, el }) => [k, el.value])) } });
            await muatSaya();
            segarkan();
            toast('Pengaturan disimpan.');
          })),
        )
      : null,
    h(
      'section',
      { class: 'card col' },
      h('h2', null, `Ganti password ${s.admin ? 'admin' : 'Anda'}`),
      h('div', { class: 'kisi' }, field('Password lama', kolomLama), field('Password baru', kolomBaru, 'Minimal 8 karakter.')),
      h('div', null, btn('Ganti password', '', async () => {
        const r = await api<{ token: string }>('/auth/password', { method: 'POST', json: { lama: lama.value, baru: baru.value } });
        setToken(r.token);
        lama.value = baru.value = '';
        toast('Password diganti. Perangkat lain harus masuk lagi.');
      })),
    ),
    s.admin ? penyimpanan() : null,
    h('section', { class: 'card col' }, h('h2', null, 'Cadangan data'), h('p', { style: 'margin:0' }, 'Semua soal, siswa, dan hasil tersimpan di server online. Unduh Excel dari ', h('a', { href: '#/arsip' }, 'Arsip Nilai'), ' setiap selesai ujian sebagai cadangan nilai di perangkat Anda.')),
  );
}
