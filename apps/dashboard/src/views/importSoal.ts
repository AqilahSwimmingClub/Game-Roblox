/** Unggah soal seperti di aplikasi CBT: berkas Word/Excel/CSV/JSON (boleh dengan berkas kunci terpisah), teks atau sel tempelan, atau bantuan AI. */
import { SUBJECTS, OPTION_IMAGE_MAX, QUESTION_TYPE_LABEL, aiPrompt, validateQuestion } from '@eduverse/shared';
import { h, api, btn, toast, modal, download } from '../lib.js';
import { rich } from '../rich.js';
import { shrinkImage } from './soalGambar.js';
import { soalIsi, type QIn } from './soalTampil.js';
import { paketHash } from './questions.js';
import type { PaketRef } from './soalEditor.js';

interface Row {
  row: number;
  question: QIn | null;
  errors: string[];
  notes?: string[];
  duplicate: boolean;
  imageId?: string;
  optionImageIds?: (string | null)[];
}
interface Preview {
  filename: string;
  total: number;
  valid: number;
  duplicates: number;
  rows: Row[];
  images: Record<string, string>;
  notes: string[];
}

const REMEMBER = 'eduverse.guru.impor';
const remembered = (): { subject?: string; grade?: string } => {
  try {
    return JSON.parse(localStorage.getItem(REMEMBER) ?? '{}');
  } catch {
    return {};
  }
};

/** `paket` = paket tujuan (null: paket baru dari judul yang diisi). Setelah tersimpan, `go` membuka paketnya. */
export function importer(paket: PaketRef | null, go: (hash: string) => void, start: 'berkas' | 'tempel' | 'ai' = 'berkas') {
  const mem: { subject?: string; grade?: string } = paket ? { subject: paket.subject, grade: String(paket.grade) } : remembered();
  const subject = h('select', { class: 'in', 'data-field': 'subject' }, h('option', { value: '' }, 'Pilih mapel…'), ...SUBJECTS.map((s) => h('option', { value: s, selected: mem.subject === s }, s))) as HTMLSelectElement;
  const grade = h('select', { class: 'in', 'data-field': 'grade' }, h('option', { value: '' }, 'Pilih kelas…'), ...[1, 2, 3, 4, 5, 6].map((g) => h('option', { value: String(g), selected: mem.grade === String(g) }, `Kelas ${g}`))) as HTMLSelectElement;
  const topic = h('input', { class: 'in', maxlength: 200, placeholder: 'mis. Ulangan Pecahan 1', value: paket?.topic ?? '', 'data-field': 'topic' }) as HTMLInputElement;
  const difficulty = h('select', { class: 'in', 'data-field': 'difficulty' }, ...['mudah', 'sedang', 'sulit'].map((d) => h('option', { value: d, selected: d === 'sedang' }, d))) as HTMLSelectElement;

  const file = h('input', { type: 'file', multiple: true, accept: '.docx,.xlsx,.csv,.tsv,.json,.txt,.md', 'data-field': 'file', 'aria-label': 'Pilih berkas soal' }) as HTMLInputElement;
  const fileNames = h('span', { class: 'muted' }, 'Belum ada berkas dipilih.');
  file.addEventListener('change', () => {
    const files = [...(file.files ?? [])];
    fileNames.textContent = files.length ? files.map((f) => f.name).join(' + ') : 'Belum ada berkas dipilih.';
    // judul paket diisi dari nama berkas soalnya (bukan berkas kunci)
    const main = files.find((f) => !/kunci|jawaban/i.test(f.name)) ?? files[0];
    if (main && !topic.value.trim()) {
      topic.value = main.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 200);
      topic.dispatchEvent(new Event('input'));
    }
    if (files.length && paket) check.click();
  });
  const paste = h('textarea', { class: 'in', style: 'min-height:180px', 'data-field': 'paste', placeholder: '1. Hasil dari 12 × 5 adalah ....\nA. 50\nB. 60\nC. 65\nD. 70\nKunci: B\nPembahasan: 12 × 5 = 60' }) as HTMLTextAreaElement;

  // ---------- perintah AI ----------
  const mode = h('select', { class: 'in' }, h('option', { value: 'baru' }, 'Buatkan soal baru'), h('option', { value: 'berkas' }, 'Rapikan soal dari foto/berkas saya')) as HTMLSelectElement;
  const count = h('input', { class: 'in', type: 'number', min: '5', max: '50', value: '20' }) as HTMLInputElement;
  const mixed = h('input', { type: 'checkbox', checked: true, style: 'width:24px;height:24px' }) as HTMLInputElement;
  const promptText = h('textarea', { class: 'in', readonly: true, style: 'min-height:120px;font-size:13px', 'data-field': 'prompt' }) as HTMLTextAreaElement;
  const writePrompt = () => {
    promptText.value = aiPrompt({ mode: mode.value as 'baru' | 'berkas', subject: subject.value || '...', grade: Number(grade.value) || 5, topic: topic.value.trim(), count: Number(count.value) || 20, mixed: mixed.checked });
  };
  for (const el of [mode, count, mixed, subject, grade, topic]) el.addEventListener('input', writePrompt);
  writePrompt();
  const copyPrompt = btn('Salin perintah', 'kuning', async () => {
    if (!subject.value || !grade.value) return toast('Pilih mapel dan kelas dulu', true);
    try {
      await navigator.clipboard.writeText(promptText.value);
    } catch {
      promptText.select();
      document.execCommand('copy');
    }
    toast('Perintah disalin. Tempel di ChatGPT, Gemini, atau Claude.');
  });

  const out = h('div', { class: 'col' });
  const pasteHelp = h('div', { class: 'muted', style: 'font-size:14px' });
  const panels: Record<string, HTMLElement> = {
    berkas: h(
      'div',
      { class: 'col' },
      h('p', null, 'Pilih berkas Excel, CSV, JSON, atau Word. Di mode Misi, 15 soal menjadi 15 titik misi di dalam game.'),
      h('div', { class: 'row' }, h('b', null, 'Templat sederhana:'), ...(['xlsx', 'csv', 'json'] as const).map((k) => btn({ xlsx: 'Excel', csv: 'CSV', json: 'JSON' }[k], 'kecil', () => download(`/questions/template-misi.${k}`, `template-soal-misi.${k}`)))),
      h('p', { class: 'muted' }, 'Kolomnya: pertanyaan, opsi_a, opsi_b, opsi_c, opsi_d, jawaban_benar (A–D), poin. Berkas Word dan Excel dari aplikasi CBT juga bisa dipakai. Bila kuncinya ada di berkas Word terpisah, pilih kedua berkas sekaligus. Hasilnya ditampilkan dulu untuk diperiksa sebelum disimpan.'),
      h('div', { class: 'row' }, h('span', { class: 'btn utama unggah' }, 'Pilih berkas', file), fileNames),
      h(
        'details',
        null,
        h('summary', null, 'Cara menulis soal di Word'),
        h('pre', { class: 'contoh' }, 'Bacaan untuk soal nomor 1-2\n(tulis bacaan di sini)\n\n1. Isi pertanyaan ....\nA. pilihan pertama\nB. pilihan kedua\nC. pilihan ketiga\nD. pilihan keempat\nKunci: B\n\n2. Pilih semua yang benar ....\nA. ...\nB. ...\nC. ...\nKunci: A, C\n\n3. Tentukan benar atau salah.\nA. pernyataan pertama\nB. pernyataan kedua\nKunci: B, S\nPembahasan: boleh diisi, boleh tidak'),
        h('p', { class: 'muted' }, 'Gambar di dalam Word ikut terambil. Kunci juga boleh dikumpulkan di akhir berkas di bawah tulisan "Kunci Jawaban". Soal uraian tidak diambil.'),
      ),
      h('details', null, h('summary', null, 'Templat lengkap (semua bentuk soal)'), h('div', { class: 'row', style: 'margin-top:8px' }, btn('Templat Excel', 'kecil', () => download('/questions/template.xlsx', 'templat-soal-eduverse.xlsx')), btn('Templat Word', 'kecil', () => download('/questions/template.docx', 'templat-soal-eduverse.docx')))),
    ),
    tempel: h('div', { class: 'col' }, pasteHelp, paste),
    ai: h(
      'div',
      { class: 'col' },
      h('div', { class: 'grid', style: 'grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px' }, h('label', { class: 'f' }, 'Perintah', mode), h('label', { class: 'f' }, 'Jumlah soal', count), h('label', { class: 'f', style: 'grid-auto-flow:column;justify-content:start;align-items:center;gap:8px' }, mixed, 'Bentuk campuran')),
      h('details', null, h('summary', null, 'Lihat isi perintah'), promptText),
      h('div', { class: 'row' }, copyPrompt),
    ),
  };
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const holder = h('div', { class: 'col' });
  let tab = 'berkas';
  const open = (id: string) => {
    tab = id;
    tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === id)));
    pasteHelp.textContent = id === 'ai' ? 'Lalu tempel seluruh jawaban AI di sini:' : 'Tempel sel yang disalin dari Excel/Google Sheets (beserta baris judul kolomnya), teks CSV/JSON, atau soal bernomor dengan pilihan A. B. C. D. dan baris "Kunci:".';
    holder.replaceChildren(panels[id]!, ...(id === 'ai' ? [panels.tempel!] : []));
    out.replaceChildren();
  };
  for (const [id, label] of [['berkas', 'Pilih berkas'], ['tempel', 'Tempel teks'], ['ai', 'Buat dengan AI']] as const) tabs.append(h('button', { type: 'button', role: 'tab', 'data-tab': id, onclick: () => open(id) }, label));

  const check = btn('Periksa soal', 'utama', async () => {
    const files = [...(file.files ?? [])];
    if (tab === 'berkas' && !files.length) return toast('Pilih berkas soalnya dulu', true);
    if (tab !== 'berkas' && !paste.value.trim()) return toast('Tempel teks soalnya dulu', true);
    if (!subject.value || !grade.value) return toast('Pilih mapel dan kelas dulu', true);
    try {
      localStorage.setItem(REMEMBER, JSON.stringify({ subject: subject.value, grade: grade.value }));
    } catch {
      /* mode privat */
    }
    const fd = new FormData();
    for (const [k, el] of Object.entries({ subject, grade, topic, difficulty })) fd.append(k, el.value);
    if (tab === 'berkas') files.forEach((f) => fd.append('file', f));
    else fd.append('text', paste.value);
    const r = await api<Preview>('/questions/import/preview', { method: 'POST', body: fd });
    await attachImages(r);
    review(r);
  });

  /** Gambar dari Word diperkecil di perangkat guru, lalu dipasang ke soal/pilihannya. */
  async function attachImages(r: Preview) {
    const cache = new Map<string, Promise<string | null>>();
    const get = (id: string | null | undefined, size?: number, max?: number) => {
      if (!id || !r.images[id]) return Promise.resolve(null);
      const k = `${id}|${size ?? ''}`;
      if (!cache.has(k)) cache.set(k, shrinkImage(r.images[id]!, size, max).catch(() => null));
      return cache.get(k)!;
    };
    for (const x of r.rows) {
      if (!x.question) continue;
      if (x.imageId) {
        x.question.image = await get(x.imageId);
        if (!x.question.image) (x.notes ??= []).push('Gambar tidak dapat dibaca; pasang ulang');
      }
      if (x.optionImageIds) {
        x.question.optionImages = await Promise.all(x.optionImageIds.map((id) => get(id, 320, OPTION_IMAGE_MAX)));
        if (x.optionImageIds.some((id, i) => id && !x.question!.optionImages![i])) x.errors = [...new Set([...x.errors, ...validateQuestion(x.question)])];
      }
    }
    r.images = {};
  }

  function card(x: Row): HTMLElement {
    const q = x.question;
    if (!q) return h('div', { class: 'kartu-soal bad' }, h('b', null, `No/baris ${x.row}`), h('span', { class: 'err' }, x.errors.join(' · ')));
    const pic = h('div');
    const pick = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', style: 'display:none' }) as HTMLInputElement;
    const showPic = () => pic.replaceChildren(...(q.image ? [h('img', { src: q.image, alt: 'Gambar soal' })] : []));
    pick.addEventListener('change', async () => {
      const f = pick.files?.[0];
      if (!f) return;
      try {
        q.image = await shrinkImage(f);
        showPic();
      } catch {
        toast('Gambar tidak dapat dipakai', true);
      }
    });
    showPic();
    return h(
      'div',
      { class: `kartu-soal preview-row${x.errors.length ? ' bad' : x.duplicate ? ' dup' : ''}` },
      h('div', { class: 'row', style: 'gap:6px' }, h('b', { class: 'grow' }, `No/baris ${x.row}`), h('span', { class: 'chip ungu' }, QUESTION_TYPE_LABEL[q.type]), h('span', { class: 'chip abu' }, `${q.points} poin`), x.duplicate ? h('span', { class: 'chip oranye' }, 'Sudah ada di bank') : null),
      ...soalIsi(q, pic),
      q.explanation ? h('div', { class: 'muted', style: 'font-size:14px' }, rich(`Pembahasan: ${q.explanation}`)) : null,
      x.errors.length ? h('div', { class: 'err' }, x.errors.join(' · ')) : null,
      ...(x.notes ?? []).map((n) => h('div', { style: 'color:#9A5B00;font-weight:700;font-size:14px' }, `⚠️ ${n}`)),
      h('div', { class: 'row' }, btn('Pasang gambar', 'kecil', () => pick.click()), pick),
    );
  }

  function review(r: Preview) {
    const good = r.rows.filter((x) => x.question && !x.errors.length);
    const dupMode = h(
      'select',
      { class: 'in', style: 'max-width:420px', 'data-field': 'duplicateMode' },
      h('option', { value: 'lewati' }, 'Lewati (soal lama tidak berubah)'),
      h('option', { value: 'perbarui' }, 'Perbarui soal lama dengan isi dari berkas'),
      h('option', { value: 'tambah' }, 'Tetap simpan sebagai soal baru'),
    ) as HTMLSelectElement;
    const progress = h('div', { class: 'muted', style: 'font-weight:800' });
    const bad = r.rows.length - good.length;
    // soal bermasalah ditaruh paling atas; daftar panjang dipotong agar tablet tetap ringan
    const sorted = [...r.rows].sort((a, b) => Number(!!b.errors.length) - Number(!!a.errors.length));
    const list = h('div', { class: 'daftar-kartu' });
    let shown = 0;
    const more = () => {
      list.querySelector('[data-more]')?.remove();
      list.append(...sorted.slice(shown, shown + 60).map(card));
      shown += 60;
      if (shown < sorted.length) list.append(h('div', { 'data-more': '1' }, btn(`Tampilkan lagi (${sorted.length - shown} soal)`, 'putih', more)));
    };
    more();
    out.replaceChildren(
      h('div', { class: 'row' }, h('span', { class: 'chip biru' }, `${r.total} soal terbaca`), h('span', { class: 'chip hijau' }, `${good.length} siap disimpan`), r.duplicates ? h('span', { class: 'chip oranye' }, `${r.duplicates} sudah ada`) : null, bad ? h('span', { class: 'chip abu' }, `${bad} bermasalah`) : null),
      ...r.notes.map((n) => h('div', { style: 'color:#9A5B00;font-weight:700' }, `⚠️ ${n}`)),
      list,
      r.duplicates ? h('label', { class: 'f' }, 'Soal yang sudah ada di bank', dupMode) : h('span'),
      progress,
      btn(`Simpan ${good.length} soal ke bank`, 'utama', async () => {
        if (!good.length) return toast('Belum ada soal yang siap disimpan', true);
        const total = { inserted: 0, updated: 0, skipped: 0 };
        const qs = good.map((x) => x.question!);
        for (let i = 0; i < qs.length; ) {
          // maks 500 soal atau ±8 MB per kiriman (soal bergambar lebih besar)
          let j = i;
          let bytes = 0;
          while (j < qs.length && j - i < 500) {
            const size = JSON.stringify(qs[j]).length;
            if (j > i && bytes + size > 8_000_000) break;
            bytes += size;
            j++;
          }
          progress.textContent = `Menyimpan ${j}/${qs.length}…`;
          const res = await api<{ inserted: number; updated?: number; skipped: number }>('/questions/import/commit', { method: 'POST', json: { filename: r.filename, questions: qs.slice(i, j), duplicateMode: dupMode.value } });
          i = j;
          total.inserted += res.inserted;
          total.updated += res.updated ?? 0;
          total.skipped += res.skipped;
        }
        toast(`${total.inserted} soal baru, ${total.updated} diperbarui, ${total.skipped} dilewati${bad ? ` · ${bad} bermasalah tidak disimpan` : ''}`);
        m.close();
        const first = qs[0]!;
        go(paketHash(first));
      }),
    );
    out.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  open(start);
  const m = modal(
    h(
      'div',
      { class: 'card col' },
      h('div', { class: 'row' }, h('h2', { class: 'grow' }, 'Unggah soal'), btn('Tutup', 'kecil', () => m.close())),
      h('div', { class: 'kisi' }, h('label', { class: 'f' }, 'Judul paket / materi', topic), h('label', { class: 'f' }, 'Mata pelajaran', subject), h('label', { class: 'f' }, 'Kelas', grade), h('label', { class: 'f' }, 'Kesulitan', difficulty)),
      tabs,
      holder,
      check,
      out,
    ),
    true,
  );
}
