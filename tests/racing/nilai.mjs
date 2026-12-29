/** Uji browser: hal yang bisa merusak nilai — putaran selama soal terbuka, dan jeda guru di sekitar Babak Ekstra. */
import { akhiri, cek, foto, halaman, BASE } from './alat.mjs';
const s = await halaman('siswa', { width: 844, height: 390 });
await s.goto(`${BASE}?demo&uji&grafis=rendah`);
await s.click('#coba');
await s.click('[data-cup=nature]');
await s.waitForSelector('.garasi', { timeout: 40_000 });
await s.click('[data-pembalap="0"]');
await s.click('text=BALAPAN');
await s.waitForFunction(() => window.__racing?.main?.fase === 'balap', null, { timeout: 60_000 });

const hasil = await s.evaluate(() => {
  const m = __racing.main;
  const b = m.balap;
  const p = b.L.panjang;
  const M = { belok: 0, gas: true, drift: false };
  const asli = { ...b.saat };
  let e = [];
  m.fase = 'uji';
  Object.assign(b.saat, { kotak() {}, finis: () => e.push('finis'), putaran: (n) => e.push(`putaran ${n}`), kabar: (j) => j === 'taksah' && e.push('hangus') });
  const semua = {};
  for (const [nama, d0, harap] of [['25%', 0.2, 'putaran 2,putaran 3,finis'], ['50%', 0.45, 'putaran 2,putaran 3,finis'], ['75%', 0.7, 'putaran 2,putaran 3,finis'], ['garis start', 0.95, 'putaran 2,putaran 3,finis'], ['garis finis', 2.95, 'finis']]) {
    b.loncat(p * d0, { v: 26 });
    e = [];
    b.mode = 'kuis';
    for (let i = 0; i < 600; i++) b.langkah(1 / 30, M);
    const saatKuis = b.k.d;
    b.mode = 'main';
    for (let t = 0; t < 200 && !e.includes('finis'); t += 1 / 30) {
      b.efek.perisai = 9;
      b.langkah(1 / 30, { ...M, belok: Math.max(-1, Math.min(1, -b.k.l * 0.12 - b.k.psi * 2)) });
    }
    semua[nama] = { ok: e.join() === harap && saatKuis < b.total, e: e.join(), saatKuis };
  }
  Object.assign(b.saat, asli);
  m.fase = 'balap';
  b.mode = 'main';
  return semua;
});
for (const [n, h] of Object.entries(hasil)) cek(`menjawab soal 20 detik sambil melewati ${n}: putaran tetap sah dan bisa finis`, h.ok, h);

// papan nama teman dibuang tepat saat arena disiapkan: pemuatan tidak boleh macet
const muat = await s.evaluate(async () => {
  const { sirkuit } = __racing.mesin;
  const r = sirkuit.renderer;
  const m = new sirkuit.garis.material.constructor();
  m.copy(sirkuit.garis.material);
  const asli = r.compile;
  r.compile = (...x) => {
    const x1 = new sirkuit.garis.constructor(sirkuit.garis.geometry, m);
    sirkuit.scene.add(x1);
    const daftar = asli.apply(r, x);
    void Promise.resolve().then(() => (sirkuit.scene.remove(x1), m.dispose()));
    return daftar;
  };
  const id = sirkuit.K.id;
  const jadi = await Promise.race([sirkuit.muat(id).then(() => true), new Promise((ok) => setTimeout(() => ok(false), 20_000))]);
  r.compile = asli;
  return jadi;
});
cek('teman keluar saat arena dimuat: pemuatan tetap selesai', muat);

// guru menekan Jeda sesaat sebelum soal Babak Ekstra terbuka
await s.evaluate(() => { const m = __racing.main; m.balap.a = 3; m.balap.fin = [9e3, 9e3, 9e3, 0]; m.balap.loncat(m.balap.total - 12, { v: 26 }); });
await s.waitForFunction(() => __racing.main.fase === 'ekstra', null, { timeout: 20_000 });
await s.evaluate(async () => { const m = __racing.main; await m.sesi.jeda(m.meta); });
await s.waitForTimeout(3500);
cek('selama jeda tidak ada soal terbuka', !(await s.$('.kuis')));
await s.evaluate(async () => { const m = __racing.main; await m.sesi.lanjut(m.meta); });
cek('setelah Lanjutkan, soal Babak Ekstra terbuka sendiri', await s.waitForSelector('.kuis', { timeout: 6000 }).then(() => true, () => false));

// jawaban terakhir gagal terkirim setelah layar selesai tampil: siswa harus bisa menjawabnya lagi
await s.evaluate(() => { const m = __racing.main; m.antrean = m.antrean.slice(0, 1); const asli = m.sesi.jawab.bind(m.sesi); m.sesi.jawab = (id, v, ulang, bot) => (bot ? asli(id, v, ulang, bot) : new Promise((_, gagal) => (window.__gagalkan = () => gagal(new Error('uji: sinyal putus'))))); });
await s.locator('.kuis .pilihan').first().click();
await s.locator('.kuis').getByRole('button', { name: 'JAWAB' }).click();
await s.waitForSelector('.usai', { timeout: 15_000 });
cek('jawaban yang masih dikirim tidak ditawarkan lagi', !(await s.$('#jawab-sisa')));
await s.evaluate(() => window.__gagalkan());
cek('jawaban gagal terkirim: tombol untuk menjawabnya lagi muncul', await s.waitForSelector('#jawab-sisa', { timeout: 5000 }).then(() => true, () => false));
await foto(s, 'jawab-sisa');
await akhiri();
