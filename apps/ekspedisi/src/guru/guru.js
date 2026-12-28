/** Halaman guru Ekspedisi Pulau. Alurnya di inti.js; di sini hanya yang khas pulau. */
import { KelasSimulasi } from '../data/bot.js';
import { letakMisi, tinggiTanah } from '../dunia/pulau.js';
import { gambarPeta } from '../dunia/peta.js';
import { mulaiGuru } from './inti.js';

mulaiGuru({
  nama: 'Ekspedisi Pulau',
  alamat: '/ekspedisi',
  juara: 'JUARA EKSPEDISI',
  KelasSimulasi,
  letakMisi,
  teks: { misi: 'Setiap soal akan menjadi satu titik misi di pulau.', streak: 'lari cepat 12 detik' },
  peta: {
    judul: 'Peta pulau',
    label: 'Peta pulau dan posisi siswa',
    gambar: (kanvas, siswa, misi) => gambarPeta(kanvas, { z: 58, radius: 218, titik: [...misi.map((m) => ({ x: m.x, z: m.z, warna: '#ffb700', r: 11, bentuk: 'bintang' })), ...siswa.map((s) => ({ ...s, r: 9 }))] }),
  },
  async podium(kanvas) {
    const [{ Dunia }, { Rombongan }, { juaraDari, pasangPodium }] = await Promise.all([import('../dunia/dunia.js'), import('../dunia/penjelajah.js'), import('../dunia/podium3d.js')]);
    const dunia = new Dunia(kanvas, 'sedang');
    const r = new Rombongan(dunia);
    let kamera;
    let lalu = performance.now();
    return {
      susun(baris, tim) {
        kamera?.buang();
        for (const b of baris) r.atur(b.uid, b);
        kamera = pasangPodium(dunia, r, juaraDari(baris, tim), { x: 0, z: 63, tinggi: tinggiTanah });
        dunia.renderer.setAnimationLoop((n) => {
          const dt = Math.min(0.1, (n - lalu) / 1000);
          lalu = n;
          kamera(dt, dunia.kamera);
          r.gambar(dt, dunia.kamera);
          dunia.gambar(dt, { x: 0, y: 2.4, z: 63 });
        });
      },
      berhenti() {
        dunia.renderer.setAnimationLoop(null);
        dunia.buang();
      },
    };
  },
});
