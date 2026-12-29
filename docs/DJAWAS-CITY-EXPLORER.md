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
| Dari | jawaban saja | misi, koin, drift, lompatan |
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
| `src/gerak/` | tujuh kendaraan, fisika darat/laut/udara, lalu lintas, pemandu arah |
| `src/dunia/` | petak yang dimuat dan dibuang menurut jarak, siang-malam, cuaca, model kendaraan, penanda, podium |
| `src/data/` | nilai, misi, toko, rekap, kiriman posisi, siswa simulasi |
| `src/main/` | layar siswa: alur, kota, kendali, garasi, suara |
| `src/guru/` | yang khas kota di halaman guru; sisanya bersama `apps/ekspedisi` |

Firebase diatur di `apps/city/public/firebase-config.js`. Sekarang memakai proyek yang sama dengan Djawas Racing, jadi keduanya berbagi batas 100 perangkat. Untuk pindah ke proyek sendiri, pasang `apps/ekspedisi/firebase/database.rules.json`, nyalakan masuk Anonymous, lalu ganti isi berkas itu.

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
