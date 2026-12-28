/**
 * Aturan ujian gaya CBT di EDUVERSE terhadap server sungguhan: acak urutan soal, penilaian sebagian, sembunyikan nilai,
 * kunci saat keluar dari halaman (peringatan, terkunci, buka kunci), dan soal yang dihapus di tengah permainan.
 *   BASE_URL=http://localhost:3000 TEACHER_REGISTRATION_CODE=kode-ci node tests/integration/aturan-ujian.mjs
 */
import { io } from 'socket.io-client';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let gagal = 0;
const cek = (n, ok, info) => {
  if (!ok) gagal++;
  console.log(`  ${ok ? '✔' : '✘'} ${n}${ok ? '' : ` — ${JSON.stringify(info)}`}`);
};
let token = '';
const http = async (jalur, method = 'GET', body) => {
  const r = await fetch(`${BASE}/api${jalur}`, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok) throw new Error(`${method} ${jalur}: ${d.error}`);
  return d;
};
const akun = { email: `aturan-${Date.now()}@uji.id`, password: 'rahasia123' };
await http('/auth/register', 'POST', { ...akun, name: 'Guru Aturan', registrationCode: process.env.TEACHER_REGISTRATION_CODE });
token = (await http('/auth/login', 'POST', akun)).token;

const dasar = { subject: 'IPAS', grade: 5, topic: 'Aturan', difficulty: 'sedang', points: 10 };
const soal = [
  { ...dasar, type: 'pgk', prompt: 'Genap?', options: ['2', '3', '4', '5'], key: { type: 'pgk', indices: [0, 2] } },
  { ...dasar, type: 'kategori', prompt: 'Benar?', options: ['Es dingin', 'Api dingin'], right: ['Benar', 'Salah'], key: { type: 'kategori', values: [0, 1] } },
  ...Array.from({ length: 5 }, (_, i) => ({ ...dasar, type: 'pg', prompt: `Soal ${i + 1}`, options: ['ya', 'tidak'], key: { type: 'pg', index: 0 } })),
];
await http('/questions/import/commit', 'POST', { filename: 'uji', questions: soal, duplicateMode: 'tambah' });
const bank = (await http('/questions?pageSize=50')).items;
const sesi = await http('/sessions', 'POST', {
  title: 'Aturan', className: '5A', questionIds: bank.map((q) => q.id),
  settings: { questionMode: 'misi', worlds: ['kota'], durationMinutes: 10, requireApproval: false, secondChance: false, acakSoal: true, acakOpsi: false, tampilNilai: false, kunciKeluar: true, penilaian: 'sebagian' },
});

const emit = (s, ev, d) => new Promise((ok) => s.timeout(8000).emit(ev, d, (e, r) => ok(e ? { ok: false, error: 'timeout' } : r)));
const masuk = async (absen) => {
  const s = io(`${BASE}/play`, { transports: ['websocket'], forceNew: true });
  const x = { s, absen, kunci: null, hasil: [] };
  s.on('game:locked', (m) => (x.kunci = m.locked));
  s.on('game:ended', (m) => x.hasil.push(m));
  s.on('points:update', (m) => (x.titik = m.points));
  s.on('teleport', (m) => Object.assign(x.pos ?? {}, { x: m.x, y: m.y, z: m.z }));
  const j = await emit(s, 'join', { code: sesi.code });
  if (!j.ok) throw new Error(j.error);
  const k = await emit(s, 'identity:claim', { absen, nama: `Anak ${absen}` });
  if (!k.ok) throw new Error(k.error);
  return x;
};
const dunia = async (x) => {
  const r = await emit(x.s, 'world:enter', { scene: 'kota' });
  if (!r.ok) throw new Error(r.error);
  Object.assign(x, { pos: { ...r.spawn }, titik: r.points });
};
const buka = async (x, p) => {
  while (Math.hypot(p.x - x.pos.x, p.z - x.pos.z) > 1.5 || Math.abs(p.y - x.pos.y) > 2) {
    const k = Math.min(1, 2 / (Math.hypot(p.x - x.pos.x, p.z - x.pos.z) || 1));
    x.pos.x += (p.x - x.pos.x) * k;
    x.pos.z += (p.z - x.pos.z) * k;
    x.pos.y += Math.max(-1.5, Math.min(1.5, p.y - x.pos.y));
    x.s.emit('player:state', { scene: 'kota', ...x.pos, ry: 0, anim: 1, riding: false });
    await sleep(100);
  }
  await sleep(40);
  const r = await emit(x.s, 'point:interact', { pointId: p.id });
  if (r.ok) dibuka.add(r.question.prompt);
  return r;
};
const pantau = async (absen) => (await http(`/sessions/${sesi.id}`)).live.students.find((s) => s.absen === absen);

const dibuka = new Set(); // soal yang sudah pernah dibuka siapa pun
const [a, b] = await Promise.all([masuk(1), masuk(2)]);
await http(`/sessions/${sesi.id}/start`, 'POST', {});
await sleep(3800);
await Promise.all([a, b].map(dunia));
cek('7 soal = 7 titik misi untuk kedua siswa', a.titik.length === 7 && b.titik.length === 7, [a.titik.length, b.titik.length]);

// titik yang sama, dikunjungi keduanya: soalnya berbeda pada sebagian titik
const dekat = [...a.titik].sort((p, q) => Math.hypot(p.x - a.pos.x, p.z - a.pos.z) - Math.hypot(q.x - a.pos.x, q.z - a.pos.z)).slice(0, 4);
const kerjakan = async (x) => {
  const isi = {};
  for (const p of dekat) {
    const q = await buka(x, p);
    if (!q.ok) throw new Error(q.error);
    isi[p.id] = q.question.prompt;
    const jawab = { pg: { type: 'pg', index: 0 }, pgk: { type: 'pgk', indices: [0] }, kategori: { type: 'kategori', values: [0, 0] } }[q.question.type];
    const r = await emit(x.s, 'answer:submit', { token: q.question.token, answer: jawab });
    if (q.question.type === 'pg' ? !r.result.correct : r.result.sebagian !== 5) throw new Error(`${q.question.prompt}: ${JSON.stringify(r)}`);
  }
  return isi;
};
const [ia, ib] = await Promise.all([a, b].map(kerjakan));
cek('acak urutan soal: susunan kedua siswa berbeda, tanpa soal kembar', JSON.stringify(ia) !== JSON.stringify(ib) && new Set(Object.values(ia)).size === 4, [ia, ib]);

// jawaban sebagian dipastikan ikut terhitung untuk PG kompleks dan Benar/Salah
const terdekat = (x, sudah) => x.titik.filter((p) => !sudah.has(p.id)).sort((p, q) => Math.hypot(p.x - x.pos.x, p.z - x.pos.z) - Math.hypot(q.x - x.pos.x, q.z - x.pos.z))[0];
const cari = async (x, sudah, jenis) => {
  for (let p; (p = terdekat(x, sudah)); ) {
    const q = await buka(x, p);
    sudah.add(p.id);
    if (!q.ok) continue;
    if (q.question.type === jenis) return q.question;
    await emit(x.s, 'answer:submit', { token: q.question.token, answer: q.question.type === 'pg' ? { type: 'pg', index: 0 } : q.question.type === 'pgk' ? { type: 'pgk', indices: [0, 2] } : { type: 'kategori', values: [0, 1] } });
  }
  return null;
};
if (!Object.values(ia).includes('Genap?')) {
  const q = await cari(a, new Set(dekat.map((p) => p.id)), 'pgk');
  const r = await emit(a.s, 'answer:submit', { token: q.token, answer: { type: 'pgk', indices: [0] } });
  cek('PG kompleks separuh benar mendapat separuh poin', r.result?.sebagian === 5, r);
} else cek('PG kompleks separuh benar mendapat separuh poin', true);

// kunci saat keluar
const r1 = await emit(b.s, 'game:left', { lama: 1500 });
cek('keluar sebentar: diperingatkan, belum terkunci', r1.peringatan === true && !r1.terkunci && (await pantau(2)).keluar === 1, r1);
const r2 = await emit(b.s, 'game:left', { lama: 1500 });
cek('keluar kedua kalinya: terkunci', r2.terkunci === true && b.kunci === true && (await pantau(2)).terkunci === true, r2);
cek('selama terkunci soal tidak bisa dibuka', /terkunci/.test((await buka(b, dekat[0])).error ?? ''));
await http(`/sessions/${sesi.id}/roster/2/unlock`, 'POST', {});
await sleep(150);
cek('Buka kunci: siswa bisa lanjut', b.kunci === false && !(await pantau(2)).terkunci);
cek('keluar lebih dari 5 detik: langsung terkunci', (await emit(b.s, 'game:left', { lama: 9000 })).terkunci === true);
await http(`/sessions/${sesi.id}`, 'PATCH', { settings: { kunciKeluar: false } });
await sleep(150);
cek('kunci dimatikan guru: siswa yang terkunci langsung terbuka', b.kunci === false);

// soal yang dihapus di tengah permainan
// (yang sudah pernah dibuka seorang siswa tetap bisa dikerjakan teman-temannya, supaya soalnya adil)
const belum = bank.filter((q) => !Object.values(ib).includes(q.prompt));
const sisa = belum.find((q) => !dibuka.has(q.prompt)) ?? belum[0];
const tetap = dibuka.has(sisa.prompt);
await http('/questions/delete', 'POST', { ids: [sisa.id] });
const lewat = new Set(dekat.map((p) => p.id));
let hilang = false;
for (let p; (p = terdekat(b, lewat)); ) {
  const q = await buka(b, p);
  lewat.add(p.id);
  if (!q.ok) {
    hilang = true;
    break;
  }
  await emit(b.s, 'answer:submit', { token: q.question.token, answer: q.question.type === 'pg' ? { type: 'pg', index: 0 } : q.question.type === 'pgk' ? { type: 'pgk', indices: [0, 2] } : { type: 'kategori', values: [0, 1] } });
}
await sleep(200);
cek(tetap ? 'soal yang dihapus tetapi sudah pernah dibuka: tetap bisa dikerjakan' : 'soal yang dihapus: titiknya hilang untuk siswa itu, sisanya tetap', hilang === !tetap && b.titik.length === (tetap ? 7 : 6), [hilang, b.titik.length, tetap]);

// nilai disembunyikan lalu ditampilkan
await http(`/sessions/${sesi.id}/end`, 'POST', {});
await sleep(300);
cek('nilai belum ditampilkan ke siswa', a.hasil.at(-1)?.nilai === null, a.hasil.at(-1));
await http(`/sessions/${sesi.id}`, 'PATCH', { settings: { tampilNilai: true } });
await sleep(300);
const resmi = (await http(`/sessions/${sesi.id}/hasil`)).baris.find((x) => x.absen === 1 || x.nama === 'Anak 1');
cek('Tampilkan nilai: siswa melihat nilai yang sama dengan halaman Hasil', typeof a.hasil.at(-1).nilai === 'number' && a.hasil.at(-1).nilai === resmi.nilai, [a.hasil.at(-1).nilai, resmi]);

await http(`/sessions/${sesi.id}`, 'DELETE');
a.s.disconnect();
b.s.disconnect();
console.log(gagal ? `GAGAL ${gagal}` : 'LULUS semua');
process.exit(gagal ? 1 : 0);
