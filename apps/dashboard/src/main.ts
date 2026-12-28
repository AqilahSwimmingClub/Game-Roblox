/** Dashboard Guru Djawas EduPlay — menu & fungsi seperti aplikasi CBT. Router hash: #/, #/sesi/:id(/hasil|/papan), #/soal(/paket/…), #/peserta, #/arsip, #/guru, #/pengaturan. */
import './style.css';
import { h, api, btn, runLeave, ApiError, setToken } from './lib.js';
import { me, lupakan, muatSaya, sudahMasuk } from './sesi.js';
import { loginView } from './views/auth.js';
import { ujianView } from './views/ujian.js';
import { liveView } from './views/live.js';
import { papanView } from './views/papan.js';
import { hasilView } from './views/hasil.js';
import { pesertaView } from './views/peserta.js';
import { arsipView } from './views/arsip.js';
import { guruView } from './views/guru.js';
import { pengaturanView } from './views/pengaturan.js';
import { questionsView, paketView, paketFromHash } from './views/questions.js';

const app = document.getElementById('app')!;

const MENU = [
  ['#/', 'Ujian', 'ujian'],
  ['#/soal', 'Bank Soal', 'soal'],
  ['#/peserta', 'Peserta', 'peserta'],
  ['#/arsip', 'Arsip Nilai', 'arsip'],
  ['#/guru', 'Guru', 'guru'],
  ['#/pengaturan', 'Pengaturan', 'pengaturan'],
] as const;
const bar = h('header', { class: 'atas' });
const marker = h('span', { class: 'penanda' });
const teacherEl = h('small');

function buildBar() {
  bar.replaceChildren(
    h(
      'div',
      null,
      h('div', { class: 'merek' }, h('img', { src: `${import.meta.env.BASE_URL}merek/ikon-192.png`, alt: '' }), h('div', null, h('strong', null, 'Djawas EduPlay'), teacherEl)),
      btn('Keluar', 'kecil', async () => {
        await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
        setToken('');
        lupakan();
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

function kepala() {
  if (!sudahMasuk()) return;
  const s = me();
  teacherEl.textContent = [s.sekolah, s.admin ? 'Admin' : `${s.name}${s.classes.length ? `, kelas ${s.classes.join(', ')}` : ''}`].filter(Boolean).join(' · ');
  bar.querySelector<HTMLElement>('[data-menu=guru]')!.hidden = !s.admin;
}

function show(active: string, view: HTMLElement) {
  kepala();
  bar.querySelectorAll<HTMLElement>('.menu a').forEach((a) => (a.dataset.menu === active ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  if (bar.isConnected && app.children.length === 2) app.children[1]!.replaceWith(view);
  else app.replaceChildren(bar, view);
  moveMarker();
}

let seq = 0;
async function route() {
  runLeave();
  document.querySelectorAll('.modal').forEach((m) => m.remove()); // tombol Kembali saat dialog masih terbuka
  const my = ++seq;
  const hash = location.hash || '#/';
  if (hash === '#/masuk') {
    lupakan();
    app.replaceChildren(loginView(() => (location.hash = '#/')));
    return;
  }
  if (!sudahMasuk()) {
    try {
      await muatSaya();
    } catch (e) {
      if (my !== seq) return;
      if (e instanceof ApiError && e.status !== 401) {
        app.replaceChildren(h('main', null, h('div', { class: 'card col' }, h('h2', null, 'Belum tersambung'), h('p', { class: 'err' }, e.message), btn('Coba lagi', 'utama', () => location.reload()))));
        return;
      }
      location.hash = '#/masuk';
      return;
    }
    if (my !== seq) return;
  }
  const m = /^#\/sesi\/([0-9a-f-]{36})(\/papan|\/hasil)?$/.exec(hash);
  const active = hash.startsWith('#/soal') ? 'soal' : (MENU.find(([href]) => href === hash)?.[2] ?? 'ujian');
  const buka = (): Promise<HTMLElement> | HTMLElement => {
    if (m) return m[2] === '/papan' ? papanView(m[1]!) : m[2] === '/hasil' ? hasilView(m[1]!) : liveView(m[1]!);
    switch (active) {
      case 'soal': {
        const p = paketFromHash(hash);
        return p ? paketView(p) : questionsView();
      }
      case 'peserta':
        return pesertaView();
      case 'arsip':
        return arsipView();
      case 'guru':
        return me().admin ? guruView() : ujianView();
      case 'pengaturan':
        return pengaturanView(kepala);
      default:
        return ujianView();
    }
  };
  const view = buka();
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
