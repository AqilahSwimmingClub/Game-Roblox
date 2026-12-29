# Dashboard Guru Djawas EduPlay

Menu dan fungsinya sama dengan aplikasi CBT. Bedanya hanya satu: **ujian dimainkan sebagai game**, dan gamenya dipilih saat Buat ujian: EDUVERSE atau Ekspedisi Pulau.

| Menu | Isi |
|---|---|
| **Ujian** | Alamat + QR untuk siswa, **Buat ujian**, **Mulai permainan**, Pantau, Hasil, Akhiri, Buka lagi (dengan waktu tambahan) |
| **Bank Soal** | Paket soal: buat, salin, ubah, hapus, unggah Word/Excel/CSV, buat dengan AI, urutan, bobot |
| **Peserta** | Impor Excel/CSV/e-Rapor atau tempel daftar → siswa langsung muncul dengan satu kode masuk; cetak kartu |
| **Arsip Nilai** | Rekap nilai 0–100 semua ujian yang selesai per mata pelajaran dan kelas, unduh Excel |
| **Guru** (admin) | Akun guru: nama, username, password, kelas yang dipegang |
| **Pengaturan** | Nama sekolah dan batas capaian (admin), ganti password |

## Halaman siswa

Alamat utama membuka **katalog game** (`apps/game/katalog.html`): kotak kode, banner game pilihan, rekomendasi, riwayat, dan kartu setiap game. Daftar gamenya ada di `apps/game/src/katalog.ts`; favorit dan riwayat hanya tersimpan di perangkat siswa. Siswa cukup mengetik kodenya; game pilihan guru terbuka sendiri. Link dan QR yang sudah berisi kode langsung ke gamenya. Game EDUVERSE tanpa kode ada di `/eduverse`.

## Alur singkat

1. **Peserta → Impor dari Excel.** Yang wajib hanya kolom `Nama`; `Kelas`, `NISN`, dan `Absen` dibaca bila ada. Tanpa kolom Kelas, isi kotak Kelas (ditebak dari nama berkas, mis. `data-5B.xlsx`).
   Unggah ulang memperbarui data (dicocokkan dari NISN, lalu nama dalam kelas yang sama); kode siswa tidak berubah.
2. **Bank Soal → Buat paket soal**, isi soalnya.
3. **Ujian → Buat ujian**, pilih paket, game, dan kelas, lalu **Mulai permainan**. Satu soal = satu titik misi.
4. **Hasil**: nilai, capaian, analisis soal, lembar jawaban, Excel, PDF untuk orang tua. Setelah membetulkan kunci atau bobot di Bank Soal, tekan **Perbarui kunci dan bobot**.

## Aturan ujian (sama dengan CBT)

- **Acak urutan soal / pilihan jawaban**: berbeda untuk setiap siswa, dan tidak berubah setelah halamannya dimuat ulang.
- **Tampilkan nilai kepada siswa**: bisa dinyalakan atau dimatikan lagi dari halaman Hasil.
- **Kunci ujian bila siswa keluar dari halaman**: keluar lebih dari 5 detik langsung terkunci; keluar sebentar diperingatkan sekali, lalu terkunci. Guru menekan **Buka kunci** di Pantau.
- **Penilaian PG kompleks dan Benar/Salah**: harus benar semua, atau nilai sebagian. PG kompleks: (benar − salah) ÷ jumlah kunci; Benar/Salah: bagian pernyataan yang tepat.
- **Ekspedisi Pulau**: individu untuk ulangan, kelompok untuk refleksi (semua anggota mendapat nilai timnya, tidak masuk Arsip Nilai). Soal isian dan menjodohkan dilewati. Acak soal, sembunyikan nilai, dan kunci keluar halaman belum ada di game ini.

## Aturan

- Nilai = bobot yang didapat ÷ jumlah bobot × 100. Jawaban benar di kesempatan kedua bernilai setengah.
- Admin adalah guru yang pertama mendaftar. Guru lain hanya melihat siswa di kelasnya serta soal, ujian, dan nilai buatannya sendiri. Akun guru yang dihapus: datanya berpindah ke admin.
- Satu ujian menampung paling banyak 99 siswa. Lebih dari itu, buat ujian per kelas.
- Menghapus siswa tidak menghapus nilai ujiannya. Menghapus ujian menghapus nilainya, juga dari Arsip.
- Data: migrasi `012_dashboard_cbt.sql` (hanya menambah kolom dan tabel) dan `013_eduplay.sql` (kolom kunci; menghapus soal bawaan, bukan soal buatan guru).
