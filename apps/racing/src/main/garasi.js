/** Garasi: pilih 1 dari 20 pembalap. Kartnya tampil langsung di garis start arena pertama. */
import { h } from '../../../ekspedisi/src/ui.js';
import { KELAS, PEMBALAP } from '../data/pembalap.js';
import { suara } from './suara.js';

const rentang = (n) => {
  const s = Object.values(KELAS).map((k) => k[n]);
  return [Math.min(...s), Math.max(...s)];
};
const STAT = [['Kecepatan', 'vmaks'], ['Akselerasi', 'tarikan'], ['Kendali', 'belok'], ['Drift', 'drift']].map(([t, n]) => [t, n, ...rentang(n)]);
/** pamer(k) menampilkan kart 3D-nya. Janji berisi nomor pembalap, atau null bila batal. */
export function pilihPembalap(induk, { awal = 0, tombol = 'BALAPAN', batal = false, judul = 'Pilih pembalapmu', pamer }) {
  return new Promise((ok) => {
    let k = awal;
    const nama = h('h2');
    const ket = h('p');
    const kelas = h('span', { class: 'kelas' });
    const stat = h('dl', { class: 'stat' }, ...STAT.map(([t, n]) => h('div', null, h('dt', null, t), h('dd', null, h('i', { 'data-stat': n })))));
    const muka = (i) => h('button', { type: 'button', role: 'radio', 'aria-label': PEMBALAP[i].nama, 'data-pembalap': i, onclick: () => (suara.tekan(), pilih(i)) }, h('span', { class: 'muka', style: `--x:${(i % 5) * 25}%;--y:${Math.floor(i / 5) * (100 / 3)}%` }), h('b', null, PEMBALAP[i].nama));
    const daftar = h('div', { class: 'daftar-pembalap', role: 'radiogroup', 'aria-label': 'Pilih pembalap' }, ...Object.entries(KELAS).flatMap(([id, x]) => [h('h3', { class: id }, x.nama, h('small', null, x.ket)), h('div', { class: 'jajar' }, ...PEMBALAP.flatMap((p, i) => (p.kelas === id ? [muka(i)] : [])))]));
    const layar = h('div', { class: 'garasi', role: 'dialog', 'aria-label': 'Garasi' }, h('section', { class: 'identitas' }, kelas, nama, ket, stat, h('div', { class: 'aksi-garasi' }, batal ? h('button', { type: 'button', class: 'tbl polos', onclick: () => usai(null) }, 'Batal') : null, h('button', { type: 'button', class: 'tbl kuning besar', onclick: () => usai(k) }, tombol))), h('section', { class: 'kaca pilihan-garasi' }, h('h2', null, judul), daftar));
    const usai = (v) => {
      layar.remove();
      ok(v);
    };
    function pilih(i) {
      k = i;
      const p = PEMBALAP[i];
      nama.textContent = p.nama;
      ket.textContent = p.ket;
      kelas.textContent = KELAS[p.kelas].nama;
      kelas.className = `kelas ${p.kelas}`;
      for (const [, n, a, b] of STAT) stat.querySelector(`[data-stat=${n}]`).style.width = `${52 + ((KELAS[p.kelas][n] - a) / (b - a)) * 46}%`;
      daftar.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', String(Number(x.dataset.pembalap) === i)));
      pamer?.(i);
    }
    induk.append(layar);
    pilih(k);
    daftar.querySelector('[aria-checked=true]').scrollIntoView({ block: 'nearest' });
  });
}
