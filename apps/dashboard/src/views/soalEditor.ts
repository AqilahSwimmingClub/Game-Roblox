/** Kotak "Tambah soal / Ubah soal": pilihan jawaban ditandai langsung di barisnya, gambar per pilihan, dan pratinjau layar siswa. */
import { SUBJECTS, OPTIONS_MAX, OPTION_MAX, OPTION_IMAGE_MAX, PROMPT_MAX, STIMULUS_MAX, validateQuestion, type AnswerKey, type QuestionRecord, type QuestionType } from '@eduverse/shared';
import { h, api, btn, toast, modal } from '../lib.js';
import { rich } from '../rich.js';
import { shrinkImage } from './soalGambar.js';
import type { QIn } from './soalTampil.js';

const TYPES: [QuestionType, string][] = [
  ['pg', 'Pilihan ganda, satu jawaban benar'],
  ['pgk', 'Pilihan ganda kompleks, beberapa jawaban benar'],
  ['kategori', 'Benar/Salah untuk setiap pernyataan'],
  ['bs', 'Benar/Salah, satu pernyataan'],
  ['isian', 'Isian singkat'],
  ['jodoh', 'Menjodohkan'],
];
const HURUF = 'ABCDEFGH';
const LIST_TYPES: QuestionType[] = ['pg', 'pgk', 'kategori'];

export interface PaketRef {
  subject: string;
  grade: number;
  topic: string;
}

export function soalEditor(paket: PaketRef, q: QuestionRecord | undefined, done: (saved: PaketRef) => Promise<void> | void) {
  const s = {
    type: (q?.type ?? 'pg') as QuestionType,
    stimulus: q?.stimulus ?? '',
    prompt: q?.prompt ?? '',
    image: q?.image ?? null,
    options: q && LIST_TYPES.includes(q.type) ? q.options.map((t, i) => ({ t, img: q.optionImages?.[i] ?? null })) : [0, 1, 2, 3].map(() => ({ t: '', img: null as string | null })),
    /** Indeks pilihan benar (pg/pgk) atau nilai 0/1 tiap pernyataan (kategori). */
    key: q?.key.type === 'pg' ? [q.key.index] : q?.key.type === 'pgk' ? [...q.key.indices] : q?.key.type === 'kategori' ? [...q.key.values] : ([] as number[]),
    labels: q?.type === 'kategori' ? [...q.right] : ['Benar', 'Salah'],
    bs: q?.key.type === 'bs' ? q.key.value : true,
    accepted: q?.key.type === 'isian' ? q.key.accepted.join('; ') : '',
    pairs: q?.key.type === 'jodoh' ? q.options.map((l, i) => [l, q.right[(q.key as { pairs: number[] }).pairs[i]!] ?? ''] as [string, string]) : ([['', ''], ['', ''], ['', '']] as [string, string][]),
  };
  const err = h('p', { class: 'err', role: 'alert' });

  const type = h('select', { class: 'in', 'data-field': 'type' }, ...TYPES.map(([v, l]) => h('option', { value: v, selected: v === s.type }, l))) as HTMLSelectElement;
  const area = (rows: number, value: string, max: number, on: (v: string) => void, attrs: Record<string, unknown> = {}) => {
    const t = h('textarea', { class: 'in', rows: String(rows), maxlength: max, ...attrs }, value) as HTMLTextAreaElement;
    t.addEventListener('input', () => on(t.value));
    return t;
  };
  const look = h('div');
  const drawLook = () => look.replaceChildren(...(/[{|*_]/.test(s.prompt + s.stimulus) ? [h('div', { class: 'lihat' }, h('small', null, 'Yang dilihat siswa'), s.stimulus ? rich(s.stimulus) : null, rich(s.prompt))] : []));
  const stimulus = area(3, s.stimulus, STIMULUS_MAX, (v) => ((s.stimulus = v), drawLook()), { 'data-field': 'stimulus' });
  const prompt = area(3, s.prompt, PROMPT_MAX, (v) => ((s.prompt = v), drawLook()), { 'data-field': 'prompt', required: true });

  /** Tombol berkas gambar; hasilnya sudah diperkecil di perangkat guru. */
  const pickImage = (label: string, has: boolean, set: (d: string | null) => void, size?: number, max?: number) => {
    const i = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', 'aria-label': label }) as HTMLInputElement;
    i.addEventListener('change', async () => {
      const f = i.files?.[0];
      if (!f) return;
      try {
        set(await shrinkImage(f, size, max));
      } catch {
        toast('Gambar tidak dapat dipakai (terlalu besar atau rusak)', true);
      }
    });
    return h('span', { class: 'btn kecil unggah' }, has ? 'Ganti gambar' : label, i);
  };
  const picBox = h('div', { class: 'aksi', style: 'align-items:center' });
  const drawPic = () => {
    const set = (d: string | null) => {
      s.image = d;
      drawPic();
    };
    picBox.replaceChildren(...(s.image ? [h('img', { class: 'gambar-soal', src: s.image, alt: 'Gambar soal' })] : []), pickImage('Tambah gambar soal', !!s.image, set), ...(s.image ? [btn('Buang gambar', 'kecil', () => set(null))] : []));
  };

  const answers = h('fieldset');
  function drawAnswers() {
    const t = s.type;
    if (LIST_TYPES.includes(t)) {
      const kat = t === 'kategori';
      answers.replaceChildren(
        h('legend', null, kat ? 'Pernyataan dan kuncinya' : t === 'pgk' ? 'Pilihan jawaban, tandai semua yang benar' : 'Pilihan jawaban, tandai yang benar'),
        ...(kat
          ? [
              h(
                'div',
                { class: 'kisi' },
                ...[0, 1].map((n) => {
                  const i = h('input', { class: 'in', value: s.labels[n] ?? '', maxlength: 40 }) as HTMLInputElement;
                  i.addEventListener('change', () => {
                    s.labels[n] = i.value;
                    drawAnswers();
                  });
                  return h('label', { class: 'f' }, `Label ${n + 1}`, i);
                }),
              ),
            ]
          : []),
        ...s.options.map((o, i) => {
          let mark: HTMLElement;
          if (kat) {
            const sel = h('select', { class: 'in', 'aria-label': `Kunci pernyataan ${i + 1}` }, ...s.labels.map((l, n) => h('option', { value: String(n), selected: (s.key[i] ?? 0) === n }, l))) as HTMLSelectElement;
            s.key[i] ??= 0;
            sel.addEventListener('change', () => (s.key[i] = Number(sel.value)));
            mark = sel;
          } else {
            const c = h('input', { type: t === 'pg' ? 'radio' : 'checkbox', name: 'kunci', checked: s.key.includes(i), 'aria-label': `Pilihan ${HURUF[i]} benar` }) as HTMLInputElement;
            c.addEventListener('change', () => (s.key = t === 'pg' ? [i] : c.checked ? [...s.key, i] : s.key.filter((x) => x !== i)));
            mark = h('label', { class: 'pilih' }, c, HURUF[i]!);
          }
          const text = area(1, o.t, OPTION_MAX, (v) => (o.t = v), { 'aria-label': kat ? `Pernyataan ${i + 1}` : `Pilihan ${HURUF[i]}` });
          const set = (d: string | null) => {
            o.img = d;
            drawAnswers();
          };
          return h(
            'div',
            { class: 'opsi-edit' },
            mark,
            text,
            o.img ? btn('Buang gambar', 'kecil', () => set(null)) : pickImage('Gambar', false, set, 320, OPTION_IMAGE_MAX),
            btn('Hapus', 'kecil', () => {
              s.options.splice(i, 1);
              s.key = kat ? s.key.filter((_, x) => x !== i) : s.key.filter((x) => x !== i).map((x) => (x > i ? x - 1 : x));
              drawAnswers();
            }, { disabled: s.options.length <= 2, 'aria-label': `Hapus baris ${i + 1}` }),
            o.img ? h('img', { src: o.img, alt: `Gambar pilihan ${i + 1}` }) : null,
          );
        }),
        h('p', { style: 'margin:.7rem 0 0' }, btn(kat ? 'Tambah pernyataan' : 'Tambah pilihan', 'kecil', () => {
          s.options.push({ t: '', img: null });
          drawAnswers();
        }, { disabled: s.options.length >= OPTIONS_MAX })),
      );
    } else if (t === 'bs') {
      answers.replaceChildren(
        h('legend', null, 'Kunci jawaban'),
        h('div', { class: 'row', style: 'gap:1.4rem' }, ...[true, false].map((v) => {
          const c = h('input', { type: 'radio', name: 'kunci', checked: s.bs === v }) as HTMLInputElement;
          c.addEventListener('change', () => (s.bs = v));
          return h('label', { class: 'check' }, c, v ? 'Benar' : 'Salah');
        })),
      );
    } else if (t === 'isian') {
      const i = h('input', { class: 'in', value: s.accepted, placeholder: '12; dua belas' }) as HTMLInputElement;
      i.addEventListener('input', () => (s.accepted = i.value));
      answers.replaceChildren(h('legend', null, 'Kunci jawaban'), h('label', { class: 'f' }, 'Jawaban yang diterima', i, h('small', null, 'Pisahkan dengan titik koma bila ada beberapa cara menulis.')));
    } else {
      answers.replaceChildren(
        h('legend', null, 'Pasangan yang benar'),
        ...s.pairs.map((p, i) => {
          const side = (n: 0 | 1) => {
            const x = h('input', { class: 'in', value: p[n], 'aria-label': `${n ? 'Kanan' : 'Kiri'} ${i + 1}` }) as HTMLInputElement;
            x.addEventListener('input', () => (p[n] = x.value));
            return x;
          };
          return h('div', { class: 'row', style: 'flex-wrap:nowrap;margin-top:.5rem' }, side(0), h('b', null, '→'), side(1), btn('Hapus', 'kecil', () => {
            s.pairs.splice(i, 1);
            drawAnswers();
          }, { disabled: s.pairs.length <= 2 }));
        }),
        h('p', { style: 'margin:.7rem 0 0' }, btn('Tambah pasangan', 'kecil', () => {
          s.pairs.push(['', '']);
          drawAnswers();
        }, { disabled: s.pairs.length >= 5 })),
      );
    }
  }
  type.addEventListener('change', () => {
    const from = s.type;
    s.type = type.value as QuestionType;
    if (s.type === 'kategori' || from === 'kategori') s.key = [];
    if (s.type === 'pg') s.key = s.key.slice(0, 1);
    drawAnswers();
  });

  // ---------- rincian yang jarang diubah ----------
  const points = h('input', { class: 'in', type: 'number', min: '10', max: '1000', step: '10', value: String(q?.points ?? 100) }) as HTMLInputElement;
  const difficulty = h('select', { class: 'in' }, ...['mudah', 'sedang', 'sulit'].map((d) => h('option', { value: d, selected: (q?.difficulty ?? 'sedang') === d }, d))) as HTMLSelectElement;
  const subject = h('select', { class: 'in' }, ...[...new Set([...SUBJECTS, paket.subject])].map((x) => h('option', { value: x, selected: x === (q?.subject ?? paket.subject) }, x))) as HTMLSelectElement;
  const grade = h('select', { class: 'in' }, ...[1, 2, 3, 4, 5, 6].map((g) => h('option', { value: String(g), selected: (q?.grade ?? paket.grade) === g }, `Kelas ${g}`))) as HTMLSelectElement;
  const topic = h('input', { class: 'in', value: q?.topic ?? paket.topic, maxlength: 200 }) as HTMLInputElement;
  const explanation = area(2, q?.explanation ?? '', 1000, () => undefined);

  const collect = (): QIn => {
    const t = s.type;
    let options: string[] = [];
    let right: string[] = [];
    let optionImages: (string | null)[] = [];
    let key: AnswerKey;
    if (LIST_TYPES.includes(t)) {
      options = s.options.map((o) => o.t.trim());
      if (s.options.some((o) => o.img)) optionImages = s.options.map((o) => o.img);
      if (t === 'pg') key = { type: 'pg', index: s.key[0] ?? -1 };
      else if (t === 'pgk') key = { type: 'pgk', indices: [...new Set(s.key)].sort((a, b) => a - b) };
      else {
        right = s.labels.map((l) => l.trim());
        key = { type: 'kategori', values: options.map((_, i) => s.key[i] ?? 0) };
      }
    } else if (t === 'bs') key = { type: 'bs', value: s.bs };
    else if (t === 'isian') key = { type: 'isian', accepted: s.accepted.split(';').map((x) => x.trim()).filter(Boolean) };
    else {
      const rows = s.pairs.map((p) => p.map((x) => x.trim())).filter((p) => p[0] && p[1]);
      options = rows.map((p) => p[0]!);
      right = rows.map((p) => p[1]!);
      key = { type: 'jodoh', pairs: rows.map((_, i) => i) };
    }
    const g = Number(grade.value);
    return {
      subject: subject.value,
      grade: g,
      phase: g <= 2 ? 'A' : g <= 4 ? 'B' : 'C',
      topic: topic.value.trim(),
      learningOutcome: q?.learningOutcome ?? '',
      type: t,
      prompt: s.prompt.trim(),
      stimulus: s.stimulus.trim(),
      optionImages,
      options,
      right,
      key,
      explanation: explanation.value.trim(),
      difficulty: difficulty.value as QuestionRecord['difficulty'],
      points: Number(points.value),
      world: q?.world ?? 'semua',
      image: s.image,
    };
  };
  const save = async (): Promise<PaketRef | null> => {
    const body = collect();
    const errors = validateQuestion(body);
    if (LIST_TYPES.includes(s.type) && !s.key.length) errors.unshift('Tandai dulu jawaban yang benar');
    if (errors.length) {
      err.textContent = [...new Set(errors)].filter((e) => !s.key.length || e !== 'Kunci tidak cocok dengan opsi').join(' · ');
      return null;
    }
    await api(q ? `/questions/${q.id}` : '/questions', { method: q ? 'PUT' : 'POST', json: body });
    m.close();
    toast('Soal disimpan');
    const ref = { subject: body.subject, grade: body.grade, topic: body.topic };
    await done(ref);
    return ref;
  };

  drawPic();
  drawAnswers();
  drawLook();
  const m = modal(
    h(
      'div',
      { class: 'card col', role: 'dialog', 'aria-label': q ? 'Ubah soal' : 'Tambah soal' },
      h('h2', null, q ? 'Ubah soal' : 'Tambah soal'),
      h('label', { class: 'f' }, 'Bentuk soal', type),
      h('label', { class: 'f' }, 'Bacaan atau keterangan (boleh kosong)', stimulus),
      picBox,
      h('label', { class: 'f' }, 'Pertanyaan', prompt, h('small', null, 'Tulis {3/4} untuk pecahan, {2 1/2} untuk pecahan campuran, **tebal**, *miring*, __garis bawah__. Baris berawalan | menjadi tabel.')),
      look,
      answers,
      h('label', { class: 'f' }, 'Pembahasan (tampil setelah siswa menjawab, boleh kosong)', explanation),
      h('div', { class: 'kisi' }, h('label', { class: 'f' }, 'Poin', points), h('label', { class: 'f' }, 'Tingkat kesulitan', difficulty)),
      h('details', null, h('summary', null, 'Pindahkan ke paket lain'), h('div', { class: 'kisi', style: 'margin-top:.5rem' }, h('label', { class: 'f' }, 'Judul paket', topic), h('label', { class: 'f' }, 'Mata pelajaran', subject), h('label', { class: 'f' }, 'Kelas', grade))),
      err,
      h(
        'div',
        { class: 'kaki-dialog' },
        btn('Batal', '', () => m.close()),
        q ? null : btn('Simpan, lalu tambah lagi', '', async () => {
          const ref = await save();
          if (ref) soalEditor(ref, undefined, done);
        }),
        btn('Simpan soal', 'utama', async () => void (await save())),
      ),
    ),
    true,
  );
}
