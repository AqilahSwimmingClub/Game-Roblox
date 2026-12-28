/** Dashboard Guru Djawas EduPlay — menu & fungsi seperti aplikasi CBT. Router hash: #/, #/sesi/:id(/hasil|/papan), #/soal(/paket/…), #/peserta, #/arsip, #/guru, #/pengaturan. */
import './style.css';
import { h, api, btn, runLeave, ApiError, setToken, getToken, siapkan, pantauPerubahan, lupakanData, setGambarUlang } from './lib.js';
import { ikon } from './ikon.js';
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
import { questionsView, titipCari, paketView, paketFromHash, paketQuery } from './views/questions.js';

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
const namaEl = h('strong');
const gambar = (nama: string) => `${import.meta.env.BASE_URL}tampilan/${nama}`;

function buildBar() {
  const keluar = btn('Keluar', 'keluar', async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    setToken('');
    lupakan();
    location.hash = '#/masuk';
  });
  keluar.prepend(ikon('keluar'));
  const kata = h('input', { type: 'search', placeholder: 'Cari di bank soal…', 'aria-label': 'Cari di bank soal', enterkeyhint: 'search' });
  const cari = h('form', { class: 'cari', role: 'search' }, ikon('cari'), kata);
  cari.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!kata.value.trim()) return;
    titipCari(kata.value.trim());
    kata.value = '';
    kata.blur();
    location.hash = '#/soal';
  });
  bar.replaceChildren(
    h(
      'aside',
      { class: 'sisi' },
      h('img', { class: 'lambang', src: gambar('maskot.webp'), alt: 'Djawas EduPlay', width: 192, height: 192 }),
      h('nav', { class: 'menu', 'aria-label': 'Menu utama' }, marker, ...MENU.map(([href, label, key]) => h('a', { href, 'data-menu': key }, ikon(key), label))),
      keluar,
    ),
    h('div', { class: 'puncak' }, cari, h('div', { class: 'saya' }, h('div', null, namaEl, teacherEl), h('img', { src: `${import.meta.env.BASE_URL}merek/ikon-64.png`, alt: '', width: 64, height: 64 }))),
  );
}
buildBar();

/** Penanda meluncur ke menu yang terpilih: tegak di layar lebar, mendatar di HP. */
function moveMarker() {
  const a = bar.querySelector<HTMLElement>('.menu [aria-current]');
  marker.style.visibility = a ? '' : 'hidden';
  if (!a || !a.offsetWidth) return;
  marker.style.width = `${a.offsetWidth}px`;
  marker.style.height = `${a.offsetHeight}px`;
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
  namaEl.textContent = `Halo, ${s.name}`;
  teacherEl.textContent = [s.sekolah, s.admin ? 'Admin' : `${s.name}${s.classes.length ? `, kelas ${s.classes.join(', ')}` : ''}`].filter(Boolean).join(' · ');
  bar.querySelector<HTMLElement>('[data-menu=guru]')!.hidden = !s.admin;
}

function show(active: string, view: HTMLElement) {
  kepala();
  bar.dataset.halaman = active;
  bar.querySelectorAll<HTMLElement>('.menu a').forEach((a) => (a.dataset.menu === active ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  if (bar.isConnected && app.children.length === 2) app.children[1]!.replaceWith(view);
  else app.replaceChildren(bar, view);
  moveMarker();
}

/** Data utama setiap halaman, supaya bisa dimuat lebih dulu. */
function dataHalaman(hash: string): string[] {
  const p = paketFromHash(hash);
  if (p) return ['/questions/paket', paketQuery(p, 1, 100)].map((x) => (p.owner && !x.includes('pemilik=') ? `${x}${x.includes('?') ? '&' : '?'}pemilik=${p.owner}` : x));
  const hasil = /^#\/sesi\/([0-9a-f-]{36})\/hasil$/.exec(hash);
  if (hasil) return [`/sessions/${hasil[1]}/hasil`];
  return { '#/': ['/sessions'], '#/soal': ['/questions/paket'], '#/peserta': ['/siswa'], '#/arsip': ['/arsip'], '#/guru': ['/guru'] }[hash] ?? [];
}
const siapkanHalaman = (hash: string) => dataHalaman(hash).forEach(siapkan);
// jari menyentuh (atau kursor menunjuk) tautan → datanya sudah berangkat sebelum halamannya dibuka
for (const ev of ['pointerdown', 'pointerover'])
  document.addEventListener(ev, (e) => {
    const a = (e.target as Element).closest?.('a[href^="#/"]');
    if (a) siapkanHalaman(a.getAttribute('href')!);
  }, { passive: true });
let nantiSiap = 0;
/** Setelah satu halaman tampil, menu lainnya disiapkan di belakang layar. */
function siapkanMenu() {
  clearTimeout(nantiSiap);
  nantiSiap = window.setTimeout(() => {
    if (sudahMasuk()) for (const [href, , key] of MENU) if (key !== 'guru' || me().admin) siapkanHalaman(href);
  }, 400);
}

let seq = 0;
/** Data yang sedang tampil berubah di server: gambar ulang, tetapi tunggu bila guru sedang mengisi sesuatu. */
let ulang = 0;
pantauPerubahan((path) => {
  const my = seq;
  const hash = location.hash || '#/';
  if (!dataHalaman(hash).some((x) => path === x)) return;
  clearInterval(ulang);
  const coba = () => {
    if (my !== seq) return void clearInterval(ulang);
    const sibuk = document.querySelector('.modal') || document.activeElement?.matches('main input, main select, main textarea') || [...document.querySelectorAll<HTMLInputElement>('main input[type=search]')].some((x) => x.value);
    if (sibuk) return;
    clearInterval(ulang);
    void route(true);
  };
  ulang = window.setInterval(coba, 1000);
  coba();
});
// kembali dengan tombol Back dari halaman game: data di memori bisa sudah lama
window.addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  lupakanData();
  void route(true);
});

async function route(segarkan = false) {
  const posisi = segarkan ? scrollY : 0;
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
    if (getToken()) siapkanHalaman(hash); // berangkat bersamaan dengan pemeriksaan akun, tidak bergiliran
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
  bar.querySelectorAll<HTMLElement>('.menu a').forEach((a) => (a.dataset.menu === active ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  moveMarker();
  // yang sudah tersimpan tampil seketika; tulisan "Memuat…" hanya muncul bila memang harus menunggu server
  const tunggu = segarkan ? 0 : window.setTimeout(() => my === seq && show(active, h('main', null, h('p', { class: 'muted' }, 'Memuat…'))), 80);
  setGambarUlang(segarkan);
  try {
    const el = await Promise.resolve(buka()).finally(() => (clearTimeout(tunggu), setGambarUlang(false)));
    if (my !== seq) return;
    show(active, el);
    scrollTo(0, posisi);
    siapkanMenu();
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
