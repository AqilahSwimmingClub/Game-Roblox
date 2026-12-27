# Dashboard Guru

Menu dan fungsinya sama dengan aplikasi CBT. Bedanya hanya satu: **ujian dimainkan sebagai game**.

| Menu | Isi |
|---|---|
| **Ujian** | Alamat + QR untuk siswa, **Buat ujian**, **Mulai permainan**, Pantau, Hasil, Akhiri, Buka lagi (dengan waktu tambahan) |
| **Bank Soal** | Paket soal: buat, salin, ubah, hapus, unggah Word/Excel/CSV, buat dengan AI, urutan, bobot |
| **Peserta** | Impor Excel/CSV/e-Rapor atau tempel daftar → siswa langsung muncul dengan satu kode masuk; cetak kartu |
| **Arsip Nilai** | Rekap nilai 0–100 semua ujian yang selesai per mata pelajaran dan kelas, unduh Excel |
| **Guru** (admin) | Akun guru: nama, username, password, kelas yang dipegang |
| **Pengaturan** | Nama sekolah dan batas capaian (admin), ganti password |

## Alur singkat

1. **Peserta → Impor dari Excel.** Yang wajib hanya kolom `Nama`; `Kelas`, `NISN`, dan `Absen` dibaca bila ada. Tanpa kolom Kelas, isi kotak Kelas (ditebak dari nama berkas, mis. `data-5B.xlsx`).
   Unggah ulang memperbarui data (dicocokkan dari NISN, lalu nama dalam kelas yang sama); kode siswa tidak berubah.
2. **Bank Soal → Buat paket soal**, isi soalnya.
3. **Ujian → Buat ujian**, pilih paket dan kelas, lalu **Mulai permainan**. Satu soal = satu titik misi.
4. **Hasil**: nilai, capaian, analisis soal, lembar jawaban, Excel, PDF untuk orang tua. Setelah membetulkan kunci atau bobot di Bank Soal, tekan **Perbarui kunci dan bobot**.

## Aturan

- Nilai = bobot yang didapat ÷ jumlah bobot × 100. Jawaban benar di kesempatan kedua bernilai setengah.
- Admin adalah guru yang pertama mendaftar. Guru lain hanya melihat siswa di kelasnya serta soal, ujian, dan nilai buatannya sendiri. Akun guru yang dihapus: datanya berpindah ke admin.
- Satu ujian menampung paling banyak 99 siswa. Lebih dari itu, buat ujian per kelas.
- Menghapus siswa tidak menghapus nilai ujiannya. Menghapus ujian menghapus nilainya, juga dari Arsip.
- Data: migrasi `012_dashboard_cbt.sql` (hanya menambah kolom dan tabel).
