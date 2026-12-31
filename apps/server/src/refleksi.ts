/**
 * Tugas Refleksi (game offline): HP siswa mengambil soal sekali, dimainkan tanpa internet, lalu HP itu sendiri yang mengirim jawabannya.
 * Siswa dikenali dari kode di kartunya. Yang dinilai adalah jawaban pertama untuk tiap soal; nilainya dihitung di sini dari kunci Bank Soal.
 */
import { z } from 'zod';
import { DEFAULT_SETTINGS, bagianBenar, checkAnswer, type KirimanRefleksi } from '@eduverse/shared';
import { query, tx } from './db/pool.js';
import { bacaPilihan, cuplikan, pesertaRuang, soalGame, soalSesi, type SesiRow, type SoalRow } from './ekspedisi.js';
import { tugasRefleksi, type ClassStudent } from './classStudents.js';
import { nilaiDari } from './nilai.js';

const teks = (n: number) => z.string().max(n * 2).default('').transform((s) => s.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n));
export const kirimanTugasSchema = z.object({
  kode: z.string().max(12),
  tugas: z.string().uuid(),
  /** Jawaban pertama tiap soal: pilihan ("A", "A,C", "B,S") dan waktunya menurut HP. */
  jawab: z.record(z.string().uuid(), z.object({ p: z.string().max(24), t: z.number().default(0) })).refine((x) => Object.keys(x).length <= 200),
  belajar: teks(600),
  belum: teks(600),
  ms: z.number().int().min(0).max(100 * 3_600_000).default(0),
  skor: z.record(z.enum(['lari', 'benteng', 'labirin']), z.number().int().min(0).max(100_000_000)).default({}),
});
export type KirimanTugas = z.infer<typeof kirimanTugasSchema>;
export class TugasTutup extends Error {}

interface TugasRow extends SesiRow {
  subject: string;
  total_points: number | null;
}
const tersimpan = async (sessionId: string, absen: number) => {
  const r = await query<{ id: string; score: number; correct: number; answered: number }>('SELECT id, score, correct, answered FROM session_roster WHERE session_id = $1 AND absen = $2', [sessionId, absen]);
  const a = await query<{ question_id: string; pilihan: string; t: Date }>("SELECT question_id, answer->>'pilihan' AS pilihan, created_at AS t FROM answers WHERE roster_id = $1 AND question_id IS NOT NULL", [r.rows[0]!.id]);
  return { siswa: r.rows[0]!, jawab: Object.fromEntries(a.rows.filter((x) => x.pilihan).map((x) => [x.question_id, { p: x.pilihan, t: x.t.getTime() }])) };
};

/** Semua tugas yang terbuka untuk siswa ini, lengkap dengan soalnya dan yang sudah pernah dikirimnya (dari HP mana pun). */
export async function ambilTugas(siswa: ClassStudent) {
  const isi = [];
  for (const id of await tugasRefleksi(siswa)) {
    const { absen } = await pesertaRuang(id, siswa);
    const [s, sudah] = await Promise.all([query<TugasRow>('SELECT * FROM sessions WHERE id = $1', [id]).then((r) => r.rows[0]!), tersimpan(id, absen)]);
    const soal = await soalSesi(s.question_ids);
    const k = s.settings.refleksi?.[sudah.siswa.id];
    isi.push({
      id,
      judul: s.title,
      mapel: s.subject,
      tenggat: s.settings.tenggat ?? null,
      penilaian: s.settings.penilaian ?? 'penuh',
      soal: soal.map(soalGame),
      terkirim: k ? { ...k, jawab: sudah.jawab, nilai: nilaiDari(s, sudah.siswa), benar: sudah.siswa.correct } : null,
    });
  }
  return { siswa: { nama: siswa.nama, absen: siswa.absen, kelas: siswa.className }, tugas: isi };
}

/** Simpan kiriman satu siswa. Jawaban yang sudah tersimpan tidak pernah diganti; soal yang baru dijawab ditambahkan. */
export async function terimaTugas(siswa: ClassStudent, k: KirimanTugas) {
  if (!(await tugasRefleksi(siswa)).includes(k.tugas)) throw new TugasTutup('Tugas ini sudah ditutup gurumu. Minta gurumu membukanya lagi, lalu tekan Kirim Nilai. Jawabanmu masih tersimpan di HP ini.');
  const { absen } = await pesertaRuang(k.tugas, siswa);
  return tx(async (c) => {
    const s = (await c.query<TugasRow>('SELECT * FROM sessions WHERE id = $1 FOR UPDATE', [k.tugas])).rows[0];
    if (!s || s.status === 'selesai') throw new TugasTutup('Tugas ini baru saja ditutup gurumu. Jawabanmu masih tersimpan di HP ini.');
    const st = { ...DEFAULT_SETTINGS, ...s.settings };
    const { id } = (await c.query<{ id: string }>('SELECT id FROM session_roster WHERE session_id = $1 AND absen = $2', [k.tugas, absen])).rows[0]!;
    const ada = new Set((await c.query<{ question_id: string }>('SELECT question_id FROM answers WHERE roster_id = $1', [id])).rows.map((x) => x.question_id));
    const soal = (await c.query<SoalRow>('SELECT * FROM questions WHERE id = ANY($1::uuid[])', [s.question_ids ?? []])).rows;
    const kini = Date.now();
    const baris = soal.flatMap((q) => {
      const j = k.jawab[q.id];
      const a = j && !ada.has(q.id) ? bacaPilihan(q.type, q.options.length, j.p) : null;
      if (!a) return [];
      const benar = checkAnswer(q.answer_key, a);
      const bagian = benar ? 1 : st.penilaian === 'sebagian' ? bagianBenar(q.answer_key, a) : 0;
      // jam HP bisa salah: tidak pernah lebih dari sekarang atau lebih tua dari tugasnya
      return [{ question_id: q.id, answer: { ...a, pilihan: j!.p }, correct: benar, points: Math.round(q.points * bagian), t: Math.max(s.created_at.getTime(), Math.min(kini, j!.t || kini)) / 1000, snap: cuplikan(q) }];
    });
    await c.query(
      `INSERT INTO answers (session_id, roster_id, question_id, point_id, world, zone, answer, correct, points, attempt, created_at, question_snapshot)
       SELECT $1, $2, question_id, 'refleksi', 'refleksi', 'Tugas Refleksi', answer, correct, points, 1, to_timestamp(t), snap
         FROM jsonb_to_recordset($3::jsonb) AS x(question_id uuid, answer jsonb, correct boolean, points int, t double precision, snap jsonb)`,
      [k.tugas, id, JSON.stringify(baris)],
    );
    const r = (
      await c.query<{ score: number; correct: number; answered: number }>(
        `UPDATE session_roster r SET score = x.score, correct = x.correct, answered = x.answered, last_correct_at = x.akhir, claimed_at = COALESCE(r.claimed_at, now()), play_ms = GREATEST(r.play_ms, $2), finish_ms = NULLIF(GREATEST(r.play_ms, $2), 0)
           FROM (SELECT COALESCE(sum(points), 0)::int AS score, count(*) FILTER (WHERE correct)::int AS correct, count(*)::int AS answered, max(created_at) FILTER (WHERE correct) AS akhir FROM answers WHERE roster_id = $1) x
          WHERE r.id = $1 RETURNING r.score, r.correct, r.answered`,
        [id, k.ms],
      )
    ).rows[0]!;
    const lama = st.refleksi?.[id];
    const skor = { ...(lama?.skor ?? {}) };
    for (const [g, n] of Object.entries(k.skor)) skor[g] = Math.max(skor[g] ?? 0, n ?? 0);
    const catat: KirimanRefleksi = {
      belajar: k.belajar || (lama?.belajar ?? ''),
      belum: k.belum || (lama?.belum ?? ''),
      kirim: new Date(kini).toISOString(),
      telat: lama?.telat ?? (!!st.tenggat && kini > Date.parse(st.tenggat)),
      skor,
    };
    await c.query("UPDATE sessions SET settings = jsonb_set(settings, '{refleksi}', COALESCE(settings->'refleksi', '{}'::jsonb) || jsonb_build_object($2::text, $3::jsonb)) WHERE id = $1", [k.tugas, id, JSON.stringify(catat)]);
    return { nilai: nilaiDari(s, r), benar: r.correct, dijawab: r.answered, total: soal.length, terkirim: catat.kirim, telat: catat.telat };
  });
}

/** Guru menutup, membuka lagi, atau mengganti batas waktu tugasnya. */
export async function aturTugas(id: string, b: { tutup?: boolean; tenggat?: string | null }) {
  if (b.tutup !== undefined) await query("UPDATE sessions SET status = $2, ended_at = CASE WHEN $2 = 'selesai' THEN now() END WHERE id = $1", [id, b.tutup ? 'selesai' : 'berjalan']);
  if (b.tenggat !== undefined) await query("UPDATE sessions SET settings = jsonb_set(settings, '{tenggat}', $2::jsonb) WHERE id = $1", [id, JSON.stringify(b.tenggat)]);
}
