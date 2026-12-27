/**
 * Uji kode pribadi siswa: satu kode per siswa, berlaku di semua sesi kelasnya, langsung masuk tanpa memilih nama.
 *   BASE_URL=http://localhost:3000 TEACHER_REGISTRATION_CODE=kode-ci node tests/integration/kode-siswa.mjs
 */
import { io } from 'socket.io-client';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const REG = process.env.TEACHER_REGISTRATION_CODE ?? '';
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
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
async function guru(nama) {
  const email = `guru-kode-${nama}-${Date.now()}@sekolah.id`;
  const call = async (path, method = 'GET', body, token) => {
    const r = await fetch(`${BASE}/api${path}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  expect((await call('/auth/register', 'POST', { email, password: 'kode-pass-1', name: `Guru ${nama}`, registrationCode: REG || undefined })).status === 200, 'daftar guru');
  const { token } = (await call('/auth/login', 'POST', { email, password: 'kode-pass-1' })).body;
  const api = (p, m, b) => call(p, m, b, token);
  const soal = { subject: 'IPAS', grade: 5, phase: 'C', topic: 'K', learningOutcome: '', type: 'pg', prompt: 'Soal kode', options: ['a', 'b'], right: [], key: { type: 'pg', index: 0 }, explanation: '', difficulty: 'sedang', points: 10, world: 'semua' };
  await api('/questions/import/commit', 'POST', { filename: 'x', questions: [soal], duplicateMode: 'lewati' });
  return api;
}
const sockets = [];
/** Satu "perangkat": mengetik kode lalu menunggu jawaban server. */
async function masuk(code, claimToken) {
  const s = io(`${BASE}/play`, { transports: ['websocket'], forceNew: true });
  sockets.push(s);
  const st = { s, kicked: null };
  s.on('kicked', (m) => (st.kicked = m.reason));
  await new Promise((r) => s.once('connect', r));
  st.r = await new Promise((res) => s.timeout(8000).emit('join', { code, claimToken }, (e, r) => res(e ? { ok: false, error: 'timeout' } : r)));
  return st;
}

console.log(`EDUVERSE uji kode pribadi siswa → ${BASE}`);
const A = await guru('a');
const B = await guru('b');
const sesi = async (api, className, extra = {}) => (await api('/sessions', 'POST', { title: 'Main', className, settings: { questionMode: 'misi' }, ...extra })).body;
let list = [];
const kode = (absen) => list.find((s) => s.absen === absen).code;

await check('33 siswa disimpan → 33 kode unik; guru lain tidak melihat & tidak bisa mengubahnya', async () => {
  const r = await A('/siswa', 'POST', { className: '5B', siswa: Array.from({ length: 33 }, (_, i) => ({ absen: i + 1, nama: `Siswa ${i + 1}` })) });
  expect(r.status === 200 && r.body.saved === 33, r);
  list = (await A('/siswa')).body.items;
  expect(list.length === 33 && new Set(list.map((s) => s.code)).size === 33 && list.every((s) => /^[A-HJ-NP-Z2-9]{6}$/.test(s.code)), list.slice(0, 2));
  expect((await B('/siswa')).body.items.length === 0, 'terlihat guru lain');
  expect((await B(`/siswa/${list[0].id}/kode`, 'POST')).status === 404 && (await B('/siswa/hapus', 'POST', { ids: [list[0].id] })).body.deleted === 0, 'guru lain bisa mengubah');
  const tanpaLogin = await fetch(`${BASE}/api/siswa`);
  expect(tanpaLogin.status === 401, `tanpa login ${tanpaLogin.status}`);
});
await check('Mengubah nama tidak mengubah kode; nomor dobel & nama kosong ditolak', async () => {
  await A('/siswa', 'POST', { className: 'kelas 5 b', siswa: [{ absen: 1, nama: 'Adit' }] });
  const baru = (await A('/siswa')).body.items;
  expect(baru.length === 33 && baru[0].nama === 'Adit' && baru[0].code === kode(1) && baru[0].className === '5B', baru[0]);
  list = baru;
  expect((await A('/siswa', 'POST', { className: '5B', siswa: [{ absen: 1, nama: 'A B' }, { absen: 1, nama: 'C D' }] })).status === 400, 'dobel');
  expect((await A('/siswa', 'POST', { className: '5B', siswa: [{ absen: 1, nama: ' ' }] })).status === 400, 'kosong');
});
await check('Belum ada permainan → pesan ramah dengan nama siswa; kode salah ditolak', async () => {
  const x = await masuk(kode(1));
  expect(!x.r.ok && /Halo Adit! Gurumu belum membuka/.test(x.r.error), x.r);
  expect(/tidak ditemukan/.test((await masuk('ZZZZZZ')).r.error), 'kode salah');
});

let s1;
let hp;
await check('Kode langsung masuk: nama, absen, tanpa persetujuan guru', async () => {
  s1 = await sesi(A, 'Kelas 5B');
  await sesi(B, '5B'); // kelas bernama sama milik guru lain tidak boleh tertukar
  hp = await masuk(kode(1).toLowerCase());
  expect(hp.r.ok && hp.r.me.nama === 'Adit' && hp.r.me.absen === 1 && hp.r.me.approved && hp.r.baru && hp.r.code === s1.code && hp.r.token, hp.r);
  const live = (await A(`/sessions/${s1.id}`)).body.live.students;
  expect(live.length === 33 && live.find((s) => s.absen === 1).online, live.slice(0, 2));
});
await check('Kode sesi tidak bisa dipakai untuk mengaku sebagai teman; sambung ulang dengan token tetap bisa', async () => {
  expect(/kode pribadi/.test((await masuk(s1.code)).r.error), 'kode sesi diterima');
  expect(/kode pribadi/.test((await masuk(s1.code, 'token-palsu')).r.error), 'token palsu diterima');
  hp.s.disconnect();
  await sleep(200);
  const lagi = await masuk(s1.code, hp.r.token);
  expect(lagi.r.ok && lagi.r.me.absen === 1, lagi.r);
  lagi.r.token = hp.r.token;
  hp = lagi;
});
await check('Ganti perangkat dengan kode yang sama: perangkat lama keluar, identitas tidak dobel', async () => {
  const baru = await masuk(kode(1));
  await sleep(300);
  expect(baru.r.ok && hp.kicked && !hp.s.connected, { kicked: hp.kicked });
  expect(!(await masuk(s1.code, hp.r.token)).r.ok, 'token lama masih berlaku');
  expect((await A(`/sessions/${s1.id}`)).body.live.students.filter((s) => s.absen === 1).length === 1, 'dobel');
  hp = baru;
});
await check('Seluruh kelas masuk bersamaan', async () => {
  const semua = await Promise.all(list.slice(1).map((s) => masuk(s.code)));
  expect(semua.every((x, i) => x.r.ok && x.r.me.absen === list[i + 1].absen), semua.find((x) => !x.r.ok)?.r);
  expect((await A(`/sessions/${s1.id}`)).body.live.online === 33, 'online ≠ 33');
});
await check('Siswa pindahan yang ditambahkan setelah sesi dibuat bisa langsung masuk', async () => {
  await A('/siswa', 'POST', { className: '5B', siswa: [{ absen: 34, nama: 'Zahra' }] });
  list = (await A('/siswa')).body.items;
  const x = await masuk(kode(34));
  expect(x.r.ok && x.r.me.nama === 'Zahra', x.r);
});
await check('Dikeluarkan guru → kode ditolak di sesi itu', async () => {
  await A(`/sessions/${s1.id}/roster/34/kick`, 'POST');
  expect(/dikeluarkan/i.test((await masuk(kode(34))).r.error), 'masih bisa masuk');
});
await check('Sesi berikutnya: kode yang sama otomatis menuju permainan baru; yang sedang dimainkan diutamakan', async () => {
  await A(`/sessions/${s1.id}/start`, 'POST');
  await sleep(6000);
  const s2 = await sesi(A, '5B');
  expect((await masuk(kode(2))).r.code === s1.code, 'pindah dari permainan yang sedang berjalan');
  await A(`/sessions/${s1.id}/end`, 'POST');
  const x = await masuk(kode(2));
  expect(x.r.ok && x.r.code === s2.code && x.r.baru, x.r);
  await A(`/sessions/${s2.id}`, 'DELETE');
  const y = await masuk(kode(2));
  expect(y.r.ok && y.r.code === s1.code && y.r.state.status === 'selesai', y.r);
});
await check('Ganti kode → kartu lama mati; hapus siswa → kodenya mati; sesi lain tetap bisa memakai kode kelas', async () => {
  const lama = kode(3);
  const r = await A(`/siswa/${list.find((s) => s.absen === 3).id}/kode`, 'POST');
  expect(r.body.code && r.body.code !== lama && /tidak ditemukan/.test((await masuk(lama)).r.error), r);
  await A('/siswa/hapus', 'POST', { ids: [list.find((s) => s.absen === 4).id] });
  expect(/tidak ditemukan/.test((await masuk(kode(4))).r.error), 'kode siswa terhapus masih berlaku');
  const s3 = await sesi(A, '5B', { kodePribadi: false });
  const x = await masuk(s3.code);
  expect(x.r.ok && x.r.me === null, x.r);
});
for (const s of sockets) s.disconnect();
console.log(gagal ? `\nGAGAL — ${gagal} pemeriksaan` : '\nLULUS — kode pribadi siswa');
process.exit(gagal ? 1 : 0);
