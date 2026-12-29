/** Sinyal putus di tengah perjalanan roket: gambar planet tujuan gagal diunduh beberapa kali. Siswa tetap harus mendarat dan bisa menjawab. */
import { akhiri, b, cek, foto, galat, halaman, jawab, keMisi, siapkanSoal, terbang } from './alat.mjs';
const g = await halaman('guru', { width: 1180, height: 820 });
await siapkanSoal(g, 8);
await g.getByRole('button', { name: 'Buat sesi' }).click();
const kode = (await g.textContent('#kode')).trim();
const s = await halaman('siswa', { width: 800, height: 380 });
await s.goto(`${process.env.BASE ?? 'http://localhost:4181/tata-surya/'}?demo&uji&grafis=rendah&kode=${kode}`);
await s.fill('#nama', 'Sari');
await s.fill('#absen', '5');
await s.getByRole('button', { name: 'MASUK', exact: true }).click();
await s.waitForSelector('.pilih-karakter');
await s.locator('[data-karakter="26"]').click();
await s.getByRole('button', { name: 'MAIN', exact: true }).click();
await s.waitForSelector('.hud');
await g.bringToFront();
await g.getByRole('button', { name: 'Mulai permainan' }).click();
await s.bringToFront();
await s.waitForFunction(() => __tatasurya.main.semua);
const bulan = await s.evaluate(() => __tatasurya.main.misi.daftar.map((m) => m.no));
for (const no of bulan) {
  await keMisi(s, no);
  await jawab(s, 'B');
  await s.getByRole('button', { name: 'LANJUT MENJELAJAH' }).click();
}
// unduhan gambar Mars gagal 3 kali pertama
let gagal = 0;
await s.route(/mars.*\.webp/, (r) => (gagal++ < 3 ? r.abort('internetdisconnected') : r.continue()));
await terbang(s, 'mars').catch(() => {});
cek('unduhan gambar planet memang sempat gagal', gagal >= 3, gagal);
cek('mendarat di Mars walau sinyal sempat putus', await s.evaluate(() => !__tatasurya.main.warp && __tatasurya.mesin.semesta.id === 'mars'), await s.evaluate(() => String(__tatasurya.main.warp?.galat ?? __tatasurya.mesin.semesta.id)));
await foto(s, 'sinyal-mars');
if (await s.evaluate(() => !__tatasurya.main.warp)) {
  await keMisi(s, await s.evaluate(() => __tatasurya.main.misi.daftar[0].no));
  await jawab(s, 'B');
  cek('misi di Mars bisa dijawab', await s.getByRole('button', { name: 'LANJUT MENJELAJAH' }).isVisible());
}
galat.splice(0, galat.length, ...galat.filter((x) => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(x)));
await akhiri();
