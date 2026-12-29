/** Satu kelas penuh dalam satu halaman browser: tiap siswa memakai sambungan Firebase sendiri dan kode permainan yang asli (Sesi, Wasit). Dibangun oleh empat-kelas.mjs. */
import { TokoFirebase } from '../../apps/ekspedisi/src/data/toko-firebase.js';
import { Sesi } from '../../apps/ekspedisi/src/data/sesi.js';
import { Wasit } from '../../apps/ekspedisi/src/data/wasit.js';
import { tulisPosisi } from '../../apps/ekspedisi/src/data/karakter.js';
import { tulisKart } from '../../apps/racing/src/data/pos.js';
import { ATURAN_BALAP } from '../../apps/racing/src/data/aturan.js';

const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
const persen = (a, p) => (a.length ? Math.round([...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))]) : null);

let ruang;
/** Guru membuat sesi, lalu n siswa masuk bergelombang dalam `sebar` ms. */
window.siapkan = async ({ config, game, n, soal, sebar }) => {
  const guru = new TokoFirebase(config, 'guru');
  await guru.siap();
  const balap = game === 'racing';
  const sesi = await Sesi.buat(guru, {
    judul: 'Uji beban', mode: 'individu', durasi: 10, ulang: false, cup: balap ? 'urban' : undefined,
    soal: Array.from({ length: soal }, (_, i) => ({ id: i + 1, tipe: 'pg', teks: `${game} soal ${i + 1}: berapakah hasil dari ${i} ditambah satu pada kelas ini?`, opsi: ['satu', 'dua', 'tiga', 'empat'], kunci: 'ABCD'[(i + game.length) % 4], pembahasan: 'Pembahasan singkat.', poin: 10 })),
  });
  const isiSoal = await guru.baca(`${sesi.akar}/soal`);
  const papan = { baris: [] };
  const wasit = new Wasit(sesi, isiSoal, (b) => (papan.baris = b), null, balap ? ATURAN_BALAP : null);
  ruang = { sesi, wasit, papan, balap, soal, siswa: [], gagal: [], masukMs: [], posisiMs: [], jawabMs: [], salahTempat: 0, galatJawab: [], putus: 0, kirimAt: new Map() };
  await Promise.all(Array.from({ length: n }, async (_, i) => {
    await tunggu((i / n) * sebar);
    const t = performance.now();
    try {
      const toko = new TokoFirebase(config, `s${i}`);
      await toko.siap();
      const s = new Sesi(toko, sesi.kode);
      await s.gabung({ nama: `${game} ${i + 1}`, absen: i + 1 });
      const x = { s, i, benar: 0, dijawab: 0, lihat: {}, papan: [] };
      let pernah = false;
      toko.pantauSambungan((ya) => (ya ? (pernah = true) : pernah && !ruang.selesai && ruang.putus++));
      s.pantau('meta', (m) => (x.meta = m));
      s.pantau('peserta', (v) => (x.peserta = v ?? {}));
      s.pantau('hadir', (v) => ((x.hadir = v ?? {}), s.jagaHadir(v)));
      s.pantau('papan', (v) => (x.papan = v ?? []));
      s.pantau(`jawab/${s.uid}`, () => {});
      s.pantau('pos', (v) => {
        const kini = performance.now();
        for (const [uid, teks] of Object.entries(v ?? {})) {
          if (uid === s.uid || x.lihat[uid] === teks) continue;
          x.lihat[uid] = teks;
          const at = ruang.kirimAt.get(`${uid}|${teks}`);
          if (at) ruang.posisiMs.push(kini - at);
        }
      });
      ruang.siswa.push(x);
      ruang.masukMs.push(performance.now() - t);
    } catch (e) {
      ruang.gagal.push(`${i + 1}: ${e.message}`);
    }
  }));
  return { kode: sesi.kode, masuk: ruang.siswa.length, gagal: ruang.gagal, masukP95: persen(ruang.masukMs, 0.95) };
};
/** Semua siswa bergerak sekali per detik dan menjawab semua soal secara acak selama `detik`. */
window.mainkan = async ({ detik }) => {
  const r = ruang;
  await r.sesi.mulai({ durasi: 10 });
  const mulai = performance.now();
  window.__sambung.diterimaAwal = window.__sambung.diterima;
  await Promise.all(r.siswa.map(async (x) => {
    await tunggu(500 + Math.random() * 1000);
    const { s } = x;
    const isi = await s.toko.baca(`${s.akar}/soal`);
    x.asing = Object.values(isi).filter((q) => !q.teks.startsWith(x.peserta[s.uid].nama.split(' ')[0])).length;
    const jadwal = Array.from({ length: r.soal }, (_, k) => ((k + 0.2 + Math.random() * 0.7) / r.soal) * (detik - 12) * 1000);
    let [d, k, kerja] = [0, 0, Promise.resolve()];
    while (performance.now() - mulai < detik * 1000) {
      d += 24 + Math.random() * 4;
      const teks = r.balap ? tulisKart({ a: 0, d, l: Math.random() * 6 - 3, v: 26, k: x.i % 20, s: 'n' }) : tulisPosisi({ x: (d % 300) - 150, z: Math.random() * 200, arah: Math.random() * 6, gerak: 'j', karakter: x.i });
      const kunci = `${s.uid}|${teks}`;
      r.kirimAt.set(kunci, performance.now());
      setTimeout(() => r.kirimAt.delete(kunci), 30_000);
      void s.toko.tulis(`${s.akar}/pos/${s.uid}`, teks).catch(() => {});
      if (k < r.soal && performance.now() - mulai > jadwal[k]) {
        const id = `q${++k}`;
        kerja = kerja.then(async () => {
          const t = performance.now();
          try {
            const h = await s.jawab(id, 'ABCD'[Math.floor(Math.random() * 4)], false);
            r.jawabMs.push(performance.now() - t);
            x.dijawab++;
            if (h.benar) x.benar++;
          } catch (e) {
            r.galatJawab.push(`${x.i + 1} ${id}: ${e.message}`);
          }
        });
      }
      await tunggu(1000);
    }
    await kerja;
  }));
  const lama = (performance.now() - mulai) / 1000;
  await tunggu(5000);
  const diPapan = Object.fromEntries(r.papan.baris.map((b) => [b.uid, b.benar]));
  const selisih = r.siswa.filter((x) => diPapan[x.s.uid] !== x.benar).length;
  const hadir = Object.keys(r.siswa[0]?.hadir ?? {}).length;
  const papanHp = r.siswa.filter((x) => x.papan.length === r.siswa.length).length;
  await r.wasit.akhiri();
  await tunggu(3000);
  const selesai = r.siswa.filter((x) => x.meta?.status === 'selesai').length;
  r.selesai = true;
  return {
    detik: Math.round(lama), siswa: r.siswa.length, hadir, papanLengkapDiHp: papanHp, putus: r.putus,
    jawaban: r.siswa.reduce((a, x) => a + x.dijawab, 0), galatJawab: r.galatJawab.slice(0, 5), nilaiSalah: selisih, soalKelasLain: r.siswa.reduce((a, x) => a + x.asing, 0), menerimaAkhir: selesai,
    posisiMs: { n: r.posisiMs.length, p50: persen(r.posisiMs, 0.5), p95: persen(r.posisiMs, 0.95) }, jawabMs: { p50: persen(r.jawabMs, 0.5), p95: persen(r.jawabMs, 0.95) },
    kbPerDetik: Math.round((window.__sambung.diterima - window.__sambung.diterimaAwal) / 1024 / lama), sambungan: window.__sambung.buka,
  };
};
/** Hapus sesi uji dan semua akun tanpa nama yang dibuatnya. */
window.bersihkan = async () => {
  await ruang.wasit.henti?.();
  await ruang.sesi.hapus();
  const semua = [ruang.sesi.toko, ...ruang.siswa.map((x) => x.s.toko)];
  return (await Promise.allSettled(semua.map((t) => t.auth.currentUser.delete()))).filter((x) => x.status === 'fulfilled').length;
};
