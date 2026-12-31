/**
 * Ekspedisi Pulau di dalam Dashboard: ujiannya, soalnya, dan nilainya tersimpan di sini seperti EDUVERSE, sedangkan
 * permainannya sendiri berjalan lewat Firebase. Tablet guru mengirim pilihan jawaban siswa; benar/salah dan nilainya
 * selalu dihitung ulang di server dari kunci Bank Soal.
 */
import { z } from 'zod';
import { GAME_NAMA, KALI_KOTA, bagianBenar, checkAnswer, DEFAULT_SETTINGS, poinKota, type AnswerKey, type AnswerPayload, type QuestionRecord, type SessionSettings } from '@eduverse/shared';
import { query, tx } from './db/pool.js';
import { gameName, type ClassStudent } from './classStudents.js';

const COCOK = ['pg', 'pgk', 'kategori', 'bs'];

/** Hanya bentuk soal yang memakai pilihan; urutannya mengikuti Bank Soal. */
export async function soalCocok(teacherId: string, ids: string[]): Promise<string[]> {
  const r = await query<{ id: string }>('SELECT id FROM questions WHERE teacher_id = $1 AND id = ANY($2::uuid[]) AND type = ANY($3) ORDER BY created_at, id', [teacherId, ids, COCOK]);
  return r.rows.map((x) => x.id);
}

export interface SoalRow {
  id: string;
  subject: string;
  topic: string;
  type: QuestionRecord['type'];
  prompt: string;
  stimulus: string;
  options: string[];
  right_items: string[];
  answer_key: AnswerKey;
  explanation: string;
  points: number;
  image: string | null;
  option_images: (string | null)[];
}
export interface SesiRow {
  id: string;
  code: string;
  title: string;
  class_name: string;
  status: string;
  settings: Partial<SessionSettings>;
  question_ids: string[] | null;
  created_at: Date;
}
/** Soal lengkap dengan kuncinya, dalam bentuk yang dibaca semua game. */
export const soalGame = (q: SoalRow) => ({ id: q.id, type: q.type, prompt: q.prompt, stimulus: q.stimulus, options: q.options, right: q.right_items, key: q.answer_key, explanation: q.explanation, points: q.points, image: q.image, optionImages: q.option_images });
/** Cuplikan soal yang disimpan bersama jawabannya, supaya hasil tetap terbaca walau soalnya kelak berubah. */
export const cuplikan = (q: SoalRow) => ({ subject: q.subject, topic: q.topic, prompt: q.prompt, type: q.type, options: q.options, right: q.right_items, key: q.answer_key, explanation: q.explanation });
export const soalSesi = (ids: string[] | null) => query<SoalRow>('SELECT * FROM questions WHERE id = ANY($1::uuid[]) ORDER BY created_at, id', [ids ?? []]).then((r) => r.rows);

/** Yang dibutuhkan tablet guru untuk membuka ruang. */
export async function dataRuang(sessionId: string) {
  const s = (await query<SesiRow>('SELECT * FROM sessions WHERE id = $1', [sessionId])).rows[0]!;
  const st = { ...DEFAULT_SETTINGS, ...s.settings };
  const [soal, peserta] = await Promise.all([
    soalSesi(s.question_ids),
    query<{ absen: number; nama: string; kelas: string | null }>('SELECT absen, COALESCE(full_name, nickname) AS nama, class_name AS kelas FROM session_roster WHERE session_id = $1 AND NOT kicked ORDER BY absen', [sessionId]).then((r) => r.rows),
  ]);
  return {
    id: s.id,
    kode: s.code,
    judul: s.title,
    kelas: s.class_name,
    status: s.status,
    mode: st.mode,
    tim: st.tim,
    cup: st.cup,
    zona: st.zona,
    bebas: st.bebas,
    durasi: st.durationMinutes,
    ulang: st.secondChance,
    kodePribadi: !!st.kodeKelas,
    peserta,
    soal: soal.map(soalGame),
  };
}

/** Nomor dan nama siswa di ruang ini; siswa yang baru ditambahkan ke kelasnya ikut dimasukkan. */
export async function pesertaRuang(sessionId: string, siswa: ClassStudent): Promise<{ absen: number; nama: string }> {
  for (let i = 0; i < 100; i++) {
    const r = (await query<{ absen: number }>('SELECT absen FROM session_roster WHERE session_id = $1 AND student_id = $2', [sessionId, siswa.id])).rows[0];
    if (r) return { absen: r.absen, nama: siswa.nama };
    await query(
      `INSERT INTO session_roster (session_id, absen, nickname, preset, approved, student_id, full_name, class_name)
       SELECT $1, n, $4, true, true, $3, $5, $6 FROM generate_series(1, 99) n
        WHERE NOT EXISTS (SELECT 1 FROM session_roster WHERE session_id = $1 AND absen = n) ORDER BY (n = $2) DESC, n LIMIT 1
       ON CONFLICT DO NOTHING`,
      [sessionId, siswa.absen, siswa.id, gameName(siswa.nama), siswa.nama, siswa.className],
    );
  }
  throw new Error('Ruang penuh');
}

const catatan = z.object({ p1: z.string().max(24).optional(), t1: z.number().optional(), p2: z.string().max(24).optional(), t2: z.number().optional() });
export const kirimanSchema = z.object({
  status: z.enum(['lobi', 'berjalan', 'jeda', 'selesai']),
  mulai: z.number().nullable().default(null),
  siswa: z
    .array(z.object({ absen: z.number().int().min(1).max(99), nama: z.string().max(60), tim: z.string().max(10).nullable().default(null), balap: z.object({ bonus: z.number().int().min(0).max(1_000_000), ke: z.number().int().min(1).max(99) }).optional(), jawab: z.record(z.string().uuid(), catatan) }))
    .max(99),
});
export type Kiriman = z.infer<typeof kirimanSchema>;

/** Pilihan di game ("A", "A,C", "B,S") → jawaban seperti di Bank Soal. */
export function bacaPilihan(type: string, jumlah: number, teks: string): AnswerPayload | null {
  const bagian = teks.split(',').map((x) => x.trim().toUpperCase());
  const huruf = bagian.map((x) => (/^[A-H]$/.test(x) ? x.charCodeAt(0) - 65 : -1));
  switch (type) {
    case 'pg':
      return huruf.length === 1 && huruf[0]! >= 0 && huruf[0]! < jumlah ? { type: 'pg', index: huruf[0]! } : null;
    case 'bs':
      return teks === 'A' || teks === 'B' ? { type: 'bs', value: teks === 'A' } : null;
    case 'pgk':
      return huruf.every((i) => i >= 0 && i < jumlah) ? { type: 'pgk', indices: [...new Set(huruf)] } : null;
    case 'kategori':
      return bagian.length === jumlah ? { type: 'kategori', values: bagian.map((x) => (x === 'B' ? 0 : x === 'S' ? 1 : -1)) } : null;
    default:
      return null;
  }
}

interface Coba {
  a: AnswerPayload;
  t: number;
  benar: boolean;
}
/** Percobaan yang dihitung: urut waktu, berhenti di jawaban benar pertama atau saat jatah salah habis. */
export function percobaan(q: { type: string; options: string[]; answer_key: AnswerKey }, catatanSoal: Kiriman['siswa'][number]['jawab'][string][], jatah: number): Coba[] {
  const semua = catatanSoal
    .flatMap((c) => [[c.p1, c.t1] as const, [c.p2, c.t2] as const].slice(0, jatah))
    .flatMap(([p, t]) => {
      const a = p === undefined ? null : bacaPilihan(q.type, q.options.length, p);
      return a ? [{ a, t: t ?? 0, benar: checkAnswer(q.answer_key, a) }] : [];
    })
    .sort((x, y) => x.t - y.t);
  const i = semua.findIndex((x) => x.benar);
  // salah lebih banyak daripada jatah (dua anggota menjawab bersamaan): cukup yang pertama dan yang menutup soalnya
  if (i >= jatah) return [...semua.slice(0, jatah - 1), semua[i]!];
  return semua.slice(0, i >= 0 ? i + 1 : jatah);
}

/** Tulis ulang seluruh hasil ujian ini dari kiriman tablet guru. false = kiriman lebih sedikit daripada hasil akhir yang sudah tersimpan. */
export async function simpanHasil(sessionId: string, k: Kiriman): Promise<boolean> {
  return tx(async (c) => {
    const s = (await c.query<SesiRow>('SELECT * FROM sessions WHERE id = $1 FOR UPDATE', [sessionId])).rows[0]!;
    const st = { ...DEFAULT_SETTINGS, ...s.settings };
    const soal = (await c.query<SoalRow>('SELECT * FROM questions WHERE id = ANY($1::uuid[])', [s.question_ids ?? []])).rows;
    const jatah = st.secondChance ? 2 : 1;
    const kota = st.game === 'city';
    if (!st.kodeKelas && k.siswa.length)
      await c.query(
        `INSERT INTO session_roster (session_id, absen, nickname, approved) SELECT $1, absen, nama, true FROM jsonb_to_recordset($2::jsonb) AS x(absen int, nama text)
         ON CONFLICT (session_id, absen) DO UPDATE SET nickname = EXCLUDED.nickname`,
        [sessionId, JSON.stringify(k.siswa.map((x) => ({ absen: x.absen, nama: x.nama.slice(0, 40) || `Absen ${x.absen}` })))],
      );
    const roster = new Map((await c.query<{ id: string; absen: number }>('SELECT id, absen FROM session_roster WHERE session_id = $1', [sessionId])).rows.map((r) => [r.absen, r.id]));

    const baris: Record<string, unknown>[] = [];
    const rekap: Record<string, unknown>[] = [];
    for (const x of k.siswa) {
      const id = roster.get(x.absen);
      if (!id) continue;
      // kelompok: setiap anggota mendapat hasil timnya, kecuali balapan (setiap siswa menjawab soalnya sendiri)
      const sumber = st.mode === 'kelompok' && x.tim && st.game !== 'racing' ? k.siswa.filter((y) => y.tim === x.tim) : [x];
      const r = { id, score: 0, correct: 0, answered: 0, benarAkhir: 0, akhir: 0 };
      for (const q of soal) {
        const coba = percobaan(q, sumber.flatMap((y) => (y.jawab[q.id] ? [y.jawab[q.id]!] : [])), jatah);
        coba.forEach((v, i) => {
          const tutup = v.benar || i + 1 >= jatah;
          const bagian = v.benar ? 1 : tutup && st.penilaian === 'sebagian' ? bagianBenar(q.answer_key, v.a) : 0;
          const points = kota ? poinKota(q.points, v.benar) : Math.round(q.points * bagian * (i ? 0.5 : 1));
          r.score += points;
          if (tutup) r.answered++;
          if (v.benar) (r.correct++, (r.benarAkhir = Math.max(r.benarAkhir, v.t)));
          r.akhir = Math.max(r.akhir, v.t);
          baris.push({ roster_id: id, question_id: q.id, answer: v.a, correct: v.benar, points, attempt: i + 1, t: v.t / 1000, snap: cuplikan(q) });
        });
      }
      const main = k.mulai && r.akhir ? Math.max(0, Math.round(r.akhir - k.mulai)) : 0;
      rekap.push({ id, score: r.score, correct: r.correct, answered: r.answered, t: r.benarAkhir ? r.benarAkhir / 1000 : null, main });
    }
    const ada = Number((await c.query<{ n: string }>('SELECT count(*)::text n FROM answers WHERE session_id = $1', [sessionId])).rows[0]!.n);
    if (s.status === 'selesai' && baris.length < ada) return false;

    await c.query('DELETE FROM answers WHERE session_id = $1', [sessionId]);
    await c.query(
      `INSERT INTO answers (session_id, roster_id, question_id, point_id, world, zone, answer, correct, points, attempt, created_at, question_snapshot)
       SELECT $1, roster_id, question_id, 'pulau', $3, $4, answer, correct, points, attempt, to_timestamp(t), snap
         FROM jsonb_to_recordset($2::jsonb) AS x(roster_id uuid, question_id uuid, answer jsonb, correct boolean, points int, attempt int, t double precision, snap jsonb)`,
      [sessionId, JSON.stringify(baris), st.game, GAME_NAMA[st.game]],
    );
    await c.query(
      `UPDATE session_roster r SET score = COALESCE(x.score, 0), correct = COALESCE(x.correct, 0), answered = COALESCE(x.answered, 0), last_correct_at = to_timestamp(x.t),
              play_ms = COALESCE(x.main, 0), finish_ms = NULLIF(x.main, 0), claimed_at = CASE WHEN x.id IS NULL THEN NULL ELSE COALESCE(r.claimed_at, now()) END
         FROM session_roster r2 LEFT JOIN jsonb_to_recordset($2::jsonb) AS x(id uuid, score int, correct int, answered int, t double precision, main int) ON x.id = r2.id
        WHERE r2.id = r.id AND r.session_id = $1`,
      [sessionId, JSON.stringify(rekap)],
    );
    await c.query(
      `UPDATE sessions SET status = $2, started_at = COALESCE(started_at, to_timestamp($3::double precision)), ended_at = CASE WHEN $2 = 'selesai' THEN COALESCE(ended_at, now()) END,
              total_points = GREATEST($4::int, 1), settings = settings || $5::jsonb WHERE id = $1`,
      [sessionId, k.status === 'lobi' ? 'menunggu' : k.status, k.mulai ? k.mulai / 1000 : null, soal.reduce((a, q) => a + q.points, 0) * (kota ? KALI_KOTA : 1), JSON.stringify(st.game === 'racing' || kota ? { balap: Object.fromEntries(k.siswa.flatMap((x) => (x.balap ? [[x.absen, [x.balap.bonus, x.balap.ke]]] : []))) } : {})],
    );
    return true;
  });
}
