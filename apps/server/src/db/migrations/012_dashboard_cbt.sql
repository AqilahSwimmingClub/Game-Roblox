-- 012: Dashboard guru dengan menu & fungsi seperti aplikasi CBT (hanya menambah; data lama tidak berubah).
-- Guru: admin sekolah melihat semuanya; guru lain masuk dengan username dan memegang kelas tertentu.
ALTER TABLE teachers ALTER COLUMN email DROP NOT NULL;
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS username text;
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS classes text[] NOT NULL DEFAULT '{}';
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;
-- naik setiap kata sandi diganti: login lama langsung tidak berlaku
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS token_version int NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS teachers_username_key ON teachers (lower(username));
UPDATE teachers SET is_admin = true WHERE id = (SELECT id FROM teachers ORDER BY created_at, id LIMIT 1);

-- Pengaturan sekolah (satu baris): nama sekolah & batas capaian
CREATE TABLE IF NOT EXISTS school_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  name text NOT NULL DEFAULT '',
  limits jsonb NOT NULL DEFAULT '{"istimewa":85,"baik":70,"memadai":55}'
);
INSERT INTO school_settings (id) VALUES (1) ON CONFLICT DO NOTHING;
ALTER TABLE school_settings ENABLE ROW LEVEL SECURITY;

-- Peserta
ALTER TABLE class_students ADD COLUMN IF NOT EXISTS nisn text NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS class_students_class_idx ON class_students (class_key);

-- Paket soal: judul paket tetap kolom topic pada soal; tabel ini menyimpan waktunya & paket yang masih kosong
CREATE TABLE IF NOT EXISTS question_pakets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  subject text NOT NULL,
  grade int NOT NULL CHECK (grade BETWEEN 1 AND 6),
  topic text NOT NULL,
  duration int NOT NULL DEFAULT 20 CHECK (duration BETWEEN 3 AND 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (teacher_id, subject, grade, topic)
);
ALTER TABLE question_pakets ENABLE ROW LEVEL SECURITY;

-- Ujian: mapel & jumlah poin (dasar nilai 0–100), serta siswa sebenarnya di balik nama panggilan
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS subject text NOT NULL DEFAULT '';
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS total_points int;
ALTER TABLE session_roster ADD COLUMN IF NOT EXISTS student_id uuid REFERENCES class_students(id) ON DELETE SET NULL;
ALTER TABLE session_roster ADD COLUMN IF NOT EXISTS full_name text;
ALTER TABLE session_roster ADD COLUMN IF NOT EXISTS class_name text;
CREATE UNIQUE INDEX IF NOT EXISTS session_roster_student_key ON session_roster (session_id, student_id);
UPDATE sessions s SET total_points = (SELECT sum(q.points) FROM questions q WHERE q.id = ANY(s.question_ids))
 WHERE s.settings->>'questionMode' = 'misi' AND s.question_ids IS NOT NULL;
UPDATE sessions s SET subject = COALESCE(
  (SELECT COALESCE(a.question_snapshot->>'subject', q.subject) FROM answers a LEFT JOIN questions q ON q.id = a.question_id
    WHERE a.session_id = s.id GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1), '');
