-- 013: Djawas EduPlay — soal bawaan ditiadakan, dan kunci saat siswa keluar dari halaman.
-- Hanya soal contoh (source = 'bawaan') yang dihapus; soal buatan guru dan riwayat jawaban tidak tersentuh.
DELETE FROM questions WHERE source = 'bawaan';
ALTER TABLE session_roster ADD COLUMN IF NOT EXISTS locked boolean NOT NULL DEFAULT false;
ALTER TABLE session_roster ADD COLUMN IF NOT EXISTS left_count int NOT NULL DEFAULT 0;
