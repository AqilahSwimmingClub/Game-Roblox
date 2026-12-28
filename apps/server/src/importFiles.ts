/**
 * Pintu masuk impor soal: beberapa berkas Word/Excel/teks sekaligus atau teks tempelan.
 * Format dikenali otomatis: templat EDUVERSE ("Soal:" / kolom "soal"+"tipe") atau naskah gaya CBT (soal bernomor / kolom "Pertanyaan").
 */
import ExcelJS from 'exceljs';
import { questionFingerprint, validateQuestion, type AnswerKey, type Difficulty } from '@eduverse/shared';
import { cellText, parseWordText, phaseForGrade, readTemplateRows, type PreviewRow, type TableRow } from './importer.js';
import { parseCsv, parseJsonTable, TableError } from './tableText.js';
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
    points: it.points ?? Math.min(1000, weight * 100),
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

/** `opsi_b` atau isi pilihannya ("Merah") → huruf; selain itu dikembalikan apa adanya. */
function keyLetter(key: string, options: string[]): string {
  const k = key.trim();
  const named = /^(?:opsi|pilihan)[\s_]*([a-h])$/i.exec(k);
  if (named) return named[1]!.toUpperCase();
  if (/^[a-h][.)]?$/i.test(k)) return k;
  const same = (x: string) => x.trim().replace(/\s+/g, ' ').toLowerCase();
  const i = options.findIndex((o) => same(o) === same(k));
  return i >= 0 ? 'ABCDEFGH'[i]! : key;
}

/**
 * Tabel sederhana (pertanyaan, opsi_a…opsi_d, jawaban_benar, poin) atau lembar Excel gaya CBT
 * (No, Bacaan/Stimulus, Pertanyaan, A…F, Kunci, Label, Pembahasan, Bobot). null bila bukan keduanya.
 */
export function readQuestionTable(rows: TableRow[]): { row: number; item: CbtItem }[] | null {
  const start = rows.findIndex((r) => r.cells.some((c) => /^(pertanyaan|soal$)/.test(heading(c))));
  if (start < 0) return null;
  const h = Array.from(rows[start]!.cells, heading);
  const col = (...names: string[]) => h.findIndex((x) => names.some((y) => x.startsWith(y)));
  const at: Record<string, number> = { no: h.findIndex((x) => x === 'no' || x === 'nomor'), stimulus: col('bacaan', 'stimulus'), prompt: col('pertanyaan', 'soal'), key: col('kunci', 'jawaban'), label: col('label'), explanation: col('pembahasan'), weight: col('bobot', 'skor'), points: col('poin') };
  const letters = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((l) => h.findIndex((y) => y === l || y === `opsi${l}` || y === `pilihan${l}`)).filter((i) => i >= 0);
  const out: { row: number; item: CbtItem }[] = [];
  for (const { n, cells } of rows.slice(start + 1)) {
    const get = (k: string) => (at[k]! >= 0 ? cellText(cells[at[k]!]) : '');
    if (!get('prompt')) continue;
    let options = letters.map((i) => ({ text: cellText(cells[i]), image: '' })).filter((o) => o.text);
    let key = keyLetter(get('key'), options.map((o) => o.text));
    // tanpa pilihan & jawabannya Benar/Salah → soal Benar/Salah
    if (!options.length && /^(benar|salah|true|false)$/i.test(key.trim())) {
      options = ['Benar', 'Salah'].map((text) => ({ text, image: '' }));
      key = /^(benar|true)$/i.test(key.trim()) ? 'A' : 'B';
    }
    const poin = get('points');
    out.push({
      row: n,
      item: {
        no: Number(get('no')) || out.length + 1,
        stimulus: get('stimulus'),
        prompt: get('prompt'),
        image: '',
        options,
        key,
        label: get('label'),
        explanation: get('explanation'),
        weight: Number.parseInt(get('weight'), 10) || null,
        // tulisan yang bukan angka menjadi NaN → dilaporkan "Poin harus 1–1000", tidak diam-diam diganti
        ...(poin ? { points: Math.round(Number(poin.replace(',', '.'))) } : {}),
        essay: false,
        notes: [],
      },
    });
  }
  return out;
}

/** Tabel dari Excel, CSV, atau JSON: templat EDUVERSE (soal + tipe/mapel/kelas) atau tabel pertanyaan. */
function fromTable(rows: TableRow[], d: ImportDefaults): PreviewRow[] | null {
  const head = Array.from(rows[0]?.cells ?? [], (v) => cellText(v).toLowerCase());
  if (head.includes('soal') && (head.includes('tipe') || head.includes('mapel') || head.includes('kelas'))) return readTemplateRows(rows, d);
  const found = readQuestionTable(rows);
  return found?.length ? found.map((r) => toRow(r.item, r.row, d)) : null;
}

async function fromXlsx(s: ImportSource, d: ImportDefaults): Promise<PreviewRow[]> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(s.buffer as unknown as ArrayBuffer);
  } catch {
    throw new ImportError(`${s.name}: berkas Excel tidak terbaca. Simpan ulang sebagai .xlsx.`);
  }
  for (const ws of wb.worksheets) {
    const rows: TableRow[] = [];
    ws.eachRow((r, n) => rows.push({ n, cells: Array.from(r.values as unknown[]) }));
    const found = fromTable(rows, d);
    if (found) return found;
  }
  throw new ImportError(`${s.name}: tidak ada kolom "pertanyaan" yang berisi soal. Pakai kolom pertanyaan, opsi_a, opsi_b, opsi_c, opsi_d, jawaban_benar, poin (lihat templatnya).`);
}

/** Teks JSON/CSV (berkas atau tempelan). null bila teksnya bukan tabel. */
function fromTextTable(name: string, text: string, d: ImportDefaults, kind: 'json' | 'csv' | null): PreviewRow[] | null {
  let rows: TableRow[] | null;
  try {
    rows = kind === 'csv' ? parseCsv(text) : kind === 'json' || /^\s*(?:```\w*\s*)?[[{]/.test(text) ? parseJsonTable(text) : parseCsv(text);
  } catch (e) {
    if (!(e instanceof TableError)) throw e;
    if (!kind && !/"?pertanyaan"?/i.test(text)) return null;
    throw new ImportError(`${name}: ${e.message}`);
  }
  // teks tempelan biasa (soal bernomor) bisa memuat koma; hanya tabel bila baris pertamanya memang judul kolom
  const h = Array.from(rows[0]?.cells ?? [], heading);
  if (!kind && !(h.some((x) => x.startsWith('pertanyaan') || x === 'soal') && h.some((x) => /^(kunci|jawaban)/.test(x)))) return null;
  const found = fromTable(rows, d);
  if (!found) throw new ImportError(`${name}: tidak ada kolom "pertanyaan" yang berisi soal. Baris pertama harus: pertanyaan, opsi_a, opsi_b, opsi_c, opsi_d, jawaban_benar, poin.`);
  return found;
}

/** UTF-8; CSV lama dari Excel Windows (ANSI) dibaca sebagai windows-1252. */
function decodeText(b: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch {
    return new TextDecoder('windows-1252').decode(b);
  }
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
    const table = /\.(json|csv|tsv)$/i.exec(f.name);
    if (table) {
      if (f.buffer.includes(0)) throw new ImportError(`${f.name}: bukan berkas teks. Simpan ulang sebagai "CSV UTF-8".`);
      if (f.buffer.length > TEXT_MAX) throw new ImportError(`${f.name}: terlalu besar. Bagi menjadi beberapa berkas.`);
      rows.push(...fromTextTable(f.name, decodeText(f.buffer), d, table[1]!.toLowerCase() === 'json' ? 'json' : 'csv')!);
      continue;
    }
    // Tanda tangan ZIP (xlsx/docx) — bukan sekadar ekstensi
    if (!/\.(xlsx|docx)$/i.test(f.name) || !isZip(f.buffer)) throw new ImportError('Isi file bukan dokumen Excel/Word/CSV/JSON yang valid.');
    if (/\.xlsx$/i.test(f.name)) rows.push(...(await fromXlsx(f, d)));
    else {
      try {
        texts.push({ name: f.name, ...(await readDocx(f.buffer, `${i}-`)) });
      } catch {
        throw new ImportError(`${f.name}: berkas Word tidak terbaca. Simpan ulang sebagai .docx.`);
      }
    }
  }
  const pastedTable = pasted.trim() ? fromTextTable('Teks tempelan', pasted, d, null) : null;
  if (pastedTable) rows.push(...pastedTable);
  else if (pasted.trim()) texts.push({ name: 'teks tempelan', text: pasted, images: new Map(), lostImages: 0 });

  const images: Record<string, string> = {};
  let bytes = 0;
  const addImages = (src: DocxText) => {
    for (const [id, img] of src.images) {
      bytes += img.data.length;
      if (bytes > IMAGES_MAX) throw new ImportError('Gambar di dalam berkas terlalu besar. Bagi menjadi beberapa berkas.');
      images[id] = `data:${img.mime};base64,${Buffer.from(img.data).toString('base64')}`;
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
