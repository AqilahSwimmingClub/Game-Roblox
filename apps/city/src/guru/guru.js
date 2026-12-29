/** Halaman guru Djawas City Explorer. Alurnya dipakai bersama dengan Ekspedisi Pulau; di sini hanya yang khas kota. */
import { mulaiGuru } from '../../../ekspedisi/src/guru/inti.js';
import '../../../racing/src/guru/gaya.css';
import './gaya.css';
import { pembalapPeserta } from '../../../racing/src/data/pembalap.js';
import { ATURAN_KOTA, UPAH } from '../data/aturan.js';
import { KelasSimulasi } from '../data/bot.js';
import { SOAL_CONTOH } from '../data/contoh.js';
import { bacaKota } from '../data/pos.js';
import { KET, rekap } from '../data/rekap.js';
import { KENDARAAN } from '../gerak/kendaraan.js';
import { BANDING, petaPenuh } from '../peta/gambar.js';
import { ZONA, zonaDi } from '../peta/zona.js';

const NAMA = 'Djawas City Explorer';
mulaiGuru({
  nama: NAMA,
  alamat: '/city',
  juara: 'JUARA KOTA DJAWAS',
  KelasSimulasi,
  letakMisi: () => [],
  tanpaUlang: true,
  hanyaIndividu: true,
  satuan: 'Uang Kota',
  pilihan: [
    { id: 'zona', label: 'Zona mulai', isi: ZONA.map((z) => [z.id, z.nama]), awal: 'kota' },
    { id: 'bebas', label: 'Setelah semua misi selesai', isi: [[true, 'Boleh jelajah bebas (nilai terkunci)'], [false, 'Langsung selesai']], awal: true },
  ],
  soal: { contoh: { nama: 'Contoh: 30 soal kelas 5-6', soal: SOAL_CONTOH }, ket: 'Satu soal menjadi satu misi. Berapa pun jumlah soalnya, sebanyak itu pula misinya.' },
  aturan: ATURAN_KOTA,
  bacaPos: (t) => {
    const o = bacaKota(t);
    return o && { ...o, karakter: o.k };
  },
  rupa: pembalapPeserta,
  rekap,
  teks: {
    misi: 'Satu soal akan menjadi satu misi di kota.',
    cara: 'Setiap siswa bermain sendiri dari HP-nya. Banyaknya misi sama dengan banyaknya soal di paket, dan urutannya diacak berbeda untuk tiap siswa. Siswa mengikuti garis bercahaya ke tujuan, menyelesaikan misinya, lalu satu soal muncul. Setelah dijawab, benar atau salah, misi berikutnya langsung terbuka dan soal yang sudah dijawab tidak muncul lagi. Jarak antarmisi menyesuaikan waktu ujian: makin longgar waktunya, makin jauh perjalanannya antarwilayah. Kendaraan bebas diganti kapan saja di tanah, dan siswa boleh turun untuk berjalan kaki atau memakai jetpack. Siswa yang tertinggal waktunya ditawari drone pengantar supaya semua soal tetap sempat dikerjakan.',
    penilaian: `${KET} Tiap misi benar ${UPAH.benar} Uang Kota, belum tepat ${UPAH.salah}.`,
    caraKelompok: 'Game ini selalu individu: tidak ada tim, dan setiap siswa menjawab semua soalnya sendiri.',
  },
  tempat: (o, meta) => {
    if (o.x === undefined) return null;
    const z = zonaDi(o.x, o.z);
    return meta.status === 'lobi' ? { nama: 'Pemanasan', warna: '#8fa0d8' } : { nama: `${z.pendek} · ${KENDARAAN[o.kd]?.nama.split(' ')[0]}`, warna: z.warna };
  },
  peta: { judul: 'Posisi siswa', label: 'Peta kota dan posisi siswa', gambar: (kanvas, siswa) => {
    const t = Math.round(kanvas.width * BANDING);
    if (kanvas.height !== t) kanvas.height = t;
    petaPenuh(kanvas.getContext('2d'), kanvas.width, { orang: siswa.filter((s) => s.x !== undefined) });
  } },
  async podium(kanvas) {
    const [{ Dunia }, { juaraKota, pasangPodium }] = await Promise.all([import('../dunia/dunia.js'), import('../dunia/podium.js')]);
    const dunia = new Dunia(kanvas, 'sedang');
    await dunia.siapkan({ x: 0, z: 90 });
    let jalan;
    let lalu = performance.now();
    return {
      susun(baris) {
        jalan?.buang();
        jalan = pasangPodium(dunia, juaraKota(baris), (b) => b.karakter);
        dunia.renderer.setAnimationLoop((n) => {
          const dt = Math.max(0, Math.min(0.1, (n - lalu) / 1000));
          lalu = n;
          jalan(dt, dunia.kamera);
          dunia.gambar(dt, jalan.fokus, 200);
        });
      },
      berhenti() {
        dunia.renderer.setAnimationLoop(null);
        dunia.buang();
      },
    };
  },
});
