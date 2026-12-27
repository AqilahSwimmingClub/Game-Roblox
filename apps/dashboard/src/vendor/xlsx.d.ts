/** Bagian SheetJS (pustaka yang sama dengan aplikasi CBT) yang dipakai untuk membaca daftar siswa. */
interface Sheet {
  [cell: string]: unknown;
}
interface Workbook {
  SheetNames: string[];
  Sheets: Record<string, Sheet>;
}
export function read(data: ArrayBuffer | Uint8Array | string, opts: { type: 'array' | 'string'; raw?: boolean }): Workbook;
export function writeFile(wb: Workbook, name: string): void;
export const utils: {
  sheet_to_json(s: Sheet, opts: { header: 1; raw: false; defval: '' }): string[][];
  aoa_to_sheet(rows: (string | number)[][]): Sheet;
  book_new(): Workbook;
  book_append_sheet(wb: Workbook, s: Sheet, name: string): void;
};
