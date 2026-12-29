/** Cuaca Ekspedisi Pulau (Mode Demo): jadwal, tampilan, ikon, fakta, di bawah air, dan podium. FOTO=<folder>, GRAFIS=sedang. */
import { createRequire } from 'node:module';
import fs from 'node:fs';
let pw;
try {
  pw = createRequire('/opt/node22/lib/node_modules/')('playwright');
} catch {
  pw = await import('playwright');
}
const BASE = process.env.BASE ?? 'http://localhost:4180/ekspedisi/';
const FOTO = process.env.FOTO;
if (FOTO) fs.mkdirSync(FOTO, { recursive: true });
let gagal = 0;
const cek = (n, ok, info = '') => {
  if (!ok) gagal++;
  console.log(`${ok ? '✓' : '✗'} ${n}${ok ? '' : ` → ${JSON.stringify(info)}`}`);
};
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const s = await b.newPage({ viewport: { width: 800, height: 380 }, hasTouch: true });
s.setDefaultTimeout(20_000);
const galat = [];
s.on('pageerror', (e) => galat.push(e.message));
s.on('console', (m) => (m.type() === 'error' || /THREE.*(error|shader)/i.test(m.text())) && galat.push(m.text()));
const tunggu = (f, a) => s.waitForFunction(f, a).then(() => true, () => false);
await s.goto(`${BASE}?demo&uji&grafis=${process.env.GRAFIS ?? 'rendah'}`);
await s.click('#coba');
await s.locator('[data-karakter="16"]').click();
await s.getByRole('button', { name: 'MAIN', exact: true }).click();
await s.waitForFunction(() => window.__ekspedisi?.main?.misi, null, { timeout: 60_000 });
cek('mulai cerah', await tunggu(() => __ekspedisi.main.namaCuaca === 'cerah' && document.querySelector('.cuaca').getAttribute('aria-label') === 'Cuaca: Cerah'));
cek('musim panas diumumkan', await tunggu(() => /Musim panas/.test(document.querySelector('.kabar').textContent)));
// jam server dimajukan ke tengah musim semi
await s.evaluate(() => {
  const { sesi, meta } = __ekspedisi.main;
  const asli = sesi.sekarang.bind(sesi);
  window.keDetik = (d) => {
    const geser = d * 1000 - (asli() - meta.mulai);
    sesi.sekarang = () => asli() + geser;
  };
  window.lama = (meta.durasi * 60) / 4;
  keDetik(lama * 3.6);
});
cek('musim semi: hujan', await tunggu(() => __ekspedisi.main.namaCuaca === 'hujan' && __ekspedisi.main.namaMusim === 'semi'));
cek('hujan turun perlahan sampai lebat', await tunggu(() => __ekspedisi.mesin.dunia.cuaca.tetes.visible && __ekspedisi.mesin.dunia.cuaca.kini.hujan > 0.4));
cek('fakta musim semi muncul', await tunggu(() => /bertunas/.test(document.querySelector('.kabar').textContent)));
if (FOTO) await s.screenshot({ path: `${FOTO}/0-fakta.png` });
for (const n of ['cerah', 'berawan', 'hujan', 'badai', 'kabut', 'salju', 'pelangi']) {
  await s.evaluate((n) => {
    const { main, mesin } = __ekspedisi;
    main.iklimUji = { cuaca: n };
    mesin.dunia.cuaca.atur(n, true);
    main.pemain.yaw = Math.PI + 0.35;
    if (n === 'badai') setTimeout(() => mesin.dunia.cuaca.menyambar(), 300);
  }, n);
  const ok = await tunggu((n) => __ekspedisi.main.namaCuaca === n, n);
  if (n === 'badai') cek('petir terlihat', await tunggu(() => __ekspedisi.mesin.dunia.cuaca.petir.visible));
  else await s.waitForTimeout(900);
  if (FOTO) await s.screenshot({ path: `${FOTO}/${n}.png` });
  cek(`tampilan ${n}`, ok);
}
for (const [i, n] of ['panas', 'gugur', 'dingin', 'semi'].entries()) {
  await s.evaluate(([i, n]) => {
    const { main, mesin } = __ekspedisi;
    main.iklimUji = null;
    keDetik(lama * (i + 0.1));
    mesin.dunia.cuaca.aturMusim(n, true);
  }, [i, n]);
  cek(`musim ${n} sesuai jam`, await tunggu((n) => __ekspedisi.main.namaMusim === n && document.querySelector('.musim').dataset.musim === n && (n === 'panas' || __ekspedisi.mesin.dunia.cuaca.jatuh.visible), n));
  if (FOTO) await s.screenshot({ path: `${FOTO}/m-${n}.png` });
}
const kabut = await s.evaluate(() => __ekspedisi.mesin.dunia.scene.fog.density);
await s.evaluate(() => {
  const { main, mesin } = __ekspedisi;
  main.iklimUji = { cuaca: 'badai' };
  mesin.dunia.cuaca.atur('badai', true);
  const { GUA } = mesin.pulau;
  main.pemain.pindah(GUA.x, GUA.z);
});
cek('tidak hujan di dalam gua', await tunggu(() => !__ekspedisi.mesin.dunia.cuaca.tetes.visible));
await s.evaluate(() => {
  const { main, mesin } = __ekspedisi;
  main.pemain.pindah(20, 120);
  main.pemain.alat = main.saya.alat = true;
  main.kendali.turun = true;
});
cek('di bawah air: kabut biru, tanpa hujan', await tunggu(() => {
  const d = __ekspedisi.mesin.dunia;
  return d.selam && d.scene.fog.density === 0.026 && !d.cuaca.tetes.visible;
}), kabut);
if (FOTO) await s.screenshot({ path: `${FOTO}/selam.png` });
await s.evaluate(() => {
  const { main } = __ekspedisi;
  main.kendali.turun = false;
  main.pemain.pindah(0, 74);
  void main.sesi.akhiri();
});
cek('podium selalu cerah', await tunggu(() => __ekspedisi.main.podium && __ekspedisi.mesin.dunia.cuaca.kini.hujan === 0 && __ekspedisi.mesin.dunia.cuaca.nama === 'cerah' && __ekspedisi.mesin.dunia.cuaca.musim === 'panas'));
cek('tanpa galat JavaScript', !galat.length, galat.slice(0, 3));
await b.close();
console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS');
process.exit(gagal ? 1 : 0);
