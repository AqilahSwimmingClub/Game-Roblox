/**
 * Halaman depan Djawas EduPlay: katalog game, kotak kode yang membuka game pilihan guru, link berkode langsung ke game.
 *   WEB_URL=http://localhost:4173 BACKEND_URL=http://localhost:3000 node tests/e2e/katalog.mjs
 */
import { createRequire } from 'node:module';
let pw;
try {
  pw = createRequire('/opt/node22/lib/node_modules/')('playwright');
} catch {
  pw = await import('playwright');
}
const WEB = process.env.WEB_URL ?? 'http://localhost:4173';
const API = `${process.env.BACKEND_URL ?? process.env.BASE_URL ?? 'http://localhost:3000'}/api`;
const SHOTS = process.env.SHOTS;
let gagal = 0;
const cek = (n, ok, info = '') => {
  if (!ok) gagal++;
  console.log(`  ${ok ? '✔' : '✘'} ${n}${ok ? '' : ` — ${JSON.stringify(info)}`}`);
};
let token = '';
const api = async (jalur, method = 'GET', body) => {
  const r = await fetch(API + jalur, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok) throw new Error(`${jalur}: ${d.error}`);
  return d;
};
token = (await api('/auth/login', 'POST', { email: process.env.TEACHER_EMAIL ?? 'guru@sekolah.id', password: process.env.TEACHER_PASSWORD ?? 'rahasia123' })).token;
const soal = { subject: 'IPAS', grade: 5, topic: `Katalog ${Date.now()}`, type: 'pg', options: ['a', 'b'], key: { type: 'pg', index: 0 }, difficulty: 'sedang', points: 10 };
await api('/questions/import/commit', 'POST', { filename: 'uji', duplicateMode: 'tambah', questions: [1, 2, 3].map((i) => ({ ...soal, prompt: `${soal.topic} nomor ${i}` })) });
const ids = (await api('/questions?pageSize=100')).items.filter((q) => q.topic === soal.topic).map((q) => q.id);
const buat = (game) => api('/sessions', 'POST', { title: `Katalog ${game}`, className: '5A', questionIds: ids, settings: { questionMode: 'misi', worlds: ['kota'], durationMinutes: 10, game } });
const [edu, eks, ts, rc, ct] = [await buat('eduverse'), await buat('ekspedisi'), await buat('tata-surya'), await buat('racing'), await buat('city')];

const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const galat = [];
const buka = async (w, h) => {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.setDefaultTimeout(30_000);
  p.on('pageerror', (e) => galat.push(e.message));
  await p.goto(`${WEB}/`);
  await p.getByRole('heading', { name: 'Pilih game' }).waitFor();
  return p;
};
const ukuran = { tablet: [1194, 834], tegak: [834, 1194], hp: [390, 844], mendatar: [780, 360] };
await Promise.all(Object.entries(ukuran).map(async ([n, [w, h]]) => {
  const p = await buka(w, h);
  await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await p.waitForTimeout(400);
  cek(`${n}: delapan game tampil, tidak ada geser ke samping`, (await p.locator('.game').count()) === 8 && (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)));
  cek(`${n}: isi banner tidak terpotong`, await p.evaluate(() => { const b = document.querySelector('.banner').getBoundingClientRect(); return [...document.querySelectorAll('.lembar .teks')].every((t) => { const r = t.getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1; }); }));
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/katalog-${n}.png`, fullPage: true });
  await p.close();
}));
const p = await buka(1194, 834);
// banner, saringan, favorit, dan riwayat
cek('banner menampilkan game terbaru', /City Explorer/.test(await p.locator('.banner [data-kini] strong').textContent()) && (await p.locator('.banner [data-kini] .main').getAttribute('href')) === '/city/');
const rek = p.locator('.rekomendasi button').first();
const namaRek = (await rek.textContent()).trim();
await rek.click();
cek('rekomendasi tampil di banner', (await p.locator('.banner [data-kini] strong').textContent()) === namaRek);
{
  // banner digeser dengan jari sungguhan: satu geseran = satu game, titik dan tombol Mainkan ikut berganti
  const c = await b.newContext({ viewport: { width: 1000, height: 640 }, hasTouch: true, isMobile: true });
  const t = await c.newPage();
  t.on('pageerror', (e) => galat.push(e.message));
  await t.goto(`${WEB}/`);
  const cdp = await c.newCDPSession(t);
  const kotak = await t.locator('.banner').boundingBox();
  const usap = async (dx, dy = 0) => {
    const [x, y] = [kotak.x + kotak.width * (dx > 0 ? 0.3 : 0.8), kotak.y + kotak.height * 0.5];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 8, y: y + (dy * i) / 8 }] }), await t.waitForTimeout(16);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await t.waitForTimeout(900);
  };
  const kini = () => t.evaluate(() => [document.querySelector('.banner [data-kini] .main').getAttribute('href'), document.querySelector('.titik [aria-pressed=true]').dataset.tampil, Math.round(document.querySelector('.geser').scrollLeft / document.querySelector('.geser').clientWidth), location.pathname].join());
  await usap(-kotak.width * 0.4);
  cek('geser banner ke kiri: game berikutnya', (await kini()) === '/racing/,racing,1,/', await kini());
  await usap(-kotak.width * 0.4);
  await usap(kotak.width * 0.4);
  cek('geser banner ke kanan: game sebelumnya', (await kini()) === '/racing/,racing,1,/', await kini());
  await usap(0, -150);
  cek('geser ke atas di banner tetap menggulung halaman', (await t.evaluate(() => scrollY)) > 60 && (await kini()) === '/racing/,racing,1,/', await kini());
  await t.setViewportSize({ width: 600, height: 960 });
  await t.waitForTimeout(500);
  cek('layar diputar: banner tetap di game yang sama', (await kini()) === '/racing/,racing,1,/', await kini());
  await t.locator('.titik button').last().click();
  await t.waitForTimeout(1500);
  cek('titik terakhir membuka game terakhir', (await kini()) === '/refleksi/?main=labirin,labirin,7,/', await kini());
  await c.close();
}
await p.getByRole('button', { name: 'Kendaraan' }).click();
cek('saringan Kendaraan: dua game', (await p.locator('.game').count()) === 2);
await p.getByRole('button', { name: 'Offline', exact: true }).click();
cek('saringan Game Offline: tiga game, semuanya ke /refleksi/', (await p.locator('.game').count()) === 3 && (await p.locator('.game a[href^="/refleksi/?main="]').count()) === 3);
await p.getByRole('button', { name: 'Semua' }).click();
cek('dua kelompok: Game Offline dan Game Online', (await p.locator('.kelompok h3').allTextContents()).map((x) => /^Game (Offline|Online)/.exec(x)?.[0]).join() === 'Game Offline,Game Online');
await p.locator('.game').getByRole('button', { name: 'Favoritkan Djawas Racing' }).click();
await p.reload();
await p.getByRole('button', { name: 'Favorit', exact: true }).click();
cek('favorit tetap ada setelah dimuat ulang', (await p.locator('.game').count()) === 1 && /Racing/.test(await p.locator('.game').textContent()));
await p.fill('#kode', 'zz-9zz9');
await p.getByRole('button', { name: 'Masuk', exact: true }).click();
await p.waitForFunction(() => /tidak ditemukan/.test(document.querySelector('#pesan').textContent));
cek('kode salah: pesan jelas, tetap di katalog', true);
await p.fill('#kode', eks.code.toLowerCase());
await p.getByRole('button', { name: 'Masuk', exact: true }).click();
await p.waitForURL(/\/ekspedisi\/\?kode=/);
cek('kode Ekspedisi Pulau membuka Ekspedisi Pulau', (await p.inputValue('input[maxlength]')).toUpperCase() === eks.code);
await p.goto(`${WEB}/`);
await p.fill('#kode', ts.code);
await p.getByRole('button', { name: 'Masuk', exact: true }).click();
await p.waitForURL(/\/tata-surya\/\?kode=/);
cek('kode Jelajah Tata Surya membuka gamenya', (await p.inputValue('input[maxlength]')).toUpperCase() === ts.code);
await p.goto(`${WEB}/`);
await p.fill('#kode', rc.code);
await p.getByRole('button', { name: 'Masuk', exact: true }).click();
await p.waitForURL(/\/racing\/\?kode=/);
cek('kode Djawas Racing membuka gamenya', (await p.inputValue('input[maxlength]')).toUpperCase() === rc.code);
await p.goto(`${WEB}/`);
await p.fill('#kode', ct.code);
await p.getByRole('button', { name: 'Masuk', exact: true }).click();
await p.waitForURL(/\/city\/\?kode=/);
cek('kode Djawas City Explorer membuka gamenya', (await p.inputValue('input[maxlength]')).toUpperCase() === ct.code);
await p.goto(`${WEB}/`);
await p.fill('#kode', edu.code);
await p.press('#kode', 'Enter');
await p.waitForURL(/\/\?kode=/);
await p.waitForSelector('#scene');
cek('kode EDUVERSE membuka EDUVERSE', new URL(p.url()).searchParams.get('kode') === edu.code);
await p.goto(`${WEB}/`);
await p.locator('.game').getByRole('link', { name: /EDUVERSE/ }).click();
await p.getByRole('button', { name: 'MAIN', exact: true }).waitFor();
cek('kartu EDUVERSE membuka gamenya', new URL(p.url()).pathname === '/eduverse');
await p.goto(`${WEB}/`);
await p.locator('.game').getByRole('link', { name: /Ekspedisi Pulau/ }).click();
await p.getByRole('button', { name: 'MASUK', exact: true }).waitFor();
cek('kartu Ekspedisi Pulau membuka gamenya', true);
await p.goto(`${WEB}/`);
cek('riwayat: tiga game terakhir, yang terbaru di atas', (await p.locator('.terakhir a b').allTextContents()).join() === 'Ekspedisi Pulau,EDUVERSE,Djawas City Explorer');
await p.locator('.game').getByRole('link', { name: /Jaga Benteng/ }).click();
await p.getByRole('button', { name: 'Coba dengan soal contoh' }).click();
await p.getByRole('button', { name: /Jawab soal/ }).waitFor({ timeout: 60_000 });
cek('kartu Jaga Benteng: soal contoh langsung membuka gamenya', new URL(p.url()).pathname === '/refleksi/');
for (const [alamat, siap] of [['/refleksi/', 'button'], ['/', 'link'], ['/eduverse', 'button'], ['/tata-surya/', 'button'], ['/racing/', 'button'], ['/city/', 'button'], ['/ekspedisi/', 'button'], ['/ekspedisi/?kode=ZZZZZZ', 'button']]) {
  await p.goto(`${WEB}${alamat}`);
  await p.getByRole(siap).first().waitFor();
  cek(`${alamat} tidak memberi siswa jalan ke Dashboard Guru`, !(await p.locator('a[href*="guru"]').count()) && !(await p.getByText(/sebagai guru/i).count()));
}
cek('datang dengan kode: tanpa tombol demo', !(await p.getByText(/demo/i).count()));
cek('tanpa galat JavaScript', !galat.length, galat);
await b.close();
for (const s of [edu, eks, ts, rc, ct]) await api(`/sessions/${s.id}`, 'DELETE');
await api('/questions/delete', 'POST', { ids });
console.log(gagal ? `GAGAL ${gagal}` : 'LULUS — katalog');
process.exit(gagal ? 1 : 0);
