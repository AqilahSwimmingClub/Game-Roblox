/** Isi penjelajahan Mars, Jupiter, dan Saturnus: jetpack, luncuran, Balap Cincin, peta, dan peristiwa alam. PLANET=mars untuk satu planet saja. */
import { akhiri, cek, foto, halaman } from './alat.mjs';

const pilih = (process.env.PLANET ?? 'mars,jupiter,saturnus').split(',');
const s = await halaman('jelajah', { width: 740, height: 360 });
await s.goto(`${process.env.BASE ?? 'http://localhost:4181/tata-surya/'}?demo&uji&grafis=${process.env.GRAFIS ?? 'rendah'}`);
await s.click('#coba');
await s.locator('[data-karakter="16"]').click();
await s.getByRole('button', { name: 'MAIN', exact: true }).click();
await s.waitForFunction(() => window.__tatasurya?.main?.misi, null, { timeout: 60000 });
const pindah = (p) => s.evaluate(({ x, z, y, arah }) => {
  const { main } = __tatasurya;
  main.pemain.pindah(x, z, arah);
  if (y !== undefined) main.saya.y = y;
}, p);
const tunggu = (fn, arg, ms = 30000) => s.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
for (const id of pilih) {
  await s.evaluate((i) => __tatasurya.main.uji.ke(i), ['bulan', 'mars', 'jupiter', 'saturnus'].indexOf(id));
  await tunggu((i) => __tatasurya.mesin.semesta.id === i, id);
  await s.waitForTimeout(900);
  await foto(s, `${id}-1-tiba`);
  const T = await s.evaluate((i) => {
    const t = __tatasurya.main.uji.tempat(i);
    return { luncur: t.luncur.map(({ x, y, z, nama, ke }) => ({ x, y, z, nama, ke })), balap: t.balap };
  }, id);

  await pindah({ x: 0, z: 10 });
  const y0 = await s.evaluate(() => __tatasurya.main.saya.y);
  const tombol = await s.locator('.bulat.lompat').boundingBox();
  await s.mouse.move(tombol.x + tombol.width / 2, tombol.y + tombol.height / 2);
  await s.mouse.down();
  const terbang = await tunggu((y) => __tatasurya.main.pemain.jet && __tatasurya.main.saya.y > y + 4, y0);
  await foto(s, `${id}-2-jetpack`);
  await s.mouse.up();
  cek(`${id}: menahan Lompat menyalakan jetpack, dilepas padam`, terbang && (await tunggu(() => !__tatasurya.main.pemain.jet && __tatasurya.main.pemain.diTanah)));

  const l = T.luncur[0];
  await pindah(l);
  const mulai = await tunggu(() => __tatasurya.main.pemain.luncur?.s > 25);
  await foto(s, `${id}-3-luncur`);
  cek(`${id}: ${l.nama} mengantar sampai ujung`, mulai && (await tunggu((k) => !__tatasurya.main.pemain.luncur && Math.hypot(__tatasurya.main.saya.x - k.x, __tatasurya.main.saya.z - k.z) < 6, l.ke)));

  for (const [i, g] of T.balap.entries()) {
    await pindah(g);
    if (!(await tunggu((n) => (n ? __tatasurya.main.balapan?.ke === n : !__tatasurya.main.balapan), (i + 1) % T.balap.length, 8000))) break;
    if (i === 2) {
      await s.waitForTimeout(500);
      await foto(s, `${id}-4-balap`);
    }
  }
  cek(`${id}: Balap Cincin finis dan rekornya tersimpan`, await tunggu(() => /FINIS!/.test(document.querySelector('.kabar').textContent), null, 3000));
  await foto(s, `${id}-5-finis`);
  await s.locator('.peta.radar').click();
  await s.waitForSelector('.peta-planet li');
  cek(`${id}: sepuluh tempat untuk ditemukan`, (await s.locator('.peta-planet li').count()) === 10);
  await foto(s, `${id}-6-peta`);
  await s.locator('.peta-planet header button').click();
  await pindah({ x: 0, z: 12 });
  await s.evaluate(() => (__tatasurya.mesin.semesta.kuatUji = 1));
  cek(`${id}: peristiwa alam diumumkan`, await tunggu(() => /BADAI|AURORA/.test(document.querySelector('.kabar').textContent), null, 6000));
  await s.waitForTimeout(600);
  await foto(s, `${id}-7-peristiwa`);
  await s.evaluate(() => (__tatasurya.mesin.semesta.kuatUji = undefined));
}
await akhiri();
