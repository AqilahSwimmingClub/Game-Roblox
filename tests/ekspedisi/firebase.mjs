/**
 * Uji Firebase sungguhan (emulator resmi): alur kelas 33 siswa + percobaan curang terhadap database.rules.json.
 * Jalankan emulator dulu: npx firebase-tools@13 emulators:start --only auth,database --project demo-ekspedisi --config apps/ekspedisi/firebase/firebase.json
 * lalu: node tests/ekspedisi/firebase.mjs
 */
import { build } from 'vite';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const akar = fileURLToPath(new URL('../../', import.meta.url));
const keluar = path.join(akar, 'apps/ekspedisi/node_modules/.uji-firebase');
await build({ root: path.join(akar, 'apps/ekspedisi'), logLevel: 'error', configFile: false, build: { ssr: true, outDir: keluar, emptyOutDir: true, rollupOptions: { input: Object.fromEntries(Object.entries({ firebase: 'data/toko-firebase.js', sesi: 'data/sesi.js', wasit: 'data/wasit.js', contoh: 'soal/contoh.js' }).map(([n, p]) => [n, path.join(akar, 'apps/ekspedisi/src', p)])), output: { entryFileNames: '[name].mjs' } } } });
const muat = (n) => import(path.join(keluar, `${n}.mjs`));
const [{ TokoFirebase }, { Sesi }, { Wasit }, { SOAL_CONTOH }] = await Promise.all(['firebase', 'sesi', 'wasit', 'contoh'].map(muat));

let gagal = 0;
const cek = (n, ok, info = '') => {
  if (!ok) gagal++;
  console.log(`${ok ? '✓' : '✗'} ${n}${ok ? '' : ` ${JSON.stringify(info)}`}`);
};
const N = 33;
let no = 0;
const pengguna = async () => {
  const t = new TokoFirebase({ apiKey: 'demo', projectId: 'demo-ekspedisi', databaseURL: 'http://127.0.0.1:9000?ns=demo-ekspedisi-default-rtdb', emulator: { host: '127.0.0.1', auth: 9099, database: 9000 } }, `u${no++}`);
  await t.siap();
  return t;
};
const ditolak = async (n, f) => {
  try {
    const v = await f();
    cek(`DITOLAK: ${n}`, false, v ?? 'berhasil ditulis');
  } catch (e) {
    cek(`DITOLAK: ${n}`, /permission[_ -]?denied/i.test(`${e.code} ${e.message}`), e.message);
  }
};
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));

const guru = await pengguna();
const s = await Sesi.buat(guru, { judul: 'Kelas 5', mode: 'kelompok', tim: ['merah', 'biru'], durasi: 10, ulang: true, soal: SOAL_CONTOH });
cek('guru membuat sesi', /^[A-Z2-9]{6}$/.test(s.kode));
const soal = await guru.baca(`${s.akar}/soal`);
const wasit = new Wasit(s, soal);

const murid = await Promise.all(Array.from({ length: N }, pengguna));
const ses = murid.map((t) => new Sesi(t, s.kode));
const [a, b] = ses;
await ditolak('membaca soal sebelum bergabung', () => a.toko.baca(`${s.akar}/soal`));
await Promise.all(ses.map((x, i) => x.gabung({ nama: `Siswa ${i + 1}`, absen: i + 1, tim: i % 2 ? 'biru' : 'merah' })));
// tablet guru menerima data siswa lewat sambungannya sendiri, jadi yang terakhir bisa tiba sesaat kemudian
let masuk = 0;
for (let i = 0; i < 20 && (masuk = Object.keys((await guru.baca(`${s.akar}/peserta`)) ?? {}).length) < N; i++) await tunggu(100);
cek(`${N} siswa bergabung`, masuk === N, masuk);
await ditolak('membaca soal sebelum guru memulai', () => a.toko.baca(`${s.akar}/soal`));
await ditolak('menjawab sebelum mulai', () => a.toko.perbarui({ [`${s.akar}/jawab/${a.uid}/q1/p1`]: 'B' }));
await ditolak('membuat diri menjadi guru', () => a.toko.tulis(`${s.akar}/meta/guru`, a.uid));
await ditolak('memulai sesi sebagai siswa', () => a.toko.tulis(`${s.akar}/meta/status`, 'berjalan'));
const lain = await pengguna();
let pesan = '';
await new Sesi(lain, s.kode).gabung({ nama: 'Penyusup', absen: 1, tim: 'merah' }).catch((e) => (pesan = e.message));
cek('nomor absen yang sudah dipakai ditolak dengan pesan jelas', /sudah dipakai/.test(pesan), pesan);
await ditolak('merebut nomor absen', () => lain.tulis(`${s.akar}/absen/1`, lain.uid));

await s.mulai(await s.meta());
cek('soal terbaca setelah mulai, tanpa kunci', !JSON.stringify(await a.toko.baca(`${s.akar}/soal`)).includes('"kunci"'));
await ditolak('membaca semua kunci', () => a.toko.baca(`${s.akar}/kunci`));
await ditolak('membaca satu kunci sebelum menjawab', () => a.toko.baca(`${s.akar}/kunci/q1`));
await ditolak('mengaku benar tanpa memilih', () => a.toko.tulis(`${s.akar}/jawab/${a.uid}/q1/h1`, true));

const r1 = await a.jawab('q1', 'A', true); // salah
cek('jawaban salah → boleh sekali lagi, kunci belum dibuka', !r1.selesai && r1.ke === 2 && r1.kunci === null, r1);
await ditolak('membaca kunci di antara dua percobaan', () => a.toko.baca(`${s.akar}/kunci/q1`));
await ditolak('mengganti pilihan pertama', () => a.toko.tulis(`${s.akar}/jawab/${a.uid}/q1/p1`, 'B'));
await ditolak('mengubah hasil salah menjadi benar', () => a.toko.tulis(`${s.akar}/jawab/${a.uid}/q1/h1`, true));
await a.toko.perbarui({ [`${s.akar}/jawab/${a.uid}/q1/p2`]: 'C', [`${s.akar}/jawab/${a.uid}/q1/t2`]: { '.sv': 'timestamp' } });
await ditolak('mengaku benar pada pilihan kedua yang salah', () => a.toko.tulis(`${s.akar}/jawab/${a.uid}/q1/h2`, true));
const r2 = await a.jawab('q1', 'B', true); // melanjutkan percobaan yang terputus: pilihan C tetap berlaku
cek('percobaan yang terputus dilanjutkan dengan pilihan lama', r2.selesai && !r2.benar && r2.kunci?.k === 'B', r2);
await ditolak('menulis jawaban atas nama teman', () => a.toko.perbarui({ [`${s.akar}/jawab/${b.uid}/q2/p1`]: 'C' }));
await ditolak('membaca jawaban teman', () => a.toko.baca(`${s.akar}/jawab/${b.uid}`));
await ditolak('memalsukan waktu', () => a.toko.perbarui({ [`${s.akar}/jawab/${a.uid}/q2/p1`]: 'C', [`${s.akar}/jawab/${a.uid}/q2/t1`]: 5 }));
await ditolak('menjawab tanpa waktu', () => a.toko.perbarui({ [`${s.akar}/jawab/${a.uid}/q2/p1`]: 'C' }));
await ditolak('menghapus nama sendiri dari daftar', () => a.toko.tulis(`${s.akar}/peserta/${a.uid}`, { absen: 1 }));
await ditolak('menulis papan peringkat', () => a.toko.tulis(`${s.akar}/papan`, []));
await ditolak('soal karangan', () => a.toko.perbarui({ [`${s.akar}/jawab/${a.uid}/q99/p1`]: 'C' }));
await ditolak('menghapus sesi', () => a.toko.tulis(s.akar, null));
await ditolak('membaca daftar semua sesi', () => a.toko.baca('sesi'));
await ditolak('menghapus jawaban sendiri untuk mengulang', () => a.toko.tulis(`${s.akar}/jawab/${a.uid}/q1`, null));

await s.jeda(await s.meta());
await ditolak('menjawab saat dijeda', () => b.toko.perbarui({ [`${s.akar}/jawab/${b.uid}/q1/p1`]: 'B' }));
await s.lanjut(await s.meta());

// seluruh kelas menjawab bersamaan + mengirim posisi
const kunci = await guru.baca(`${s.akar}/kunci`);
const pos = new Set();
ses[5].pantau('pos', (v) => Object.keys(v ?? {}).forEach((u) => pos.add(u)));
const t0 = Date.now();
await Promise.all(
  ses.slice(1).map(async (x, i) => {
    for (const q of Object.keys(soal)) {
      await x.kirimPosisi({ x: i, z: i, arah: 0, gerak: 'j', karakter: i });
      const r = await x.jawab(q, i < 3 || (i + soal[q].no) % 3 ? kunci[q].k : 'D', true);
      if (!r.selesai) await x.jawab(q, 'A', true);
    }
  }),
);
console.log(`  ${(N - 1) * 10} misi dijawab dalam ${((Date.now() - t0) / 1000).toFixed(1)} dtk`);
await tunggu(600);
cek('semua posisi sampai ke HP lain', pos.size === N - 1, pos.size);
const jumlahTim = (tim, k) => wasit.baris.filter((x) => x.tim === tim).reduce((n, x) => n + x[k], 0);
cek('kelompok: tiap soal dihitung sekali per tim walau semua menjawab bersamaan', wasit.baris.length === N && ['merah', 'biru'].every((t) => jumlahTim(t, 'selesai') === 10), wasit.baris.map((x) => [x.tim, x.selesai]));
const mt = await a.meta();
cek('hasil tim terbaca siswa dan cocok dengan papan', ['merah', 'biru'].every((t) => mt.skorTim[t] === jumlahTim(t, 'skor') && Object.keys(mt.milik[t]).length === 10), mt.skorTim);
await ditolak('siswa mengubah poin timnya', () => a.toko.tulis(`${s.akar}/meta/skorTim/merah`, 999));
await ditolak('siswa mengubah hasil soal timnya', () => a.toko.tulis(`${s.akar}/meta/milik/merah/q1/b`, true));
await tunggu(3200);
const papanSiswa = await a.toko.baca(`${s.akar}/papan`);
cek('papan peringkat terbaca siswa dan urut', papanSiswa?.length === N && papanSiswa.every((x, i, l) => !i || l[i - 1].skor >= x.skor), papanSiswa?.length);

// waktu habis: aturan menolak jawaban walau HP mencoba
await guru.perbarui({ [`${s.akar}/meta/berakhir`]: guru.sekarang() - 6000 });
await ditolak('menjawab setelah waktu habis', () => a.toko.perbarui({ [`${s.akar}/jawab/${a.uid}/q3/p1`]: 'B' }));
await tunggu(1500);
cek('sesi berakhir otomatis', (await a.meta()).status === 'selesai');

// HP mati mendadak → tanda hadir hilang sendiri; siswa yang dilepas bisa masuk lagi
const { goOffline } = await import('firebase/database');
goOffline(ses[2].toko.db);
await tunggu(1200);
cek('HP terputus terlihat di tablet guru', !(await guru.baca(`${s.akar}/hadir`))[ses[2].uid]);
await s.keluarkan(b.uid, 2);
cek('nomor absen siswa yang dilepas kosong lagi', (await guru.baca(`${s.akar}/absen/2`)) === null);
await s.hapus();
cek('guru menghapus sesi', (await guru.baca(`${s.akar}/meta`)) === null);
fs.rmSync(keluar, { recursive: true, force: true });
console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS');
process.exit(gagal ? 1 : 0);
