/**
 * Pintu masuk impor soal: beberapa berkas Word/Excel/teks sekaligus atau teks tempelan.
 * Format dikenali otomatis: templat EDUVERSE ("Soal:" / kolom "soal"+"tipe") atau naskah gaya CBT (soal bernomor / kolom "Pertanyaan").
 */
import ExcelJS from 'exceljs';
import { questionFingerprint, validateQuestion, type AnswerKey, type Difficulty } from '@eduverse/shared';
import { cellText, parseWordText, parseXlsx, phaseForGrade, type PreviewRow } from './importer.js';
import { applyKeys, readKeys, readQuestions, resolveKey, tidy, type CbtItem } from './cbtText.js';
import { readDocx, type DocxText } from './cbtDocx.js';

export interface ImportDefaults {
  subject: string;
  grade: number;
  topic: string;
  difficulty: Difficulty;
}
export interface ImportSource {
  name: string;
  buffer: Buffer;
}
export interface ImportResult {
  rows: PreviewRow[];
  images: Record<string, string>;
  notes: string[];
}
/** Pesan yang aman ditampilkan ke guru. */
export class ImportError extends Error {}

const TEXT_MAX = 3_000_000;
const IMAGES_MAX = 40_000_000;
const EDUVERSE_TEXT = /^\s*(?:\d+\s*[.)]\s*)?soal\s*:/im;
/** Pengganti gambar saat memeriksa soal di server; gambar aslinya dikirim terpisah lalu diperkecil di perangkat guru. */
const STAND_IN = 'data:image/png;base64,AAAA';

function toRow(it: CbtItem, row: number, d: ImportDefaults): PreviewRow {
  const errors: string[] = [];
  const notes = [...it.notes];
  const k = resolveKey(it.key, it.label, it.options.length);
  let key: AnswerKey = { type: 'pg', index: -1 };
  let right: string[] = [];
  if (typeof k === 'string') errors.push(k);
  else if (k.type === 'kategori') {
    key = { type: 'kategori', values: k.values };
    right = k.labels;
  } else key = k;
  if (/\b(?:semua|a|b|c|d)\s+(?:(?:dan|atau)\s+[a-d]\s+)?(?:jawaban\s+)?(?:di\s?atas\s+)?(?:benar|salah)\b/i.test(it.options.map((o) => o.text).join('\n')) && key.type === 'pg') notes.push('Pilihan diacak di game: ganti pilihan seperti "A dan B benar"');
  const options = key.type === 'isian' ? [] : it.options.map((o) => o.text);
  // bobot CBT: 1 → 100 poin, 2 → 200 poin, … (bawaan PG 1, kompleks & benar/salah 2)
  const weight = it.weight ?? (key.type === 'pgk' || key.type === 'kategori' ? 2 : 1);
  const question = {
    subject: d.subject,
    grade: d.grade,
    phase: phaseForGrade(d.grade),
    topic: d.topic,
    learningOutcome: '',
    type: key.type,
    prompt: it.prompt,
    stimulus: it.stimulus,
    options,
    optionImages: it.options.some((o) => o.image) ? it.options.map((o) => (o.image ? STAND_IN : null)) : [],
    right,
    key,
    explanation: it.explanation.slice(0, 1000),
    difficulty: d.difficulty,
    points: Math.min(1000, weight * 100),
    world: 'semua',
    image: null,
  };
  const found = validateQuestion(question);
  errors.push(...(typeof k === 'string' ? found.filter((e) => !/^Kunci/.test(e)) : found));
  question.optionImages = [];
  return {
    row,
    question,
    errors,
    notes,
    fingerprint: questionFingerprint(question),
    duplicate: false,
    ...(it.image ? { imageId: it.image } : {}),
    ...(it.options.some((o) => o.image) ? { optionImageIds: it.options.map((o) => o.image || null) } : {}),
  };
}

const heading = (v: unknown) => cellText(v).toLowerCase().replace(/[^a-z]/g, '');

/** Lembar Excel gaya CBT: No, Bacaan/Stimulus, Pertanyaan, A…F, Kunci, Label, Pembahasan, Bobot. null bila bukan. */
export function readCbtSheet(ws: ExcelJS.Worksheet): { row: number; item: CbtItem }[] | null {
  let head: string[] | null = null;
  const out: { row: number; item: CbtItem }[] = [];
  const at: Record<string, number> = {};
  let letters: number[] = [];
  ws.eachRow((r, n) => {
    const v = r.values as unknown[];
    if (!head) {
      const h = Array.from(v, heading);
      if (!h.some((x) => x.startsWith('pertanyaan') || x === 'soal')) return;
      head = h;
      const col = (...names: string[]) => h.findIndex((x) => names.some((y) => x.startsWith(y)));
      Object.assign(at, { no: h.findIndex((x) => x === 'no' || x === 'nomor'), stimulus: col('bacaan', 'stimulus'), prompt: col('pertanyaan', 'soal'), key: col('kunci', 'jawaban'), label: col('label'), explanation: col('pembahasan'), weight: col('bobot', 'skor', 'poin') });
      letters = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((l) => h.findIndex((y) => y === l || y === `opsi${l}` || y === `pilihan${l}`)).filter((i) => i >= 0);
      return;
    }
    const get = (k: string) => (at[k]! >= 0 ? cellText(v[at[k]!]) : '');
    if (!get('prompt')) return;
    out.push({
      row: n,
      item: {
        no: Number(get('no')) || out.length + 1,
        stimulus: get('stimulus'),
        prompt: get('prompt'),
        image: '',
        options: letters.map((i) => ({ text: cellText(v[i]), image: '' })).filter((o) => o.text),
        key: get('key'),
        label: get('label'),
        explanation: get('explanation'),
        weight: Number.parseInt(get('weight'), 10) || null,
        essay: false,
        notes: [],
      },
    });
  });
  return head ? out : null;
}

async function fromXlsx(s: ImportSource, d: ImportDefaults): Promise<PreviewRow[]> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(s.buffer as unknown as ArrayBuffer);
  } catch {
    throw new ImportError(`${s.name}: berkas Excel tidak terbaca. Simpan ulang sebagai .xlsx.`);
  }
  const first = wb.worksheets[0];
  const head = first ? Array.from(first.getRow(1).values as unknown[], (v) => cellText(v).toLowerCase()) : [];
  if (head.includes('soal') && (head.includes('tipe') || head.includes('mapel') || head.includes('kelas'))) return parseXlsx(s.buffer, d);
  for (const ws of wb.worksheets) {
    const rows = readCbtSheet(ws);
    if (rows?.length) return rows.map((r) => toRow(r.item, r.row, d));
  }
  throw new ImportError(`${s.name}: tidak ada kolom "Pertanyaan" yang berisi soal. Pakai templat Excel dari aplikasi CBT atau EDUVERSE.`);
}

const isZip = (b: Buffer) => b.length > 4 && b.readUInt32LE(0) === 0x04034b50;

export async function importSources(files: ImportSource[], pasted: string, d: ImportDefaults): Promise<ImportResult> {
  const rows: PreviewRow[] = [];
  const notes: string[] = [];
  const texts: (DocxText & { name: string })[] = [];
  for (const [i, f] of files.entries()) {
    if (/\.doc$/i.test(f.name)) throw new ImportError(`${f.name}: format .doc lama. Buka di Word lalu simpan sebagai .docx.`);
    if (/\.(txt|md)$/i.test(f.name)) {
      if (f.buffer.includes(0)) throw new ImportError(`${f.name}: bukan berkas teks.`);
      texts.push({ name: f.name, text: f.buffer.toString('utf8'), images: new Map(), lostImages: 0 });
      continue;
    }
    // Tanda tangan ZIP (xlsx/docx) — bukan sekadar ekstensi
    if (!/\.(xlsx|docx)$/i.test(f.name) || !isZip(f.buffer)) throw new ImportError('Isi file bukan dokumen Excel/Word yang valid.');
    if (/\.xlsx$/i.test(f.name)) rows.push(...(await fromXlsx(f, d)));
    else {
      try {
        texts.push({ name: f.name, ...(await readDocx(f.buffer, `${i}-`)) });
      } catch {
        throw new ImportError(`${f.name}: berkas Word tidak terbaca. Simpan ulang sebagai .docx.`);
      }
    }
  }
  if (pasted.trim()) texts.push({ name: 'teks tempelan', text: pasted, images: new Map(), lostImages: 0 });

  const images: Record<string, string> = {};
  let bytes = 0;
  const addImages = (src: DocxText) => {
    for (const [id, img] of src.images) {
      bytes += img.data.length;
      if (bytes > IMAGES_MAX) throw new ImportError('Gambar di dalam berkas terlalu besar. Bagi menjadi beberapa berkas.');
      images[id] = `data:${img.mime};base64,${img.data.toString('base64')}`;
    }
  };
  const sheets: { items: CbtItem[]; src: DocxText }[] = [];
  const keys: ReturnType<typeof readKeys> = new Map();
  for (const t of texts) {
    if (t.text.length > TEXT_MAX) throw new ImportError(`${t.name}: teks terlalu panjang. Bagi menjadi beberapa berkas.`);
    if (EDUVERSE_TEXT.test(t.text)) {
      for (const r of parseWordText(t.text, d)) {
        const pic = r.question?.prompt.match(/\[\[gambar:([^\]]+)\]\]/);
        if (r.question && pic) {
          r.question.prompt = r.question.prompt.replace(/\s*\[\[gambar:[^\]]+\]\]/g, '').trim();
          r.imageId = pic[1];
          r.fingerprint = questionFingerprint(r.question);
        }
        rows.push(r);
      }
      addImages(t);
      continue;
    }
    const clean = tidy(t.text);
    const items = readQuestions(clean);
    if (items.some((it) => it.options.length > 1 || (it.key && !it.options.length))) sheets.push({ items, src: t });
    else for (const [no, k] of readKeys(clean)) keys.set(no, k);
  }
  if (keys.size && !sheets.length && !rows.length) throw new ImportError('Berkas ini hanya berisi kunci. Pilih juga berkas soalnya.');
  if (keys.size && sheets.length > 1) throw new ImportError('Kunci terpisah hanya bisa dipakai untuk satu berkas soal. Pilih satu berkas soal dan satu berkas kunci.');
  if (!sheets.length && !rows.length) throw new ImportError('Tidak ada soal yang dikenali. Awali setiap soal dengan nomor, misalnya "1. ", dan pilihannya dengan A. B. C. D.');

  for (const { items, src } of sheets) {
    applyKeys(items, keys);
    // uraian/isian tanpa kunci singkat tidak bisa dinilai otomatis di dalam game
    const skipped = items.filter((it) => it.options.length < 2 && (it.essay || !it.options.length) && !it.key).map((it) => it.no);
    if (skipped.length) notes.push(`Soal isian/uraian tanpa kunci dilewati: nomor ${skipped.join(', ')}`);
    if (src.lostImages) notes.push(`${src.lostImages} gambar tidak didukung (bukan PNG/JPG). Pasang sendiri lewat tombol Gambar.`);
    for (const it of items) if (!skipped.includes(it.no)) rows.push(toRow(it, it.no, d));
    addImages(src);
  }
  return { rows, images, notes };
}
