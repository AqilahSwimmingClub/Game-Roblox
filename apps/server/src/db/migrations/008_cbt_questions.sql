-- 008: Bentuk soal seperti aplikasi CBT (hanya menambah; data lama tidak berubah).
-- 1) Tipe baru: 'pgk' (pilihan ganda kompleks, lebih dari satu jawaban benar) dan 'kategori' (Benar/Salah per pernyataan).
-- 2) Bacaan/stimulus soal.
-- 3) Gambar pada pilihan jawaban (daftar sejajar dengan options; null = tanpa gambar).
ALTER TABLE questions DROP CONSTRAINT IF EXISTS questions_type_check;
ALTER TABLE questions ADD CONSTRAINT questions_type_check CHECK (type IN ('pg', 'bs', 'isian', 'jodoh', 'pgk', 'kategori'));
ALTER TABLE questions ADD COLUMN IF NOT EXISTS stimulus text NOT NULL DEFAULT '';
ALTER TABLE questions ADD COLUMN IF NOT EXISTS option_images jsonb NOT NULL DEFAULT '[]';
