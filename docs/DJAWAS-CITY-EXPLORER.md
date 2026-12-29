# Djawas City Explorer

Game kota terbuka 3D kelima di Djawas EduPlay (`/city/`, halaman guru `/city/guru.html`). Soal, peserta, kode kartu, Buat ujian, Hasil, Excel/PDF, dan Arsip Nilai sama dengan game lain.

## Alur

1. Guru: Buat ujian → Game: Djawas City Explorer → pilih zona mulai dan apakah siswa boleh menjelajah setelah selesai.
2. Siswa: masuk dengan kode → pilih karakter → pemanasan sampai guru menekan Mulai permainan.
3. Satu soal = satu misi. Siswa mengikuti garis bercahaya, menyelesaikan misi, lalu soal terbuka.
4. Guru: Jeda / Lanjutkan / Akhiri. Podium menurut Uang Kota.

Permainan selalu individu. Urutan soal diacak per siswa dan tidak berulang.

## Dua skor yang terpisah

| | Nilai Ujian (0–100) | Uang Kota |
|---|---|---|
| Dari | jawaban saja | misi, koper rahasia, drift, lompatan |
| Benar | 100% bobot soal | 150, plus satu item |
| Salah | 50% bobot soal | 60, tanpa item |
| Belum dijawab | 0 | 0 |
| Dipakai untuk | rapor, Hasil, Arsip Nilai | toko dan podium |

`Nilai = (bobot benar × 1 + bobot salah × 0,5) ÷ bobot semua soal × 100`. Bila bobot semua soal sama, ini menjadi `(Benar + Salah × 0,5) ÷ N × 100`. Di database poinnya disimpan dua kali bobot (`poinKota`), supaya separuh dari bobot ganjil tetap tepat.

Karena salah tetap mendapat 50%, siswa yang menjawab semua soal bernilai paling rendah 50. Ini memang aturan gamenya; jangan dibandingkan langsung dengan nilai dari game lain.

## Kode

| Folder | Isi |
|---|---|
| `src/peta/` | enam zona, jalan, rute, isi tiap petak, gambar peta |
| `src/gerak/` | sebelas kendaraan dan jalan kaki (lari, lompat, renang, jetpack), fisika darat/laut/udara, mendarat otomatis, lalu lintas, pemandu arah |
| `src/dunia/` | petak yang dimuat dan dibuang menurut jarak, siang-malam, cuaca, model kendaraan, penanda, podium |
| `src/data/` | nilai, misi, toko, rekap, kiriman posisi, siswa simulasi |
| `src/main/` | layar siswa: alur, kota, kendali, garasi, suara |
| `src/guru/` | yang khas kota di halaman guru; sisanya bersama `apps/ekspedisi` |

Firebase diatur di `apps/city/public/firebase-config.js`: proyek sendiri, `djawas-eduplay-3`, dengan aturan `apps/ekspedisi/firebase/database.rules.json`. Batas 100 perangkat (dua kelas) tidak dibagi dengan game lain.

## Menjalankan dan menguji

```bash
npm run city                                     # mode pengembangan (port 5178)
npm test -w @eduverse/city
node tests/city/demo.mjs                         # satu siswa sampai podium (vite preview port 4183)
node tests/city/guru.mjs                         # CSV, ruang, jeda, pantauan, ekspor
node tests/city/waktu.mjs                        # waktu habis
node tests/city/gangguan.mjs                     # ganti HP, sinyal putus (emulator Firebase)
GAME=city node tests/ekspedisi/dashboard.mjs     # Dashboard → main → Hasil (server + emulator Firebase)
```

## Peta dan jarak misi

- Dunia 3,75 × 5,75 km, sekitar 50 km jalan, enam wilayah ditambah rantai pulau. Tata letaknya terinspirasi pembagian wilayah peta acuan dari guru (kota di timur, gunung di utara, rawa-hutan di barat, kepulauan di selatan). Nama, bentuk, dan isinya dibuat sendiri; gambar acuan tidak disimpan di repo.
- Jarak antarmisi dihitung dari waktu per soal (`jarakMisi` di `data/misi.js`). Dengan 2 menit per soal rata-ratanya 1,4 km dan setiap misi pindah wilayah; di bawah sekitar 67 detik per soal, pulau dikelilingi wilayah demi wilayah supaya ujian tetap selesai.
- Halte bus kilat dalam 800 m dari tujuan terkunci, kecuali siswa tertinggal dari waktu. Kecepatan jelajah naik sampai 45% bila tujuannya jauh.
- Tahap `kaki` hanya selesai bila siswa turun dari kendaraan; tahap `cincin` ditembus dengan jetpack atau kendaraan udara.
- Posisi dikirim dengan ketelitian 0,2 m dan tetap paling banyak 40 huruf, jadi aturan Firebase tidak berubah.

## Kota terbuka

- Siswa mulai berjalan kaki di samping mobilnya. Tombol naik berubah menurut keadaan: Masuk (kendaraan sendiri), Pinjam (mobil parkir di dekatnya), Panggil (kendaraan sendiri dikirim ke tempatnya).
- Mobil pinjaman hanya berpindah di HP peminjamnya, lalu kembali ke tempat parkir saat siswa ganti kendaraan atau meminjam yang lain.
- `data/keramaian.js`: letak mobil parkir, koper rahasia (+25 Uang Kota), dan warga. Letaknya dihitung dari peta dan jam server, jadi tidak ada data yang dikirim.
- `data/kehidupan.js`: 27 jenis satwa menurut wilayah (kota, pantai, laut, hutan, salju, ladang, futuristik) dan kegiatan warga (voli, piknik, istana pasir, layang-layang, gerobak jajanan, pemusik, berkemah, boneka salju, berenang). Dihitung di HP masing-masing, tidak dikirim, tidak memengaruhi nilai. Satwa dan warga selalu menghindar; tidak ada yang bisa tertabrak. Satwa yang baru ditemui menampilkan satu fakta singkat dan +5 Uang Kota.
- Masuk air dalam: siswa langsung berenang di tempat itu, kendaraannya mengapung lalu pulang ke garasi. Tombol **Selam** untuk menyelam, **Kapal** untuk memanggil kapal. Air dangkal bisa dilewati mobil. Drone penyelamat hanya untuk macet, salah arah, atau tombol Reset.
- `data/gadget.js`: Nitro, Panggil Heli, dan Drone Antar. Semuanya hanya untuk diri sendiri; tidak ada yang mengganggu teman.
- `data/warga.js`: 20 karakter. `public/warga.webp` berisi potretnya, 5 × 4.
- Semua karakter sama kuatnya; yang membedakan hanya peningkatan dari toko.
