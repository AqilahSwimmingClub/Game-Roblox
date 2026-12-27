/**
 * Membaca naskah soal gaya CBT dari teks (hasil Word, tempelan, atau jawaban AI): soal bernomor, pilihan A–H, lalu
 * "Kunci:" di bawah soal, di akhir berkas, atau di berkas terpisah. Aturannya sama dengan aplikasi CBT guru sehingga
 * satu berkas bisa dipakai di kedua aplikasi.
 */
export interface CbtItem {
  no: number;
  stimulus: string;
  prompt: string;
  /** id gambar (lihat cbtDocx.ts) */
  image: string;
  options: { text: string; image: string }[];
  key: string;
  label: string;
  explanation: string;
  weight: number | null;
  /** Poin apa adanya dari kolom `poin` (mengalahkan bobot). */
  points?: number;
  /** Soal isian/uraian di bagian tanpa pilihan. */
  essay: boolean;
  notes: string[];
}

type Key = { key: string; explanation: string };

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
export const superscript = (s: string) => s.replace(/[\d-]/g, (c) => SUP[c]!);

const NUMBER = /^\s*(\d{1,3})\s*[.)](?:\s+|(?=[^\d\s]))(.*)$/;
const OPTION = /^\s*([A-Ha-h])\s*[.)]\s*(.*)$/;
const KEY = /^\s*(?:kunci(?:\s+jawaban)?|jawaban(?:\s+(?:yang\s+)?benar)?)\s*[:=]\s*(.+)$/i;
const EXPLAIN = /^\s*pembahasan\s*[:=]\s*(.*)$/i;
const WEIGHT = /^\s*(?:bobot|skor|poin)\s*[:=]\s*(\d{1,3})\b.*$/i;
const LABEL = /^\s*(?:label|kategori)\s*[:=]\s*(.+\/.+)$/i;

// Judul bagian, petunjuk umum, dan baris identitas bukan isi soal.
const SECTION = /^bagian\s+(?:[ivx]+|\d+|[a-e])\s*(?:[.:)–-]|$)/i;
const LETTER_SECTION = /^([IVX]+|[A-E])\s*[.)]\s*(?:soal\s+)?(?:pilihan\s+ganda|isian|uraian|esai|essay)\b/i;
const ESSAY = /isian|uraian|esai|essay/i;
const INSTRUCTION = /^(?:berilah\s+tanda|pilihlah\s+(?:salah\s+satu\s+)?(?:jawaban|huruf)|isilah\s+titik|lengkapilah\s+titik|jawablah\s+(?:pertanyaan|soal)|petunjuk\s+(?:pengerjaan|umum))/i;
const IDENTITY = /^\|?\s*(?:nama|kelas|hari|tanggal|nilai|no)\b[^|]*:\s*[.…_]{3,}/i;
const DOTS = /^[.…_\s]{10,}$/;
const KEY_HEADING = /^kunci\s+jawaban(?:\s*:?\s*$|\s*(?:&|\(|dan\b|pilihan\b|soal\b))/i;
const RANGE = '(\\d{1,3})\\s*(?:-|–|—|s\\.?\\s?d\\.?|sampai(?:\\s+dengan)?|hingga|dan)\\s*(?:nomor\\s*)?(\\d{1,3})';
const SHARED = new RegExp(`^(?:bacaan|teks|tabel|data|gambar)\\s+(?:(?:ini|berikut)\\s+)?untuk\\s+(?:soal\\s+)?(?:nomor|no\\.?)\\s*${RANGE}\\s*[.:]?\\s*(?:\\n|$)`, 'i');
const SHARED_ANY = new RegExp(`(?:soal|nomor|no\\.?)[^\\d\\n]{0,20}${RANGE}`, 'i');

const ONE = '(?:benar|salah|[A-HS])';
const KEY_CELL = new RegExp(`^${ONE}(?:\\s*(?:[,;]|dan|\\s)\\s*${ONE})*\\.?$`, 'i');
const KEY_LINE = new RegExp(`^(\\d{1,3})\\s*[.)]\\s*(?:kunci|jawaban)(?:\\s+jawaban)?\\s*[:=]\\s*(${ONE}(?:\\s*(?:[,;]|dan|\\s)\\s*${ONE})*)\\.?$`, 'i');
const isKeyText = (s: string) => KEY_CELL.test(s.trim());

/** Kunci dari tabel (No, Jawaban, Pembahasan), "1. B  2. A", atau "1. Jawaban: B" → nomor → kunci. */
export function readKeys(text: string): Map<number, Key> {
  const out = new Map<number, Key>();
  let last: Key | null = null;
  let header: string[] | null = null;
  const put = (no: string, key: string, explanation = '') => {
    last = null;
    const n = Number.parseInt(no, 10);
    if (out.has(n)) return;
    last = { key: key.replace(/\.$/, '').trim(), explanation };
    out.set(n, last);
  };
  const numeric = (s?: string) => /^\d{1,3}[.)]?$/.test(s ?? '');
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (/^\|.*\|$/.test(line)) {
      const cells = line.slice(1, -1).split('|').map((c) => c.trim());
      if (cells.length > 2 && !numeric(cells[0]) && cells.slice(1).every((c) => !c || numeric(c))) {
        header = cells; // tabel mendatar: baris nomor, lalu baris jawaban
        continue;
      }
      if (header && /jawab|kunci/i.test(cells[0]!)) {
        cells.forEach((c, i) => i && header![i] && isKeyText(c) && put(header![i]!, c));
        header = null;
        continue;
      }
      cells.forEach((c, i) => {
        if (numeric(c) && isKeyText(cells[i + 1] ?? '')) put(c, cells[i + 1]!, numeric(cells[i + 2]) ? '' : cells[i + 2] ?? '');
      });
      continue;
    }
    const one = line.match(KEY_LINE);
    if (one) {
      put(one[1]!, one[2]!);
      continue;
    }
    const why = line.match(EXPLAIN);
    if (last && why) {
      (last as Key).explanation ||= why[1]!.trim();
      continue;
    }
    if (NUMBER.test(line)) last = null;
    for (const m of line.matchAll(/(\d{1,3})\s*[.):]\s*((?:benar|salah|[A-HS])(?:\s*[,;]\s*(?:benar|salah|[A-HS]))*)(?![a-z])/gi)) put(m[1]!, m[2]!);
  }
  return out;
}

/** Isi kunci yang masih kosong dari daftar kunci. */
export function applyKeys(items: CbtItem[], keys: Map<number, Key>) {
  for (const it of items) {
    const k = keys.get(it.no);
    if (!k || it.key) continue;
    it.key = k.key;
    it.explanation ||= k.explanation;
  }
}

const SYMBOL: Record<string, string> = { times: '×', cdot: '·', div: '÷', angle: '∠', triangle: '△', leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠', pi: 'π', approx: '≈', pm: '±', degree: '°', circ: '°', rightarrow: '→', to: '→', ldots: '...', dots: '...', quad: ' ', left: '', right: '', displaystyle: '' };
const squeeze = (s: string) => s.replace(/\s+/g, '');
function plainMath(t: string): string {
  return t
    .replace(/\\\((.+?)\\\)/g, '$1')
    .replace(/\\\[(.+?)\\\]/g, '$1')
    .replace(/\$\$?(\S(?:[^$\n]*\S)?)\$\$?(?!\d)/g, '$1')
    .replace(/\\(?:text|mathrm|mathbf|textbf|overline)\s*\{([^{}]*)\}/g, '$1')
    .replace(/\^\s*\{?\s*\\(?:circ|degree)\s*\}?/g, '°')
    .replace(/(?:(\d+)\s*)?\\[dt]?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, (_, whole: string | undefined, a: string, b: string) => `{${whole ? `${whole} ` : ''}${squeeze(a)}/${squeeze(b)}}`)
    .replace(/\\sqrt\s*\{([^{}]+)\}/g, (_, x: string) => (/^\w+$/.test(x.trim()) ? `√${x.trim()}` : `√(${x.trim()})`))
    .replace(/\\([a-zA-Z]+)(?![a-zA-Z])/g, (all: string, name: string) => (Object.hasOwn(SYMBOL, name) ? SYMBOL[name]! : all))
    .replace(/\\%/g, '%')
    .replace(/\\[,;: ]/g, ' ')
    .replace(/\^\{(-?\d+)\}|\^(-?\d+)/g, (_, a?: string, b?: string) => superscript(a ?? b ?? ''));
}

const LINE_START = String.raw`(?:\d{1,3}|[A-Ha-h])\s*[.)]|(?:kunci|jawaban|pembahasan|label|bobot)\b`;
const BULLET = new RegExp(`^(\\s*)[-*•]\\s+(?=(?:\\*\\*\\s*)?(?:${LINE_START}))`, 'i');
const BOLD_START = new RegExp(`^\\s*\\*\\*\\s*(?=${LINE_START})`, 'i');

/** Buang tanda Markdown/LaTeX dari jawaban AI; bila ada MULAI SOAL … SELESAI SOAL, hanya isinya yang dipakai. */
export function tidy(raw: string): string {
  // Kode <svg> beberapa baris dan "\[gambar: …\]" disatukan dulu agar tidak terpotong pembaca soal
  const source = raw
    .replace(/<svg\b[\s\S]{1,30000}?<\/svg>/gi, (s) => s.replace(/\s+/g, ' '))
    .replace(/\\\[(\s*(?:gambar|ilustrasi|foto)\s*:[^[\]\n]*?)\s*\\?\]/gi, '[$1]');
  let lines = source.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u200b\ufeff]/g, '').replace(/\u00a0/g, ' ').split('\n');
  const mark = (l: string, word: string) => new RegExp(`^[\\s*#=_-]*${word}\\s+soal[\\s*#=_-]*$`, 'i').test(l);
  if (lines.some((l) => mark(l, 'mulai'))) {
    let inside = false;
    lines = lines.filter((l) => {
      if (mark(l, 'mulai')) {
        inside = true;
        return false;
      }
      if (mark(l, 'selesai')) inside = false;
      return inside;
    });
  }
  return lines
    .filter((l) => !/^\s*```/.test(l) && !/^\s*(?:[-*_]\s*){3,}$/.test(l) && !(l.includes('|') && /^[\s|:-]*-{2,}[\s|:-]*$/.test(l)))
    .map((l) => {
      let t = plainMath(l).replace(/\\([.()[\]*_#+-])/g, '$1').replace(/^\s*#{1,6}\s+/, '').replace(BULLET, '$1');
      if (BOLD_START.test(t)) t = t.replace(BOLD_START, '').replace(/\s*\*\*\s*/, ' ').trimEnd();
      return t.replace(/^(\s*\d{1,3}[.)]\s+)\*\*([^*]+)\*\*\s*$/, '$1$2');
    })
    .join('\n');
}

/**
 * Pisahkan gambar Word serta permintaan gambar dari teksnya. `image` berisi id gambar Word, atau permintaan yang
 * dikerjakan Panel Guru: "lukis:<perintah>", "svg:<kode>", "ilustrasi:<adegan>|<bahasa Inggris>", "foto:<kata cari>".
 */
function liftImages(text: string, notes: string[], option = false): { text: string; image: string } {
  let image = '';
  let more = false;
  const take = (id: string) => {
    if (image) more = true;
    else image = id;
    return '';
  };
  const words = (t: string) => t.replace(/[()|\s]+/g, ' ').trim();
  const clean = text
    .replace(/\[\[gambar:([^\]]+)\]\]/g, (_, id: string) => take(id))
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, (s) => take(`svg:${s}`))
    .replace(/\[\s*gambar\s*:\s*([^[\]]{1,500})\]/gi, (_, spec: string) => take(`lukis:${spec.trim()}`))
    // Pilihan jawaban tidak dilukis AI: cukup tulisannya
    .replace(/\[\s*ilustrasi\s*:\s*([^[\]|]{1,600})(?:\|\s*([^[\]]{0,900}))?\]/gi, (_, id: string, en?: string) => (option ? words(id) : take(`ilustrasi:${words(id)}|${words(en ?? '')}`)))
    .replace(/\[\s*foto\s*:\s*([^[\]]{1,200})\]/gi, (_, what: string) => take(`foto:${words(what)}`))
    .replace(/\(\s*perlu gambar\s*(?::\s*([^)]*))?\)/gi, (_, what?: string) => (notes.push(what ? `Pasang gambar: ${what.trim()}` : 'Soal ini perlu gambar'), ''))
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (more) notes.push('Ada lebih dari satu gambar; hanya gambar pertama yang dipakai');
  return { text: clean, image };
}

export function readQuestions(source: string): CbtItem[] {
  const items: CbtItem[] = [];
  const keyLines: string[] = [];
  let cur: CbtItem | null = null;
  let at: '' | 'prompt' | 'option' | 'key' | 'explanation' = '';
  let waiting: string[] = []; // teks sebelum soal berikutnya (calon bacaan)
  let inKeys = false;
  let gap = false;
  let essay = false;
  const reset = () => {
    cur = null;
    at = '';
    waiting = [];
    gap = false;
  };
  const join = (a: string, b: string) => (a ? `${a}\n${b}` : b);

  // "A. 3    B. 4    C. 5" pada satu baris dipecah menjadi satu pilihan per baris
  const lines = source.split('\n').flatMap((l) => (/^\s*[Aa]\s*[.)]/.test(l) ? l.split(/(?:\t+| {2,})(?=[B-Hb-h]\s*[.)]\s*\S)/) : [l]));
  for (const line of lines) {
    const t = line.trim();
    if (KEY_HEADING.test(t)) inKeys = true;
    if (inKeys) {
      keyLines.push(line);
      continue;
    }
    const it = cur as CbtItem | null;
    const letter = t.match(LETTER_SECTION)?.[1];
    const letterIsOption = !!letter && !!it && letter.charCodeAt(0) - 65 === it.options.length;
    if (SECTION.test(t) || (letter && !letterIsOption)) {
      essay = ESSAY.test(t);
      reset();
      continue;
    }
    if (INSTRUCTION.test(t) && (!it || it.options.length > 1 || essay)) {
      if (/^(?:isi|lengkapi)lah/i.test(t)) essay = true;
      reset();
      continue;
    }
    if (IDENTITY.test(t) || DOTS.test(t)) continue;
    if (!t) {
      gap = true;
      if (it && at === 'prompt') it.prompt += '\n';
      else if (waiting.length) waiting.push('');
      continue;
    }
    let m: RegExpMatchArray | null;
    if ((m = line.match(NUMBER)) && (!it || it.options.length || it.key || (essay && Number(m[1]) === it.no + 1))) {
      cur = { no: Number(m[1]), stimulus: waiting.join('\n').trim(), prompt: m[2]!.trim(), image: '', options: [], key: '', label: '', explanation: '', weight: null, essay, notes: [] };
      waiting = [];
      items.push(cur);
      at = 'prompt';
    } else if (it && !waiting.length && (m = t.match(KEY))) {
      // "B. enam puluh" atau "B (enam puluh)" → B
      it.key = m[1]!.trim().replace(/^([A-H])\s*(?:[.)]\s+(?![A-H]\b(?:\s*[.,)]|\s*$)).+|\(.+\)\.?)$/i, '$1');
      at = 'key';
    } else if (it && !waiting.length && (m = t.match(LABEL))) {
      it.label = m[1]!.trim();
      at = 'key';
    } else if (it && it.options.length > 1 && !waiting.length && (m = t.match(WEIGHT))) {
      it.weight = Number(m[1]) || null;
      at = 'key';
    } else if (it && !waiting.length && (m = t.match(EXPLAIN))) {
      it.explanation = m[1]!.trim();
      at = 'explanation';
    } else if (it && !waiting.length && (at === 'prompt' || at === 'option') && (m = t.match(OPTION)) && !(essay && /^[a-z]/.test(t)) && m[1]!.toUpperCase().charCodeAt(0) - 65 === it.options.length) {
      it.options.push({ text: m[2]!.trim(), image: '' });
      at = 'option';
    } else if (!it || waiting.length || at === 'key' || (it.options.length > 1 && SHARED.test(t)) || ((at === 'option' || at === 'explanation') && gap)) {
      waiting.push(line.trimEnd());
    } else if (at === 'option') {
      const o = it.options[it.options.length - 1]!;
      o.text = join(o.text, t);
    } else if (at === 'explanation') it.explanation = join(it.explanation, t);
    else it.prompt = join(it.prompt, t);
    gap = false;
  }
  applyKeys(items, readKeys(keyLines.join('\n')));

  // "Bacaan untuk soal nomor 1-3" dipakai semua soal dalam rentang itu
  for (const it of items) {
    const r = it.stimulus.match(SHARED_ANY);
    if (!r) continue;
    for (const x of items) if (x !== it && !x.stimulus && x.no >= Number(r[1]) && x.no <= Number(r[2])) x.stimulus = it.stimulus;
  }
  for (const it of items) {
    const s = liftImages(it.stimulus.replace(SHARED, ''), it.notes);
    const p = liftImages(it.prompt, it.notes);
    it.stimulus = s.text;
    it.prompt = p.text;
    it.image = s.image || p.image;
    it.options = it.options.map((o) => liftImages(o.text, it.notes, true));
    it.notes = [...new Set(it.notes)];
  }
  // "gambar nomor 9": soal muncul acak di game, jadi gambarnya disalin dan penunjuk nomornya dibuang
  const own = new Map(items.map((it) => [it.no, it.image]));
  for (const it of items) {
    if (it.image || !/gambar/i.test(it.prompt)) continue;
    const ref = Number(it.prompt.match(/\b(?:nomor|no\.?)\s*(\d{1,3})\b/i)?.[1] ?? 0);
    const img = ref && ref !== it.no ? own.get(ref) : '';
    if (!img) continue;
    it.image = img;
    it.prompt = it.prompt.replace(/\s*(?:\b(?:pada|di|dari)\s+)?(?:\bsoal\s+)?\b(?:nomor|no\.?)\s*\d{1,3}\b/i, '');
  }
  return items;
}

export type ResolvedKey =
  | { type: 'pg'; index: number }
  | { type: 'pgk'; indices: number[] }
  | { type: 'kategori'; values: number[]; labels: [string, string] }
  | { type: 'isian'; accepted: string[] };

/** Bentuk soal ditentukan dari kuncinya: "B" → PG · "A, C" → PG kompleks · "B, S, B" → benar/salah per pernyataan. */
export function resolveKey(key: string, label: string, optionCount: number): ResolvedKey | string {
  const text = key.trim();
  if (!text) return 'Kunci jawaban belum diisi';
  if (optionCount < 2) {
    if (isKeyText(text)) return 'Pilihan jawaban tidak ditemukan. Tulis pilihan dengan A. B. C. D.';
    return { type: 'isian', accepted: text.split(/\s*(?:\||;|\batau\b)\s*/i).filter(Boolean) };
  }
  const parts = text.split(/\s*(?:[,;]|\bdan\b)\s*|\s+/i).filter(Boolean).map((p) => p.replace(/[.)]+$/, '').toUpperCase());
  const labels = label.split('/').map((s) => s.trim()).filter(Boolean);
  const tf: Record<string, number> = { B: 0, BENAR: 0, S: 1, SALAH: 1 };
  if (parts.every((p) => p in tf) && (labels.length === 2 || parts.length > 1)) {
    if (parts.length !== optionCount) return `Ada ${optionCount} pernyataan, tetapi kuncinya ${parts.length}`;
    return { type: 'kategori', values: parts.map((p) => tf[p]!), labels: labels.length === 2 ? [labels[0]!, labels[1]!] : ['Benar', 'Salah'] };
  }
  const idx = [...new Set(parts.map((p) => (/^[A-H]$/.test(p) ? p.charCodeAt(0) - 65 : -1)))].sort((a, b) => a - b);
  if (idx.some((i) => i < 0 || i >= optionCount)) return `Kunci "${text.slice(0, 40)}" tidak cocok dengan ${optionCount} pilihan yang ada`;
  return idx.length === 1 ? { type: 'pg', index: idx[0]! } : { type: 'pgk', indices: idx };
}
