/**
 * Tugas Refleksi dari awal sampai akhir: guru membuat tugas di dashboard, siswa mengambil soal dengan kode kartu, internet dimatikan,
 * ketiga game dimainkan dan dijawab tanpa internet, Buku Catatan, Kirim Nilai tertunda lalu terkirim sendiri, hasilnya di dashboard.
 *   BASE_URL=http://localhost:3000 TEACHER_EMAIL=… TEACHER_PASSWORD=… [WEB_URL=…] [FOTO=folder] node tests/refleksi/tugas.mjs
 */
import { createRequire } from 'node:module';
let pw;
try {
  pw = createRequire('/opt/node22/lib/node_modules/')('playwright');
} catch {
  pw = await import('playwright');
}
const SERVER = process.env.BASE_URL ?? 'http://localhost:3000';
const WEB = process.env.WEB_URL ?? SERVER;
const FOTO = process.env.FOTO;
const [email, password] = [process.env.TEACHER_EMAIL ?? 'guru@sekolah.id', process.env.TEACHER_PASSWORD ?? 'rahasia123'];
let gagal = 0;
const cek = (n, ok, info = '') => {
  if (!ok) gagal++;
  console.log(`  ${ok ? '✔' : '✘'} ${n}${ok ? '' : ` — ${JSON.stringify(info)}`}`);
};
let token = '';
const api = async (jalur, method = 'GET', body) => {
  const r = await fetch(`${SERVER}/api${jalur}`, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok) throw new Error(`${jalur}: ${d.error}`);
  return d;
};
token = (await api('/auth/login', 'POST', { email, password })).token;
const topik = `Refleksi ${Date.now()}`;
const kelas = `R${Date.now() % 10_000}`;
const dasar = { subject: 'IPAS', grade: 5, topic: topik, type: 'pg', options: ['benar', 'salah satu', 'salah dua'], key: { type: 'pg', index: 0 }, difficulty: 'sedang', points: 10 };
await api('/questions/import/commit', 'POST', { filename: 'uji', duplicateMode: 'tambah', questions: [1, 2, 3, 4].map((i) => ({ ...dasar, prompt: `${topik} nomor ${i}`, explanation: `Pembahasan nomor ${i}` })) });
const ids = (await api('/questions?pageSize=100')).items.filter((q) => q.topic === topik).map((q) => q.id);
await api('/siswa', 'POST', { className: kelas, siswa: [{ nama: 'Rara Rumah', absen: 1 }, { nama: 'Doni Rumah', absen: 2 }] });
const siswa = (await api('/siswa')).items.filter((x) => x.className === kelas);
const [rara, doni] = ['Rara', 'Doni'].map((n) => siswa.find((x) => x.nama.startsWith(n)));

const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const galat = [];
const halaman = async (opsi) => {
  const c = await b.newContext(opsi);
  const p = await c.newPage();
  p.setDefaultTimeout(30_000);
  p.on('pageerror', (e) => galat.push(e.message));
  p.on('dialog', (d) => d.accept());
  return [c, p];
};
const foto = (p, n, penuh = false) => FOTO && p.screenshot({ path: `${FOTO}/refleksi-${n}.png`, fullPage: penuh });

// ───── guru membuat tugas ─────
const [cg, g] = await halaman({ viewport: { width: 1194, height: 834 } });
await cg.addInitScript((t) => location.pathname.startsWith('/guru') && localStorage.setItem('eduverse.guru.token', t), token);
await g.goto(`${WEB}/guru/`);
await g.getByRole('button', { name: 'Buat tugas', exact: true }).click();
await g.selectOption('[data-field=paket]', { label: await g.locator('[data-field=paket] option', { hasText: topik }).first().textContent() });
await g.fill('[data-field=judul]', `PR ${topik}`);
await g.locator('.kaki-dialog').getByRole('button', { name: 'Buat tugas' }).click();
await g.getByText('Pilih minimal satu kelas.').waitFor();
cek('tugas tanpa kelas ditolak dengan pesan jelas', true);
await g.check(`[data-field="kelas-${kelas}"]`);
await foto(g, 'guru-buat');
await g.locator('.kaki-dialog').getByRole('button', { name: 'Buat tugas' }).click();
const pesan = await g.getByLabel('Pesan untuk grup kelas').inputValue();
const kodeTugas = /kode=(\w{6})/.exec(pesan)?.[1];
cek('pesan untuk grup berisi alamat, langkah, dan batas waktu', !!kodeTugas && /Kumpulkan sebelum/.test(pesan) && /Kirim Nilai/.test(pesan), pesan);
await foto(g, 'guru-bagikan');
await g.getByRole('button', { name: 'Tutup' }).click();
const baris = g.locator('[data-tugas]', { hasText: topik });
cek('tugas tampil di daftarnya sendiri, bukan di daftar ujian', /0 dari 2 siswa sudah mengumpulkan/.test(await baris.textContent()) && !(await g.locator('[data-ujian]', { hasText: topik }).count()));
await foto(g, 'guru-beranda', true);

// ───── siswa mengambil soal ─────
const [cs, p] = await halaman({ viewport: { width: 780, height: 360 }, hasTouch: true, isMobile: true });
await p.goto(`${WEB}/refleksi/?kode=${kodeTugas}`);
cek('tautan guru menyebut tugasnya dan meminta kode kartu', (await p.locator('.kartu-masuk h2').textContent()) === `Tugas: PR ${topik}`);
await p.goto(`${WEB}/`);
await p.fill('#kode', rara.code.toLowerCase());
await p.getByRole('button', { name: 'Masuk', exact: true }).click();
await p.waitForURL(/\/refleksi\//);
await p.locator('.siapa b', { hasText: 'Rara Rumah' }).waitFor();
cek('kode kartu di halaman depan membuka tugas rumahnya, nama terisi sendiri', /0\/4/.test(await p.locator('.angka-maju').textContent()));
await p.getByText('Internet boleh dimatikan').waitFor();
await foto(p, 'beranda');

// ───── internet mati, halaman dimuat ulang ─────
await cs.setOffline(true);
await p.reload();
await p.locator('.siapa b', { hasText: 'Rara Rumah' }).waitFor();
cek('tanpa internet: halaman, nama, dan soal tetap ada', /0\/4/.test(await p.locator('.angka-maju').textContent()) && /Tanpa internet/.test(await p.locator('.kepala').textContent()));
cek('gambar game tetap tampil tanpa internet', await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())).then(() => true, () => false)));

const main = async (id) => {
  await p.click(`[data-game=${id}]`);
  await p.waitForFunction(() => document.querySelector('.hud-game')?.game, null, { timeout: 60_000 });
};
const jawab = async (benar) => {
  await p.locator('.tirai .pilihan').first().waitFor({ timeout: 60_000 });
  const nomor = /nomor (\d)/.exec(await p.locator('.tirai').textContent())[1];
  await p.locator('.tirai .pilihan', { hasText: benar ? /benar/ : /salah satu/ }).click();
  await p.locator('.kuis footer .kuning').click();
  const teks = await p.locator('.hasil').textContent();
  cek(`soal nomor ${nomor}: pembahasan tampil setelah ${benar ? 'benar' : 'salah'}`, teks.includes(`Pembahasan nomor ${nomor}`), teks);
  await p.locator('.hasil + footer button').click();
  return nomor;
};
const pulang = async () => {
  await p.goBack();
  await p.locator('.layar.beranda').waitFor();
};
await main('benteng');
await p.getByRole('button', { name: /Jawab soal/ }).click();
await foto(p, 'soal');
const salah = await jawab(false);
await jawabLagi();
await pulang();
cek('Jaga Benteng tanpa internet: dua jawaban tercatat', /2\/4/.test(await p.locator('.angka-maju').textContent()), await p.locator('.angka-maju').textContent());
async function jawabLagi() {
  await p.getByRole('button', { name: /Jawab soal/ }).click();
  await jawab(true);
}
await main('lari');
// pelari dipindah ke dekat gerbang soal pertama; sisanya permainan sungguhan
await p.evaluate(() => {
  const l = document.querySelector('.hud-game').game;
  l.S.kebal = 60;
  l.ke(l.gerbang() - 6);
});
await jawab(true);
await pulang();
cek('Lari Rintangan tanpa internet: gerbang soal tercatat', /3\/4/.test(await p.locator('.angka-maju').textContent()), await p.locator('.angka-maju').textContent());

// ───── Buku Catatan dan Kirim Nilai tanpa internet ─────
await p.getByRole('button', { name: /Buku Catatan \(1\)/ }).click();
const buku = await p.locator('.catatan').textContent();
cek('Buku Catatan memuat soal yang salah beserta pembahasannya', (await p.locator('.catatan').count()) === 1 && buku.includes(`nomor ${salah}`) && buku.includes(`Pembahasan nomor ${salah}`), buku);
await p.fill('[data-catat=belajar]', 'Cara membaca peta');
await p.fill('[data-catat=belum]', 'Skala <b>peta</b>');
await foto(p, 'buku', true);
await p.getByRole('button', { name: 'Kembali' }).click();
await p.getByRole('button', { name: 'Kirim Nilai', exact: true }).click();
cek('sisa soal disebut sebelum mengirim', /Masih ada 1 soal/.test(await p.locator('.kotak-menu').textContent()));
await p.getByRole('button', { name: 'Kirim sekarang' }).click();
await p.getByText('Jawabanmu aman di HP ini').waitFor();
await p.getByRole('button', { name: 'Mengerti' }).click();
await p.reload();
cek('tanpa internet: kiriman menunggu, tidak hilang setelah dimuat ulang', /Menunggu internet/.test(await p.locator('.judul-tugas').textContent()));
await cs.setOffline(false);
await p.locator('.judul-tugas', { hasText: 'Terkirim' }).waitFor();
cek('internet kembali: terkirim sendiri dengan nilai dari server', /Nilaimu 50/.test(await p.locator('.judul-tugas').textContent()), await p.locator('.judul-tugas').textContent());

// ───── soal terakhir di labirin, lalu HP lain ─────
await cs.setOffline(true);
await main('labirin');
const arah = await p.evaluate(() => {
  const l = document.querySelector('.hud-game').game;
  const d = l.denah();
  const q = d.pintu[0];
  const [a, c] = [d.pusat(q.dari), d.pusat(q.ke)];
  l.ke(a[0] + (c[0] - a[0]) * 0.3, a[1] + (c[1] - a[1]) * 0.3);
  return c[0] > a[0] ? 'ArrowRight' : c[0] < a[0] ? 'ArrowLeft' : c[1] > a[1] ? 'ArrowDown' : 'ArrowUp';
});
// berjalan ke gerbangnya seperti pemain
await p.keyboard.down(arah);
await p.locator('.tirai .pilihan').first().waitFor({ timeout: 60_000 });
await p.keyboard.up(arah);
await jawab(true);
await pulang();
await cs.setOffline(false);
await p.locator('.judul-tugas', { hasText: 'belum dikirim' }).waitFor();
cek('jawaban baru setelah mengirim: diingatkan ada yang belum dikirim', /4\/4/.test(await p.locator('.angka-maju').textContent()));
await p.getByRole('button', { name: 'Kirim Nilai', exact: true }).click();
await p.getByRole('button', { name: 'Kirim sekarang' }).click();
await p.getByText('Nilai terkirim!').waitFor();
cek('kirim langsung saat ada internet', (await p.locator('.nilai-besar').textContent()) === '75');
await foto(p, 'terkirim');
const [cl, lain] = await halaman({ viewport: { width: 390, height: 844 } });
await lain.goto(`${WEB}/refleksi/?kode=${rara.code}`);
await lain.locator('.judul-tugas', { hasText: 'Terkirim' }).waitFor();
cek('di HP lain: jawaban, nilai, dan catatan yang sudah dikirim ikut kembali', /4\/4/.test(await lain.locator('.angka-maju').textContent()));
await foto(lain, 'beranda-tegak', true);
await lain.getByRole('button', { name: 'Ganti siswa' }).click();
await lain.locator('.kotak-menu').getByRole('button', { name: 'Ganti siswa' }).click();
await lain.fill('#kode', doni.code);
await lain.getByRole('button', { name: 'AMBIL TUGAS' }).click();
await lain.locator('.siapa b', { hasText: 'Doni Rumah' }).waitFor();
cek('satu HP untuk dua anak: jawabannya terpisah', /0\/4/.test(await lain.locator('.angka-maju').textContent()));
await cl.close();

// ───── hasil di dashboard ─────
await g.reload();
await baris.getByRole('link', { name: 'Lihat hasil' }).click();
await g.getByText('1 siswa sudah mengumpulkan, 1 belum').waitFor();
const isi = await g.locator('main').textContent();
cek('hasil: nilai 75, 3/4 benar', /3\/4/.test(await g.locator('[data-nilai]').textContent()) && /75/.test(await g.locator('[data-nilai]').textContent()));
cek('hasil: yang belum mengumpulkan disebut namanya', /Doni Rumah/.test(await g.locator('[data-bagian=belum]').textContent()));
cek('hasil: catatan siswa tampil sebagai teks biasa', /Cara membaca peta/.test(isi) && isi.includes('Skala <b>peta</b>'));
await foto(g, 'guru-hasil', true);
await g.getByRole('button', { name: 'Tutup tugas' }).click();
await g.getByRole('button', { name: 'Hapus tugas' }).waitFor();
await g.getByRole('button', { name: 'Buka lagi' }).click();
await g.getByRole('button', { name: 'Tutup tugas' }).click();
await g.getByRole('button', { name: 'Hapus tugas' }).click();
await g.waitForURL(/#\/$/);
await g.getByRole('button', { name: 'Buat tugas', exact: true }).waitFor();
cek('tugas ditutup, dibuka lagi, lalu dihapus', !(await baris.count()));
cek('tanpa galat JavaScript', !galat.length, galat);
await b.close();
await api('/siswa/hapus', 'POST', { ids: [rara.id, doni.id] });
await api('/questions/delete', 'POST', { ids });
console.log(gagal ? `GAGAL ${gagal}` : 'LULUS — tugas refleksi');
process.exit(gagal ? 1 : 0);
