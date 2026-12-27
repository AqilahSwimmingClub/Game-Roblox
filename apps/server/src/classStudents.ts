/**
 * Kode pribadi siswa: guru menyimpan daftar kelas sekali, setiap siswa mendapat satu kode tetap.
 * Siswa mengetik kode itu di game → langsung masuk ke permainan kelasnya yang sedang dibuka, dengan nama & nomor absennya.
 */
import { query } from './db/pool.js';
import { newCode } from './codes.js';

export interface ClassStudent {
  id: string;
  teacherId: string;
  className: string;
  classKey: string;
  absen: number;
  nama: string;
  code: string;
}
const COLS = 'id, teacher_id AS "teacherId", class_name AS "className", class_key AS "classKey", absen, nama, code';

/** "Kelas 5 B", "5b", dan "5-B" dianggap kelas yang sama. */
export const classKey = (name: string) => name.toLowerCase().replace(/\bkelas\b/g, '').replace(/[^\p{L}\p{N}]/gu, '') || name.trim().toLowerCase();

export const cleanName = (s: string) => s.replace(/[^\p{L}\p{N} .'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20).trim();

/** Kode yang belum dipakai siswa maupun sesi mana pun. */
async function freeCode() {
  for (let i = 0; i < 20; i++) {
    const c = newCode();
    const r = await query('SELECT 1 FROM class_students WHERE code = $1 UNION ALL SELECT 1 FROM sessions WHERE code = $1', [c]);
    if (!r.rowCount) return c;
  }
  throw new Error('Gagal membuat kode siswa unik.');
}

export async function listStudents(teacherId: string, key?: string) {
  return (await query<ClassStudent>(`SELECT ${COLS} FROM class_students WHERE teacher_id = $1 AND ($2::text IS NULL OR class_key = $2) ORDER BY class_name, absen`, [teacherId, key ?? null])).rows;
}

/** Tambah/ubah siswa; nomor absen yang sudah ada hanya berganti nama, kodenya tetap. */
export async function saveStudents(teacherId: string, className: string, list: { absen: number; nama: string }[]) {
  const key = classKey(className);
  // nama kelas yang sudah ada dipertahankan agar "5b" tidak memecah kelas "5B"
  const name = (await listStudents(teacherId, key))[0]?.className ?? className.trim();
  for (const s of list)
    await query(
      `INSERT INTO class_students (teacher_id, class_name, class_key, absen, nama, code) VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (teacher_id, class_key, absen) DO UPDATE SET nama = EXCLUDED.nama`,
      [teacherId, name, key, s.absen, s.nama, await freeCode()],
    );
}

export async function renewCode(teacherId: string, id: string) {
  return (await query<{ code: string }>('UPDATE class_students SET code = $3 WHERE id = $2 AND teacher_id = $1 RETURNING code', [teacherId, id, await freeCode()])).rows[0]?.code ?? null;
}

export async function deleteStudents(teacherId: string, ids: string[]) {
  return (await query('DELETE FROM class_students WHERE teacher_id = $1 AND id = ANY($2::uuid[])', [teacherId, ids])).rowCount ?? 0;
}

export async function studentByCode(code: string) {
  return (await query<ClassStudent>(`SELECT ${COLS} FROM class_students WHERE code = $1`, [code])).rows[0] ?? null;
}

/**
 * Permainan yang dituju kode siswa: yang sedang dimainkan, lalu yang terbaru dibuka. Bila semua sudah selesai, sesi yang
 * baru saja diikutinya (agar hasil & podium tetap bisa dilihat setelah memuat ulang).
 */
export async function sessionFor(s: ClassStudent): Promise<string | null> {
  const r = await query<{ id: string }>(
    `SELECT s.id FROM sessions s
      WHERE s.teacher_id = $1 AND s.settings->>'kodeKelas' = $2
        AND (s.status <> 'selesai' OR (s.ended_at > now() - interval '2 hours'
             AND EXISTS (SELECT 1 FROM session_roster r WHERE r.session_id = s.id AND r.absen = $3 AND r.claimed_at IS NOT NULL)))
      ORDER BY (s.status = 'selesai'), (s.status <> 'menunggu' AND s.started_at > now() - interval '3 hours') DESC, s.created_at DESC
      LIMIT 1`,
    [s.teacherId, s.classKey, s.absen],
  );
  return r.rows[0]?.id ?? null;
}
