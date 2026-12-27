/**
 * Uji podium stadion: juara 1–3 berlari masuk & naik podium, SEMUA siswa lain menonton di tribun dengan karakter asli,
 * dan guru memutar Lagu Juara dari perangkatnya sendiri tepat saat juara 1 diumumkan.
 * 33 siswa: 31 lewat protokol siswa + 2 browser (satu penonton, satu juara).
 * Variabel: BASE_URL, WEB_URL, TEACHER_REGISTRATION_CODE, SHOTS (opsional).
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { io } from 'socket.io-client';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const WEB = process.env.WEB_URL ?? BASE;
const SHOTS = process.env.SHOTS ?? '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let gagal = 0;
const step = async (name, fn) => {
  try {
    const v = await fn();
    console.log(`  ✔ ${name}${typeof v === 'string' ? ` — ${v}` : ''}`);
  } catch (e) {
    gagal++;
    console.log(`  ✘ ${name}: ${String(e.message).split('\n')[0]}`);
  }
};
const must = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
/** Berkas WAV nada sederhana (bukan lagu siapa pun) sebagai pengganti lagu guru. */
function wav(detik) {
  const rate = 8000;
  const n = rate * detik;
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0), b.writeUInt32LE(36 + n * 2, 4), b.write('WAVEfmt ', 8), b.writeUInt32LE(16, 16), b.writeUInt16LE(1, 20), b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24), b.writeUInt32LE(rate * 2, 28), b.writeUInt16LE(2, 32), b.writeUInt16LE(16, 34), b.write('data', 36), b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin((i / rate) * 440 * 2 * Math.PI) * 6000), 44 + i * 2);
  return b;
}

const browsers = [];
const bots = [];
try {
  console.log(`EDUVERSE uji podium stadion → frontend ${WEB} · backend ${BASE}`);
  const email = `guru-tribun-${Date.now()}@sekolah.id`;
  const call = async (path, body, token) => (await fetch(`${BASE}/api${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) })).json();
  await call('/auth/register', { email, password: 'tribun-pass-1', name: 'Bu Tribun', registrationCode: process.env.TEACHER_REGISTRATION_CODE || undefined });
  const { token } = await call('/auth/login', { email, password: 'tribun-pass-1' });
  const soal = { subject: 'IPAS', grade: 5, phase: 'C', topic: 'Final', learningOutcome: '', type: 'pg', prompt: 'Soal final', options: ['a', 'b'], right: [], key: { type: 'pg', index: 0 }, explanation: '', difficulty: 'sedang', points: 10, world: 'semua' };
  await call('/questions/import/commit', { filename: 'x', duplicateMode: 'lewati', questions: [soal] }, token);
  const sess = await call('/sessions', { title: 'Final', className: '6J', settings: { requireApproval: false } }, token);
  must(sess.code, sess);

  const bot = async (absen) => {
    const s = io(`${BASE}/play`, { transports: ['websocket'], forceNew: true });
    bots.push(s);
    const ack = (ev, d) => s.timeout(15000).emitWithAck(ev, d);
    await new Promise((r) => s.once('connect', r));
    await ack('join', { code: sess.code });
    const nama = `Siswa ${String.fromCharCode(65 + Math.floor(absen / 26))}${String.fromCharCode(65 + (absen % 26))}`;
    const c = await ack('identity:claim', { absen, nama });
    must(c.ok, `bot gagal masuk: ${c.error}`);
    await ack('avatar:set', { karakter: absen % 20, kulit: absen % 4 });
  };
  const student = async (absen, nama, device, warna) => {
    const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
    browsers.push(b);
    const page = await (await b.newContext({ ...device, deviceScaleFactor: 1 })).newPage();
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push(e.message));
    await page.goto(`${WEB}/?kode=${sess.code}&debug=1`);
    await page.getByRole('button', { name: 'MAIN', exact: true }).click({ force: true, timeout: 40000 });
    await page.getByPlaceholder('mis. 7').fill(String(absen));
    await page.getByPlaceholder('mis. Raka').fill(nama);
    await page.getByRole('button', { name: 'Simpan' }).click();
    await page.locator(`.char-card[data-karakter="${warna}"]`).click();
    await page.getByRole('button', { name: 'SIAP!' }).click();
    await page.getByText('Ruang Tunggu').waitFor({ timeout: 30000 });
    return page;
  };
  // Tanpa jawaban, urutan ditentukan nomor absen: juara = absen 1, 2, 3 (Citra di browser = juara 3)
  const [fan, juara] = await Promise.all([
    student(10, 'Raka', devices['Pixel 7 landscape'], 7),
    student(3, 'Citra', devices['Pixel 7'], 15),
    ...Array.from({ length: 33 }, (_, i) => i + 1).filter((a) => a !== 10 && a !== 3).map(bot),
  ]);
  await call(`/sessions/${sess.id}/start`, {}, token);
  await new Promise((r) => setTimeout(r, 6000));
  await call(`/sessions/${sess.id}/end`, {}, token);

  const tb = await chromium.launch();
  browsers.push(tb);
  const guru = await (await tb.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await guru.addInitScript(() => {
    // catat elemen audio yang dibuat halaman guru
    const A = window.Audio;
    window.__audio = [];
    window.Audio = function (src) {
      const a = new A(src);
      window.__audio.push(a);
      return a;
    };
  });
  await step('Guru memilih Lagu Juara dari perangkatnya (tidak diunggah)', async () => {
    const unggah = [];
    guru.on('request', (r) => r.method() !== 'GET' && r.url().includes('/api/') && unggah.push(r.url()));
    await guru.goto(`${WEB}/guru/#/masuk`);
    await guru.getByPlaceholder('nama@sekolah.sch.id').fill(email);
    await guru.getByPlaceholder('Minimal 8 karakter').fill('tribun-pass-1');
    await guru.getByRole('button', { name: 'Masuk', exact: true }).click();
    await guru.getByRole('heading', { name: 'Ujian', exact: true }).waitFor({ timeout: 15000 });
    await guru.goto(`${WEB}/guru/#/sesi/${sess.id}`);
    await guru.getByRole('button', { name: 'Lagu Juara' }).click({ timeout: 20000 });
    await guru.locator('[data-field=lagu]').setInputFiles({ name: 'lagu-kelas.wav', mimeType: 'audio/wav', buffer: wav(90) });
    await guru.locator('[data-field=mulai]').fill('12');
    if (SHOTS) await guru.screenshot({ path: `${SHOTS}/t0-lagu.png` });
    await guru.getByRole('button', { name: 'Simpan', exact: true }).click();
    await guru.getByText('Lagu Juara disimpan').waitFor();
    must(unggah.filter((u) => !u.includes('/auth/')).length === 0, unggah);
  });
  await guru.getByRole('button', { name: /Tampilkan Podium 3D/ }).click();
  const st = (p) => p.evaluate(() => window.__edu?.podiumShow);
  const tunggu = (p, e) => p.waitForFunction((x) => (window.__edu?.podiumShow?.elapsed ?? -1) >= x, e, { timeout: 60000 });
  const foto = async (p, n) => SHOTS && p.screenshot({ path: `${SHOTS}/${n}.png` });

  await step('30 siswa selain juara 1–3 ada di tribun, sama di semua perangkat', async () => {
    await Promise.all([tunggu(fan, 0.2), tunggu(juara, 0.2)]);
    const [a, b] = [await st(fan), await st(juara)];
    must(a.penonton.length === 30 && new Set(a.penonton).size === 30, a.penonton);
    must(JSON.stringify(a.penonton) === JSON.stringify(b.penonton), 'urutan tribun berbeda');
    must(!a.penonton.some((n) => a.juara.map((j) => j.nama).includes(n)), 'juara ikut di tribun');
    must(a.aku === 'Raka' && b.aku === null, `aku ${a.aku}/${b.aku}`);
    return `juara ${a.juara.map((j) => j.nama).join(', ')}; penonton ${a.penonton.length}`;
  });
  await tunggu(fan, 1.2);
  await foto(fan, 't1-tribun');
  await tunggu(fan, 6.8);
  await foto(fan, 't2-lari');
  await step('Juara naik podium satu per satu: 3, lalu 2, lalu 1', async () => {
    await tunggu(fan, 9.5);
    must(JSON.stringify((await st(fan)).diPodium) === '[3]', (await st(fan)).diPodium);
    await tunggu(fan, 16);
    must(JSON.stringify((await st(fan)).diPodium) === '[2,3]', (await st(fan)).diPodium);
  });
  await step('Lagu guru belum berbunyi sebelum juara 1, lalu mulai dari detik pilihan', async () => {
    must(await guru.evaluate(() => window.__audio.at(-1).paused), 'lagu mulai terlalu cepat');
    await tunggu(fan, 23.6);
    const a = await guru.evaluate(() => ({ paused: window.__audio.at(-1).paused, muted: window.__audio.at(-1).muted, t: window.__audio.at(-1).currentTime }));
    must(!a.paused && !a.muted && a.t >= 12 && a.t < 17, a);
    const m = await fan.evaluate(() => window.__edu.music);
    must(m.variant === 'senyap', m);
    return `lagu di detik ${a.t.toFixed(1)}, musik HP ${m.variant}`;
  });
  await tunggu(fan, 26.1);
  await step('Ketiga juara di podium', async () => must(JSON.stringify((await st(fan)).diPodium) === '[1,2,3]', (await st(fan)).diPodium));
  await foto(fan, 't3-juara1');
  await fan.waitForFunction(() => window.__edu.podiumShow.shot === 'stadion', null, { timeout: 15000, polling: 100 });
  await Promise.all([foto(fan, 't8-stadion'), foto(juara, 't8-stadion-potret')]);
  await tunggu(fan, 32);
  await Promise.all([foto(fan, 't4-puncak'), foto(juara, 't4-puncak-potret')]);
  await step('Kamera menyorot tribun, lalu siswa pemilik HP', async () => {
    await fan.waitForFunction(() => window.__edu.podiumShow.shot === 'penonton', null, { timeout: 15000, polling: 100 });
    await Promise.all([foto(fan, 't5-penonton'), foto(juara, 't5-penonton-potret')]);
    await fan.waitForFunction(() => window.__edu.podiumShow.shot === 'aku', null, { timeout: 15000, polling: 100 });
    await foto(fan, 't6-aku');
  });
  await step('Guru menghentikan lagu; Tutup mengembalikan siswa ke arena', async () => {
    await guru.getByRole('button', { name: 'Hentikan lagu' }).click();
    must(await guru.evaluate(() => window.__audio.at(-1).paused), 'lagu masih berbunyi');
    const fps = await fan.evaluate(() => Math.round(window.__edu.fps));
    await fan.locator('[data-testid="podium-lewati"]').click();
    await fan.waitForFunction(() => window.__edu.podiumShow.ended && !window.__edu.podiumShow.penonton.length, null, { timeout: 5000 });
    await fan.waitForTimeout(700);
    await foto(fan, 't7-arena');
    return `FPS SwiftShader ${fps} (bukan angka HP)`;
  });
  await step('Tanpa galat JS', async () => must(!fan.errors.length && !juara.errors.length, [...fan.errors, ...juara.errors].slice(0, 2)));
} catch (e) {
  gagal++;
  console.log(`  ✘ alur: ${String(e.message).split('\n').slice(0, 3).join(' ')}`);
} finally {
  for (const b of bots) b.disconnect();
  await Promise.all(browsers.map((b) => b.close().catch(() => undefined)));
  console.log(gagal ? `\nGAGAL — ${gagal} langkah podium stadion` : '\nLULUS — podium stadion');
  process.exit(gagal ? 1 : 0);
}
