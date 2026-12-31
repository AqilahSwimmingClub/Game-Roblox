/** Nilai 0–100, capaian, analisis soal, lembar jawaban, dan arsip nilai — perhitungan yang sama dengan aplikasi CBT. */
import { KALI_KOTA, POIN_BALAP, QUESTION_TYPE_LABEL, bagianBenar, checkAnswer, formatWaktu, plainText, poinKota, rankEntries, type AnswerKey, type AnswerPayload, type KirimanRefleksi, type QuestionType, type SessionSettings } from '@eduverse/shared';
import { query, tx } from './db/pool.js';
import type { Teacher } from './auth.js';
import { getSchool, type Limits } from './school.js';

export const capaian = (n: number, b: Limits) => (n >= b.istimewa ? 'Sangat Baik' : n >= b.baik ? 'Baik' : n >= b.memadai ? 'Cukup' : 'Kurang');

interface ScoreRow {
  score: number;
  correct: number;
  answered: number;
}
/**
 * Mode Misi: poin yang didapat ÷ seluruh poin paket (kesempatan kedua bernilai setengah; misi yang belum dikerjakan = 0).
 * Sesi lama tanpa jumlah soal tetap: benar ÷ dijawab. Djawas Racing: benar ÷ jumlah soal, tanpa bobot dan tanpa bonus balapan.
 * Djawas City Explorer: score dan total_points sama-sama dua kali bobot (lihat poinKota), jadi hasil baginya tetap bobot benar 100% + salah 50%.
 */
export function nilaiDari(s: { total_points: number | null; settings?: { questionMode?: string; questionCount?: number; game?: string }; question_ids?: string[] | null }, r: ScoreRow): number {
  if (s.settings?.game === 'racing' && s.question_ids?.length) return Math.round(Math.min(1, r.correct / s.question_ids.length) * 1000) / 10;
  const target = s.settings?.questionMode === 'jumlah' ? Math.max(s.settings.questionCount ?? 0, r.answered) : r.answered;
  const v = s.total_points ? r.score / s.total_points : target ? r.correct / target : 0;
  return Math.round(Math.min(1, v) * 1000) / 10;
}

interface SesiRow {
  id: string;
  title: string;
  class_name: string;
  code: string;
  status: string;
  subject: string;
  total_points: number | null;
  settings: Partial<SessionSettings>;
  question_ids: string[] | null;
  created_at: Date;
  started_at: Date | null;
  ended_at: Date | null;
}
interface RosterRow extends ScoreRow {
  id: string;
  absen: number;
  nickname: string;
  full_name: string | null;
  class_name: string | null;
  student_id: string | null;
  nisn: string | null;
  claimed_at: Date | null;
  last_correct_at: Date | null;
  play_ms: number;
  finish_ms: number | null;
  kicked: boolean;
}
interface Snapshot {
  prompt: string;
  type: QuestionType;
  options: string[];
  right: string[];
  key: AnswerKey;
}
interface AnswerRow {
  id: string;
  roster_id: string;
  question_id: string | null;
  answer: AnswerPayload;
  correct: boolean;
  points: number;
  attempt: number;
  snap: Snapshot | null;
}

export interface NilaiSiswa {
  id: string;
  no: number;
  absen: number;
  nama: string;
  panggilan: string;
  kelas: string;
  nisn: string;
  ikut: boolean;
  poin: number;
  benar: number;
  dijawab: number;
  total: number;
  /** null = belum pernah masuk. */
  nilai: number | null;
  capaian: string;
  waktu: string;
  mainMs: number;
  /** Djawas Racing: Poin Game; Djawas City Explorer: Uang Kota. Bersama peringkatnya, terpisah dari nilai. */
  balap?: { poin: number; ke: number };
  /** Tugas Refleksi: catatan belajar siswa dan waktu kirimnya. */
  refleksi?: KirimanRefleksi;
}
export interface AnalisisSoal {
  no: number;
  id: string;
  tanya: string;
  bentuk: string;
  tipe: QuestionType;
  kunci: string;
  poin: number;
  benar: number;
  n: number;
  pilih: string;
}

const huruf = (i: number) => String.fromCharCode(65 + i);
/** Jawaban/kunci sebagai teks pendek seperti di CBT: "A", "A,C", "B,S,B". */
export function tulisJawab(q: { options: string[]; right: string[] }, a: AnswerPayload | AnswerKey): string {
  switch (a.type) {
    case 'pg':
      return huruf(a.index);
    case 'pgk':
      return [...a.indices].sort((x, y) => x - y).map(huruf).join(',') || '-';
    case 'kategori':
      return a.values.map((v) => (v < 0 ? '-' : (q.right[v]?.[0] ?? (v ? 'S' : 'B')).toUpperCase())).join(',');
    case 'bs':
      return a.value ? 'Benar' : 'Salah';
    case 'isian':
      return 'accepted' in a ? a.accepted.join(' / ') : a.text;
    case 'jodoh':
      // jawaban siswa memakai urutan layar yang sudah diacak dan tidak tersimpan, jadi tidak bisa ditulis
      return '';
  }
}

export async function hasilUjian(sessionId: string) {
  // semuanya berangkat serentak: database jauh, jadi yang mahal adalah jumlah perjalanan bergiliran
  const [s, { limits }, roster, answers] = await Promise.all([
    query<SesiRow>('SELECT * FROM sessions WHERE id = $1', [sessionId]).then((r) => r.rows[0]!),
    getSchool(),
    query<RosterRow>('SELECT r.*, c.nisn FROM session_roster r LEFT JOIN class_students c ON c.id = r.student_id WHERE r.session_id = $1', [sessionId]).then((r) => r.rows),
    query<AnswerRow>(
      'SELECT id, roster_id, question_id, answer, correct, points, attempt, question_snapshot AS snap FROM answers WHERE session_id = $1 ORDER BY created_at, id',
      [sessionId],
    ).then((r) => r.rows),
  ]);
  const ids = s.question_ids?.length ? s.question_ids : [...new Set(answers.map((a) => a.question_id).filter((x): x is string => !!x))];
  const bank = await query<{ id: string; prompt: string; type: QuestionType; options: string[]; right_items: string[]; answer_key: AnswerKey; points: number }>(
    'SELECT id, prompt, type, options, right_items, answer_key, points FROM questions WHERE id = ANY($1::uuid[]) ORDER BY created_at, id',
    [ids],
  );
  const kota = s.settings.game === 'city';
  const total = s.settings.questionMode === 'misi' ? ids.length : 0;
  const by = new Map<string, AnswerRow[]>();
  for (const a of answers) {
    const k = `${a.roster_id}|${a.question_id}`;
    by.set(k, [...(by.get(k) ?? []), a]);
  }

  const playing = rankEntries(
    roster.filter((r) => !r.kicked).map((r) => ({ r, studentId: r.id, nama: r.nickname, absen: r.absen, poin: r.score, benar: r.correct, lastCorrectAt: r.last_correct_at?.getTime() ?? null, waktuMs: r.finish_ms })),
  ).map((x) => x.r);
  const baris: NilaiSiswa[] = playing.map((r) => {
    const ikut = !!r.claimed_at || r.answered > 0;
    const nilai = ikut ? nilaiDari(s, r) : null;
    return {
      id: r.id,
      no: 0,
      absen: r.absen,
      nama: r.full_name ?? r.nickname,
      panggilan: r.nickname,
      kelas: r.class_name ?? s.class_name,
      nisn: r.nisn ?? '',
      ikut,
      poin: kota ? r.score / KALI_KOTA : r.score,
      benar: r.correct,
      dijawab: r.answered,
      total: total || r.answered,
      nilai,
      capaian: nilai === null ? '' : capaian(nilai, limits),
      waktu: formatWaktu(r.finish_ms),
      mainMs: r.play_ms,
      ...(s.settings.refleksi?.[r.id] ? { refleksi: s.settings.refleksi[r.id] } : {}),
    };
  });
  if (s.settings.game === 'racing' || kota) {
    // dihitung dari poin soal yang tersimpan, jadi ikut benar setelah kunci diperbarui
    const b = s.settings.balap ?? {};
    const urut = baris.filter((x) => x.ikut).map((x) => ({ x, poin: (kota ? 0 : x.poin * POIN_BALAP) + (b[x.absen]?.[0] ?? 0), ke: b[x.absen]?.[1] ?? 99 }));
    urut.sort((p, q) => q.poin - p.poin || p.ke - q.ke).forEach((u, i) => (u.x.balap = { poin: u.poin, ke: i + 1 }));
  }
  baris.sort((a, b) => Number(b.ikut) - Number(a.ikut));
  baris.forEach((b, i) => (b.no = i + 1));

  const soal = bank.rows.map((q) => ({ id: q.id, prompt: q.prompt, type: q.type, options: q.options, right: q.right_items, key: q.answer_key, points: q.points }));
  // soal yang sudah dihapus dari Bank Soal tetap tampil dari cuplikan jawabannya
  const have = new Set(soal.map((q) => q.id));
  for (const a of answers) if (a.question_id === null && a.snap?.type && !have.has(a.snap.prompt)) {
    have.add(a.snap.prompt);
    soal.push({ id: a.snap.prompt, points: 0, ...a.snap });
  }
  const ikutIds = baris.filter((b) => b.ikut).map((b) => b.id);
  const lembar: Record<string, { j: string; ket: 'benar' | 'kedua' | 'sebagian' | 'salah' | 'kosong'; poin: number }[]> = Object.fromEntries(ikutIds.map((id) => [id, []]));
  const analisis: AnalisisSoal[] = soal.map((q, i) => {
    let benar = 0;
    let n = 0;
    const pilih = new Array<number>(q.options.length).fill(0);
    for (const id of ikutIds) {
      const list = by.get(`${id}|${q.id}`) ?? answers.filter((a) => a.question_id === null && a.roster_id === id && a.snap?.prompt === q.id);
      const ok = list.find((a) => a.correct);
      const last = ok ?? list.at(-1);
      const poin = list.reduce((a, x) => a + x.points, 0) / (kota ? KALI_KOTA : 1);
      lembar[id]!.push({ j: last ? tulisJawab(q, last.answer) || '(menjodohkan)' : '-', ket: ok ? (ok.attempt > 1 ? 'kedua' : 'benar') : poin && !kota ? 'sebagian' : last ? 'salah' : 'kosong', poin });
      if (!last) continue;
      n++;
      if (ok) benar++;
      // pilihan pada percobaan pertama: di situlah salah paham siswa terlihat
      const first = list[0]!.answer;
      if (first.type === 'pg') pilih[first.index]!++;
      else if (first.type === 'pgk') for (const x of first.indices) pilih[x]!++;
    }
    return {
      no: i + 1,
      id: q.id,
      tanya: plainText(q.prompt).replace(/\s+/g, ' '),
      bentuk: QUESTION_TYPE_LABEL[q.type],
      tipe: q.type,
      kunci: q.key.type === 'jodoh' ? q.key.pairs.map((p, k) => `${k + 1}→${q.right[p] ?? '?'}`).join(', ') : tulisJawab(q, q.key),
      poin: q.points,
      benar,
      n,
      pilih: q.type === 'pg' || q.type === 'pgk' ? pilih.map((x, k) => `${huruf(k)}: ${x}`).join(', ') : '',
    };
  });
  return {
    ujian: { id: s.id, judul: s.title, kelas: s.class_name, kode: s.code, status: s.status, mapel: s.subject, jumlahSoal: soal.length, dibuat: s.created_at, mulai: s.started_at, selesai: s.ended_at, misi: s.settings.questionMode === 'misi', tampilNilai: s.settings.tampilNilai !== false, tenggat: s.settings.tenggat ?? null, game: s.settings.game ?? 'eduverse', mode: s.settings.mode ?? 'individu' },
    /** Poin soalnya berbeda-beda: nilai dihitung menurut bobot. */
    bobot: s.settings.game !== 'racing' && new Set(soal.map((q) => q.points)).size > 1,
    batas: limits,
    baris,
    analisis,
    lembar,
  };
}
export type HasilUjian = Awaited<ReturnType<typeof hasilUjian>>;

/**
 * Hitung ulang nilai ujian yang sudah selesai dengan kunci & poin terbaru dari Bank Soal.
 * Soal yang bentuk/jumlah pilihannya berubah, dihapus, atau menjodohkan (urutan layarnya tidak tersimpan) dilewati.
 */
export async function hitungUlang(sessionId: string) {
  return tx(async (c) => {
    const s = (await c.query<SesiRow>('SELECT * FROM sessions WHERE id = $1 FOR UPDATE', [sessionId])).rows[0]!;
    const ids = s.question_ids ?? [];
    const bank = new Map(
      (await c.query<{ id: string; type: QuestionType; options: string[]; answer_key: AnswerKey; points: number }>('SELECT id, type, options, answer_key, points FROM questions WHERE id = ANY($1::uuid[])', [ids])).rows.map((q) => [q.id, q]),
    );
    const answers = (await c.query<AnswerRow>('SELECT id, roster_id, question_id, answer, correct, points, attempt, question_snapshot AS snap FROM answers WHERE session_id = $1 ORDER BY created_at, id', [sessionId])).rows;
    const skipped = new Set<string>();
    const updates: { id: string; correct: boolean; points: number; key: AnswerKey }[] = [];
    const solved = new Set<string>();
    for (const a of answers) {
      const q = a.question_id ? bank.get(a.question_id) : undefined;
      if (!q || q.type === 'jodoh' || a.snap?.type !== q.type || a.snap.options.length !== q.options.length) {
        skipped.add(a.question_id ?? a.snap?.prompt ?? a.id);
        updates.push({ id: a.id, correct: a.correct, points: a.points, key: a.snap?.key ?? q?.answer_key ?? ({} as AnswerKey) });
        continue;
      }
      const k = `${a.roster_id}|${a.question_id}`;
      const correct = !solved.has(k) && checkAnswer(q.answer_key, a.answer);
      if (correct) solved.add(k);
      const kedua = a.attempt > 1 ? 0.5 : 1;
      // penilaian sebagian hanya untuk percobaan yang menutup soalnya
      const bagian = !solved.has(k) && s.settings.penilaian === 'sebagian' && (a.attempt > 1 || s.settings.secondChance === false) ? bagianBenar(q.answer_key, a.answer) : 0;
      updates.push({ id: a.id, correct, points: s.settings.game === 'city' ? poinKota(q.points, correct) : Math.round(q.points * kedua * (correct ? 1 : bagian)), key: q.answer_key });
    }
    await c.query(
      `UPDATE answers a SET correct = x.correct, points = x.points, question_snapshot = a.question_snapshot || jsonb_build_object('key', x.key)
         FROM jsonb_to_recordset($1::jsonb) AS x(id bigint, correct boolean, points int, key jsonb) WHERE a.id = x.id`,
      [JSON.stringify(updates)],
    );
    // soal yang terhapus dari bank tetap dihitung dengan poin yang pernah diberikannya
    const total = ids.reduce((sum, id) => sum + (bank.has(id) ? bank.get(id)!.points * (s.settings.game === 'city' ? KALI_KOTA : 1) : Math.max(0, ...answers.filter((a) => a.question_id === id).map((a) => a.points))), 0);
    if (total) await c.query('UPDATE sessions SET total_points = $2 WHERE id = $1', [sessionId, total]);
    const rows = (
      await c.query<{ roster_id: string; score: number; correct: number }>(
        `UPDATE session_roster r SET score = COALESCE(x.score, 0), correct = COALESCE(x.correct, 0)
           FROM session_roster r2 LEFT JOIN (SELECT roster_id, sum(points)::int AS score, count(*) FILTER (WHERE correct)::int AS correct FROM answers WHERE session_id = $1 GROUP BY 1) x ON x.roster_id = r2.id
          WHERE r2.id = r.id AND r.session_id = $1 RETURNING r.id AS roster_id, r.score, r.correct`,
        [sessionId],
      )
    ).rows;
    return { rows, updated: ids.length - [...skipped].filter((x) => ids.includes(x)).length, skipped: skipped.size };
  });
}

/** Arsip Nilai: satu baris per siswa, satu kolom per ujian yang sudah selesai. Permainan kelompok tidak ikut (nilainya milik tim), begitu juga Tugas Refleksi (dikerjakan di rumah). */
export async function arsip(t: Teacher) {
  const { limits } = await getSchool();
  const s = await query<SesiRow>("SELECT * FROM sessions WHERE ($1::boolean OR teacher_id = $2) AND status = 'selesai' AND COALESCE(settings->>'game', '') <> 'refleksi' AND NOT (COALESCE(settings->>'game', '') IN ('ekspedisi', 'tata-surya', 'racing', 'city') AND settings->>'mode' = 'kelompok') ORDER BY created_at", [t.admin, t.sub]);
  const by = new Map(s.rows.map((x) => [x.id, x]));
  const r = await query<RosterRow & { session_id: string; sekarang: string | null }>(
    `SELECT r.*, c.nisn, c.class_name AS sekarang FROM session_roster r LEFT JOIN class_students c ON c.id = r.student_id
      WHERE r.session_id = ANY($1::uuid[]) AND NOT r.kicked AND (r.claimed_at IS NOT NULL OR r.answered > 0)`,
    [[...by.keys()]],
  );
  const siswa = new Map<string, { id: string; nama: string; kelas: string; nisn: string }>();
  const nilai = r.rows.map((x) => {
    const u = by.get(x.session_id)!;
    const kelas = x.sekarang ?? x.class_name ?? u.class_name;
    const nama = x.full_name ?? x.nickname;
    // siswa tanpa data Peserta (masuk dengan kode kelas) dikenali dari kelas & namanya
    const id = x.student_id ?? `${kelas}|${nama}`.toLowerCase();
    if (!siswa.has(id)) siswa.set(id, { id, nama, kelas, nisn: x.nisn ?? '' });
    const n = nilaiDari(u, x);
    return { siswaId: id, ujianId: u.id, nilai: n, capaian: capaian(n, limits), benar: x.correct, total: u.question_ids?.length || x.answered, selesai: u.ended_at };
  });
  const isi = new Set(nilai.map((n) => n.ujianId));
  const natural = new Intl.Collator('id', { numeric: true });
  return {
    ujian: s.rows.filter((u) => isi.has(u.id)).map((u) => ({ id: u.id, judul: u.title, mapel: u.subject || 'Tanpa mapel', dibuat: u.created_at })),
    siswa: [...siswa.values()].sort((a, b) => natural.compare(a.kelas, b.kelas) || natural.compare(a.nama, b.nama)),
    nilai,
  };
}
export type Arsip = Awaited<ReturnType<typeof arsip>>;
