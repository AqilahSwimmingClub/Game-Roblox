# Empat Dunia EDUVERSE

Keempat dunia memakai format layout yang sama (`packages/shared/src/worlds/`). Server dan klien membangun dunia yang identik dari data deterministik, sehingga penilaian soal, validasi gerak, kendaraan, jetpack, lubang dimensi, pedagang/NPC misi, tas, dan uang berlaku sama di semua dunia.

| Dunia | Ukuran | Zona | Ciri khas |
|---|---|---|---|
| **Kota** | 2,4 × 2,4 km | 12 zona (Alun-alun, Sekolah, Pasar, Bandara, Gedung Tinggi, …) | Lalu lintas, bus kota, pesawat, lift, 14 pedagang |
| **Hutan** | 600 × 600 m | Perkemahan, Hutan Hujan, Desa Rumah Pohon (panggung 6 m + jembatan gantung), Sungai, Danau Teratai, Gua Kristal, Jalan Setapak | 6 NPC misi (Ranger, peneliti, petani, penjaga gua, …), sepeda & motor, 3 stasiun jetpack |
| **Laut** | 600 × 600 m | Pulau Pelabuhan, Terumbu Karang (bawah laut), Mercusuar, Pulau Penyu, Kapal Karam, Palung Biru, Pulau Kelapa | Berenang & menyelam dengan **oksigen 45 detik** (otomatis naik bila habis), **perahu** & **kapal selam** (hanya bergerak di air), 5 NPC |
| **Luar Angkasa** | 600 × 600 m | Stasiun Antariksa (2 lantai), Kawah Bulan, Landasan Roket, Sabuk Asteroid melayang, Observatorium (y 32 m), Lembah Meteor, Taman Planet (8 planet) | **Gravitasi rendah** (lompatan ±4× lebih tinggi), langit berbintang, penjelajah bulan, 4 stasiun jetpack, 6 NPC |

## Berpindah dunia

Keempat dunia tersambung menjadi satu. Tidak ada menu memilih dunia.

- Begitu guru memulai, siswa langsung berada di alun-alun **Dunia Kota** (atau dunia pertama yang dicentang guru).
- Di dekat tempat mulai tiap dunia ada tiga **lubang dimensi** ke dunia lain. Pemandangan tujuannya terlihat di dalam pusaran. Siswa berjalan masuk dan muncul di depan lubang pasangannya.
- Label lubang menampilkan sisa misi di dunia itu. Bila misi di dunia ini habis, pelacak misi menunjuk lubang menuju dunia yang masih punya misi.
- Lubang ke dunia yang tidak dicentang guru tertutup. Bawaan ujian baru: keempat dunia dicentang.
- Server memeriksa jarak siswa ke lubang sebelum memindahkannya.
- Menu → *Kembali ke Alun-Alun Kota* mengembalikan siswa ke tempat awal.
- Identitas, skor, tas, dan uang disimpan server, jadi semuanya terbawa ke dunia mana pun.

## Soal

Semua titik soal, termasuk pedagang/NPC misi, mengambil soal dari **Bank Soal Guru** sesuai sumber soal sesi. Zona memberi saran mapel (misalnya Hutan → IPAS). Bila mapel itu tidak ada di bank, soal lain yang cocok dengan pengaturan sesi tetap dipakai. Jawaban dicatat beserta dunianya, dan `/api/sessions/:id/results` mengembalikan `perWorld`.

## Dashboard

*Sebaran Siswa* punya tab per dunia yang menampilkan jumlah siswa di setiap dunia beserta posisi mereka.

## Kehidupan warga

Warga menjalani kegiatan sehari-hari mengikuti jam dunia (`apps/game/src/world/living/life/`):

| Dunia | Contoh kegiatan |
|---|---|
| Kota | Pagi: senam, upacara, berangkat sekolah. Siang dan sore: sepak bola, lompat tali, piknik, layang-layang, belanja dan angkut barang di pasar, tukang bangunan, bengkel, kerja bakti. Malam: layar tancap dan bernyanyi |
| Hutan | Api unggun, pasang tenda, baris pramuka, tanam pohon, panen, memancing, meneliti rusa |
| Laut | Menarik jala, istana pasir, voli, menjemur ikan, memperbaiki perahu, melepas tukik |
| Luar Angkasa | Memperbaiki rover, mengibarkan bendera, mengambil sampel, sepak bola gravitasi rendah, merawat kebun |

- Pedagang bekerja dan dikunjungi pembeli. Warga di dekat siswa mengobrol lewat balon ucapan.
- Lingkaran hijau **"Ikut …"**: karakter siswa ikut melakukan kegiatan sekitar 5 detik dan terlihat oleh teman. Kegiatan **tidak** mengubah nilai atau uang.
- Warga digambar di perangkat siswa saja. Jumlahnya dibatasi menurut kualitas grafis: Rendah 26, Sedang 46, Tinggi 84 orang.

## Pengujian

`node tests/e2e/worlds.mjs` menguji alur 1 guru + 3 siswa (1 browser HP + 2 klien Socket.IO) melintasi empat dunia (15 langkah, juga dijalankan di CI). Uji ini mencakup:
- masuk langsung ke Kota, lubang dimensi antardunia, dan ikut kegiatan warga;
- jawaban per dunia;
- perahu dan oksigen menyelam;
- gravitasi rendah;
- validasi server di dunia baru;
- tab Dashboard.

Semua pengujian ini otomatis (Chromium + emulasi HP). Belum ada uji pada HP fisik.

## Gaya grafis: mainan fisik

- **Bahan** (`apps/game/src/engine/toy.ts`): sudut membulat dan bahan PBR (plastik, plastik kilap, kain, emas, krom, karet, kaca). Kualitas Rendah memakai bahan ringan dengan bentuk yang sama.
- **Kendaraan** (`world/living/meshes.ts`): jenis dan aturannya tetap; bentuknya mengikuti dunia. `mobil` = Mobil Mini / Jeep 4x4 / Rover Bulan, `motor` = Skuter / Motor Angkasa, `perahu` = Perahu Motor / Jet Ski (menurut warna).
- **Dunia** (`engine/worldView.ts`): paving, jendela, serat kayu, lumut, pasir, dan kawah digambar oleh shader. Bayangan bangunan dan pohon dipanggang sekali; bayangan dinamis hanya untuk karakter, kendaraan, dan pedagang.
- **Hiasan khusus** (`world/hiasan.ts`): kubah kaca stasiun, panel surya, parabola, sorot mercusuar.
- **Pak Fahmi** berdiri di lobi sebagai tokoh penyambut; karakternya tidak bisa dipilih siswa.
- Tabrakan bangunan lama tidak berubah. Yang baru dan bisa ditabrak: kuil kuno di Hutan serta batang pohon taman kecil di Kota.

## Suasana dan Jurnal Penjelajah

- **Waktu berjalan**: satu hari = 12 menit menurut jam server, jadi semua siswa melihat pagi, senja, malam, hujan, dan pelangi yang sama.
- **Isi dunia**: beragam pohon, bunga, terumbu karang, dan kristal; hewan khas tiap dunia (hiasan di perangkat siswa, tidak membebani server). Jumlahnya mengikuti kualitas grafis.
- **Jurnal Penjelajah** (menu): 8 tempat tersembunyi di setiap dunia, masing-masing dengan petunjuk dan fakta pelajaran. Tidak memberi poin; catatannya disimpan di perangkat siswa.
- **Keluar dari air**: siswa yang berenang ke tepi otomatis memanjat bila tepinya paling tinggi 1,4 m dari permukaan air.
- Pratinjau untuk pengembang: `npx vite apps/game` lalu buka `/pratinjau.html`; tangkapan layar dengan `tests/visual/dunia.mjs`.
