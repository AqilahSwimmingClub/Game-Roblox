/** Waktu habis saat soal sedang terbuka: soal ditutup, kart berhenti, podium tampil sendiri, soal yang belum dijawab dihitung salah. */
import { akhiri, cek, fase, halaman, jawab, keKotak, masuk, siapkanSoal } from './alat.mjs';

const g = await halaman('guru', { width: 1100, height: 760 });
await siapkanSoal(g, 8);
await g.getByRole('button', { name: 'Buat sesi' }).click();
const s = await masuk(await g.getAttribute('.undang a', 'href'), 'Eko', 7, 9);
await g.getByRole('button', { name: 'Mulai permainan' }).click();
await fase(s, 'balap');
await s.bringToFront();
await keKotak(s);
await jawab(s, 'B');
await s.evaluate(() => { const m = __racing.main; m.balap.loncat(m.balap.L.panjang * 2 + 30); });
await keKotak(s);
await s.evaluate(async () => { const { sesi } = __racing.main; await sesi.toko.perbarui({ [`${sesi.akar}/meta/berakhir`]: sesi.sekarang() + 4000 }); }); // Mode Demo: jam dipercepat
await s.waitForSelector('.kuis', { state: 'detached' });
cek('waktu habis menutup soal yang terbuka', true);
cek('podium tampil sendiri', await s.waitForSelector('.akhir', { timeout: 25_000 }).then(() => true, () => false));
cek('soal yang belum dijawab dihitung salah: 1 dari 8 = 12,5', /Nilai ujian 12,5 · 1 benar dari 8/.test(await s.textContent('#nilai-akhir')), await s.textContent('#nilai-akhir'));
await akhiri();
