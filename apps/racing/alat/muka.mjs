// node alat/muka.mjs → public/pembalap.webp (perlu server `npm run racing` di port 5177 dan Playwright)
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.PW ?? '/opt/node22/lib/node_modules/')('playwright');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage();
await p.goto('http://localhost:5177/racing/alat/muka.html');
await p.waitForFunction('window.siap', null, { timeout: 120000 });
const url = await p.evaluate(() => document.querySelector('canvas').toDataURL('image/webp', 0.86));
fs.writeFileSync(new URL('../public/pembalap.webp', import.meta.url), Buffer.from(url.split(',')[1], 'base64'));
await b.close();
