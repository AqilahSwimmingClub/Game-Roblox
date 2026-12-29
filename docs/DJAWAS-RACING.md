# Djawas Racing

Game balap kart 3D keempat di Djawas EduPlay (`/racing/`, halaman guru `/racing/guru.html`). Soal, peserta, kode kartu, Buat ujian, Hasil, dan Arsip Nilai sama dengan game lain: tidak ada unggah soal terpisah.

## Alur

1. Guru: Dashboard → Buat ujian → Game **Djawas Racing** → individu atau Mode Cup → pilih Cup → Pantau → Mulai permainan (3-2-1).
2. Siswa: kode kartu (nama dan absen terisi otomatis) → pilih pembalap → pemanasan di lintasan sampai guru memulai.
3. Satu Cup = 4 arena × 3 putaran. Siswa balapan menurut kecepatannya sendiri; begitu finis, arena berikutnya dimuat.
4. Menabrak kotak `?` membuka satu soal, kart melambat dan kebal selama menjawab. Benar: poin dan satu item. Salah: kart langsung melaju, tanpa item.
5. Soal dibagi rata ke 4 arena, diacak berbeda untuk tiap siswa, dan tidak pernah muncul dua kali. Kotak di luar jatah hanya berisi item.
6. Guru mengakhiri sesi (atau waktu habis) → podium → nilai tersimpan di Dashboard.

| | Individu (ulangan) | Mode Cup (kelompok) |
| --- | --- | --- |
| Soal yang belum terjawab setelah arena 4 | Babak Ekstra langsung dimulai | Boleh dijawab untuk menambah poin tim |
| Podium | 3 siswa dengan Poin Game tertinggi | 3 tim, naik podium bersama anggotanya |
| Arsip Nilai | Masuk | Tidak masuk |

## Nilai dan poin

- **Nilai Ujian (0–100)** = jumlah benar ÷ jumlah soal × 100. Soal yang tidak dijawab dihitung salah. Bobot soal, kecepatan, item, dan bonus finis tidak memengaruhinya. Satu soal satu kesempatan.
- **Poin Game** = 10 × poin soal yang benar + bonus finis tiap arena (juara 1 = 100, turun 3 tiap urutan, paling sedikit 10). Menentukan Peringkat Balap.
- **Poin tim** = jumlah Poin Game anggotanya. Usahakan jumlah anggota tiap tim sama.
- Paling banyak 4 tim, mengikuti aturan database Firebase yang dipakai bersama game lain.

Rekap (No. Absen, Nama, Soal Terjawab, Benar, Salah, Nilai Ujian, Poin Game, Peringkat Balap) ada di halaman Pantau dan halaman Hasil, bisa diunduh sebagai Excel. CSV dari halaman Pantau. Server menilai ulang semua jawaban dari kunci Bank Soal; bonus finis disimpan di `sessions.settings.balap`, jadi tidak ada perubahan tabel database.

## Isi

- 4 Cup, 16 arena: Nature (pantai, hutan, sawah, gunung berapi), Urban (kota neon, jalan tol, lampion, pelabuhan), Climate (gurun, salju, rawa, ngarai), Cosmic (Bulan, Jupiter, Saturnus, stasiun).
- 20 pembalap dalam 4 kelas: Speed, Acceleration, Handling, Balanced.
- Item: Nitro, Perisai, Topeng Sakti, Roket Pengejar, Bom Jeli. Pembalap yang tertinggal lebih sering mendapat Nitro dan Topeng Sakti. Roket dan jeli tidak mengenai teman setim.
- Drift: tahan tombol Drift sambil membelok, lepas saat percikannya biru atau oranye untuk mini-turbo.
- Grafis Rendah, Sedang, Tinggi, Ultra (Menu di dalam game). Papan ketik: panah/WASD, Spasi = drift, E = item.

## Kode

| Berkas | Isi |
| --- | --- |
| `src/data/aturan.js` | Skor, bonus, nilai, antrean soal |
| `src/data/pos.js` | Keadaan kart menjadi teks ≤ 40 huruf untuk Firebase |
| `src/data/pembalap.js`, `src/data/rekap.js` | 20 pembalap; tabel rekap guru |
| `src/balap/fisika.js`, `item.js` | Gerak kart, drift, peluang item (angka murni) |
| `src/dunia/arena.js`, `lintasan.js` | 16 arena dan bentuk lintasannya |
| `src/dunia/sirkuit.js` | Mesin 3D; `muat(id)` membuang arena lama lalu membangun yang baru |
| `src/main/main.js`, `balapan.js` | Permainan siswa; satu balapan di layar |
| `src/guru/guru.js` | Halaman guru |

Lobi, halaman guru, kuis, sesi, dan wasit dipakai bersama dari `apps/ekspedisi/src`. Aturan Firebase tidak berubah: urutan finis dicatat tablet guru di `meta/balap`.

## Mengerjakan

```bash
npm run racing                                   # mode pengembangan (port 5177)
npm test -w @eduverse/racing
node tests/racing/demo.mjs                       # ujian individu sampai podium (vite preview port 4182)
node tests/racing/kelompok.mjs                   # Mode Cup, roket, perisai, jeli
node tests/racing/waktu.mjs                      # waktu habis
node tests/racing/gangguan.mjs                   # ganti HP, sinyal putus (emulator Firebase)
GAME=racing node tests/ekspedisi/dashboard.mjs   # Dashboard → main → Hasil (server + emulator Firebase)
```

`alat/` berisi halaman melihat arena dan pembalap, serta pembuat gambar muka (`node alat/muka.mjs`).
