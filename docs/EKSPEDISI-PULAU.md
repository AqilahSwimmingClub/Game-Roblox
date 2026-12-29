# Ekspedisi Pulau

Game petualangan 3D untuk satu kelas: 33 siswa menjelajah pulau dari HP masing-masing, guru mengendalikan dari tablet.
Satu soal = satu titik misi. Kodenya ada di `apps/ekspedisi/`.

| Halaman | Alamat |
| --- | --- |
| Siswa | `/ekspedisi/` |
| Guru | `/ekspedisi/guru.html` |


## Dipakai dari Dashboard

Di Dashboard Guru tekan **Buat ujian**, lalu pilih game **Ekspedisi Pulau** (individu atau kelompok). Tombol **Pantau** membuka `/ekspedisi/guru.html?ujian=…` dan menyiapkan ruangnya.

- Soal, siswa, dan nilainya satu dengan Dashboard. Siswa memakai kode pribadi di kartunya, atau kode ruang.
- Tablet yang pertama membuka Pantau menjadi pengatur permainan; halaman itu harus tetap terbuka sampai selesai.
- Pilihan jawaban dikirim ke server setiap 15 detik dan saat permainan berakhir. Server menilainya sendiri dari kunci Bank Soal. Bonus beruntun hanya memengaruhi peringkat, bukan nilai.
- `guru.html?mandiri` menjalankan cara lama (paket soal di tablet, tanpa Dashboard) untuk uji.

## Mencoba tanpa pengaturan apa pun (Mode Demo)

Di komputer: `npm install`, lalu `npm run ekspedisi`, buka http://localhost:5175/ekspedisi/.

- **Coba sendiri:** buka halaman siswa, tekan **Coba sendiri (demo)**. Langsung bermain dengan 10 soal contoh dan 12 teman simulasi.
- **Coba sebagai guru dan siswa:** buka `/ekspedisi/guru.html?demo` → **Paket soal** → **Pakai 10 soal contoh** → **Mainkan** → **Buat sesi**.
  Tekan **Buka halaman siswa** (tab baru di perangkat yang sama), isi nama, masuk. Tekan **Tambah 32 siswa simulasi**, lalu **Mulai permainan**.

Mode Demo berjalan di satu perangkat saja. Di komputer: WASD/panah untuk berjalan, Shift lari, Spasi lompat, geser tetikus untuk melihat sekeliling. Saat menyelam: tahan C untuk turun, Spasi untuk naik.

## Isi dunia

- Pulau utama: pantai, hutan hujan, sungai dan jembatan, candi, gua kristal, Gunung Api di barat, Desa Nelayan di timur.
- Dua pulau kecil di selatan (Mercusuar dan Pulau Harta Karun), dicapai dengan perahu atau berenang.
- Laguna di antaranya: terumbu karang, ikan, penyu, kapal karam, dan kuil tenggelam.
- Perahu: dekati di dermaga, tekan **Naik**, arahkan dengan joystick, tekan **Turun** di dermaga tujuan.
- Menyelam: sentuh rak kuning berbendera di dekat dermaga untuk mendapat alat selam, masuk ke laut, lalu tahan **Selam**. Tombol Lompat berubah menjadi **Naik**. Udara cukup 75 detik dan terisi lagi di permukaan; kalau habis, pemain naik sendiri. Udara tidak berkurang selama soal terbuka.
- Jip, jamur pantul, tali luncur dari lereng gunung ke pantai, dan 24 mutiara tersembunyi (hiasan, tidak menambah nilai).
- Tekan peta kecil untuk membuka peta besar. Panah di atas layar menunjukkan misi terdekat, termasuk tempat mengambil alat selam atau perahu bila diperlukan.

## Empat musim dan cuaca

Musim berganti berurutan: **panas → gugur → dingin → semi**. Lama satu musim = seperempat durasi permainan (paling singkat 2, paling lama 4 menit), jadi permainan 8 menit ke atas melewati keempatnya.

| Musim | Tampilan | Cuaca utama |
| --- | --- | --- |
| Panas | hijau seperti biasa | hujan petir, lalu pelangi |
| Gugur | daun dan rumput kuning, jingga, merah; daun beterbangan | kabut |
| Dingin | tanah, pohon, dan atap bersalju | salju turun |
| Semi | hijau muda dan pohon berbunga merah muda; kelopak beterbangan | hujan, lalu pelangi |

Di dalam tiap musim: cerah → berawan → cuaca utama → reda. Tahun kedua cuaca utamanya sedikit berbeda.

- Jadwalnya dihitung dari jam server (`src/dunia/cuaca.js`), jadi semua HP di satu ruang melihat hal yang sama tanpa memakai kuota database.
- Hanya suasana: tidak mengubah kecepatan, soal, waktu, atau nilai. Lobi dan podium selalu musim panas yang cerah.
- Setiap musim dan jenis cuaca memunculkan satu fakta IPA singkat, sekali per siswa.
- Kilat berupa satu kedip lembut, paling cepat tiap 7 detik. Jumlah titik hujan mengikuti pilihan Grafis.
- Uji: `node tests/ekspedisi/cuaca.mjs`.

## Memasukkan soal (sama seperti aplikasi CBT)

Halaman guru → **Paket soal** → **Tambah paket soal**:

1. **Pilih berkas**: Excel, CSV, JSON, atau Word. Berkas soal dari aplikasi CBT bisa langsung dipakai.
2. **Tempel teks**: sel dari Excel/Google Sheets, atau soal bernomor `1. … A. … B. … Kunci: B`.
3. **Buat dengan AI**: salin perintahnya ke ChatGPT/Gemini, tempel jawabannya.
4. **Ambil dari Bank Soal**: paket yang sudah ada di EDUVERSE (masuk dulu ke `/guru/` di tablet yang sama).

Kolom tabel (templat Excel/CSV/JSON bisa diunduh di halaman itu):

```csv
id_soal,pertanyaan,opsi_a,opsi_b,opsi_c,opsi_d,jawaban_benar,poin,zona
1,Hewan yang bernapas dengan paru-paru adalah …,Hiu,Lumba-lumba,Kepiting,Cumi-cumi,B,10,pantai
```

- `zona`: `pantai`, `hutan`, `sungai` (jembatan), `candi`, `desa`, `gunung`, `laut` (harus menyelam), atau `pulau` (naik perahu). Boleh kosong; tempatnya dibagi otomatis.
- `poin` kosong = 10. `pembahasan` boleh ditambahkan dan ditampilkan setelah soal selesai.
- Bentuk yang dimainkan: pilihan ganda, PG kompleks (kunci `A,C`), dan benar/salah (kunci `B,S,B`). Isian dan uraian tidak dipakai.
- Paling banyak 100 soal per paket. Paket disimpan di browser tablet; unduh Excel/CSV-nya untuk cadangan.

## Individu atau kelompok

- **Individu** (untuk ulangan): setiap siswa mengerjakan semua soal; nilai 0–100 dihitung per siswa.
- **Kelompok** (untuk refleksi/permainan): soal yang sudah dijawab seorang anggota selesai untuk seluruh timnya, dan poinnya langsung masuk ke tim. Tidak ada pembagian tugas; siswa bebas berpencar.
  - Jawaban salah pertama memberi tahu teman setim ("butuh bantuan di misi 5"). Siapa pun di tim boleh memakai kesempatan terakhir, separuh poin. Salah lagi: soal tertutup untuk tim itu.
  - Unduhan nilai memuat sumbangan poin tiap siswa, poin tim, dan nilai tim 0–100.

## Main bersama dari 33 HP (Firebase)

Sudah terpasang ke proyek Firebase `ekspedisi-pulau`. Langkah di bawah hanya perlu bila pindah ke proyek lain (gratis, paket Spark, tanpa kartu kredit):

1. Buka https://console.firebase.google.com → **Create a project**.
2. **Build → Realtime Database → Create Database**, lokasi **Singapore**, pilih **locked mode**.
3. Tab **Rules**: ganti seluruh isinya dengan `apps/ekspedisi/firebase/database.rules.json` → **Publish**.
4. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable**.
5. **Project settings → Your apps → Web (`</>`)**, daftarkan aplikasi, salin isi `firebaseConfig` ke `apps/ekspedisi/public/firebase-config.js`.
   Pastikan `databaseURL` ikut terisi (alamatnya terlihat di halaman Realtime Database).
6. **Authentication → Settings → Authorized domains**: tambahkan domain tempat game dipasang.
7. Bangun dan pasang ulang. Tulisan "Mode Demo" di halaman guru hilang bila berhasil.

Nilai di `firebaseConfig` memang terlihat oleh siapa pun yang membuka halaman; yang mengamankan data adalah `database.rules.json`.
Paket gratis dibatasi 100 perangkat tersambung bersamaan dan 10 GB unduhan per bulan. Batas itu berlaku per proyek, jadi Djawas Racing memakai proyek kedua, `djawas-eduplay-2` (`apps/racing/public/firebase-config.js`). Aturan database kedua proyek harus sama. Satu proyek cukup untuk dua kelas (2 × 34 perangkat) bersamaan. Posisi pemain dikirim paling sering sekali per detik supaya hemat.

**Perlu diketahui**

- Tablet guru harus tetap membuka halamannya selama bermain: ia yang menghitung peringkat dan mengakhiri waktu.
- Sesi hanya bisa dikendalikan dari browser tablet yang membuatnya. Menghapus data browser berarti kehilangan kendali sesi itu.
- Siswa yang memuat ulang halaman langsung kembali ke permainan. Bila ganti HP, tekan **Lepas** di samping namanya; jawabannya dimulai dari awal.
- **Sesi baru** menghapus data sesi lama dari Firebase. Unduh nilai (CSV) dulu.

## Aturan nilai

| Kejadian | Poin |
| --- | --- |
| Benar di percobaan pertama | penuh |
| Benar di percobaan kedua (bila guru mengizinkan) | separuh |
| 3 kali benar pertama beruntun | bonus separuh poin soal itu + lari cepat 12 detik |

Skor sama → yang lebih dulu menyelesaikan misi terakhirnya. Kunci jawaban tidak pernah dikirim ke HP sebelum soalnya selesai;
benar/salah diputuskan oleh aturan database, jadi skor tidak bisa diubah dari HP siswa.

## Struktur kode

| Berkas | Isi |
| --- | --- |
| `src/aturan.js` | skor, streak, peringkat, waktu |
| `src/data/sesi.js` | semua fungsi database; `toko-firebase.js` dan `toko-lokal.js` (demo) di bawahnya |
| `src/data/wasit.js`, `bot.js` | penghitung peringkat; siswa simulasi |
| `src/soal/impor.js` | pembaca soal (memakai pembaca CBT di `apps/server/src/cbtText.ts`) |
| `src/dunia/` | bentuk pulau, 3D, karakter, kendaraan, bawah laut, misi, peta, podium |
| `src/main/`, `src/guru/` | halaman siswa dan guru |

## Uji

```bash
npm test -w @eduverse/ekspedisi
npm run build -w @eduverse/ekspedisi && (cd apps/ekspedisi && npx vite preview --port 4180)
node tests/ekspedisi/demo.mjs
node tests/ekspedisi/kelompok.mjs  # misi bersama satu tim
node tests/ekspedisi/jelajah.mjs   # menyelam, perahu, tali luncur, peta di layar HP kecil
# Firebase memakai emulator resmi (butuh Java):
npx firebase-tools@13 emulators:start --only auth,database --project demo-ekspedisi --config apps/ekspedisi/firebase/firebase.json
node tests/ekspedisi/firebase.mjs
node tests/ekspedisi/firebase-web.mjs   # NYATA=1: ke proyek Firebase yang terpasang
```

## Satwa

Setiap wilayah punya penghuni (20 jenis, `src/dunia/satwa.js` dan `satwa-bentuk.js`): rusa, monyet, dan harimau di hutan; gajah, raptor, dan kelelawar di candi dan gua; T-Rex, komodo, dan pteranodon di sekitar gunung api; Brachiosaurus, Triceratops, ayam, dan kambing di arah desa; buaya di sungai; kepiting di pantai; hiu, pari manta, dan paus di laut. Yang kecil kabur bila didekati, yang besar berhenti dan menoleh. Mendekati jenis baru menampilkan satu fakta singkat.

Satwa tidak menyerang, tidak menutupi titik misi, tidak memengaruhi nilai, dan tidak dikirim lewat internet. Setelan Grafis rendah mengurangi jumlah dan kehalusan bentuknya.

## Bila ada gangguan di kelas

Berlaku untuk Ekspedisi Pulau dan Jelajah Tata Surya. Semuanya diuji di `tests/ekspedisi/gangguan.mjs` dan `apps/ekspedisi/src/gangguan.test.js`.

| Kejadian | Yang terjadi |
| --- | --- |
| HP mati atau ganti HP | Guru menekan **Lepas** di samping nama siswa. Jawabannya disimpan di tablet guru (`Wasit.lepas`) dan tetap terkirim ke Dashboard. Siswa masuk lagi dengan nama depan dan nomor absen yang sama: jawabannya kembali, dengan waktu aslinya |
| Satu HP dipakai bergantian | Siswa berikutnya mendapat tanda pengenal baru (`gantiIdentitas`); nilai siswa sebelumnya tidak berubah |
| Sinyal putus setelah menekan JAWAB | Pilihannya sudah tercatat; hasilnya dinilai tablet guru dalam 4 detik, atau saat permainan berakhir (`Wasit.tuntaskan`) |
| Login guru habis (12 jam) saat permainan berjalan | Halaman tidak berpindah. Tulisan "Login habis" membuka halaman masuk di tab baru, lalu nilai terkirim sendiri |
| Memori grafis HP habis (layar hitam) | Halaman dimuat ulang dan siswa kembali ke tempatnya; bila terulang, grafis diturunkan ke Rendah |
| Sinyal putus saat gambar planet diunduh | Unduhan dicoba lagi sampai sekitar dua menit, lalu halaman dimuat ulang di planet asal (`tests/tata-surya/sinyal.mjs`) |
| Layar redup | Layar HP siswa dan tablet guru dijaga tetap menyala selama permainan |
