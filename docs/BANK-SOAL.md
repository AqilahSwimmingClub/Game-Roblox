# Bank Soal Guru

Semua soal disimpan di PostgreSQL (Supabase atau Server Sekolah) per akun guru. Perubahan berlaku pada sesi berikutnya tanpa deploy ulang.

## Sumber soal per sesi

| Pilihan API `questionSource` (dashboard mengisinya dari paket yang dipilih di "Buat ujian") | Soal yang dipakai |
|---|---|
| **Hanya Soal Guru** (bawaan, disarankan untuk sesi resmi) | Soal yang Anda buat/impor saja |
| Soal Bawaan EDUVERSE | Soal contoh EDUVERSE saja (harus dimuat dulu dengan tombol **Muat Soal Bawaan**) |
| Gabungan Keduanya | Keduanya |

- Soal bawaan disimpan terpisah (label **Bawaan**) dan **tidak pernah dicampur** ke sesi "Hanya Soal Guru".
- Bila soal yang cocok kosong, formulir menampilkan peringatan dan tombol buat sesi nonaktif; server juga menolak dengan pesan jelas. Tidak ada soal contoh yang diam-diam dipakai.
- **Hapus Soal Bawaan** menghapus seluruh soal bawaan dari bank Anda (soal Anda aman), jadi bank 100% berisi soal Anda.

## Memilih soal untuk sesi

Saring menurut mapel (bisa lebih dari satu), kelas, dan tingkat kesulitan, lalu pilih:
- **Semua soal yang cocok**
- **Acak N soal**: server mengundi N soal saat sesi dibuat
- **Pilih soal tertentu**: centang soal satu per satu, atau gunakan "Pilih semua yang tampil"

Formulir menampilkan jumlah soal yang akan dipakai sebelum sesi dibuat.

## Dashboard bergaya CBT

- Halaman Bank Soal menampilkan **daftar paket** (dikelompokkan menurut topik/paket) seperti di aplikasi CBT. Ketuk satu paket untuk membuka, menyunting, atau menambah soalnya.
- Saat membuat sesi, pilih **Paket soal tertentu** untuk memakai satu paket utuh.

## Menambah soal

Cara termudah (tabel sederhana Excel/CSV/JSON, 1 soal = 1 titik misi): lihat [MODE-MISI.md](MODE-MISI.md).

- **Manual**: tipe soal pilihan ganda, benar/salah, isian singkat, menjodohkan, dan lainnya. Isi kunci, pembahasan, kesulitan, poin, dan gambar opsional (PNG/JPEG/WebP; diperkecil otomatis di perangkat guru, maks ±400 KB).
- **Unggah Soal (Word/Excel/AI)**: format sama dengan aplikasi CBT, jadi satu berkas bisa dipakai di keduanya.
  1. Pilih **mapel** dan **kelas** (materi dan kesulitan opsional). Isian ini dipakai untuk soal yang tidak menyebutkannya sendiri.
  2. Pilih cara: **Berkas Word/Excel** (maks 3 berkas @25 MB; berkas kunci terpisah dipilih sekaligus), **Tempel teks**, atau **Buat dengan AI** (salin perintah → tempel di ChatGPT/Gemini/Claude → tempel jawabannya).
  3. **Periksa soal**: tampilan setiap soal beserta kunci, gambar, dan catatannya. Soal bermasalah muncul paling atas dengan alasannya dan tidak ikut disimpan. Gambar bisa dipasang di sini.
  4. Tentukan penanganan soal yang sudah ada (**Lewati**, **Perbarui**, atau **Tetap simpan sebagai soal baru**), lalu simpan. Soal lama tidak tersentuh kecuali Anda memilih "Perbarui".

### Format Word atau teks

```
Bacaan untuk soal nomor 1-2
Bu Sari menjual kue.

1. Pertanyaan ....
A. pilihan
B. pilihan
Kunci: B
Pembahasan: ...
Bobot: 2
```

| Kunci | Bentuk soal di game | Poin bawaan |
|---|---|---|
| `B` | Pilihan ganda | 100 |
| `A, C` | Pilihan ganda kompleks (harus tepat semua) | 200 |
| `B, S, B` | Benar/Salah per pernyataan (label lain: `Label: Sesuai/Tidak Sesuai`) | 200 |
| kata/angka, tanpa pilihan | Isian singkat (`60 atau enam puluh` = dua jawaban diterima) | 100 |

- `Bobot: n` menjadi n × 100 poin.
- Kunci boleh di bawah soal, di akhir berkas ("Kunci Jawaban"), dalam tabel, atau di berkas terpisah.
- Terbaca dari Word: penomoran otomatis, tabel, gambar PNG/JPG (soal dan pilihan), garis bawah, pangkat, dan pecahan Equation. Di teks: `{3/4}`, `{2 1/2}`, `**tebal**`, tabel dengan `|`.
- Uraian/isian tanpa kunci dilewati dan nomornya disebutkan. Perintah gambar otomatis CBT (`[gambar: ...]`, `[ilustrasi: ...]`) belum digambar di sini; soalnya tetap masuk dengan catatan agar gambarnya dipasang sendiri.
- Urutan pilihan diacak di game, jadi hindari pilihan seperti "A dan B benar".

### Format Excel

Kolom CBT `No, Bacaan/Stimulus, Pertanyaan, A–E, Kunci, Label, Pembahasan, Bobot`, atau templat EDUVERSE (kolom `soal`, `tipe`, `mapel`, `kelas`, ...). Keduanya dikenali otomatis.

## Keamanan dan riwayat

- Semua endpoint bank soal membutuhkan login guru, dan guru hanya melihat soalnya sendiri.
- Kunci jawaban tidak pernah dikirim ke perangkat siswa; penilaian dilakukan di server.
- Setiap jawaban siswa menyimpan **cuplikan soal** saat dijawab. Mengedit atau menghapus soal di bank tidak mengubah hasil maupun ekspor sesi lama.
- Soal dipakai oleh semua titik soal di dunia game (pedagang/NPC misi, objek, zona). Mode Demo tetap memakai soal latihan lokal dan tidak memakai bank guru.

Pengujian otomatis (dijalankan di CI): `node tests/integration/question-bank.mjs`, `node tests/e2e/unggah-soal.mjs`, dan `apps/server/src/cbtImport.test.ts`.

## Buat soal dengan AI (sama dengan aplikasi CBT)

1. Bank Soal → **Buat dengan AI** → isi mapel, kelas, materi, jumlah, dan tingkat. Pilih **Buat soal baru** atau
   **Rapikan soal dari PDF, foto, atau Word saya**.
2. **Salin perintah** → tempel di ChatGPT, Gemini, atau AI lain. Bisa juga **Unduh templat Word** lalu lampirkan ke AI.
3. Tempel jawabannya (atau unggah berkas dari AI) → **Periksa soal** → **Simpan**.

Perintahnya mengatur bahasa sesuai kelas, mutu kunci jawaban, dan format (`packages/shared/src/aiPrompt.ts`).
AI-nya memakai akun guru sendiri, jadi server tidak butuh kunci API untuk membuat soal.

**Gambar soal.** AI menulis perintah gambar dan aplikasi yang mengerjakannya:

- `[gambar: sudut; besar=60]`: sudut, jam, bangun datar/ruang, pecahan, garis bilangan, diagram, alur, siklus, mata angin,
  termometer, garis waktu, emoji. Digambar di browser guru dengan ukuran tepat (`apps/dashboard/src/lukis.js`). `<svg>` juga bisa.
- `[foto: kata cari]`: ditandai **Perlu gambar** dengan tombol **Cari foto**; guru memasang fotonya sendiri.
- `[ilustrasi: adegan | English]`: dilukis otomatis bila server punya Cloudflare Workers AI (jatah harian gratis).

**Mengaktifkan ilustrasi (opsional).** Isi variabel `CF_ACCOUNT_ID` dan `CF_AI_TOKEN` (token Cloudflare dengan izin
*Workers AI*) di server. Hanya gambaran adegan yang dikirim, tidak ada data siswa. Bila kosong, pilihan ilustrasi tidak
ditawarkan dan perintah AI meminta gambar tepat atau foto saja.
