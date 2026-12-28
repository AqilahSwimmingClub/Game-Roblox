/** Membuat public/karakter.webp (gambar 33 karakter berbaju astronot di pemilih) dari bentuk 3D yang dipakai di permainan. */
import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const root = new URL('..', import.meta.url).pathname;
const v = await createServer({ root, base: '/', configFile: false, server: { port: 5189, fs: { strict: false } }, logLevel: 'error' });
await v.listen();
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage();
  p.on('pageerror', (e) => console.error(e.message));
  await p.goto(`http://localhost:5189/alat/karakter.html${process.argv[2] ? '?belakang' : ''}`);
  await p.waitForFunction(() => window.hasil, null, { timeout: 60000 });
  const isi = Buffer.from((await p.evaluate(() => window.hasil)).split(',')[1], 'base64');
  writeFileSync(process.argv[2] ?? `${root}public/karakter.webp`, isi);
  console.log(`${isi.length} bita`);
} finally {
  await b.close();
  await v.close();
}
