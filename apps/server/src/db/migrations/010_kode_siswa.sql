-- Daftar siswa tetap per guru & kelas, masing-masing dengan satu kode masuk pribadi yang berlaku di semua sesi.
CREATE TABLE IF NOT EXISTS class_students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  class_name text NOT NULL,
  class_key text NOT NULL,
  absen int NOT NULL CHECK (absen BETWEEN 1 AND 99),
  nama text NOT NULL,
  code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (teacher_id, class_key, absen)
);
