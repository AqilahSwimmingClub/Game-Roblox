/** Paket Bank Soal EDUVERSE bisa langsung dimainkan di Ekspedisi Pulau (server sungguhan di BASE_URL, guru uji dari setup-teacher.mjs). */
import { createRequire } from 'node:module';
let pw;
try {
  pw = createRequire('/opt/node22/lib/node_modules/')('playwright');
} catch {
  pw = await import('playwright');
}
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const b = await pw.chromium.launch();
const p = await b.newPage();
p.setDefaultTimeout(12_000);
const galat = [];
p.on('pageerror', (e) => galat.push(e.message));
p.on('console', (m) => m.type() === 'error' && galat.push(m.text()));
await p.goto(`${BASE}/ekspedisi/guru.html?demo#soal`);
const bukaBank = async () => {
  await p.getByRole('button', { name: 'Tambah paket soal' }).click();
  await p.getByRole('tab', { name: 'Ambil dari Bank Soal' }).click();
};
await bukaBank();
await p.waitForSelector('text=Masuk dulu ke Panel Guru');
console.log('✓ belum masuk: diarahkan ke Panel Guru');
const token = await p.evaluate(async ([email, password]) => (await (await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) })).json()).token, [process.env.TEACHER_EMAIL ?? 'guru@sekolah.id', process.env.TEACHER_PASSWORD ?? 'rahasia123']);
await p.evaluate((t) => localStorage.setItem('eduverse.guru.token', t), token);
await p.reload();
await bukaBank();
await p.getByRole('button', { name: 'Ambil', exact: true }).first().click();
await p.waitForSelector('text=Periksa soal');
const ringkas = await p.locator('[role=status]').first().textContent();
await p.getByRole('button', { name: 'Simpan paket' }).click();
await p.getByRole('button', { name: 'Mainkan' }).click();
await p.getByRole('button', { name: 'Buat sesi' }).click();
await p.waitForSelector('#kode');
console.log(`✓ paket Bank Soal menjadi sesi (${ringkas})`);
const ok = /^[1-9]\d* soal siap$/.test(ringkas) && !galat.length;
if (!ok) console.log('✗', ringkas, galat);
await b.close();
console.log(ok ? 'SEMUA LULUS' : 'GAGAL');
process.exit(ok ? 0 : 1);
