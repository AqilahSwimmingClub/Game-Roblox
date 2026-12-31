/** Ekspor hasil pembelajaran ke Excel dan PDF. */
import { KALI_KOTA, formatWaktu, plainText, rankEntries } from '@eduverse/shared';
import fs from 'node:fs';
import ExcelJS from 'exceljs';
import { query } from './db/pool.js';
import { toCsv } from './tableText.js';
import { hasilUjian, type Arsip } from './nilai.js';
import { pdfHasil } from './pdfHasil.js';
import { getSchool } from './school.js';

export interface ResultRow {
  rank: number;
  absen: number;
  nama: string;
  poin: number;
  benar: number;
  dijawab: number;
  ketepatan: number;
  /** Waktu bermain saat misi terakhir selesai & lama bermain seluruhnya (ms). */
  waktuMs: number | null;
  mainMs: number;
}

/** Kolom rekap: satu definisi untuk Excel dan CSV (Google Sheets). */
type RekapRow = ResultRow & { kelas: string; nisn: string; nilai: number | null; capaian: string; soal: number; balap?: { poin: number; ke: number } };
type Kolom = { t: string; v: (r: RekapRow) => string | number }[];
const REKAP: Kolom = [
  { t: 'Peringkat', v: (r) => r.rank },
  { t: 'No Absen', v: (r) => r.absen },
  { t: 'Nama', v: (r) => r.nama },
  { t: 'Kelas', v: (r) => r.kelas },
  { t: 'NISN', v: (r) => r.nisn },
  { t: 'Nilai', v: (r) => r.nilai ?? '' },
  { t: 'Capaian', v: (r) => r.capaian },
  { t: 'Total Poin', v: (r) => r.poin },
  { t: 'Misi Selesai', v: (r) => r.dijawab },
  { t: 'Benar', v: (r) => r.benar },
  { t: 'Ketepatan (%)', v: (r) => r.ketepatan },
  { t: 'Waktu Selesai', v: (r) => formatWaktu(r.waktuMs) },
  { t: 'Total Waktu Bermain', v: (r) => formatWaktu(r.mainMs) },
];
/** Djawas Racing: Nilai Ujian dan Poin Game dipisahkan, supaya kecepatan balapan tidak tertukar dengan nilai. */
const REKAP_BALAP: Kolom = [
  { t: 'No Absen', v: (r) => r.absen },
  { t: 'Nama', v: (r) => r.nama },
  { t: 'Kelas', v: (r) => r.kelas },
  { t: 'NISN', v: (r) => r.nisn },
  { t: 'Jumlah Soal', v: (r) => r.soal },
  { t: 'Soal Terjawab', v: (r) => r.dijawab },
  { t: 'Benar', v: (r) => r.benar },
  { t: 'Salah', v: (r) => r.dijawab - r.benar },
  { t: 'Nilai Ujian (0-100)', v: (r) => r.nilai ?? '' },
  { t: 'Capaian', v: (r) => r.capaian },
  { t: 'Poin Game', v: (r) => r.balap?.poin ?? '' },
  { t: 'Peringkat Balap', v: (r) => r.balap?.ke ?? '' },
];
/** Djawas City Explorer: Nilai Ujian terkunci dari jawaban; Uang Kota hanya untuk permainan. */
const REKAP_KOTA: Kolom = [
  { t: 'No. Absen', v: (r) => r.absen },
  { t: 'Nama', v: (r) => r.nama },
  { t: 'Kelas', v: (r) => r.kelas },
  { t: 'NISN', v: (r) => r.nisn },
  { t: 'Progres', v: (r) => `${r.dijawab}/${r.soal}` },
  { t: 'Benar', v: (r) => r.benar },
  { t: 'Salah', v: (r) => r.dijawab - r.benar },
  { t: 'Nilai Ujian (0-100)', v: (r) => r.nilai ?? '' },
  { t: 'Capaian', v: (r) => r.capaian },
  { t: 'Uang Kota', v: (r) => r.balap?.poin ?? '' },
  { t: 'Peringkat Kota', v: (r) => r.balap?.ke ?? '' },
];

async function rekap(sessionId: string) {
  const [{ info, rows, answers }, hasil] = await Promise.all([sessionResults(sessionId), hasilUjian(sessionId)]);
  const by = new Map(hasil.baris.map((b) => [b.absen, b]));
  const isi: RekapRow[] = rows.filter((r) => by.has(r.absen)).map((r) => {
    const b = by.get(r.absen)!;
    return { ...r, nama: b.nama, kelas: b.kelas, nisn: b.nisn, nilai: b.nilai, capaian: b.capaian, soal: hasil.ujian.jumlahSoal, balap: b.balap };
  });
  const balapan = hasil.ujian.game === 'racing';
  const kota = hasil.ujian.game === 'city';
  if (balapan || kota) isi.sort((a, b) => a.absen - b.absen);
  return { info, rows: isi, answers, hasil, kolom: kota ? REKAP_KOTA : balapan ? REKAP_BALAP : REKAP };
}

export async function resultsCsv(sessionId: string): Promise<string> {
  const { rows, kolom } = await rekap(sessionId);
  return toCsv([kolom.map((c) => c.t), ...rows.map((r) => kolom.map((c) => c.v(r)))]);
}

export interface SessionInfo {
  title: string;
  class_name: string;
  code: string;
  started_at: Date | null;
  ended_at: Date | null;
}

export async function sessionResults(sessionId: string): Promise<{ info: SessionInfo | null; rows: ResultRow[]; answers: AnswerDetail[] }> {
  const s = await query<SessionInfo>('SELECT title, class_name, code, started_at, ended_at FROM sessions WHERE id = $1', [sessionId]);
  const r = await query<{ absen: number; nickname: string; score: number; correct: number; answered: number; last_correct_at: Date | null; play_ms: number; finish_ms: number | null; kicked: boolean }>(
    'SELECT absen, nickname, score, correct, answered, last_correct_at, play_ms, finish_ms, kicked FROM session_roster WHERE session_id = $1',
    [sessionId],
  );
  // aturan urutan yang sama dengan papan peringkat & podium; siswa yang dikeluarkan ditaruh di bawah
  const urut = (dikeluarkan: boolean) =>
    rankEntries(r.rows.filter((x) => x.kicked === dikeluarkan).map((x) => ({ x, studentId: String(x.absen), nama: x.nickname, absen: x.absen, poin: x.score, benar: x.correct, lastCorrectAt: x.last_correct_at?.getTime() ?? null, waktuMs: x.finish_ms })));
  const rows = [...urut(false), ...urut(true)].map(({ x }, i) => ({
    rank: i + 1,
    absen: x.absen,
    nama: x.nickname,
    poin: x.score,
    benar: x.correct,
    dijawab: x.answered,
    ketepatan: x.answered ? Math.round((x.correct / x.answered) * 100) : 0,
    waktuMs: x.finish_ms,
    mainMs: x.play_ms,
  }));
  const a = await query<AnswerDetail>(
    // cuplikan soal saat dijawab (migrasi 007) diutamakan: hasil sesi lama tidak berubah walau soal diedit/dihapus
    `SELECT a.created_at, r.absen, r.nickname,
            COALESCE(a.question_snapshot->>'subject', q.subject) AS subject,
            COALESCE(a.question_snapshot->>'topic', q.topic) AS topic,
            COALESCE(a.question_snapshot->>'prompt', q.prompt) AS prompt,
            a.correct, a.points, a.attempt, a.zone, a.world
       FROM answers a JOIN session_roster r ON r.id = a.roster_id LEFT JOIN questions q ON q.id = a.question_id
      WHERE a.session_id = $1 ORDER BY a.created_at`,
    [sessionId],
  );
  return { info: s.rows[0] ?? null, rows, answers: a.rows };
}

export interface AnswerDetail {
  created_at: Date;
  absen: number;
  nickname: string;
  world?: string | null;
  subject: string | null;
  topic: string | null;
  prompt: string | null;
  correct: boolean;
  points: number;
  attempt: number;
  zone: string | null;
}

const BIRU = 'FF172B4A';
/** Judul tabel tebal putih di atas biru, bergaris tipis; judul tetap terlihat saat digulir. */
function rapikan(ws: ExcelJS.Worksheet, headRow: number, widths: number[]) {
  widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
  ws.views = [{ state: 'frozen', ySplit: headRow }];
  const garis = { style: 'thin' as const, color: { argb: 'FFC9D5E1' } };
  ws.eachRow((row, n) => {
    if (n < headRow) return;
    row.eachCell({ includeEmpty: true }, (cell, c) => {
      if (c > widths.length) return;
      cell.border = { top: garis, left: garis, bottom: garis, right: garis };
      if (n !== headRow) return;
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BIRU } };
      cell.alignment = { wrapText: true, vertical: 'middle' };
    });
  });
}
const tanggal = (d: Date | string | null) => (d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }) : '');
const tulisWaktu = (d: Date | string) => new Date(d).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });

export async function resultsXlsx(sessionId: string): Promise<Buffer> {
  const [{ info, rows, answers, hasil, kolom }, school] = await Promise.all([rekap(sessionId), getSchool()]);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Djawas EduPlay';
  const ws = wb.addWorksheet('Rekap Nilai');
  ws.addRow([`Hasil ${info?.title ?? ''}`]).font = { bold: true, size: 14 };
  ws.addRow([[school.name, hasil.ujian.mapel, `Kelas ${info?.class_name ?? ''}`, info?.ended_at ? tanggal(info.ended_at) : 'belum selesai'].filter(Boolean).join(' · ')]);
  ws.addRow([]);
  ws.addRow(kolom.map((c) => c.t));
  for (const r of rows) ws.addRow(kolom.map((c) => c.v(r)));
  rapikan(ws, 4, kolom.map((c) => (c.t === 'Nama' ? 28 : c.t === 'NISN' || c.t === 'Capaian' ? 15 : 12)));

  const wq = wb.addWorksheet('Analisis Soal');
  wq.addRow(['No', 'Pertanyaan', 'Bentuk', 'Kunci', 'Poin', 'Dijawab benar', 'Dijawab', 'Persen', 'Pilihan siswa']);
  for (const a of hasil.analisis) wq.addRow([a.no, a.tanya, a.bentuk, a.kunci, a.poin, a.benar, a.n, a.n ? Math.round((a.benar / a.n) * 100) : '', a.pilih]);
  rapikan(wq, 1, [6, 60, 20, 24, 8, 12, 10, 10, 30]);

  const wl = wb.addWorksheet('Jawaban per Siswa');
  wl.addRow(['Nama', 'Kelas', ...hasil.analisis.map((a) => `No ${a.no}`)]);
  wl.addRow(['Kunci', '', ...hasil.analisis.map((a) => a.kunci)]);
  for (const b of hasil.baris.filter((x) => x.ikut)) {
    const row = wl.addRow([b.nama, b.kelas, ...hasil.lembar[b.id]!.map((x) => x.j)]);
    hasil.lembar[b.id]!.forEach((x, i) => {
      if (x.ket !== 'kosong') row.getCell(i + 3).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: x.ket === 'salah' ? 'FFF9DEDC' : 'FFD8EFE1' } };
    });
  }
  rapikan(wl, 1, [28, 10, ...hasil.analisis.map(() => 10)]);

  if (hasil.ujian.game === 'refleksi') {
    const wr = wb.addWorksheet('Catatan Refleksi');
    wr.addRow(['Nama', 'Kelas', 'Dikirim', 'Terlambat', 'Hari ini saya belajar', 'Yang belum saya pahami']);
    for (const b of hasil.baris) wr.addRow([b.nama, b.kelas, b.refleksi ? tulisWaktu(new Date(b.refleksi.kirim)) : 'Belum mengirim', b.refleksi?.telat ? 'Ya' : '', b.refleksi?.belajar ?? '', b.refleksi?.belum ?? '']);
    rapikan(wr, 1, [28, 10, 20, 10, 60, 60]);
  }

  const wa = wb.addWorksheet('Detail Jawaban');
  wa.addRow(['Waktu', 'No Absen', 'Nama', 'Mapel', 'Materi', 'Soal', 'Benar', 'Poin', 'Percobaan', 'Zona']);
  for (const a of answers) wa.addRow([tulisWaktu(a.created_at), a.absen, a.nickname, a.subject ?? '', a.topic ?? '', plainText(a.prompt ?? ''), a.correct ? 'Ya' : 'Tidak', a.points / (hasil.ujian.game === 'city' ? KALI_KOTA : 1), a.attempt, a.zone ?? '']);
  rapikan(wa, 1, [20, 10, 22, 18, 22, 60, 9, 9, 11, 16]);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Arsip Nilai: satu lembar per mata pelajaran (siswa × ujian) + lembar rincian. */
export async function arsipXlsx(a: Arsip, kelas: string): Promise<Buffer> {
  const school = await getSchool();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Djawas EduPlay';
  const siswa = a.siswa.filter((s) => !kelas || s.kelas === kelas);
  const nilai = new Map(a.nilai.map((n) => [`${n.siswaId}|${n.ujianId}`, n]));
  const used = new Set(['rincian']);
  for (const mapel of [...new Set(a.ujian.map((u) => u.mapel))]) {
    const ujian = a.ujian.filter((u) => u.mapel === mapel && siswa.some((s) => nilai.has(`${s.id}|${u.id}`)));
    if (!ujian.length) continue;
    // nama lembar Excel: paling panjang 31 huruf, tanpa tanda tertentu, tidak boleh kembar
    const base = mapel.replace(/[\\/:*?[\]']+/g, ' ').trim().slice(0, 27) || 'Mapel';
    let name = base;
    for (let i = 2; used.has(name.toLowerCase()); i++) name = `${base} ${i}`;
    used.add(name.toLowerCase());
    const ws = wb.addWorksheet(name);
    ws.addRow([`Rekap Nilai ${mapel}`]).font = { bold: true, size: 14 };
    ws.addRow([[school.name, kelas ? `Kelas ${kelas}` : 'Semua kelas', tanggal(new Date())].filter(Boolean).join(' · ')]);
    ws.addRow([]);
    ws.addRow(['No', 'Nama', 'Kelas', 'NISN', ...ujian.map((u) => `${u.judul}\n${tanggal(u.dibuat)}`), 'Rata-rata']);
    siswa.forEach((s, i) => {
      const n = ujian.map((u) => nilai.get(`${s.id}|${u.id}`)?.nilai ?? null);
      const isi = n.filter((x): x is number => x !== null);
      ws.addRow([i + 1, s.nama, s.kelas, s.nisn, ...n.map((x) => x ?? '-'), isi.length ? Math.round((isi.reduce((p, q) => p + q, 0) / isi.length) * 10) / 10 : '-']);
    });
    rapikan(ws, 4, [6, 28, 10, 15, ...ujian.map(() => 18), 12]);
  }
  const wr = wb.addWorksheet('Rincian');
  wr.addRow(['Tanggal', 'Nama', 'Kelas', 'NISN', 'Mata pelajaran', 'Ujian', 'Benar', 'Jumlah soal', 'Nilai', 'Capaian']);
  const sById = new Map(siswa.map((s) => [s.id, s]));
  const uById = new Map(a.ujian.map((u) => [u.id, u]));
  for (const n of a.nilai) {
    const s = sById.get(n.siswaId);
    const u = uById.get(n.ujianId);
    if (s && u) wr.addRow([tanggal(n.selesai), s.nama, s.kelas, s.nisn, u.mapel, u.judul, n.benar, n.total, n.nilai, n.capaian]);
  }
  rapikan(wr, 1, [20, 28, 10, 15, 20, 30, 9, 10, 9, 14]);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export interface PdfOptions {
  /** Satu kelas per berkas supaya nilai kelas lain tidak ikut terkirim. */
  kelas?: string;
  guru?: string;
  kertas?: 'A4' | 'F4';
  capaian?: boolean;
}
/** Logo kop (PNG berpalet, ikut disalin ke dist saat build). */
const LOGO = (() => {
  try {
    return new Uint8Array(fs.readFileSync(new URL('./aset/kop.png', import.meta.url)));
  } catch {
    return null; // tanpa logo, PDF tetap bisa dibuat
  }
})();
/** PDF untuk orang tua: urut nama, tanpa NISN dan tanpa jawaban. */
export async function resultsPdf(sessionId: string, o: PdfOptions = {}): Promise<Buffer> {
  const [h, school] = await Promise.all([hasilUjian(sessionId), getSchool()]);
  const baris = h.baris.filter((b) => !o.kelas || b.kelas === o.kelas).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  const kelas = o.kelas || (new Set(baris.map((b) => b.kelas)).size === 1 ? baris[0]!.kelas : '');
  const angka = (n: number) => String(n).replace('.', ',');
  const ket = [`${[h.ujian.mapel, kelas ? `Kelas ${kelas}` : 'Semua kelas', tanggal(h.ujian.dibuat)].filter(Boolean).join('. ')}.${h.bobot ? ' Nilai menurut bobot soal.' : ''}`];
  if (o.capaian !== false) ket.push(`Sangat Baik mulai ${angka(h.batas.istimewa)}, Baik mulai ${angka(h.batas.baik)}, Cukup mulai ${angka(h.batas.memadai)}.`);
  return Buffer.from(pdfHasil({ sekolah: school.name, judul: `Hasil ${h.ujian.judul}`, ket, kelas, capaian: o.capaian !== false, guru: o.guru, tanggal: tanggal(new Date()), kertas: o.kertas, baris }, LOGO));
}
