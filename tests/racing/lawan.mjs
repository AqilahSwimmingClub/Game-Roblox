/** Lawan di depan kamera tidak boleh berkedip atau menghilang saat 33 pembalap berdesakan (Grafis Rendah dan Sedang). */
import { akhiri, cek, fase, foto, halaman, masuk, siapkanSoal } from './alat.mjs';

const g = await halaman('guru', { width: 1100, height: 760 });
await siapkanSoal(g, 8);
await g.getByRole('button', { name: 'Buat sesi' }).click();
const s = await masuk(`${await g.getAttribute('.undang a', 'href')}${process.env.GRAFIS ? `&grafis=${process.env.GRAFIS}` : ''}`, 'Eko', 7, 9);
await g.getByRole('button', { name: 'Tambah 32 siswa simulasi' }).click();
await g.waitForFunction(() => document.querySelector('#jumlah').textContent.startsWith('33'));
await g.getByRole('button', { name: 'Mulai permainan' }).click();
await fase(s, 'balap');
await s.bringToFront();
const amati = (detik) =>
  s.evaluate(
    (lama) =>
      new Promise((beres) => {
        const b = __racing.main.balap;
        const S = __racing.mesin.sirkuit;
        const [lalu, hilang, mundur, segitiga] = [new Map(), [], [], []];
        const mulai = performance.now();
        let [bingkai, ramai] = [0, 0];
        const langkah = () => {
          bingkai++;
          b.efek.aman = 9;
          b.L.benda.kotak = []; // tanpa kuis: ikut di tengah rombongan
          const p = b.L.panjang;
          const depan = [...b.lawan.values()].filter((r) => r.o.a === b.a && !r.o.fin[b.a]);
          const urut = depan.map((r) => r.d).sort((x, y) => x - y);
          // tetap di belakang sepertiga rombongan
          if (bingkai % 90 === 1) b.loncat(urut[Math.floor(urut.length / 3)] ?? b.k.d, { v: 27, kena: 0 });
          let n = 0;
          for (const r of depan) {
            const j = ((((r.d - b.k.d) % p) + p * 1.5) % p) - p / 2;
            const ada = !!r.x?.obj.visible;
            if (j > 0 && j < 150) n++;
            const q = lalu.get(r.uid);
            if (q?.ada && !ada && j > 2 && j < 150 && q.j > 2) hilang.push([r.nama, Math.round(j)]);
            if (q && r.d < q.d - 0.5) mundur.push([r.nama, Math.round((r.d - q.d) * 10) / 10]);
            lalu.set(r.uid, { ada, j, d: r.d });
          }
          ramai = Math.max(ramai, n);
          segitiga.push(S.renderer.info.render.triangles);
          if (performance.now() - mulai < lama * 1000) return requestAnimationFrame(langkah);
          beres({ bingkai, ramai, hilang: hilang.length, contoh: hilang.slice(0, 6), mundur: mundur.length, cMundur: mundur.slice(0, 5), segitiga: Math.max(...segitiga), panggilan: S.renderer.info.render.calls });
        };
        langkah();
      }),
    detik,
  );
const r = await amati(25);
console.log('  ', JSON.stringify(r));
await foto(s, 'lawan');
// sinyal teman putus sebentar
const teman = await s.evaluate(async () => {
  const { main: m } = __racing;
  const [uid] = [...m.balap.lawan.keys()];
  const { toko, akar } = m.sesi;
  const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
  await toko.perbarui({ [`${akar}/hadir/${uid}`]: null });
  await tunggu(2500);
  const sebentar = m.balap.lawan.has(uid);
  await tunggu(8500);
  const lama = m.balap.lawan.has(uid);
  await toko.perbarui({ [`${akar}/hadir/${uid}`]: true });
  await tunggu(2500);
  return { sebentar, lama, kembali: m.balap.lawan.has(uid) };
});
cek('sinyal teman putus sebentar: kart-nya tetap ada; lebih dari 8 detik baru dilepas, lalu bisa kembali', teman.sebentar && !teman.lama && teman.kembali, teman);
cek('rombongan cukup ramai untuk diuji', r.ramai > 9, r.ramai);
cek('lawan di depan (≤ 150 m) tidak berkedip atau menghilang', r.hilang === 0, r);
if (!process.env.GRAFIS) cek('jumlah segitiga tetap ringan untuk HP', r.segitiga < 400_000, r.segitiga);
cek('lawan tidak meloncat mundur', r.mundur === 0, r);
await akhiri();
