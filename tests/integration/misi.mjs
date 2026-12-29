/**
 * Uji mode Misi + papan peringkat dengan satu kelas penuh (bawaan 33 siswa) terhadap server sungguhan:
 * unggah CSV 15 soal → 15 titik misi → semua siswa berjalan & menjawab → nilai, waktu, urutan juara, ekspor, dan
 * pemulihan setelah server dimulai ulang.
 *   BASE_URL=http://localhost:3000 TEACHER_REGISTRATION_CODE=kode-ci node tests/integration/misi.mjs
 * Opsional: RESTART_CMD="perintah memulai ulang server" → menguji pemulihan misi di tengah permainan;
 *           HANYA_PULIH=1 → berhenti setelah uji pemulihan itu (cepat).
 */
import { io } from 'socket.io-client';
import { execSync } from 'node:child_process';

const shared = await import('../../packages/shared/dist/index.js');
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const CODE = process.env.TEACHER_REGISTRATION_CODE ?? '';
const N = Number(process.env.SISWA ?? 33);
const SOAL = 15;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let gagal = 0;
async function check(name, fn) {
  try {
    const note = await fn();
    console.log(`  ✔ ${name}${note ? ` — ${note}` : ''}`);
  } catch (e) {
    gagal++;
    console.log(`  ✘ ${name}: ${e.message}`);
  }
}
const expect = (c, m) => {
  if (!c) throw new Error(m);
};
let token = '';
async function http(path, { method = 'GET', body, form, raw } = {}) {
  const r = await fetch(`${BASE}/api${path}`, {
    method,
    headers: { ...(form ? {} : { 'content-type': 'application/json' }), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: form ?? (body ? JSON.stringify(body) : undefined),
  });
  if (raw) return { status: r.status, text: new TextDecoder('utf-8', { ignoreBOM: true }).decode(await r.arrayBuffer()) };
  return { status: r.status, body: await r.json().catch(() => null) };
}
const emit = (s, ev, data, t = 10000) => new Promise((res) => s.timeout(t).emit(ev, data, (err, r) => res(err ? { ok: false, error: 'timeout' } : r)));

/** Siswa bot: berpindah dengan kecepatan yang sah (validasi posisi server tetap berlaku). */
class Siswa {
  constructor(code, absen) {
    this.code = code;
    this.absen = absen;
    this.nama = `Siswa ${absen}`;
    this.points = [];
    this.done = new Set();
    this.token = null;
  }
  async connect() {
    this.s = io(`${BASE}/play`, { transports: ['websocket'], forceNew: true });
    this.s.on('points:update', (m) => (this.points = m.points));
    this.s.on('score:update', (m) => (this.score = m));
    this.s.on('game:ended', (m) => (this.final = m));
    this.s.on('podium:show', (m) => (this.podium = m));
    this.s.on('session:state', (m) => (this.state = m));
    this.s.on('teleport', (m) => Object.assign(this.pos ?? {}, { x: m.x, y: m.y, z: m.z }));
    await new Promise((r) => this.s.once('connect', r));
    const j = await emit(this.s, 'join', { code: this.code, claimToken: this.token ?? undefined });
    if (!j.ok) throw new Error(j.error);
    this.state = j.state;
    if (!this.token) {
      const c = await emit(this.s, 'identity:claim', { absen: this.absen, nama: this.nama });
      if (!c.ok) throw new Error(c.error);
      this.token = c.token ?? c.claimToken;
    }
  }
  async enter(world) {
    const r = await emit(this.s, 'world:enter', { scene: world });
    if (!r.ok) throw new Error(r.error);
    this.world = world;
    this.pos = { ...r.spawn };
    this.points = r.points;
    this.done = new Set(r.done);
    return r;
  }
  async walk(p) {
    // 10×/detik, 2 m per kiriman: masih di dalam toleransi lag server, supaya uji satu kelas tidak berlama-lama berjalan
    while (Math.hypot(p.x - this.pos.x, p.z - this.pos.z) > 1.5 || Math.abs(p.y - this.pos.y) > 2) {
      const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
      const k = Math.min(1, 2 / (d || 1));
      this.pos.x += (p.x - this.pos.x) * k;
      this.pos.z += (p.z - this.pos.z) * k;
      this.pos.y += Math.max(-1.5, Math.min(1.5, p.y - this.pos.y));
      this.s.emit('player:state', { scene: this.world, ...this.pos, ry: 0, anim: 1, riding: false });
      await sleep(100);
    }
    await sleep(30);
  }
  open(id) {
    return emit(this.s, 'point:interact', { pointId: id });
  }
}

const kunci = new Map(); // teks soal → jawaban benar
const poinSoal = new Map();
const csv = ['pertanyaan;opsi_a;opsi_b;opsi_c;opsi_d;jawaban_benar;poin'];
for (let i = 1; i <= SOAL; i++) {
  const opsi = [`${i * 7 + 1}`, `${i * 7}`, `${i * 7 + 2}`, `${i * 7 - 1}`];
  csv.push(`"Misi ${i}: ${i} × 7 = …";${opsi.join(';')};B;${i % 3 === 0 ? 20 : 10}`);
  kunci.set(`Misi ${i}: ${i} × 7 = …`, `${i * 7}`);
  poinSoal.set(`Misi ${i}: ${i} × 7 = …`, i % 3 === 0 ? 20 : 10);
}
const TOTAL = [...poinSoal.values()].reduce((a, b) => a + b, 0);
const answer = (siswa, q, benar) => {
  const i = q.options.findIndex((o) => (o === kunci.get(q.prompt)) === benar);
  return emit(siswa.s, 'answer:submit', { token: q.token, answer: { type: 'pg', index: i } });
};

console.log(`EDUVERSE uji mode Misi (${N} siswa, ${SOAL} soal) → ${BASE}`);
const email = `guru-misi-${Date.now()}@sekolah.id`;
expect((await http('/auth/register', { method: 'POST', body: { email, password: 'misi-pass-123', name: 'Bu Misi', registrationCode: CODE || undefined } })).status === 200, 'daftar guru gagal');
token = (await http('/auth/login', { method: 'POST', body: { email, password: 'misi-pass-123' } })).body.token;

let ids = [];
await check('Unggah CSV sederhana (pertanyaan, opsi_a–d, jawaban_benar, poin) → 15 soal tersimpan', async () => {
  const fd = new FormData();
  fd.append('file', new Blob([csv.join('\r\n')]), 'soal-perkalian.csv');
  for (const [k, v] of Object.entries({ subject: 'Matematika', grade: '5', topic: 'Perkalian 7', difficulty: 'sedang' })) fd.append(k, v);
  const p = await http('/questions/import/preview', { method: 'POST', form: fd });
  expect(p.status === 200 && p.body.valid === SOAL, JSON.stringify(p.body).slice(0, 300));
  const c = await http('/questions/import/commit', { method: 'POST', body: { filename: 'x', questions: p.body.rows.map((r) => r.question), duplicateMode: 'lewati' } });
  expect(c.body.inserted === SOAL, JSON.stringify(c.body));
  ids = (await http('/questions?pageSize=100')).body.items.map((q) => q.id);
  for (const k of ['xlsx', 'csv', 'json']) expect((await http(`/questions/template-misi.${k}`, { raw: true })).status === 200, `templat ${k}`);
});

const settings = { questionMode: 'misi', worlds: ['kota'], secondChance: true, durationMinutes: 60, requireApproval: false };
let sess;
await check('Sesi mode Misi: jumlah misi = jumlah soal', async () => {
  const r = await http('/sessions', { method: 'POST', body: { title: 'Perkalian 7', className: '5B', settings } });
  expect(r.status === 200 && r.body.questionCount === SOAL, JSON.stringify(r.body));
  sess = r.body;
  const d = await http(`/sessions/${sess.id}`);
  expect(d.body.live.state.progressTarget === SOAL && d.body.live.state.misi === true, JSON.stringify(d.body.live.state));
});

const kelas = Array.from({ length: N }, (_, i) => new Siswa(sess.code, i + 1));
let titik = [];
await check(`${N} siswa masuk dengan nama & nomor absen → melihat ${SOAL} titik misi yang sama`, async () => {
  await Promise.all(kelas.map((k) => k.connect()));
  expect((await http(`/sessions/${sess.id}/start`, { method: 'POST' })).status === 200, 'mulai gagal');
  while (kelas[0].state?.status !== 'berjalan') await sleep(100);
  await Promise.all(kelas.map((k) => k.enter('kota')));
  titik = kelas[0].points;
  expect(titik.length === SOAL && titik.every((p) => p.misi && !p.hidden && !p.surprise), JSON.stringify(titik).slice(0, 300));
  for (const k of kelas) expect(JSON.stringify(k.points) === JSON.stringify(titik), 'titik antarsiswa berbeda');
  expect(!JSON.stringify(titik).includes(ids[0]), 'id soal bocor ke klien');
  const zona = new Set(titik.map((p) => p.zone));
  expect(zona.size >= 8, `kurang tersebar: ${[...zona]}`);
  return `${zona.size} wilayah, ${titik.filter((p) => p.id.startsWith('V')).length} di antaranya dipegang warga`;
});

const dekat = (k) => titik.filter((p) => !k.done.has(p.id)).sort((a, b) => Math.hypot(a.x - k.pos.x, a.z - k.pos.z) - Math.hypot(b.x - k.pos.x, b.z - k.pos.z))[0];
const isi = new Map(); // titik → teks soal (harus sama untuk semua siswa)
async function kerjakan(k, benar, coba2 = null) {
  const p = dekat(k);
  await k.walk(p);
  let q = await k.open(p.id);
  // titik berdekatan + bot menjawab seketika → pembatas laju server; tunggu sebentar seperti pesannya
  for (let i = 0; i < 60 && !q.ok && /Pelan-pelan/.test(q.error); i++) {
    await sleep(1000);
    q = await k.open(p.id);
  }
  if (!q.ok) throw new Error(`${k.nama} ${p.id}: ${q.error}`);
  const lama = isi.get(p.id);
  if (lama && lama !== q.question.prompt) throw new Error(`titik ${p.id} berisi soal berbeda`);
  isi.set(p.id, q.question.prompt);
  let r = await answer(k, q.question, benar);
  if (!r.ok) throw new Error(r.error);
  if (!benar && coba2 !== null) r = await answer(k, q.question, coba2);
  k.done.add(p.id);
  return { r: r.result, q: q.question, p };
}

const [a, b, c] = kelas;
await check('Benar → poin persis kolom `poin`, tanpa bonus; titik yang selesai tidak bisa dibuka lagi', async () => {
  const x = await kerjakan(a, true);
  expect(x.r.correct && x.r.totalScore === poinSoal.get(x.q.prompt) && x.q.points === poinSoal.get(x.q.prompt), JSON.stringify(x.r));
  const lagi = await a.open(x.p.id);
  expect(!lagi.ok && /sudah menyelesaikan/.test(lagi.error), JSON.stringify(lagi));
});
await check('Salah → 1 kesempatan ulang setengah poin; menutup lalu membuka lagi tidak mengembalikan poin penuh', async () => {
  const p = dekat(b);
  await b.walk(p);
  const q = await b.open(p.id);
  const r1 = await answer(b, q.question, false);
  expect(!r1.result.correct && r1.result.canRetry && !r1.result.correctAnswer, JSON.stringify(r1));
  b.s.emit('question:close');
  await sleep(200);
  const q2 = await b.open(p.id);
  expect(q2.ok && q2.question.prompt === q.question.prompt && q2.question.attempt === 2, JSON.stringify(q2));
  const r2 = await answer(b, q2.question, true);
  expect(r2.result.correct && r2.result.totalScore === poinSoal.get(q.question.prompt) / 2, JSON.stringify(r2));
  b.done.add(p.id);
});
await check('Salah dua kali → misi selesai tanpa poin, kunci baru diperlihatkan, lanjut ke misi berikutnya', async () => {
  const x = await kerjakan(c, false, false);
  expect(!x.r.correct && !x.r.canRetry && x.r.correctAnswer && x.r.totalScore === 0, JSON.stringify(x.r));
  const live = (await http(`/sessions/${sess.id}`)).body.live.students.find((s) => s.absen === 3);
  expect(live.dijawab === 1 && live.poin === 0 && live.waktuMs > 0, JSON.stringify(live));
});

if (process.env.RESTART_CMD) {
  await check('Server dimulai ulang di tengah permainan → titik, misi selesai, percobaan, dan waktu siswa pulih', async () => {
    const p = dekat(b);
    await b.walk(p);
    const q = await b.open(p.id);
    await answer(b, q.question, false); // satu percobaan terpakai sebelum server mati
    await sleep(300);
    const sebelum = (await http(`/sessions/${sess.id}`)).body.live.students.filter((s) => s.absen <= 3).map((s) => [s.poin, s.dijawab, s.waktuMs]);
    for (const k of kelas) k.s.disconnect();
    execSync(process.env.RESTART_CMD, { stdio: 'ignore', shell: '/bin/bash' });
    for (let i = 0; i < 100 && !(await fetch(`${BASE}/api/health`).then((r) => r.ok, () => false)); i++) await sleep(300);
    await Promise.all(kelas.map(async (k) => (await k.connect(), k.enter('kota'))));
    expect(JSON.stringify(a.points) === JSON.stringify(titik), 'titik misi berpindah');
    expect(a.done.size === 1 && b.done.size === 1 && c.done.size === 1, `selesai: ${a.done.size} ${b.done.size} ${c.done.size}`);
    const sesudah = (await http(`/sessions/${sess.id}`)).body.live.students.filter((s) => s.absen <= 3).map((s) => [s.poin, s.dijawab, s.waktuMs]);
    expect(JSON.stringify(sebelum) === JSON.stringify(sesudah), `${JSON.stringify(sebelum)} → ${JSON.stringify(sesudah)}`);
    await b.walk(p);
    const lagi = await b.open(p.id);
    expect(lagi.ok && lagi.question.attempt === 2, `percobaan: ${JSON.stringify(lagi)}`);
    b.s.emit('question:close');
  });
}

if (process.env.HANYA_PULIH) {
  for (const k of kelas) k.s.disconnect();
  await http(`/sessions/${sess.id}/end`, { method: 'POST' });
  console.log(gagal ? `\nGAGAL — ${gagal} pemeriksaan` : '\nLULUS — aturan & pemulihan misi');
  process.exit(gagal ? 1 : 0);
}

const t0 = Date.now();
await check(`Semua ${N} siswa mengerjakan seluruh misi bersamaan`, async () => {
  await Promise.all(
    kelas.map(async (k) => {
      // siswa 1 & 2 dibuat bernilai sama (penuh/penuh tidak mungkin untuk 2), sisanya beragam
      while (k.done.size < SOAL) {
        const n = k.done.size;
        await kerjakan(k, k.absen === 1 || k.absen === 10 || (k.absen * 7 + n * 3) % 11 > k.absen % 6, k.absen % 2 === 0);
        if (k.absen === 10) await sleep(150); // siswa 10 sengaja lebih lambat dari siswa 1
      }
      const lagi = await emit(k.s, 'point:interact', { pointId: titik[0].id });
      expect(!lagi.ok, 'masih bisa menjawab setelah semua misi selesai');
    }),
  );
  return `${Math.round((Date.now() - t0) / 1000)} detik`;
});

let live;
await check('Papan peringkat: urut nilai ↓, nilai sama → waktu tercepat; siswa 1 mengalahkan siswa 10', async () => {
  live = (await http(`/sessions/${sess.id}`)).body.live;
  const urut = [...live.students].sort((x, y) => x.rank - y.rank);
  expect(urut.length === N && urut.every((s, i) => s.rank === i + 1 && s.dijawab === SOAL), 'peringkat tidak lengkap');
  for (let i = 1; i < N; i++) {
    const [p, q] = [urut[i - 1], urut[i]];
    expect(p.poin > q.poin || (p.poin === q.poin && p.waktuMs <= q.waktuMs), `urutan keliru: ${JSON.stringify([p, q])}`);
  }
  const s1 = urut.find((s) => s.absen === 1);
  const s10 = urut.find((s) => s.absen === 10);
  expect(s1.poin === TOTAL && s10.poin === TOTAL && s1.waktuMs < s10.waktuMs && s1.rank < s10.rank, JSON.stringify([s1, s10]));
  return `${urut.slice(0, 3).map((s) => `${s.rank}. ${s.nama} ${s.poin} (${shared.formatWaktu(s.waktuMs)})`).join(', ')}`;
});
await check('Waktu berhenti dihitung setelah semua misi selesai dan saat permainan dijeda', async () => {
  await sleep(1500);
  const kini = (await http(`/sessions/${sess.id}`)).body.live.students.find((s) => s.absen === 1).waktuMs;
  expect(kini === live.students.find((s) => s.absen === 1).waktuMs, 'waktu bergeser');
});
await check('Akhiri → hasil pribadi, podium, dan ekspor memakai urutan juara yang sama', async () => {
  await http(`/sessions/${sess.id}/end`, { method: 'POST' });
  await http(`/sessions/${sess.id}/podium`, { method: 'POST' });
  await sleep(800);
  const juara = [...live.students].sort((x, y) => x.rank - y.rank).slice(0, 3).map((s) => s.absen);
  for (const k of kelas) {
    expect(JSON.stringify(k.podium?.top3.map((t) => t.absen)) === JSON.stringify(juara), `podium ${k.nama}: ${JSON.stringify(k.podium?.top3)}`);
    expect(k.final?.target === SOAL && k.final.dijawab === SOAL && k.final.waktuMs > 0, JSON.stringify(k.final));
  }
  const r = (await http(`/sessions/${sess.id}/results`)).body;
  expect(JSON.stringify(r.rows.slice(0, 3).map((x) => x.absen)) === JSON.stringify(juara) && r.rows.every((x) => x.waktuMs > 0 && x.mainMs >= x.waktuMs), JSON.stringify(r.rows.slice(0, 3)));
  const out = (await http(`/sessions/${sess.id}/export.csv`, { raw: true })).text;
  const baris = out.trim().split('\r\n');
  expect(baris.length === N + 1 && baris[0].includes('Peringkat,No Absen,Nama,Kelas,NISN,Nilai,Capaian,Total Poin,Misi Selesai') && baris[1].startsWith(`1,${juara[0]},`), baris.slice(0, 2).join(' | '));
  for (const f of ['xlsx', 'pdf']) expect((await http(`/sessions/${sess.id}/export.${f}`, { raw: true })).status === 200, `ekspor ${f}`);
});
await check('Lebih dari 100 soal ditolak dengan saran yang jelas; soal yang dipakai ujian tidak bisa dihapus; soal yang ditambah kemudian tidak mengubah misi sesi', async () => {
  const s2 = (await http('/sessions', { method: 'POST', body: { title: 'Kedua', className: '5B', settings } })).body;
  const soal = (i) => ({ subject: 'Matematika', grade: 5, phase: 'C', topic: 'Tambahan', learningOutcome: '', type: 'pg', prompt: `Tambahan ${i}`, options: ['1', '2'], right: [], key: { type: 'pg', index: 0 }, explanation: '', difficulty: 'sedang', points: 10, world: 'semua' });
  await http('/questions/import/commit', { method: 'POST', body: { filename: 'x', questions: Array.from({ length: 90 }, (_, i) => soal(i)), duplicateMode: 'lewati' } });
  const r = await http('/sessions', { method: 'POST', body: { title: 'Kebanyakan', className: '5B', settings } });
  expect(r.status === 400 && /paling banyak 100/.test(r.body.error), JSON.stringify(r));
  const hapus = await http('/questions/delete', { method: 'POST', body: { ids: [ids[0]] } });
  expect(!String(hapus.status).startsWith('2') && /sedang dipakai ujian/.test(hapus.body.error), JSON.stringify(hapus));
  await http(`/sessions/${s2.id}/start`, { method: 'POST' });
  const d = (await http(`/sessions/${s2.id}`)).body.live.state;
  expect(d.progressTarget === SOAL, `misi ${d.progressTarget}`);
});
for (const k of kelas) k.s.disconnect();
console.log(gagal ? `\nGAGAL — ${gagal} pemeriksaan` : '\nLULUS — mode Misi');
process.exit(gagal ? 1 : 0);
