/**
 * Ekspedisi Pulau dari Dashboard: Buat ujian → ruang → siswa masuk dengan kode pribadi / kode ruang → nilai masuk ke Hasil & Arsip.
 * GAME=tata-surya / racing / city menguji alur yang sama untuk Jelajah Tata Surya / Djawas Racing / Djawas City Explorer.
 * Butuh server di BASE_URL (guru uji dari setup-teacher.mjs) dan emulator Firebase (lihat firebase.mjs).
 */
import { createRequire } from 'node:module';
let pw;
try {
  pw = createRequire('/opt/node22/lib/node_modules/')('playwright');
} catch {
  pw = await import('playwright');
}
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const GAME = process.env.GAME ?? 'ekspedisi';
const UJI = { ekspedisi: '__ekspedisi', 'tata-surya': '__tatasurya', racing: '__racing', city: '__kota' }[GAME];
const TIM = GAME === 'tata-surya' ? 'Tim Apollo' : 'Tim Merah';
const KOTA = GAME === 'city'; // selalu individu; benar 100%, salah 50% bobot soal
const BALAP = GAME === 'racing'; // satu kesempatan, nilai = benar ÷ jumlah soal, setiap siswa punya jawabannya sendiri
const KONFIG = `window.EKSPEDISI_FIREBASE=${JSON.stringify({ apiKey: 'demo', projectId: 'demo-ekspedisi', databaseURL: 'http://127.0.0.1:9000?ns=demo-ekspedisi-default-rtdb', emulator: { host: '127.0.0.1', auth: 9099, database: 9000 } })}`;
let gagal = 0;
const cek = (n, ok, info = '') => {
  if (!ok) gagal++;
  console.log(`${ok ? '✓' : '✗'} ${n}${ok ? '' : ` → ${JSON.stringify(info)}`}`);
};
let token = '';
const api = async (jalur, { method = 'GET', body } = {}) => {
  const r = await fetch(`${BASE}/api${jalur}`, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok) throw new Error(`${jalur}: ${d.error}`);
  return d;
};
token = (await api('/auth/login', { method: 'POST', body: { email: process.env.TEACHER_EMAIL ?? 'guru@sekolah.id', password: process.env.TEACHER_PASSWORD ?? 'rahasia123' } })).token;
const cap = (Date.now().toString(36).slice(-3) + Math.random().toString(36).slice(2, 5)).toUpperCase(); // unik juga bila dua game diuji bersamaan
const KELAS = `6${cap}`;
const PAKET = `Ekspedisi ${cap}`;
const dasar = { subject: 'IPAS', grade: 6, topic: PAKET, difficulty: 'sedang', points: 10, explanation: '', stimulus: '', right: [] };
await api('/questions/import/commit', {
  method: 'POST',
  body: {
    filename: 'uji',
    duplicateMode: 'tambah',
    questions: [
      { ...dasar, type: 'pg', prompt: `${cap} Ibu kota Jawa Barat?`, options: ['Bogor', 'Bandung', 'Cirebon'], key: { type: 'pg', index: 1 } },
      { ...dasar, type: 'pgk', prompt: `${cap} Mana yang genap?`, options: ['2', '3', '4', '5'], key: { type: 'pgk', indices: [0, 2] } },
      { ...dasar, type: 'kategori', prompt: `${cap} Benar atau salah?`, options: ['Es itu dingin', 'Api itu dingin'], right: ['Benar', 'Salah'], key: { type: 'kategori', values: [0, 1] } },
      { ...dasar, type: 'bs', prompt: `${cap} Bumi itu bulat.`, options: [], key: { type: 'bs', value: true } },
      { ...dasar, type: 'isian', prompt: `${cap} 2 + 2 = …`, options: [], key: { type: 'isian', accepted: ['4'] } },
    ],
  },
});
await api('/siswa', { method: 'POST', body: { className: KELAS, siswa: [{ absen: 1, nama: 'Ayu Pertiwi' }, { absen: 2, nama: 'Bima Sakti' }, { absen: 3, nama: 'Cici Lestari' }] } });
const siswa = (await api('/siswa')).items.filter((s) => s.className === KELAS).sort((a, b) => a.absen - b.absen);

const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const galat = [];
const konteks = async (lebar, tinggi) => {
  const c = await b.newContext({ viewport: { width: lebar, height: tinggi }, hasTouch: true, bypassCSP: true });
  c.setDefaultTimeout(20_000);
  await c.route('**/firebase-config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: KONFIG }));
  return c;
};
const halaman = async (c, nama) => {
  const p = await c.newPage();
  p.on('pageerror', (e) => galat.push(`${nama}: ${e.message}`));
  return p;
};
const cg = await konteks(1100, 800);
await cg.addInitScript((t) => location.pathname.startsWith('/guru') && localStorage.setItem('eduverse.guru.token', t), token);
const g = await halaman(cg, 'guru');
const foto = (p, n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : null);

const buatUjian = async (mode) => {
  await g.goto(`${BASE}/guru/#/`);
  await g.getByRole('button', { name: 'Buat ujian' }).click();
  const d = g.locator('.modal');
  const opsi = await d.locator('[data-field=paket] option', { hasText: PAKET }).getAttribute('value');
  await d.locator('[data-field=paket]').selectOption(opsi);
  await d.locator('[data-field=game]').selectOption(GAME);
  if (KOTA) {
    cek('tanpa pilihan individu/kelompok', !(await d.locator('[data-field=mode]').isVisible()) && !(await d.locator('[data-field=tim]').isVisible()) && !(await d.locator('[data-field=kesempatan]').isVisible()));
    await d.locator('[data-field=zona]').selectOption('salju');
    await d.locator('[data-field=bebas]').selectOption('0');
  } else await d.locator('[data-field=mode]').selectOption(mode);
  if (BALAP) {
    await d.locator('[data-field=cup]').selectOption('cosmic');
    cek('pilihan yang tidak berlaku disembunyikan', !(await d.locator('[data-field=kesempatan]').isVisible()) && !(await d.locator('[data-field=penilaian]').isVisible()));
  } else cek('pilihan Cup hanya untuk Djawas Racing', !(await d.locator('[data-field=cup]').isVisible()));
  if (mode === 'kelompok') {
    await d.locator('[data-field=waktu]').fill('2'); // uji coba singkat
    if (!KOTA) await d.locator('[data-field=tim]').selectOption('2');
    await d.getByText('Pengaturan permainan lainnya').click();
    await d.getByText('Siswa masuk dengan satu kode kelas').click();
    await d.locator('[data-field=kelas]').fill(KELAS);
  } else await d.locator(`[data-field="kelas-${KELAS}"]`).check();
  await foto(g, `buat-${mode}`);
  g.once('dialog', (x) => (cek('guru diberi tahu soal isian dilewati', /^1 soal/.test(x.message()), x.message()), x.accept()));
  await d.getByRole('button', { name: 'Buat ujian' }).click();
  await g.waitForURL(new RegExp(`/${GAME}/guru\\.html\\?ujian=`));
  await g.getByRole('button', { name: 'Mulai permainan' }).waitFor();
  return new URL(g.url()).searchParams.get('ujian');
};
const jawab = (p, isi) =>
  p.evaluate(async ([l, u]) => {
    const m = window[u].main;
    const hasil = [];
    for (const [q, pilih] of l) hasil.push((await m.sesi.jawab(q, pilih, m.meta.ulang)).benar);
    return hasil;
  }, [isi, UJI]);
const siap = (p) => p.waitForFunction((u) => window[u]?.main?.meta?.status === 'berjalan', UJI);
const akhiri = async () => {
  await g.getByRole('button', { name: 'Akhiri sesi' }).click();
  await g.getByRole('button', { name: 'Akhiri', exact: true }).click();
  await g.getByRole('button', { name: 'Tutup' }).click();
  await g.waitForFunction(() => document.querySelector('#simpanan').textContent === 'Nilai tersimpan');
};

// ---------- individu, kode pribadi ----------
const id1 = await buatUjian('individu');
cek('kelas dengan kode pribadi: kode ruang tidak ditampilkan', (await g.locator('#kode').count()) === 0 && (await g.getByText('Kode pribadi di kartu siswa').count()) === 1);
await foto(g, 'ruang-individu');
const [ca, cb] = await Promise.all([konteks(740, 360), konteks(740, 360)]);
const [a, c] = [await halaman(ca, 'Ayu'), await halaman(cb, 'Bima')];
// Ayu dari halaman depan Djawas EduPlay, Bima langsung dari halaman Ekspedisi
await a.goto(`${BASE}/?kode=${siswa[0].code}`);
await a.getByRole('button', { name: 'MAIN', exact: true }).dispatchEvent('click', undefined, { timeout: 40_000 }); // tombolnya berdenyut
await a.waitForURL(new RegExp(`/${GAME}/\\?kode=`), { timeout: 30_000 });
cek('kode dari halaman depan membuka game yang benar', true);
for (const [p, s] of [[a, siswa[0]], [c, siswa[1]]]) {
  await p.goto(`${BASE}/${GAME}/?kode=${s.code}&uji&grafis=rendah`);
  await p.waitForFunction((n) => document.querySelector('.sapa')?.textContent.includes(n), s.nama);
}
const masukMain = async (p) => {
  await p.getByRole('button', { name: 'MASUK', exact: true }).click();
  await p.locator(BALAP || KOTA ? '[data-pembalap="12"]' : '[data-karakter="30"]').click({ timeout: 40_000 });
  await p.getByRole('button', { name: KOTA ? 'MASUK KOTA' : BALAP ? 'BALAPAN' : 'MAIN', exact: true }).click();
};
cek('kode pribadi: nama dikenali, isian nama disembunyikan', !(await a.locator('#nama').isVisible()));
cek('kartu nama memuat nomor absen dan tombol MASUK siap', /Nomor absen\s*\d+/.test(await a.locator('.sapa').innerText()) && (await a.getByRole('button', { name: 'MASUK', exact: true }).isEnabled()));
await a.screenshot({ path: `${process.env.SHOTS ?? '/tmp'}/kartu-nama.png` });
await foto(a, 'lobi-kode-pribadi');
await Promise.all([a, c].map(masukMain));
await g.waitForFunction(() => document.querySelector('#jumlah').textContent.startsWith('2 siswa'));
await g.getByRole('button', { name: 'Mulai permainan' }).click();
await Promise.all([a, c].map(siap));
if (KOTA) cek('zona dan jelajah bebas mengikuti pilihan guru', (await a.evaluate(() => `${__kota.main.meta.zona} ${__kota.main.meta.bebas}`)) === 'salju false');
if (BALAP) cek('Cup pilihan guru dimainkan', (await a.evaluate(() => __racing.main.cup.id)) === 'cosmic');
cek('jawaban Ayu', JSON.stringify(await jawab(a, [['q1', 'B'], ['q2', 'A,C'], ['q3', 'B,S'], ['q4', 'A']])) === '[true,true,true,true]');
if (BALAP) {
  await a.bringToFront();
  await a.waitForFunction(() => __racing.main.fase === 'balap', null, { timeout: 30_000 });
  await a.evaluate(() => { const b = __racing.main.balap; b.loncat(b.total - 12, { v: 26 }); });
  cek('bonus finis tercatat lewat Firebase', await a.waitForFunction(() => document.querySelector('#skor').textContent === '500').then(() => true, () => false), await a.textContent('#skor'));
}
// login guru habis di tengah ujian: halaman pengatur permainan tidak boleh terlempar ke halaman masuk
await g.evaluate(() => localStorage.setItem('eduverse.guru.token', 'kedaluwarsa'));
await jawab(c, [['q1', 'A'], ['q1', 'B'], ['q2', 'A'], ['q2', 'A,B']]);
cek('login guru habis: diberi tahu tanpa meninggalkan permainan', (await g.waitForFunction(() => /Login habis/.test(document.querySelector('#simpanan').textContent), null, { timeout: 35_000 }).then(() => true, () => false)) && g.url().includes('guru.html?ujian=') && (await g.getByRole('button', { name: 'Akhiri sesi' }).count()) === 1);
await g.evaluate((t) => localStorage.setItem('eduverse.guru.token', t), token);
await akhiri();
await foto(g, 'ruang-selesai');
const h1 = await api(`/sessions/${id1}/hasil`);
const nilai = (h, n) => h.baris.find((x) => x.nama === n);
if (BALAP) {
  cek('Ayu 100; Bima 0 (jawaban pertama salah, tidak ada kesempatan kedua)', nilai(h1, 'Ayu Pertiwi').nilai === 100 && nilai(h1, 'Bima Sakti').nilai === 0, h1.baris);
  cek('Poin Game dan Peringkat Balap terpisah dari nilai', nilai(h1, 'Ayu Pertiwi').balap?.poin === 500 && nilai(h1, 'Ayu Pertiwi').balap?.ke === 1 && nilai(h1, 'Bima Sakti').balap?.ke === 2, h1.baris);
  const csv = await (await fetch(`${BASE}/api/sessions/${id1}/export.csv`, { headers: { authorization: `Bearer ${token}` } })).text();
  cek('ekspor memuat kolom rekap balapan', /No Absen.*Soal Terjawab.*Benar.*Salah.*Nilai Ujian \(0-100\).*Poin Game.*Peringkat Balap/.test(csv) && /Ayu Pertiwi.*500/.test(csv), csv.slice(0, 400));
} else if (KOTA) {
  const [ayu, bima] = [nilai(h1, 'Ayu Pertiwi'), nilai(h1, 'Bima Sakti')];
  cek('Ayu 100; Bima 25 (2 dari 4 soal dijawab, semuanya salah = separuh bobot)', ayu.nilai === 100 && bima.nilai === 25 && bima.benar === 0 && bima.dijawab === 2, h1.baris);
  // upah misi, ditambah uang jalanan kecil bila kebetulan bertemu satwa baru
  const upah = (x, n) => x.balap?.poin >= n && x.balap.poin <= n + 60;
  cek('Uang Kota terpisah dari nilai', upah(ayu, 600) && ayu.balap?.ke === 1 && upah(bima, 120) && bima.balap?.ke === 2, h1.baris);
  const csv = await (await fetch(`${BASE}/api/sessions/${id1}/export.csv`, { headers: { authorization: `Bearer ${token}` } })).text();
  cek('ekspor memuat kolom rekap kota', /No. Absen.*Nama.*Progres.*Benar.*Salah.*Nilai Ujian \(0-100\).*Uang Kota/.test(csv) && /Bima Sakti.*2\/4.*0.*2.*25.*120/.test(csv), csv.slice(0, 400));
  await api(`/sessions/${id1}/sinkron`, { method: 'POST' });
  cek('perbarui kunci tidak mengubah nilai yang sudah benar', nilai(await api(`/sessions/${id1}/hasil`), 'Bima Sakti').nilai === 25);
} else cek('Ayu 100; Bima 12,5 (benar di kesempatan kedua, 1 dari 4 soal)', nilai(h1, 'Ayu Pertiwi').nilai === 100 && nilai(h1, 'Bima Sakti').nilai === 12.5, h1.baris);
cek('Cici tidak ikut', !nilai(h1, 'Cici Lestari').ikut);
await g.getByRole('link', { name: 'Hasil dan nilai' }).click();
await g.locator('[data-nilai="Ayu Pertiwi"]').waitFor();
await foto(g, 'hasil');
cek('Hasil di Dashboard memuat nilainya', /100/.test(await g.locator('[data-nilai="Ayu Pertiwi"]').innerText()));
const kirim = await fetch(`${BASE}/api/sessions/${id1}/ekspedisi`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ status: 'selesai', mulai: 1, siswa: [] }) });
cek('kiriman kosong tidak menghapus hasil yang sudah tersimpan', kirim.status === 409);

// ---------- kelompok, kode ruang ----------
const id2 = await buatUjian('kelompok');
const kode = (await g.textContent('#kode')).trim();
await foto(g, 'ruang-kelompok');
const tim = { Ayu: TIM, Bima: TIM };
for (const [p, n, no] of [[a, 'Ayu', 1], [c, 'Bima', 2]]) {
  await p.waitForSelector('.layar-lobi'); // ruang lama dibersihkan setelah nilainya tersimpan: siswa kembali ke lobi
  await p.goto(`${BASE}/${GAME}/?kode=${kode}&uji&grafis=rendah`);
  if (!KOTA) await p.getByRole('radio', { name: tim[n] }).click();
  await p.fill('#nama', n);
  await p.fill('#absen', String(no));
  await masukMain(p);
}
await g.waitForFunction(() => document.querySelector('#jumlah').textContent.startsWith('2 siswa'));
await g.getByRole('button', { name: 'Mulai permainan' }).click();
await Promise.all([a, c].map(siap));
await jawab(a, [['q1', 'B']]);
await jawab(c, [['q4', 'A']]);
await akhiri();
const h2 = await api(`/sessions/${id2}/hasil`);
if (BALAP) cek('mode Cup: nilai tiap siswa dari jawabannya sendiri (1 dari 4 soal)', nilai(h2, 'Ayu').nilai === 25 && nilai(h2, 'Bima').nilai === 25, h2.baris);
else if (KOTA) cek('kode ruang: nilai tiap siswa dari jawabannya sendiri', nilai(h2, 'Ayu').nilai === 25 && nilai(h2, 'Bima').nilai === 25, h2.baris);
else cek('kelompok: semua anggota mendapat nilai tim (2 dari 4 soal)', nilai(h2, 'Ayu').nilai === 50 && nilai(h2, 'Bima').nilai === 50, h2.baris);
const arsip = JSON.stringify(await api('/arsip'));
cek('Arsip Nilai memuat ujian individu, bukan permainan kelompok', arsip.includes(id1) && arsip.includes(id2) === KOTA, arsip.slice(0, 300));

// setelah nilai diunduh, ujian yang selesai dihapus dari halaman Hasil; bank soal & siswa tetap ada
for (const id of [id1, id2]) {
  await g.goto('about:blank');
  await g.goto(`${BASE}/guru/#/sesi/${id}/hasil`);
  g.once('dialog', (x) => x.accept());
  await g.getByRole('button', { name: 'Hapus ujian' }).click();
  await g.getByText('Ujian dihapus.').waitFor();
}
const sisa = JSON.stringify(await api('/sessions'));
cek('ujian selesai bisa dihapus dari Hasil', !sisa.includes(id1) && !sisa.includes(id2));
await api('/siswa/hapus', { method: 'POST', body: { ids: siswa.map((s) => s.id) } });
cek('tanpa galat JavaScript', !galat.length, galat);
await b.close();
console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS');
process.exit(gagal ? 1 : 0);
