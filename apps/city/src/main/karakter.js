/** Pilih 1 dari 20 karakter. Orangnya tampil langsung di jalan kota, di samping mobilnya. */
import { h } from '../../../ekspedisi/src/ui.js';
import { WARGA } from '../data/warga.js';
import { suara } from './suara.js';

/** pamer(k) menampilkan karakter 3D-nya. Janji berisi nomor karakter. */
export function pilihKarakter(induk, { awal = 0, tombol, pamer }) {
  return new Promise((ok) => {
    let k = awal;
    const nama = h('h2');
    const ket = h('p');
    const muka = (p, i) => h('button', { type: 'button', role: 'radio', 'aria-label': p.nama, 'data-pembalap': i, onclick: () => (suara.tekan(), pilih(i)) }, h('span', { class: 'muka', style: `--x:${(i % 5) * 25}%;--y:${Math.floor(i / 5) * (100 / 3)}%` }), h('b', null, p.nama));
    const daftar = h('div', { class: 'daftar-pembalap', role: 'radiogroup', 'aria-label': 'Pilih karakter' }, h('div', { class: 'jajar' }, ...WARGA.map(muka)));
    const layar = h('div', { class: 'garasi pilih-karakter', role: 'dialog', 'aria-label': 'Pilih karakter' }, h('section', { class: 'identitas' }, nama, ket, h('div', { class: 'aksi-garasi' }, h('button', { type: 'button', class: 'tbl kuning besar', onclick: () => usai(k) }, tombol))), h('section', { class: 'kaca pilihan-garasi' }, h('h1', null, 'Pilih karaktermu'), daftar));
    const usai = (v) => {
      layar.remove();
      ok(v);
    };
    function pilih(i) {
      k = i;
      nama.textContent = WARGA[i].nama;
      ket.textContent = WARGA[i].ket;
      daftar.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', String(Number(x.dataset.pembalap) === i)));
      pamer?.(i);
    }
    induk.append(layar);
    pilih(k);
    daftar.querySelector('[aria-checked=true]').scrollIntoView({ block: 'nearest' });
  });
}
