/**
 * Gangguan yang biasa terjadi di kelas, dengan browser terpisah dan Firebase (emulator): ganti HP, HP dipakai bergantian, sinyal putus,
 * tanda hadir terhapus, tablet guru dimuat ulang, galat gambar, memori grafis habis, dan tombol ditekan sembarangan.
 * Butuh emulator (lihat firebase.mjs). GAME=tata-surya untuk Jelajah Tata Surya. BASE bawaan: vite preview port 4180 / 4181.
 */
import { createRequire } from 'node:module';
let pw;
try {
  pw = createRequire('/opt/node22/lib/node_modules/')('playwright');
} catch {
  pw = await import('playwright');
}
const GAME = process.env.GAME ?? 'ekspedisi';
const TS = GAME === 'tata-surya';
const U = TS ? '__tatasurya' : '__ekspedisi';
const BASE = process.env.BASE ?? `http://localhost:${TS ? 4181 : 4180}/${GAME}/`;
const KONFIG = `window.EKSPEDISI_FIREBASE=${JSON.stringify({ apiKey: 'demo', projectId: 'demo-ekspedisi', databaseURL: 'http://127.0.0.1:9000?ns=demo-ekspedisi-default-rtdb', emulator: { host: '127.0.0.1', auth: 9099, database: 9000 } })}`;
let gagal = 0;
const cek = (n, ok, info = '') => {
  if (!ok) gagal++;
  console.log(`${ok ? '✓' : '✗'} ${n}${ok ? '' : ` → ${JSON.stringify(info)}`}`);
};
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const galat = [];
const buka = async (nama, width, height) => {
  const c = await b.newContext({ viewport: { width, height }, hasTouch: true });
  c.setDefaultTimeout(25_000);
  await c.route('**/firebase-config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: KONFIG }));
  const p = await c.newPage();
  p.on('pageerror', (e) => galat.push(`${nama}: ${e.message}`));
  return p;
};
const jadi = (p, f, x, timeout = 20_000) => p.waitForFunction(f, x, { timeout }).then(() => true, () => false);

const g = await buka('guru', 1100, 760);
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
const siap = (s, x = 'meta') => jadi(s, ([u, k]) => !!window[u]?.main?.[k], [U, x], 40_000);
const masuk = async (s, nama, absen) => {
  await isi(s, nama, absen);
  await s.getByRole('button', { name: 'MAIN', exact: true }).waitFor();
  if (!(await s.locator('[aria-checked=true][data-karakter]').count())) await s.locator(`[data-karakter="${absen}"]`).click();
  await s.getByRole('button', { name: 'MAIN', exact: true }).click();
  await siap(s);
};
const jawab = (s, q, h) => s.evaluate(([u, q, h]) => window[u].main.sesi.jawab(q, h, true).then((r) => r.benar), [U, q, h]);
const baris = (nama) => g.locator('#peringkat li', { hasText: nama });
const skorGuru = (nama, n) => jadi(g, ([a, b]) => [...document.querySelectorAll('#peringkat li')].some((l) => l.textContent.includes(a) && l.querySelector('.nilai')?.textContent === String(b)), [nama, n]);

let ani = await buka('Ani', 740, 360);
const budi = await buka('Budi', 740, 360);
await Promise.all([masuk(ani, 'Ani', 1), masuk(budi, 'Budi', 2)]);
await g.waitForFunction(() => document.querySelector('#jumlah').textContent.startsWith('2 siswa'));
await g.getByRole('button', { name: 'Mulai permainan' }).click();
await Promise.all([ani, budi].map((s) => siap(s, 'misi')));

// cari kunci tiap soal lewat jawaban Budi supaya uji ini berlaku untuk paket contoh mana pun
const K = {};
for (const q of ['q1', 'q2', 'q3']) K[q] = await budi.evaluate(async ([u, q]) => {
  const { sesi } = window[u].main;
  const r = await sesi.jawab(q, 'A', true);
  return (r.selesai ? r : await sesi.jawab(q, 'B', true)).kunci.k;
}, [U, q]);
const poinBudi = await budi.evaluate((u) => window[u].main.nilai.skor, U);
cek('Ani menjawab benar', await jawab(ani, 'q1', K.q1));
await skorGuru('Ani', 10);

// ---------- HP mati, ganti HP ----------
await ani.context().close();
ani = await buka('Ani HP baru', 740, 360);
await isi(ani, 'Ani', 1);
cek('ganti HP: ditolak dulu dengan petunjuk', await jadi(ani, () => /menekan "Lepas"/.test(document.querySelector('.galat')?.textContent)));
await baris('Ani').getByRole('button', { name: 'Lepas' }).click();
await g.locator('.modal').getByRole('button', { name: 'Lepas', exact: true }).click();
cek('guru melihat jawabannya tetap disimpan', await jadi(g, () => /dilepas, jawabannya disimpan/.test(document.querySelector('#peringkat').textContent)) && (await skorGuru('Ani', 10)));
await masuk(ani, 'Ani', 1);
cek('ganti HP: skor dan soal yang sudah dijawab kembali', await jadi(ani, (u) => window[u].main.nilai?.skor === 10 && window[u].main.jawab.q1?.h1 === true, U));
cek('nama Ani tidak kembar di papan', (await baris('Ani').count()) === 1);

// ---------- satu HP dipakai bergantian ----------
await budi.evaluate((u) => window[u].main.tutup(), U);
await budi.goto('about:blank');
await budi.evaluate(() => 0);
await budi.goto(BASE);
await budi.evaluate(() => sessionStorage.clear());
await masuk(budi, 'Cici', 3);
await siap(budi, 'misi');
cek('HP bergantian: siswa baru mulai dari nol', (await budi.evaluate((u) => Object.keys(window[u].main.jawab).length, U)) === 0);
cek('HP bergantian: nilai siswa sebelumnya tetap ada', (await skorGuru('Budi', poinBudi)) && (await skorGuru('Cici', 0)));

// ---------- sinyal ----------
await budi.context().setOffline(true);
const tertunda = jawab(budi, 'q1', K.q1).catch((e) => e.message);
await budi.waitForTimeout(1500);
await budi.context().setOffline(false);
const hasil = await tertunda;
if (hasil !== true) await jadi(budi, () => true), await budi.waitForTimeout(2500), await jawab(budi, 'q1', K.q1).catch(() => {});
cek('sinyal putus saat menjawab: tetap tercatat setelah tersambung', await skorGuru('Cici', 10), hasil);
await ani.evaluate(async (u) => {
  const { sesi } = window[u].main;
  await sesi.toko.tulis(`${sesi.akar}/hadir/${sesi.uid}`, null);
}, U);
cek('tanda hadir terhapus: terpasang lagi sendiri', await jadi(ani, (u) => window[u].main.hadir?.[window[u].main.sesi.uid] !== true, U, 2000).then(() => jadi(ani, (u) => window[u].main.hadir?.[window[u].main.sesi.uid] === true, U)));
await ani.evaluate(async ([u, k]) => {
  const { sesi } = window[u].main;
  await sesi.toko.perbarui({ [`${sesi.akar}/jawab/${sesi.uid}/q2/p1`]: k, [`${sesi.akar}/jawab/${sesi.uid}/q2/t1`]: { '.sv': 'timestamp' } });
}, [U, K.q2]);
cek('jawaban tanpa hasil dinilai tablet guru', await skorGuru('Ani', 20));

// ---------- tablet guru dimuat ulang ----------
await g.reload();
cek('tablet guru dimuat ulang: papan pulih', (await skorGuru('Ani', 20)) && (await skorGuru('Cici', 10)) && (await skorGuru('Budi', poinBudi)));

// ---------- gambar ----------
const bingkai = (s) => s.evaluate(async (u) => {
  const { mesin } = window[u];
  const r = (mesin.dunia ?? mesin.semesta).renderer;
  const a = r.info.render.frame;
  await new Promise((k) => setTimeout(k, 1500));
  return r.info.render.frame - a;
}, U);
await ani.evaluate((u) => {
  const { mesin } = window[u];
  const asli = mesin.rombongan.gambar;
  mesin.rombongan.gambar = function () {
    mesin.rombongan.gambar = asli;
    throw new Error('galat sengaja');
  };
}, U);
await ani.waitForTimeout(600);
cek('satu galat gambar tidak membekukan permainan', (await bingkai(ani)) > 1 && galat.some((x) => /galat sengaja/.test(x)));
await ani.evaluate((u) => ((window[u].main.tandaLama = true), document.querySelector('#kanvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()), U);
cek('memori grafis habis: masuk lagi sendiri dengan skor utuh', (await jadi(ani, (u) => window[u]?.main && !window[u].main.tandaLama && window[u].main.misi && window[u].main.nilai?.skor === 20, U, 40_000)) && (await bingkai(ani)) > 1);

// ---------- tombol sembarangan ----------
const acak = async (s, ms) => {
  const akhir = Date.now() + ms;
  let buruk = null;
  while (Date.now() < akhir && !buruk) {
    buruk = await s.evaluate(async (u) => {
      const { main, mesin } = window[u];
      const m = main;
      const r = Math.random;
      const tekan = (b) => b && !b.closest('[hidden]') && (b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9 })), setTimeout(() => b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 9 })), r() * 400));
      m.kendali.sx = r() * 2 - 1;
      m.kendali.sy = r() * 2 - 1;
      const semua = [...document.querySelectorAll('.tombol button')];
      tekan(semua[Math.floor(r() * semua.length)]);
      if (r() < 0.25) document.querySelector('.peta')?.click();
      if (r() < 0.3) document.querySelectorAll('.tirai').forEach((x) => /Tutup|Nanti saja/.test(x.textContent) && [...x.querySelectorAll('button')].find((y) => /^(Tutup|Tutup peta|Nanti saja)$/.test(y.textContent))?.click());
      if (r() < 0.2) document.querySelector('.periksa.kuning:not([hidden])')?.click();
      if (r() < 0.15) {
        const d = m.misi?.daftar ?? [];
        const t = d[Math.floor(r() * d.length)];
        if (t) m.pemain.pindah(t.x + 2, t.z);
      }
      await new Promise((k) => setTimeout(k, 120));
      const o = m.saya;
      return [o.x, o.y, o.z, o.arah].every(Number.isFinite) && o.y > -60 && o.y < 260 && Math.hypot(o.x, o.z) < 600 ? null : [o.x, o.y, o.z, o.gerak, !!mesin];
    }, U);
  }
  return buruk;
};
const planet = TS ? [0, 1, 2, 3] : [0];
let buruk = null;
for (const i of planet) {
  if (TS) await budi.evaluate(([u, i]) => window[u].main.uji.ke(i), [U, i]);
  buruk ??= await acak(budi, TS ? 6000 : 12_000);
}
cek('tombol ditekan sembarangan: pemain tidak hilang dari peta', !buruk, buruk);
cek('masih bisa menjawab setelahnya', (await jawab(budi, 'q3', K.q3)) === true && (await skorGuru('Cici', 20)));

// ---------- akhir ----------
await g.getByRole('button', { name: 'Akhiri sesi' }).click();
await g.getByRole('button', { name: 'Akhiri', exact: true }).click();
cek('podium tampil di semua HP', (await Promise.all([ani, budi].map((s) => s.waitForSelector('.akhir', { timeout: 40_000 }).then(() => true, () => false)))).every(Boolean));
cek('nilai akhir di HP sama dengan papan guru', /20 poin/.test(await ani.textContent('.ringkas')) && /20 poin/.test(await budi.textContent('.ringkas')), [await ani.textContent('.ringkas'), await budi.textContent('.ringkas')]);
const lain = galat.filter((x) => !/galat sengaja/.test(x));
cek('tanpa galat JavaScript lain', !lain.length, lain);
await b.close();
console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS');
process.exit(gagal ? 1 : 0);
