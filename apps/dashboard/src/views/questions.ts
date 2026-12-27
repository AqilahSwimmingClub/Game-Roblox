/** Bank soal: cari/saring/halaman, tambah/ubah/hapus, soal contoh, templat & impor Word/Excel (pratinjau → simpan). */
import { SUBJECTS, validateQuestion, plainText, PROMPT_MAX, STIMULUS_MAX, QUESTION_TYPE_LABEL as TYPE_LABEL, type QuestionRecord, type QuestionType, type AnswerKey } from '@eduverse/shared';
import { h, api, btn, toast, modal } from '../lib.js';
import { shrinkImage } from './soalGambar.js';
import { importer } from './importSoal.js';

type Q = QuestionRecord;
type QIn = Omit<Q, 'id'>;

function keyText(q: QIn): string {
  const k = q.key;
  if (k.type === 'pgk') return k.indices.map((i) => q.options[i] || `pilihan ${i + 1}`).join(' · ');
  if (k.type === 'kategori') return k.values.map((v) => q.right[v] ?? '?').join(', ');
  if (k.type === 'pg') return q.options[k.index] ?? '?';
  if (k.type === 'bs') return k.value ? 'Benar' : 'Salah';
  if (k.type === 'isian') return k.accepted.join(' / ');
  return k.pairs.map((r, i) => `${q.options[i]}→${q.right[r]}`).join(', ');
}

export async function questionsView(): Promise<HTMLElement> {
  const state = { search: '', subject: '', grade: '', type: '', source: '', difficulty: '', page: 1, pageSize: 25 };
  const selected = new Set<string>();
  const statsEl = h('div', { class: 'row' });
  const tbody = h('tbody');
  const pager = h('div', { class: 'pager' });

  async function loadStats() {
    const s = await api<{ total: number; bySubject: { subject: string; grade: number; n: number }[]; bySource?: { guru: number; bawaan: number }; imports: { filename: string; question_count: number }[] }>('/questions/stats');
    const by = new Map<string, number>();
    for (const r of s.bySubject) by.set(r.subject, (by.get(r.subject) ?? 0) + r.n);
    statsEl.replaceChildren(
      h('span', { class: 'chip biru' }, `Total ${s.total} soal`),
      h('span', { class: 'chip hijau', 'data-stat': 'guru' }, `Soal guru: ${s.bySource?.guru ?? 0}`),
      h('span', { class: 'chip kuning', 'data-stat': 'bawaan' }, `Soal bawaan: ${s.bySource?.bawaan ?? 0}`),
      ...[...by].map(([k, n]) => h('span', { class: 'chip abu' }, `${k}: ${n}`)),
    );
  }

  async function load() {
    const qs = new URLSearchParams({ page: String(state.page), pageSize: String(state.pageSize) });
    if (state.search) qs.set('search', state.search);
    if (state.subject) qs.set('subject', state.subject);
    if (state.grade) qs.set('grade', state.grade);
    if (state.type) qs.set('type', state.type);
    if (state.source) qs.set('source', state.source);
    if (state.difficulty) qs.set('difficulty', state.difficulty);
    const r = await api<{ total: number; page: number; pageSize: number; items: Q[] }>(`/questions?${qs}`);
    tbody.replaceChildren(
      ...(r.items.length
        ? r.items.map((q) => {
            const cb = h('input', { type: 'checkbox', checked: selected.has(q.id), style: 'width:22px;height:22px' }) as HTMLInputElement;
            cb.addEventListener('change', () => (cb.checked ? selected.add(q.id) : selected.delete(q.id)));
            return h(
              'tr',
              null,
              h('td', null, cb),
              h(
                'td',
                null,
                h('div', { style: 'font-weight:800' }, q.image || q.optionImages?.some(Boolean) ? '🖼️ ' : '', q.stimulus ? '📖 ' : '', plainText(q.prompt), q.source === 'bawaan' ? h('span', { class: 'chip kuning', style: 'margin-left:6px;font-size:11px' }, 'Bawaan') : null),
                h('div', { class: 'muted', style: 'font-size:13px' }, `Kunci: ${plainText(keyText(q))} · ${q.difficulty}`),
              ),
              h('td', null, q.subject, h('div', { class: 'muted', style: 'font-size:13px' }, q.topic)),
              h('td', null, `Kls ${q.grade}`),
              h('td', null, h('span', { class: 'chip ungu' }, TYPE_LABEL[q.type])),
              h('td', null, String(q.points)),
              h('td', null, btn('Ubah', 'kecil putih', () => editor(q))),
            );
          })
        : [h('tr', null, h('td', { colspan: 7, class: 'muted' }, 'Tidak ada soal yang cocok.'))]),
    );
    const pages = Math.max(1, Math.ceil(r.total / r.pageSize));
    pager.replaceChildren(
      h('span', { class: 'muted', style: 'font-weight:800' }, `${r.total} soal · halaman ${r.page}/${pages}`),
      btn('‹ Sebelumnya', 'kecil putih', async () => {
        state.page = Math.max(1, state.page - 1);
        await load();
      }, { disabled: r.page <= 1 }),
      btn('Berikutnya ›', 'kecil putih', async () => {
        state.page = Math.min(pages, state.page + 1);
        await load();
      }, { disabled: r.page >= pages }),
    );
  }

  const refresh = async () => {
    await Promise.all([load(), loadStats()]);
  };

  // ---------- editor soal ----------
  function editor(q?: Q) {
    const err = h('div', { class: 'err' });
    const subject = h('select', { class: 'in' }, ...SUBJECTS.map((s) => h('option', { value: s, selected: q?.subject === s }, s))) as HTMLSelectElement;
    const grade = h('select', { class: 'in' }, ...[1, 2, 3, 4, 5, 6].map((g) => h('option', { value: String(g), selected: (q?.grade ?? 5) === g }, `Kelas ${g}`))) as HTMLSelectElement;
    const type = h('select', { class: 'in' }, ...(Object.keys(TYPE_LABEL) as QuestionType[]).map((t) => h('option', { value: t, selected: q?.type === t }, TYPE_LABEL[t]))) as HTMLSelectElement;
    const topic = h('input', { class: 'in', value: q?.topic ?? '', maxlength: 200 }) as HTMLInputElement;
    const prompt = h('textarea', { class: 'in', maxlength: PROMPT_MAX }, q?.prompt ?? '') as HTMLTextAreaElement;
    const stimulus = h('textarea', { class: 'in', maxlength: STIMULUS_MAX, style: 'min-height:60px' }, q?.stimulus ?? '') as HTMLTextAreaElement;
    const points = h('input', { class: 'in', type: 'number', min: '10', max: '1000', step: '10', value: String(q?.points ?? 100) }) as HTMLInputElement;
    const difficulty = h('select', { class: 'in' }, ...['mudah', 'sedang', 'sulit'].map((d) => h('option', { value: d, selected: (q?.difficulty ?? 'sedang') === d }, d))) as HTMLSelectElement;
    const explanation = h('textarea', { class: 'in', maxlength: 1000, style: 'min-height:70px' }, q?.explanation ?? '') as HTMLTextAreaElement;
    let image: string | null = q?.image ?? null;
    const imgPrev = h('div', { class: 'row', style: 'gap:8px;align-items:center' });
    const imgFile = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', class: 'in', 'data-field': 'image' }) as HTMLInputElement;
    const showImg = (): void =>
      imgPrev.replaceChildren(
        ...(image
          ? [h('img', { src: image, alt: 'Gambar soal', style: 'max-height:120px;max-width:220px;border-radius:10px;border:1px solid #dbe7f5' }), btn('Hapus gambar', 'putih kecil', () => {
              image = null;
              showImg();
            })]
          : [h('span', { class: 'muted' }, 'Tanpa gambar')]),
      );
    imgFile.addEventListener('change', async () => {
      const f = imgFile.files?.[0];
      if (!f) return;
      try {
        image = await shrinkImage(f);
        showImg();
      } catch {
        toast('Gambar tidak dapat dipakai (terlalu besar atau rusak)', true);
      }
    });
    showImg();
    // isian per tipe
    const opts = h('textarea', { class: 'in', placeholder: 'Satu opsi per baris (2–8 opsi)' }, q?.type === 'pg' || q?.type === 'pgk' || q?.type === 'kategori' ? q.options.join('\n') : '') as HTMLTextAreaElement;
    // kunci ditulis seperti di naskah soal: B · A, C · B, S, B
    const letters = (idx: number[]) => idx.map((i) => 'ABCDEFGH'[i]).join(', ');
    const optKey = h('input', { class: 'in', value: q?.key.type === 'pg' ? letters([q.key.index]) : q?.key.type === 'pgk' ? letters(q.key.indices) : q?.key.type === 'kategori' ? q.key.values.map((v) => (v ? 'S' : 'B')).join(', ') : 'A' }) as HTMLInputElement;
    const labels = h('input', { class: 'in', value: q?.type === 'kategori' ? q.right.join('/') : 'Benar/Salah' }) as HTMLInputElement;
    const optsText = h('span');
    const keyHint = h('span');
    const labelField = h('label', { class: 'f' }, 'Dua label', labels);
    const optBlock = h('div', { class: 'col' }, h('label', { class: 'f' }, optsText, opts), h('label', { class: 'f' }, keyHint, optKey), labelField);
    const bsKey = h('select', { class: 'in' }, h('option', { value: '1', selected: q?.key.type === 'bs' && q.key.value }, 'Benar'), h('option', { value: '0', selected: q?.key.type === 'bs' && !q.key.value }, 'Salah')) as HTMLSelectElement;
    const isianKey = h('input', { class: 'in', placeholder: 'Jawaban diterima, pisahkan dengan ;  mis. 12; dua belas', value: q?.key.type === 'isian' ? q.key.accepted.join('; ') : '' }) as HTMLInputElement;
    const pairs = h('textarea', { class: 'in', placeholder: 'Satu pasangan per baris: kiri = kanan (2–5 pasangan)' }, q?.type === 'jodoh' && q.key.type === 'jodoh' ? q.options.map((l, i) => `${l} = ${q.right[(q.key as { pairs: number[] }).pairs[i]!] ?? ''}`).join('\n') : '') as HTMLTextAreaElement;
    const per = {
      pg: optBlock,
      pgk: optBlock,
      kategori: optBlock,
      bs: h('label', { class: 'f' }, 'Kunci', bsKey),
      isian: h('label', { class: 'f' }, 'Jawaban yang diterima', isianKey),
      jodoh: h('label', { class: 'f' }, 'Pasangan', pairs),
    };
    const perWrap = h('div');
    const showPer = () => {
      const t = type.value as QuestionType;
      optsText.textContent = t === 'kategori' ? 'Pernyataan (satu per baris)' : 'Opsi jawaban (satu per baris)';
      keyHint.textContent = t === 'kategori' ? 'Kunci tiap pernyataan, berurutan: B atau S (mis. B, S, B)' : t === 'pgk' ? 'Huruf semua opsi yang benar (mis. A, C)' : 'Huruf opsi yang benar (mis. B)';
      labelField.style.display = t === 'kategori' ? '' : 'none';
      perWrap.replaceChildren(per[t]);
    };
    type.addEventListener('change', showPer);
    showPer();

    const collect = (): QIn => {
      const t = type.value as QuestionType;
      let options: string[] = [];
      let right: string[] = [];
      let key: AnswerKey;
      if (t === 'pg' || t === 'pgk' || t === 'kategori') {
        // baris kosong dipertahankan bila pilihannya berupa gambar
        options = opts.value.split('\n').map((s) => s.trim());
        while (options.length && !options[options.length - 1] && !q?.optionImages?.[options.length - 1]) options.pop();
        const ks = optKey.value.toUpperCase().split(/[\s,;]+/).filter(Boolean);
        const idx = ks.map((k) => (k.length === 1 ? 'ABCDEFGH'.indexOf(k) : -1));
        if (t === 'pg') key = { type: 'pg', index: ks.length === 1 ? idx[0]! : -1 };
        else if (t === 'pgk') key = { type: 'pgk', indices: [...new Set(idx)].sort((a, b) => a - b) };
        else {
          key = { type: 'kategori', values: ks.map((k) => (k === 'B' || k === 'BENAR' ? 0 : k === 'S' || k === 'SALAH' ? 1 : -1)) };
          right = labels.value.split('/').map((s) => s.trim());
        }
      } else if (t === 'bs') key = { type: 'bs', value: bsKey.value === '1' };
      else if (t === 'isian') key = { type: 'isian', accepted: isianKey.value.split(';').map((s) => s.trim()).filter(Boolean) };
      else {
        const rows = pairs.value.split('\n').map((s) => s.split('=').map((x) => x.trim())).filter((r) => r.length === 2 && r[0] && r[1]);
        options = rows.map((r) => r[0]!);
        right = rows.map((r) => r[1]!);
        key = { type: 'jodoh', pairs: rows.map((_, i) => i) };
      }
      return { subject: subject.value, grade: Number(grade.value), phase: Number(grade.value) <= 2 ? 'A' : Number(grade.value) <= 4 ? 'B' : 'C', topic: topic.value.trim(), learningOutcome: q?.learningOutcome ?? '', type: t, prompt: prompt.value.trim(), stimulus: stimulus.value.trim(), optionImages: q?.optionImages?.some(Boolean) && options.length === q.options.length ? q.optionImages : [], options, right, key, explanation: explanation.value.trim(), difficulty: difficulty.value as Q['difficulty'], points: Number(points.value), world: q?.world ?? 'semua', image };
    };
    const m = modal(
      h(
        'div',
        { class: 'card col' },
        h('h2', null, q ? 'Ubah Soal' : 'Tambah Soal'),
        h('div', { class: 'grid', style: 'grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px' }, h('label', { class: 'f' }, 'Mata pelajaran', subject), h('label', { class: 'f' }, 'Kelas', grade), h('label', { class: 'f' }, 'Tipe soal', type), h('label', { class: 'f' }, 'Topik', topic), h('label', { class: 'f' }, 'Poin', points), h('label', { class: 'f' }, 'Tingkat kesulitan', difficulty)),
        h('label', { class: 'f' }, 'Bacaan (opsional, tampil sebelum pertanyaan)', stimulus),
        h('label', { class: 'f' }, 'Pertanyaan', prompt),
        h('label', { class: 'f' }, 'Gambar (opsional, otomatis diperkecil)', imgFile, imgPrev),
        perWrap,
        h('label', { class: 'f' }, 'Pembahasan (ditampilkan setelah menjawab)', explanation),
        err,
        h(
          'div',
          { class: 'row' },
          q
            ? btn('Hapus', 'merah', async () => {
                if (!confirm('Hapus soal ini?')) return;
                await api('/questions/delete', { method: 'POST', json: { ids: [q.id] } });
                m.close();
                toast('Soal dihapus');
                await refresh();
              })
            : null,
          h('div', { class: 'grow' }),
          btn('Batal', 'putih', () => m.close()),
          btn('Simpan', 'hijau', async () => {
            const body = collect();
            const errors = validateQuestion(body);
            if (errors.length) return void (err.textContent = errors.join(' · '));
            await api(q ? `/questions/${q.id}` : '/questions', { method: q ? 'PUT' : 'POST', json: body });
            m.close();
            toast('Soal disimpan');
            await refresh();
          }),
        ),
      ),
    );
  }

  // ---------- filter ----------
  const search = h('input', { class: 'in', placeholder: 'Cari pertanyaan atau topik…', style: 'max-width:320px' }) as HTMLInputElement;
  let deb = 0;
  search.addEventListener('input', () => {
    clearTimeout(deb);
    deb = window.setTimeout(() => {
      state.search = search.value.trim();
      state.page = 1;
      void load();
    }, 300);
  });
  const sel = (key: 'subject' | 'grade' | 'type' | 'source' | 'difficulty', first: string, opts: [string, string][]) => {
    const s = h('select', { class: 'in', style: 'max-width:220px' }, h('option', { value: '' }, first), ...opts.map(([v, l]) => h('option', { value: v }, l))) as HTMLSelectElement;
    s.addEventListener('change', () => {
      state[key] = s.value;
      state.page = 1;
      void load();
    });
    return s;
  };

  await refresh();
  return h(
    'main',
    null,
    h(
      'div',
      { class: 'row' },
      h('h1', { class: 'grow' }, 'Bank Soal'),
      btn('+ Tambah Soal', 'hijau', () => editor()),
      btn('Unggah Soal (Word/Excel/AI)', 'biru', () => importer(refresh)),
      btn('Muat Soal Bawaan', 'kuning', async () => {
        const r = await api<{ inserted?: number }>('/questions/sample', { method: 'POST' });
        toast(`Soal bawaan EDUVERSE dimuat${r.inserted !== undefined ? ` (${r.inserted})` : ''} — hanya dipakai bila sesi memilih sumber "Soal Bawaan" atau "Gabungan"`);
        await refresh();
      }),
      btn('Hapus Soal Bawaan', 'putih', async () => {
        if (!confirm('Hapus semua soal bawaan EDUVERSE dari bank Anda? Soal buatan Anda tidak terhapus, dan hasil sesi lama tetap utuh.')) return;
        const r = await api<{ deleted: number }>('/questions/delete-bawaan', { method: 'POST' });
        toast(`${r.deleted} soal bawaan dihapus`);
        await refresh();
      }),
    ),
    statsEl,
    h(
      'div',
      { class: 'card col' },
      h(
        'div',
        { class: 'row' },
        search,
        sel('subject', 'Semua mapel', SUBJECTS.map((s) => [s, s])),
        sel('grade', 'Semua kelas', [1, 2, 3, 4, 5, 6].map((g) => [String(g), `Kelas ${g}`])),
        sel('type', 'Semua tipe', Object.entries(TYPE_LABEL)),
        sel('source', 'Semua asal', [['guru', 'Soal guru'], ['bawaan', 'Soal bawaan']]),
        sel('difficulty', 'Semua kesulitan', [['mudah', 'Mudah'], ['sedang', 'Sedang'], ['sulit', 'Sulit']]),
        h('div', { class: 'grow' }),
        btn('Hapus Terpilih', 'merah kecil', async () => {
          if (!selected.size) return toast('Belum ada soal terpilih', true);
          if (!confirm(`Hapus ${selected.size} soal?`)) return;
          await api('/questions/delete', { method: 'POST', json: { ids: [...selected] } });
          selected.clear();
          toast('Soal dihapus');
          await refresh();
        }),
      ),
      h('div', { class: 'tablewrap' }, h('table', null, h('thead', null, h('tr', null, ...['', 'Pertanyaan', 'Mapel / Topik', 'Kelas', 'Tipe', 'Poin', ''].map((t) => h('th', null, t)))), tbody)),
      pager,
    ),
  );
}
