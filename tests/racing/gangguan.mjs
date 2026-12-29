/**
 * Gangguan yang biasa terjadi di kelas, dengan browser terpisah dan Firebase (emulator, lihat tests/ekspedisi/firebase.mjs):
 * NYATA=1: pakai firebase-config.js yang terpasang (proyek sungguhan) alih-alih emulator; datanya dihapus di akhir.
 * ganti HP di tengah balapan, sinyal putus saat menjawab, tablet guru dimuat ulang, memori grafis habis, setir ditekan sembarangan.
 */
import { b, cek } from './alat.mjs';
const BASE = process.env.BASE ?? 'http://localhost:4182/racing/';
const KONFIG = `window.EKSPEDISI_FIREBASE=${JSON.stringify({ apiKey: 'demo', projectId: 'demo-ekspedisi', databaseURL: 'http://127.0.0.1:9000?ns=demo-ekspedisi-default-rtdb', emulator: { host: '127.0.0.1', auth: 9099, database: 9000 } })}`;
const galat = [];
const buka = async (nama, width, height) => {
  const c = await b.newContext({ viewport: { width, height }, hasTouch: true });
  c.setDefaultTimeout(25_000);
  if (!process.env.NYATA) await c.route('**/firebase-config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: KONFIG }));
  const p = await c.newPage();
  p.on('pageerror', (e) => galat.push(`${nama}: ${e.message}`));
  return p;
};
const jadi = (p, f, x, timeout = 20_000) => p.waitForFunction(f, x, { timeout }).then(() => true, () => false);
const g = await buka('guru', 1100, 760);
await g.goto(`${BASE}guru.html?mandiri#soal`);
await g.getByRole('button', { name: /Pakai \d+ soal contoh/ }).click();
await g.getByRole('button', { name: 'Mainkan' }).click();
await g.selectOption('[data-field=cup]', 'urban');
await g.getByRole('button', { name: 'Buat sesi' }).click();
const kode = (await g.textContent('#kode')).trim();
const isi = async (s, nama, absen) => {
  await s.goto(`${BASE}?kode=${kode}&uji&grafis=rendah`);
  await s.fill('#nama', nama);
  await s.fill('#absen', String(absen));
  await s.getByRole('button', { name: 'MASUK', exact: true }).click();
};
const masuk = async (s, nama, absen) => {
  await isi(s, nama, absen);
  await s.locator(`[data-pembalap="${absen}"]`).click({ timeout: 40_000 });
  await s.getByRole('button', { name: 'BALAPAN', exact: true }).click();
  await jadi(s, () => !!window.__racing?.main?.meta);
};
const siap = (s) => jadi(s, () => window.__racing?.main?.fase === 'balap' && !!window.__racing.main.antrean, null, 45_000);
const jawab = (s, q, h) => s.evaluate(([q, h]) => __racing.main.sesi.jawab(q, h, false).then((r) => r.benar), [q, h]);
const skorGuru = (nama, n) => jadi(g, ([a, b]) => [...document.querySelectorAll('#peringkat li')].some((l) => l.textContent.includes(a) && l.querySelector('.nilai')?.textContent === String(b)), [nama, n]);

let ani = await buka('Ani', 740, 360);
const budi = await buka('Budi', 740, 360);
await Promise.all([masuk(ani, 'Ani', 1), masuk(budi, 'Budi', 2)]);
await g.waitForFunction(() => document.querySelector('#jumlah').textContent.startsWith('2 siswa'));
await g.getByRole('button', { name: 'Mulai permainan' }).click();
await Promise.all([ani, budi].map(siap));
const { SOAL_CONTOH } = await import('../../apps/racing/src/data/contoh.js');
const K = Object.fromEntries(SOAL_CONTOH.map((s, i) => [`q${i + 1}`, s.kunci]));
const poin = await ani.evaluate(() => __racing.main.poin);
const [p1, p2] = [poin.q1 * 10, poin.q2 * 10];
cek('Ani menjawab benar', await jawab(ani, 'q1', K.q1));
await skorGuru('Ani', p1);
cek('jawaban kedua untuk soal yang sama tidak mengubah hasil', (await jawab(ani, 'q1', K.q1 === 'A' ? 'B' : 'A').catch(() => 'ditolak')) !== undefined && (await skorGuru('Ani', p1)));

// ---------- ganti HP di tengah balapan ----------
await ani.evaluate(() => { const b = __racing.main.balap; b.loncat(b.total - 12, { v: 26 }); });
cek('bonus finis arena 1', await skorGuru('Ani', p1 + 100));
await ani.context().close();
ani = await buka('Ani HP baru', 740, 360);
await isi(ani, 'Ani', 1);
cek('ganti HP: ditolak dulu dengan petunjuk', await jadi(ani, () => /menekan "Lepas"/.test(document.querySelector('.galat')?.textContent)));
await g.locator('#peringkat li', { hasText: 'Ani' }).getByRole('button', { name: 'Lepas' }).click();
await g.locator('.modal').getByRole('button', { name: 'Lepas', exact: true }).click();
await jadi(g, () => /dilepas, jawabannya disimpan/.test(document.querySelector('#peringkat').textContent));
await masuk(ani, 'Ani', 1);
await siap(ani);
const pulih = await ani.evaluate(() => ({ a: __racing.main.balap.a, skor: __racing.main.nilai.skor, sudah: !!__racing.main.jawab.q1 }));
cek('ganti HP: lanjut di arena 2 dengan poin dan jawaban utuh', pulih.a === 1 && pulih.skor === p1 + 100 && pulih.sudah, pulih);

// ---------- sinyal ----------
await budi.context().setOffline(true);
const tertunda = jawab(budi, 'q2', K.q2).catch((e) => e.message);
await budi.waitForTimeout(1500);
const jalan = await budi.evaluate(async () => { const a = __racing.main.balap.k.d; await new Promise((r) => setTimeout(r, 1000)); return __racing.main.kuis ? 1 : __racing.main.balap.k.d - a; });
await budi.context().setOffline(false);
const hasil = await tertunda;
cek('sinyal putus: kart tetap berjalan', jalan > 0, jalan);
cek('sinyal putus saat menjawab: tetap tercatat setelah tersambung', await skorGuru('Budi', p2), hasil);
await g.reload();
cek('tablet guru dimuat ulang: papan pulih dengan bonus', (await skorGuru('Ani', p1 + 100)) && (await skorGuru('Budi', p2)));

// ---------- memori grafis habis ----------
await ani.evaluate(() => ((__racing.main.tandaLama = true), document.querySelector('#kanvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()));
cek('memori grafis habis: masuk lagi sendiri, arena dan poin utuh', await jadi(ani, (n) => window.__racing?.main && !window.__racing.main.tandaLama && window.__racing.main.balap.a === 1 && window.__racing.main.nilai?.skor === n, p1 + 100, 40_000));

// ---------- setir sembarangan ----------
await siap(budi);
const buruk = await budi.evaluate(async () => {
  const { main, mesin } = __racing;
  const r = Math.random;
  const b = main.balap;
  main.antrean = [];
  main.kuis?.tutup();
  for (const t = performance.now(); performance.now() - t < 9000; ) {
    main.kendali.sentuh = Math.floor(r() * 3) - 1;
    r() < 0.5 ? main.kendali.tekan.add('drift') : main.kendali.tekan.delete('drift');
    if (r() < 0.3) for (const i of ['nitro', 'topeng', 'perisai', 'jeli']) b.pakai(i);
    if (r() < 0.1) b.loncat(b.k.d + r() * 300);
    await new Promise((k) => setTimeout(k, 90));
    const o = b.saya.obj.position;
    const c = mesin.sirkuit.kamera.position;
    if (![b.k.d, b.k.l, b.k.h, b.k.v, o.x, o.y, o.z, c.x, c.y, c.z].every(Number.isFinite) || Math.abs(b.k.l) > 22 || b.k.h > 30 || b.k.v > 70) return [b.k, o, c];
    if (main.fase !== 'balap') break;
  }
  return null;
});
cek('setir dan item sembarangan: kart tetap di lintasan', !buruk, buruk);
await g.getByRole('button', { name: 'Akhiri sesi' }).click();
await g.getByRole('button', { name: 'Akhiri', exact: true }).click();
cek('podium tampil di semua HP', (await Promise.all([ani, budi].map((s) => s.waitForSelector('.akhir', { timeout: 40_000 }).then(() => true, () => false)))).every(Boolean));
cek('nilai akhir murni dari jawaban', /Nilai ujian 3,3 · 1 benar dari 30/.test(await ani.textContent('#nilai-akhir')), await ani.textContent('#nilai-akhir'));
cek('tanpa galat JavaScript', !galat.length, galat);
if (process.env.NYATA) {
  console.log('kode', kode, await g.evaluate(() => EKSPEDISI_FIREBASE.projectId));
  await g.getByRole('button', { name: 'Tutup' }).click();
  await g.getByRole('button', { name: 'Sesi baru' }).click();
  await g.waitForTimeout(2500);
}
await b.close();
