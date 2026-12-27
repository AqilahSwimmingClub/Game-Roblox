/** Tabel soal berbentuk teks: CSV (koma, titik koma, atau tab — termasuk sel yang disalin dari Excel/Google Sheets) dan JSON. */
import type { TableRow } from './importer.js';

/** Pesan yang aman ditampilkan ke guru. */
export class TableError extends Error {}

/** Pemisah = tanda yang paling banyak muncul di baris judul (Excel berbahasa Indonesia memakai titik koma). */
function delimiterOf(text: string): string {
  let head = '';
  let quoted = false;
  for (const ch of text) {
    if (ch === '"') quoted = !quoted;
    else if (ch === '\n' && !quoted) {
      if (head.trim()) break;
    } else if (!quoted) head += ch;
  }
  const count = (d: string) => head.split(d).length;
  return ['\t', ';', ','].reduce((best, d) => (count(d) > count(best) ? d : best), ',');
}

export function parseCsv(input: string): TableRow[] {
  // baris "sep=;" yang kadang ditulis Excel bukan data
  const text = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/^\s*sep=.\n/i, '');
  const sep = delimiterOf(text);
  const out: TableRow[] = [];
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let line = 1;
  let first = 1;
  const endRow = () => {
    cells.push(cell);
    if (cells.some((c) => c.trim())) out.push({ n: first, cells });
    cells = [];
    cell = '';
    first = line;
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === '\n') line++;
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (ch === '"' && !cell.trim()) {
      quoted = true;
      cell = '';
    } else if (ch === sep) {
      cells.push(cell);
      cell = '';
    } else if (ch === '\n') endRow();
    else cell += ch;
  }
  if (quoted) throw new TableError(`tanda kutip (") yang dibuka di baris ${first} tidak ditutup.`);
  endRow();
  return out;
}

const plain = (v: unknown) => (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? v : '');

/** `[ {pertanyaan, opsi_a, …}, … ]`, atau objek yang memuat daftar itu, mis. `{ "soal": [ … ] }`. `opsi: ["…"]` juga diterima. */
export function parseJsonTable(input: string): TableRow[] {
  const text = input.replace(/^\uFEFF/, '').trim().replace(/^```\w*\s*/, '').replace(/```\s*$/, '');
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (e) {
    const at = /position (\d+)/.exec((e as Error).message);
    const line = at ? ` di sekitar baris ${text.slice(0, Number(at[1])).split('\n').length}` : '';
    throw new TableError(`JSON tidak terbaca${line}. Periksa koma, tanda kutip, dan kurung penutupnya.`);
  }
  const list = Array.isArray(data) ? data : data && typeof data === 'object' ? Object.values(data).find(Array.isArray) : null;
  if (!Array.isArray(list) || !list.length) throw new TableError('JSON harus berupa daftar soal: [ { "pertanyaan": "…", "opsi_a": "…", … } ].');
  const items = list.map((x) => {
    const o: Record<string, unknown> = x && typeof x === 'object' && !Array.isArray(x) ? { ...(x as Record<string, unknown>) } : {};
    const opsi = o.opsi ?? o.pilihan;
    if (opsi && typeof opsi === 'object') {
      const pairs = Array.isArray(opsi) ? opsi.map((v, i) => ['abcdefgh'[i] ?? '', v] as const) : Object.entries(opsi);
      for (const [k, v] of pairs) if (/^[a-h]$/i.test(k)) o[`opsi_${k.toLowerCase()}`] = v;
      delete o.opsi;
      delete o.pilihan;
    }
    return o;
  });
  const head = [...new Set(items.flatMap((o) => Object.keys(o)))];
  return [{ n: 0, cells: head }, ...items.map((o, i) => ({ n: i + 1, cells: head.map((k) => (Array.isArray(o[k]) ? (o[k] as unknown[]).map(plain).join(', ') : plain(o[k]))) }))];
}

/** Tabel → CSV UTF-8 (dengan BOM agar Excel membaca huruf khusus). Teks yang diawali = + - @ diberi ' supaya tidak dijalankan sebagai rumus. */
export function toCsv(rows: (string | number | null)[][]): string {
  const cell = (v: string | number | null) => {
    if (v === null) return '';
    if (typeof v === 'number') return String(v);
    const s = /^[=+\-@\t]/.test(v) ? `'${v}` : v;
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return `\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}
