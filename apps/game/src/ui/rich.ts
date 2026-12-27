/** Menampilkan teks soal (tebal, miring, garis bawah, pecahan, tabel) sebagai elemen DOM — tidak pernah lewat innerHTML. */
import { parseRich, type RichToken } from '@eduverse/shared';
import { h } from './dom.js';

function tokens(list: RichToken[]): (Node | string)[] {
  return list.map((x) => {
    if (x.t === 'teks') return x.s;
    if (x.t === 'pecahan')
      return h('span', { class: 'pecahan', role: 'img', 'aria-label': `${x.utuh ? `${x.utuh} ` : ''}${x.atas} per ${x.bawah}` }, x.utuh ? h('span', { class: 'utuh' }, x.utuh) : null, h('span', { class: 'susun' }, h('span', null, x.atas), h('span', null, x.bawah)));
    return h(x.t === 'tebal' ? 'strong' : x.t === 'garis' ? 'u' : 'em', null, ...tokens(x.isi));
  });
}

export function rich(text: string): HTMLElement {
  return h(
    'div',
    { class: 'teks-soal' },
    ...parseRich(text).map((b) =>
      b.t === 'baris'
        ? h('div', { class: 'baris-teks' }, ...tokens(b.isi))
        : h('div', { class: 'tabel-soal' }, h('table', null, h('tbody', null, ...b.baris.map((r, i) => h('tr', null, ...r.map((c) => h(i ? 'td' : 'th', null, ...tokens(c)))))))),
    ),
  );
}

/** Untuk pilihan jawaban (boleh beberapa baris). */
export function richInline(text: string): HTMLElement {
  return h('span', null, ...parseRich(text).flatMap((b, i) => (b.t === 'baris' ? [...(i ? [h('br')] : []), ...tokens(b.isi)] : [])));
}
