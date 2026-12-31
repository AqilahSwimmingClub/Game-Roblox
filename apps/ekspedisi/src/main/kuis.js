/** Popup kuis: pilihan ganda, PG kompleks, dan benar/salah. Menyelesaikan janji ketika siswa kembali menjelajah. */
import { HURUF, bacaKunci, h, rich, richInline } from '../ui.js';
import { suara } from './suara.js';

const TEKS = {
  semangat: ['Tidak apa-apa, penjelajah hebat belajar dari setiap langkah!', 'Hampir! Sekarang kamu jadi tahu jawabannya.', 'Tetap semangat, artefak lain menunggumu!'],
  pujian: ['Hebat sekali!', 'Luar biasa!', 'Keren, penjelajah!', 'Tepat sekali!'],
  dapat: 'ARTEFAK DITEMUKAN!',
  streak: 'lari cepat 12 detik',
  lanjut: 'LANJUT MENJELAJAH',
};

/** wajib: tanpa "Nanti saja". tambah kosong = soal latihan yang tidak memberi poin. cepat: untuk balapan, tanpa "Nanti saja" dan langsung tertutup setelah dinilai. kirim(pilihan) → { selesai, benar, ke, kunci, tambah, bonus }. Mengembalikan { tutup } dan janji `selesai`. */
export function bukaKuis(induk, soal, { ke = 1, dicoba, catatan, kirim, teks = TEKS, cepat = false, wajib = false, judul = `Misi ${soal.no}`, poin = ke === 2 ? Math.round(soal.poin / 2) : soal.poin }) {
  let selesai;
  const janji = new Promise((r) => (selesai = r));
  const pilih = soal.tipe === 'bs' ? soal.opsi.map(() => null) : new Set();
  const isi = h('div', { class: 'kuis-isi' });
  const pesan = h('p', { class: 'kuis-pesan', role: 'status' });
  const jawab = h('button', { type: 'button', class: 'tbl kuning besar', disabled: true }, 'JAWAB');
  const nanti = h('button', { type: 'button', class: 'tbl polos' }, 'Nanti saja');
  const kotak = h(
    'div',
    { class: 'kuis kaca-terang', role: 'dialog', 'aria-modal': 'true', 'aria-label': judul },
    h('header', null, h('b', null, judul), h('span', { class: 'poin', hidden: poin === null }, `${poin} poin`), h('span', { class: 'jenis' }, { pg: 'Pilih satu jawaban', pgk: 'Pilih semua yang benar', bs: 'Tentukan tiap pernyataan' }[soal.tipe])),
    isi,
    h('footer', null, pesan, nanti, jawab),
  );
  nanti.hidden = cepat || wajib;
  const tirai = h('div', { class: 'tirai' }, kotak);
  const tutup = (hasil = null) => {
    if (!tirai.isConnected) return;
    tirai.remove();
    selesai(hasil);
  };
  const teksOpsi = (i) => [soal.opsiGambar?.[i] ? h('img', { src: soal.opsiGambar[i], alt: `Gambar pilihan ${HURUF[i]}` }) : null, soal.opsi[i] ? richInline(soal.opsi[i]) : null];
  const segar = () => (jawab.disabled = soal.tipe === 'bs' ? pilih.includes(null) : !pilih.size);

  const daftar = h('div', { class: `opsi ${soal.tipe}` });
  soal.opsi.forEach((_, i) => {
    if (soal.tipe === 'bs') {
      const tombol = [0, 1].map((v) => h('button', { type: 'button', class: 'bs', 'aria-pressed': 'false', onclick: () => ((pilih[i] = v ? 'S' : 'B'), tombol.forEach((t, j) => t.setAttribute('aria-pressed', String(j === v))), suara.tekan(), segar()) }, (soal.label ?? ['Benar', 'Salah'])[v]));
      daftar.append(h('div', { class: 'pernyataan' }, h('span', null, ...teksOpsi(i)), h('span', { class: 'pasang' }, ...tombol)));
      return;
    }
    const b = h('button', { type: 'button', class: 'pilihan', 'data-huruf': HURUF[i], 'aria-pressed': 'false' }, h('b', null, HURUF[i]), h('span', null, ...teksOpsi(i)));
    b.addEventListener('click', () => {
      suara.tekan();
      if (soal.tipe === 'pg') pilih.clear();
      pilih.has(HURUF[i]) ? pilih.delete(HURUF[i]) : pilih.add(HURUF[i]);
      daftar.querySelectorAll('.pilihan').forEach((x) => x.setAttribute('aria-pressed', String(pilih.has(x.dataset.huruf))));
      segar();
    });
    if (soal.tipe === 'pg' && dicoba === HURUF[i]) b.disabled = true;
    daftar.append(b);
  });
  isi.append(...[soal.bacaan ? h('div', { class: 'bacaan' }, rich(soal.bacaan)) : null, soal.gambar ? h('img', { class: 'gambar-soal', src: soal.gambar, alt: 'Gambar soal' }) : null, h('div', { class: 'tanya' }, rich(soal.teks)), daftar].filter(Boolean));
  if (ke === 2) pesan.textContent = catatan ?? 'Kesempatan kedua, separuh poin.';

  nanti.addEventListener('click', () => tutup());
  jawab.addEventListener('click', async () => {
    const v = soal.tipe === 'bs' ? pilih.join(',') : [...pilih].sort().join(',');
    jawab.disabled = nanti.disabled = true;
    kotak.classList.add('periksa');
    pesan.textContent = 'Memeriksa jawaban…';
    const lama = setTimeout(() => (pesan.textContent = 'Sinyal lemah. Jawabanmu akan terkirim begitu tersambung.'), 5000);
    let r;
    try {
      r = await kirim(v);
    } catch {
      pesan.textContent = 'Jawaban belum terkirim. Coba tekan JAWAB lagi.';
      jawab.disabled = nanti.disabled = false;
      kotak.classList.remove('periksa');
      return;
    } finally {
      clearTimeout(lama);
    }
    if (!tirai.isConnected) return;
    kotak.classList.remove('periksa');
    if (!r.selesai) {
      suara.salah();
      kotak.classList.add('goyang');
      setTimeout(() => kotak.classList.remove('goyang'), 500);
      pesan.textContent = 'Belum tepat. Ayo coba sekali lagi! Nilainya separuh poin.';
      kotak.querySelector('.poin').textContent = `${Math.round(soal.poin / 2)} poin`;
      nanti.disabled = false;
      if (soal.tipe === 'pg') {
        daftar.querySelector(`[data-huruf="${v}"]`).disabled = true;
        pilih.clear();
        daftar.querySelectorAll('.pilihan').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      }
      segar();
      return;
    }
    if (r.benar) suara.benar();
    else suara.salah();
    const acak = (l) => l[Math.floor(Math.random() * l.length)];
    kotak.classList.add(r.benar ? 'benar' : 'salah');
    if (cepat) return tutup(r);
    kotak.replaceChildren(
      h(
        'div',
        { class: 'hasil' },
        h('div', { class: 'cap-hasil' }, r.benar ? '★' : '♥'),
        h('h2', null, r.benar ? r.tambah === undefined ? teks.dapat : `${teks.dapat} +${r.tambah} POIN${r.untuk ?? ''}` : 'Belum tepat'),
        h('p', null, r.benar ? acak(teks.pujian) : acak(teks.semangat)),
        r.bonus ? h('p', { class: 'bonus' }, `3 kali benar beruntun! Bonus +${r.bonus} poin dan ${teks.streak}.`) : null,
        r.kunci && (!r.benar || r.kunci.b) ? h('div', { class: 'jelas' }, r.benar ? null : h('div', { class: 'kunci' }, h('b', null, 'Jawaban yang benar: '), rich(bacaKunci(soal, r.kunci.k))), r.kunci.b ? rich(r.kunci.b) : null) : null,
      ),
      h('footer', null, h('button', { type: 'button', class: 'tbl kuning besar', onclick: () => tutup(r) }, teks.lanjut)),
    );
    kotak.querySelector('footer button').focus();
  });
  induk.append(tirai);
  suara.buka();
  /** Tutup hanya bila siswa belum menekan JAWAB (soalnya sudah ditutup teman setim). */
  const batal = () => tirai.isConnected && !kotak.matches('.periksa, .benar, .salah') && (tutup(), true);
  return { tutup, batal, janji };
}
