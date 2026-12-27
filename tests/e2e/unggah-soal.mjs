/**
 * Uji ujung-ke-ujung unggah soal gaya CBT lewat UI sungguhan:
 *  guru mengunggah Word (+ berkas kunci terpisah) di Dashboard → memeriksa → menyimpan → siswa membuka soal itu di Dunia Kota
 *  dan menjawab PG bergambar, PG kompleks, serta Benar/Salah per pernyataan → dinilai server.
 * Variabel: BASE_URL, WEB_URL, TEACHER_REGISTRATION_CODE, SHOTS (opsional).
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const JSZip = createRequire(new URL('../../apps/server/package.json', import.meta.url))('jszip');

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const WEB = process.env.WEB_URL ?? BASE;
const CODE = process.env.TEACHER_REGISTRATION_CODE ?? '';
const SHOTS = process.env.SHOTS ?? '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const shot = async (page, n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png` });
let passed = 0;
let total = 0;
const step = async (name, fn) => {
  total++;
  const t0 = Date.now();
  try {
    const v = await fn();
    passed++;
    console.log(`  ✔ ${name} (${Date.now() - t0} ms)`);
    return v;
  } catch (e) {
    console.log(`  ✘ ${name}: ${String(e.message).split('\n').slice(0, 3).join(' ')}`);
    throw e;
  }
};
const must = (c, m) => {
  if (!c) throw new Error(m);
};

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"';
async function docx(text, png) {
  const zip = new JSZip();
  const para = (l) => (l === '<gambar>' ? '<w:p><w:r><w:drawing><a:blip r:embed="rId9"/></w:drawing></w:r></w:p>' : `<w:p><w:r><w:t xml:space="preserve">${l.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</w:t></w:r></w:p>`);
  zip.file('word/document.xml', `<?xml version="1.0"?><w:document ${W}><w:body>${text.split('\n').map(para).join('')}</w:body></w:document>`);
  if (png) {
    zip.file('word/_rels/document.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId9" Target="media/image1.png"/></Relationships>');
    zip.file('word/media/image1.png', png);
  }
  return zip.generateAsync({ type: 'nodebuffer' });
}

const NASKAH = `ULANGAN HARIAN
Nama : ..................
Bagian I: Pilihan Ganda
Berilah tanda silang (X) pada jawaban yang benar!
1. Perhatikan gambar!
<gambar>
Warna gambar itu adalah ....
A. ungu
B. hijau
C. kuning
2. Pilih semua bilangan kelipatan 6.
A. 12
B. 16
C. 18
D. 20
Bacaan untuk soal nomor 3-3
Bu Sari menjual {1/2} loyang kue pada hari Senin.
| Hari | Kue |
| Senin | 24 |
| Selasa | 18 |

3. Benar atau salahkah kalimat berikut?
A. Hari Senin terjual 24 kue.
B. Hari Selasa terjual lebih banyak.
C. Jumlahnya 42 kue.
Bagian II: Uraian
Jawablah pertanyaan berikut!
4. Jelaskan cara menghitungnya!`;
const KUNCI = 'KUNCI JAWABAN\n1. A\n2. A, C\n3. B, S, B';

const browsers = [];
let code = 0;
try {
  console.log(`EDUVERSE uji unggah soal → frontend ${WEB} · backend ${BASE}`);
  const email = `guru-unggah-${Date.now()}@sekolah.id`;
  let token = '';
  const http = async (path, method = 'GET', body) => {
    const r = await fetch(`${BASE}/api${path}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  await http('/auth/register', 'POST', { email, password: 'unggah-123', name: 'Pak Unggah', registrationCode: CODE || undefined });
  token = (await http('/auth/login', 'POST', { email, password: 'unggah-123' })).body.token;

  const tb = await chromium.launch();
  browsers.push(tb);
  const teacher = await (await tb.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true })).newPage();
  const errors = [];
  teacher.on('pageerror', (e) => errors.push(e.message));
  await step('Guru mengunggah Word soal + Word kunci terpisah → semua terbaca, uraian dilewati, gambar terpasang', async () => {
    await teacher.goto(`${WEB}/guru/#/masuk`);
    await teacher.getByPlaceholder('nama@sekolah.sch.id').fill(email);
    await teacher.getByPlaceholder('Minimal 8 karakter').fill('unggah-123');
    await teacher.getByRole('button', { name: 'Masuk', exact: true }).click();
    await teacher.getByRole('heading', { name: 'Ujian', exact: true }).waitFor({ timeout: 15000 });
    await teacher.getByRole('link', { name: 'Bank Soal' }).first().click();
    await teacher.getByRole('button', { name: 'Unggah soal' }).click();
    // gambar PNG kotak ungu 200×120 dibuat di browser
    const png = await teacher.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 200;
      c.height = 120;
      const g = c.getContext('2d');
      g.fillStyle = '#7c3aed';
      g.fillRect(0, 0, 200, 120);
      return c.toDataURL('image/png').split(',')[1];
    });
    await teacher.locator('.modal [data-field=subject]').selectOption('Matematika');
    await teacher.locator('.modal [data-field=grade]').selectOption('5');
    const mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    await teacher.locator('.modal [data-field=file]').setInputFiles([
      { name: 'Kunci.docx', mimeType: mime, buffer: await docx(KUNCI) },
      { name: 'Ulangan Harian.docx', mimeType: mime, buffer: await docx(NASKAH, Buffer.from(png, 'base64')) },
    ]);
    await teacher.getByRole('button', { name: 'Periksa soal' }).click();
    await teacher.getByText('3 siap disimpan').waitFor({ timeout: 15000 }).catch(async (e) => {
      throw new Error(`${e.message.split('\n')[0]} — layar: ${(await teacher.locator('.modal').innerText()).slice(-600)} ${await teacher.locator('.toast').allInnerTexts()}`);
    });
    must((await teacher.locator('.kartu-soal.bad').count()) === 0, 'ada soal bermasalah');
    must((await teacher.locator('.kartu-soal > div > img').count()) === 1, 'gambar tidak terpasang');
    await teacher.getByText('dilewati: nomor 4').waitFor();
    await teacher.waitForTimeout(500);
    await shot(teacher, 'u1-periksa');
    await teacher.getByRole('button', { name: 'Simpan 3 soal ke bank' }).click();
    await teacher.getByText('3 soal baru').waitFor({ timeout: 15000 });
    // langsung dibawa ke paketnya; judul diambil dari nama berkas soal (bukan berkas kunci), urutannya sama dengan naskah
    await teacher.getByRole('heading', { name: 'Ulangan Harian' }).waitFor({ timeout: 10000 });
    must((await teacher.locator('article.soal').count()) === 3, 'isi paket bukan 3 soal');
    must((await teacher.locator('article.soal').nth(1).innerText()).includes('kelipatan 6'), 'urutan soal berubah');
    must((await teacher.locator('article.soal').nth(1).locator('li.kunci').count()) === 2, 'kunci tidak ditandai');
    await shot(teacher, 'u1-paket');
  });
  await step('Tempel jawaban AI (lengkap dengan kalimat pembuka) → langsung terbaca; unggah ulang dikenali sebagai duplikat', async () => {
    await teacher.getByRole('button', { name: 'Unggah soal' }).click();
    await teacher.getByRole('tab', { name: 'Buat dengan AI' }).click();
    await teacher.locator('.modal [data-field=paste]').fill('Tentu! Ini soalnya:\n```\n=== MULAI SOAL ===\n1. Hasil dari {1/2} + {1/4} adalah ....\nA. {3/4}\nB. {2/6}\nKunci: A\nPembahasan: {1/2} = {2/4}.\n\n2. Pilih semua bilangan kelipatan 6.\nA. 12\nB. 16\nC. 18\nD. 20\nKunci: A, C\n=== SELESAI SOAL ===\n```');
    await shot(teacher, 'u2-ai');
    await teacher.getByRole('button', { name: 'Periksa soal' }).click();
    await teacher.getByText('2 siap disimpan').waitFor({ timeout: 15000 });
    await teacher.getByText('1 sudah ada', { exact: true }).waitFor();
    must((await teacher.locator('.kartu-soal .pecahan').count()) >= 4, 'pecahan tidak tampil bersusun');
    await teacher.locator('.modal').getByRole('button', { name: 'Tutup' }).click();
  });
  await step('Editor membuka soal hasil unggah tanpa mengubah kuncinya', async () => {
    const row = teacher.locator('article.soal', { hasText: 'Benar atau salahkah' });
    await row.getByRole('button', { name: 'Ubah' }).click();
    await shot(teacher, 'u2-editor');
    await teacher.locator('.modal').getByRole('button', { name: 'Simpan soal' }).click();
    await teacher.getByText('Soal disimpan').waitFor({ timeout: 10000 });
    const q = (await http('/questions?type=kategori')).body.items[0];
    must(JSON.stringify(q.key) === '{"type":"kategori","values":[0,1,0]}' && q.right.join() === 'Benar,Salah' && q.stimulus.includes('| Senin | 24 |'), JSON.stringify(q));
  });
  await step('Buat paket baru → tulis dua soal dengan menandai jawabannya → ganti judul paket → siap dimainkan dari paket', async () => {
    await teacher.getByRole('link', { name: 'Bank Soal' }).first().click();
    await teacher.getByRole('button', { name: 'Buat paket soal' }).click();
    await teacher.locator('.modal [data-field=title]').fill('Kuis IPAS');
    await teacher.locator('.modal [data-field=subject]').selectOption({ index: 1 });
    await teacher.getByRole('button', { name: 'Buat paket', exact: true }).click();
    await teacher.getByText('Paket ini masih kosong').waitFor({ timeout: 10000 });
    await teacher.getByRole('button', { name: 'Tambah soal' }).click();
    const isi = async (tanya, opsi, benar) => {
      await teacher.locator('.modal [data-field=prompt]').fill(tanya);
      for (const [i, o] of opsi.entries()) await teacher.getByLabel(`Pilihan ${'ABCD'[i]}`, { exact: true }).fill(o);
      await teacher.getByLabel(`Pilihan ${'ABCD'[benar]} benar`).check();
    };
    await teacher.locator('.modal [data-field=prompt]').fill('Belum ditandai');
    await teacher.getByRole('button', { name: 'Simpan soal' }).click();
    await teacher.getByText('Tandai dulu jawaban yang benar').waitFor();
    await isi('Hewan pemakan rumput disebut ....', ['karnivora', 'omnivora', 'herbivora', 'insektivora'], 2);
    await teacher.getByRole('button', { name: 'Simpan, lalu tambah lagi' }).click();
    await teacher.waitForFunction(() => document.querySelector('.modal [data-field=prompt]')?.value === '', null, { timeout: 10000 });
    await isi('Alat gerak ikan adalah ....', ['sirip', 'sayap', 'kaki', 'tangan'], 0);
    await teacher.getByRole('button', { name: 'Simpan soal' }).click();
    await teacher.locator('article.soal').nth(1).waitFor({ timeout: 10000 });
    const kunci = (await http('/questions?search=pemakan')).body.items[0];
    must(kunci.key.index === 2 && kunci.topic === 'Kuis IPAS', JSON.stringify(kunci));
    await teacher.getByRole('button', { name: 'Ubah paket' }).click();
    await teacher.locator('.modal [data-field=title]').fill('Kuis IPAS 1');
    await teacher.getByRole('button', { name: 'Simpan', exact: true }).click();
    await teacher.getByRole('heading', { name: 'Kuis IPAS 1' }).waitFor({ timeout: 10000 });
    must((await http('/questions/paket')).body.items.find((x) => x.topic === 'Kuis IPAS 1')?.n === 2, 'judul paket tidak berubah');
    await teacher.getByRole('button', { name: 'Buat ujian' }).click();
    await teacher.getByText('2 soal = 2 titik misi').waitFor({ timeout: 10000 });
    await teacher.locator('.modal').getByRole('button', { name: 'Batal' }).click();
    await teacher.getByRole('link', { name: 'Bank Soal' }).first().click();
    teacher.once('dialog', (d) => d.accept());
    await teacher.locator('[data-paket="Kuis IPAS 1"]').getByRole('button', { name: 'Hapus' }).click();
    await teacher.locator('[data-paket="Kuis IPAS 1"]').waitFor({ state: 'detached', timeout: 10000 });
    await shot(teacher, 'u2-bank');
  });
  must(!errors.length, `galat Dashboard: ${errors.join(' | ')}`);

  const items = (await http('/questions')).body.items;
  const sess = (await http('/sessions', 'POST', { title: 'Unggah', className: '5A', settings: { questionSource: 'guru', requireApproval: false, secondChance: true }, questionIds: items.map((q) => q.id) })).body;
  await http(`/sessions/${sess.id}/start`, 'POST');

  const sb = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  browsers.push(sb);
  const page = await (await sb.newContext({ ...devices['Pixel 7 landscape'] })).newPage();
  const gErr = [];
  page.on('pageerror', (e) => gErr.push(e.message));
  await step('Siswa masuk ke Dunia Kota', async () => {
    await page.goto(`${WEB}/?kode=${sess.code}&debug=1`);
    const main = page.getByRole('button', { name: 'MAIN', exact: true });
    await main.waitFor({ timeout: 30000 });
    await main.click({ force: true });
    await page.getByPlaceholder('mis. 7').fill('3');
    await page.getByPlaceholder('mis. Raka').fill('Dewi');
    await page.getByRole('button', { name: 'Simpan' }).click();
    await page.locator('.char-card').first().click();
    await page.getByRole('button', { name: 'SIAP!' }).click();
    await page.waitForFunction(() => window.__edu?.scene === 'kota' || document.body.innerText.includes('Ruang Tunggu'), null, { timeout: 30000 });
    const siap = page.getByRole('button', { name: 'SIAP', exact: true });
    if (await siap.count()) await siap.click().catch(() => undefined);
    await page.waitForFunction(() => window.__edu?.scene === 'kota', null, { timeout: 40000 });
  });

  const answers = {
    async pg() {
      must(await page.locator('.soal-gambar').evaluate((i) => i.complete && i.naturalWidth > 0), 'gambar soal tidak tampil');
      await page.locator('.opsi button', { hasText: 'ungu' }).click();
    },
    async pgk() {
      // dulu kurang satu → belum tepat, lalu dilengkapi pada kesempatan kedua
      await page.locator('.opsi button', { hasText: '12' }).click();
      await page.getByRole('button', { name: 'JAWAB' }).click();
      await page.getByText('Pilihanmu belum tepat semua').waitFor({ timeout: 8000 });
      await page.locator('.opsi button', { hasText: '18' }).click();
    },
    async kategori() {
      must((await page.locator('.bacaan table tr').count()) === 3 && (await page.locator('.bacaan .pecahan').count()) === 1, 'bacaan/tabel tidak tampil');
      for (const [i, label] of ['Benar', 'Salah', 'Benar'].entries()) {
        must(await page.getByRole('button', { name: 'JAWAB' }).isDisabled(), 'JAWAB aktif sebelum lengkap');
        await page.locator('.kategori .baris').nth(i).getByRole('button', { name: label }).click();
      }
    },
  };
  const seen = new Set();
  await step('Siswa menjawab PG bergambar, PG kompleks, dan Benar/Salah per pernyataan → semuanya dinilai benar', async () => {
    const tried = new Set();
    while (seen.size < 3) {
      const p = await page.evaluate((skip) => {
        const me = window.__edu.pos;
        return window.__eduDebug.openPoints().filter((q) => !skip.includes(q.id) && q.y < me.y + 1.5).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
      }, [...tried]);
      must(p && tried.size < 12, `titik soal habis (${[...seen]})`);
      tried.add(p.id);
      await page.evaluate(({ x, z }) => window.__eduDebug.goTo(x, z), p);
      await page.waitForFunction(() => !window.__eduDebug.walking() || window.__edu.prompt === 'soal', null, { timeout: 40000 }).catch(() => undefined);
      await page.evaluate(() => window.__eduDebug.stop());
      if ((await page.evaluate(() => window.__edu.prompt)) !== 'soal') continue;
      await page.evaluate(() => window.__eduDebug.action());
      await page.getByRole('button', { name: 'JAWAB' }).waitFor({ timeout: 10000 });
      const kind = (await page.locator('.kategori').count()) ? 'kategori' : (await page.locator('.petunjuk').count()) ? 'pgk' : 'pg';
      await shot(page, `u3-${kind}`);
      await answers[kind]();
      await page.getByRole('button', { name: 'JAWAB' }).click();
      await page.locator('.stempel.benar').waitFor({ timeout: 8000 });
      await shot(page, `u4-${kind}-benar`);
      seen.add(kind);
      await page.getByRole('button', { name: 'LANJUT JELAJAH' }).click();
    }
    must((await page.evaluate(() => window.__edu.score)) > 0, 'skor tetap 0');
  });
  must(!gErr.length, `galat game: ${gErr.join(' | ')}`);
} catch (e) {
  code = 1;
  if (!/^\s*$/.test(e.message)) console.log(`    ${String(e.message).split('\n')[0]}`);
} finally {
  for (const b of browsers) await b.close().catch(() => undefined);
  console.log(`\n${code ? 'GAGAL' : 'LULUS'} — ${passed}/${total} langkah unggah soal`);
  process.exit(code);
}
