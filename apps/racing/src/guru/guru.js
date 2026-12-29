/** Halaman guru Djawas Racing. Alurnya dipakai bersama dengan Ekspedisi Pulau; di sini hanya yang khas balapan. */
import { mulaiGuru } from '../../../ekspedisi/src/guru/inti.js';
import './gaya.css';
import { NAMA } from '../atur.js';
import { ATURAN_BALAP, PUTARAN } from '../data/aturan.js';
import { KelasSimulasi, lintasanCup } from '../data/bot.js';
import { pembalapPeserta } from '../data/pembalap.js';
import { bacaKart } from '../data/pos.js';
import { SOAL_CONTOH } from '../data/contoh.js';
import { KET, rekap } from '../data/rekap.js';
import { CUP, arenaCup, cupDari } from '../dunia/arena.js';
import { gambarLintasan } from '../dunia/peta.js';

/** Empat lintasan Cup ini berdampingan, dengan semua kart yang sedang melaju. */
function gambarCup(kanvas, siswa, _, meta) {
  const g = kanvas.getContext('2d');
  const u = kanvas.width / 2;
  const cup = cupDari(meta.cup);
  for (let i = 0; i < 4; i++) {
    g.save();
    g.translate((i % 2) * u, Math.floor(i / 2) * u);
    g.fillStyle = i === 0 || i === 3 ? '#14204f' : '#1a2860';
    g.fillRect(0, 0, u, u);
    const di = siswa.filter((s) => s.a === i);
    gambarLintasan(g, lintasanCup(cup.id, i), u, di.map((s) => ({ d: s.d, warna: s.warna, r: 9 })), { tepi: 62, tebal: 12, pinggir: 'rgba(0,0,0,.4)', jalan: '#dfe6fb' });
    g.fillStyle = '#fff';
    g.font = '700 21px "Plus Jakarta Sans", sans-serif';
    g.fillText(`${i + 1}. ${arenaCup(cup.id, i).nama}`, 16, 32);
    g.textAlign = 'right';
    g.fillStyle = '#ffd23c';
    g.fillText(`${di.length}`, u - 16, 32);
    g.restore();
  }
}

mulaiGuru({
  nama: NAMA,
  alamat: '/racing',
  juara: 'JUARA DJAWAS RACING',
  KelasSimulasi,
  letakMisi: () => [],
  tanpaUlang: true,
  soal: { contoh: { nama: 'Contoh: 30 soal kelas 5-6', soal: SOAL_CONTOH }, ket: 'Satu soal muncul dari satu kotak tanda tanya di lintasan.' },
  cup: CUP.map((c) => ({ id: c.id, nama: `${c.nama}: ${c.arena.map((_, i) => arenaCup(c.id, i).nama).join(', ')}` })),
  aturan: ATURAN_BALAP,
  bacaPos: (t) => {
    const o = bacaKart(t);
    return o && { ...o, karakter: o.k };
  },
  rupa: pembalapPeserta,
  rekap,
  teks: {
    misi: 'Soal akan muncul dari kotak tanda tanya di lintasan.',
    kelompok: 'Mode Cup (poin anggota dijumlahkan untuk tim)',
    cara: `Satu Cup berisi 4 arena, tiap arena ${PUTARAN} putaran. Menabrak kotak tanda tanya memunculkan satu soal: jawaban benar mendapat poin dan satu item, jawaban salah tidak mendapat apa-apa tetapi kart langsung melaju lagi. Urutan soal diacak berbeda untuk tiap siswa, dibagi rata ke 4 arena, dan soal yang sudah dijawab tidak muncul lagi. Setiap siswa balapan menurut kecepatannya sendiri, jadi tidak perlu saling menunggu.`,
    penilaian: KET,
    caraKelompok: 'Mode Cup: setiap anggota balapan di HP-nya sendiri dan menjawab soalnya sendiri. Semua poin kuis dan bonus finis dijumlahkan menjadi skor tim, dan tiga tim teratas naik podium bersama. Supaya adil, usahakan jumlah anggota tiap tim sama. Individu: pakai ini untuk ulangan. Siswa yang finis sebelum semua soal terjawab otomatis masuk Babak Ekstra untuk menjawab sisanya.',
  },
  tempat: (o, meta) => (o.a === undefined ? null : o.fin[3] ? { nama: 'Selesai', warna: '#6dff9c' } : meta.status === 'lobi' ? { nama: 'Pemanasan', warna: '#8fa0d8' } : { nama: `Arena ${o.a + 1} · Lap ${Math.min(PUTARAN, Math.max(1, Math.floor(o.d / lintasanCup(meta.cup, o.a).panjang) + 1))}`, warna: cupDari(meta.cup).warna }),
  peta: { judul: 'Posisi di lintasan', label: 'Peta empat lintasan dan posisi siswa', gambar: gambarCup },
  async podium(kanvas, meta) {
    const [{ Sirkuit }, { juaraBalap, pasangPodium }] = await Promise.all([import('../dunia/sirkuit.js'), import('../dunia/podium.js')]);
    const sirkuit = new Sirkuit(kanvas, 'sedang');
    await sirkuit.muat(arenaCup(meta.cup, 0).id);
    let jalan;
    let lalu = performance.now();
    return {
      susun(baris, tim) {
        jalan?.buang();
        jalan = pasangPodium(sirkuit, juaraBalap(baris, tim), (b) => b.karakter);
        sirkuit.renderer.setAnimationLoop((n) => {
          const dt = Math.max(0, Math.min(0.1, (n - lalu) / 1000));
          lalu = n;
          jalan(dt, sirkuit.kamera);
          sirkuit.gambar(dt, jalan.fokus);
        });
      },
      berhenti() {
        sirkuit.renderer.setAnimationLoop(null);
        sirkuit.buang();
      },
    };
  },
});
