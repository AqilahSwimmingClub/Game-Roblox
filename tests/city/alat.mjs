/** Alat bersama tes Djawas City Explorer. */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
export const BASE = process.env.BASE ?? 'http://localhost:4183/city/';
export const HP = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 };
export const FOTO = process.env.FOTO;
export const peramban = () => chromium.launch({ ...(process.env.NYATA && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost' } } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
export const catatGalat = (p, daftar) => {
  p.on('pageerror', (e) => daftar.push(`${e.message} ${e.stack?.split('\n')[1] ?? ''}`));
  p.on('console', (m) => m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text()) && daftar.push(m.text()));
};
export function harus(syarat, pesan) {
  if (!syarat) throw new Error(`GAGAL: ${pesan}`);
  console.log('ok', pesan);
}
/** Masuk ke demo sendiri sampai hitungan mundur selesai. */
export async function mulaiDemo(p, { zona = 'kota', grafis = 'rendah' } = {}) {
  await p.goto(`${BASE}?demo&uji&grafis=${grafis}`);
  await p.click('#coba');
  await p.click(`[data-zona=${zona}]`);
  await p.click('.garasi .tbl.kuning', { timeout: 90_000 });
  await p.waitForFunction(() => window.__kota?.main.fase === 'main', null, { timeout: 60_000 });
}
/** Letakkan kendaraan tepat di tahap misi berikutnya sampai soalnya muncul. */
export async function keTujuan(p) {
  await p.waitForFunction(() => window.__kota.main.misi && window.__kota.main.kota.misi, null, { timeout: 30_000 });
  await p.evaluate(async () => {
    const { main } = window.__kota;
    for (let i = 0; i < 400 && !main.kuis; i++) {
      const { kota } = main;
      const t = kota.misi?.tahap[kota.tahap];
      if (t) {
        if (t.j === 'kaki' && !kota.k.kaki) kota.keluar();
        const udara = t.j === 'lompat' || t.j === 'cincin';
        Object.assign(kota.k, { x: t.x, z: t.z, v: 0, y: t.j === 'lompat' ? t.y + 3 : t.y, vy: 0, terbang: udara });
        kota.diam = 1;
      }
      await new Promise((r) => setTimeout(r, 60));
    }
  });
  await p.waitForSelector('.kuis', { timeout: 20_000 });
}
/** Jawab soal yang terbuka; benar = pilih jawaban yang tepat menurut kunci di penyimpanan demo. */
export async function jawab(p, benar) {
  const { tipe, k, n } = await p.evaluate(async () => {
    const { main } = window.__kota;
    const id = main.kuis.id;
    const k = (await main.sesi.toko.baca(`${main.sesi.akar}/kunci/${id}`)).k;
    return { tipe: main.soal[id].tipe, k, n: main.soal[id].opsi.length };
  });
  if (tipe === 'bs') {
    for (const [i, v] of k.split(',').entries()) await p.locator('.pernyataan').nth(i).locator('.bs').nth((v === 'B') === benar ? 0 : 1).click();
  } else {
    const huruf = benar ? k.split(',') : [[...'ABCDEF'.slice(0, n)].find((x) => !k.includes(x)) ?? 'A'];
    for (const x of huruf) await p.click(`.pilihan[data-huruf="${x}"]`);
  }
  await p.click('.kuis footer .tbl.kuning');
  await p.waitForSelector('.kuis', { state: 'detached', timeout: 20_000 });
}
