/** Halaman depan Djawas EduPlay: banner, rekomendasi, daftar game, dan satu kotak kode yang membuka game pilihan guru. */
import { gameOffline, gameTablet } from '@eduverse/shared';
import { SERVER_URL } from './net/server.js';

/** Game baru: tambah satu baris di sini dan gambar 960×540 di public/katalog/. pusat = letak tokoh dari kiri gambar, dalam persen. */
interface Game { id: string; url: string; nama: string; offline?: true; jenis: 'petualangan' | 'kendaraan'; ket: string; isi: string; gambar: string; banner?: string; pusat: number; warna: string }
const GAME: Game[] = [
  { id: 'city', url: '/city/', nama: 'Djawas City Explorer', jenis: 'kendaraan', ket: 'Kota terbuka penuh misi', isi: 'Jelajahi kota dengan jalan kaki, sepeda, motor, mobil, helikopter, dan jetpack. Selesaikan misinya, jawab soalnya, dan kumpulkan Uang Kota.', gambar: 'city.webp?v=2', banner: 'city-banner.webp', pusat: 26, warna: '#ffb02e' },
  { id: 'racing', url: '/racing/', nama: 'Djawas Racing', jenis: 'kendaraan', ket: 'Balapan kart di 16 arena', isi: 'Balapan kart di 16 arena. Jawab soal dengan benar untuk mendapat item, lalu rebut podium juara.', gambar: 'racing.webp', pusat: 58, warna: '#ff7a3d' },
  { id: 'tata-surya', url: '/tata-surya/', nama: 'Jelajah Tata Surya', jenis: 'petualangan', ket: 'Terbang ke planet lain', isi: 'Naik roket ke Bulan, Mars, Jupiter, dan Saturnus. Jelajahi permukaannya dan jawab soal di setiap perjalanan.', gambar: 'tata-surya.webp', pusat: 50, warna: '#a992ff' },
  { id: 'ekspedisi', url: '/ekspedisi/', nama: 'Ekspedisi Pulau', jenis: 'petualangan', ket: 'Berburu artefak di pulau', isi: 'Berburu artefak di pulau yang penuh hewan, cuaca, dan rahasia bawah laut. Bisa sendiri atau bersama tim.', gambar: 'ekspedisi.webp', pusat: 50, warna: '#2fbf71' },
  { id: 'eduverse', url: '/eduverse', nama: 'EDUVERSE', jenis: 'petualangan', ket: 'Empat dunia jadi satu', isi: 'Jelajahi empat dunia yang menyatu: kota, hutan, laut, dan luar angkasa. Temukan misi di setiap sudutnya.', gambar: 'eduverse.webp', pusat: 50, warna: '#3ba7ff' },
  { id: 'lari', url: '/refleksi/?main=lari', nama: 'Lari Rintangan', offline: true, jenis: 'petualangan', ket: 'Lari, lompat, dan merunduk', isi: 'Berlari melewati desa, pantai, kota, dan gunung salju. Jawab soal di gerbang untuk mendapat nyawa dan kekuatan.', gambar: 'lari.webp', pusat: 50, warna: '#7ee0a2' },
  { id: 'benteng', url: '/refleksi/?main=benteng', nama: 'Jaga Benteng', offline: true, jenis: 'petualangan', ket: 'Pasang menara, halau monster', isi: 'Susun menara di pinggir jalan dan halau monster lumpur. Jawaban yang benar memberi koin untuk menara baru.', gambar: 'benteng.webp', pusat: 42, warna: '#7ee0a2' },
  { id: 'labirin', url: '/refleksi/?main=labirin', nama: 'Harta Karun Labirin', offline: true, jenis: 'petualangan', ket: 'Cari peti emas di dalam candi', isi: 'Susuri lorong candi, buka gerbang dengan jawabanmu, dan temukan peti emas di ujung labirin.', gambar: 'labirin.webp', pusat: 60, warna: '#7ee0a2' },
];
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const ikon = (n: string) => `<svg aria-hidden="true"><use href="#${n}" /></svg>`;
const gbr = (g: Game, muat = 'lazy') => `<img src="/katalog/${g.gambar}" alt="" width="960" height="540" loading="${muat}" style="--pusat:${g.pusat}%" />`;

// riwayat dan favorit hanya tersimpan di HP ini
const ingat = (kunci: string): string[] => {
  try {
    const d: unknown = JSON.parse(localStorage.getItem(kunci) ?? '[]');
    return Array.isArray(d) ? d.filter((x) => GAME.some((g) => g.id === x)) : [];
  } catch {
    return [];
  }
};
const simpan = (kunci: string, isi: string[]) => {
  try {
    localStorage.setItem(kunci, JSON.stringify(isi));
  } catch { /* penyimpanan dimatikan: katalog tetap jalan */ }
};
const FAVORIT = 'eduplay.favorit';
const TERAKHIR = 'eduplay.terakhir';
const dimainkan = (id: string) => GAME.some((g) => g.id === id) && simpan(TERAKHIR, [id, ...ingat(TERAKHIR).filter((x) => x !== id)].slice(0, 3));
const ambil = (id: string) => GAME.find((g) => g.id === id)!;

let favorit = ingat(FAVORIT);
let saring = 'semua';
let tampil = GAME[0]!;

const SARINGAN = [['semua', 'Semua'], ['offline', 'Offline'], ['petualangan', 'Petualangan'], ['kendaraan', 'Kendaraan'], ['favorit', 'Favorit']] as const;
const lolos = (g: Game) => saring === 'semua' || (saring === 'offline' && !!g.offline) || (saring === 'favorit' ? favorit.includes(g.id) : g.jenis === saring);
const tombolHati = (g: Game) => `<button type="button" class="hati" data-suka="${g.id}" aria-pressed="${favorit.includes(g.id)}" aria-label="Favoritkan ${g.nama}">${ikon('hati')}</button>`;

/** Banner: satu lembar per game yang digeser dengan jari; titik dan kartu rekomendasi menggeser ke lembar yang sama. */
$('.banner').innerHTML = `<div class="geser">${GAME.map((g, i) => `<article class="lembar" data-lembar="${g.id}" aria-label="${g.nama}" style="--warna:${g.warna}">
    <img src="/katalog/${g.banner ?? g.gambar}" alt="" width="960" height="540" draggable="false" style="--pusat:${g.banner ? 78 : g.pusat}%" />
    <div class="teks">
      ${g.offline ? '<span class="lencana">Game Offline</span>' : i === 0 ? '<span class="lencana">Terbaru</span>' : ''}
      <strong>${g.nama}</strong><b>${g.ket}</b><p>${g.isi}</p>
      <div class="aksi"><a class="main" href="${g.url}" data-main="${g.id}">${ikon('putar')}Mainkan</a>${tombolHati(g)}</div>
    </div>
  </article>`).join('')}</div>
  <div class="titik" role="group" aria-label="Ganti game pilihan">${GAME.map((x) => `<button type="button" data-tampil="${x.id}" aria-label="Lihat ${x.nama}"></button>`).join('')}</div>`;
const geser = $('.geser');
const gerakPelan = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth') as ScrollBehavior;
const tandaiTitik = (g: Game) => document.querySelectorAll<HTMLElement>('.titik button').forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.tampil === g.id)));
function gambarBanner() {
  tandaiTitik(tampil);
  document.querySelectorAll<HTMLElement>('.lembar').forEach((l) => {
    const kini = l.dataset.lembar === tampil.id;
    l.toggleAttribute('data-kini', kini);
    l.inert = !kini; // tombol di lembar yang tidak terlihat tidak ikut terpilih lewat papan ketik
  });
  document.querySelectorAll<HTMLElement>('.banner .hati').forEach((t) => t.setAttribute('aria-pressed', String(favorit.includes(t.dataset.suka!))));
}
let otomatis = false; // sedang digeser oleh tombol, bukan oleh jari
let jedaGeser = 0;
function keLembar(cara: ScrollBehavior) {
  const kiri = GAME.indexOf(tampil) * geser.clientWidth;
  if (Math.abs(geser.scrollLeft - kiri) < 1) return;
  otomatis = true;
  geser.scrollTo({ left: kiri, behavior: cara });
}
const lembarTerlihat = () => GAME[Math.min(GAME.length - 1, Math.max(0, Math.round(geser.scrollLeft / Math.max(1, geser.clientWidth))))]!;
geser.addEventListener('scroll', () => {
  if (!otomatis) tandaiTitik(lembarTerlihat());
  clearTimeout(jedaGeser);
  jedaGeser = window.setTimeout(() => {
    otomatis = false;
    const g = lembarTerlihat();
    if (g === tampil) return tandaiTitik(g);
    tampil = g;
    gambarBanner();
    gambarSamping();
  }, 140);
}, { passive: true });
geser.addEventListener('pointerdown', () => (otomatis = false));
new ResizeObserver(() => keLembar('instant')).observe(geser); // layar diputar: tetap di game yang sama

function gambarDaftar() {
  $('.tab').innerHTML = SARINGAN.map(([id, nama]) => `<button type="button" data-saring="${id}" aria-pressed="${saring === id}">${nama}</button>`).join('');
  const kelompok = [
    { nama: 'Game Offline', ket: 'Untuk tugas rumah dan refleksi. Setelah tersimpan di HP, tidak perlu internet.', isi: GAME.filter((g) => g.offline && lolos(g)) },
    { nama: 'Game Online', ket: 'Untuk ujian dan bermain bersama di kelas. Perlu internet.', isi: GAME.filter((g) => !g.offline && lolos(g)) },
  ].filter((k) => k.isi.length);
  const kartu = (g: Game) => `<div class="game"><a href="${g.url}" data-main="${g.id}">${gbr(g, 'eager')}<span class="nama"><strong>${g.nama}</strong><span>${g.ket}</span></span></a>${tombolHati(g)}</div>`;
  $('.daftar').innerHTML = kelompok.map((k) => `<section class="kelompok${k.isi[0]!.offline ? ' offline' : ''}"><h3>${k.nama}<small>${k.ket}</small></h3><div class="kisi">${k.isi.map(kartu).join('')}</div></section>`).join('') || '<p class="kosong">Belum ada favorit. Tekan tanda hati di gambar game yang kamu suka.</p>';
}
function gambarSamping() {
  const akhir = ingat(TERAKHIR);
  // yang belum pernah dimainkan didahulukan
  const rek = [...GAME.filter((g) => !akhir.includes(g.id)), ...akhir.map(ambil).reverse()].filter((g) => g !== tampil).slice(0, 3);
  $('.rekomendasi .isi').innerHTML = rek.map((g) => `<button type="button" data-tampil="${g.id}" aria-label="Lihat ${g.nama}">${gbr(g)}<span>${g.nama}</span></button>`).join('');
  $('.terakhir .isi').innerHTML = akhir.map(ambil).map((g) => `<a href="${g.url}" data-main="${g.id}" aria-label="Main lagi: ${g.nama}">${gbr(g)}<span><b>${g.nama}</b>Main lagi</span>${ikon('putar')}</a>`).join('') || '<p>Game yang kamu mainkan akan muncul di sini.</p>';
}
const gambarSemua = () => (gambarBanner(), gambarDaftar(), gambarSamping());
gambarSemua();

document.addEventListener('click', (e) => {
  const t = (e.target as Element).closest<HTMLElement>('[data-main],[data-suka],[data-tampil],[data-saring],[data-ke]');
  if (!t) return;
  const { main, suka, tampil: lihat, saring: s, ke } = t.dataset;
  if (main) return void dimainkan(main);
  if (suka) {
    favorit = favorit.includes(suka) ? favorit.filter((x) => x !== suka) : [...favorit, suka];
    simpan(FAVORIT, favorit);
  }
  if (lihat) tampil = ambil(lihat);
  if (s) saring = s;
  if (ke === 'kode') return input.focus();
  if (ke) saring = ke === 'favorit' ? 'favorit' : 'semua';
  if (ke === 'rumah') tampil = GAME[0]!;
  const kunci = suka ? `${t.closest('.banner') ? '.banner [data-kini]' : '.daftar'} [data-suka="${suka}"]` : lihat ? `.banner [data-tampil="${lihat}"]` : s ? `[data-saring="${s}"]` : '';
  gambarSemua();
  if (lihat || ke === 'rumah') keLembar(gerakPelan());
  // tombol yang ditekan digambar ulang; fokusnya dikembalikan untuk pengguna papan ketik
  if (kunci) document.querySelector<HTMLElement>(kunci)?.focus({ preventScroll: true });
  const atas = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  if (ke === 'rumah' || (lihat && !t.closest('.banner'))) scrollTo({ top: 0, behavior: atas });
  if (ke === 'favorit') $('main').scrollIntoView({ behavior: atas, block: 'nearest' });
});

const form = document.querySelector<HTMLFormElement>('#masuk')!;
const input = document.querySelector<HTMLInputElement>('#kode')!;
const pesan = document.querySelector<HTMLElement>('#pesan')!;
const tombol = form.querySelector('button')!;

input.addEventListener('input', () => {
  input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  pesan.textContent = '';
});
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const kode = input.value;
  if (kode.length < 4) {
    pesan.textContent = 'Ketik kode di kartumu atau kode dari guru.';
    return input.focus();
  }
  tombol.disabled = true;
  pesan.textContent = 'Mencari permainanmu…';
  let game = 'eduverse';
  try {
    const r = await fetch(`${SERVER_URL}/api/public/masuk/${kode}`, { signal: AbortSignal.timeout(10_000) });
    const d = (await r.json()) as { game?: string; error?: string };
    if (!r.ok) {
      tombol.disabled = false;
      pesan.textContent = d.error ?? 'Kode tidak ditemukan. Periksa lagi kodenya.';
      return;
    }
    game = d.game ?? game;
  } catch {
    tombol.disabled = false;
    pesan.textContent = 'Internet terputus. Periksa Wi-Fi, lalu tekan Masuk lagi.';
    return;
  }
  dimainkan(game);
  location.href = gameTablet(game) || gameOffline(game) ? `/${game}/?kode=${kode}` : `/?kode=${kode}`;
});
// kembali dari game lewat tombol Kembali peramban
addEventListener('pageshow', () => {
  tombol.disabled = false;
  pesan.textContent = '';
  gambarSamping();
});
