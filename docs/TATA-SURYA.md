# Jelajah Tata Surya

Game 3D ketiga di Djawas EduPlay (`/tata-surya/`, halaman guru `/tata-surya/guru.html`). Soal, peserta, kode kartu, Buat ujian, Hasil, dan Arsip Nilai sama dengan EDUVERSE dan Ekspedisi Pulau: tidak ada unggah soal terpisah.

## Alur

1. Guru: Dashboard → Buat ujian → Game **Jelajah Tata Surya** → individu atau kelompok → Pantau → Mulai permainan.
2. Siswa: kode kartu (nama dan absen terisi otomatis) → pilih karakter → main.
3. Soal dibagi rata menurut urutan ke Bulan, Mars, Jupiter, Saturnus. Satu soal = satu titik misi.
4. Semua misi di satu planet selesai → roket menyala → masuk roket → peta bintang → terbang ke planet berikutnya. Setelah semuanya selesai, semua planet bebas dijelajahi.
5. Kelompok: misi yang ditutup seorang anggota dihitung untuk timnya, jadi roket tim menyala bersama.
6. Guru mengakhiri sesi → podium di Bulan dengan peluncuran roket → nilai tersimpan di Dashboard.

Aturan nilai (kesempatan kedua separuh poin, bonus tiga benar berturut-turut, seri ditentukan waktu tercepat) sama dengan Ekspedisi Pulau. Bonus hanya untuk peringkat, tidak masuk nilai 0–100.

## Kode

| Berkas | Isi |
| --- | --- |
| `src/dunia/tempat.js` | Angka murni: tinggi tanah, bangunan, titik misi, rute. Diuji di `src/tempat.test.js` |
| `src/dunia/planet.js` | Langit, cahaya, dan ciri tiap planet |
| `src/dunia/semesta.js` | Mesin 3D; `muat(id)` membuang planet lama lalu membangun yang baru |
| `src/dunia/astronot.js` | Baju astronot, rover, hover-bike |
| `src/dunia/warp.js` | Roket lepas landas, terowongan warp, mendarat |
| `src/main/main.js`, `pemain.js` | Permainan siswa, HUD, gerak |
| `src/guru/guru.js` | Halaman guru |

Lobi, halaman guru, kuis, sesi, wasit, dan 33 karakter dipakai bersama dari `apps/ekspedisi/src`. Pengaturan Firebase juga satu salinan (`apps/ekspedisi/public`), dan aturan databasenya tidak berubah: tim Apollo, Voyager, Orion, Nova disimpan sebagai merah, biru, hijau, kuning; planet siswa menumpang di teks posisi.

## Mengerjakan

```bash
npm run tata-surya                                   # mode pengembangan
node apps/tata-surya/alat/lihat.mjs <folder>         # memotret keempat planet
npm test -w @eduverse/tata-surya
node tests/tata-surya/demo.mjs                       # satu siswa sampai podium (vite preview port 4181)
node tests/tata-surya/kelompok.mjs
GAME=tata-surya node tests/ekspedisi/dashboard.mjs   # Dashboard → main → Hasil (server + emulator Firebase)
```

Gambar permukaan dibuat `alat/tekstur.mjs`. Peta Bumi berasal dari NASA Blue Marble (domain publik).
