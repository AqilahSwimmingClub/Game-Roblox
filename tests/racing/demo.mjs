/** Ujian individu: satu siswa balapan 4 arena bersama 32 siswa simulasi, kuis, jeda, muat ulang, Babak Ekstra, rekap guru, podium. */
import fs from 'node:fs';
import { akhiri, cek, fase, finis, foto, halaman, jawab, keKotak, masuk, siapkanSoal } from './alat.mjs';

const g = await halaman('guru', { width: 1180, height: 820 });
await siapkanSoal(g, 6);
await g.selectOption('[data-field=mode]', 'individu');
await g.selectOption('[data-field=cup]', 'climate');
await g.fill('[data-field=durasi]', '15');
await foto(g, 'guru-1-sesi');
await g.getByRole('button', { name: 'Buat sesi' }).click();
const alamat = await g.getAttribute('.undang a', 'href');
cek('tautan siswa menuju /racing/', new URL(alamat, 'http://x').pathname === '/racing/', alamat);
const s = await masuk(alamat, 'Sinta Dewi', 33, 12);
cek('pemanasan sambil menunggu guru', /Menunggu guru/.test(await s.textContent('.petunjuk')) && (await s.textContent('#arena')) === 'PEMANASAN');
await g.getByRole('button', { name: 'Tambah 32 siswa simulasi' }).click();
await g.waitForFunction(() => document.querySelector('#jumlah').textContent.startsWith('33'));
await g.getByRole('button', { name: 'Mulai permainan' }).click();
await fase(s, 'balap');
cek('HUD arena, putaran, soal', (await s.textContent('#arena')) === 'ARENA 1/4 • LAP 1/3' && (await s.waitForFunction(() => document.querySelector('#soal').textContent === '0/6').then(() => true, () => false)));
const v = () => s.evaluate(() => __racing.main.balap.k.v);
await s.waitForTimeout(2500);
cek('kart melaju sendiri (gas otomatis)', (await v()) > 10, await v());
await foto(s, 'siswa-1-balap');

// jeda: kart berhenti di tempat
await g.getByRole('button', { name: 'Jeda' }).click();
await s.waitForSelector('.jeda');
const d0 = await s.evaluate(() => __racing.main.balap.k.d);
await s.waitForTimeout(800);
cek('jeda menghentikan kart', Math.abs((await s.evaluate(() => __racing.main.balap.k.d)) - d0) < 0.5);
await g.getByRole('button', { name: 'Lanjutkan' }).click();
await s.waitForSelector('.jeda', { state: 'detached' });

// kuis
await keKotak(s);
await foto(s, 'siswa-2-kuis');
await jawab(s, 'B');
cek('benar: poin soal × 10 dan satu item', (await s.waitForFunction(() => document.querySelector('#skor').textContent === '100').then(() => true, () => false)) && !!(await s.getAttribute('#item', 'data-item')), await s.textContent('#skor'));
await s.evaluate(() => { const m = __racing.main; m.item = ['nitro']; m.balap.k.turbo = 0; });
await s.keyboard.press('KeyE');
const nitro = await s.evaluate(() => ({ t: __racing.main.balap.k.turbo, item: __racing.main.item.length }));
cek('Nitro terpakai', nitro.t > 1 && nitro.item === 0, nitro);
await s.evaluate(() => { __racing.main.balap.pakai('perisai'); });
await foto(s, 'siswa-3-item');
// kotak berikutnya sebelum jatah arena bertambah tetap memberi item, tanpa soal
await s.evaluate(() => { const m = __racing.main; m.balap.loncat(m.balap.L.panjang * 2 + 30); });
await keKotak(s);
await jawab(s, 'A');
cek('salah: tanpa poin, tanpa item, kart langsung melaju', (await s.textContent('#skor')) === '100' && (await s.evaluate(() => __racing.main.item.length === 0 && __racing.main.balap.mode === 'main')));
cek('kunci ditampilkan setelah salah', /Jawaban yang benar: B/.test(await s.textContent('.kabar')), await s.textContent('.kabar'));

// arena 1 → 2, lalu muat ulang
await finis(s);
cek('bonus finis diumumkan', /FINIS KE-\d+!Bonus \+\d+ poin/.test(await s.textContent('.kabar')), await s.textContent('.kabar'));
await fase(s, 'balap');
cek('arena 2 dimuat', /ARENA 2\/4/.test(await s.textContent('#arena')));
await s.waitForTimeout(2500);
await s.reload();
await s.waitForFunction(() => window.__racing?.main?.fase === 'balap', null, { timeout: 40_000 });
const kembali = await s.evaluate(() => ({ a: __racing.main.balap.a, k: __racing.main.balap.pilihan, n: Object.keys(__racing.main.jawab).length, skor: +document.querySelector('#skor').textContent }));
cek('muat ulang: arena, pembalap, jawaban, dan poin kembali', kembali.a === 1 && kembali.k === 12 && kembali.n === 2 && kembali.skor > 100, kembali);
const memori = () => s.evaluate(() => { const m = __racing.mesin.sirkuit.renderer.info.memory; return [m.geometries, m.textures]; });
const ingatan = [];
for (let i = 1; i < 4; i++) {
  await s.waitForTimeout(600);
  ingatan.push(await memori());
  await foto(s, `siswa-4-arena${i + 1}`);
  await finis(s);
  if (i < 3) await fase(s, 'balap');
}
cek('arena lama dibuang dari memori', ingatan.every(([a, t]) => a < 420 && t < 110) && Math.abs(ingatan[2][0] - ingatan[0][0]) < 90, ingatan);

// Babak Ekstra: 4 soal sisanya
await fase(s, 'ekstra');
for (let i = 3; i <= 6; i++) {
  await s.waitForSelector('.kuis');
  if (i === 3) cek('Babak Ekstra melanjutkan soal yang belum terjawab', /Babak Ekstra · Soal 3 dari 6/.test(await s.textContent('.kuis')), await s.textContent('.kuis'));
  if (i === 3) await foto(s, 'siswa-5-ekstra');
  await jawab(s, i === 6 ? 'C' : 'B');
}
await s.waitForSelector('.usai');
const nilai = await s.textContent('#nilai-ujian');
cek('nilai ujian murni 4 dari 6 = 66,7', nilai === 'Nilai ujian 66,7', nilai);
await foto(s, 'siswa-6-usai');

// guru
await g.bringToFront();
const baris = () => g.locator('.rekap tbody tr', { hasText: 'Sinta Dewi' }).locator('td').allTextContents();
await g.waitForFunction(() => [...document.querySelectorAll('.rekap tbody tr')].some((r) => /Sinta Dewi.*6\/6/.test(r.textContent)));
const r = await baris();
cek('rekap: absen, nama, terjawab, benar, salah, nilai', r.slice(0, 6).join('|').replace(',', '.') === '33|Sinta Dewi|6/6|4|2|66.7' && +r[6] > 400 && +r[7] >= 1, r);
cek('rekap memuat 33 siswa', (await g.locator('.rekap tbody tr').count()) === 33);
const unduh = async (nama) => {
  const [d] = await Promise.all([g.waitForEvent('download'), g.getByRole('button', { name: nama }).click()]);
  return [d.suggestedFilename(), fs.readFileSync(await d.path())];
};
const [n1, csv] = await unduh('Unduh CSV');
cek('CSV berisi kolom rekap', n1.endsWith('.csv') && /Nilai Ujian \(0-100\)/.test(csv) && /Peringkat Balap/.test(csv) && /Sinta Dewi/.test(csv), String(csv).slice(0, 200));
const [n2, xlsx] = await unduh('Unduh Excel');
cek('Excel terunduh', n2.endsWith('.xlsx') && xlsx.subarray(0, 2).toString() === 'PK', n2);
await foto(g, 'guru-2-main');
await g.getByRole('button', { name: 'Akhiri sesi' }).click();
await g.getByRole('button', { name: 'Akhiri', exact: true }).click();
await g.waitForSelector('.podium-layar');
await g.waitForTimeout(3500);
await foto(g, 'guru-3-podium');
await s.bringToFront();
await s.waitForSelector('.akhir', { timeout: 25_000 });
cek('podium siswa dengan nilai dan peringkat', /ke-\d+ dari 33/.test(await s.textContent('.ringkas')) && /Nilai ujian 66,7/.test(await s.textContent('#nilai-akhir')), await s.textContent('.ringkas'));
await s.waitForTimeout(2000);
await foto(s, 'siswa-7-podium');
await akhiri();
