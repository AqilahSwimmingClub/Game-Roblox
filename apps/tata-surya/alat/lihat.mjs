/** Memotret planet: node alat/lihat.mjs <folder> [bulan,mars,…] */
import { createServer } from 'vite';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [ke, pilih] = process.argv.slice(2);
const root = new URL('..', import.meta.url).pathname;
const port = 5190 + (process.pid % 300);
const v = await createServer({ root, base: '/', configFile: false, cacheDir: `/tmp/vite-${port}`, server: { port, hmr: false, fs: { strict: false } }, logLevel: 'error' });
await v.listen();
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const orang = [{ x: 0, z: 3, arah: 3.6, gerak: 'j', fase: 1.2 }, { x: 2.2, z: 1.2, arah: 0.4, gerak: 'd', k: 20 }, { x: -2.4, z: 0.8, arah: 0.6, gerak: 'm', fase: 2, k: 28 }];
const SUDUT = {
  a: [[4, 3.2, 14], [0, -6, 5], orang],
  b: [[-7, 2.4, 9], [6, -6, 4], [{ x: 0, z: 3, arah: 0.7, gerak: 'NAIK' }, { x: -4.6, z: 5.6, arah: 0.2, gerak: 'd', k: 13 }]],
  c: [[60, 26, 74], [0, -8, 0], []],
  d: [[-24, 3, -150], [-14, -166, 2], [{ x: -18, z: -160, arah: 3, gerak: 'l', fase: 1 }]],
};
/** Tempat bernama: node alat/lihat.mjs <folder> bulan tempat */
if (process.argv[4] === 'tempat') {
  const { LOKASI } = await import('../src/dunia/tempat.js');
  for (const k of Object.keys(SUDUT)) delete SUDUT[k];
  globalThis.sudutTempat = (id) => Object.fromEntries([
    ...LOKASI[id].map((l, i) => {
      const a = Math.atan2(-l.x, -l.z) + 0.5;
      const d = l.r * (id === 'jupiter' ? 1.5 : 1.15);
      return [`t${i + 1}`, [[l.x + Math.sin(a) * d, id === 'jupiter' ? 14 : 5, l.z + Math.cos(a) * d], [l.x, l.z, 4], [{ x: l.x + Math.sin(a) * l.r * 0.8, z: l.z + Math.cos(a) * l.r * 0.8, arah: a + 3.4, gerak: 'd', k: i }]]];
    }),
    ['udara', [[0, 170, 250], [0, 0, 0], []]],
  ]);
}
try {
  const p = await b.newPage({ viewport: { width: 1180, height: 560 } });
  p.on('pageerror', (e) => console.error('GALAT', e.message));
  p.on('console', (m) => /error|warn|dibangun/i.test(m.type() + m.text()) && console.log(m.text().slice(0, 900)));
  await p.goto(`http://localhost:${port}/alat/lihat.html?grafis=${process.env.GRAFIS ?? "tinggi"}`);
  await p.waitForFunction(() => window.siap, null, { timeout: 60000 });
  for (const id of (pilih ?? 'bulan,mars,jupiter,saturnus').split(','))
    for (const [n, a] of Object.entries(globalThis.sudutTempat?.(id) ?? SUDUT)) {
      const arg = JSON.parse(JSON.stringify(a).replace('NAIK', ['bulan', 'mars'].includes(id) ? 'k' : 'h'));
      const r = await p.evaluate(([i, x]) => window.potret(i, ...x), [id, arg]);
      await p.screenshot({ path: `${ke}/${id}-${n}.png` });
      console.log(id, n, JSON.stringify(r));
      if (process.env.BERAT && n === 'a') console.log((await p.evaluate(() => window.berat())).join('\n'));
    }
} finally {
  await b.close();
  await v.close();
}
