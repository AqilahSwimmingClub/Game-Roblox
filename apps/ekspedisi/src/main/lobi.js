/** Lobi siswa yang dipakai semua game Djawas EduPlay berbasis Firebase: kode kartu / kode kelas, pilih tim, dan coba sendiri. */
import { SERVER_URL } from '../../../dashboard/src/server.ts';
import { TIM, bersihKode, bersihNama } from '../aturan.js';
import { AWALAN } from '../data/nama.js';
import { Sesi, bukaToko, firebaseTerisi } from '../data/sesi.js';
import { el, h } from '../ui.js';
import { siapkanSuara } from './suara.js';

const app = el('app');
const params = new URLSearchParams(location.search);
/** Halaman tiap game; id-nya sama dengan yang disimpan server. */
const ALAMAT_GAME = { eduverse: '/', ekspedisi: '/ekspedisi/', 'tata-surya': '/tata-surya/', racing: '/racing/', city: '/city/' };
export const ingat = {
  baca(k, d = null) {
    try {
      return JSON.parse(localStorage.getItem(`${AWALAN}.${k}`)) ?? d;
    } catch {
      return d;
    }
  },
  tulis(k, v) {
    try {
      localStorage.setItem(`${AWALAN}.${k}`, JSON.stringify(v));
    } catch {
      /* mode privat */
    }
  },
};
/** { nama, judul: [baris 1, baris 2], ajakan, contoh() → { soal, KelasSimulasi }, coba() → pengaturan sesi demo atau null bila batal (boleh tidak ada), masuk(toko, kode, siapa, opsi) } */
let G;

/** Tampilkan lobi; bila halaman termuat ulang di tengah permainan, langsung kembali ke ruang terakhir. */
export async function mulaiLobi(game) {
  G = game;
  addEventListener('pointerdown', siapkanSuara, { once: true });
  const pesan = sessionStorage.getItem(`${AWALAN}.pesan`) ?? '';
  sessionStorage.removeItem(`${AWALAN}.pesan`);
  lobi(pesan);
  const r = JSON.parse(sessionStorage.getItem(`${AWALAN}.ruang`) ?? 'null');
  if (!r) return;
  try {
    const t = r.sendiri ? await bukaToko({ demo: true }) : await tokoSiswa();
    const m = await new Sesi(t, r.kode).meta();
    if (m && m.status !== 'selesai') await G.masuk(t, r.kode, r.siapa, { sendiri: r.sendiri });
    else lupakanRuang();
  } catch (e) {
    console.error(e);
  }
}
export const ingatRuang = (sesi, siapa, sendiri) => sessionStorage.setItem(`${AWALAN}.ruang`, JSON.stringify({ kode: sesi.kode, siapa, sendiri }));
export const lupakanRuang = () => sessionStorage.removeItem(`${AWALAN}.ruang`);
/** Muat ulang halaman supaya dunia bersih; pesan ditampilkan di lobi. */
export function keLobi(pesan = '') {
  lupakanRuang();
  sessionStorage.setItem(`${AWALAN}.pesan`, pesan);
  location.href = location.pathname + (params.has('demo') ? '?demo' : '');
}

function pesanGalat(e) {
  if (/network|auth\/|failed to fetch/i.test(`${e?.code} ${e?.message}`)) return 'Belum bisa tersambung ke Firebase. Periksa internet dan pengaturan Firebase.';
  if (/permission[_ -]?denied/i.test(`${e?.code} ${e?.message}`)) return 'Ditolak oleh database. Minta guru memeriksa aturan Firebase-nya.';
  return e?.message ?? 'Terjadi kesalahan.';
}

/** Layar masuk. `pesan` = kabar dari permainan sebelumnya. */
export function lobi(pesan = '') {
  const lama = ingat.baca('siswa', {});
  const kode = h('input', { id: 'kode', class: 'isian kode', maxlength: 6, autocomplete: 'off', autocapitalize: 'characters', placeholder: 'ABC234', value: bersihKode(params.get('kode') ?? '') });
  const nama = h('input', { id: 'nama', class: 'isian', maxlength: 40, autocomplete: 'off', placeholder: 'Nama lengkap', value: lama.nama ?? '' });
  const absen = h('input', { id: 'absen', class: 'isian', type: 'number', inputmode: 'numeric', min: 1, max: 99, placeholder: 'No.', value: lama.absen ?? '' });
  const galat = h('p', { class: 'galat', role: 'alert' }, pesan);
  const masuk = h('button', { type: 'submit', class: 'tbl kuning besar' }, 'MASUK');
  const pilihTim = h('div', { class: 'pilih-tim', hidden: true, role: 'radiogroup', 'aria-label': 'Pilih tim' });
  let tim = null;
  let meta = null;
  const demo = params.has('demo') || !firebaseTerisi();
  // baru muncul bila kodenya kode kelas; kode kartu langsung mengisi nama dan nomor absen
  const isian = h('div', { class: 'dua', hidden: true }, h('label', null, 'Nama', nama), h('label', null, 'Absen', absen));
  const sapa = h('div', { class: 'sapa', hidden: true, role: 'status' });
  let ruang = ''; // kode ruang Firebase; berbeda dari yang diketik bila siswa memakai kode pribadi
  let milikku = null; // nama & absen dari kode pribadi
  let urutan = 0;
  const form = h(
    'form',
    { class: 'lobi kaca', novalidate: true },
    h('label', null, 'Kode dari guru atau kartumu', kode),
    isian,
    sapa,
    pilihTim,
    galat,
    masuk,
  );
  // halaman ini milik siswa: tanpa jalan ke Dashboard Guru; yang datang membawa kode langsung melihat tombol MASUK saja
  const aksiLobi = params.has('kode') ? [] : [h('div', { class: 'aksi-lobi' }, h('button', { type: 'button', class: 'tbl hijau', id: 'coba', onclick: () => cobaSendiri(galat) }, 'Coba sendiri (demo)'), params.has('demo') ? h('a', { class: 'tbl polos', href: `${import.meta.env.BASE_URL}guru.html?demo` }, 'Buka ruang (demo)') : null)];
  const layar = h(
    'div',
    { class: 'layar-lobi' },
    h('div', { class: 'judul-game' }, h('img', { class: 'merek-lobi', src: `${import.meta.env.BASE_URL}merek/logo.webp`, alt: 'Djawas EduPlay', width: 614, height: 895 }), h('div', null, h('h1', null, G.judul[0], h('br'), G.judul[1]), h('p', null, G.ajakan), ...aksiLobi)),
    form,
  );
  if (demo) form.prepend(h('p', { class: 'ket-demo' }, 'Mode Demo: kode ruang hanya berlaku di perangkat ini.'));
  app.replaceChildren(layar, putarHP());

  const lihatRuang = async () => {
    kode.value = bersihKode(kode.value);
    const ini = ++urutan;
    meta = null;
    ruang = kode.value;
    milikku = null;
    isian.hidden = true;
    sapa.hidden = true;
    galat.textContent = '';
    pilihTim.hidden = true;
    if (kode.value.length !== 6) return;
    sapa.replaceChildren('Mencari namamu…');
    sapa.hidden = false;
    try {
      const r = demo ? null : await tanyaServer(kode.value);
      if (ini !== urutan) return;
      if (r?.game && r.game !== AWALAN && ALAMAT_GAME[r.game]) return void (location.href = `${ALAMAT_GAME[r.game]}?kode=${kode.value}`); // kartu untuk game lain
      if (r?.kode) ruang = r.kode;
      if (r?.absen) {
        milikku = { nama: bersihNama(r.nama), absen: r.absen };
        sapa.replaceChildren(h('span', null, h('small', null, 'Nama'), h('b', null, r.nama)), h('span', null, h('small', null, 'Nomor absen'), h('b', null, String(r.absen))));
      } else sapa.hidden = true;
      const m = r?.error && r.status === 403 ? null : await new Sesi(await tokoSiswa(), ruang).meta();
      if (ini !== urutan) return;
      meta = m;
      isian.hidden = !meta || !!milikku;
      if (meta?.mode === 'kelompok') {
        tim = meta.tim.includes(tim) ? tim : null;
        pilihTim.replaceChildren(...meta.tim.map((id) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(id === tim), style: `--tim:${TIM[id].warna}`, onclick: (e) => ((tim = id), pilihTim.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b === e.currentTarget)))) }, TIM[id].nama)));
        pilihTim.hidden = false;
      }
      galat.textContent = meta ? '' : (r?.error ?? (r?.game ? 'Gurumu belum membuka ruangnya. Tunggu sebentar, lalu tekan MASUK lagi.' : 'Kode ruang tidak ditemukan. Cek lagi kode di layar guru.'));
    } catch (e) {
      if (ini !== urutan) return;
      if (!milikku) sapa.hidden = true;
      galat.textContent = pesanGalat(e);
    }
  };
  kode.addEventListener('input', lihatRuang);
  if (kode.value) void lihatRuang();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    siapkanSuara();
    galat.textContent = '';
    if (bersihKode(kode.value).length !== 6) return (galat.textContent = 'Kode terdiri dari 6 huruf/angka.');
    if (!meta) await lihatRuang();
    const n = milikku?.nama ?? bersihNama(nama.value);
    const a = milikku?.absen ?? Number(absen.value);
    if (!meta) return;
    if (!n) return (galat.textContent = 'Tulis namamu dulu.');
    if (!Number.isInteger(a) || a < 1 || a > 99) return (galat.textContent = 'Nomor absen diisi angka 1 sampai 99.');
    masuk.disabled = true;
    masuk.textContent = 'MASUK…';
    try {
      if (meta.mode === 'kelompok' && !tim) return (galat.textContent = 'Pilih timmu dulu.');
      if (!milikku) ingat.tulis('siswa', { nama: n, absen: a });
      layarPenuh();
      await G.masuk(await tokoSiswa(), ruang, { nama: n, absen: a, tim: meta.mode === 'kelompok' ? tim : null });
    } catch (x) {
      console.error(x);
      galat.textContent = pesanGalat(x);
    } finally {
      masuk.disabled = false;
      masuk.textContent = 'MASUK';
    }
  });
}
/** Tanya server kode ini milik siapa dan untuk game yang mana. null = server tidak terjangkau; ruangnya tetap dicari di Firebase. */
async function tanyaServer(kode) {
  try {
    const r = await fetch(`${SERVER_URL}/api/public/masuk/${kode}`, { signal: AbortSignal.timeout(8000) });
    const d = await r.json();
    return { ...d, status: r.status };
  } catch {
    return null;
  }
}
let toko; // janji, supaya permintaan bersamaan tetap memakai satu sambungan
export const tokoSiswa = () =>
  (toko ??= bukaToko({ demo: params.has('demo') }).catch((e) => {
    toko = null;
    throw e;
  }));

function layarPenuh() {
  const d = document.documentElement;
  if (!matchMedia('(pointer: coarse)').matches || document.fullscreenElement) return;
  d.requestFullscreen?.({ navigationUI: 'hide' })
    .then(() => screen.orientation?.lock?.('landscape'))
    .catch(() => {});
}
export const putarHP = () => h('div', { class: 'putar-hp' }, h('div', { class: 'hp' }), h('b', null, 'Putar HP-mu ke samping'), h('span', null, `${G.nama} dimainkan dengan layar mendatar.`));

/** Satu ketukan: sesi demo lengkap dengan soal contoh dan teman simulasi, tanpa guru. */
async function cobaSendiri(galat) {
  siapkanSuara();
  layarPenuh();
  try {
    const atur = G.coba ? await G.coba() : {};
    if (!atur) return;
    const { soal, KelasSimulasi } = await G.contoh();
    const t = await bukaToko({ demo: true });
    const s = await Sesi.buat(t, { judul: `Coba ${G.nama}`, mode: 'individu', durasi: 15, ulang: true, ...atur, soal });
    await new KelasSimulasi(s).isi(12, await s.meta());
    const lama = ingat.baca('siswa', {});
    await G.masuk(t, s.kode, { nama: lama.nama || (G.panggilan ?? 'Penjelajah'), absen: 90, tim: atur.tim?.[0] ?? null }, { sendiri: true });
    await s.mulai(await s.meta());
  } catch (e) {
    console.error(e);
    galat.textContent = pesanGalat(e);
  }
}
