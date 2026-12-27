/** Masuk / daftar guru (kata sandi di-hash bcrypt di server; sesi = cookie httpOnly 12 jam). */
import { h, api, btn, setToken } from '../lib.js';

export function loginView(onDone: () => void): HTMLElement {
  let mode: 'masuk' | 'daftar' = 'masuk';
  const err = h('div', { class: 'err', role: 'alert' });
  const email = h('input', { class: 'in', type: 'text', inputmode: 'email', autocapitalize: 'none', autocomplete: 'username', placeholder: 'nama@sekolah.sch.id' }) as HTMLInputElement;
  // Ingat email saja pada perangkat ini. Kata sandi tetap dikelola Password Manager browser.
  try { email.value = localStorage.getItem('eduverse.guru.lastEmail') ?? ''; } catch { /* penyimpanan tidak tersedia */ }
  const pw = h('input', { class: 'in', type: 'password', autocomplete: 'current-password', placeholder: 'Minimal 8 karakter' }) as HTMLInputElement;
  const name = h('input', { class: 'in', autocomplete: 'name', placeholder: 'mis. Bu Sari' }) as HTMLInputElement;
  const code = h('input', { class: 'in', placeholder: 'Dari admin sekolah (kosongkan untuk guru pertama)' }) as HTMLInputElement;
  const extra = h('div', { class: 'col' }, h('label', { class: 'f' }, 'Nama guru', name), h('label', { class: 'f' }, 'Kode pendaftaran guru', code));
  const title = h('h1', null, 'Masuk Dashboard Guru');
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
    title.textContent = mode === 'masuk' ? 'Masuk Dashboard Guru' : 'Daftar Akun Guru';
    submit.textContent = mode === 'masuk' ? 'Masuk' : 'Daftar & Masuk';
    switcher.textContent = mode === 'masuk' ? 'Belum punya akun? Daftar' : 'Sudah punya akun? Masuk';
    pw.autocomplete = mode === 'masuk' ? 'current-password' : 'new-password';
  };
  switcher.addEventListener('click', (e) => {
    e.preventDefault();
    mode = mode === 'masuk' ? 'daftar' : 'masuk';
    render();
  });
  pw.addEventListener('keydown', (e) => e.key === 'Enter' && submit.click());
  render();
  const eye = h('button', { type: 'button', 'aria-pressed': 'false' }, 'Lihat');
  eye.addEventListener('click', () => {
    const on = pw.type === 'password';
    pw.type = on ? 'text' : 'password';
    eye.textContent = on ? 'Tutup' : 'Lihat';
    eye.setAttribute('aria-pressed', String(on));
  });
  return h(
    'div',
    { class: 'masuk' },
    h('div', { class: 'masuk-logo' }, h('img', { src: `${import.meta.env.BASE_URL}icon.svg`, alt: '' }), h('b', null, 'EDUVERSE'), h('span', null, 'The Learning Adventure')),
    h(
      'div',
      { class: 'masuk-isi' },
      h(
        'div',
        { class: 'kotak' },
        h('div', { class: 'kepala' }, title, h('p', null, 'Kelola soal, sesi permainan, dan hasil belajar kelas Anda.')),
        h('label', { class: 'f' }, 'Username atau email', email),
        h('label', { class: 'f' }, 'Kata sandi', h('span', { class: 'sandi' }, pw, eye)),
        extra,
        err,
        submit,
        switcher,
      ),
    ),
  );
}
