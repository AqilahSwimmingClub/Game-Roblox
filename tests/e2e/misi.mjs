/**
 * Uji ujung-ke-ujung mode Misi lewat UI: guru mengunggah CSV sederhana → "Buat ujian" → siswa (HP) menuntaskan semua misi
 * (termasuk yang dipegang warga) → Papan Peringkat guru & podium Juara.
 * Variabel: BASE_URL, WEB_URL, TEACHER_REGISTRATION_CODE, SHOTS (opsional). Butuh Playwright + Chromium.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { rute } from './jalan.mjs';

const { portalId, riftExit, worldLayout } = await import('../../packages/shared/dist/index.js');

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const WEB = process.env.WEB_URL ?? BASE;
const CODE = process.env.TEACHER_REGISTRATION_CODE ?? '';
const SHOTS = process.env.SHOTS ?? '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const shot = (page, n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png` });
const must = (c, m) => {
  if (!c) throw new Error(m);
};
let total = 0;
let passed = 0;
const step = async (name, fn) => {
  total++;
  const t0 = Date.now();
  try {
    const v = await fn();
    passed++;
    console.log(`  ✔ ${name} (${Date.now() - t0} ms)`);
    return v;
  } catch (e) {
    console.log(`  ✘ ${name}: ${String(e.message).split('\n')[0]}`);
    throw e;
  }
};

const SOAL = [
  ['Hasil dari 12 × 5 adalah …', '50', '60', '65', '70', 'B', 10],
  ['Ibu kota Jawa Barat adalah …', 'Bandung', 'Semarang', 'Surabaya', 'Serang', 'a', 20],
  ['Hewan bermetamorfosis sempurna adalah …', 'Kucing', 'Ayam', 'Kupu-kupu', 'Ikan', 'Kupu-kupu', 15],
];
const BENAR = ['60', 'Bandung', 'Kupu-kupu'];
const csv = ['pertanyaan,opsi_a,opsi_b,opsi_c,opsi_d,jawaban_benar,poin', ...SOAL.map((r) => r.map((x) => `"${x}"`).join(','))].join('\n');
const browsers = [];
let code = 0;
try {
  console.log(`EDUVERSE uji mode Misi → frontend ${WEB} · backend ${BASE}`);
  const email = `guru-misi-e2e-${Date.now()}@sekolah.id`;
  const reg = await fetch(`${BASE}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'misi-e2e-123', name: 'Pak Misi', registrationCode: CODE || undefined }) });
  must(reg.ok, `daftar guru ${reg.status}`);
  const tb = await chromium.launch();
  browsers.push(tb);
  const teacher = await (await tb.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true })).newPage();
  const errors = [];
  teacher.on('pageerror', (e) => errors.push(e.message));
  teacher.on('dialog', (d) => void d.accept());

  await step('Guru mengunggah CSV sederhana → 3 soal siap → tersimpan sebagai paket', async () => {
    await teacher.goto(`${WEB}/guru/#/masuk`);
    await teacher.getByPlaceholder('nama@sekolah.sch.id').fill(email);
    await teacher.getByPlaceholder('Minimal 8 karakter').fill('misi-e2e-123');
    await teacher.getByRole('button', { name: 'Masuk', exact: true }).click();
    await teacher.getByRole('heading', { name: 'Ujian', exact: true }).waitFor({ timeout: 15000 });
    await teacher.getByRole('link', { name: 'Bank Soal' }).first().click();
    await teacher.getByRole('button', { name: 'Unggah soal' }).click();
    await teacher.locator('.modal [data-field=subject]').selectOption('IPAS');
    await teacher.locator('.modal [data-field=grade]').selectOption('5');
    await teacher.locator('.modal [data-field=file]').setInputFiles([{ name: 'kuis-campuran.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) }]);
    await teacher.getByRole('button', { name: 'Periksa soal' }).click();
    await teacher.getByText('3 siap disimpan').waitFor({ timeout: 15000 });
    await shot(teacher, 'm1-periksa');
    await teacher.getByRole('button', { name: 'Simpan 3 soal ke bank' }).click();
    await teacher.getByRole('heading', { name: 'kuis campuran' }).waitFor({ timeout: 10000 });
  });
  const kode = await step('"Buat ujian" → formulir menyebut 3 soal = 3 titik misi → sesi dibuat', async () => {
    await teacher.getByRole('button', { name: 'Buat ujian' }).first().click();
    await teacher.getByText('3 soal = 3 titik misi').waitFor({ timeout: 10000 });
    await teacher.getByPlaceholder('mis. 5B').fill('5B');
    await teacher.getByText('Guru menyetujui identitas siswa sebelum bermain').click();
    await teacher.locator('.modal').getByRole('button', { name: 'Buat ujian' }).click();
    await teacher.locator('.kode').first().waitFor({ timeout: 15000 });
    await teacher.getByText('Terhubung langsung').waitFor({ timeout: 15000 });
    return (await teacher.locator('.kode').first().innerText()).trim();
  });

  const sb = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  browsers.push(sb);
  const page = await (await sb.newContext({ ...devices['Pixel 7 landscape'] })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await step('Siswa masuk dengan nomor absen & nama; guru memulai → langsung di Dunia Kota, 3 misi tersebar di dunia yang tersambung', async () => {
    await page.goto(`${WEB}/?kode=${kode}&debug=1`);
    await page.getByRole('button', { name: 'MAIN', exact: true }).click({ force: true, timeout: 30000 });
    await page.getByPlaceholder('mis. 7').fill('8');
    await page.getByPlaceholder('mis. Raka').fill('Dewi');
    await page.getByRole('button', { name: 'Simpan' }).click();
    await page.locator('.char-card').first().click();
    await page.getByRole('button', { name: 'SIAP!' }).click();
    await page.getByText('Ruang Tunggu').waitFor({ timeout: 30000 });
    await page.getByRole('button', { name: 'SIAP', exact: true }).click();
    await teacher.getByRole('button', { name: '▶ Mulai Permainan' }).click();
    await page.waitForFunction(() => window.__edu?.scene === 'kota' && Object.values(window.__edu.sisa ?? {}).reduce((a, b) => a + b, 0) === 3, null, { timeout: 40000 });
    must((await page.evaluate(() => Object.values(window.__edu.sisa).filter((n) => n > 0).length)) === 3, 'tiga soal tidak tersebar di tiga dunia');
    must((await page.locator('.hud-misi').innerText()).includes('(0/3)'), 'pelacak misi bukan 0/3');
  });

  await step('Siswa menuntaskan semua misi: benar, salah lalu benar (setengah), salah dua kali (tanpa poin)', async () => {
    const jawab = async (teks) => {
      await page.locator('.opsi button:not([disabled])', { hasText: teks }).first().click();
      await page.getByRole('button', { name: 'JAWAB' }).click();
    };
    const rencana = ['benar', 'ulang', 'gagal'];
    const jalanKe = async (dunia, tujuan) => {
      for (const belok of rute(dunia, await page.evaluate(() => window.__edu.pos), tujuan) ?? [tujuan]) {
        await page.evaluate(({ x, z }) => window.__eduDebug.goTo(x, z), belok);
        const ok = await page.waitForFunction(() => !window.__eduDebug.walking(), null, { timeout: 4000, polling: 50 }).catch(() => null);
        if (!ok) return;
      }
    };
    /** Misi dunia ini habis → ikuti petunjuk: berjalan masuk lubang dimensi ke dunia yang masih punya misi. */
    const pindahBilaHabis = async () => {
      const { scene, sisa } = await page.evaluate(() => ({ scene: window.__edu.scene, sisa: window.__edu.sisa }));
      if (sisa[scene]) return scene;
      const ke = Object.keys(sisa).find((w) => sisa[w]);
      await page.waitForFunction(() => /lubang dimensi/i.test(document.querySelector('.hud-misi')?.innerText ?? ''), null, { timeout: 8000 });
      const lubang = worldLayout(scene).living.rifts.find((r) => r.id === portalId(scene, ke));
      for (let i = 0; i < 4; i++) {
        await jalanKe(scene, riftExit(lubang));
        const p = await page.evaluate(() => window.__edu.pos);
        if (Math.hypot(p.x - riftExit(lubang).x, p.z - riftExit(lubang).z) < 3) break;
      }
      await page.evaluate(({ x, z }) => window.__eduDebug.goTo(x, z), lubang);
      await page.waitForFunction((w) => window.__edu.scene === w && window.__edu.misi?.terbuka > 0, ke, { timeout: 40000 });
      await page.evaluate(() => window.__eduDebug.stop());
      await shot(page, `m2-dunia-${ke}`);
      return ke;
    };
    let nilai = 0;
    for (let n = 0; n < 3; n++) {
      const dunia = await pindahBilaHabis();
      const p = await page.evaluate(() => {
        const me = window.__edu.pos;
        const d = window.__eduDebug;
        // Misi warga didahulukan bila ada: setelah selesai, siswa harus tetap bisa berjalan ke misi berikutnya
        return [...d.openPoints(), ...d.vendorMissions()].sort((a, b) => Number(b.id.startsWith('V')) - Number(a.id.startsWith('V')) || Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
      });
      const warga = p.id.startsWith('V');
      // Robot memutari bangunan lewat rute dari peta, bukan berjalan lurus
      const tujuan = p.id; // tepat target ini: warga atau bintang lain yang terlewati di jalan diabaikan
      const batas = Date.now() + 120_000;
      const sampai = () => page.evaluate(() => window.__edu.promptId);
      while ((await sampai()) !== tujuan) {
        const dari = await page.evaluate(() => window.__edu.pos);
        must(Date.now() < batas, `titik ${p.id} (${Math.round(p.x)}, ${Math.round(p.z)}) tidak tercapai dari ${JSON.stringify(dari)}`);
        for (const belok of rute(dunia, dari, p) ?? [p]) {
          await page.evaluate(({ x, z }) => window.__eduDebug.goTo(x, z), belok);
          const ok = await page.waitForFunction((k) => window.__edu.promptId === k || !window.__eduDebug.walking(), tujuan, { timeout: 4000, polling: 50 }).catch(() => null);
          if (!ok || (await sampai()) === tujuan) break; // tersangkut → hitung ulang dari posisi sekarang
        }
      }
      await page.evaluate(() => window.__eduDebug.stop());
      await page.waitForTimeout(300);
      await shot(page, `m2-titik-${n}`);
      if (!warga) must(/MULAI KUIS/i.test(await page.locator('.action-btn').innerText()), 'tombol bukan MULAI KUIS');
      await page.locator('.action-btn').click({ force: true }); // tombolnya berdenyut (animasi), jadi tidak menunggu "diam"
      if (warga) await page.getByRole('button', { name: 'TERIMA MISI' }).click();
      await page.getByRole('button', { name: 'JAWAB' }).waitFor({ timeout: 10000 });
      const teks = await page.locator('.soal .teks').innerText();
      const i = SOAL.findIndex((s) => teks.includes(s[0].slice(0, 12)));
      const salah = SOAL[i].slice(1, 5).filter((o) => o !== BENAR[i]);
      if (rencana[n] === 'benar') {
        await jawab(BENAR[i]);
        nilai += SOAL[i][6];
      } else {
        await jawab(salah[0]);
        await page.getByText('poinnya setengah').waitFor({ timeout: 8000 });
        await jawab(rencana[n] === 'ulang' ? BENAR[i] : salah[1]);
        if (rencana[n] === 'ulang') nilai += Math.round(SOAL[i][6] / 2);
      }
      if (rencana[n] === 'gagal') await page.getByText('misi ini selesai tanpa poin').waitFor({ timeout: 8000 });
      else await page.getByText('MISI SELESAI!').waitFor({ timeout: 8000 });
      await page.waitForTimeout(400);
      await shot(page, `m3-${rencana[n]}`);
      await page.getByRole('button', { name: 'LANJUT JELAJAH' }).click();
      await page.waitForFunction((k) => Object.values(window.__edu.sisa).reduce((a, b) => a + b, 0) === k && window.__edu.misi.selesai === 3 - k, 2 - n, { timeout: 8000 });
    }
    await page.getByText('Semua 3 misi selesai').waitFor({ timeout: 5000 });
    must((await page.evaluate(() => window.__edu.score)) === nilai, `nilai ${await page.evaluate(() => window.__edu.score)} ≠ ${nilai}`);
    await shot(page, 'm4-semua');
  });

  await step('Papan Peringkat guru langsung menampilkan 3/3 misi; "Akhiri & lihat juara" → podium', async () => {
    await teacher.getByRole('link', { name: /Papan Peringkat/ }).click();
    await teacher.locator('[data-absen="8"]', { hasText: '3/3 misi' }).waitFor({ timeout: 10000 });
    await teacher.getByText('Semua siswa sudah tuntas!').waitFor();
    await teacher.getByRole('button', { name: /Akhiri & lihat juara/ }).click();
    await teacher.locator('[data-juara="1"]', { hasText: 'Dewi' }).waitFor({ timeout: 10000 });
    await page.getByText('Misi selesai: 3 dari 3').waitFor({ timeout: 10000 });
    await shot(page, 'm5-hasil');
    await teacher.getByRole('button', { name: /Tampilkan podium di HP siswa/ }).click();
    await page.waitForFunction(() => window.__edu.scene === 'podium', null, { timeout: 40000 });
    await teacher.waitForTimeout(2300);
    await shot(teacher, 'm6-juara');
  });
  must(!errors.length, `galat halaman: ${errors.join(' | ')}`);
} catch (e) {
  code = 1;
  console.log(`    ${String(e.message).split('\n').slice(0, 14).join('\n    ')}`);
} finally {
  for (const b of browsers) await b.close().catch(() => undefined);
  console.log(`\n${code ? 'GAGAL' : 'LULUS'} — ${passed}/${total} langkah mode Misi`);
  process.exit(code);
}
