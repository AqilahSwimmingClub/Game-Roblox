/**
 * Siapkan akun guru uji + soal uji (untuk e2e/uji beban lokal & CI).
 * Mendaftar bila belum ada (guru pertama tidak butuh kode), lalu mengimpor tests/fixtures/soal-uji.json bila bank kosong.
 * Variabel: BASE_URL, TEACHER_EMAIL, TEACHER_PASSWORD, TEACHER_REGISTRATION_CODE (bila server memintanya).
 */
import fs from 'node:fs';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const email = process.env.TEACHER_EMAIL ?? 'guru@sekolah.id';
const password = process.env.TEACHER_PASSWORD ?? 'rahasia123';
let cookie = '';
async function call(path, body) {
  const r = await fetch(`${BASE}/api${path}`, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body ? JSON.stringify(body) : undefined });
  const sc = r.headers.get('set-cookie');
  if (sc) cookie = sc.split(';')[0];
  return { ok: r.ok, status: r.status, data: await r.json().catch(() => null) };
}
let login = await call('/auth/login', { email, password });
if (!login.ok) {
  const reg = await call('/auth/register', { email, password, name: 'Bu Guru Uji', registrationCode: process.env.TEACHER_REGISTRATION_CODE || undefined });
  if (!reg.ok) throw new Error(`Gagal mendaftar guru: ${reg.data?.error ?? reg.status}`);
  login = await call('/auth/login', { email, password });
  if (!login.ok) throw new Error(`Gagal masuk: ${login.data?.error ?? login.status}`);
}
// Bank Soal guru uji diisi dari berkas soal uji (aplikasinya sendiri tidak membawa soal contoh).
if (!(await call('/questions/stats')).data?.total) {
  const questions = JSON.parse(fs.readFileSync(new URL('./fixtures/soal-uji.json', import.meta.url), 'utf8'));
  const c = await call('/questions/import/commit', { filename: 'Soal guru uji', questions, duplicateMode: 'tambah' });
  if (!c.ok) throw new Error(`Gagal mengimpor soal guru uji: ${c.data?.error ?? c.status}`);
}
console.log(`Guru ${email} siap · ${(await call('/questions/stats')).data?.total ?? 0} soal di bank`);
