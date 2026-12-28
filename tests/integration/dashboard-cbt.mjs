/**
 * Uji fungsi dashboard yang disamakan dengan aplikasi CBT: Peserta (impor), Ujian beberapa kelas, nilai 0–100 & capaian,
 * hitung ulang, ulang dari awal, buka lagi, Arsip Nilai, paket soal, akun Guru, dan Pengaturan.
 *   BASE_URL=… TEACHER_EMAIL=… TEACHER_PASSWORD=… (akun guru pertama = admin) node tests/integration/dashboard-cbt.mjs
 */
import { createRequire } from 'node:module';
import { io } from 'socket.io-client';

const ExcelJS = createRequire(new URL('../../apps/server/package.json', import.meta.url))('exceljs');
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const tag = Date.now().toString(36).slice(-5);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let gagal = 0;
const check = async (name, fn) => {
  try {
    const n = await fn();
    console.log(`  ✔ ${name}${n ? ` — ${n}` : ''}`);
  } catch (e) {
    gagal++;
    console.log(`  ✘ ${name}: ${e.message}`);
  }
};
const expect = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m)?.slice(0, 500));
};
async function call(path, method = 'GET', body, token) {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  const buf = Buffer.from(await r.arrayBuffer());
  return { status: r.status, body: r.headers.get('content-type')?.includes('json') ? JSON.parse(buf) : buf };
}
async function masuk(user, password) {
  const r = await call('/auth/login', 'POST', { email: user, password });
  const api = (p, m, b) => call(p, m, b, r.body?.token);
  api.status = r.status;
  api.token = r.body?.token;
  return api;
}
const sockets = [];
async function siswaMasuk(code) {
  const s = io(`${BASE}/play`, { transports: ['websocket'], forceNew: true });
  sockets.push(s);
  await new Promise((r) => s.once('connect', r));
  const emit = (ev, m) => new Promise((res) => s.timeout(8000).emit(ev, m, (e, r) => res(e ? { ok: false, error: 'timeout' } : r)));
  const st = { s, emit, kicked: null };
  s.on('kicked', (m) => (st.kicked = m.reason));
  st.r = await emit('join', { code });
  return st;
}
const soal = (i, poin) => ({ subject: 'IPAS', grade: 5, phase: 'C', topic: `Paket ${tag}`, learningOutcome: '', type: 'pg', prompt: `Soal ${tag} nomor ${i}`, options: ['benar', 'salah', 'salah juga'], right: [], key: { type: 'pg', index: 0 }, explanation: '', difficulty: 'sedang', points: poin, world: 'semua' });
const key = { subject: 'IPAS', grade: 5, topic: `Paket ${tag}` };

console.log(`EDUVERSE uji dashboard seperti CBT → ${BASE}`);
const admin = await masuk(process.env.TEACHER_EMAIL ?? 'guru@sekolah.id', process.env.TEACHER_PASSWORD ?? 'rahasia123');
const KA = `5${tag}A`;
const KB = `5${tag}B`;
const users = [`${tag}.sari`, `${tag}.budi`];
let sari;
let budi;

await check('Admin membuat akun guru dengan username; guru biasa tidak bisa membuka menu Guru & Pengaturan sekolah', async () => {
  expect(admin.status === 200 && (await admin('/auth/me')).body.teacher.admin, 'akun uji harus guru pertama (admin)');
  for (const [i, u] of users.entries()) {
    const r = await admin('/guru', 'POST', { name: `Bu ${u}`, username: u, classes: [i ? KB : KA], password: 'guru-pass-1' });
    expect(r.status === 200, r.body);
  }
  expect((await admin('/guru', 'POST', { name: 'Dobel', username: users[0].toUpperCase(), classes: [], password: 'guru-pass-1' })).status === 400, 'username dobel');
  expect((await admin('/guru', 'POST', { name: 'Pendek', username: `${tag}x`, classes: [], password: 'pendek' })).status === 400, 'sandi pendek');
  sari = await masuk(users[0], 'guru-pass-1');
  budi = await masuk(users[1].toUpperCase(), 'guru-pass-1');
  expect(sari.status === 200 && budi.status === 200, 'masuk dengan username');
  const m = (await sari('/auth/me')).body.teacher;
  expect(!m.admin && m.classes[0] === KA, m);
  expect((await sari('/guru')).status === 403 && (await sari('/pengaturan', 'PUT', { sekolah: 'X Y', batas: { istimewa: 90, baik: 80, memadai: 70 } })).status === 403, 'guru biasa lolos');
});

let list = [];
await check('Admin mengunggah siswa 2 kelas → langsung muncul; setiap guru hanya melihat kelasnya', async () => {
  const baris = [KA, KB].flatMap((kelas, k) => ['Muhammad Rizky Pratama Putra', 'Dewi Lestari', 'Eka'].map((nama, i) => ({ nama, kelas, nisn: `${k}${i}${Date.now().toString().slice(-6)}` })));
  const r = await admin('/siswa/impor', 'POST', { baris });
  expect(r.body.added === 6 && r.body.updated === 0, r.body);
  list = (await admin('/siswa')).body.items.filter((s) => s.className === KA || s.className === KB);
  expect(list.length === 6 && list.every((s) => s.nisn.length === 10) && list.map((s) => s.absen).join() === '1,2,3,1,2,3' && new Set(list.map((s) => s.code)).size === 6, list);
  const a = (await sari('/siswa')).body.items;
  expect(a.length === 3 && a.every((s) => s.className === KA), a);
  expect((await sari('/siswa/impor', 'POST', { baris: [{ nama: 'Titipan', kelas: KB }] })).status === 400, 'guru menambah di kelas orang lain');
  // unggah ulang: dikenali dari NISN, kode tetap, nama & kelas diperbarui
  const u = await admin('/siswa/impor', 'POST', { baris: [{ nama: 'Dewi L.', kelas: KA, nisn: list[1].nisn }, { nama: 'Eka', kelas: KA }, { nama: 'Fajar', kelas: KA }] });
  expect(u.body.added === 1 && u.body.updated === 2, u.body);
  const baru = (await admin('/siswa')).body.items;
  expect(baru.find((s) => s.id === list[1].id).nama === 'Dewi L.' && baru.find((s) => s.id === list[1].id).code === list[1].code, 'kode berubah');
  const fajar = baru.find((s) => s.nama === 'Fajar' && s.className === KA);
  expect(fajar.absen === 4, fajar);
  // pindah kelas: nomor absennya menyesuaikan kelas baru
  const t = await admin('/siswa/impor', 'POST', { baris: [{ id: fajar.id, nama: 'Fajar', kelas: KB }] });
  expect(t.status === 200 && (await budi('/siswa')).body.items.find((s) => s.nama === 'Fajar').absen === 4, t.body);
  await admin('/siswa/hapus', 'POST', { ids: [fajar.id] });
  list = (await admin('/siswa')).body.items.filter((s) => s.className === KA || s.className === KB);
});

let ids = [];
await check('Paket soal: kosong, isi, urutan naik/turun, bobot, salin, ubah waktu; milik guru lain tidak terlihat kecuali admin', async () => {
  expect((await sari('/questions/paket', 'POST', { ...key, duration: 25 })).status === 200, 'buat paket');
  expect((await sari('/questions/paket', 'POST', { ...key, duration: 25 })).status === 409, 'dobel');
  const kosong = (await sari('/questions/paket')).body.items;
  expect(kosong.length === 1 && kosong[0].n === 0 && kosong[0].duration === 25, kosong);
  await sari('/questions/import/commit', 'POST', { filename: 'x', questions: [soal(1, 10), soal(2, 10), soal(3, 10)], duplicateMode: 'lewati' });
  const urut = async () => (await sari(`/questions?${new URLSearchParams({ ...key, urut: 'lama' })}`)).body.items;
  ids = (await urut()).map((q) => q.id);
  expect((await sari('/questions/geser', 'POST', { id: ids[2], arah: 'naik' })).body.moved, 'geser');
  expect((await urut()).map((q) => q.id).join() === [ids[0], ids[2], ids[1]].join(), 'urutan');
  await sari('/questions/geser', 'POST', { id: ids[2], arah: 'turun' });
  expect((await urut()).map((q) => q.id).join() === ids.join() && !(await sari('/questions/geser', 'POST', { id: ids[2], arah: 'turun' })).body.moved, 'kembali');
  await sari('/questions/bobot', 'POST', { poin: { [ids[0]]: 20 } });
  const salin = (await sari('/questions/paket/salin', 'POST', key)).body.paket;
  expect(salin.topic === `${key.topic} (salinan)`, salin);
  expect((await sari('/questions/paket', 'PUT', { from: salin, to: { ...salin, topic: `Baru ${tag}` }, duration: 30 })).body.updated === 3, 'ubah');
  const p = (await sari('/questions/paket')).body.items;
  expect(p.find((x) => x.topic === `Baru ${tag}`).duration === 30 && p.find((x) => x.topic === key.topic).points === 40, p);
  expect((await sari('/questions/paket/hapus', 'POST', { ...key, topic: `Baru ${tag}` })).body.deleted === 3, 'hapus');
  expect((await budi('/questions/paket')).body.items.length === 0 && (await budi(`/questions/${ids[0]}`)).status === 404, 'terlihat guru lain');
  const punya = (await admin('/questions/paket')).body.items.find((x) => x.topic === key.topic);
  expect(punya?.owner && (await admin(`/questions/${ids[0]}?pemilik=${punya.owner}`)).status === 200, 'admin tidak melihat');
  expect((await budi(`/questions/${ids[0]}?pemilik=${punya.owner}`)).status === 404, 'guru biasa memakai ?pemilik');
  key.owner = punya.owner;
});

let ujian;
const anak = [];
async function main(a) {
  const e = await a.emit('world:enter', { scene: 'kota' });
  expect(e.ok, e);
  Object.assign(a, { pos: { ...e.spawn }, points: e.points, done: new Set(e.done) });
}
/** Berjalan ke misi berikutnya lalu menjawab dengan benar/salah. */
async function jawab(a, benar) {
  const pt = a.points.filter((p) => !a.done.has(p.id)).sort((p, q) => Math.hypot(p.x - a.pos.x, p.z - a.pos.z) - Math.hypot(q.x - a.pos.x, q.z - a.pos.z))[0];
  expect(pt, 'tidak ada titik misi');
  while (Math.hypot(pt.x - a.pos.x, pt.z - a.pos.z) > 1.5 || Math.abs(pt.y - a.pos.y) > 2) {
    const d = Math.hypot(pt.x - a.pos.x, pt.z - a.pos.z);
    const k = Math.min(1, 2 / (d || 1));
    a.pos.x += (pt.x - a.pos.x) * k;
    a.pos.z += (pt.z - a.pos.z) * k;
    a.pos.y += Math.max(-1.5, Math.min(1.5, pt.y - a.pos.y));
    a.s.emit('player:state', { scene: 'kota', ...a.pos, ry: 0, anim: 1, riding: false });
    await sleep(100);
  }
  await sleep(50);
  const q = await a.emit('point:interact', { pointId: pt.id });
  expect(q.ok, `interact: ${q.error}`);
  const r = await a.emit('answer:submit', { token: q.question.token, answer: { type: 'pg', index: q.question.options.indexOf(benar(Number(/nomor (\d)/.exec(q.question.prompt)[1])) ? 'benar' : 'salah') } });
  expect(r.ok, r);
  a.done.add(pt.id);
}
await check('Ujian untuk semua kelas: dua siswa bernomor absen sama masuk sebagai orang yang berbeda', async () => {
  const kelasKosong = await sari('/sessions', 'POST', { title: 'Kosong', kelas: [`9${tag}`], questionIds: ids, settings: { questionMode: 'misi' } });
  expect(kelasKosong.status === 400, kelasKosong.body);
  const r = await admin(`/sessions?pemilik=${key.owner}`, 'POST', { title: `Ujian ${tag}`, kelas: [KA, KB], questionIds: ids, settings: { questionMode: 'misi', worlds: ['kota'], secondChance: false, durationMinutes: 20 } });
  expect(r.status === 200 && r.body.questionCount === 3, r.body);
  ujian = r.body.id;
  const item = (await sari('/sessions')).body.items.find((x) => x.id === ujian);
  expect(item && item.peserta === 6 && item.soal === 3 && item.subject === 'IPAS' && item.class_name === `${KA}, ${KB}`, item);
  expect((await budi(`/sessions/${ujian}`)).status === 404 && (await budi(`/sessions/${ujian}/hasil`)).status === 404, 'terlihat guru lain');
  const [a, b] = [list.find((s) => s.className === KA && s.absen === 1), list.find((s) => s.className === KB && s.absen === 1)];
  anak.push(await siswaMasuk(a.code), await siswaMasuk(b.code));
  expect(anak.every((x) => x.r.ok) && anak[0].r.me.absen !== anak[1].r.me.absen && anak[0].r.me.nama === 'Muhammad Rizky', anak.map((x) => x.r.me ?? x.r));
  const baru = (await admin('/siswa/impor', 'POST', { baris: [{ nama: 'Gilang', kelas: KB }] })).status;
  expect(baru === 200, 'tambah siswa');
  const g = (await budi('/siswa')).body.items.find((s) => s.nama === 'Gilang');
  const x = await siswaMasuk(g.code);
  expect(x.r.ok && x.r.me.absen === 7, x.r);
  x.s.disconnect();
});

const hasil = async (api = sari) => (await api(`/sessions/${ujian}/hasil`)).body;
const nilaiKelas = (h, k) => h.baris.find((b) => b.kelas === k && b.no && b.absen === (k === KA ? 1 : 4));
await check('Nilai 0–100 menurut bobot, capaian, analisis soal, dan lembar jawaban', async () => {
  expect((await admin(`/sessions/${ujian}/start`, 'POST')).status === 200, 'mulai');
  await sleep(3600);
  await Promise.all(anak.map(main));
  // Rizky benar semua; Rizky kelas B salah di soal 1 (bobot 20 dari 40)
  await Promise.all([0, 1, 2].reduce((p) => p.map((x, k) => x.then(() => jawab(anak[k], (no) => !k || no !== 1))), anak.map(() => Promise.resolve())));
  await sari(`/sessions/${ujian}/end`, 'POST');
  const h = await hasil();
  const [a, b] = [nilaiKelas(h, KA), nilaiKelas(h, KB)];
  expect(a.nilai === 100 && a.capaian === 'Sangat Baik' && a.nama === 'Muhammad Rizky Pratama Putra' && b.nilai === 50 && b.capaian === 'Kurang' && b.benar === 2 && b.total === 3, [a, b]);
  expect(h.baris.filter((x) => !x.ikut).every((x) => x.nilai === null), 'yang belum ikut diberi nilai');
  const q1 = h.analisis[0];
  expect(q1.kunci === 'A' && q1.n === 2 && q1.benar === 1 && q1.pilih === 'A: 1, B: 1, C: 0' && h.lembar[b.id][0].j === 'B' && h.lembar[b.id][0].ket === 'salah', q1);
});
await check('Kunci dibetulkan di Bank Soal → Perbarui kunci dan bobot menghitung ulang semua nilai', async () => {
  const q = (await sari(`/questions/${ids[0]}`)).body;
  const { id, ...isi } = q;
  expect((await sari(`/questions/${id}`, 'PUT', { ...isi, key: { type: 'pg', index: 1 }, points: 30 })).status === 200, 'ubah kunci');
  const r = await sari(`/sessions/${ujian}/sinkron`, 'POST');
  expect(r.body.updated === 3 && r.body.skipped === 0, r.body);
  const h = await hasil();
  expect(nilaiKelas(h, KA).nilai === 40 && nilaiKelas(h, KB).nilai === 100, h.baris.slice(0, 3));
  const live = (await sari(`/sessions/${ujian}`)).body.live.students.find((s) => s.rank === 1);
  expect(live.poin === 50 && live.absen === 4, live);
});
await check('Buka lagi → siswa melanjutkan, nilai lama utuh; Ulang dari awal hanya menghapus siswa itu', async () => {
  expect((await budi(`/sessions/${ujian}/reopen`, 'POST', { minutes: 5 })).status === 404, 'guru lain membuka');
  const r = await sari(`/sessions/${ujian}/reopen`, 'POST', { minutes: 5 });
  expect(r.body.live.state.status === 'berjalan' && r.body.live.state.remainingMs > 290_000 && !r.body.live.podiumShown, r.body);
  expect((await sari(`/sessions/${ujian}/roster/1/restart`, 'POST')).status === 200, 'ulang');
  await sleep(300);
  expect(/dari awal/.test(anak[0].kicked ?? ''), 'siswa tidak diberi tahu');
  let h = await hasil();
  expect(nilaiKelas(h, KA).dijawab === 0 && nilaiKelas(h, KA).nilai === 0 && nilaiKelas(h, KB).nilai === 100, h.baris.slice(0, 3));
  const lagi = await siswaMasuk(list.find((s) => s.className === KA && s.absen === 1).code);
  expect(lagi.r.ok && lagi.r.me.poin === 0, lagi.r);
  await main(lagi);
  expect(lagi.done.size === 0 && lagi.points.length === 3, `${lagi.done.size}/${lagi.points.length}`);
  await jawab(lagi, () => true);
  await sari(`/sessions/${ujian}/end`, 'POST');
  h = await hasil();
  expect(nilaiKelas(h, KA).dijawab === 1, nilaiKelas(h, KA));
});
await check('Unduhan: Excel (rekap, analisis, jawaban), PDF A4/F4 per kelas, CSV', async () => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load((await sari(`/sessions/${ujian}/export.xlsx`)).body);
  expect(wb.worksheets.map((w) => w.name).join() === 'Rekap Nilai,Analisis Soal,Jawaban per Siswa,Detail Jawaban', wb.worksheets.map((w) => w.name));
  const pdf = await sari(`/sessions/${ujian}/export.pdf?${new URLSearchParams({ kelas: KA, guru: 'Bu Sari', kertas: 'F4', capaian: '1' })}`);
  expect(pdf.body.subarray(0, 4).toString() === '%PDF' && /935\.43/.test(pdf.body.toString('latin1')), 'pdf');
  expect((await budi(`/sessions/${ujian}/export.xlsx`)).status === 404, 'unduhan guru lain');
});
await check('Arsip Nilai: per guru, admin melihat semua; siswa yang dihapus tetap punya nilai', async () => {
  const a = (await sari('/arsip')).body;
  expect(a.ujian.length === 1 && a.ujian[0].mapel === 'IPAS' && a.siswa.length === 3 && a.nilai.some((n) => n.nilai === 100), a);
  expect((await budi('/arsip')).body.ujian.length === 0 && (await admin('/arsip')).body.ujian.some((u) => u.id === ujian), 'cakupan');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load((await sari(`/arsip.xlsx?kelas=${KB}`)).body);
  expect([5, 6].map((n) => wb.getWorksheet('IPAS').getRow(n).getCell(2).value).join() === 'Gilang,Muhammad Rizky Pratama Putra' && wb.getWorksheet('Rincian').rowCount === 3, wb.worksheets.map((w) => `${w.name} ${w.rowCount}`));
  await admin('/siswa/hapus', 'POST', { ids: [list.find((s) => s.className === KB && s.absen === 1).id] });
  const b = (await sari('/arsip')).body;
  expect(b.siswa.length === 3 && b.siswa.some((s) => s.nama === 'Muhammad Rizky Pratama Putra' && s.kelas === KB), b.siswa);
});
await check('Ganti password: sandi lama salah ditolak, perangkat lain keluar', async () => {
  expect((await budi('/auth/password', 'POST', { lama: 'keliru-123', baru: 'guru-pass-2' })).status === 400, 'sandi lama salah');
  const r = await budi('/auth/password', 'POST', { lama: 'guru-pass-1', baru: 'guru-pass-2' });
  expect(r.body.token && (await budi('/siswa')).status === 401 && (await call('/siswa', 'GET', undefined, r.body.token)).status === 200, r);
});
await check('Pengaturan sekolah: batas capaian harus menurun', async () => {
  const me = (await admin('/auth/me')).body;
  const simpanan = (await admin('/penyimpanan')).body;
  expect(simpanan.total > simpanan.soal && simpanan.jumlahSoal > 0 && simpanan.batas === 500 * 1048576 && (await sari('/penyimpanan')).status === 403, simpanan);
  expect((await admin('/pengaturan', 'PUT', { sekolah: 'SD Uji', batas: { istimewa: 60, baik: 70, memadai: 50 } })).status === 400, 'naik turun');
  expect((await admin('/pengaturan', 'PUT', { sekolah: 'SD Uji', batas: { istimewa: 99, baik: 45, memadai: 40 } })).status === 200, 'simpan');
  try {
    expect((await sari('/auth/me')).body.sekolah === 'SD Uji' && (await hasil()).baris.find((b) => b.nilai === 100).capaian === 'Sangat Baik', 'tidak terpakai');
  } finally {
    // selalu dipulihkan, agar kegagalan di sini tidak mengubah hasil uji berikutnya
    await admin('/pengaturan', 'PUT', { sekolah: me.sekolah || 'SD Uji', batas: me.batas });
  }
});
await check('Hapus akun guru: langsung keluar; soal, ujian, siswa, dan nilainya berpindah ke admin', async () => {
  for (const g of (await admin('/guru')).body.items.filter((x) => users.includes(x.username))) expect((await admin('/guru/hapus', 'POST', { id: g.id })).status === 200, g);
  expect((await sari('/siswa')).status === 401, 'masih masuk');
  const p = (await admin('/questions/paket')).body.items.find((x) => x.topic === key.topic);
  expect(p && !p.owner && p.n === 3 && (await hasil(admin)).baris.length > 0, p);
  expect((await admin(`/sessions/${ujian}`)).body.live.students.length > 0, 'ujian hilang');
});
for (const s of sockets) s.disconnect();
// bersihkan data uji
await admin(`/sessions/${ujian}`, 'DELETE');
await admin('/questions/paket/hapus', 'POST', { subject: key.subject, grade: key.grade, topic: key.topic });
await admin('/siswa/hapus', 'POST', { ids: (await admin('/siswa')).body.items.filter((s) => s.className === KA || s.className === KB).map((s) => s.id) });
console.log(gagal ? `\nGAGAL — ${gagal} pemeriksaan` : '\nLULUS — dashboard seperti CBT');
process.exit(gagal ? 1 : 0);
