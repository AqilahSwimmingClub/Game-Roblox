/** Masuk / daftar guru (kata sandi di-hash bcrypt di server; sesi = cookie httpOnly 12 jam). */
import { ikon } from '../ikon.js';
import { h, api, btn, sandi, setToken } from '../lib.js';

export function loginView(onDone: () => void): HTMLElement {
  let mode: 'masuk' | 'daftar' = 'masuk';
  const err = h('div', { class: 'err', role: 'alert' });
  const email = h('input', { class: 'in', type: 'text', inputmode: 'email', autocapitalize: 'none', autocomplete: 'username', placeholder: 'nama@sekolah.sch.id' }) as HTMLInputElement;
  // Ingat email saja pada perangkat ini. Kata sandi tetap dikelola Password Manager browser.
  try { email.value = localStorage.getItem('eduverse.guru.lastEmail') ?? ''; } catch { /* penyimpanan tidak tersedia */ }
  const { el: kolomSandi, i: pw } = sandi('password', { autocomplete: 'current-password', placeholder: 'Minimal 8 karakter' });
  const name = h('input', { class: 'in', autocomplete: 'name', placeholder: 'mis. Bu Sari' }) as HTMLInputElement;
  const code = h('input', { class: 'in', placeholder: 'Dari admin sekolah (kosongkan untuk guru pertama)' }) as HTMLInputElement;
  const extra = h('div', { class: 'col' }, h('label', { class: 'f' }, 'Nama guru', name), h('label', { class: 'f' }, 'Kode pendaftaran guru', code));
  const title = h('h1');
  const tanya = h('span');
  const switcher = h('a', { href: '#' });
  const submit = btn('Masuk', 'utama', async () => {
    err.textContent = '';
    try {
      if (mode === 'daftar') {
        await api('/auth/register', { method: 'POST', json: { email: email.value.trim(), password: pw.value, name: name.value.trim(), registrationCode: code.value.trim() || undefined } });
      }
      const r = await api<{ token: string }>('/auth/login', { method: 'POST', json: { email: email.value.trim(), password: pw.value } });
      setToken(r.token);
      try { localStorage.setItem('eduverse.guru.lastEmail', email.value.trim()); } catch { /* abaikan */ }
      onDone();
    } catch (e) {
      err.textContent = (e as Error).message;
    }
  });
  const render = () => {
    extra.style.display = mode === 'daftar' ? '' : 'none';
    title.textContent = mode === 'masuk' ? 'Selamat datang kembali' : 'Daftar akun guru';
    submit.textContent = mode === 'masuk' ? 'Masuk' : 'Daftar & Masuk';
    switcher.textContent = mode === 'masuk' ? 'Daftar' : 'Masuk di sini';
    tanya.textContent = mode === 'masuk' ? 'Belum punya akun? ' : 'Sudah punya akun? ';
    pw.autocomplete = mode === 'masuk' ? 'current-password' : 'new-password';
  };
  switcher.addEventListener('click', (e) => {
    e.preventDefault();
    mode = mode === 'masuk' ? 'daftar' : 'masuk';
    render();
  });
  pw.addEventListener('keydown', (e) => e.key === 'Enter' && submit.click());
  render();
  const gambar = `${import.meta.env.BASE_URL}tampilan/`;
  kolomSandi.append(ikon('kunci'));
  return h(
    'div',
    { class: 'masuk' },
    h(
      'div',
      { class: 'bingkai' },
      h(
        'div',
        { class: 'pemandangan', style: `background-image:url(${gambar}malam.webp)` },
        h('img', { src: `${gambar}maskot.webp`, alt: '', width: 192, height: 192 }),
        h('div', null, h('strong', null, 'Djawas EduPlay'), h('span', null, 'Bermain sambil Belajar')),
      ),
      h(
        'div',
        { class: 'kotak' },
        h('div', { class: 'kepala' }, title, h('p', null, 'Dashboard guru: soal, ujian, dan nilai kelas Anda.')),
        h('label', { class: 'f' }, 'Username atau email', h('span', { class: 'berikon' }, email, ikon('surat'))),
        h('label', { class: 'f' }, 'Kata sandi', kolomSandi),
        extra,
        err,
        submit,
        h('a', { class: 'btn lain', href: '/' }, 'Buka halaman game'),
        h('p', { class: 'ganti' }, tanya, switcher),
      ),
    ),
  );
}
