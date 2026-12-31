---
name: grafis-sinematik
description: Enam teknik grafis ala film untuk game 3D Djawas EduPlay (three.js) - instancing prosedural, tekstur PBR, pantulan jalan basah, bloom papan dan jendela menyala, cahaya volumetrik, dan color grading. Pakai setiap kali membuat dunia atau game baru, atau saat diminta membuat tampilan game lebih keren, realistis, sinematik, seperti GTA, malam hujan, senja keemasan, neon, jalan basah, atau "seperti Lari Rintangan", termasuk bila tekniknya tidak disebut.
---

# Grafis sinematik: enam teknik

Mesinnya sudah jadi dan teruji di `apps/refleksi`. Pakai ulang, jangan menulis ulang.

| Teknik | Hasilnya | Letak kode |
|---|---|---|
| 1. Instancing prosedural | Kota padat dari ribuan bagian | `dunia/kota.js`: `deretGedung`, `tepiJalan`, `gapura` |
| 2. Tekstur PBR | Bata, aspal, kaca, cat mengilap | `dunia/kota.js`: `mFasad`; `apps/racing/src/dunia/bahan.js`: `b()`, `SIFAT`, `lapis()` |
| 3. Pantulan planar | Jalan basah dan genangan | `dunia/sinema.js`: `Sinema.lapisanBasah` |
| 4. Bloom emisif | Papan, jendela, dan lampu berpendar | `dunia/sinema.js`: bloom, `papanNeon`, `bahanNeon` |
| 5. Cahaya volumetrik | Sorot matahari, kerucut lampu, hujan | `dunia/sinema.js`: sinar, `kerucut`, `terangTanah`, `Cuaca` |
| 6. Color grading | Emas di terang, biru di gelap | `dunia/sinema.js`: `FILM`, `setel` |

Semua letak kode tanpa awalan berada di `apps/refleksi/src/`. Contoh pemakaian: `game/lari.js` (jalan panjang), `game/benteng.js` (dilihat dari atas), `game/labirin.js` (lorong).

## Cara memasang

Game yang memakai `Panggung` (`dunia/mesin.js`) mendapat bloom, sinar, grading, dan cuaca otomatis. Yang ditulis hanya suasananya:

```js
D.suasana({
  langit: { atas, tengah, bawah, cahaya, warnaAwan, awan: 0.6, surya: [0, 0.055, 1] },
  arah: [-0.07, 0.8, -0.85],      // cahaya dari belakang pemain supaya rintangan terang dan tidak tertutup bayangan gedung
  hemi: ['#8da2d4', '#5a4638', 0.95], matahari: 2.7, kabut: ['#5a3818', 22, 165], pajanan: 1.05,
  basah: 1,                         // 0 kering, 1 basah kuyup
  cuaca: 'hujan',                   // 'hujan' | 'salju' | 'kunang' | 'debu' | kosong
  malam: true, pantulNeon: true, jalan: { tepi: [] },
  film: { bloom: 0.72, ambang: 1, sinar: 0.95, warnaSinar: '#ffb055', gelap: '#081a2c', terang: '#ffeccb', jenuh: 1.16, kontras: 1.1, vinyet: 0.45 },
});
```

Jalan basah dan cahaya lampu:

```js
const basah = D.sinema.lapisanBasah(lebar, panjang, { genang: 0.5, skala: 0.42 });
D.scene.add(basah);                 // bentuk lain: { geo } dengan uv 0.5
D.benda(gabung(kerucut(x, 5.5, z, 2.3, '#ffb866', 0.6), terangTanah(x, z, 3.4, '#ffae5a', 0.5)), mCahaya, { bayang: false, terima: false });
```

Game lain (racing, city, ekspedisi) punya mesin sendiri: buat `new Sinema(renderer, tingkat)`, panggil `ukur()` saat ukuran layar berubah, `setel(film)` saat suasana berganti, dan ganti `renderer.render(...)` dengan `sinema.gambar(scene, kamera, arahMatahari)`. Panggil `buang()` saat game ditutup.

## Resep tiap teknik

1. **Instancing.** Susun bagian dari benih acak (`benih(n)`), gabungkan per potong dunia menjadi satu geometri per bahan, lalu pakai ulang potongannya. Yang bergerak memakai `InstancedMesh`. Satu potong kota cukup lima kali gambar.
2. **PBR.** Hitung bata, kusen, dan isi etalase di shader dari ukuran meter. Kirim benih dan sifat per gedung sebagai `flat varying`; tanpa `flat`, nilainya bergetar dan jendela jauh berbintik.
3. **Pantulan.** Kamera dicerminkan terhadap y = 0, digambar setengah resolusi, lalu disamarkan tegak lurus. Riak kecil saja: terlalu besar terlihat seperti minyak. Permukaan yang memantul harus dekat y = 0.
4. **Bloom.** Beri pijar di atas 1 (`[0, 0.5, 1.6, -1]`). Di atas sekitar 2,5 warnanya memutih. Papan besar dan etalase harus lebih redup daripada lampu.
5. **Volumetrik.** Bila matahari terlihat di layar pakai `sinar`. Bila kamera menunduk pakai `batang` dengan `sumber: [x, y]` sedikit di atas layar.
6. **Grading.** Bagian gelap dingin, bagian terang hangat. Untuk malam, naikkan `hemi` sampai rintangan jelas, bukan `pajanan`.

## Harus tetap ringan

| Tingkat | Isi | Untuk |
|---|---|---|
| 2 | Pantulan cermin sungguhan | Tablet dan HP kuat |
| 1 | Pantulan dari gambar bingkai sebelumnya | HP sekolah |
| 0 | Langsung ke layar, kerucut dan lampu tetap ada | HP sangat lemah |

`Panggung` menurunkan tingkat sendiri ketika gambar mulai lambat. Patokan yang terukur untuk Kota Hujan, dunia terberat: tingkat 1 sekitar 115 kali gambar dan 160 ribu segitiga; tingkat 2 sekitar 280 dan 590 ribu.

## Sebelum selesai

- Ambil gambar di `?contoh&mutu=tinggi`, `rendah`, dan `dasar`, mendatar 844×390 dan tegak 390×844.
- Rintangan, koin, dan pemain harus langsung terlihat oleh anak SD di ketiga tingkat. Kalau kalah oleh pantulan, turunkan `basah`.
- Main lagi empat kali: `renderer.info.memory` tidak boleh bertambah.
- Papan toko hanya nama umum yang ramah anak (BAKSO, TOKO BUKU, APOTEK), tanpa merek.
- Aturan permainan, soal, dan nilai tidak ikut diubah.
