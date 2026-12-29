/** Halaman guru Jelajah Tata Surya. Alurnya dipakai bersama dengan Ekspedisi Pulau; di sini hanya yang khas antariksa. */
import { NAMA } from '../atur.js';
import { mulaiGuru } from '../../../ekspedisi/src/guru/inti.js';
import './gaya.css';
import { KelasSimulasi } from '../data/bot.js';
import { gambarSemua } from '../dunia/peta.js';
import { PLANET, letakMisi } from '../dunia/tempat.js';

mulaiGuru({
  nama: NAMA,
  alamat: '/tata-surya',
  juara: 'JUARA TATA SURYA',
  KelasSimulasi,
  letakMisi,
  teks: {
    misi: 'Setiap soal akan menjadi satu titik misi. Soal dibagi rata ke Bulan, Mars, Jupiter, dan Saturnus.',
    streak: 'Overdrive (gerak sangat cepat) 12 detik',
    cara: 'Soal dibagi rata menurut urutannya: Bulan, Mars, Jupiter, lalu Saturnus. Setelah semua misi di satu planet selesai, roketnya menyala dan siswa bisa terbang ke planet berikutnya. Di mode kelompok, misi yang ditutup seorang anggota dihitung untuk seluruh timnya, jadi roket tim menyala bersama. Di luar soal ada banyak yang bisa dijelajahi: tempat rahasia, kristal, bantalan loncat, dan jetpack di semua planet; di Mars, Jupiter, dan Saturnus juga ada luncuran, gua atau platform istimewa, Balap Cincin, dan peristiwa alam. Semuanya tidak memengaruhi nilai.',
  },
  tempat: ({ planet = 0 }) => ({ nama: PLANET[planet].nama, warna: PLANET[planet].warna }),
  peta: { judul: 'Posisi siswa', label: 'Peta empat planet dan posisi siswa', gambar: gambarSemua },
  async podium(kanvas) {
    const [{ Semesta }, { Rombongan }, { GAYA }, { juaraDari, podiumBulan }] = await Promise.all([import('../dunia/semesta.js'), import('../../../ekspedisi/src/dunia/penjelajah.js'), import('../dunia/astronot.js'), import('../dunia/podium.js')]);
    const semesta = new Semesta(kanvas, 'sedang');
    await semesta.muat('bulan');
    const r = new Rombongan(semesta, 48, GAYA);
    let kamera;
    let lalu = performance.now();
    return {
      susun(baris, tim) {
        kamera?.buang();
        for (const b of baris) r.atur(b.uid, b);
        kamera = podiumBulan(semesta, r, juaraDari(baris, tim));
        semesta.renderer.setAnimationLoop((n) => {
          const dt = Math.min(0.1, (n - lalu) / 1000);
          lalu = n;
          kamera(dt, semesta.kamera);
          r.gambar(dt, semesta.kamera);
          semesta.gambar(dt, { x: 0, y: 2, z: 4 });
        });
      },
      berhenti() {
        semesta.renderer.setAnimationLoop(null);
        semesta.buang();
      },
    };
  },
});
