-- 009: Waktu bermain untuk papan peringkat & podium (hanya menambah; data lama tidak berubah).
-- play_ms   = lama siswa bermain (waktu jeda guru & saat terputus tidak dihitung).
-- finish_ms = play_ms saat misi terakhir diselesaikan; penentu urutan bila nilainya sama (NULL = sesi lama/belum ada).
ALTER TABLE session_roster ADD COLUMN IF NOT EXISTS play_ms int NOT NULL DEFAULT 0;
ALTER TABLE session_roster ADD COLUMN IF NOT EXISTS finish_ms int;
