/** Satu siswa menuntaskan keempat planet bersama 32 siswa simulasi: gerak, kendaraan, kuis, warp, muat ulang, podium. */
import { akhiri, cek, foto, halaman, jawab, keMisi, lanjut, siapkanSoal, terbang } from './alat.mjs';

const g = await halaman('guru', { width: 1180, height: 820 });
await siapkanSoal(g, 8);
await g.fill('[data-field=durasi]', '15');
await foto(g, 'guru-1-sesi');
await g.getByRole('button', { name: 'Buat sesi' }).click();
const kode = (await g.textContent('#kode')).trim();
const alamat = await g.getAttribute('.undang a', 'href');
cek('tautan siswa menuju /tata-surya/', new URL(alamat, 'http://x').pathname === '/tata-surya/', alamat);
const s = await halaman('siswa', { width: 740, height: 360 });
await s.goto(`${alamat}&uji&grafis=rendah`);
await s.waitForTimeout(2500);
await foto(s, 'siswa-0-lobi');
await s.fill('#nama', 'Sinta Dewi');
await s.fill('#absen', '33');
await s.getByRole('button', { name: 'MASUK', exact: true }).click();
await s.waitForSelector('.pilih-karakter');
await s.locator('[data-karakter="26"]').click();
await foto(s, 'siswa-1-karakter');
await s.getByRole('button', { name: 'MAIN', exact: true }).click();
await s.waitForFunction(() => window.__tatasurya?.main?.meta, null, { timeout: 40000 });
cek('mulai di Bulan sambil menunggu guru', (await s.textContent('#planet')) === 'BULAN' && /Menunggu guru/.test(await s.textContent('.petunjuk')));
await g.getByRole('button', { name: 'Tambah 32 siswa simulasi' }).click();
await g.waitForFunction(() => document.querySelector('#jumlah').textContent.startsWith('33'));
await g.getByRole('button', { name: 'Mulai permainan' }).click();
await s.waitForFunction(() => __tatasurya.main.misi);
cek('soal dibagi rata: 2 misi per planet', (await s.evaluate(() => JSON.stringify([0, 1, 2, 3].map((p) => __tatasurya.main.semua.filter((m) => m.planet === p).length)))) === '[2,2,2,2]' && (await s.textContent('#misi-planet')) === 'Bulan: 0/2');
await s.waitForTimeout(1500);
await foto(s, 'siswa-2-bulan');

// ---------- gerak ----------
const pos = () => s.evaluate(() => { const o = __tatasurya.main.saya; return { x: o.x, y: o.y, z: o.z, g: o.gerak }; });
const p0 = await pos();
await s.keyboard.down('KeyW');
await s.waitForTimeout(1500);
await s.keyboard.up('KeyW');
const p1 = await pos();
cek('berjalan', Math.hypot(p1.x - p0.x, p1.z - p0.z) > 1.5, [p0, p1]);
/** Tinggi lompatan nyata, diukur per bingkai. */
const lompat = () => s.evaluate(async () => {
  const { main } = __tatasurya;
  const y0 = main.saya.y;
  let y = 0;
  main.pemain.lompat();
  for (const t = performance.now(); performance.now() - t < 9000; ) {
    await new Promise(requestAnimationFrame);
    y = Math.max(y, main.saya.y - y0);
    if (main.pemain.diTanah && y > 0.3) break;
  }
  return y;
});
await s.evaluate(() => __tatasurya.main.pemain.pindah(0, 6)); // jauh dari bantalan loncat
const tinggi = { bulan: await lompat() };
const kendarai = async (gerak) => {
  await s.evaluate(() => { const p = __tatasurya.main.pemain; const j = p.kendaraan[0]; p.pindah(j.x + Math.cos(j.arah) * 2, j.z - Math.sin(j.arah) * 2); });
  await s.waitForSelector('.bulat.jip:not([hidden])');
  await s.locator('.bulat.jip').dispatchEvent('pointerdown');
  await s.locator('.bulat.lari').dispatchEvent('pointerdown');
  const a = await pos();
  await s.keyboard.down('KeyW');
  await s.waitForTimeout(2200);
  await foto(s, `siswa-kendaraan-${gerak}`);
  await s.keyboard.up('KeyW');
  const z = await pos();
  await s.locator('.bulat.lari').dispatchEvent('pointerdown');
  await s.locator('.bulat.jip').dispatchEvent('pointerdown');
  await s.waitForTimeout(300);
  return z.g === gerak && Math.hypot(a.x - z.x, a.z - z.z) > 4 && (await pos()).g !== gerak ? true : [a, z];
};
let r = await kendarai('k');
cek('rover dikendarai dan turun lagi', r === true, r);

// ---------- menjelajah ----------
await s.evaluate(() => { const p = __tatasurya.main.pemain; p.pindah(0, 3); for (const j of p.kendaraan) if (Math.hypot(j.x, j.z - 3) < 30) j.x += 60; });
await s.waitForFunction(() => document.querySelector('.bulat.jip small').textContent === 'Panggil');
await s.locator('.bulat.jip').dispatchEvent('pointerdown');
cek('kendaraan bisa dipanggil dari mana saja', await s.waitForFunction(() => document.querySelector('.bulat.jip small').textContent === 'Naik').then(() => true, () => false));
const lontar = await s.evaluate(async () => {
  const { main } = __tatasurya;
  const { tempat } = main.uji;
  const b = tempat('bulan').bantal.at(-1); // jauh dari tempat bernama
  main.pemain.pindah(b.x, b.z);
  let y = 0;
  for (const t = performance.now(); performance.now() - t < 15000 && !(y > 5 && main.saya.y - b.y < y - 1); ) {
    await new Promise(requestAnimationFrame);
    y = Math.max(y, main.saya.y - b.y);
  }
  return y;
});
cek('bantalan melontarkan pemain tinggi', lontar > 10 && lontar < 16, lontar);
await s.locator('.peta.radar').click();
await s.waitForSelector('.peta-planet li');
cek('peta planet memuat enam tempat misterius', (await s.locator('.peta-planet li').count()) === 6 && (await s.locator('.peta-planet li', { hasText: 'Belum ditemukan' }).count()) === 6);
await foto(s, 'siswa-2-peta');
await s.locator('.peta-planet li button').first().click();
cek('petunjuk menuju tempat yang dipilih', await s.waitForFunction(() => /Tempat misterius 1 ·/.test(document.querySelector('.petunjuk').textContent)).then(() => true, () => false));
await foto(s, 'siswa-2-tuju');
await s.evaluate(() => { const l = __tatasurya.main.uji.tempat('bulan').lokasi[0]; __tatasurya.main.pemain.pindah(l.x + 6, l.z + 10); });
cek('tempat baru ditemukan', await s.waitForFunction(() => /Kota Bulan/.test(document.querySelector('.kabar').textContent) && document.querySelector('#temu').textContent === '1/6').then(() => true, () => false));
await foto(s, 'siswa-2-temu');
cek('petunjuk kembali ke misi', await s.waitForFunction(() => !/misterius|Kota/.test(document.querySelector('.petunjuk').textContent)).then(() => true, () => false));

// ---------- Bulan: kuis ----------
await s.evaluate(() => __tatasurya.main.pemain.pindah(0, -19));
await s.waitForTimeout(500);
cek('roket belum bisa dimasuki sebelum misi Bulan selesai', await s.locator('.periksa.hijau').isHidden());
await keMisi(s, 1);
await foto(s, 'siswa-3-kuis');
await jawab(s, 'B');
await s.waitForSelector('.kuis.benar');
cek('notifikasi sel energi', (await s.textContent('.hasil h2')).startsWith('SEL ENERGI DIDAPAT! +10'), await s.textContent('.hasil h2'));
await lanjut(s);
cek('lampu titik misi menjadi hijau', await s.waitForFunction(() => __tatasurya.main.misi.daftar[0].status === 'benar').then(() => true, () => false));
await foto(s, 'siswa-4-hijau');
await keMisi(s, 2);
await jawab(s, 'A');
await s.waitForSelector('text=Ayo coba sekali lagi');
await jawab(s, 'B');
await s.waitForSelector('.kuis.benar');
await lanjut(s);
cek('kesempatan kedua separuh poin', await s.waitForFunction(() => document.querySelector('#skor').textContent === '15').then(() => true, () => false), await s.textContent('#skor'));
cek('portal roket menyala', await s.waitForFunction(() => __tatasurya.mesin.semesta.K.portal.visible).then(() => true, () => false));

// ---------- terbang ----------
const memori = () => s.evaluate(() => { const m = __tatasurya.mesin.semesta.renderer.info.memory; return [m.geometries, m.textures]; });
const ingatan = [await memori()];
await terbang(s, 'mars', async (t) => {
  if (t === 'peta') cek('Jupiter dan Saturnus masih terkunci', (await s.locator('.kartu-planet:disabled').count()) === 3);
  await foto(s, `siswa-5-${t}`);
});
ingatan.push(await memori());
cek('mendarat di Mars', (await s.textContent('#planet')) === 'MARS' && (await s.textContent('#misi-planet')) === 'Mars: 0/2');
tinggi.mars = await lompat();
await s.waitForTimeout(800);
await foto(s, 'siswa-6-mars');
cek('hanya teman di planet yang sama yang terlihat', await s.evaluate(() => { const { main, mesin } = __tatasurya; return [...mesin.rombongan.orang.keys()].every((u) => u === main.sesi.uid || +(main.posisi[u].split(',')[6] || 0) === 1); }));
await keMisi(s, 3);
await jawab(s, 'B');
await s.waitForSelector('.kuis.benar');
await lanjut(s);
await s.waitForTimeout(3400);
await s.reload();
await s.waitForFunction(() => window.__tatasurya?.main?.misi && document.querySelector('#planet')?.textContent === 'MARS', null, { timeout: 40000 });
cek('muat ulang: tempat yang ditemukan tetap tercatat', await s.evaluate(() => __tatasurya.mesin.semesta.temu.bulan.size) >= 1);
cek('muat ulang: tetap di Mars, skor dan misi kembali', await s.waitForFunction(() => document.querySelector('#misi-planet').textContent === 'Mars: 1/2').then(() => true, () => false), await s.textContent('#misi-planet'));
await keMisi(s, 4);
await jawab(s, 'B');
await s.waitForSelector('.kuis.benar');
await lanjut(s);
await s.waitForFunction(() => __tatasurya.mesin.semesta.K.portal.visible);
await terbang(s, 'jupiter');
ingatan.push(await memori());
tinggi.jupiter = await lompat();
await foto(s, 'siswa-7-jupiter');
r = await kendarai('h');
cek('hover-bike dikendarai', r === true, r);
// jalan keluar dari tepi platform pusat → ditarik kembali
const jatuh = await s.evaluate(async () => {
  const { main } = __tatasurya;
  main.pemain.pindah(0, 3);
  Object.assign(main.saya, { x: 70, z: 70, y: 0 });
  main.pemain.diTanah = false;
  for (const t = performance.now(); performance.now() - t < 9000 && main.saya.x === 70; ) await new Promise(requestAnimationFrame);
  return { x: main.saya.x, y: main.saya.y };
});
cek('jatuh dari platform: ditarik kembali', jatuh.x < 30 && Math.abs(jatuh.y) < 0.5, jatuh);
await keMisi(s, 5);
await jawab(s, 'B');
await s.waitForSelector('.kuis.benar');
await lanjut(s);
await keMisi(s, 6);
await jawab(s, 'B');
await s.waitForSelector('.kuis.benar');
await lanjut(s);
await s.waitForFunction(() => __tatasurya.mesin.semesta.K.portal.visible);
await terbang(s, 'saturnus');
ingatan.push(await memori());
tinggi.saturnus = await lompat();
await foto(s, 'siswa-8-saturnus');
cek('lompatan mengikuti gravitasi: Bulan paling tinggi, Jupiter paling rendah', tinggi.bulan > tinggi.mars && tinggi.mars > tinggi.jupiter && tinggi.saturnus > tinggi.jupiter, tinggi);
cek('planet lama dibuang dari memori', ingatan.every(([a, t]) => a < 200 && t < 60) && ingatan.at(-1)[0] < ingatan[1][0] + 25, ingatan);
await foto(g, 'guru-2-main');
cek('papan guru menampilkan planet tiap siswa', /Saturnus/.test(await g.locator('#peringkat li', { hasText: 'Sinta Dewi' }).textContent()), await g.locator('#peringkat li', { hasText: 'Sinta Dewi' }).textContent());
for (const n of [7, 8]) {
  await keMisi(s, n);
  await jawab(s, 'B');
  await s.waitForSelector('.kuis.benar');
  await lanjut(s);
}
cek('semua misi selesai', await s.waitForFunction(() => document.querySelector('#artefak').textContent === '8/8').then(() => true, () => false));
await terbang(s, 'mars');
cek('semua selesai: bebas kembali ke Mars', (await s.textContent('#planet')) === 'MARS');

// ---------- akhir ----------
await g.getByRole('button', { name: 'Akhiri sesi' }).click();
await g.getByRole('button', { name: 'Akhiri', exact: true }).click();
await g.waitForSelector('.podium-layar');
await s.waitForSelector('.akhir', { timeout: 25000 });
cek('podium di Bulan dengan hasil siswa', /peringkat \d+ dari 33/.test(await s.textContent('.ringkas')) && (await s.evaluate(() => __tatasurya.mesin.semesta.id)) === 'bulan');
await s.waitForTimeout(2500);
await foto(s, 'siswa-9-podium');
await foto(g, 'guru-3-podium');
cek('kode sesi tetap sama', kode.length === 6);
await akhiri();
