/**
 * Gangguan sinyal yang biasa terjadi di kelas, EDUVERSE di layar HP: HP putus tepat saat guru menekan Mulai, balasan server terlambat
 * lalu JAWAB ditekan lagi, dan guru menjeda saat soal terbuka. Tidak satu pun boleh menghanguskan kesempatan menjawab.
 * BAGIAN=mulai / BAGIAN=soal: satu bagian saja (bisa dijalankan bersamaan). Variabel: BASE_URL, WEB_URL, TEACHER_EMAIL, TEACHER_PASSWORD (guru dari setup-teacher.mjs). Butuh Playwright + Chromium.
 */
import { createRequire } from 'node:module';
import { rute } from './jalan.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const WEB = process.env.WEB_URL ?? BASE;
const BAGIAN = process.env.BAGIAN;
let gagal = 0;
const cek = (n, ok, info = '') => {
  if (!ok) gagal++;
  console.log(`${ok ? '✓' : '✗'} ${n}${ok ? '' : ` → ${JSON.stringify(info)}`}`);
};
let token = '';
const http = async (path, body, method = body ? 'POST' : 'GET') =>
  (await fetch(`${BASE}/api${path}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) })).json();
// guru uji dari tests/setup-teacher.mjs
token = (await http('/auth/login', { email: process.env.TEACHER_EMAIL ?? 'guru@sekolah.id', password: process.env.TEACHER_PASSWORD ?? 'rahasia123' })).token;
const questionIds = [];
for (const n of [1, 2, 3]) questionIds.push((await http('/questions', { subject: 'Uji', grade: 5, topic: 'Sinyal', type: 'pg', prompt: `Soal sinyal ${n}`, options: ['benar', 'salah satu', 'salah dua', 'salah tiga'], key: { type: 'pg', index: 0 }, points: 10 })).id);
const sesi = await http('/sessions', { title: 'Uji Gangguan', className: '5A', settings: { durationMinutes: 20, questionMode: 'misi', worlds: ['kota'], requireApproval: false }, questionIds });

if (!sesi.code) throw new Error(`sesi tidak dibuat: ${JSON.stringify(sesi)}`);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const galat = [];
const siswa = async (absen, nama) => {
  const ctx = await b.newContext({ ...devices['Pixel 7 landscape'] });
  ctx.setDefaultTimeout(20_000);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => galat.push(`${nama}: ${e.message}`));
  p.tahan = false; // true: kiriman server ditahan, seperti sinyal yang sangat lambat
  const antre = [];
  await p.routeWebSocket(/socket\.io/, (ws) => {
    if (p.putus) return void ws.close();
    const srv = ws.connectToServer();
    srv.onMessage((m) => (p.tahan ? antre.push(() => ws.send(m)) : ws.send(m)));
  });
  p.lepas = () => {
    p.tahan = false;
    antre.splice(0).forEach((f) => f());
  };
  await p.goto(`${WEB}/?kode=${sesi.code}&debug=1`);
  await p.getByRole('button', { name: 'MAIN', exact: true }).click({ force: true, timeout: 40_000 });
  await p.getByPlaceholder('mis. 7').fill(String(absen)).catch(async (e) => { await p.screenshot({ path: process.env.FOTO_GAGAL ?? '/tmp/gagal.png' }); throw e; });
  await p.getByPlaceholder('mis. Raka').fill(nama);
  await p.getByRole('button', { name: 'Simpan' }).click();
  await p.locator('.char-card').first().click();
  await p.getByRole('button', { name: 'SIAP!' }).click();
  await p.getByText('Ruang Tunggu').waitFor({ timeout: 40_000 });
  return p;
};
const jadi = (p, f, arg, timeout = 15_000) => p.waitForFunction(f, arg, { timeout, polling: 100 }).then(() => true, () => false);
/** Berjalan ke misi terdekat yang belum selesai dan buka soalnya. */
const bukaMisi = async (p) => {
  const t = await p.evaluate(() => {
    const [me, d] = [window.__edu.pos, window.__eduDebug];
    return [...d.openPoints(), ...d.vendorMissions()].sort((a, c) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(c.x - me.x, c.z - me.z))[0];
  });
  for (const batas = Date.now() + 90_000; (await p.evaluate(() => window.__edu.promptId)) !== t.id; ) {
    if (Date.now() > batas) throw new Error(`titik ${t.id} tidak tercapai`);
    for (const belok of rute('kota', await p.evaluate(() => window.__edu.pos), t) ?? [t]) {
      await p.evaluate(({ x, z }) => window.__eduDebug.goTo(x, z), belok);
      const ok = await jadi(p, (k) => window.__edu.promptId === k || !window.__eduDebug.walking(), t.id, 4000);
      if (!ok || (await p.evaluate(() => window.__edu.promptId)) === t.id) break;
    }
  }
  await p.evaluate(() => window.__eduDebug.stop());
  await p.waitForTimeout(300);
  await p.locator('.action-btn').click({ force: true });
  if (t.id.startsWith('V')) await p.getByRole('button', { name: 'TERIMA MISI' }).click();
  await p.getByRole('button', { name: 'JAWAB' }).waitFor();
};
const pilih = (p, teks) => p.locator('.opsi button:not([disabled])', { hasText: teks }).first().click();
const JAWAB = (p) => p.getByRole('button', { name: 'JAWAB' }).click();
const setengah = (p, t = 12_000) => p.getByText('poinnya setengah').waitFor({ timeout: t }).then(() => true, () => false);

const [ani, budi] = await Promise.all([BAGIAN !== 'soal' && siswa(1, 'Ani'), BAGIAN !== 'mulai' && siswa(2, 'Budi')]);
if (ani) {
  ani.putus = true;
  await ani.context().setOffline(true);
  await ani.evaluate(() => window.__eduDebug.dropConnection());
}
await http(`/sessions/${sesi.id}/start`, {});
const sejak = Date.now();

if (budi) {
  cek('siswa masuk dunia saat dimulai', await jadi(budi, () => window.__edu?.scene === 'kota', null, 40_000));
  // ---------- balasan server terlambat ----------
  await bukaMisi(budi);
  await pilih(budi, 'salah satu');
  budi.tahan = true;
  await JAWAB(budi);
  await budi.getByText('Server tidak menjawab').waitFor();
  budi.lepas();
  await JAWAB(budi);
  cek('JAWAB ditekan lagi setelah balasan terlambat: masih ada kesempatan kedua', await setengah(budi), await budi.locator('.soal').innerText());
  if (await budi.getByRole('button', { name: 'LANJUT JELAJAH' }).count()) await budi.getByRole('button', { name: 'LANJUT JELAJAH' }).click();
  else {
    await pilih(budi, 'benar');
    budi.tahan = true;
    await JAWAB(budi);
    await budi.getByText('Server tidak menjawab').waitFor();
    budi.lepas();
    await JAWAB(budi);
    cek('jawaban benar yang balasannya terlambat: hasilnya tetap tampil', await budi.locator('.soal').getByText('MISI SELESAI!').waitFor({ timeout: 8000 }).then(() => true, () => false), await budi.locator('.soal').innerText());
    await budi.getByRole('button', { name: /LANJUT JELAJAH|Tutup soal/ }).first().click();
  }
  cek('poin tidak dobel', await jadi(budi, () => window.__edu.score === 5, null, 5000), await budi.evaluate(() => window.__edu.score));

  // ---------- guru menjeda saat soal terbuka ----------
  await bukaMisi(budi);
  await http(`/sessions/${sesi.id}/pause`, {});
  await budi.waitForTimeout(800);
  await http(`/sessions/${sesi.id}/resume`, {});
  await budi.waitForTimeout(800);
  await pilih(budi, 'benar');
  await JAWAB(budi);
  cek('soal yang terbuka saat jeda bisa dijawab setelah Lanjutkan', await budi.locator('.soal').getByText('MISI SELESAI!').waitFor({ timeout: 8000 }).then(() => true, () => false), await budi.locator('.soal').innerText().catch(() => ''));
  if (await budi.getByRole('button', { name: 'LANJUT JELAJAH' }).count()) await budi.getByRole('button', { name: 'LANJUT JELAJAH' }).click();
  else await budi.getByRole('button', { name: 'Tutup soal' }).click();

  // ---------- sinyal putus saat soal terbuka ----------
  await bukaMisi(budi);
  const putusKe = await budi.evaluate(() => window.__edu.net.reconnects);
  await budi.evaluate(() => window.__eduDebug.dropConnection());
  await jadi(budi, (n) => window.__edu.net.connected && window.__edu.net.reconnects > n, putusKe);
  await budi.waitForTimeout(800);
  await pilih(budi, 'benar');
  const tekan = Date.now();
  await JAWAB(budi);
  cek('soal yang terbuka saat sinyal putus bisa dijawab setelah tersambung', await budi.locator('.soal').getByText('MISI SELESAI!').waitFor({ timeout: 20_000 }).then(() => true, () => false), await budi.locator('.soal').innerText().catch(() => ''));
  console.log(`  dijawab ${Date.now() - tekan} ms setelah JAWAB`);

  // ---------- memori grafis habis ----------
  await budi.evaluate(() => ((window.tandaLama = true), document.getElementById('scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()));
  cek('memori grafis habis: halaman dimuat ulang sendiri', await jadi(budi, () => !window.tandaLama && !!document.querySelector('button')));
  await budi.getByRole('button', { name: 'MAIN', exact: true }).click({ force: true, timeout: 40_000 });
  cek('masuk lagi ke dunia dengan poin utuh', await jadi(budi, () => window.__edu?.scene === 'kota' && window.__edu.score === 25, null, 40_000), await budi.evaluate(() => [window.__edu?.scene, window.__edu?.score]));
}
if (ani) {
  // ---------- HP Ani tidur lebih dari semenit (lewat batas pemulihan otomatis Socket.IO), lalu menyala lagi ----------
  await ani.waitForTimeout(Math.max(0, 75_000 - (Date.now() - sejak)));
  cek('HP Ani memang terputus selama hitungan mundur', await ani.evaluate(() => !window.__edu.net.connected && window.__edu.scene === 'lobi'), await ani.evaluate(() => [window.__edu.net, window.__edu.scene]));
  ani.putus = false;
  await ani.context().setOffline(false);
  cek('HP yang putus saat Mulai menyusul masuk dunia sendiri', await jadi(ani, () => window.__edu?.scene === 'kota', null, 30_000), await ani.evaluate(() => [window.__edu?.scene, window.__edu?.status, document.body.innerText.slice(0, 80)]));
  await ani.close();
}

cek('tanpa galat JavaScript', !galat.length, galat);
await http(`/sessions/${sesi.id}/end`, {});
await b.close();
console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS');
process.exit(gagal ? 1 : 0);
