/**
 * Impor soal dari Excel (.xlsx) dan Word (.docx) — diproses di server, bukan di game.
 * Menghasilkan pratinjau per baris (soal + daftar galat) sebelum disimpan.
 */
import ExcelJS from 'exceljs';
import { questionFingerprint, validateQuestion, SUBJECTS, type AnswerKey, type QuestionType, type Difficulty } from '@eduverse/shared';
import type { QuestionInput } from './questionsRepo.js';
import { resolveKey } from './cbtText.js';
import { toCsv } from './tableText.js';
import type { ImportDefaults } from './importFiles.js';

export interface PreviewRow {
  row: number;
  question: QuestionInput | null;
  errors: string[];
  fingerprint: string | null;
  duplicate: boolean;
  /** Catatan untuk guru (bukan galat). */
  notes?: string[];
  /** Gambar dari berkas (kunci di `images` hasil pratinjau). */
  imageId?: string;
  optionImageIds?: (string | null)[];
}

const TYPE_MAP: Record<string, QuestionType> = {
  pg: 'pg',
  'pilihan ganda': 'pg',
  pgk: 'pgk',
  'pg kompleks': 'pgk',
  'pilihan ganda kompleks': 'pgk',
  kategori: 'kategori',
  bs: 'bs',
  'benar/salah': 'bs',
  'benar salah': 'bs',
  isian: 'isian',
  'isian singkat': 'isian',
  jodoh: 'jodoh',
  menjodohkan: 'jodoh',
};

const LETTERS = ['A', 'B', 'C', 'D', 'E'];
// Batas pengaman per file (bukan batas jumlah soal di bank). Penyimpanan dikirim bertahap per 500 soal.
const MAX_ROWS = 50_000;

export function cellText(v: unknown): string {
  if (v === null || v === undefined) return '';
  // Excel mengubah ketikan "1/2" menjadi tanggal 1 Februari → kembalikan menjadi 1/2
  if (v instanceof Date) return `${v.getUTCDate()}/${v.getUTCMonth() + 1}`;
  if (typeof v === 'object' && v && 'text' in (v as Record<string, unknown>)) return String((v as { text: unknown }).text).trim();
  if (typeof v === 'object' && v && 'richText' in (v as Record<string, unknown>)) {
    return ((v as { richText: { text: string }[] }).richText ?? []).map((t) => t.text).join('').trim();
  }
  if (typeof v === 'object' && v && 'result' in (v as Record<string, unknown>)) return String((v as { result: unknown }).result).trim();
  // Hapus karakter kontrol (sanitasi input file)
  return String(v)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim();
}

export function normSubject(s: string): string {
  const found = SUBJECTS.find((x) => x.toLowerCase() === s.toLowerCase());
  if (found) return found;
  if (/pancasila|ppkn|pkn/i.test(s)) return 'Pendidikan Pancasila';
  if (/^b(ahasa)?\.?\s*indo/i.test(s)) return 'Bahasa Indonesia';
  if (/^mat/i.test(s)) return 'Matematika';
  if (/ipa|ips|ipas/i.test(s)) return 'IPAS';
  return s;
}

function normDifficulty(s: string): Difficulty {
  const t = s.toLowerCase();
  if (t.startsWith('mud')) return 'mudah';
  if (t.startsWith('sul') || t.startsWith('suk')) return 'sulit';
  return 'sedang';
}

export function phaseForGrade(g: number): string {
  return g <= 2 ? 'A' : g <= 4 ? 'B' : 'C';
}

export interface RawFields {
  kelas: string;
  fase: string;
  mapel: string;
  materi: string;
  capaian: string;
  tipe: string;
  soal: string;
  opsi: string[]; // PG: opsi; JODOH: "kiri = kanan"
  kunci: string;
  pembahasan: string;
  kesulitan: string;
  poin: string;
  dunia: string;
}

/** Ubah satu baris mentah menjadi soal + galat. Dipakai Excel dan Word. */
export function buildQuestion(f: RawFields, d?: ImportDefaults): { question: QuestionInput | null; errors: string[] } {
  const errors: string[] = [];
  const type = TYPE_MAP[f.tipe.toLowerCase().trim()] ?? (f.tipe ? null : 'pg');
  if (!type) return { question: null, errors: [`Tipe "${f.tipe}" tidak dikenal (PG, PGK, KATEGORI, BS, ISIAN, JODOH)`] };
  const grade = f.kelas.trim() || !d ? Number.parseInt(f.kelas, 10) : d.grade;
  const opsi = f.opsi.map((o) => o.trim()).filter((o) => o.length > 0);
  let key: AnswerKey = { type: 'pg', index: -1 };
  let options: string[] = [];
  let right: string[] = [];
  switch (type) {
    case 'pg': {
      options = opsi;
      const k = f.kunci.trim().toUpperCase();
      const idx = LETTERS.indexOf(k.replace(/[^A-E]/g, '').slice(0, 1));
      const byText = opsi.findIndex((o) => o.toLowerCase() === f.kunci.trim().toLowerCase());
      key = { type: 'pg', index: idx >= 0 ? idx : byText };
      if (key.index < 0) errors.push('Kunci PG harus huruf A–E sesuai opsi');
      break;
    }
    case 'pgk':
    case 'kategori': {
      options = opsi;
      const k = resolveKey(f.kunci, type === 'kategori' ? 'Benar/Salah' : '', opsi.length);
      if (typeof k === 'string') errors.push(k);
      else if (k.type === 'pgk' || k.type === 'pg') key = { type: 'pgk', indices: k.type === 'pgk' ? k.indices : [k.index] };
      else if (k.type === 'kategori') {
        key = { type: 'kategori', values: k.values };
        right = k.labels;
      }
      break;
    }
    case 'bs': {
      const k = f.kunci.trim().toLowerCase();
      if (!['benar', 'salah', 'b', 's', 'true', 'false'].includes(k)) errors.push('Kunci BS harus "Benar" atau "Salah"');
      key = { type: 'bs', value: ['benar', 'b', 'true'].includes(k) };
      break;
    }
    case 'isian': {
      const accepted = f.kunci
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean);
      key = { type: 'isian', accepted };
      break;
    }
    case 'jodoh': {
      for (const o of opsi) {
        const m = o.split(/\s*(?:=|=>|->|\|)\s*/);
        if (m.length !== 2 || !m[0] || !m[1]) {
          errors.push(`Pasangan "${o}" harus berformat "kiri = kanan"`);
          continue;
        }
        options.push(m[0]);
        right.push(m[1]);
      }
      key = { type: 'jodoh', pairs: options.map((_, i) => i) };
      break;
    }
  }
  const q: QuestionInput = {
    subject: normSubject(f.mapel) || d?.subject || '',
    grade: Number.isFinite(grade) ? grade : 0,
    phase: (f.fase || (Number.isFinite(grade) ? phaseForGrade(grade) : 'C')).toUpperCase().slice(0, 1),
    topic: (f.materi || d?.topic || '').slice(0, 200),
    learningOutcome: f.capaian.slice(0, 500),
    type,
    prompt: f.soal,
    options,
    right,
    key,
    explanation: f.pembahasan.slice(0, 1000),
    difficulty: f.kesulitan || !d ? normDifficulty(f.kesulitan) : d.difficulty,
    points: f.poin ? Number.parseInt(f.poin, 10) || 100 : 100,
    world: ['kota', 'hutan', 'laut', 'angkasa'].includes(f.dunia.toLowerCase()) ? f.dunia.toLowerCase() : 'semua',
  };
  errors.push(...validateQuestion(q));
  return { question: errors.length ? q : q, errors };
}

const XLSX_HEADERS = ['kelas', 'fase', 'mapel', 'materi', 'capaian', 'tipe', 'soal', 'opsi_a', 'opsi_b', 'opsi_c', 'opsi_d', 'opsi_e', 'kunci', 'pembahasan', 'kesulitan', 'poin', 'dunia'];

/** Satu baris tabel (Excel/CSV/JSON) dengan nomor barisnya di berkas. */
export interface TableRow {
  n: number;
  cells: unknown[];
}

/** Baris tabel berkolom templat EDUVERSE (soal, tipe, opsi_a…, kunci, …) → soal. Baris pertama = judul kolom. */
export function readTemplateRows(rows: TableRow[], d?: ImportDefaults): PreviewRow[] {
  const header = Array.from(rows[0]?.cells ?? [], (v) => cellText(v).toLowerCase());
  const col = (name: string) => header.indexOf(name);
  if (col('soal') < 0) return [{ row: 1, question: null, errors: ['Kolom "soal" tidak ditemukan. Gunakan template EDUVERSE.'], fingerprint: null, duplicate: false }];
  const out: PreviewRow[] = [];
  for (const { n, cells } of rows.slice(1, MAX_ROWS + 1)) {
    const get = (name: string) => (col(name) >= 0 ? cellText(cells[col(name)]) : '');
    if (!get('soal')) continue;
    const f: RawFields = {
      kelas: get('kelas'),
      fase: get('fase'),
      mapel: get('mapel'),
      materi: get('materi'),
      capaian: get('capaian'),
      tipe: get('tipe'),
      soal: get('soal'),
      opsi: ['opsi_a', 'opsi_b', 'opsi_c', 'opsi_d', 'opsi_e'].map(get),
      kunci: get('kunci'),
      pembahasan: get('pembahasan'),
      kesulitan: get('kesulitan'),
      poin: get('poin'),
      dunia: get('dunia'),
    };
    const { question, errors } = buildQuestion(f, d);
    out.push({ row: n, question, errors, fingerprint: question ? questionFingerprint(question) : null, duplicate: false });
  }
  return out;
}

/**
 * Format Word EDUVERSE: blok soal dipisah baris kosong. Baris berlabel:
 * Soal:, Tipe:, A./B./C./D./E. (opsi), 1./2./… "kiri = kanan" (menjodohkan),
 * Kunci:, Pembahasan:, Mapel:, Kelas:, Materi:, Capaian:, Kesulitan:, Poin:, Dunia:
 */
export function parseWordText(text: string, d?: ImportDefaults): PreviewRow[] {
  const blocks = text
    .replace(/\r/g, '')
    .split(/\n(?=\s*(?:\d+\s*[.)]\s*)?soal\s*:)/i)
    .map((b) => b.trim())
    .filter((b) => /^(?:\d+\s*[.)]\s*)?soal\s*:/i.test(b));
  const out: PreviewRow[] = [];
  blocks.slice(0, MAX_ROWS).forEach((block, i) => {
    const f: RawFields = { kelas: '', fase: '', mapel: '', materi: '', capaian: '', tipe: '', soal: '', opsi: [], kunci: '', pembahasan: '', kesulitan: '', poin: '', dunia: '' };
    let last: keyof RawFields | null = null;
    for (const raw of block.split('\n')) {
      const line = cellText(raw);
      if (!line) continue;
      const label = line.match(/^(?:\d+\s*[.)]\s*)?(soal|tipe|kunci|pembahasan|mapel|kelas|materi|capaian|kesulitan|poin|dunia|fase)\s*:\s*(.*)$/i);
      const opt = line.match(/^([A-Ea-e])\s*[.)]\s+(.+)$/);
      const pair = line.match(/^(\d+)\s*[.)]\s+(.+?(?:=|=>|->).+)$/);
      if (label) {
        const k = label[1]!.toLowerCase() as keyof RawFields;
        (f as unknown as Record<string, string>)[k] = label[2] ?? '';
        last = k;
      } else if (opt && f.soal) {
        f.opsi.push(opt[2]!);
        last = null;
      } else if (pair && f.soal) {
        f.opsi.push(pair[2]!);
        last = null;
      } else if (last === 'soal' || last === 'pembahasan') {
        (f as unknown as Record<string, string>)[last] += ` ${line}`;
      }
    }
    if (!f.tipe) f.tipe = f.opsi.some((o) => /=|->/.test(o)) ? 'jodoh' : f.opsi.length ? 'pg' : /^(benar|salah)$/i.test(f.kunci.trim()) ? 'bs' : 'isian';
    const { question, errors } = buildQuestion(f, d);
    out.push({ row: i + 1, question, errors, fingerprint: question ? questionFingerprint(question) : null, duplicate: false });
  });
  if (!out.length) out.push({ row: 0, question: null, errors: ['Tidak ditemukan blok soal. Setiap soal harus diawali "Soal:".'], fingerprint: null, duplicate: false });
  return out;
}

export async function templateXlsx(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Soal');
  ws.addRow(XLSX_HEADERS);
  ws.getRow(1).font = { bold: true };
  ws.addRow([5, 'C', 'Matematika', 'Pecahan', '', 'PG', 'Hasil dari 1/2 + 1/4 adalah …', '2/6', '3/4', '1/6', '2/4', '', 'B', '1/2 = 2/4, jadi 2/4 + 1/4 = 3/4.', 'mudah', 100, 'semua']);
  ws.addRow([5, 'C', 'Pendidikan Pancasila', 'Sejarah', '', 'BS', 'Hari Lahir Pancasila diperingati setiap 1 Juni.', '', '', '', '', '', 'Benar', '', 'sedang', 100, 'semua']);
  ws.addRow([5, 'C', 'Matematika', 'Perkalian', '', 'ISIAN', 'Hasil dari 12 × 5 adalah …', '', '', '', '', '', '60|enam puluh', '', 'mudah', 100, 'kota']);
  ws.addRow([5, 'C', 'Bahasa Indonesia', 'Sinonim', '', 'JODOH', 'Jodohkan kata dengan sinonimnya.', 'gembira = senang', 'pandai = pintar', 'besar = raksasa', '', '', '', '', 'sedang', 120, 'semua']);
  ws.columns.forEach((c) => (c.width = 18));
  const info = wb.addWorksheet('Petunjuk');
  [
    'Satu baris = satu soal. Jangan mengubah judul kolom di baris 1.',
    'tipe: PG (pilihan ganda), PGK (jawaban benar lebih dari satu, kunci "A, C"), KATEGORI (benar/salah per pernyataan, kunci "B, S, B"), BS (benar/salah), ISIAN (isian singkat), JODOH (menjodohkan).',
    'PG: isi opsi_a..opsi_e, kunci = huruf (A–E).',
    'BS: kunci = Benar atau Salah.',
    'ISIAN: kunci = jawaban yang diterima, pisahkan dengan | (contoh 60|enam puluh).',
    'JODOH: isi opsi_a..opsi_e dengan "kiri = kanan" (pasangan yang benar).',
    'kesulitan: mudah | sedang | sulit · poin: 1–1000 · dunia: semua | kota | hutan | laut | angkasa.',
  ].forEach((t) => info.addRow([t]));
  info.getColumn(1).width = 110;
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Tabel soal sederhana: satu baris = satu soal = satu misi. */
const SIMPLE_HEAD = ['pertanyaan', 'opsi_a', 'opsi_b', 'opsi_c', 'opsi_d', 'jawaban_benar', 'poin'];
const SIMPLE_ROWS: (string | number)[][] = [
  ['Hasil dari 12 × 5 adalah …', '50', '60', '65', '70', 'B', 10],
  ['Ibu kota Provinsi Jawa Barat adalah …', 'Bandung', 'Semarang', 'Surabaya', 'Serang', 'A', 10],
  ['Hewan yang mengalami metamorfosis sempurna adalah …', 'Kucing', 'Ayam', 'Kupu-kupu', 'Ikan', 'C', 20],
];
export async function simpleTemplate(kind: 'xlsx' | 'csv' | 'json'): Promise<{ body: Buffer; type: string }> {
  if (kind === 'json') return { type: 'application/json; charset=utf-8', body: Buffer.from(`${JSON.stringify(SIMPLE_ROWS.map((r) => Object.fromEntries(SIMPLE_HEAD.map((k, i) => [k, r[i]]))), null, 2)}\n`) };
  if (kind === 'csv') return { type: 'text/csv; charset=utf-8', body: Buffer.from(toCsv([SIMPLE_HEAD, ...SIMPLE_ROWS])) };
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Soal');
  ws.addRow(SIMPLE_HEAD).font = { bold: true };
  for (const r of SIMPLE_ROWS) ws.addRow(r);
  ws.columns.forEach((c, i) => (c.width = i ? 16 : 56));
  const info = wb.addWorksheet('Petunjuk');
  for (const t of ['Satu baris = satu soal = satu titik misi di dalam game (15 soal = 15 misi).', 'Hapus contoh di lembar "Soal", lalu isi soal Anda. Jangan mengubah judul kolom di baris pertama.', 'jawaban_benar: huruf A, B, C, atau D (boleh juga menulis isi jawabannya).', 'poin: angka 1–1000, boleh berbeda untuk setiap soal.', 'opsi_c dan opsi_d boleh dikosongkan bila pilihannya hanya dua atau tiga.']) info.addRow([t]);
  info.getColumn(1).width = 100;
  return { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', body: Buffer.from(await wb.xlsx.writeBuffer()) };
}

export const WORD_TEMPLATE = `Soal: Hasil dari 1/2 + 1/4 adalah …
A. 2/6
B. 3/4
C. 1/6
D. 2/4
Kunci: B
Pembahasan: 1/2 = 2/4, jadi 2/4 + 1/4 = 3/4.
Mapel: Matematika
Kelas: 5
Materi: Pecahan
Kesulitan: mudah
Poin: 100

Soal: Hari Lahir Pancasila diperingati setiap 1 Juni.
Tipe: BS
Kunci: Benar
Mapel: Pendidikan Pancasila
Kelas: 5

Soal: Jodohkan kata dengan sinonimnya.
Tipe: JODOH
1. gembira = senang
2. pandai = pintar
3. besar = raksasa
Mapel: Bahasa Indonesia
Kelas: 5
`;
