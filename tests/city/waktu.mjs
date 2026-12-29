/** Waktu habis saat soal terbuka: soal ditutup, podium tampil sendiri, soal yang belum dijawab bernilai 0. */
import { HP, catatGalat, harus, jawab, keTujuan, mulaiDemo, peramban } from './alat.mjs';

const b = await peramban();
const p = await (await b.newContext(HP)).newPage();
const galat = [];
catatGalat(p, galat);
await mulaiDemo(p, { zona: 'masa' });
await keTujuan(p);
await jawab(p, true);
const nilai = await p.evaluate(() => window.__kota.main.nilai.nilai);
await keTujuan(p);
await p.evaluate(async () => {
  const { sesi } = window.__kota.main;
  await sesi.toko.perbarui({ [`${sesi.akar}/meta/berakhir`]: sesi.sekarang() + 3000 }); // Mode Demo: jam dipercepat
});
await p.waitForSelector('.kuis', { state: 'detached', timeout: 20_000 });
harus(true, 'waktu habis menutup soal yang terbuka');
await p.waitForSelector('#nilai-akhir', { timeout: 40_000 });
harus((await p.textContent('#nilai-akhir')).startsWith(`Nilai ujian ${String(nilai).replace('.', ',')} · 1 benar dari 30`), `nilai tetap ${nilai}: soal yang belum dijawab 0`);
harus(galat.length === 0, `tanpa galat (${galat.slice(0, 3).join(' | ')})`);
await b.close();
