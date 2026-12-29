/**
 * Gangguan yang biasa terjadi di kelas, dengan browser terpisah dan Firebase (emulator, lihat tests/ekspedisi/firebase.mjs):
 * NYATA=1: pakai firebase-config.js yang terpasang (proyek sungguhan) alih-alih emulator; datanya dihapus di akhir.
 * ganti HP di tengah permainan, sinyal putus saat menjawab, tablet guru dimuat ulang, memori grafis habis, tombol ditekan sembarangan.
 */
import { BASE, catatGalat, harus, peramban } from './alat.mjs';
import { SOAL_CONTOH } from '../../apps/city/src/data/contoh.js';

const KONFIG = `window.EKSPEDISI_FIREBASE=${JSON.stringify({ apiKey: 'demo', projectId: 'demo-ekspedisi', databaseURL: 'http://127.0.0.1:9000?ns=demo-ekspedisi-default-rtdb', emulator: { host: '127.0.0.1', auth: 9099, database: 9000 } })}`;
const b = await peramban();
const galat = [];
const buka = async (width, height) => {
  const c = await b.newContext({ viewport: { width, height }, hasTouch: true });
  c.setDefaultTimeout(30_000);
  if (!process.env.NYATA) await c.route('**/firebase-config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: KONFIG }));
  const p = await c.newPage();
  p.on('pageerror', (e) => galat.push(e.message));
  return p;
};
const g = await buka(1100, 760);
await g.goto(`${BASE}guru.html?mandiri#soal`);
await g.getByRole('button', { name: /Pakai \d+ soal contoh/ }).click();
await g.getByRole('button', { name: 'Mainkan' }).click();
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
  await s.getByRole('button', { name: 'MASUK KOTA', exact: true }).click();
};
const siap = (s) => s.waitForFunction(() => window.__kota?.main.fase === 'main' && window.__kota.main.misi, null, { timeout: 50_000 });
const jawab = (s, q, h) => s.evaluate(([q, h]) => window.__kota.main.sesi.jawab(q, h, false).then((r) => r.benar), [q, h]);
const guru = (nama, uji) => g.waitForFunction(([a, u]) => [...document.querySelectorAll('#peringkat li')].some((l) => l.textContent.includes(a) && l.textContent.includes(u)), [nama, uji]);

let ani = await buka(740, 360);
const budi = await buka(740, 360);
await Promise.all([masuk(ani, 'Ani', 1), masuk(budi, 'Budi', 2)]);
await g.waitForFunction(() => document.querySelector('#jumlah').textContent.startsWith('2 siswa'));
await g.getByRole('button', { name: 'Mulai permainan' }).click();
await Promise.all([siap(ani), siap(budi)]);
harus(await budi.evaluate(() => Object.keys(window.__kota.main.peserta).length === 2), 'dua HP berada di kota yang sama');

const kunci = Object.fromEntries(SOAL_CONTOH.map((s, i) => [`q${i + 1}`, s.kunci]));
harus((await jawab(ani, 'q1', kunci.q1)) === true, 'Ani menjawab benar');
await guru('Ani', '1/30');
await ani.evaluate(() => { window.__kota.main.kota.uang += 45; });
const uang = () => ani.evaluate(() => window.__kota.main.nilai.skor);
await g.waitForFunction(() => [...document.querySelectorAll('#peringkat li')].some((l) => /Ani/.test(l.textContent) && /1[4-9]5|[2-9]\d\d/.test(l.querySelector('.nilai')?.textContent) && Number.parseInt(l.querySelector('.nilai').textContent) >= 195), null, { timeout: 20_000 });
harus(true, 'uang jalanan sampai ke tablet guru');

// ganti HP
await ani.context().close();
ani = await buka(740, 360);
await isi(ani, 'Ani', 1);
await ani.waitForFunction(() => /menekan "Lepas"/.test(document.querySelector('.galat')?.textContent));
await g.locator('#peringkat li', { hasText: 'Ani' }).getByRole('button', { name: 'Lepas' }).click();
await g.locator('.modal').getByRole('button', { name: 'Lepas', exact: true }).click();
await g.waitForFunction(() => /dilepas, jawabannya disimpan/.test(document.querySelector('#peringkat').textContent));
await masuk(ani, 'Ani', 1);
await siap(ani);
const pulih = await ani.evaluate(() => ({ n: window.__kota.main.nilai.selesai, skor: window.__kota.main.nilai.skor, misi: window.__kota.main.misi.no }));
harus(pulih.n === 1 && pulih.skor >= 195 && pulih.misi === 2, `ganti HP: progres dan Uang Kota utuh (${JSON.stringify(pulih)})`);

// sinyal putus
await budi.context().setOffline(true);
const tunda = jawab(budi, 'q2', kunci.q2).catch((e) => e.message);
await budi.waitForTimeout(1500);
await budi.keyboard.down('KeyW');
const jalan = await budi.evaluate(async () => {
  const { k } = window.__kota.main.kota;
  const [x, z] = [k.x, k.z];
  await new Promise((r) => setTimeout(r, 1500));
  return Math.hypot(k.x - x, k.z - z);
});
await budi.keyboard.up('KeyW');
harus(jalan > 1, 'sinyal putus: kendaraan tetap bisa dipakai');
await budi.context().setOffline(false);
await tunda;
await guru('Budi', '1/30');
harus(true, 'jawaban saat sinyal putus tercatat setelah tersambung');
await g.reload();
await guru('Ani', '1/30');
await guru('Budi', '1/30');
harus(true, 'tablet guru dimuat ulang: papan pulih');

// memori grafis habis
const skor = await uang();
await ani.evaluate(() => { window.__kota.main.tandaLama = true; document.querySelector('#kanvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); });
await ani.waitForFunction((n) => window.__kota?.main && !window.__kota.main.tandaLama && window.__kota.main.fase === 'main' && window.__kota.main.nilai?.skor >= n, skor, { timeout: 50_000 });
harus(true, 'memori grafis habis: masuk lagi sendiri dengan progres utuh');

// tombol sembarangan dengan semua kendaraan
const buruk = await budi.evaluate(async () => {
  const { main } = window.__kota;
  const { kota } = main;
  const r = Math.random;
  const tombol = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'KeyC', 'ShiftLeft', 'KeyE', 'KeyF'];
  for (let i = 0; i < 130; i++) {
    if (i % 13 === 0) kota.ganti((i / 13 + 5) % 12);
    for (const code of tombol) dispatchEvent(new KeyboardEvent(r() < 0.5 ? 'keydown' : 'keyup', { code, bubbles: true }));
    if (r() < 0.2) kota.pakai(['nitro', 'perisai', 'topeng', 'roket', 'jeli'][Math.floor(r() * 5)]);
    if (r() < 0.05) kota.jemput?.('reset');
    await new Promise((k) => setTimeout(k, 90));
    const { k } = kota;
    if (![k.x, k.y, k.z, k.a, k.v].every(Number.isFinite) || k.y > 270 || k.y < -12 || k.kaki !== (kota.saya.kd === 11)) return [k.x, k.y, k.z, k.a, k.v, k.kd];
  }
  for (const code of tombol) dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
  return null;
});
harus(!buruk, `tombol sembarangan di semua kendaraan dan saat berjalan kaki tetap waras (${buruk})`);
await g.getByRole('button', { name: 'Akhiri sesi' }).click();
await g.getByRole('button', { name: 'Akhiri', exact: true }).click();
await Promise.all([ani, budi].map((s) => s.waitForSelector('#nilai-akhir', { timeout: 50_000 })));
harus(/1 benar dari 30/.test(await ani.textContent('#nilai-akhir')), 'podium di semua HP, nilai dari jawaban saja');
harus(galat.length === 0, `tanpa galat (${galat.slice(0, 3).join(' | ')})`);
if (process.env.NYATA) {
  console.log('kode', kode, await g.evaluate(() => window.EKSPEDISI_FIREBASE.projectId));
  await g.getByRole('button', { name: 'Tutup' }).click();
  await g.getByRole('button', { name: 'Sesi baru' }).click();
  await g.waitForTimeout(2500);
}
await b.close();
