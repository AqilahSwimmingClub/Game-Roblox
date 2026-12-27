-- 011: Lapisan perlindungan yang sama dengan tabel lain (lihat 003). Hanya server EDUVERSE (pemilik tabel) yang boleh mengakses kode siswa.
ALTER TABLE class_students ENABLE ROW LEVEL SECURITY;
