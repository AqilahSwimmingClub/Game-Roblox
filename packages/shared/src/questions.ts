/**
 * Model soal EDUVERSE (Revisi bagian 8). Kunci jawaban hanya ada di server/database;
 * klien hanya pernah menerima `PublicQuestion`.
 */
export type QuestionType = 'pg' | 'pgk' | 'kategori' | 'bs' | 'isian' | 'jodoh';

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  pg: 'Pilihan Ganda',
  pgk: 'Pilihan Ganda Kompleks',
  kategori: 'Benar/Salah per Pernyataan',
  bs: 'Benar/Salah',
  isian: 'Isian Singkat',
  jodoh: 'Menjodohkan',
};

export const SUBJECTS = [
  'Matematika',
  'Bahasa Indonesia',
  'Pendidikan Pancasila',
  'IPAS',
  'Bahasa Inggris',
  'Seni Budaya',
  'PJOK',
  'Pendidikan Agama',
  'Pendidikan Agama Islam dan Budi Pekerti',
  'Koding dan Kecerdasan Artifisial',
  'Muatan Lokal',
] as const;

/** Gambar soal: data URL png/jpeg/webp yang sudah diperkecil di Dashboard (maks ±300 KB). */
export const QUESTION_IMAGE_MAX = 400_000;
/** Gambar kecil pada pilihan jawaban (±110 KB). */
export const OPTION_IMAGE_MAX = 150_000;
export const PROMPT_MAX = 2000;
export const OPTION_MAX = 300;
export const STIMULUS_MAX = 8000;
export const OPTIONS_MAX = 8;
export const QUESTION_IMAGE_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export type Difficulty = 'mudah' | 'sedang' | 'sulit';

/** Kunci jawaban per tipe. */
export type AnswerKey =
  | { type: 'pg'; index: number }
  | { type: 'pgk'; indices: number[] } // semua opsi yang benar
  | { type: 'kategori'; values: number[] } // per pernyataan: 0 = label pertama, 1 = label kedua
  | { type: 'bs'; value: boolean }
  | { type: 'isian'; accepted: string[] }
  | { type: 'jodoh'; pairs: number[] }; // pairs[i] = indeks kanan yang benar untuk kiri ke-i

export interface QuestionRecord {
  id: string;
  subject: string;
  grade: number;
  phase: string; // A, B, C (Kurikulum Merdeka)
  topic: string;
  learningOutcome: string;
  type: QuestionType;
  prompt: string;
  options: string[]; // pg/pgk: opsi; kategori: pernyataan; jodoh: kiri; isian/bs: []
  right: string[]; // jodoh: kolom kanan; kategori: dua label, mis. ['Benar', 'Salah']
  key: AnswerKey;
  explanation: string;
  difficulty: Difficulty;
  points: number;
  world: string; // 'semua' | WorldId
  /** Gambar pendukung (opsional). */
  image?: string | null;
  /** Bacaan/stimulus sebelum pertanyaan. */
  stimulus?: string;
  /** Gambar tiap opsi, sejajar dengan `options` (null = tanpa gambar). */
  optionImages?: (string | null)[];
}

/** Yang dikirim ke siswa (tanpa kunci). Kolom kanan menjodohkan sudah diacak. */
export interface PublicQuestion {
  token: string;
  type: QuestionType;
  typeLabel: string;
  subject: string;
  topic: string;
  prompt: string;
  options: string[];
  right: string[];
  points: number;
  attempt: number;
  location: string;
  object: string;
  surprise: boolean;
  /** Gambar pendukung soal (data URL), bila ada. */
  image?: string;
  stimulus?: string;
  /** Gambar opsi, dalam urutan tampilan. */
  optionImages?: (string | null)[];
}

/** Jawaban dari klien. */
export type AnswerPayload =
  | { type: 'pg'; index: number }
  | { type: 'pgk'; indices: number[] }
  | { type: 'kategori'; values: number[] }
  | { type: 'bs'; value: boolean }
  | { type: 'isian'; text: string }
  | { type: 'jodoh'; pairs: number[] };

export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9,./ -]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Validasi bentuk jawaban klien (tidak percaya data klien). */
export function parseAnswer(raw: unknown, type: QuestionType, optionCount: number): AnswerPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  switch (type) {
    case 'pg':
      return typeof r.index === 'number' && Number.isInteger(r.index) && r.index >= 0 && r.index < optionCount
        ? { type: 'pg', index: r.index }
        : null;
    case 'pgk': {
      const a = r.indices;
      if (!Array.isArray(a) || !a.length || a.length > optionCount || new Set(a).size !== a.length) return null;
      if (!a.every((p) => typeof p === 'number' && Number.isInteger(p) && p >= 0 && p < optionCount)) return null;
      return { type: 'pgk', indices: (a as number[]).slice().sort((x, y) => x - y) };
    }
    case 'kategori': {
      const a = r.values;
      if (!Array.isArray(a) || a.length !== optionCount || !a.every((p) => p === 0 || p === 1)) return null;
      return { type: 'kategori', values: a as number[] };
    }
    case 'bs':
      return typeof r.value === 'boolean' ? { type: 'bs', value: r.value } : null;
    case 'isian':
      return typeof r.text === 'string' && r.text.length <= 120 ? { type: 'isian', text: r.text } : null;
    case 'jodoh': {
      if (!Array.isArray(r.pairs) || r.pairs.length !== optionCount) return null;
      if (!r.pairs.every((p) => typeof p === 'number' && Number.isInteger(p) && p >= 0 && p < optionCount)) return null;
      return { type: 'jodoh', pairs: r.pairs as number[] };
    }
  }
}

/**
 * Periksa jawaban. Untuk menjodohkan, `rightOrder` adalah urutan acak kolom kanan yang
 * ditampilkan ke siswa (indeks tampilan → indeks asli).
 */
export function checkAnswer(key: AnswerKey, answer: AnswerPayload, rightOrder?: number[]): boolean {
  if (key.type !== answer.type) return false;
  switch (key.type) {
    case 'pg':
      return (answer as { index: number }).index === key.index;
    case 'pgk': {
      // harus tepat semua: tidak kurang, tidak lebih
      const a = (answer as { indices: number[] }).indices;
      return a.length === key.indices.length && key.indices.every((i) => a.includes(i));
    }
    case 'kategori': {
      const a = (answer as { values: number[] }).values;
      return a.length === key.values.length && key.values.every((v, i) => a[i] === v);
    }
    case 'bs':
      return (answer as { value: boolean }).value === key.value;
    case 'isian': {
      const t = normalizeText((answer as { text: string }).text);
      return t.length > 0 && key.accepted.some((a) => normalizeText(a) === t);
    }
    case 'jodoh': {
      const shown = (answer as { pairs: number[] }).pairs;
      return key.pairs.every((correctRight, left) => {
        const chosenShown = shown[left];
        const original = rightOrder ? rightOrder[chosenShown ?? -1] : chosenShown;
        return original === correctRight;
      });
    }
  }
}

/**
 * Bagian jawaban yang benar (0–1) untuk penilaian "sebagian", dihitung seperti di aplikasi CBT: Benar/Salah per pernyataan,
 * dan pada PG kompleks pilihan yang salah mengurangi, supaya mencentang semuanya tidak menguntungkan. Bentuk lain: 0.
 */
export function bagianBenar(key: AnswerKey, answer: AnswerPayload): number {
  if (key.type === 'pgk' && answer.type === 'pgk') {
    const benar = answer.indices.filter((i) => key.indices.includes(i)).length;
    return Math.max(0, (benar - (answer.indices.length - benar)) / key.indices.length);
  }
  if (key.type === 'kategori' && answer.type === 'kategori') return key.values.filter((v, i) => answer.values[i] === v).length / key.values.length;
  return 0;
}

/** Validasi soal sebelum terbit (Revisi bagian 9). Mengembalikan daftar pesan galat. */
export function validateQuestion(q: Omit<QuestionRecord, 'id'>): string[] {
  const errors: string[] = [];
  if (!q.prompt || q.prompt.trim().length === 0) errors.push('Teks soal kosong');
  if (q.prompt && q.prompt.length > PROMPT_MAX) errors.push(`Teks soal lebih dari ${PROMPT_MAX} karakter`);
  if ((q.stimulus ?? '').length > STIMULUS_MAX) errors.push(`Bacaan lebih dari ${STIMULUS_MAX} karakter`);
  if (!q.subject) errors.push('Mata pelajaran wajib diisi');
  if (!Number.isInteger(q.grade) || q.grade < 1 || q.grade > 6) errors.push('Kelas harus 1–6');
  if (!Number.isFinite(q.points) || q.points < 1 || q.points > 1000) errors.push('Poin harus 1–1000');
  if (q.image) {
    if (q.image.length > QUESTION_IMAGE_MAX) errors.push('Gambar terlalu besar (maks ±300 KB)');
    else if (!QUESTION_IMAGE_RE.test(q.image)) errors.push('Gambar harus PNG/JPEG/WEBP');
  }
  const imgs = q.optionImages ?? [];
  if (imgs.some((x) => x && (x.length > OPTION_IMAGE_MAX || !QUESTION_IMAGE_RE.test(x)))) errors.push('Gambar pilihan terlalu besar atau bukan PNG/JPEG/WEBP');
  if (q.type === 'pg' || q.type === 'pgk' || q.type === 'kategori') {
    const apa = q.type === 'kategori' ? 'pernyataan' : 'opsi';
    if (q.options.length < 2 || q.options.length > OPTIONS_MAX) errors.push(`Butuh 2–${OPTIONS_MAX} ${apa}`);
    if (q.options.some((o, i) => !o.trim() && !imgs[i])) errors.push(`Ada ${apa} kosong`);
    // peka huruf besar-kecil: soal ejaan/huruf kapital sah memakai opsi yang hanya berbeda kapitalnya
    const teks = q.options.map((o, i) => (imgs[i] ? `${o}#${i}` : o.trim().replace(/\s+/g, ' ')));
    if (new Set(teks).size !== teks.length) errors.push(`Ada ${apa} kembar`);
    if (q.options.some((o) => o.length > OPTION_MAX)) errors.push(`Ada ${apa} lebih dari ${OPTION_MAX} karakter`);
  }
  switch (q.type) {
    case 'pgk':
      if (q.key.type !== 'pgk' || !q.key.indices.length || q.key.indices.some((i) => !Number.isInteger(i) || i < 0 || i >= q.options.length)) errors.push('Kunci tidak cocok dengan opsi');
      break;
    case 'kategori':
      if (q.right.length !== 2 || q.right.some((l) => !l.trim() || l.length > 40)) errors.push('Butuh dua label, misalnya Benar dan Salah');
      if (q.key.type !== 'kategori' || q.key.values.length !== q.options.length || q.key.values.some((v) => v !== 0 && v !== 1)) errors.push('Kunci setiap pernyataan harus ditentukan');
      break;
    case 'pg': {
      if (q.key.type !== 'pg' || q.key.index < 0 || q.key.index >= q.options.length) errors.push('Kunci tidak cocok dengan opsi');
      break;
    }
    case 'bs':
      if (q.key.type !== 'bs') errors.push('Kunci Benar/Salah tidak valid');
      break;
    case 'isian':
      if (q.key.type !== 'isian' || q.key.accepted.length === 0) errors.push('Isian butuh minimal satu jawaban yang diterima');
      else if (q.key.accepted.some((a) => a.length > 40)) errors.push('Jawaban isian maksimal 40 karakter');
      break;
    case 'jodoh':
      if (q.options.length < 2 || q.options.length > 5) errors.push('Menjodohkan butuh 2–5 pasangan');
      if (q.right.length !== q.options.length) errors.push('Jumlah kolom kiri dan kanan harus sama');
      if (q.key.type !== 'jodoh' || q.key.pairs.length !== q.options.length) errors.push('Kunci pasangan tidak valid');
      break;
  }
  return errors;
}

/** Sidik jari isi soal untuk deteksi duplikat. */
export function questionFingerprint(q: Pick<QuestionRecord, 'type' | 'prompt' | 'options'>): string {
  const base = `${q.type}|${normalizeText(q.prompt)}|${q.options.map(normalizeText).join('|')}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < base.length; i++) {
    const c = base.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ c, 2246822519) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

/** Potongan teks soal yang sudah dikenali tandanya: **tebal**, *miring*, __garis bawah__, {3/4}, {2 3/4}. */
export type RichToken = { t: 'teks'; s: string } | { t: 'tebal' | 'miring' | 'garis'; isi: RichToken[] } | { t: 'pecahan'; utuh: string; atas: string; bawah: string };
export type RichBlock = { t: 'baris'; isi: RichToken[] } | { t: 'tabel'; baris: RichToken[][][] };

const RICH = /\{(?:(\d+)\s+)?([^{}/\s]+)\/([^{}/\s]+)\}|\*\*(\S(?:.*?\S)?)\*\*|__(\S(?:.*?\S)?)__|\B\*(\S(?:[^*]*\S)?)\*(?![*\w])/g;
function inline(s: string): RichToken[] {
  const out: RichToken[] = [];
  let at = 0;
  for (const m of s.matchAll(RICH)) {
    if (m.index! > at) out.push({ t: 'teks', s: s.slice(at, m.index) });
    if (m[2] !== undefined) out.push({ t: 'pecahan', utuh: m[1] ?? '', atas: m[2], bawah: m[3]! });
    else if (m[4] !== undefined) out.push({ t: 'tebal', isi: inline(m[4]) });
    else if (m[5] !== undefined) out.push({ t: 'garis', isi: inline(m[5]) });
    else out.push({ t: 'miring', isi: inline(m[6]!) });
    at = m.index! + m[0].length;
  }
  if (at < s.length) out.push({ t: 'teks', s: s.slice(at) });
  return out;
}

/** Urai teks soal menjadi baris & tabel (baris yang diawali "|"). Dipakai game dan Dashboard; tidak menghasilkan HTML. */
export function parseRich(text: string): RichBlock[] {
  const out: RichBlock[] = [];
  for (const line of text.split('\n')) {
    const t = line.trim();
    if (t.startsWith('|')) {
      const row = t.replace(/^\||\|$/g, '').split('|').map((c) => inline(c.trim()));
      const last = out[out.length - 1];
      if (last?.t === 'tabel') last.baris.push(row);
      else out.push({ t: 'tabel', baris: [row] });
    } else out.push({ t: 'baris', isi: inline(line) });
  }
  return out;
}

/** Teks polos untuk daftar, laporan, dan label (tanpa tanda **, {}, dsb.). */
export function plainText(text: string): string {
  const flat = (ts: RichToken[]): string => ts.map((x) => (x.t === 'teks' ? x.s : x.t === 'pecahan' ? `${x.utuh ? `${x.utuh} ` : ''}${x.atas}/${x.bawah}` : flat(x.isi))).join('');
  return parseRich(text).map((b) => (b.t === 'baris' ? flat(b.isi) : b.baris.map((r) => r.map(flat).join(' | ')).join(' / '))).join(' ').replace(/\s+/g, ' ').trim();
}
