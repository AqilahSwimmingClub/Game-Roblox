/** Pengaturan sekolah (nama & batas capaian) dan akun guru yang dikelola admin. */
import { query, tx } from './db/pool.js';
import { hashPassword, lupakanAkun } from './auth.js';

export interface Limits {
  istimewa: number;
  baik: number;
  memadai: number;
}
let sekolah: { isi: { name: string; limits: Limits }; sampai: number } | null = null;
let versi = 0;
export async function getSchool(): Promise<{ name: string; limits: Limits }> {
  if (sekolah && sekolah.sampai > Date.now()) return sekolah.isi;
  const v = versi;
  const isi = (await query<{ name: string; limits: Limits }>('SELECT name, limits FROM school_settings WHERE id = 1')).rows[0]!;
  if (v === versi) sekolah = { isi, sampai: Date.now() + 60_000 };
  return isi;
}
export async function saveSchool(name: string, limits: Limits) {
  await query('UPDATE school_settings SET name = $1, limits = $2 WHERE id = 1', [name, JSON.stringify(limits)]);
  versi++;
  sekolah = null;
}

export class AccountError extends Error {}

export async function listTeachers() {
  return (
    await query<{ id: string; name: string; username: string; classes: string[] }>(
      'SELECT id, name, COALESCE(username, email) AS username, classes FROM teachers WHERE NOT is_admin ORDER BY name',
    )
  ).rows;
}

export async function saveTeacher(x: { id?: string; name: string; username: string; classes: string[]; password?: string }) {
  const login = x.username.trim().toLowerCase();
  const dup = await query('SELECT 1 FROM teachers WHERE (lower(username) = $1 OR email = $1) AND id IS DISTINCT FROM $2::uuid', [login, x.id ?? null]);
  if (dup.rowCount) throw new AccountError('Username sudah dipakai.');
  const hash = x.password ? await hashPassword(x.password) : null;
  if (!x.id) {
    if (!hash) throw new AccountError('Password minimal 8 karakter.');
    await query('INSERT INTO teachers (name, username, classes, password_hash) VALUES ($1,$2,$3,$4)', [x.name, login, x.classes, hash]);
    return;
  }
  // akun lama masuk dengan email: selama tidak diganti, emailnya tetap dipakai
  const r = await query(
    `UPDATE teachers SET name = $2, classes = $4, username = CASE WHEN email = $3 THEN username ELSE $3 END,
            password_hash = COALESCE($5, password_hash), token_version = token_version + ($5::text IS NOT NULL)::int
      WHERE id = $1 AND NOT is_admin`,
    [x.id, x.name, login, x.classes, hash],
  );
  lupakanAkun();
  if (!r.rowCount) throw new AccountError('Akun guru tidak ditemukan.');
}

/** Hapus akun guru: soal, ujian, siswa, dan nilainya berpindah ke admin. */
export async function deleteTeacher(id: string, adminId: string): Promise<boolean> {
  const ok = await tx(async (c) => {
    const t = (await c.query<{ name: string }>('SELECT name FROM teachers WHERE id = $1 AND NOT is_admin FOR UPDATE', [id])).rows[0];
    if (!t) return false;
    // paket berjudul sama dengan milik admin diberi nama gurunya supaya isinya tidak tercampur
    for (const table of ['questions', 'question_pakets'])
      await c.query(
        `UPDATE ${table} q SET topic = left(q.topic, 150) || ' (' || $3 || ')' WHERE q.teacher_id = $1
           AND (EXISTS (SELECT 1 FROM questions a WHERE a.teacher_id = $2 AND a.subject = q.subject AND a.grade = q.grade AND a.topic = q.topic)
             OR EXISTS (SELECT 1 FROM question_pakets a WHERE a.teacher_id = $2 AND a.subject = q.subject AND a.grade = q.grade AND a.topic = q.topic))`,
        [id, adminId, t.name.slice(0, 40)],
      );
    for (const table of ['questions', 'question_pakets', 'sessions', 'import_batches']) await c.query(`UPDATE ${table} SET teacher_id = $2 WHERE teacher_id = $1`, [id, adminId]);
    // nomor absen yang bentrok dengan siswa admin di kelas yang sama pindah ke nomor kosong
    const siswa = (await c.query<{ id: string; class_key: string; absen: number }>('SELECT id, class_key, absen FROM class_students WHERE teacher_id = $1 ORDER BY class_key, absen', [id])).rows;
    for (const s of siswa)
      await c.query(
        `UPDATE class_students SET teacher_id = $2, absen = (SELECT n FROM generate_series(1, 99) n WHERE NOT EXISTS (SELECT 1 FROM class_students a WHERE a.teacher_id = $2 AND a.class_key = $3 AND a.absen = n)
                ORDER BY (n = $4) DESC, n LIMIT 1) WHERE id = $1`,
        [s.id, adminId, s.class_key, s.absen],
      );
    await c.query('DELETE FROM teachers WHERE id = $1', [id]);
    return true;
  });
  lupakanAkun();
  return ok;
}
