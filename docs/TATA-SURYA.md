# Jelajah Tata Surya

Game 3D ketiga di Djawas EduPlay (`/tata-surya/`, halaman guru `/tata-surya/guru.html`). Soal, peserta, kode kartu, Buat ujian, Hasil, dan Arsip Nilai sama dengan EDUVERSE dan Ekspedisi Pulau: tidak ada unggah soal terpisah.

## Alur

1. Guru: Dashboard → Buat ujian → Game **Jelajah Tata Surya** → individu atau kelompok → Pantau → Mulai permainan.
2. Siswa: kode kartu (nama dan absen terisi otomatis) → pilih karakter → main.
3. Soal dibagi rata menurut urutan ke Bulan, Mars, Jupiter, Saturnus. Satu soal = satu titik misi.
4. Semua misi di satu planet selesai → roket menyala → masuk roket → peta bintang → terbang ke planet berikutnya. Setelah semuanya selesai, semua planet bebas dijelajahi.
5. Kelompok: misi yang ditutup seorang anggota dihitung untuk timnya, jadi roket tim menyala bersama.
6. Guru mengakhiri sesi → podium di Bulan dengan peluncuran roket → nilai tersimpan di Dashboard.

## Menjelajah

Garis tengah Bulan 500 m; Mars, Jupiter, dan Saturnus 760 m (2,3 kali lebih luas). Di setiap planet ada:

- **Tempat bernama** (enam di Bulan, sepuluh di planet lain) yang ditandai tiang cahaya biru, misalnya Teleskop Kawah, Gunung Olympus, Menara Petir, Hutan Kristal. Yang pertama kali datang mendapat fakta singkat dan Overdrive 8 detik.
- **Kristal angkasa** yang tersebar: 20 di Bulan, 30 di planet lain (termasuk di dalam gua dan di atas batu melayang).
- **Jetpack**: tahan tombol Lompat. Bahan bakarnya 2,4 detik (cincin kuning di tombol) dan terisi lagi saat berpijak.
- **Bantalan loncat** (dan geiser di Saturnus) yang melontarkan pemain tinggi.
- Robot, drone, kapal, dan kincir yang bergerak.
- Tombol **Panggil**: rover atau hover-bike datang ke samping pemain dari mana saja.
- Radar ditekan → peta planet. Nama tempat ditekan → panah menunjuk ke sana.

Isi khas tiap planet (`src/dunia/petualangan.js`):

| Planet | Wilayah | Kegiatan | Peristiwa |
| --- | --- | --- | --- |
| Mars | Laut Gumuk, Hutan Tiang Batu, Danau Purba Jezero, Gua Lava, jembatan gantung di atas ngarai | 3 tali luncur, rover melayang di puncak gumuk, pusaran debu yang mengangkat pemain | Badai debu |
| Jupiter | 44 platform: taman berbukit, mangkuk, kaca, surya; Pelabuhan Balon, Arena Hover, Turbin Badai | 8 terowongan angin ke dan dari platform terluar | Badai petir dan aurora |
| Saturnus | Gunung Geiser Raksasa, Lembah Garis Harimau, Gua Es Biru, Tangga Cincin (batu melayang) | 3 perosotan es, berseluncur di Danau Beku | Hujan meteor dan aurora |

Ketiganya punya **Balap Cincin**: lewati gerbang hijau (huruf B di peta), lalu gerbang berikutnya berurutan. Rekor disimpan di HP siswa. Peristiwa mulai 70 detik setelah mendarat, lamanya 45 detik, berulang tiap 170 detik.

Semua ini tidak memengaruhi nilai. Panah misi berbeda untuk tiap siswa supaya sekelas menyebar; siswa tetap bebas memilih misi mana pun.

Aturan nilai (kesempatan kedua separuh poin, bonus tiga benar berturut-turut, seri ditentukan waktu tercepat) sama dengan Ekspedisi Pulau. Bonus hanya untuk peringkat, tidak masuk nilai 0–100.

## Kode

| Berkas | Isi |
| --- | --- |
| `src/dunia/tempat.js` | Angka murni: tinggi tanah, bangunan, titik misi, rute. Diuji di `src/tempat.test.js` |
| `src/dunia/landmark.js`, `hidup.js` | Bangunan khas tiap tempat; robot, drone, kapal, suar |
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
node apps/tata-surya/alat/lihat.mjs <folder>         # memotret keempat planet; tambah `mars tempat` untuk tempat bernamanya, `mars baru` untuk wilayah dan kegiatannya
npm test -w @eduverse/tata-surya
node tests/tata-surya/demo.mjs                       # satu siswa sampai podium (vite preview port 4181)
node tests/tata-surya/kelompok.mjs
node tests/tata-surya/petualangan.mjs               # jetpack, luncuran, balap, peristiwa; PLANET=mars untuk satu planet
GAME=tata-surya node tests/ekspedisi/dashboard.mjs   # Dashboard → main → Hasil (server + emulator Firebase)
```

Gambar permukaan dibuat `alat/tekstur.mjs`. Peta Bumi berasal dari NASA Blue Marble (domain publik).
