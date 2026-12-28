/** Layar memilih satu dari 33 karakter. Gambarnya sudah jadi (public/karakter.webp), jadi langsung tampil tanpa menunggu dunia 3D. */
import { JENIS, KARAKTER, karakterSah } from '../data/karakter.js';
import { h } from '../ui.js';

const KOLOM = 7;
const letak = (i) => `background-position:${((i % KOLOM) / (KOLOM - 1)) * 100}% ${(Math.floor(i / KOLOM) / 4) * 100}%`;

/** Janji: nomor karakter, atau null bila dibatalkan. */
export function pilihKarakter(induk, { awal = null, tombol, batal = false }) {
  return new Promise((selesai) => {
    let k = karakterSah(awal) ? awal : null;
    const besar = h('span', { class: 'wajah kosong', 'aria-hidden': 'true' });
    const tutup = (hasil) => (layar.remove(), selesai(hasil));
    const ya = h('button', { type: 'button', class: 'tbl kuning besar', onclick: () => tutup(k) }, tombol);
    const semua = KARAKTER.map((c, i) => h('button', { type: 'button', role: 'radio', 'data-karakter': i, 'aria-label': `${JENIS[c.jenis]} ${KARAKTER.slice(0, i + 1).filter((x) => x.jenis === c.jenis).length}`, onclick: () => ((k = i), gambar()) }, h('span', { class: 'wajah', style: letak(i) })));
    const gambar = () => {
      semua.forEach((b, i) => b.setAttribute('aria-checked', String(i === k)));
      ya.disabled = k === null;
      besar.classList.toggle('kosong', k === null);
      if (k !== null) besar.style = letak(k);
    };
    const layar = h(
      'div',
      { class: 'pilih-karakter', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Pilih karakter', style: `--gambar-karakter:url(${import.meta.env.BASE_URL}karakter.webp)` },
      h('div', { class: 'pratinjau' }, h('h2', null, 'Pilih karaktermu'), besar, ya, batal ? h('button', { type: 'button', class: 'tbl polos', onclick: () => tutup(null) }, 'Batal') : null),
      h('div', { class: 'daftar', role: 'radiogroup', 'aria-label': 'Karakter' }, ...Object.entries(JENIS).flatMap(([jenis, nama]) => [h('h3', null, nama), h('div', { class: 'kisi' }, ...semua.filter((_, i) => KARAKTER[i].jenis === jenis))])),
    );
    gambar();
    induk.append(layar);
    if (k !== null) semua[k].scrollIntoView({ block: 'nearest' });
  });
}
