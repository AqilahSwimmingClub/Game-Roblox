/**
 * Peserta: daftar siswa tetap seperti di aplikasi CBT, masing-masing dengan SATU kode masuk pribadi.
 * Kode berlaku untuk semua ujian kelasnya: server mencari sendiri ujian yang sedang dibuka untuk siswa itu.
 */
import { query, tx } from './db/pool.js';
import { newCode } from './codes.js';
import type { Teacher } from './auth.js';

export interface ClassStudent {
  id: string;
  teacherId: string;
  className: string;
  classKey: string;
  absen: number;
  nama: string;
  nisn: string;
  code: string;
}
export interface StudentInput {
  id?: string;
  nama: string;
  kelas: string;
  nisn?: string;
  absen?: number;
}
export class StudentError extends Error {}
const COLS = 'id, teacher_id AS "teacherId", class_name AS "className", class_key AS "classKey", absen, nama, nisn, code';

/** "Kelas 5 B", "5b", dan "5-B" dianggap kelas yang sama. */
export const classKey = (name: string) => name.toLowerCase().replace(/\bkelas\b/g, '').replace(/[^\p{L}\p{N}]/gu, '') || name.trim().toLowerCase();

export const cleanName = (s: string) => s.replace(/[^\p{L}\p{N} .,'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80).trim();

/** Nama di atas kepala karakter: paling panjang 20 huruf, dipotong di batas kata ("Muhammad Rizky Pratama" → "Muhammad Rizky"). */
export function gameName(nama: string): string {
  const s = nama.replace(/,.*$/, '').trim() || nama;
  if (s.length <= 20) return s;
  let out = '';
  for (const w of s.split(' ')) {
    const next = out ? `${out} ${w}` : w;
    if (next.length > 20) break;
    out = next;
  }
  return out.length > 1 ? out : s.slice(0, 20).trim();
}

/** Kode baru yang belum dipakai siswa maupun sesi mana pun. */
async function freeCodes(n: number): Promise<string[]> {
  const out = new Set<string>();
  for (let i = 0; i < 20 && out.size < n; i++) {
    const try_ = Array.from({ length: n - out.size }, () => newCode());
    const used = new Set((await query<{ code: string }>('SELECT code FROM class_students WHERE code = ANY($1) UNION ALL SELECT code FROM sessions WHERE code = ANY($1)', [try_])).rows.map((r) => r.code));
    for (const c of try_) if (!used.has(c)) out.add(c);
  }
  if (out.size < n) throw new Error('Gagal membuat kode siswa unik.');
  return [...out];
}

/** Admin mengelola semua siswa; guru: siswa di kelas yang dipegangnya dan yang ditambahkannya sendiri. */
const SCOPE = '($1::boolean OR teacher_id = $2 OR class_key = ANY($3::text[]))';
const scope = (t: Teacher) => [t.admin, t.sub, t.classes.map(classKey)];
const natural = new Intl.Collator('id', { numeric: true });

export async function listStudents(t: Teacher, keys?: string[]) {
  const r = await query<ClassStudent>(`SELECT ${COLS} FROM class_students WHERE ${SCOPE} AND ($4::text[] IS NULL OR class_key = ANY($4))`, [...scope(t), keys ?? null]);
  return r.rows.sort((a, b) => natural.compare(a.className, b.className) || a.absen - b.absen || natural.compare(a.nama, b.nama));
}

/**
 * Tambah/perbarui siswa. Siswa lama dikenali dari id, lalu NISN, lalu nomor absen atau nama di kelas yang sama; kodenya tetap.
 * Kolom yang kosong mempertahankan isi lama. Tanpa nomor absen → nomor kosong berikutnya di kelasnya.
 */
export async function saveStudents(t: Teacher, list: StudentInput[]): Promise<{ added: number; updated: number }> {
  const all = await listStudents(t);
  const byId = new Map(all.map((s) => [s.id, s]));
  const byNisn = new Map(all.filter((s) => s.nisn).map((s) => [s.nisn, s]));
  const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const keyName = (cls: string, nama: string) => `${cls}|${norm(nama)}`;
  const byName = new Map(all.map((s) => [keyName(s.classKey, s.nama), s]));
  const byAbsen = new Map(all.map((s) => [`${s.classKey}|${s.absen}`, s]));
  // nama kelas yang sudah ada dipertahankan agar "5b" tidak memecah kelas "5B"
  const names = new Map(all.map((s) => [s.classKey, s.className]));
  const allowed = t.classes.map(classKey);
  const fresh: ClassStudent[] = [];
  const changed = new Set<ClassStudent>();
  for (const x of list) {
    const nama = cleanName(x.nama);
    const old = (x.id && byId.get(x.id)) || undefined;
    if (x.id && !old) throw new StudentError('Siswa tidak ditemukan.');
    const kelas = x.kelas.trim().replace(/\s+/g, ' ').slice(0, 40) || old?.className || '';
    if (nama.length < 2) throw new StudentError(x.nama.trim() ? `Nama "${x.nama.trim().slice(0, 30)}" minimal 2 huruf.` : 'Ada siswa tanpa nama.');
    if (!kelas) throw new StudentError(`Kelas ${nama} belum diisi.`);
    const key = classKey(kelas);
    if (!t.admin && allowed.length && !allowed.includes(key)) throw new StudentError(`Kelas ${kelas} bukan kelas Anda. Minta admin menambahkannya di menu Guru.`);
    if (!names.has(key)) names.set(key, kelas);
    let nisn = (x.nisn ?? '').replace(/\s/g, '').slice(0, 20);
    if (/^\d{7,9}$/.test(nisn)) nisn = nisn.padStart(10, '0'); // nol di depan hilang di Excel
    const same = nisn ? byNisn.get(nisn) : undefined;
    if (old && same && same !== old) throw new StudentError(`NISN ${nisn} sudah dipakai ${same.nama}.`);
    const named = byName.get(keyName(key, nama));
    const s =
      old ??
      same ??
      (x.absen ? byAbsen.get(`${key}|${x.absen}`) : undefined) ??
      // dua siswa bernama sama dengan NISN berbeda bukan orang yang sama
      (named && !(nisn && named.nisn && named.nisn !== nisn) ? named : undefined);
    const holder = x.absen ? byAbsen.get(`${key}|${x.absen}`) : undefined;
    if (holder && holder !== s) throw new StudentError(`Nomor absen ${x.absen} di kelas ${names.get(key)} sudah dipakai ${holder.nama}.`);
    let absen = x.absen ?? (s && s.classKey === key ? s.absen : 0);
    for (let i = 1; !absen && i <= 99; i++) if (!byAbsen.has(`${key}|${i}`)) absen = i;
    if (!absen) throw new StudentError(`Kelas ${names.get(key)} sudah penuh (99 siswa).`);
    const target: ClassStudent = s ?? { id: '', teacherId: t.sub, className: '', classKey: '', absen: 0, nama: '', nisn: '', code: '' };
    if (s) {
      byAbsen.delete(`${s.classKey}|${s.absen}`);
      if (byName.get(keyName(s.classKey, s.nama)) === s) byName.delete(keyName(s.classKey, s.nama));
      if (!fresh.includes(s)) changed.add(s);
    } else fresh.push(target);
    Object.assign(target, { nama, className: names.get(key)!, classKey: key, absen, nisn: nisn || target.nisn });
    byAbsen.set(`${key}|${absen}`, target);
    byName.set(keyName(key, nama), target);
    if (target.nisn) byNisn.set(target.nisn, target);
  }
  const codes = await freeCodes(fresh.length);
  fresh.forEach((s, i) => (s.code = codes[i]!));
  await tx(async (c) => {
    const rec = 'jsonb_to_recordset($1::jsonb) AS x(id uuid, "teacherId" uuid, "className" text, "classKey" text, absen int, nama text, nisn text, code text)';
    if (changed.size) {
      // nomor absen bisa saling bertukar: lepaskan dulu semuanya ke kunci kelas sementara
      const rows = JSON.stringify([...changed]);
      await c.query(`UPDATE class_students s SET class_key = s.class_key || '~' || s.id FROM ${rec} WHERE s.id = x.id`, [rows]);
      await c.query(`UPDATE class_students s SET class_name = x."className", class_key = x."classKey", absen = x.absen, nama = x.nama, nisn = x.nisn FROM ${rec} WHERE s.id = x.id`, [rows]);
    }
    if (fresh.length)
      await c.query(`INSERT INTO class_students (teacher_id, class_name, class_key, absen, nama, nisn, code) SELECT "teacherId", "className", "classKey", absen, nama, nisn, code FROM ${rec}`, [
        JSON.stringify(fresh.map((s) => ({ ...s, id: null }))),
      ]);
  });
  return { added: fresh.length, updated: changed.size };
}

export async function renewCode(t: Teacher, id: string) {
  const [code] = await freeCodes(1);
  return (await query<{ code: string }>(`UPDATE class_students SET code = $5 WHERE id = $4 AND ${SCOPE} RETURNING code`, [...scope(t), id, code])).rows[0]?.code ?? null;
}

/** Nilai ujian yang sudah dikerjakan tetap tersimpan (nama & kelasnya dicatat di ujian). */
export async function deleteStudents(t: Teacher, ids: string[]) {
  return (await query(`DELETE FROM class_students WHERE ${SCOPE} AND id = ANY($4::uuid[])`, [...scope(t), ids])).rowCount ?? 0;
}

export async function studentByCode(code: string) {
  return (await query<ClassStudent>(`SELECT ${COLS} FROM class_students WHERE code = $1`, [code])).rows[0] ?? null;
}

/**
 * Ujian yang dituju kode siswa: yang sedang dimainkan, lalu yang terbaru dibuat. Bila semua sudah selesai, ujian yang
 * baru saja diikutinya (agar hasil & podium tetap bisa dilihat setelah memuat ulang).
 * Siswa yang baru ditambahkan ke kelasnya setelah ujian dibuat ikut dikenali lewat teman sekelasnya.
 */
export async function sessionFor(s: ClassStudent): Promise<string | null> {
  const r = await query<{ id: string }>(
    `SELECT s.id FROM sessions s
      WHERE (EXISTS (SELECT 1 FROM session_roster r WHERE r.session_id = s.id AND r.student_id = $1)
             OR (s.settings->'kelas' ? $2 AND EXISTS (SELECT 1 FROM session_roster r JOIN class_students c ON c.id = r.student_id
                                                       WHERE r.session_id = s.id AND c.class_key = $2 AND c.teacher_id = $3)))
        AND COALESCE(s.settings->>'game', '') <> 'refleksi'
        AND (s.status <> 'selesai' OR (s.ended_at > now() - interval '2 hours'
             AND EXISTS (SELECT 1 FROM session_roster r WHERE r.session_id = s.id AND r.student_id = $1 AND r.claimed_at IS NOT NULL)))
      ORDER BY (s.status = 'selesai'), (s.status <> 'menunggu' AND s.started_at > now() - interval '3 hours') DESC, s.created_at DESC
      LIMIT 1`,
    [s.id, s.classKey, s.teacherId],
  );
  return r.rows[0]?.id ?? null;
}

/** Tugas Refleksi yang masih dibuka untuk siswa ini, yang terbaru dulu. */
export async function tugasRefleksi(s: ClassStudent): Promise<string[]> {
  const r = await query<{ id: string }>(
    `SELECT s.id FROM sessions s
      WHERE s.settings->>'game' = 'refleksi' AND s.status <> 'selesai'
        AND (EXISTS (SELECT 1 FROM session_roster r WHERE r.session_id = s.id AND r.student_id = $1 AND NOT r.kicked)
             OR (s.settings->'kelas' ? $2 AND EXISTS (SELECT 1 FROM session_roster r JOIN class_students c ON c.id = r.student_id
                                                       WHERE r.session_id = s.id AND c.class_key = $2 AND c.teacher_id = $3)))
      ORDER BY s.created_at DESC LIMIT 20`,
    [s.id, s.classKey, s.teacherId],
  );
  return r.rows.map((x) => x.id);
}
