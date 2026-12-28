/** Pengaturan: nama sekolah & batas capaian (admin), ganti password, dan keterangan cadangan data. */
import { h, api, btn, field, input, sandi, setToken, toast } from '../lib.js';
import { me, muatSaya } from '../sesi.js';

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
    h('section', { class: 'card col' }, h('h2', null, 'Cadangan data'), h('p', { style: 'margin:0' }, 'Semua soal, siswa, dan hasil tersimpan di server online. Unduh Excel dari ', h('a', { href: '#/arsip' }, 'Arsip Nilai'), ' setiap selesai ujian sebagai cadangan nilai di perangkat Anda.')),
  );
}
