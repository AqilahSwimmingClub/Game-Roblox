/** Mode Cup: dua HP satu tim dan satu lawan. Soal masing-masing, poin dijumlahkan, kabar tim, roket dan perisai antar-HP, podium tim. */
import { akhiri, cek, fase, finis, foto, halaman, jawab, keKotak, masuk, siapkanSoal } from './alat.mjs';

const g = await halaman('guru', { width: 1180, height: 820 });
await siapkanSoal(g, 4);
await g.selectOption('[data-field=mode]', 'kelompok');
await g.selectOption('[data-field=cup]', 'nature');
await foto(g, 'tim-1-sesi');
await g.getByRole('button', { name: 'Buat sesi' }).click();
const alamat = await g.getAttribute('.undang a', 'href');
const a = await masuk(alamat, 'Budi', 3, 2, { tim: 'Tim Merah' });
const c = await masuk(alamat, 'Citra', 4, 7, { tim: 'Tim Merah' });
const d = await masuk(alamat, 'Dodi', 5, 16, { tim: 'Tim Biru' });
cek('nama tim di HUD', /Tim Merah/.test(await a.textContent('.data-saya')));
await g.getByRole('button', { name: 'Mulai permainan' }).click();
// Dodi hanya menjadi sasaran: kotak di jalannya tidak membuka soal, karena selama kuis kart kebal
await d.waitForFunction(() => __racing.main.antrean);
await d.evaluate(() => { __racing.main.antrean = []; });
await Promise.all([a, c, d].map((s) => fase(s, 'balap')));
await a.bringToFront();
await keKotak(a);
await jawab(a, 'B');
await c.bringToFront();
cek('kabar sumbangan di HP teman', await c.waitForFunction(() => /Budi baru menyumbang \+100 untuk Tim Merah!/.test(document.querySelector('.kabar-tim').textContent)).then(() => true, () => false), await c.textContent('.kabar-tim'));
await keKotak(c);
cek('soal tidak berbagi: Citra tetap mendapat soal pertamanya', /Soal 1 dari 4/.test(await c.textContent('.kuis')), await c.textContent('.kuis'));
await jawab(c, 'B');
cek('skor tim dijumlahkan', await c.waitForFunction(() => document.querySelector('#skor-tim').textContent === '200').then(() => true, () => false), await c.textContent('#skor-tim'));

// ---------- roket: Budi menembak Dodi ----------
const atur = (s, x, l) => s.evaluate(([x, l]) => { const b = __racing.main.balap; b.k = { ...b.k, d: x, l, h: 0, kena: 0, turbo: 0 }; Object.assign(b.efek, { aman: 0, perisai: 0, topeng: 0 }); b.kirimLagi = true; }, [x, l]);
const tembak = async (perisai) => {
  await c.bringToFront();
  await atur(c, 60, 6); // teman setim di depan tidak ikut disasar
  await d.bringToFront();
  await atur(d, 90, 0);
  if (perisai) await d.evaluate(() => __racing.main.balap.pakai('perisai'));
  await d.waitForTimeout(400);
  await a.bringToFront();
  await atur(a, 40, 0);
  await a.waitForFunction(() => { const b = __racing.main.balap; return b.sasaran()?.nama === 'Dodi'; });
  await a.evaluate(() => { __racing.main.item = ['roket']; });
  await a.keyboard.press('KeyE');
  await a.waitForTimeout(300);
  await foto(a, `tim-roket-${perisai ? 'perisai' : 'kena'}`);
  await d.bringToFront();
  return d.waitForFunction((x) => new RegExp(x).test(document.querySelector('.kabar').textContent), perisai ? 'TERTAHAN PERISAI' : 'Kena roket').then(() => true, () => false);
};
cek('roket mengenai lawan di HP-nya', await tembak(false), await d.textContent('.kabar'));
await d.waitForFunction(() => __racing.main.balap.k.kena <= 0);
cek('perisai menahan roket', await tembak(true), await d.textContent('.kabar'));
// ---------- jeli ----------
await atur(d, 500, 0); // jauh dari jeli sampai gilirannya
await a.bringToFront();
await a.evaluate(() => { const m = __racing.main; m.balap.k.d = 150; m.balap.k.l = 0; m.item = ['jeli']; });
await a.keyboard.press('KeyE');
await a.waitForTimeout(700);
await c.bringToFront();
const teman = await c.evaluate(async () => { const b = __racing.main.balap; Object.assign(b.k, { d: 135, l: 0, v: 26 }); b.efek.aman = 0; for (const t = performance.now(); performance.now() - t < 6000 && b.k.d < 155; ) await new Promise(requestAnimationFrame); return [b.jeli.length, b.k.kena]; });
cek('jeli tidak menjebak teman setim', teman[1] === 0, teman);
await d.bringToFront();
await d.waitForFunction(() => __racing.main.balap.jeli.length > 0);
const lawan = await d.evaluate(async () => { const b = __racing.main.balap; b.efek.aman = b.efek.perisai = b.efek.topeng = 0; const j = b.jeli[0]; Object.assign(b.k, { d: j.d - 14, l: j.l, v: 26, h: 0, kena: 0 }); for (const t = performance.now(); performance.now() - t < 6000 && !b.k.kena; ) await new Promise(requestAnimationFrame); return b.k.kena; });
cek('jeli menjebak lawan', lawan > 0, lawan);

// ---------- podium tim ----------
await a.bringToFront();
await finis(a);
await g.bringToFront();
await g.waitForFunction(() => /Tim Merah/.test(document.querySelector('#peringkat li').textContent) && /300/.test(document.querySelector('#peringkat li').textContent));
cek('papan guru: tim teratas = jumlah anggota (100 + 100 + bonus 100)', true);
cek('rekap memakai nilai masing-masing', /Budi.*25/.test(await g.locator('.rekap tbody tr', { hasText: 'Budi' }).textContent()));
await foto(g, 'tim-2-guru');
await g.getByRole('button', { name: 'Akhiri sesi' }).click();
await g.getByRole('button', { name: 'Akhiri', exact: true }).click();
await g.waitForSelector('.podium-layar');
await g.waitForTimeout(3000);
await foto(g, 'tim-3-podium-guru');
await a.bringToFront();
await a.waitForSelector('.akhir', { timeout: 25_000 });
await a.waitForTimeout(2500);
await foto(a, 'tim-4-podium');
cek('Tim Merah juara 1, sumbangan sendiri tampil', /Tim Merah/.test(await a.textContent('.j1')) && /Sumbanganmu 200 poin · 1 benar dari 4/.test(await a.textContent('#nilai-akhir')), await a.textContent('.akhir'));
await akhiri();
