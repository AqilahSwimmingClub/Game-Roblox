/** Unggah soal seperti di aplikasi CBT: berkas Word/Excel/CSV/JSON (boleh dengan berkas kunci terpisah), teks atau sel tempelan, atau bantuan AI. */
import { SUBJECTS, OPTION_IMAGE_MAX, QUESTION_TYPE_LABEL, aiPrompt, validateQuestion } from '@eduverse/shared';
import { h, api, btn, toast, modal, download } from '../lib.js';
import { rich } from '../rich.js';
import { cetakPng, gambarkan } from '../lukis.js';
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
  /** Gambar yang diminta AI dan belum terpasang: ilustrasi (dilukis server bila tersedia) atau foto asli. */
  cari?: { jenis: 'ilustrasi' | 'foto'; isi: string; inggris: string };
  melukis?: boolean;
  gagalLukis?: string;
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
  const cek = (label: string, checked: boolean, field: string) => {
    const i = h('input', { type: 'checkbox', checked, style: 'width:22px;height:22px;flex:none', 'data-field': field }) as HTMLInputElement;
    return { i, el: h('label', { class: 'row', style: 'gap:8px;font-weight:600;flex-wrap:nowrap' }, i, label) };
  };
  const mode = h('select', { class: 'in', 'data-field': 'mode' }, h('option', { value: 'baru' }, 'Buat soal baru'), h('option', { value: 'berkas' }, 'Rapikan soal dari PDF, foto, atau Word saya')) as HTMLSelectElement;
  const output = h('select', { class: 'in', 'data-field': 'output' }, h('option', { value: 'tempel' }, 'Teks, untuk disalin dan ditempel'), h('option', { value: 'word' }, 'Berkas Word, untuk diunggah')) as HTMLSelectElement;
  const materi = h('input', { class: 'in', maxlength: 300, placeholder: 'mis. Bab 7, bangun ruang kubus dan balok', 'data-field': 'materi' }) as HTMLInputElement;
  const count = h('input', { class: 'in', type: 'number', min: '1', max: '50', value: '20', 'data-field': 'count' }) as HTMLInputElement;
  const level = h(
    'select',
    { class: 'in', 'data-field': 'level' },
    ...[['campuran mudah, sedang, dan sulit', 'Campuran'], ['mudah', 'Mudah'], ['sedang', 'Sedang'], ['sulit, soal cerita dan penalaran', 'Sulit']].map(([v, t]) => h('option', { value: v! }, t!)),
  ) as HTMLSelectElement;
  const mixed = cek('Sertakan PG kompleks dan Benar/Salah', false, 'mixed');
  const images = cek('Sertakan gambar (menyesuaikan mata pelajaran)', true, 'images');
  const promptText = h('textarea', { class: 'in', readonly: true, style: 'min-height:180px;font-size:13px', 'data-field': 'prompt' }) as HTMLTextAreaElement;
  const kabar = h('p', { class: 'muted', role: 'status', style: 'margin:0' });
  let gambarAI = false; // server punya pelukis ilustrasi?
  const gambarSiap = api<{ aktif: boolean }>('/questions/gambar-ai')
    .then((r) => {
      gambarAI = r.aktif;
      writePrompt();
    })
    .catch(() => undefined);
  const promptInput = () => ({
    mode: mode.value as 'baru' | 'berkas',
    output: output.value as 'tempel' | 'word',
    subject: subject.value,
    grade: Number(grade.value),
    topic: materi.value.trim() || topic.value.trim(),
    count: Math.min(50, Math.max(1, Number(count.value) || 20)),
    level: level.value,
    mixed: mixed.i.checked,
    images: images.i.checked,
  });
  const hanyaBaru = h(
    'div',
    { class: 'col' },
    h('label', { class: 'f' }, 'Materi', materi),
    h('div', { class: 'kisi' }, h('label', { class: 'f' }, 'Jumlah soal', count), h('label', { class: 'f' }, 'Tingkat', level)),
    mixed.el,
  );
  const lampirkan = h('p', { class: 'muted', style: 'margin:0' }, 'Lampirkan juga berkas soalmu di sana.');
  const writePrompt = () => {
    hanyaBaru.style.display = mode.value === 'baru' ? '' : 'none';
    lampirkan.style.display = mode.value === 'berkas' ? '' : 'none';
    kabar.textContent = '';
    promptText.value = aiPrompt({ ...promptInput(), illustrations: gambarAI });
  };
  for (const el of [mode, output, materi, count, level, mixed.i, images.i, subject, grade, topic]) el.addEventListener('input', writePrompt);
  writePrompt();
  /** Mapel, kelas, dan materi wajib supaya soal dari AI tidak melenceng. */
  const lengkap = () => {
    const kurang = !subject.value ? [subject, 'mata pelajaran'] : !grade.value ? [grade, 'kelas'] : mode.value === 'baru' && !promptInput().topic ? [materi, 'materi'] : null;
    if (!kurang) {
      if (!topic.value.trim() && materi.value.trim()) topic.value = materi.value.trim().slice(0, 200);
      return true;
    }
    (kurang[0] as HTMLElement).focus();
    toast(`Isi ${kurang[1] as string} dahulu`, true);
    return false;
  };
  const copyPrompt = btn('Salin perintah', 'kuning', async () => {
    if (!lengkap()) return;
    writePrompt();
    let ok = true;
    try {
      await navigator.clipboard.writeText(promptText.value);
    } catch {
      (promptText.closest('details') as HTMLDetailsElement).open = true;
      promptText.focus();
      promptText.select();
      ok = document.execCommand('copy');
    }
    kabar.textContent = ok ? 'Perintah tersalin. Buka ChatGPT, Gemini, atau AI lain, tempel, lalu kirim.' : 'Belum tersalin. Tekan lama pada teks perintah, lalu pilih Salin.';
  });
  const wordPrompt = btn('Unduh templat Word', 'putih', async () => {
    if (!lengkap()) return;
    const q = new URLSearchParams(Object.entries(promptInput()).map(([k, v]) => [k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v)]));
    await download(`/questions/template-ai.docx?${q}`, 'template-soal-ai.docx');
    kabar.textContent = 'Lampirkan berkas itu ke AI, lalu minta AI mengikuti petunjuk di dalamnya.';
  });
  const aiFile = h('input', { type: 'file', accept: '.docx,.txt,.md', 'data-field': 'ai-file', 'aria-label': 'Unggah berkas dari AI' }) as HTMLInputElement;
  aiFile.addEventListener('change', () => aiFile.files?.length && check.click());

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
      h('fieldset', { class: 'col' }, h('legend', null, '1. Isi kebutuhan soal'), h('div', { class: 'kisi' }, h('label', { class: 'f' }, 'Yang diminta ke AI', mode), h('label', { class: 'f' }, 'Bentuk jawaban AI', output)), hanyaBaru, images.el),
      h('fieldset', { class: 'col' }, h('legend', null, '2. Kirim ke AI'), h('p', { style: 'margin:0' }, 'Salin perintah ini, lalu tempel di ChatGPT, Gemini, atau AI lain.'), lampirkan, h('details', null, h('summary', null, 'Lihat isi perintah'), promptText), h('div', { class: 'row' }, copyPrompt, wordPrompt), kabar),
    ),
  };
  const sulitWrap = h('label', { class: 'f' }, 'Kesulitan', difficulty);
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const holder = h('div', { class: 'col' });
  let tab = 'berkas';
  const open = (id: string) => {
    tab = id;
    sulitWrap.style.display = id === 'ai' ? 'none' : ''; // tab AI memakai pilihan Tingkat
    tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === id)));
    pasteHelp.textContent = id === 'ai' ? 'Atau tempel seluruh jawaban AI di sini:' : 'Tempel sel yang disalin dari Excel/Google Sheets (beserta baris judul kolomnya), teks CSV/JSON, atau soal bernomor dengan pilihan A. B. C. D. dan baris "Kunci:".';
    holder.replaceChildren(
      panels[id]!,
      ...(id === 'ai'
        ? [h('fieldset', { class: 'col' }, h('legend', null, '3. Masukkan jawaban AI'), h('div', { class: 'row' }, h('span', { class: 'btn putih unggah' }, 'Unggah berkas dari AI', aiFile)), panels.tempel!, h('p', { class: 'muted', style: 'margin:0' }, 'Periksa lagi soal dan kuncinya sebelum disimpan. AI bisa salah hitung.'))]
        : []),
    );
    out.replaceChildren();
  };
  for (const [id, label] of [['berkas', 'Pilih berkas'], ['tempel', 'Tempel teks'], ['ai', 'Buat dengan AI']] as const) tabs.append(h('button', { type: 'button', role: 'tab', 'data-tab': id, onclick: () => open(id) }, label));

  const check = btn('Periksa soal', 'utama', async () => {
    const files = [...((tab === 'ai' ? aiFile : file).files ?? [])];
    aiFile.value = '';
    if (tab === 'berkas' && !files.length) return toast('Pilih berkas soalnya dulu', true);
    if (tab !== 'berkas' && !files.length && !paste.value.trim()) return toast(tab === 'ai' ? 'Unggah berkas atau tempel dulu jawaban AI di langkah 3' : 'Tempel teks soalnya dulu', true);
    if (!subject.value || !grade.value) return toast('Pilih mapel dan kelas dulu', true);
    try {
      localStorage.setItem(REMEMBER, JSON.stringify({ subject: subject.value, grade: grade.value }));
    } catch {
      /* mode privat */
    }
    const fd = new FormData();
    for (const [k, el] of Object.entries({ subject, grade, topic, difficulty })) fd.append(k, el.value);
    if (tab === 'ai') fd.set('difficulty', /^(mudah|sulit)/.exec(level.value)?.[1] ?? 'sedang');
    if (files.length) files.forEach((f) => fd.append('file', f));
    else fd.append('text', paste.value);
    const r = await api<Preview>('/questions/import/preview', { method: 'POST', body: fd });
    await gambarSiap;
    await attachImages(r);
    review(r);
  });

  /** Gambar dari Word, atau digambar di sini dari perintah AI ("lukis:sudut; besar=60" / "svg:<svg …>"). */
  async function sumber(id: string, images: Record<string, string>): Promise<string | Blob | null> {
    const svg = id.startsWith('lukis:') ? gambarkan(id.slice(6)) : id.startsWith('svg:') ? id.slice(4).replace(/[“”]/g, '"').replace(/[‘’]/g, "'") : null;
    return svg ? new Blob([(await cetakPng(svg)) as BlobPart], { type: 'image/png' }) : (images[id] ?? null);
  }

  /** Gambar dari Word diperkecil di perangkat guru, lalu dipasang ke soal/pilihannya. */
  async function attachImages(r: Preview) {
    const cache = new Map<string, Promise<string | null>>();
    const get = (id: string | null | undefined, size?: number, max?: number) => {
      if (!id) return Promise.resolve(null);
      const k = `${id}|${size ?? ''}`;
      if (!cache.has(k)) cache.set(k, sumber(id, r.images).then((src) => (src ? shrinkImage(src, size, max) : null)).catch(() => null));
      return cache.get(k)!;
    };
    for (const x of r.rows) {
      if (!x.question) continue;
      const minta = /^(ilustrasi|foto):([^|]*)\|?(.*)$/s.exec(x.imageId ?? '');
      if (minta) x.cari = { jenis: minta[1] as 'ilustrasi' | 'foto', isi: minta[2]!, inggris: minta[3]! };
      else if (x.imageId) {
        x.question.image = await get(x.imageId);
        if (!x.question.image) (x.notes ??= []).push('Gambarnya tidak bisa dibuat otomatis; pasang sendiri');
      }
      if (x.optionImageIds) {
        x.question.optionImages = await Promise.all(x.optionImageIds.map((id) => get(id, 320, OPTION_IMAGE_MAX)));
        if (x.optionImageIds.some((id, i) => id && !x.question!.optionImages![i])) x.errors = [...new Set([...x.errors, ...validateQuestion(x.question)])];
      }
    }
    r.images = {};
  }

  const kartu = new Map<Row, HTMLElement>();
  let segarkanSimpan = () => {};
  function segarkan(x: Row) {
    const lama = kartu.get(x);
    if (lama) lama.replaceWith(card(x));
    segarkanSimpan();
  }
  /** Lukis satu adegan untuk semua soal yang memakainya. Mengembalikan status galat yang membuat antrean berhenti. */
  async function lukis(rows: Row[], isi: string, inggris: string): Promise<boolean> {
    for (const x of rows) {
      x.melukis = true;
      x.gagalLukis = undefined;
      segarkan(x);
    }
    let gambar: string | null = null;
    let gagal = '';
    try {
      gambar = await shrinkImage((await api<{ gambar: string }>('/questions/gambar-ai', { method: 'POST', json: { isi, inggris } })).gambar);
    } catch (e) {
      gagal = (e as Error).message;
    }
    for (const x of rows) {
      x.melukis = false;
      if (gambar) x.question!.image = gambar;
      else x.gagalLukis = gagal;
      segarkan(x);
    }
    return !!gambar;
  }
  async function lukisSemua(rows: Row[]) {
    if (!gambarAI) return;
    const antre = new Map<string, Row[]>(); // bacaan yang dipakai beberapa soal cukup dilukis sekali
    for (const x of rows) if (x.question && !x.question.image && x.cari?.jenis === 'ilustrasi') antre.set(x.imageId!, [...(antre.get(x.imageId!) ?? []), x]);
    const tugas = [...antre.values()];
    let gagal = 0;
    const kerja = async () => {
      while (tugas.length && gagal < 2 && out.isConnected) {
        const t = tugas.shift()!;
        if (!(await lukis(t, t[0]!.cari!.isi, t[0]!.cari!.inggris))) gagal++;
      }
    };
    await Promise.all([kerja(), kerja()]);
  }

  function card(x: Row): HTMLElement {
    const el = buatKartu(x);
    kartu.set(x, el);
    return el;
  }
  function buatKartu(x: Row): HTMLElement {
    const q = x.question;
    if (!q) return h('div', { class: 'kartu-soal bad' }, h('b', null, `No/baris ${x.row}`), h('span', { class: 'err' }, x.errors.join(' · ')));
    const pic = h('div', null, q.image ? h('img', { src: q.image, alt: 'Gambar soal' }) : null);
    const pick = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', style: 'display:none' }) as HTMLInputElement;
    pick.addEventListener('change', async () => {
      const f = pick.files?.[0];
      if (!f) return;
      try {
        q.image = await shrinkImage(f);
        segarkan(x);
      } catch {
        toast('Gambar tidak dapat dipakai', true);
      }
    });
    const gambaran = h('textarea', { class: 'in', rows: 2, maxlength: 600, 'aria-label': 'Gambar yang diinginkan' }, x.cari?.isi ?? '') as HTMLTextAreaElement;
    return h(
      'div',
      { class: `kartu-soal preview-row${x.errors.length ? ' bad' : x.duplicate ? ' dup' : ''}` },
      h('div', { class: 'row', style: 'gap:6px' }, h('b', { class: 'grow' }, `No/baris ${x.row}`), h('span', { class: 'chip ungu' }, QUESTION_TYPE_LABEL[q.type]), h('span', { class: 'chip abu' }, `${q.points} poin`), x.duplicate ? h('span', { class: 'chip oranye' }, 'Sudah ada di bank') : null),
      ...soalIsi(q, pic),
      q.explanation ? h('div', { class: 'muted', style: 'font-size:14px' }, rich(`Pembahasan: ${q.explanation}`)) : null,
      x.errors.length ? h('div', { class: 'err' }, x.errors.join(' · ')) : null,
      ...[...(x.notes ?? []), ...(x.cari && !q.image && !x.melukis ? [`Perlu gambar: ${x.cari.isi}`] : [])].map((n) => h('div', { style: 'color:#9A5B00;font-weight:700;font-size:14px' }, `⚠️ ${n}`)),
      x.melukis ? h('div', { class: 'muted', role: 'status' }, 'Sedang membuat gambar…') : null,
      x.gagalLukis ? h('div', { class: 'err' }, x.gagalLukis) : null,
      h(
        'div',
        { class: 'row' },
        btn(q.image ? 'Ganti gambar' : 'Pasang gambar', 'kecil', () => pick.click()),
        q.image
          ? btn('Buang gambar', 'kecil', () => {
              q.image = null;
              segarkan(x);
            })
          : null,
        !q.image && x.cari ? h('a', { class: 'btn kecil', target: '_blank', rel: 'noopener noreferrer', href: `https://www.google.com/search?tbm=isch&tbs=il:cl&q=${encodeURIComponent(x.cari.isi)}` }, 'Cari foto') : null,
        pick,
      ),
      gambarAI && !x.melukis ? h('details', null, h('summary', null, 'Buat gambar otomatis'), h('div', { class: 'col', style: 'margin-top:8px' }, gambaran, btn('Buat gambar', 'kecil', async () => {
        const isi = gambaran.value.trim();
        if (!isi) return toast('Tulis dahulu gambarnya, misalnya: anak membeli roti di kantin', true);
        const inggris = isi === x.cari?.isi ? x.cari.inggris : '';
        x.cari = { jenis: 'ilustrasi', isi, inggris };
        await lukis([x], isi, inggris);
      }))) : null,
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
    let simpan: HTMLElement;
    kartu.clear();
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
      (simpan = btn(`Simpan ${good.length} soal ke bank`, 'utama', async () => {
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
      })),
    );
    // Jangan simpan selagi gambar dibuat, supaya soalnya tidak tersimpan tanpa gambar
    segarkanSimpan = () => {
      const n = r.rows.filter((x) => x.melukis).length;
      (simpan as HTMLButtonElement).disabled = n > 0;
      progress.textContent = n ? `Membuat gambar untuk ${n} soal, tunggu sebentar…` : '';
    };
    void lukisSemua(good);
    out.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  open(start);
  const m = modal(
    h(
      'div',
      { class: 'card col' },
      h('div', { class: 'row' }, h('h2', { class: 'grow' }, start === 'ai' ? 'Buat soal dengan AI' : 'Unggah soal'), btn('Tutup', 'kecil', () => m.close())),
      h('div', { class: 'kisi' }, h('label', { class: 'f' }, 'Judul paket / materi', topic), h('label', { class: 'f' }, 'Mata pelajaran', subject), h('label', { class: 'f' }, 'Kelas', grade), sulitWrap),
      tabs,
      holder,
      check,
      out,
    ),
    true,
  );
}
