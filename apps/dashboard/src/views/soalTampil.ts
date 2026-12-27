/** Tampilan satu soal untuk guru (kunci ditandai hijau) — dipakai di Bank Soal dan di layar periksa unggahan. */
import type { QuestionRecord } from '@eduverse/shared';
import { h } from '../lib.js';
import { rich, richInline } from '../rich.js';

export type QIn = Omit<QuestionRecord, 'id'>;

export function soalIsi(q: QIn, picture?: Node): (HTMLElement | Node | null)[] {
  const k = q.key;
  const right = (i: number) => (k.type === 'pg' ? k.index === i : k.type === 'pgk' ? k.indices.includes(i) : false);
  const stim = q.stimulus ? h('div', { class: 'stim' }, rich(q.stimulus)) : null;
  stim?.addEventListener('click', () => stim.classList.toggle('penuh'));
  const list =
    k.type === 'jodoh'
      ? h('ol', null, ...q.options.map((o, i) => h('li', null, richInline(o), h('b', { style: 'color:var(--hijau)' }, ` → ${q.right[k.pairs[i]!] ?? '?'}`))))
      : q.options.length
        ? h(
            'ol',
            null,
            ...q.options.map((o, i) =>
              h(
                'li',
                { class: right(i) ? 'kunci' : '' },
                q.optionImages?.[i] ? h('img', { src: q.optionImages[i]!, alt: `Gambar pilihan ${i + 1}` }) : null,
                richInline(o),
                right(i) ? ' ✓' : k.type === 'kategori' ? h('b', { style: `color:${k.values[i] ? 'var(--merah)' : 'var(--hijau)'}` }, ` (${q.right[k.values[i]!] ?? '?'})`) : null,
              ),
            ),
          )
        : h('div', null, 'Kunci: ', h('b', { style: 'color:var(--hijau)' }, k.type === 'isian' ? k.accepted.join(' / ') : k.type === 'bs' ? (k.value ? 'Benar' : 'Salah') : '?'));
  return [stim, picture ?? (q.image ? h('img', { src: q.image, alt: 'Gambar soal' }) : null), h('div', null, rich(q.prompt)), list];
}
