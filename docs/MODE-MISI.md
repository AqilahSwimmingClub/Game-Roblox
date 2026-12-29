# Mode Misi, unggah soal, dan papan juara

## Panduan singkat untuk guru

1. Buka `/guru/` → **Bank Soal** → **Unggah soal**.
2. Unduh **Templat sederhana** (Excel, CSV, atau JSON), lalu isi. Satu baris = satu soal.

   | pertanyaan | opsi_a | opsi_b | opsi_c | opsi_d | jawaban_benar | poin |
   |---|---|---|---|---|---|---|
   | Hasil dari 12 × 5 adalah … | 50 | 60 | 65 | 70 | B | 10 |

   `jawaban_benar` boleh huruf A–D atau teks jawabannya persis. `poin` 1–1000; kosong = 100.
3. Pilih mapel dan kelas, pilih berkasnya, tekan **Periksa soal**. Baris yang bermasalah ditandai beserta alasannya. Lalu tekan **Simpan**.
   Cara lain: salin sel dari Excel/Google Sheets **beserta baris judulnya**, tempel di tab **Tempel teks**.
4. Pada paket soal itu tekan **Buat ujian**. Pastikan tertulis misalnya "15 soal = 15 titik misi", pilih kelasnya, lalu **Buat ujian**.
5. Siswa membuka halaman game dan mengetik kode pribadinya (lihat di bawah). Tanpa kode pribadi: kode kelas, nomor absen, lalu nama. Tekan **Mulai Permainan**.
6. Tekan **Papan Peringkat** di halaman sesi untuk layar tablet/proyektor. **Akhiri & lihat juara** menampilkan podium Juara 1, 2, 3.
7. Nilai 0–100, analisis soal, Excel, dan PDF untuk orang tua ada di halaman **Hasil**; rekap semua ujian ada di **Arsip Nilai** (lihat [DASHBOARD.md](DASHBOARD.md)).

## Satu kode untuk setiap siswa

1. Menu **Peserta** → **Impor dari Excel** → pilih berkasnya (Data Siswa e-Rapor juga bisa) atau tempel daftarnya → **Impor**. Siswa langsung muncul beserta kodenya.
2. **Cetak kartu** → cetak atau simpan PDF, lalu bagikan.
3. Saat membuat ujian, centang kelasnya (kosong = semua kelas). Siswa cukup mengetik kodenya atau memindai QR di kartunya.

- Kode tetap sama di semua sesi dan otomatis menuju permainan kelasnya yang sedang dibuka. Tidak perlu memilih nama atau persetujuan guru.
- Memakai kode di HP lain memindahkan siswa ke HP itu; nilainya ikut. Kartu hilang → **Ganti kode**, kartu lama langsung tidak berlaku.
- Pada sesi seperti ini kode kelas tidak bisa dipakai masuk, supaya tidak ada yang memakai nama teman. Untuk sesi biasa, centang "Siswa masuk dengan satu kode kelas" di **Pengaturan permainan lainnya**.
- Data: tabel `class_students` (migrasi `010_kode_siswa.sql`), terpisah per guru.

## Aturan

- Satu soal = satu titik misi (1–100 soal per sesi; lebih dari itu ditolak). Semua siswa mendapat titik dan soal yang sama.
  Daftar soal dikunci saat sesi dibuat; soal yang ditambah sesudahnya tidak ikut.
- Titik tersebar di semua wilayah dunia yang dipilih. Sebagian dipegang warga/pedagang ("Terima Misi").
- Benar: poin sesuai kolom `poin`, tanpa bonus lain. Salah: satu kesempatan ulang dengan setengah poin (bisa dimatikan).
  Salah lagi: misi selesai tanpa poin. Menutup jendela soal tidak mengembalikan kesempatan.
- Peringkat: nilai tertinggi; nilai sama → waktu tercepat. Waktu dihitung sejak siswa masuk dunia sampai misi terakhir
  selesai; jeda guru dan saat terputus tidak dihitung. Papan, podium 3D, dan ekspor memakai urutan yang sama (`rankEntries`).
- Server yang dimulai ulang memulihkan titik, misi selesai, kesempatan terpakai, dan waktu.

## Data hasil

Tersimpan otomatis di PostgreSQL/Supabase, tabel `session_roster` (satu baris per siswa per sesi):

| Kolom | Isi |
|---|---|
| `absen`, `nickname` | identitas siswa |
| `score` | total nilai |
| `answered`, `correct` | misi selesai, jawaban benar |
| `play_ms` | total waktu bermain (milidetik) |
| `finish_ms` | waktu saat semua misi selesai; kosong bila belum tuntas |

Rincian setiap jawaban ada di tabel `answers`. API guru: `GET /api/sessions/:id/results` (JSON) dan
`GET /api/sessions/:id/export.{xlsx,csv,pdf}`. Kolom waktu ditambahkan migrasi `009_misi_waktu.sql` (hanya menambah kolom,
berjalan sendiri saat server dimulai).

## Bila ada gangguan di kelas (EDUVERSE)

| Kejadian | Yang terjadi |
| --- | --- |
| Balasan server terlambat, siswa menekan JAWAB lagi | Dihitung satu percobaan; hasil yang sama dikirim ulang (`student.terakhir`) |
| Guru menekan Jeda, atau sinyal putus, saat soal terbuka | Soal itu tetap bisa dijawab setelah dilanjutkan atau tersambung lagi (`student.tertunda`) |
| HP tidur atau putus saat guru menekan Mulai | Siswa masuk ke dunia sendiri begitu tersambung |
| Database tersendat | Jawaban dinilai seperti biasa; penyimpanannya diulang di belakang layar tanpa catatan ganda (`simpanJawaban`) |
| Layar redup, atau memori grafis HP habis | Layar dijaga menyala; halaman dimuat ulang sendiri dan poin tetap (`apps/game/src/layar.ts`) |

## Uji

- `node tests/e2e/gangguan.mjs`: kejadian di atas lewat browser. Database tersendat diuji di `apps/server/src/integration.test.ts`.

- `apps/game/src/engine/reach.test.ts`: setiap titik misi bisa dicapai dengan berjalan kaki (tidak terkubur/terkunci).
- `node tests/integration/misi.mjs`: 33 siswa bot, 15 soal, sampai ekspor. `RESTART_CMD` opsional menguji pemulihan server.
- `node tests/e2e/misi.mjs`: unggah CSV → HP siswa menuntaskan misi → papan peringkat → podium, lewat browser.
- `node tests/integration/kode-siswa.mjs` dan `node tests/e2e/kode-siswa.mjs`: kode pribadi siswa.
