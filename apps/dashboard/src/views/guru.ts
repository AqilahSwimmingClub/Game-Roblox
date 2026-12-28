/** Guru (khusus admin): akun guru dan kelas yang dipegangnya. */
import { h, api, btn, toast, tabel, formDialog, field, input, sandi as kolomSandi } from '../lib.js';

interface Guru {
  id: string;
  name: string;
  username: string;
  classes: string[];
}

function dialogGuru(g: Guru | null, muat: () => Promise<void>) {
  const nama = input('nama', { maxlength: 80, value: g?.name ?? '' });
  const kelas = input('kelas', { maxlength: 300, value: g?.classes.join(', ') ?? '', placeholder: '5A, 5B' });
  const username = input('username', { maxlength: 120, value: g?.username ?? '', autocapitalize: 'none' });
  const { el: kotakSandi, i: sandi } = kolomSandi('password', { maxlength: 100, autocomplete: 'new-password' });
  formDialog(
    g ? 'Ubah akun guru' : 'Tambah guru',
    [
      field('Nama', nama),
      field('Kelas yang dipegang', kelas, 'Pisahkan dengan koma bila lebih dari satu.'),
      h('div', { class: 'kisi' }, field('Username', username), field(g ? 'Password baru' : 'Password', kotakSandi, g ? 'Kosongkan bila tidak diganti.' : 'Minimal 8 karakter.')),
    ],
    'Simpan',
    async () => {
      await api('/guru', { method: 'POST', json: { id: g?.id, name: nama.value, username: username.value, classes: kelas.value.split(',').map((k) => k.trim()).filter(Boolean), ...(sandi.value || !g ? { password: sandi.value } : {}) } });
      toast('Akun guru disimpan.');
      await muat();
    },
  );
}

export async function guruView(): Promise<HTMLElement> {
  const isi = h('section', { class: 'card col' });
  async function muat() {
    const { items } = await api<{ items: Guru[] }>('/guru');
    isi.replaceChildren(
      items.length
        ? tabel(
            ['Nama', 'Username', 'Kelas', ''],
            items.map((g) => ({
              attrs: { 'data-guru': g.name },
              cells: [
                h('strong', null, g.name),
                g.username,
                g.classes.join(', ') || '-',
                h(
                  'div',
                  { class: 'aksi' },
                  btn('Ubah', 'kecil', () => dialogGuru(g, muat)),
                  btn('Hapus', 'kecil merah', async () => {
                    if (!confirm(`Hapus akun ${g.name}? Guru ini tidak dapat masuk lagi. Soal, ujian, siswa, dan nilainya tidak hilang, tetapi berpindah ke admin.`)) return;
                    await api('/guru/hapus', { method: 'POST', json: { id: g.id } });
                    toast('Akun guru dihapus.');
                    await muat();
                  }),
                ),
              ],
            })),
          )
        : h('p', { style: 'margin:0' }, 'Belum ada akun guru. Anda dapat memakai aplikasi ini sendiri sebagai admin, atau tambahkan akun untuk guru lain.'),
    );
  }
  await muat();
  return h(
    'main',
    null,
    h('div', { class: 'judul' }, h('div', null, h('h1', null, 'Guru'), h('p', null, 'Setiap guru hanya melihat siswa di kelasnya, serta soal, ujian, dan nilai buatannya sendiri. Anda sebagai admin melihat semuanya.')), btn('Tambah guru', 'utama', () => dialogGuru(null, muat))),
    isi,
  );
}
