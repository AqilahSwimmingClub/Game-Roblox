/** Layar di atas permainan: Garasi (kendaraan, cat, peningkatan, karakter) dan Peta Besar dengan bus kilat. */
import { h } from '../../../ekspedisi/src/ui.js';
import { KELAS, PEMBALAP } from '../../../racing/src/data/pembalap.js';
import { CAT, NAIK, sisaUang } from '../data/toko.js';
import { KENDARAAN } from '../gerak/kendaraan.js';
import { BANDING, PADAX, PADAZ, petaPenuh } from '../peta/gambar.js';
import { peta } from '../peta/peta.js';
import { HALTE, ZONA, zonaDari } from '../peta/zona.js';
import { gambar } from './ikon.js';
import { suara } from './suara.js';

const uang = (n) => h('span', { class: 'harga' }, gambar('koin', 18), String(n));
/**
 * milik = { cat, naik: { mesin, ban, nitro }, punya: [nomor cat], habis } (diubah langsung), didapat() → seluruh uang,
 * pakai = { kendaraan(kd), dandan(), karakter(k) }, keadaan = { kd, k, saran }.
 */
export function bukaGarasi(induk, { tab = 'kendaraan', milik, didapat, keadaan, pakai, tutup }) {
  const isi = h('div', { class: 'isi-garasi' });
  const saldo = h('b', { class: 'saldo', id: 'saldo' });
  const beli = (harga) => {
    if (sisaUang(didapat(), milik.habis) < harga) return suara.salah(), false;
    milik.habis += harga;
    suara.beli();
    return true;
  };
  const kartu = (o, ...anak) => h('button', { type: 'button', class: 'kartu-toko', 'aria-pressed': 'false', ...o }, ...anak);
  const TAB = {
    kendaraan: ['Kendaraan', () => KENDARAAN.map((k, i) => kartu({ 'data-kd': k.id, 'aria-pressed': String(i === keadaan.kd), onclick: () => (suara.tekan(), pakai.kendaraan(i), (keadaan.kd = i), segar()) }, gambar(k.id, 46), h('b', null, k.nama), h('small', null, k.ket), keadaan.saran === i ? h('i', { class: 'saran' }, 'Cocok untuk misi ini') : null))],
    cat: ['Cat', () => CAT.map((c, i) => {
      const punya = i === 0 || milik.punya.includes(i);
      return kartu({ 'data-cat': i, 'aria-pressed': String(i === milik.cat), onclick: () => {
        if (!punya) {
          if (!beli(c.harga)) return kurang(c.harga);
          milik.punya.push(i);
        } else suara.tekan();
        milik.cat = i;
        pakai.dandan();
        segar();
      } }, h('span', { class: 'warna', style: `--a:${c.w?.[0] ?? '#9fb0c8'};--b:${c.w?.[1] ?? '#dbe4f2'}` }), h('b', null, c.nama), punya ? h('small', null, i === milik.cat ? 'Dipakai' : 'Sudah dibeli') : uang(c.harga));
    })],
    naik: ['Peningkatan', () => NAIK.map((n) => {
      const t = milik.naik[n.id] ?? 0;
      const harga = n.harga[t];
      return kartu({ 'data-naik': n.id, disabled: harga === undefined, onclick: () => {
        if (!beli(harga)) return kurang(harga);
        milik.naik[n.id] = t + 1;
        pakai.dandan();
        segar();
      } }, h('b', null, n.nama), h('span', { class: 'tingkat', 'aria-label': `Tingkat ${t} dari 3` }, ...[0, 1, 2].map((i) => h('i', { class: i < t ? 'isi' : '' }))), h('small', null, n.ket), harga === undefined ? h('small', null, 'Sudah penuh') : uang(harga));
    })],
    karakter: ['Karakter', () => PEMBALAP.map((p, i) => kartu({ class: 'kartu-toko muka-toko', 'data-pembalap': i, 'aria-pressed': String(i === keadaan.k), onclick: () => (suara.tekan(), (keadaan.k = i), pakai.karakter(i), segar()) }, h('span', { class: 'muka', style: `--x:${(i % 5) * 25}%;--y:${Math.floor(i / 5) * (100 / 3)}%` }), h('b', null, p.nama), h('small', null, KELAS[p.kelas].nama)))],
  };
  const pesan = h('p', { class: 'pesan-toko', role: 'status' });
  const kurang = (harga) => (pesan.textContent = `Uangmu kurang ${harga - sisaUang(didapat(), milik.habis)}. Selesaikan misi untuk menambah.`);
  const tab_ = h('div', { class: 'segmen', role: 'tablist' }, ...Object.entries(TAB).map(([id, [nama]]) => h('button', { type: 'button', role: 'tab', 'data-tab': id, 'aria-selected': 'false', onclick: () => ((tab = id), (pesan.textContent = ''), segar(true)) }, nama)));
  function segar(atas) {
    const gulir = atas ? 0 : isi.scrollTop;
    saldo.replaceChildren(gambar('koin', 24), String(sisaUang(didapat(), milik.habis)));
    tab_.querySelectorAll('button').forEach((b) => (b.setAttribute('aria-pressed', String(b.dataset.tab === tab)), b.setAttribute('aria-selected', String(b.dataset.tab === tab))));
    isi.className = `isi-garasi ${tab}`;
    isi.replaceChildren(...TAB[tab][1]());
    isi.scrollTop = gulir;
  }
  const usai = () => (layar.remove(), tutup());
  const layar = h('div', { class: 'tirai garasi-kota', role: 'dialog', 'aria-label': 'Garasi' }, h('div', { class: 'kaca-terang' }, h('header', null, tab_, saldo, h('button', { type: 'button', class: 'tbl kuning', id: 'tutup-garasi', onclick: usai }, 'Pakai')), isi, pesan));
  induk.append(layar);
  segar();
  return usai;
}

/** Peta pulau penuh. kilat(halte) dipanggil saat siswa memilih halte; bolehKilat() → '' atau alasan kenapa belum bisa. */
export function bukaPeta(induk, { data, bolehKilat, kilat, tutup }) {
  const kanvas = h('canvas', { width: 900, height: Math.round(900 * BANDING), 'aria-label': 'Peta pulau' });
  const lembar = h('div', { class: 'lembar-peta' }, kanvas);
  const alas = h('div', { class: 'alas-peta' }, lembar);
  const pesan = h('p', { class: 'pesan-toko', role: 'status' }, 'Ketuk halte untuk naik bus kilat ke sana.');
  const pergi = (x) => {
    const tolak = bolehKilat(x);
    if (tolak) return void (pesan.textContent = tolak);
    usai();
    kilat(x);
  };
  for (const x of HALTE) {
    const s = peta().simpang[x.id];
    lembar.append(h('button', { type: 'button', class: 'halte', 'data-halte': x.id, 'aria-label': x.nama, style: `left:${PADAX(s.x, 100)}%;top:${PADAZ(s.z, 100) / BANDING}%;--w:${zonaDari(x.zona).warna}`, onclick: () => pergi(x) }, h('span')));
  }
  const gambarUlang = () => petaPenuh(kanvas.getContext('2d'), 900, { ...data(), halte: false });
  const jam = setInterval(gambarUlang, 500);
  const usai = () => (clearInterval(jam), layar.remove(), tutup());
  const daftar = h('div', { class: 'daftar-halte' }, ...ZONA.map((z) => h('section', null, h('h3', { style: `--w:${z.warna}` }, z.pendek), ...HALTE.filter((x) => x.zona === z.id).map((x) => h('button', { type: 'button', onclick: () => pergi(x) }, x.nama)))));
  const layar = h('div', { class: 'tirai peta-besar', role: 'dialog', 'aria-label': 'Peta besar' }, h('div', { class: 'kaca-terang' }, alas, h('section', { class: 'samping-peta' }, h('header', null, h('h2', null, 'Peta Kota Djawas'), h('button', { type: 'button', class: 'silang', 'aria-label': 'Tutup peta', onclick: () => usai() }, '×')), pesan, daftar)));
  induk.append(layar);
  gambarUlang();
  // di HP petanya digulir: mulai dari tempat siswa berada
  const { aku } = data();
  alas.scrollTop = (PADAZ(aku.z, 1) / BANDING) * alas.scrollHeight - alas.clientHeight / 2;
  return usai;
}
