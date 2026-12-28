/**
 * Jelajah dunia di layar HP kecil (Mode Demo): alat selam, menyelam dan menjawab misi di dasar laut, udara, mutiara, perahu ke pulau,
 * peta besar, dan simpanan setelah muat ulang. BASE bawaan http://localhost:4180/ekspedisi/.
 */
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
const s = await b.newPage({ viewport: { width: 640, height: 320 }, hasTouch: true });
s.setDefaultTimeout(15_000);
const galat = [];
s.on('pageerror', (e) => galat.push(e.message));
s.on('console', (m) => m.type() === 'error' && galat.push(m.text()));
const foto = (n) => (FOTO ? s.screenshot({ path: `${FOTO}/${n}.png` }) : null);
const siap = () => s.waitForFunction(() => window.__ekspedisi?.main?.misi, null, { timeout: 40_000 });
const saya = () => s.evaluate(() => ({ ...__ekspedisi.main.saya, rupa: undefined }));
const pindah = (x, z) => s.evaluate(([x, z]) => __ekspedisi.main.pemain.pindah(x, z), [x, z]);
const tunggu = (f, a) => s.waitForFunction(f, a).then(() => true, () => false);
const kabar = (t) => tunggu((t) => document.querySelector('#app').textContent.includes(t), t);
/** Tahan sebuah tombol sampai syarat terpenuhi. */
const tahan = async (sel, f) => {
  const k = await s.locator(sel).boundingBox();
  await s.mouse.move(k.x + k.width / 2, k.y + k.height / 2);
  await s.mouse.down();
  const ok = await tunggu(f);
  await s.mouse.up();
  return ok;
};

await s.goto(`${BASE}?demo&uji&grafis=rendah`);
await s.click('#coba');
await s.locator('[data-karakter="16"]').click();
await s.getByRole('button', { name: 'MAIN', exact: true }).click();
await siap();
// ---------- ganti karakter di tengah permainan ----------
await s.getByRole('button', { name: 'Menu', exact: true }).click();
await s.getByRole('button', { name: 'Ganti karakter' }).click();
await s.getByRole('button', { name: 'Batal' }).click();
cek('batal: karakter tetap', await s.evaluate(() => __ekspedisi.main.saya.karakter === 16 && !document.querySelector('.pilih-karakter')));
await s.getByRole('button', { name: 'Menu', exact: true }).click();
await s.getByRole('button', { name: 'Ganti karakter' }).click();
await s.locator('[data-karakter="29"]').click();
await s.getByRole('button', { name: 'PAKAI' }).click();
cek('karakter berganti dan terkirim', await s.waitForFunction(() => __ekspedisi.main.saya.karakter === 29 && /,29$/.test(__ekspedisi.main.posisi[__ekspedisi.main.sesi.uid] ?? ''), null, { timeout: 8000 }).then(() => true, () => false));
const zona = await s.evaluate(() => [...new Set(__ekspedisi.main.misi.daftar.map((m) => m.zona))]);
cek('soal contoh tersebar di 8 zona', zona.length === 8, zona);

// ---------- berenang tanpa alat, lalu ambil alat ----------
await pindah(20, 140);
await s.waitForSelector('.bulat.selam:not([hidden])');
await s.locator('.bulat.selam').dispatchEvent('pointerdown');
cek('tanpa alat: diarahkan mengambilnya', (await kabar('Ambil alat selam')) && (await saya()).y > -1.3, await saya());
await s.locator('.bulat.selam').dispatchEvent('pointerup');
await s.evaluate(() => {
  const r = __ekspedisi.mesin.pulau.RAK_SELAM[0];
  __ekspedisi.main.pemain.pindah(r.x + 1, r.z - 1.4);
});
cek('alat selam didapat di rak', await kabar('ALAT SELAM DIDAPAT'));

// ---------- menyelam ke misi dan menjawab ----------
await s.evaluate(() => {
  const m = __ekspedisi.main;
  const t = m.misi.daftar.find((x) => x.zona === 'laut');
  m.pemain.pindah(t.x + 1.5, t.z);
});
await s.waitForSelector('.bulat.selam:not([hidden])');
cek('dari permukaan misi laut belum bisa dibuka', await s.locator('.periksa').isHidden());
cek('tahan Selam sampai ke misi', await tahan('.bulat.selam', () => !document.querySelector('.periksa').hidden), await saya());
cek('meteran udara dan suasana bawah air tampil', (await s.locator('.udara').isVisible()) && (await s.evaluate(() => document.querySelector('#app').classList.contains('bawah-air'))));
const timpa = await s.evaluate(() => {
  const r = (q) => document.querySelector(q).getBoundingClientRect();
  return ['.periksa', '.udara'].flatMap((a) => ['.peta', '.bulat.lari', '.bulat.selam', '.stik'].filter((b) => {
    const [p, q] = [r(a), r(b)];
    return p.left < q.right - 2 && q.left < p.right - 2 && p.top < q.bottom - 2 && q.top < p.bottom - 2;
  }).map((b) => [a, b]));
});
cek('tombol periksa dan meteran udara tidak menimpa peta atau tombol lain', !timpa.length, timpa);
await foto('1-selam');
const k = await s.locator('.periksa').boundingBox();
await s.mouse.click(k.x + k.width / 2, k.y + k.height / 2);
await s.waitForSelector('.kuis');
const u0 = await s.evaluate(() => __ekspedisi.main.pemain.udara);
await s.waitForTimeout(1500);
cek('udara tidak berkurang selama soal terbuka', (await s.evaluate(() => __ekspedisi.main.pemain.udara)) >= u0 - 0.3);
await foto('2-kuis');
await s.locator('.pilihan[data-huruf=B]').click();
await s.getByRole('button', { name: 'JAWAB' }).click();
await s.waitForSelector('.kuis.benar');
await s.getByRole('button', { name: 'LANJUT MENJELAJAH' }).click();
cek('tahan Naik sampai permukaan', await tahan('.bulat.lompat', () => !__ekspedisi.main.pemain.menyelam), await saya());

// ---------- mutiara ----------
await s.evaluate(() => {
  const p = __ekspedisi.mesin.pulau.MUTIARA.find((q) => q.y > 0);
  __ekspedisi.main.pemain.pindah(p.x + 0.8, p.z);
});
cek('mutiara bertambah', await tunggu(() => document.querySelector('.mutiara').textContent.trim() === '1'));

// ---------- satwa ----------
await s.evaluate(() => {
  const h = __ekspedisi.mesin.dunia.satwa.darat.trex[0];
  __ekspedisi.main.pemain.pindah(h.x + 9, h.z);
});
cek('T-Rex ditemukan dan diberi keterangan', await kabar('Tyrannosaurus Rex ditemukan!'));
await foto('3a-satwa');
cek('keterangan satwa tidak menutupi peta dan tombol', await s.evaluate(() => {
  const k = document.querySelector('.kabar-isi.satwa')?.getBoundingClientRect();
  return !k || ['.peta', '.bulat.lari', '.stik'].every((q) => {
    const r = document.querySelector(q).getBoundingClientRect();
    return k.right <= r.left + 2 || k.left >= r.right - 2 || k.top >= r.bottom || k.bottom <= r.top;
  });
}));
cek('satwa yang ditemukan tersimpan', await tunggu(() => (JSON.parse(localStorage.getItem('ekspedisi.progres') ?? '{}').satwa ?? []).includes('trex')));

// ---------- perahu ----------
await pindah(7, 111);
await s.waitForSelector('.bulat.jip:not([hidden])');
await s.locator('.bulat.jip').dispatchEvent('pointerdown');
const a = await saya();
await s.evaluate(() => (__ekspedisi.main.pemain.yaw = Math.PI));
await s.keyboard.down('KeyW');
await s.waitForTimeout(3000);
const c = await saya();
await foto('3-perahu');
await s.keyboard.up('KeyW');
cek('perahu berlayar di laut', c.gerak === 'p' && Math.hypot(c.x - a.x, c.z - a.z) > 6, [a, c]);
await s.locator('.bulat.jip').dispatchEvent('pointerdown');
cek('turun dari perahu', await tunggu(() => __ekspedisi.main.saya.gerak !== 'p'));

// ---------- tali luncur ----------
await s.evaluate(() => {
  const l = __ekspedisi.mesin.pulau.LUNCUR.dari;
  __ekspedisi.main.pemain.pindah(l.x + 1, l.z);
});
await tunggu(() => /Luncur/.test(document.querySelector('.bulat.jip:not([hidden])')?.textContent));
await s.locator('.bulat.jip').dispatchEvent('pointerdown');
await tunggu(() => __ekspedisi.main.saya.gerak === 'z');
await foto('4-luncur');
cek('tali luncur mendarat di pantai', await tunggu(() => {
  const l = __ekspedisi.mesin.pulau.LUNCUR.ke;
  const o = __ekspedisi.main.saya;
  return !__ekspedisi.main.pemain.luncur && Math.hypot(o.x - l.x, o.z - l.z) < 4;
}), await saya());

// ---------- peta besar ----------
await s.click('.peta');
const kotak = await s.locator('.peta-besar canvas').boundingBox();
cek('peta besar muat di layar kecil', kotak.y >= 0 && kotak.y + kotak.height <= 320, kotak);
await foto('5-peta');
await s.getByRole('button', { name: 'Tutup peta' }).click();
cek('peta tertutup', (await s.locator('.peta-besar').count()) === 0);

// tombol tidak saling menutupi di layar kecil
const tumpuk = await s.evaluate(() => {
  for (const e of document.querySelectorAll('.tombol .bulat')) e.hidden = false;
  const r = [...document.querySelectorAll('.tombol .bulat, .stik, .peta')].map((e) => [e.className, e.getBoundingClientRect()]);
  return r.flatMap(([n, p], i) => r.slice(i + 1).filter(([, q]) => p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1).map(([m]) => [n, m]));
});
cek('tombol tidak bertumpuk', !tumpuk.length, tumpuk);
cek('tanpa galat JavaScript', !galat.length, galat);
await b.close();
console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS');
process.exit(gagal ? 1 : 0);
