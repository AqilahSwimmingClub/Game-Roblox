/** Kota yang hidup: warga, satwa tiap wilayah, mobil masuk laut tanpa dikembalikan ke titik awal, berenang, menyelam, dan memanggil kapal. */
import { HP, catatGalat, harus, mulaiDemo, peramban } from './alat.mjs';

const b = await peramban();
const p = await (await b.newContext(HP)).newPage();
const galat = [];
catatGalat(p, galat);
await mulaiDemo(p, { zona: 'kota' });
await p.evaluate(() => {
  const K = (window.K = window.__kota.main.kota);
  window.hitung = () => {
    const R = K.ramai;
    const n = (x) => [...x].reduce((a, m) => a + m.count, 0);
    return { orang: n(R.mDekat) + n(R.mWarga), hewan: n(R.mHewan.values()), jenis: [...R.mHewan].filter(([, m]) => m.count).map(([j]) => j) };
  };
});
for (const [zona, halte] of [['kota', 'k11'], ['pantai', 'b3'], ['hutan', 'f9'], ['salju', 's3'], ['bandara', 'm2'], ['masa', 'u8']]) {
  await p.evaluate((h) => K.keHalte({ ...K.peta.simpang[h], id: h }), halte);
  await p.waitForFunction(() => { const h = hitung(); return h.orang >= 5 && h.hewan >= 5; }, null, { timeout: 12_000 }).catch(() => {});
  const h = await p.evaluate(() => hitung());
  harus(h.orang >= 5 && h.hewan >= 5, `${zona}: ${h.orang} warga dan ${h.hewan} satwa terlihat (${h.jenis.join(', ')})`);
}
// mobil dikemudikan ke laut dari pantai timur
await p.evaluate(() => {
  let x = 1060;
  while (K.peta.tanah(x, 60) > 1.2) x += 2;
  K.taruh({ x: x - 12, z: 60, a: Math.PI / 2, y: K.peta.tanah(x - 12, 60) });
  if (K.k.kaki) K.masuk();
  K.ganti(0);
  K.saat.kabar('mode');
  window.jemput = 0;
  const lama = K.jemput.bind(K);
  K.jemput = (...a) => (window.jemput++, lama(...a));
});
await p.keyboard.down('KeyW');
await p.waitForFunction(() => K.k.kaki, null, { timeout: 20_000 });
await p.keyboard.up('KeyW');
const jatuh = await p.evaluate(() => ({ x: K.k.x, z: K.k.z, tanah: K.peta.tanah(K.k.x, K.k.z) }));
harus(jatuh.tanah < -1, 'mobil masuk laut: siswa keluar di tempat itu juga');
await p.waitForTimeout(2500);
harus(await p.evaluate(({ x, z }) => K.k.renang && Math.hypot(K.k.x - x, K.k.z - z) < 6 && !K.tolong && jemput === 0, jatuh), 'tidak dikembalikan ke titik awal, siswa berenang');
harus(await p.locator('.turun:not([hidden])').isVisible(), 'tombol Selam tampil');
const tahan = async (sel, ms) => {
  await p.locator(sel).dispatchEvent('pointerdown', { pointerId: 9, bubbles: true });
  await p.waitForTimeout(ms);
  await p.locator(sel).dispatchEvent('pointerup', { pointerId: 9, bubbles: true });
};
await tahan('.turun', 2200);
const dalam = await p.evaluate(() => K.k.dalam);
harus(dalam > 0.8, `menyelam ${dalam.toFixed(1)} m`);
await tahan('.naik', 2600);
harus(await p.evaluate(() => K.k.dalam < 0.2 && !K.tolong), 'naik lagi ke permukaan');
await p.keyboard.press('KeyF');
await p.waitForFunction(() => K.k.w.id === 'amfibi', null, { timeout: 4000 });
harus(true, 'tombol Kapal memanggil kapal di tengah laut');
await p.keyboard.press('KeyF');
await p.waitForFunction(() => K.k.kaki && K.k.renang, null, { timeout: 4000 });
harus(true, 'turun dari kapal langsung berenang');
await p.evaluate(() => { K.kam.a = -Math.PI / 2; K.kam.tahan = 60; });
await p.keyboard.down('KeyW');
await p.keyboard.down('ShiftLeft');
await p.waitForFunction(() => !K.k.renang && K.peta.tanah(K.k.x, K.k.z) > 0.5, null, { timeout: 30_000 });
await p.keyboard.up('KeyW');
await p.keyboard.up('ShiftLeft');
harus(true, 'berenang sampai ke pantai dan naik ke darat');
// didatangi langsung: satwanya dikenali dan faktanya tampil
await p.evaluate(() => {
  K.satwa.clear();
  const e = [...K.ramai.hidup.sel.values()].flatMap((q) => q.hewan).filter((q) => !q.J.medan).sort((a, b) => a.d - b.d)[0];
  K.taruh({ x: e.x + 6, z: e.z, a: -Math.PI / 2, y: K.peta.tanah(e.x + 6, e.z) });
});
await p.waitForSelector('.kenal-satwa', { timeout: 15_000 });
harus(await p.evaluate(() => K.satwa.size > 0 && window.__kota.main.nilai.nilai === 0), 'satwa yang ditemui dicatat dan tidak mengubah nilai ujian');
harus(!galat.length, `tanpa galat (${galat.slice(0, 2)})`);
await b.close();
