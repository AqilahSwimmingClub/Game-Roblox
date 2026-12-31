/** Game Offline Djawas EduPlay: masuk dengan kode kartu, bermain tanpa internet, baca Buku Catatan, lalu kirim nilai. */
import '../../ekspedisi/src/main/gaya.css';
import './gaya.css';
import { apiUrl } from '../../dashboard/src/lib.ts';
import { WARGA, pembalapSah } from '../../city/src/data/warga.js';
import { SOAL_CONTOH } from '../../racing/src/data/contoh.js';
import { bacaKunci, el, h, ikon, konfeti, rich } from '../../ekspedisi/src/ui.js';
import { bukaKuis } from '../../ekspedisi/src/main/kuis.js';
import { aturBisu, bisu, siapkanSuara, suara } from '../../ekspedisi/src/main/suara.js';
import * as simpan from './simpan.js';
import { bacaTanggal, bukuCatatan, catatJawaban, isiKiriman, lewat, perluKirim, ringkas, satukan, sidik, soalBerikut } from './tugas.js';

const app = el('app');
const GAME = [
  { id: 'lari', nama: 'Lari Rintangan', ket: 'Lompat, merunduk, dan pindah jalur. Jawaban benar memberi nyawa dan kekuatan.', muat: () => import('./game/lari.js') },
  { id: 'benteng', nama: 'Jaga Benteng', ket: 'Pasang menara dan halau monster lumpur. Jawaban benar memberi koin.', muat: () => import('./game/benteng.js') },
  { id: 'labirin', nama: 'Harta Karun Labirin', ket: 'Jelajahi candi, buka gerbang dengan jawaban, temukan peti emas.', muat: () => import('./game/labirin.js') },
];
const TEKS = {
  dapat: 'JAWABANMU TEPAT!',
  pujian: ['Hebat sekali!', 'Luar biasa!', 'Keren, lanjutkan!', 'Kamu makin paham!'],
  semangat: ['Tidak apa-apa. Pembahasannya sudah masuk Buku Catatan.', 'Hampir! Baca dulu pembahasannya, ya.', 'Dari yang salah kita jadi tahu yang benar.'],
  lanjut: 'LANJUT MAIN',
};
let P = null; // profil: { kode, siswa, tugas, contoh? }
let pilihan = null; // id tugas yang sedang dibuka
let karakter = 0;
let main = null; // game yang sedang jalan
const daring = () => navigator.onLine !== false;
const tugasKini = () => P?.tugas.find((t) => t.id === pilihan) ?? P?.tugas[0] ?? null;

// ───────── simpanan ─────────
/** Soal (bisa bergambar) disimpan sekali per tugas; jawabannya disimpan terpisah setiap kali menjawab. */
async function simpanProfil({ soal = false } = {}) {
  if (!P || P.contoh) return true;
  const ya = [await simpan.taruh(`profil:${P.kode}`, { ...P, tugas: P.tugas.map(({ soal: _, ...t }) => t) })];
  if (soal) for (const t of P.tugas) ya.push(await simpan.taruh(`soal:${t.id}`, t.soal));
  return ya.every(Boolean);
}
async function muatProfil(kode) {
  const p = await simpan.ambil(`profil:${kode}`);
  if (!p) return null;
  const tugas = [];
  for (const t of p.tugas) {
    const soal = await simpan.ambil(`soal:${t.id}`);
    if (soal) tugas.push({ ...t, soal });
  }
  return { ...p, tugas };
}

// ───────── server ─────────
class Tolak extends Error {}
async function minta(jalur, isi) {
  const batas = new AbortController();
  const jam = setTimeout(() => batas.abort(), 25_000);
  try {
    const r = await fetch(apiUrl(jalur), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(isi), signal: batas.signal });
    const d = await r.json().catch(() => null);
    if (r.ok && d) return d;
    if (d?.error && r.status < 500) throw Object.assign(new Tolak(d.error), { judul: d.judul, status: r.status });
    throw new Error('server');
  } finally {
    clearTimeout(jam);
  }
}
async function ambilTugas(kode) {
  const d = await minta('/public/refleksi/ambil', { kode });
  const lama = P?.kode === kode ? P : await muatProfil(kode);
  // objek tugas yang sedang dibuka layar atau game diperbarui di tempat, bukan diganti
  P = { kode, siswa: d.siswa, tugas: satukan(lama?.tugas ?? [], d.tugas).map((t) => Object.assign(lama?.tugas.find((x) => x.id === t.id) ?? {}, t)) };
  await simpan.taruh('aktif', kode);
  const aman = await simpanProfil({ soal: true });
  void navigator.storage?.persist?.().catch(() => {});
  return aman;
}
let segarkan = null;
/** Diam-diam mengambil tugas baru dan mengirim yang tertunda setiap kali ada internet. */
const sinkron = () => (segarkan ??= (async () => {
  if (!P || P.contoh || !daring()) return;
  for (const t of P.tugas) if (t.mauKirim && perluKirim(t)) await kirim(t).catch(() => {});
  if (main) return;
  await ambilTugas(P.kode).catch(() => {});
})().finally(() => {
  segarkan = null;
  if (!main && app.querySelector('.beranda') && !app.querySelector('.tirai')) beranda();
}));
async function kirim(t) {
  const cap = sidik(t);
  const r = await minta('/public/refleksi/kirim', isiKiriman(P.kode, t));
  t.kirim = { nilai: r.nilai, benar: r.benar, kirim: r.terkirim, telat: r.telat, sidik: cap };
  t.mauKirim = false;
  await simpanProfil();
  return r;
}
addEventListener('online', () => void sinkron());
addEventListener('offline', () => !main && app.querySelector('.beranda') && !app.querySelector('.tirai') && beranda());
document.addEventListener('visibilitychange', () => (document.hidden ? main?.jeda() : void sinkron()));

// ───────── bagian tampilan ─────────
const tombol = (teks, kelas, klik, atribut = {}) => h('button', { type: 'button', class: `tbl ${kelas}`, onclick: () => (siapkanSuara(), suara.tekan(), klik()), ...atribut }, teks);
function dialog(judul, isi, tombolnya, { kelas = '' } = {}) {
  const t = h('div', { class: 'tirai' }, h('div', { class: `kotak-menu kaca-terang ${kelas}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': judul }, h('h2', null, judul), ...isi, h('footer', null, ...tombolnya(() => t.remove()))));
  app.append(t);
  return t;
}
const muka = (i, kelas = '') => h('span', { class: `wajah ${kelas}`, style: `--x:${(i % 5) * 25}%;--y:${(Math.floor(i / 5) * 100) / 3}%` });
const lencana = (jenis, ...isi) => h('span', { class: `lencana ${jenis}` }, ...isi);

// ───────── masuk ─────────
function masuk({ judulTugas = '', galat = '', kode = '' } = {}) {
  history.replaceState(null, '', location.pathname);
  const isian = h('input', { id: 'kode', class: 'isian-kode', maxlength: 8, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'KODE KARTU', 'aria-label': 'Kode di kartumu', value: kode });
  const pesan = h('p', { class: 'galat', role: 'alert' }, galat);
  const go = h('button', { type: 'submit', class: 'tbl kuning besar' }, 'AMBIL TUGAS');
  const f = h('form', { class: 'kartu-masuk kaca-terang' }, h('h2', null, judulTugas ? `Tugas: ${judulTugas}` : 'Ambil tugasmu'), h('p', null, 'Ketik kode yang ada di kartumu. Cukup sekali saat ada internet, setelah itu semua game bisa dimainkan tanpa internet.'), isian, pesan, go, h('button', { type: 'button', class: 'tautan', onclick: () => contoh() }, 'Coba dengan soal contoh'));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    siapkanSuara();
    const v = isian.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (v.length < 4) return (pesan.textContent = 'Ketik kode di kartumu dulu, ya.');
    go.disabled = true;
    go.textContent = 'Mengambil soal…';
    pesan.textContent = '';
    try {
      const aman = await ambilTugas(v);
      pilihan = null;
      beranda();
      if (!aman) dialog('Penyimpanan HP penuh', [h('p', null, 'Soalnya tidak bisa disimpan di HP ini. Kosongkan sedikit penyimpanan, lalu masuk lagi. Kalau halaman ditutup sekarang, soalnya perlu diambil ulang.')], (tutup) => [tombol('Mengerti', 'kuning', tutup)]);
    } catch (g) {
      const lama = g instanceof Tolak ? null : await muatProfil(v);
      if (lama) return (P = lama), await simpan.taruh('aktif', v), beranda();
      pesan.textContent = g instanceof Tolak ? g.message : daring() ? 'Server belum menjawab. Tunggu sebentar, lalu coba lagi.' : 'Belum ada internet. Untuk mengambil tugas pertama kali, sambungkan internet dulu.';
      if (g.judul) (f.querySelector('h2').textContent = `Tugas: ${g.judul}`), (isian.value = '');
      go.disabled = false;
      go.textContent = 'AMBIL TUGAS';
    }
  });
  app.replaceChildren(h('main', { class: 'layar masuk' }, h('div', { class: 'sampul' }, h('img', { src: `${import.meta.env.BASE_URL}merek/logo.webp`, alt: 'Djawas EduPlay' }), h('h1', null, 'Game Offline'), h('p', null, 'Main sambil belajar di rumah, tanpa kuota internet.')), f));
}
function contoh() {
  siapkanSuara();
  P = { kode: 'CONTOH', contoh: true, siswa: { nama: 'Pemain Contoh', absen: 1, kelas: '' }, tugas: [{ id: 'contoh', judul: 'Soal contoh', mapel: 'Campuran', tenggat: null, soal: SOAL_CONTOH.slice(0, 10).map((s, i) => ({ ...s, no: i + 1 })), jawab: {}, paham: {}, belajar: '', belum: '', ms: 0, skor: {}, kirim: null, mauKirim: false, tutup: false }] };
  pilihan = 'contoh';
  beranda();
  if (dituju) void bermain(dituju);
  dituju = null;
}

// ───────── beranda ─────────
let siapOffline = false;
function statusTugas(t) {
  if (P.contoh) return lencana('abu', 'Latihan, tidak dikirim');
  if (t.mauKirim && perluKirim(t)) return lencana('oranye', 'Menunggu internet untuk mengirim');
  if (perluKirim(t)) return lencana('merah', t.kirim ? 'Ada yang belum dikirim' : 'Nilai belum dikirim');
  if (t.kirim) return lencana('hijau', `Terkirim. Nilaimu ${String(t.kirim.nilai).replace('.', ',')}`);
  return lencana('abu', t.tutup ? 'Sudah ditutup' : 'Belum dikerjakan');
}
/** Kartu katalog membuka satu game: langsung dimainkan bila tugasnya sudah ada di HP ini. */
let dituju = null;
function beranda() {
  main = null;
  el('panggung').hidden = true;
  document.documentElement.classList.remove('bermain');
  const t = tugasKini();
  pilihan = t?.id ?? null;
  const salah = t ? bukuCatatan(t).length : 0;
  const kepala = h('header', { class: 'kepala' },
    h('button', { type: 'button', class: 'saya', 'aria-label': 'Ganti karakter', onclick: pilihKarakter }, muka(karakter)),
    h('div', { class: 'siapa' }, h('b', null, P.siswa.nama), h('small', null, P.contoh ? 'Mode contoh' : `Kelas ${P.siswa.kelas} · Absen ${P.siswa.absen}`)),
    lencana(daring() ? 'hijau' : 'biru', daring() ? 'Ada internet' : 'Tanpa internet'),
    h('button', { type: 'button', class: 'keluar', onclick: gantiAnak }, P.contoh ? 'Masuk' : 'Ganti siswa'));
  const kosong = h('section', { class: 'kartu-tugas kosong' }, h('h2', null, 'Belum ada tugas'), h('p', null, 'Gurumu belum membagikan tugas, atau tugasnya sudah selesai. Kamu tetap boleh bermain dengan soal contoh.'), tombol('Main soal contoh', 'kuning', contoh));
  const isiTugas = () => {
    const r = ringkas(t);
    const banyak = P.tugas.length > 1 ? h('select', { class: 'pilih-tugas', 'aria-label': 'Pilih tugas', onchange: (e) => ((pilihan = e.target.value), beranda()) }, ...P.tugas.map((x) => h('option', { value: x.id, selected: x.id === t.id }, `${x.judul}${x.tutup ? ' (ditutup)' : ''}`))) : h('h2', null, t.judul);
    return h('section', { class: 'kartu-tugas' },
      h('div', { class: 'judul-tugas' }, banyak, statusTugas(t)),
      h('p', { class: 'ket-tugas' }, `${t.mapel} · ${r.total} soal`, t.tenggat ? h('span', { class: lewat(t) ? 'telat' : '' }, ` · ${lewat(t) ? 'Lewat batas' : 'Kumpulkan sebelum'} ${bacaTanggal(t.tenggat)}`) : ''),
      h('div', { class: 'maju', role: 'img', 'aria-label': `${r.terjawab} dari ${r.total} soal terjawab` }, h('i', { class: 'benar', style: `width:${(r.benar / r.total) * 100}%` }), h('i', { class: 'salah', style: `width:${((r.terjawab - r.benar) / r.total) * 100}%` })),
      h('p', { class: 'angka-maju' }, h('b', null, `${r.terjawab}/${r.total}`), ' soal terjawab, ', h('b', null, r.benar), ' benar'),
      h('div', { class: 'aksi-tugas' }, tombol(`Buku Catatan${salah ? ` (${salah})` : ''}`, 'polos', bukaCatatan), P.contoh ? null : tombol('Kirim Nilai', 'hijau', () => bukaKirim(t), { disabled: t.tutup && !perluKirim(t) })));
  };
  const kartu = GAME.map((g) => h('button', { type: 'button', class: 'kartu-game', 'data-game': g.id, disabled: !t, onclick: () => (siapkanSuara(), suara.tekan(), void bermain(g)) },
    h('img', { src: `${import.meta.env.BASE_URL}gambar/${g.id}.webp`, alt: '', width: 640, height: 360 }), h('span', { class: 'teks-game' }, h('b', null, g.nama), h('small', null, g.ket)), t?.skor[g.id] ? h('span', { class: 'rekor' }, ikon('bintang', 15), `Rekor ${t.skor[g.id].toLocaleString('id-ID')}`) : null));
  app.replaceChildren(h('main', { class: 'layar beranda' }, kepala, t ? isiTugas() : kosong, h('section', { class: 'pilih-game', 'aria-label': 'Pilih game' }, ...kartu), h('p', { class: 'kaki', role: 'status' }, siapOffline ? 'Semua game sudah tersimpan di HP ini. Internet boleh dimatikan.' : 'serviceWorker' in navigator ? 'Sedang menyimpan game ke HP. Tunggu sebentar sebelum mematikan internet.' : 'Browser ini belum bisa menyimpan game. Pakai Chrome supaya bisa main tanpa internet.')));
}
function gantiAnak() {
  if (P.contoh) return (P = null), masuk();
  const belum = P.tugas.some(perluKirim);
  dialog('Ganti siswa?', [h('p', null, belum ? `Nilai ${P.siswa.nama} belum dikirim. Jawabannya tetap tersimpan di HP ini; masuk lagi dengan kode yang sama untuk mengirimnya.` : `Jawaban ${P.siswa.nama} tetap tersimpan di HP ini.`)], (tutup) => [tombol('Batal', 'polos', tutup), tombol('Ganti siswa', 'kuning', async () => ((P = null), (pilihan = null), await simpan.hapus('aktif'), masuk()))]);
}
function pilihKarakter() {
  siapkanSuara();
  const t = dialog('Pilih karaktermu', [h('div', { class: 'daftar-wajah' }, ...WARGA.map((w, i) => h('button', { type: 'button', 'aria-label': w.nama, 'aria-pressed': String(i === karakter), onclick: () => (suara.tekan(), (karakter = i), void simpan.taruh('karakter', i), t.remove(), beranda()) }, muka(i), h('small', null, w.nama))))], (tutup) => [tombol('Tutup', 'polos', tutup)], { kelas: 'lebar' });
}

// ───────── Buku Catatan ─────────
const bacaJawab = (s, p) => bacaKunci(s, p).replaceAll('\n', ', ');
function bukaCatatan() {
  const t = tugasKini();
  const isi = bukuCatatan(t);
  const tulis = (kunci, judul, contohnya) => {
    const a = h('textarea', { rows: 3, maxlength: 600, placeholder: contohnya, 'data-catat': kunci });
    a.value = t[kunci];
    a.addEventListener('change', () => ((t[kunci] = a.value.trim()), void simpanProfil()));
    return h('label', { class: 'tulis' }, h('b', null, judul), a);
  };
  const tutup = () => {
    for (const a of app.querySelectorAll('[data-catat]')) t[a.dataset.catat] = a.value.trim();
    void simpanProfil();
    beranda();
  };
  app.replaceChildren(h('main', { class: 'layar buku' },
    h('header', { class: 'kepala' }, tombol('Kembali', 'polos', tutup), h('h1', null, 'Buku Catatan')),
    h('section', { class: 'lembar' }, h('h2', null, t.judul), tulis('belajar', 'Hari ini saya belajar…', 'Contoh: cara menyederhanakan pecahan'), tulis('belum', 'Yang belum saya pahami…', 'Contoh: pecahan yang penyebutnya berbeda')),
    h('section', { class: 'lembar' }, h('h2', null, isi.length ? `${isi.length} soal untuk dipelajari lagi` : 'Belum ada soal yang salah'),
      isi.length ? null : h('p', null, 'Kalau nanti ada jawaban yang belum tepat, pembahasannya masuk ke sini.'),
      ...isi.map(({ soal: s, jawabku, paham }) => h('article', { class: 'catatan' },
        h('div', { class: 'tanya' }, rich(`${s.no}. ${s.teks}`)), s.gambar ? h('img', { class: 'gambar-soal', src: s.gambar, alt: 'Gambar soal' }) : null,
        h('p', { class: 'jawabku' }, 'Jawabanku: ', bacaJawab(s, jawabku)), h('div', { class: 'kunci' }, h('b', null, 'Jawaban yang benar: '), rich(bacaKunci(s, s.kunci))),
        s.pembahasan ? h('div', { class: 'bahas' }, rich(s.pembahasan)) : null, paham ? lencana('hijau', 'Sudah bisa saat diulang') : null)))));
}

// ───────── Kirim Nilai ─────────
function bukaKirim(t) {
  const r = ringkas(t);
  if (!perluKirim(t)) return void dialog(t.kirim ? 'Sudah terkirim' : 'Belum ada jawaban', [h('p', null, t.kirim ? `Nilaimu ${String(t.kirim.nilai).replace('.', ',')}, dikirim ${bacaTanggal(t.kirim.kirim)}.` : 'Mainkan salah satu game dulu supaya ada jawaban yang dikirim.')], (tutup) => [tombol('Tutup', 'kuning', tutup)]);
  const sisa = r.total - r.terjawab;
  dialog('Kirim nilai ke guru?', [
    h('p', null, sisa ? `Masih ada ${sisa} soal yang belum dijawab dan dihitung 0. Kamu boleh mengirim sekarang, lalu mengirim lagi setelah selesai.` : 'Semua soal sudah dijawab.'),
    t.belajar || t.belum ? null : h('p', null, 'Buku Catatanmu masih kosong. Tulis dulu apa yang kamu pelajari hari ini, ya.'),
    lewat(t) && !t.kirim ? h('p', { class: 'telat' }, 'Batas waktunya sudah lewat. Tetap boleh dikirim, tetapi gurumu akan melihat tanda terlambat.') : null,
  ], (tutup) => [t.belajar || t.belum ? tombol('Nanti saja', 'polos', tutup) : tombol('Isi catatan', 'polos', () => (tutup(), bukaCatatan())), tombol('Kirim sekarang', 'hijau', async () => (tutup(), await prosesKirim(t)))]);
}
async function prosesKirim(t) {
  t.mauKirim = true;
  await simpanProfil();
  const tunggu = dialog('Mengirim nilai…', [h('p', null, 'Jangan tutup halaman ini dulu.')], () => []);
  try {
    if (!daring()) throw new Error('offline');
    const r = await kirim(t);
    tunggu.remove();
    beranda();
    suara.juara();
    konfeti(app, 4);
    dialog('Nilai terkirim!', [h('p', { class: 'nilai-besar' }, String(r.nilai).replace('.', ',')), h('p', null, `${r.benar} benar dari ${r.total} soal.${r.dijawab < r.total ? ' Jawab sisanya, lalu kirim lagi.' : ''}`)], (tutup) => [tombol('Tutup', 'kuning', tutup)]);
  } catch (e) {
    tunggu.remove();
    if (e instanceof Tolak) t.mauKirim = false;
    await simpanProfil();
    beranda();
    dialog(e instanceof Tolak ? 'Belum bisa dikirim' : 'Belum ada internet', [h('p', null, e instanceof Tolak ? e.message : 'Jawabanmu aman di HP ini. Nilainya terkirim sendiri begitu halaman ini dibuka saat ada internet.')], (tutup) => [tombol('Mengerti', 'kuning', tutup)]);
  }
}

// ───────── bermain ─────────
/** Popup soal di dalam game. Hasil: { benar, baru, habis }; null bila ditutup lewat "Nanti saja". */
function tanya(t, { wajib = false } = {}) {
  const { soal, latihan } = soalBerikut(t, t.terakhir);
  t.terakhir = soal.id;
  const k = bukaKuis(app, soal, {
    wajib,
    teks: TEKS,
    poin: latihan ? null : soal.poin,
    judul: latihan ? `Latihan ulang, soal ${soal.no}` : `Soal ${soal.no} dari ${t.soal.length}`,
    kirim: async (p) => {
      const benar = catatJawaban(t, soal, p);
      await simpanProfil();
      return { selesai: true, benar, kunci: { k: soal.kunci, b: soal.pembahasan }, ...(latihan ? {} : { tambah: soal.poin }) };
    },
  });
  return k.janji.then((r) => (r ? { benar: r.benar, baru: !latihan, habis: ringkas(t).terjawab === t.soal.length } : null));
}
async function bermain(g) {
  const t = tugasKini();
  if (main || !t) return;
  let G = null;
  let keluar = false;
  let kuis = 0;
  main = { jeda: () => {} };
  history.pushState({ game: g.id }, '');
  document.documentElement.classList.add('bermain');
  el('panggung').hidden = false;
  const hud = h('div', { class: `hud-game ${g.id}` });
  const muat = h('div', { class: 'muat' }, h('img', { src: `${import.meta.env.BASE_URL}gambar/${g.id}.webp`, alt: '' }), h('b', null, g.nama), h('span', null, 'Menyiapkan permainan…'));
  app.replaceChildren(hud, muat);
  const mulai = Date.now();
  let aktif = mulai;
  let lama = 0;
  const catatWaktu = () => ((lama = document.hidden ? 0 : Math.min(60_000, Date.now() - aktif)), (t.ms += lama), (aktif = Date.now()));
  const jam = setInterval(catatWaktu, 15_000);
  const pulang = () => {
    if (keluar) return;
    keluar = true;
    removeEventListener('popstate', pulang);
    clearInterval(jam);
    catatWaktu();
    G?.henti();
    void simpanProfil();
    beranda();
    if (daring()) void sinkron();
  };
  const kembali = () => history.back();
  addEventListener('popstate', pulang);
  const bukaMenu = () => {
    if (!G || kuis || app.querySelector('.tirai')) return;
    G.jeda(true);
    const suaranya = () => h('div', { class: 'segmen' }, ...[['Nyala', false], ['Mati', true]].map(([n, v]) => h('button', { type: 'button', 'aria-pressed': String(bisu === v), onclick: (e) => (aturBisu(v), e.target.parentElement.replaceWith(suaranya())) }, n)));
    dialog('Istirahat dulu', [h('div', { class: 'baris-menu' }, 'Suara', suaranya())], (tutup) => [tombol('Selesai main', 'polos', kembali), tombol('Lanjut main', 'kuning', () => (tutup(), G.jeda(false)))]);
  };
  main = { jeda: bukaMenu };
  const K = {
    kanvas: el('kanvas'),
    hud,
    karakter,
    suara,
    rekor: t.skor[g.id] ?? 0,
    sisaSoal: () => t.soal.length - ringkas(t).terjawab,
    tombolMenu: () => h('button', { type: 'button', class: 'menu kaca', 'aria-label': 'Menu', onclick: () => (siapkanSuara(), bukaMenu()) }, ikon('menu')),
    tanya: async (o) => {
      kuis++;
      try {
        return await tanya(t, o);
      } finally {
        kuis--;
      }
    },
    /** Permainan berakhir: skor dicatat, lalu main lagi atau pulang. */
    selesai({ judul, skor, rincian = [], menang = false }) {
      if (keluar) return;
      const rekor = skor > (t.skor[g.id] ?? 0);
      if (rekor) t.skor[g.id] = Math.round(skor);
      catatWaktu();
      void simpanProfil();
      menang ? suara.juara() : suara.mutiara();
      if (menang || rekor) konfeti(app, 4);
      const r = ringkas(t);
      dialog(judul, [
        h('p', { class: 'nilai-besar' }, Math.round(skor).toLocaleString('id-ID')),
        rekor ? h('p', { class: 'rekor-baru' }, 'Rekor barumu!') : null,
        h('dl', { class: 'rincian' }, ...rincian.flatMap(([a, x]) => [h('dt', null, a), h('dd', null, x)]), h('dt', null, 'Soal terjawab'), h('dd', null, `${r.terjawab} dari ${r.total}`)),
        r.terjawab === r.total && !P.contoh && perluKirim(t) ? h('p', null, 'Semua soal sudah selesai. Kembali ke beranda untuk mengisi Buku Catatan dan mengirim nilai.') : null,
      ], (tutup) => [tombol('Beranda', 'polos', kembali), tombol('Main lagi', 'kuning', async () => (tutup(), G.henti(), (G = null), await jalan()))]);
    },
  };
  const jalan = async () => {
    hud.replaceChildren();
    if (!muat.isConnected) app.append(muat);
    await new Promise((r) => setTimeout(r, 30));
    const m = await g.muat();
    if (keluar) return;
    const baru = await m.mulai(K);
    if (keluar) return baru.henti();
    G = baru;
    muat.remove();
    if (document.hidden) bukaMenu();
  };
  try {
    await jalan();
  } catch (e) {
    console.error('[game]', e);
    if (keluar) return;
    kembali();
    setTimeout(() => dialog('Game belum bisa dibuka', [h('p', null, siapOffline ? 'HP ini tidak bisa menampilkan game 3D. Coba tutup aplikasi lain, lalu buka lagi.' : 'Berkas game belum lengkap tersimpan. Sambungkan internet sebentar, lalu coba lagi.')], (tutup) => [tombol('Mengerti', 'kuning', tutup)]), 200);
  }
}

// ───────── mulai ─────────
async function pasangOffline() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  try {
    await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL });
    await navigator.serviceWorker.ready;
    siapOffline = true;
    const k = app.querySelector('.kaki');
    if (k) k.textContent = 'Semua game sudah tersimpan di HP ini. Internet boleh dimatikan.';
  } catch {
    /* tanpa pekerja layanan game tetap jalan selama ada internet */
  }
}
(async () => {
  void pasangOffline();
  const q = new URLSearchParams(location.search);
  dituju = GAME.find((g) => g.id === q.get('main')) ?? null;
  const kode = (q.get('kode') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  const [aktif, k] = [await simpan.ambil('aktif').catch(() => null), await simpan.ambil('karakter').catch(() => null)];
  if (aktif) P = await muatProfil(aktif).catch(() => null);
  if (kode && kode !== P?.kode) {
    app.replaceChildren(h('main', { class: 'layar masuk' }, h('p', { class: 'memuat', role: 'status' }, 'Mengambil tugas…')));
    try {
      await ambilTugas(kode);
    } catch (e) {
      // kode tugas dari tautan guru: siswa yang sudah pernah masuk di HP ini langsung melihat tugasnya
      if (e.judul && P) await ambilTugas(P.kode).catch(() => {});
      else if (e instanceof Tolak || !P) return masuk(e.judul ? { judulTugas: e.judul } : { kode, galat: e instanceof Tolak ? e.message : 'Belum bisa mengambil tugas. Periksa internetmu, lalu coba lagi.' });
    }
  }
  karakter = pembalapSah(k) ? k : ((P?.siswa.absen ?? 1) * 7) % WARGA.length;
  if (!P) return q.has('contoh') ? contoh() : masuk();
  history.replaceState(null, '', location.pathname);
  beranda();
  if (dituju && tugasKini()) void bermain(dituju);
  dituju = null;
  void sinkron();
})();
