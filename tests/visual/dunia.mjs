/**
 * Potret keempat dunia dari beberapa sudut & jam (hanya melihat; tidak menilai lulus/gagal).
 *   npx vite apps/game --port 5199   lalu   URL=http://localhost:5199 SHOTS=/folder node tests/visual/dunia.mjs [filter]
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const URL_ = process.env.URL ?? 'http://localhost:5199';
const OUT = process.env.SHOTS ?? 'shots';
fs.mkdirSync(OUT, { recursive: true });
const V = [
  ['lobi', { scene: 'lobi', dari: [0, 9, 34], ke: [0, 4, 0] }],
  ['kota-siang', { scene: 'kota', dari: [30, 7, 58], ke: [0, 8, 0], jam: 0.3 }],
  ['kota-taman', { scene: 'kota', dari: [330, 5, -60], ke: [380, 4, -110], jam: 0.3 }],
  ['kota-senja', { scene: 'kota', dari: [-40, 9, -400], ke: [10, 6, -470], jam: 0.55 }],
  ['kota-malam', { scene: 'kota', dari: [30, 7, 58], ke: [0, 8, 0], jam: 0.75 }],
  ['hutan-siang', { scene: 'hutan', dari: [-14, 4, -215], ke: [-60, 6, -160], jam: 0.3 }],
  ['hutan-danau', { scene: 'hutan', dari: [-108, 6, 262], ke: [-190, 3, 235], jam: 0.3 }],
  ['hutan-purba', { scene: 'hutan', dari: [-172, 7, -100], ke: [-205, 14, -125], jam: 0.45 }],
  ['hutan-airterjun', { scene: 'hutan', dari: [-172, 6, 226], ke: [-212, 6, 241], jam: 0.3 }],
  ['hutan-malam', { scene: 'hutan', dari: [-40, 4, -120], ke: [-100, 4, -60], jam: 0.75 }],
  ['hutan-hujan', { scene: 'hutan', dari: [20, 5, 90], ke: [-30, 3, 130], jam: 0.38 }],
  ['laut-pulau', { scene: 'laut', dari: [-52, 9, -52], ke: [0, 4, 0], jam: 0.3 }],
  ['laut-bawah', { scene: 'laut', dari: [95, -7, 95], ke: [125, -10, 125], bawah: true }],
  ['laut-istana', { scene: 'laut', dari: [92, -8, -100], ke: [75, -10, -75], bawah: true }],
  ['laut-kapal', { scene: 'laut', dari: [-108, -6, -60], ke: [-130, -10, -80], bawah: true }],
  ['laut-senja', { scene: 'laut', dari: [140, 7, -120], ke: [180, 9, -150], jam: 0.55 }],
  ['angkasa-stasiun', { scene: 'angkasa', dari: [-34, 6, -165], ke: [0, 10, -225] }],
  ['angkasa-langit', { scene: 'angkasa', dari: [20, 4, -120], ke: [-60, 60, 40] }],
  ['angkasa-kebun', { scene: 'angkasa', dari: [50, 6, -158], ke: [72, 3, -130] }],
  ['angkasa-roket', { scene: 'angkasa', dari: [128, 5, 0], ke: [170, 16, -40] }],
  ['angkasa-meteor', { scene: 'angkasa', dari: [-140, 5, 170], ke: [-200, 4, 220] }],
].filter(([n]) => !process.argv[2] || new RegExp(process.argv[2]).test(n));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1000, height: 560 } });
p.on('pageerror', (e) => console.log('GALAT', e.message));
p.on('console', (m) => m.type() === 'error' && !/ERR_|fonts/.test(m.text()) && console.log('konsol', m.text().slice(0, 600)));
await p.goto(`${URL_}/pratinjau.html?q=${process.env.Q ?? 'tinggi'}`);
await p.waitForFunction(() => window.siap, null, { timeout: 30000 });
for (const [n, o] of V) {
  const r = await p.evaluate((x) => new Promise((ok) => requestAnimationFrame(() => {
    const info = window.potret(x);
    ok({ ...info, png: document.getElementById('scene').toDataURL('image/jpeg', 0.85) });
  })), o);
  fs.writeFileSync(`${OUT}/${n}.jpg`, Buffer.from(r.png.split(',')[1], 'base64'));
  console.log(n, r.panggilan, 'panggilan gambar,', Math.round(r.segitiga / 1000), 'rb segitiga');
}
await b.close();
