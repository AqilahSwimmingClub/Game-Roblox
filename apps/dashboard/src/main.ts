/** Dashboard Guru EDUVERSE — router hash sederhana: #/masuk, #/, #/sesi/baru, #/sesi/:id, #/soal, #/soal/paket/…. */
import './style.css';
import { h, api, btn, runLeave, ApiError, setToken } from './lib.js';
import { loginView } from './views/auth.js';
import { homeView } from './views/home.js';
import { sessionFormView } from './views/sessionForm.js';
import { liveView } from './views/live.js';
import { papanView } from './views/papan.js';
import { siswaView } from './views/siswa.js';
import { questionsView, paketView, paketFromHash } from './views/questions.js';

const app = document.getElementById('app')!;
let me: { name: string; email: string } | null = null;

const MENU = [
  ['#/', 'Beranda', 'home'],
  ['#/sesi/baru', 'Buat Sesi', 'baru'],
  ['#/soal', 'Bank Soal', 'soal'],
  ['#/siswa', 'Siswa', 'siswa'],
] as const;
const bar = h('header', { class: 'atas' });
const marker = h('span', { class: 'penanda' });
const teacherEl = h('small');

function buildBar() {
  bar.replaceChildren(
    h(
      'div',
      null,
      h('div', { class: 'merek' }, h('img', { src: `${import.meta.env.BASE_URL}icon.svg`, alt: '' }), h('div', null, h('strong', null, 'EDUVERSE'), teacherEl)),
      btn('Keluar', 'kecil', async () => {
        await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
        setToken('');
        me = null;
        location.hash = '#/masuk';
      }),
      h('nav', { class: 'menu' }, marker, ...MENU.map(([href, label, key]) => h('a', { href, 'data-menu': key }, label))),
    ),
  );
}
buildBar();

/** Penanda kuning meluncur ke menu yang terpilih (seperti di aplikasi CBT). */
function moveMarker() {
  const a = bar.querySelector<HTMLElement>('.menu [aria-current]');
  marker.style.visibility = a ? '' : 'hidden';
  if (!a || !a.offsetWidth) return;
  marker.style.width = `${a.offsetWidth}px`;
  marker.style.transform = `translate(${a.offsetLeft}px, ${a.offsetTop}px)`;
  if (!marker.classList.contains('siap')) requestAnimationFrame(() => requestAnimationFrame(() => marker.classList.add('siap')));
}
window.addEventListener('resize', () => {
  marker.classList.remove('siap');
  moveMarker();
});
void document.fonts?.ready.then(moveMarker);

function show(active: string, view: HTMLElement) {
  teacherEl.textContent = me ? `Dashboard Guru · ${me.name}` : 'Dashboard Guru';
  bar.querySelectorAll<HTMLElement>('.menu a').forEach((a) => (a.dataset.menu === active ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  if (bar.isConnected && app.children.length === 2) app.children[1]!.replaceWith(view);
  else app.replaceChildren(bar, view);
  moveMarker();
}

let seq = 0;
async function route() {
  runLeave();
  const my = ++seq;
  const hash = location.hash || '#/';
  if (hash === '#/masuk') {
    app.replaceChildren(loginView(() => (location.hash = '#/')));
    return;
  }
  if (!me) {
    try {
      const r = await api<{ teacher: { name: string; email: string } } | { name: string; email: string }>('/auth/me');
      me = 'teacher' in r ? r.teacher : r;
    } catch {
      location.hash = '#/masuk';
      return;
    }
  }
  let active = 'home';
  let view: Promise<HTMLElement> | HTMLElement;
  const m = /^#\/sesi\/([0-9a-f-]{36})(\/papan)?$/.exec(hash);
  if (hash === '#/sesi/baru') {
    active = 'baru';
    view = sessionFormView();
  } else if (m) {
    active = '';
    view = m[2] ? papanView(m[1]!) : liveView(m[1]!);
  } else if (hash.startsWith('#/soal')) {
    active = 'soal';
    const p = paketFromHash(hash);
    view = p ? paketView(p) : questionsView();
  } else if (hash === '#/siswa') {
    active = 'siswa';
    view = siswaView();
  } else view = homeView();
  show(active, h('main', null, h('p', { class: 'muted' }, 'Memuat…')));
  try {
    const el = await view;
    if (my !== seq) return;
    show(active, el);
    scrollTo(0, 0);
  } catch (e) {
    if (my !== seq) return;
    if (e instanceof ApiError && e.status === 401) return;
    show(active, h('main', null, h('div', { class: 'card' }, h('h2', null, 'Gagal memuat'), h('p', { class: 'err' }, (e as Error).message))));
  }
}

window.addEventListener('hashchange', () => void route());
void route();

// Jadikan Dashboard Guru dapat dipasang ke layar utama; tidak cache data siswa atau token.
if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/guru/sw.js', { scope: '/guru/' }).catch(() => undefined);
  }, { once: true });
}
