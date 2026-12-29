/**
 * Joystick mengambang di keempat game: sentuh kiri layar di bawah, tengah, atau atas, lingkarannya muncul di situ dan pemain bergerak.
 * Memakai sentuhan jari sungguhan (bukan tetikus) di layar HP. GAME=city|racing|ekspedisi|tata-surya, BASE bawaan = vite preview.
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
let pw;
try {
  pw = createRequire('/opt/node22/lib/node_modules/')('playwright');
} catch {
  pw = await import('playwright');
}
const GAME = process.env.GAME ?? 'city';
const BASE = process.env.BASE ?? `http://localhost:${{ ekspedisi: 4180, 'tata-surya': 4181, racing: 4182, city: 4183 }[GAME]}/${GAME}/`;
const FOTO = process.env.FOTO;
if (FOTO) fs.mkdirSync(FOTO, { recursive: true });
let gagal = 0;
const cek = (n, ok, info = '') => {
  if (!ok) gagal++;
  console.log(`${ok ? '✓' : '✗'} ${GAME}: ${n}${ok ? '' : ` → ${JSON.stringify(info)}`}`);
};
const proxy = process.env.NYATA && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost' } } : {};
const b = await pw.chromium.launch({ ...proxy, args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 780, height: 360 }, hasTouch: true, isMobile: true, ignoreHTTPSErrors: !!process.env.NYATA });
const s = await ctx.newPage();
s.setDefaultTimeout(40_000);
const galat = [];
s.on('pageerror', (e) => galat.push(e.message));
const foto = (n) => (FOTO ? s.screenshot({ path: `${FOTO}/${GAME}-${n}.png` }) : null);

const main = { city: '__kota', racing: '__racing', ekspedisi: '__ekspedisi', 'tata-surya': '__tatasurya' }[GAME];
await s.goto(`${BASE}?demo&uji&grafis=rendah`);
await s.click('#coba');
if (GAME === 'city') {
  await s.click('[data-zona=kota]');
  await s.click('.garasi .tbl.kuning');
} else if (GAME === 'racing') {
  await s.locator('.kisi-cup button').first().click();
  await s.locator('[data-pembalap="3"]').click();
  await s.getByRole('button', { name: 'BALAPAN', exact: true }).click();
} else {
  await s.locator('[data-karakter="16"]').click();
  await s.getByRole('button', { name: 'MAIN', exact: true }).click();
}
await s.waitForFunction(([w, g]) => {
  const m = window[w]?.main;
  return g === 'racing' ? m?.fase === 'balap' : g === 'city' ? m?.fase === 'main' : m?.misi;
}, [main, GAME]);
await s.waitForTimeout(1200);

const cdp = await ctx.newCDPSession(s);
const jari = (type, ...titik) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: titik.map(([x, y, id = 1]) => ({ x, y, id })) });
// peramban meneruskan geseran jari pada frame berikutnya: tunggu dua frame dulu
const keadaan = () => s.evaluate(async ([w, g]) => {
  for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
  const m = window[w].main;
  const e = document.querySelector('.stik');
  const r = e.getBoundingClientRect();
  const o = g === 'city' ? m.kota.k : g === 'racing' ? m.balap.k : m.saya;
  return { aktif: e.classList.contains('aktif'), redup: Number(getComputedStyle(e).opacity), cx: r.left + r.width / 2, cy: r.top + r.height / 2, x: o.x, z: o.z, belok: m.kendali.baca().belok, sx: m.kendali.stik.x, sy: m.kendali.stik.y };
}, [main, GAME]);

cek('sebelum dipakai: contoh samar terlihat', await keadaan().then((k) => k.redup > 0.3 && k.redup < 0.8));
await foto('0-awal');
let atas = null;
for (const [nama, x, y] of [['bawah', 90, 300], ['tengah', 200, 190], ['atas', 270, 110]]) {
  const el = await s.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [x, y]);
  const a = await keadaan();
  await jari('touchStart', [x, y]);
  for (let i = 1; i <= 4; i++) await jari('touchMove', [x, y - i * 14]);
  await s.waitForTimeout(700);
  const k = await keadaan();
  await foto(`1-${nama}`);
  cek(`${nama}: lingkaran muncul tepat di jempol`, k.aktif && k.redup === 1 && Math.hypot(k.cx - x, k.cy - y) < 2, { el, ...k });
  cek(`${nama}: arah ke depan terbaca penuh`, k.sy < -0.95, k);
  await s.waitForTimeout(700);
  const l = await keadaan();
  if (GAME !== 'racing') cek(`${nama}: pemain berjalan`, Math.hypot(l.x - a.x, l.z - a.z) > 0.8, [a, l]);
  // geser ke kiri tanpa mengangkat jari
  await jari('touchMove', [x - 50, y]);
  const m = await keadaan();
  cek(`${nama}: digeser ke kiri langsung berbelok`, m.sx < -0.9 && (GAME !== 'racing' || m.belok < -0.8), m);
  await jari('touchEnd');
  const n = await keadaan();
  cek(`${nama}: dilepas, lingkaran hilang dan arah nol`, !n.aktif && n.redup === 0 && !n.sx && !n.sy, n);
  atas = [x, y];
}
await jari('touchStart', [500, 150]);
await jari('touchMove', [530, 150]);
cek('sentuhan di kanan bukan joystick', !(await keadaan()).aktif);
await jari('touchEnd');
if (GAME !== 'racing') {
  const pandang = () => s.evaluate(([w, g]) => { const m = window[w].main; return g === 'city' ? m.kota.kam.a + m.kota.kam.putar : m.pemain.yaw; }, [main, GAME]);
  const geserKanan = async (dx) => {
    await s.waitForTimeout(300);
    const a = await pandang();
    await jari('touchStart', [500, 150]);
    for (let i = 1; i <= 5; i++) await jari('touchMove', [500 + (dx * i) / 5, 150]), await keadaan();
    const d = (await pandang()) - a;
    await foto(`2-pandang-${dx > 0 ? 'kanan' : 'kiri'}`);
    await jari('touchEnd');
    return d;
  };
  const [ke, balik] = [await geserKanan(150), await geserKanan(-150)];
  cek('geser kanan layar memutar pandangan ke dua arah', ke < -0.6 && balik > 0.6, [ke, balik]);
  if (GAME === 'city') {
    await s.evaluate(() => { const { kota } = window.__kota.main; Object.assign(kota.k, { x: kota.parkir.x + 2, z: kota.parkir.z, v: 0 }); });
    await s.click('.aksi-kota .kecil[aria-label^=Naik]');
    const naik = await s.waitForFunction(() => !window.__kota.main.kota.k.kaki, null, { timeout: 5000 }).then(() => true, () => false);
    const d = await geserKanan(150);
    const kembali = await s.waitForFunction(() => Math.abs(window.__kota.main.kota.kam.putar) < 0.08, null, { timeout: 15000 }).then(() => true, () => false);
    cek('di mobil: bisa menengok, lalu pandangan kembali ke depan sendiri', naik && d < -0.6 && kembali, { naik, d, kembali });
  }
}

// dua jempol sekaligus: jalan sambil menekan tombol / memutar kamera
await jari('touchStart', [90, 280]);
await jari('touchMove', [90, 230]);
await jari('touchStart', [90, 230], [500, 150, 2]);
await jari('touchMove', [90, 230], [540, 150, 2]);
cek('dua jempol: joystick tetap memegang arah', await keadaan().then((k) => k.aktif && k.sy < -0.9 && Math.abs(k.cx - 90) < 2));
await jari('touchMove', [90, 230]); // titik yang tidak disebut = diangkat
cek('jempol kanan diangkat: joystick tidak ikut lepas', (await keadaan()).aktif);
await s.evaluate(() => dispatchEvent(new Event('blur')));
cek('pindah aplikasi: arah tidak tersangkut', await keadaan().then((k) => !k.aktif && !k.sy));
await jari('touchEnd');
await jari('touchStart', [90, 280]);
await jari('touchMove', [140, 280]);
cek('setelah itu joystick bisa dipakai lagi', await keadaan().then((k) => k.aktif && k.sx > 0.9));
await jari('touchEnd');
if (GAME !== 'racing') {
  const p = await s.locator(GAME === 'city' ? '.minimap' : '.peta').boundingBox();
  const [x, y] = [p.x + p.width / 2, p.y + p.height / 2];
  const layarPeta = () => s.evaluate(() => !!document.querySelector('.tirai, .peta-besar'));
  await jari('touchStart', [x, y]);
  for (let i = 1; i <= 4; i++) await jari('touchMove', [x + i * 14, y]);
  const k = await keadaan();
  await jari('touchEnd');
  await s.waitForTimeout(400);
  cek('geser mulai dari peta kecil: tetap jadi joystick dan peta tidak terbuka', k.sx > 0.9 && !(await layarPeta()), k);
  await s.touchscreen.tap(x, y);
  cek('ketuk peta kecil: peta besar terbuka', await s.waitForFunction(() => document.querySelector('.tirai, .peta-besar'), null, { timeout: 5000 }).then(() => true, () => false));
  cek('saat peta terbuka joystick tidak tersangkut', await keadaan().then((k) => !k.aktif && !k.sx));
}
cek('tidak ada galat', !galat.length, galat);
await b.close();
process.exit(gagal ? 1 : 0);
