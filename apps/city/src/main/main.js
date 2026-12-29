/** Halaman siswa Djawas City Explorer: lobi → pilih karakter → misi sebanyak soalnya → jelajah bebas → podium. */
import '../../../ekspedisi/src/main/gaya.css';
import '../../../racing/src/main/gaya.css';
import './gaya.css';
import { menit, sisaWaktu, statusMisi } from '../../../ekspedisi/src/aturan.js';
import { warnaPeserta } from '../../../ekspedisi/src/data/bot-dasar.js';
import { AWALAN } from '../../../ekspedisi/src/data/nama.js';
import { Sesi } from '../../../ekspedisi/src/data/sesi.js';
import { bacaKunci, el, h, ikon, konfeti } from '../../../ekspedisi/src/ui.js';
import { galat3D, layarMenyala, pulihkanGrafis, tahanGalat } from '../../../ekspedisi/src/layar.js';
import { bukaKuis } from '../../../ekspedisi/src/main/kuis.js';
import { ingat, ingatRuang, keLobi, lupakanRuang, mulaiLobi, putarHP } from '../../../ekspedisi/src/main/lobi.js';
import { aturBisu, bisu, siapkanSuara } from '../../../ekspedisi/src/main/suara.js';
import { ATURAN_KOTA, UPAH, antreanSoal, skorKota } from '../data/aturan.js';
import { GADGET, pilihGadget } from '../data/gadget.js';
import { KATEGORI, susunMisi } from '../data/misi.js';
import { bacaKota } from '../data/pos.js';
import { SAPAAN, SATWA } from '../data/kehidupan.js';
import { sisaUang } from '../data/toko.js';
import { pembalapPeserta, pembalapSah } from '../data/warga.js';
import { JALAN_KAKI, KENDARAAN, nomorKendaraan } from '../gerak/kendaraan.js';
import { minimap } from '../peta/gambar.js';
import { ZONA, zonaDari } from '../peta/zona.js';
import { bukaGarasi, bukaPeta } from './garasi.js';
import { gambar } from './ikon.js';
import { pilihKarakter } from './karakter.js';
import { Kendali } from './kendali.js';
import { aturMusik, bunyiJalan, hentiMusik, musik, musikMati, suara } from './suara.js';

const NAMA = 'Djawas City Explorer';
const app = el('app');
const params = new URLSearchParams(location.search);
const lemah = (navigator.deviceMemory ?? 8) <= 3 || (navigator.hardwareConcurrency ?? 8) <= 4;
const TINGKAT = [['Rendah', 'rendah'], ['Sedang', 'sedang'], ['Tinggi', 'tinggi'], ['Ultra', 'ultra']];
const kualitas = params.get('grafis') ?? ingat.baca('grafis') ?? (lemah ? 'rendah' : matchMedia('(pointer: coarse)').matches ? 'sedang' : 'tinggi');
const HITUNG = 3400; // 3-2-1-MULAI
const JEDA_KILAT = 45; // detik antara dua bus kilat
const DEKAT_TUJUAN = 800; // halte sedekat ini dari tujuan misi terkunci, supaya perjalanannya tidak terlewati
const NADA = { kota: 0, pantai: 3, hutan: -2, bandara: 2, salju: 5, masa: -4 };
const kecil = (t) => h('p', null, t);

let mesin; // { dunia, Kota, Armada3D, keadaanHari, FASE, CUACA } setelah 3D siap
let main = null;
let pamer = null; // karakter di layar pilih karakter
const siap3D = (async () => {
  await new Promise((r) => setTimeout(r, 30)); // lobi tampil dulu
  const [{ Dunia }, { Kota }, { Armada3D }, hari] = await Promise.all([import('../dunia/dunia.js'), import('./kota.js'), import('../dunia/armada3d.js'), import('../dunia/hari.js')]);
  const dunia = new Dunia(el('kanvas'), kualitas);
  mesin = { dunia, Kota, Armada3D, ...hari };
  // HP yang terlalu berat: lain kali langsung mutu Rendah, kecuali siswa memilih sendiri
  dunia.saatBerat = () => ingat.baca('grafis') ?? ingat.tulis('grafis', 'rendah');
  await dunia.siapkan({ x: 0, z: 90 });
  mesin.siap = true;
  putaran();
  pulihkanGrafis(el('kanvas'), { nama: AWALAN, boleh: () => !main?.podium, sebelum: () => main?.simpan(), ringankan: () => ingat.tulis('grafis', 'rendah') });
  return mesin;
})();
siap3D.catch((e) => {
  console.error(e);
  app.append(h('div', { class: 'galat3d', role: 'alert' }, galat3D(e)));
});

function putaran() {
  const { dunia } = mesin;
  const { kamera } = dunia;
  let lalu = performance.now();
  let t = 0;
  dunia.renderer.setAnimationLoop(tahanGalat((n) => {
    const dt = Math.max(0, Math.min(0.1, (n - lalu) / 1000)); // bingkai pertama bisa bertanda waktu sebelum `lalu`
    lalu = n;
    t += dt;
    kamera.up.set(0, 1, 0);
    if (main?.podium) {
      if (!main.podium.jalan) return;
      main.podium.jalan(dt, kamera);
      return dunia.gambar(dt, main.podium.jalan.fokus, main.podium.T);
    }
    if (main && !pamer) return main.bingkai(dt);
    if (pamer) {
      const p = pamer.obj.position;
      const a = pamer.a + Math.sin(t * 0.4) * 0.3;
      kamera.position.set(p.x + Math.sin(a) * 3.5, p.y + 1.35, p.z + Math.cos(a) * 3.5);
      kamera.lookAt(p.x, p.y + 1, p.z);
      pamer.gerak(dt, {});
      return dunia.gambar(dt, { x: p.x, y: p.y, z: p.z, a, v: 0, zona: 'kota' }, 150);
    }
    // lobi: terbang pelan mengitari pusat kota
    const a = t * 0.045 + 0.5;
    kamera.position.set(Math.sin(a) * 210, 78 + Math.sin(t * 0.1) * 12, 60 + Math.cos(a) * 210);
    kamera.lookAt(0, 14, 20);
    dunia.gambar(dt, { x: kamera.position.x * 0.45, y: 20, z: 20 + kamera.position.z * 0.45, a: a + Math.PI, v: 0, zona: 'kota' }, 200);
  }));
}
/** Karakter contoh saat memilih; null = lepas lagi. */
function tampilkan(k) {
  const { dunia, Armada3D } = mesin;
  const { kamera } = dunia;
  if (k === null) {
    if (pamer) dunia.scene.remove(pamer.obj, pamer.mobil.obj);
    pamer = null;
    return void (kamera.clearViewOffset(), dunia.ukur());
  }
  if (!pamer) {
    const P = dunia.isi.peta;
    const e = P.simpang.k23.ruas[0];
    const q = P.titik(e, Math.min(34, e.total / 2));
    pamer = new Armada3D(k, JALAN_KAKI, 0, { rinci: 1, bayangan: dunia.k.bayangan > 0 });
    pamer.a = q.a;
    pamer.obj.position.set(q.x, q.y, q.z);
    pamer.obj.rotation.y = q.a;
    // mobilnya diparkir di belakangnya
    pamer.mobil = new Armada3D(k, 0, 0, { rinci: 0.6, bayangan: dunia.k.bayangan > 0 });
    pamer.mobil.kosongkan();
    pamer.mobil.obj.position.set(q.x - Math.sin(q.a) * 1.2 + Math.cos(q.a) * 2.1, q.y, q.z - Math.cos(q.a) * 1.2 - Math.sin(q.a) * 2.1);
    pamer.mobil.obj.rotation.y = q.a + 0.5;
    dunia.scene.add(pamer.obj, pamer.mobil.obj);
    dunia.pindah(q);
  } else pamer.ganti(JALAN_KAKI, 0, k);
  pamer.ekspresi('senang', 1.2);
  // panel pilihan ada di kanan: kendaraannya digeser ke tengah ruang kosong di kiri
  kamera.setViewOffset(1000, 1000 / kamera.aspect, 235, 90, 1000, 1000 / kamera.aspect);
}

async function masukRuang(t, kode, siapa, { sendiri = false } = {}) {
  const sesi = new Sesi(t, kode);
  const meta = await sesi.gabung(siapa);
  const tunggu = mesin?.siap ? null : h('div', { class: 'memuat', role: 'status' }, 'Membangun kota…');
  if (tunggu) app.append(tunggu);
  await siap3D;
  tunggu?.remove();
  if (!pembalapSah(siapa.karakter)) {
    app.querySelector('.layar-lobi')?.remove();
    siapa.karakter = await pilihKarakter(app, { awal: ingat.baca('pembalap') ?? pembalapPeserta(siapa), tombol: 'MASUK KOTA', pamer: tampilkan });
    ingat.tulis('pembalap', siapa.karakter);
    tampilkan(null);
    await sesi.gabung(siapa); // selama memilih, guru bisa saja melepas siswa atau mengakhiri permainan
  }
  ingatRuang(sesi, siapa, sendiri);
  layarMenyala();
  main = new Permainan(sesi, siapa, sendiri, meta);
  if (params.has('uji')) window.__kota = { main, mesin };
}

class Permainan {
  constructor(sesi, siapa, sendiri, meta) {
    Object.assign(this, { sesi, siapa, sendiri, soal: {}, jawab: {}, poin: {}, papan: [], peserta: {}, posisi: {}, item: [] });
    this.rupa = {}; // pembalap teman; tetap diingat untuk podium
    this.tertunda = new Set(); // jawaban yang belum sampai karena sinyal
    this.fase = 'muat';
    this.warna = warnaPeserta(siapa, sesi.uid);
    const cocok = (x) => (x?.kode === sesi.kode && x.absen === siapa.absen ? x : null);
    this.simpanan = cocok(ingat.baca('progres'));
    this.milik = cocok(ingat.baca('belanja')) ?? { kode: sesi.kode, absen: siapa.absen, cat: 0, naik: {}, punya: [], habis: 0 };
    this.jam = () => (this.sesi.sekarang() / 1000) % 86_400; // sama di semua HP
    this.kota = new mesin.Kota(mesin.dunia, { uid: sesi.uid, k: siapa.karakter, cat: this.milik.cat, naik: this.milik.naik, nama: siapa.nama, warna: this.warna, absen: siapa.absen }, {
      capai: (m) => void this.#capai(m),
      tahap: (i, t) => this.#tahap(i, t),
      kabar: (jenis, isi) => this.#kabarKota(jenis, isi),
      sibuk: () => this.e.kabar.childElementCount > 0 || !!this.kuis || !!this.lapis,
      jam: this.jam,
    });
    this.#hud();
    this.#awal(meta.zona);
    void mesin.dunia.panaskan?.();
    sesi.pantau('meta', (m) => this.#meta(m));
    sesi.pantau('peserta', (v) => this.#peserta(v ?? {}));
    sesi.pantau('hadir', (v) => ((this.hadir = v ?? {}), sesi.jagaHadir(v), this.#teman()));
    sesi.pantau('pos', (v) => ((this.posisi = v ?? {}), this.#teman()));
    sesi.pantau('papan', (v) => ((this.papan = v ?? []), this.#isiUsai()));
    sesi.pantau(`jawab/${sesi.uid}`, (v) => ((this.jawab = v ?? {}), (this.adaJawab = true), this.#skor()));
    let pernah = false;
    sesi.lepas.push(
      sesi.toko.pantauSambungan((ok) => {
        this.e.putus.hidden = ok || !pernah;
        if (!ok) return;
        if (pernah) void sesi.tandaiHadir();
        pernah = this.kota.kirimLagi = true;
      }),
    );
    this.detak = setInterval(() => this.#detik(), 100);
    void import('../dunia/podium.js').catch(() => {}); // diunduh sejak awal: podium tetap tampil walau sinyal sedang hilang saat permainan diakhiri
    if (sendiri) void this.#wasitSendiri();
  }
  /** Setiap siswa mulai berjalan kaki di samping mobilnya. */
  #awal(zona) {
    const { kota } = this;
    if (kota.k.kd) kota.ganti(0);
    kota.taruhAwal(zona, this.siapa.absen);
    kota.keluar();
    this.#rupaTombol();
  }
  async #wasitSendiri() {
    const [{ Wasit }, { KelasSimulasi }] = await Promise.all([import('../../../ekspedisi/src/data/wasit.js'), import('../data/bot.js')]);
    this.kelas = new KelasSimulasi(this.sesi);
    await this.kelas.lanjut();
    this.wasit = new Wasit(this.sesi, await this.sesi.toko.baca(`${this.sesi.akar}/soal`), undefined, null, ATURAN_KOTA);
  }

  // ---------- tampilan ----------
  #hud() {
    const e = (this.e = {});
    const t = (k, x) => (e[k] = x);
    const bulat = (k, kelas, nama, g, label = nama) => t(k, h('button', { type: 'button', class: `bulat ${kelas}`, 'aria-label': label }, gambar(g, 30), h('small', null, nama)));
    app.replaceChildren(
      h(
        'div',
        { class: 'hud balap kota' },
        h('section', { class: 'kiri-atas' }, t('peta', h('canvas', { class: 'minimap', width: 280, height: 280, role: 'button', 'aria-label': 'Buka peta besar', onclick: () => this.#peta() })), h('div', { class: 'kaca data-saya' }, h('span', { class: 'nama' }, this.siapa.nama), h('span', { class: 'poin-game' }, gambar('koin', 20), t('uang', h('b', { id: 'uang' }, '0'))), t('zona', h('small', { class: 'zona' }, '')))),
        t('kartu', h('section', { class: 'kartu-tugas kaca', hidden: true, 'aria-live': 'polite' })),
        h('section', { class: 'kanan-atas' }, h('div', { class: 'kaca data-balap' }, h('b', null, 'Misi ', t('hitung', h('span', { id: 'misi' }, '0/0'))), h('span', { class: 'waktu' }, ikon('jam', 15), t('waktu', h('b', { id: 'waktu' }, '00:00')))), h('button', { type: 'button', class: 'menu kaca', id: 'garasi', 'aria-label': 'Garasi dan toko', onclick: () => this.#garasi() }, gambar('garasi', 26)), h('button', { type: 'button', class: 'menu kaca', id: 'menu', 'aria-label': 'Menu', onclick: () => this.#menu() }, ikon('menu', 24))),
        t('petunjuk', h('div', { class: 'petunjuk kaca tunggu', hidden: true })),
        t('mundur', h('div', { class: 'hitung-mundur', 'aria-live': 'assertive' })),
        t('salah', h('div', { class: 'salah-arah', hidden: true, role: 'alert' }, gambar('balik', 30), h('b', null, 'Salah arah, putar balik'))),
        t('putus', h('div', { class: 'putus', hidden: true, role: 'status' }, 'Sinyal terputus. Menyambungkan lagi…')),
        t('kabar', h('div', { class: 'kabar', role: 'status' })),
        t('uangNaik', h('div', { class: 'uang-naik', 'aria-hidden': 'true' })),
        t('tawar', h('div', { class: 'tawar' })),
        t('laju', h('div', { class: 'laju' }, h('b', null, '0'), h('small', null, 'km/j'), t('tinggi', h('small', { class: 'tinggi' })), h('span', { title: 'Tabung nitro' }, h('i')))),
        t('stik', h('div', { class: 'stik kaca', 'aria-label': 'Joystick' }, t('kepala', h('i')))),
        h(
          'div',
          { class: 'aksi-kota' },
          bulat('keluar', 'kecil', 'Keluar', 'keluar', 'Turun dari kendaraan'),
          bulat('reset', 'kecil', 'Reset', 'reset', 'Reset posisi'),
          bulat('ganti', 'kecil', 'Ganti', 'ganti', 'Ganti kendaraan'),
          t('pakai', h('button', { type: 'button', class: 'bulat slot-item kosong', id: 'item', 'aria-label': 'Pakai gadget' }, h('span'), h('small', null, 'Gadget'))),
          bulat('drift', 'drift', 'Drift', 'drift'),
          bulat('naik', 'drift naik', 'Naik', 'naik'),
          bulat('turun', 'drift turun', 'Turun', 'turun'),
          bulat('nitro', 'nitro', 'Nitro', 'nitro'),
          bulat('rem', 'rem', 'Rem', 'rem', 'Rem dan mundur'),
          bulat('gas', 'gas', 'Gas', 'gas'),
        ),
      ),
      t('atas', h('div', { class: 'atas-semua' })),
      putarHP(),
    );
    const sekali = { item: () => this.#pakaiItem(), reset: () => this.#reset(), ganti: () => this.#garasi(), keluar: () => this.#naikTurun(), peta: () => this.#peta() };
    for (const [k, n] of [['pakai', 'item'], ['reset', 'reset'], ['ganti', 'ganti'], ['keluar', 'keluar']]) {
      e[k].addEventListener('pointerdown', (ev) => (ev.preventDefault(), n === 'item' && sekali[n]()));
      e[k].addEventListener('click', (ev) => (n !== 'item' || ev.detail === 0) && sekali[n]());
    }
    this.kendali = new Kendali({ ...e, layar: el('kanvas') }, { gas: e.gas, rem: e.rem, drift: e.drift, nitro: e.nitro, naik: e.naik, turun: e.turun }, (n) => this.#bisaJalan && sekali[n]());
    this.kendali.otomatis = ingat.baca('gas', false);
    this.#rupaTombol();
  }
  #rupaTombol() {
    const { k } = this.kota;
    const [u, kaki] = [k.udara, k.kaki];
    const e = this.e;
    const isi = (el, g, nama, label = nama) => (el.replaceChildren(gambar(g, 30), h('small', null, nama)), el.setAttribute('aria-label', label));
    this.kendali.kaki = kaki;
    e.drift.hidden = u || (!kaki && !k.w.nada);
    e.naik.hidden = !u && !kaki;
    e.turun.hidden = !u;
    e.nitro.hidden = e.rem.hidden = kaki;
    e.tinggi.hidden = !u && !kaki;
    e.gas.parentElement.classList.toggle('kaki', kaki);
    isi(e.gas, kaki ? 'jetpack' : 'gas', kaki ? 'Jetpack' : u ? 'Maju' : 'Gas');
    isi(e.drift, kaki ? 'lari' : 'drift', kaki ? 'Lari' : 'Drift');
    isi(e.naik, 'naik', kaki ? 'Lompat' : 'Naik');
    isi(e.turun, 'turun', kaki ? 'Selam' : 'Turun');
    this.naik = null;
    this.#rupaNaik();
  }
  /** Tulisan tombol naik mengikuti apa yang ada di dekat siswa. */
  #rupaNaik() {
    const { kota } = this;
    if (kota.k.kaki) this.e.turun.hidden = !kota.k.renang;
    const apa = kota.k.kaki ? kota.naikApa[0] : 'keluar';
    if (apa === this.naik) return;
    this.naik = apa;
    const [g, nama, label] = { keluar: ['keluar', 'Keluar', 'Turun dari kendaraan'], masuk: ['masuk', 'Masuk', 'Naik kendaraanmu'], pinjam: ['masuk', 'Pinjam', 'Naik mobil pinjaman'], panggil: ['garasi', 'Panggil', 'Naik kendaraanmu yang dikirim ke sini'], kapal: ['garasi', 'Kapal', 'Panggil kapal ke sini'] }[apa];
    this.e.keluar.replaceChildren(gambar(g, 30), h('small', null, nama));
    this.e.keluar.setAttribute('aria-label', label);
    this.e.keluar.classList.toggle('dekat', apa === 'masuk' || apa === 'pinjam');
  }
  /** Turun dari kendaraan, atau naik lagi. */
  #naikTurun() {
    const { kota } = this;
    if (!this.#bisaJalan) return;
    if (kota.k.kaki) kota.masuk();
    else kota.keluar();
    this.#tawaran();
  }
  get #bisaJalan() {
    return this.kota.mode === 'main' && !this.lapis;
  }
  kabarkan(teks, kelas = '', rincian = null, lama = 2600) {
    const x = h('div', { class: `kabar-isi ${kelas}` }, teks, rincian);
    this.e.kabar.replaceChildren(x);
    setTimeout(() => x.remove(), lama);
  }
  /** Layar di atas permainan (garasi, peta, menu): kendaraannya diparkir aman dulu. */
  #lapisan(buka) {
    if (this.lapis || this.kuis || this.podium || this.fase === 'hitung' || this.fase === 'muat') return;
    siapkanSuara();
    const mode = this.kota.mode;
    this.kendali.bersih();
    this.kota.mode = 'kuis';
    this.kota.kirimLagi = true;
    this.lapis = buka(() => {
      this.lapis = null;
      if (this.podium) return;
      // selama layarnya terbuka, permainan bisa saja baru dimulai atau sudah usai
      if (this.kota.mode === 'kuis' && !this.kuis) this.kota.mode = this.fase === 'hitung' ? 'diam' : mode;
      this.kota.kirimLagi = true;
    });
  }
  #tutupLapisan() {
    this.lapis?.();
  }
  #menu() {
    this.#lapisan((tutup) => {
      const usai = () => (tirai.remove(), tutup());
      const segmen = (isi, kini, fn) => h('div', { class: 'segmen' }, ...isi.map(([n, v]) => h('button', { type: 'button', 'aria-pressed': String(v === kini), onclick: (e) => ([...e.currentTarget.parentElement.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))), fn(v)) }, n)));
      const tirai = h(
        'div',
        { class: 'tirai', onclick: (e) => e.target === tirai && usai() },
        h(
          'div',
          { class: 'kotak-menu kaca-terang', role: 'dialog', 'aria-label': 'Menu' },
          h('h2', null, 'Pengaturan'),
          h('div', { class: 'baris-menu' }, h('span', null, 'Grafis'), segmen(TINGKAT, mesin.dunia.tingkat, (v) => (ingat.tulis('grafis', v), this.simpan(), location.reload()))),
          h('div', { class: 'baris-menu' }, h('span', null, 'Suara'), segmen([['Nyala', false], ['Mati', true]], bisu, aturBisu)),
          h('div', { class: 'baris-menu' }, h('span', null, 'Musik'), segmen([['Nyala', false], ['Mati', true]], musikMati, aturMusik)),
          h('div', { class: 'baris-menu' }, h('span', null, 'Gas'), segmen([['Tombol', false], ['Otomatis', true]], this.kendali.otomatis, (v) => ((this.kendali.otomatis = v), ingat.tulis('gas', v)))),
          h('footer', null, h('button', { type: 'button', class: 'tbl polos', onclick: () => keluar() }, 'Keluar'), this.sendiri && this.#tuntas ? h('button', { type: 'button', class: 'tbl hijau', onclick: () => (usai(), void this.wasit?.akhiri()) }, 'Lihat podium') : null, h('button', { type: 'button', class: 'tbl kuning', onclick: usai }, 'Lanjut bermain')),
        ),
      );
      this.e.atas.append(tirai);
      return usai;
    });
  }
  #garasi(tab) {
    const { kota } = this;
    if (!kota.bolehGanti) return this.kabarkan(kota.k.terbang ? 'Mendarat dulu, baru ganti kendaraan.' : 'Tunggu sebentar.', '', null, 1800);
    this.#lapisan((tutup) =>
      bukaGarasi(this.e.atas, {
        tab, milik: this.milik, tutup,
        didapat: () => this.#uang,
        keadaan: { kd: kota.k.kd, k: kota.k.karakter, saran: this.misi ? nomorKendaraan(this.misi.kendaraan) : null },
        pakai: {
          kendaraan: (kd) => (kota.ganti(kd), this.#rupaTombol(), this.#tawaran()),
          dandan: () => (kota.dandani({ cat: this.milik.cat, naik: this.milik.naik }), ingat.tulis('belanja', this.milik)),
          karakter: (k) => {
            this.siapa.karakter = k;
            ingat.tulis('pembalap', k);
            ingatRuang(this.sesi, this.siapa, this.sendiri);
            kota.dandani({ karakter: k });
          },
        },
      }),
    );
  }
  #peta() {
    const { kota } = this;
    this.#lapisan((tutup) =>
      bukaPeta(this.e.atas, {
        tutup,
        data: () => ({ aku: kota.k, tujuan: kota.pandu.t, rute: kota.pandu.rute?.titik, warna: this.misi && KATEGORI[this.misi.j].warna, orang: [...kota.lawan.values()].map((r) => ({ x: r.x, z: r.z, warna: r.warna })) }),
        bolehKilat: (x) => {
          if (kota.k.terbang) return 'Mendarat dulu, baru bisa naik bus kilat.';
          if (kota.t < (this.kilatLagi ?? 0)) return `Bus kilat berikutnya ${Math.ceil(this.kilatLagi - kota.t)} detik lagi.`;
          const s = kota.peta.simpang[x.id];
          const t = kota.pandu.t;
          return t && this.fase === 'main' && !this.#tertinggal && Math.hypot(s.x - t.x, s.z - t.z) < DEKAT_TUJUAN ? 'Halte ini terlalu dekat dengan tujuan. Pilih halte lain, lalu lanjutkan perjalananmu.' : '';
        },
        kilat: (x) => this.#kilat(x),
      }),
    );
  }
  #kilat(x) {
    this.kilatLagi = this.kota.t + JEDA_KILAT;
    const t = h('div', { class: 'kedip-layar' });
    this.e.atas.append(t);
    setTimeout(() => t.remove(), 900);
    this.kota.keHalte(x);
    suara.jemput();
    this.kabarkan(x.nama, 'besar', kecil('Bus kilat sudah sampai.'), 1900);
  }
  #reset() {
    if (!this.#bisaJalan || this.kota.tolong || this.kota.t < (this.resetLagi ?? 0)) return;
    this.resetLagi = this.kota.t + 4;
    this.kota.jemput('reset');
  }

  // ---------- data masuk ----------
  async #meta(m) {
    if (!m) return void (this.pernahMeta && keluar('Ruang ini sudah ditutup guru.'));
    this.pernahMeta = true;
    this.meta = m;
    if (m.status === 'selesai') return void this.#selesai();
    if (m.status !== 'lobi' && !this.memuatSoal) {
      this.memuatSoal = true;
      void this.#ambilSoal();
    }
    if (m.status === 'jeda') {
      this.kuis?.tutup();
      this.layarJeda ??= h('div', { class: 'tirai jeda' }, h('div', null, h('h2', null, 'JEDA'), h('p', null, 'Permainan dijeda guru.')));
      this.e.atas.append(this.layarJeda);
    } else this.layarJeda?.remove();
    // dilihat dari fase, bukan dari kabar sebelumnya: HP yang sinyalnya putus bisa melewatkan kabar Mulai dan langsung menerima Jeda
    if (this.fase === 'muat' && !this.menyiapkan) {
      this.menyiapkan = true;
      if (m.status === 'lobi') this.#latihan();
      else this.#lanjutkan();
    } else if (this.fase === 'latihan' && m.status === 'berjalan') this.#mulai();
    this.#skor();
  }
  async #ambilSoal() {
    // dicoba terus: aturan database baru membuka soal sesaat setelah status berubah, dan sinyal kelas bisa putus tepat saat mulai
    for (let i = 0; this.detak !== null; i++) {
      try {
        this.soal = (await this.sesi.toko.baca(`${this.sesi.akar}/soal`)) ?? {};
        break;
      } catch (e) {
        if (i === 8) this.kabarkan('Soal belum termuat. Periksa sinyalmu, sedang dicoba lagi…');
        console.warn('soal', e?.message);
        await new Promise((r) => setTimeout(r, Math.min(3000, 700 + i * 300)));
      }
    }
    this.poin = Object.fromEntries(Object.entries(this.soal).map(([id, s]) => [id, s.poin]));
    // acaknya mengikuti nomor absen, jadi urutannya sama walau siswa berganti HP
    const kunci = `${this.sesi.kode}-${this.siapa.absen}`;
    this.antrean = antreanSoal(Object.keys(this.soal), kunci);
    this.daftarMisi = susunMisi({ jumlah: this.antrean.length, kunci, zona: this.meta.zona, detik: (this.meta.durasi * 60) / Math.max(1, this.antrean.length) });
    this.#skor();
  }
  #peserta(v) {
    this.peserta = v;
    if (v[this.sesi.uid]) this.terdaftar = true;
    else if (this.terdaftar && this.meta?.status !== 'selesai') return keluar('Guru melepas namamu dari ruang. Kamu bisa masuk lagi.');
    this.#teman();
  }
  #teman() {
    if (this.podium) return;
    this.teks ??= {};
    this.putus ??= {};
    const { kota } = this;
    for (const [uid, p] of Object.entries(this.peserta)) {
      if (uid === this.sesi.uid) continue;
      const teks = this.posisi[uid];
      // sinyal teman putus sebentar: ditunggu 8 detik, tidak langsung hilang lalu muncul lagi
      if (this.hadir?.[uid]) delete this.putus[uid];
      else if (kota.lawan.has(uid)) this.putus[uid] ??= performance.now();
      if (!teks || (!this.hadir?.[uid] && !(performance.now() - this.putus[uid] < 8000))) {
        delete this.putus[uid];
        kota.hapusLawan(uid);
        delete this.teks[uid];
        continue;
      }
      if (this.teks[uid] === teks) continue;
      this.teks[uid] = teks;
      const o = bacaKota(teks);
      if (!o) continue;
      this.rupa[uid] = pembalapPeserta(p, o.k);
      kota.kabarLawan(uid, { nama: p.nama, absen: p.absen, warna: warnaPeserta(p, uid) }, o, this.rupa[uid]);
    }
    for (const uid of kota.lawan.keys()) if (!this.peserta[uid]) kota.hapusLawan(uid);
  }
  /** Seluruh uang yang pernah didapat: misi + jalanan. */
  get #uang() {
    return this.nilai?.skor ?? 0;
  }
  #skor() {
    if (!this.meta) return;
    const s = (this.nilai = skorKota(this.jawab, this.poin, this.meta.mulai ? this.kota.uang : 0));
    this.kota.selesai = s.selesai;
    this.kota.jumlah = this.meta.jumlah;
    this.e.uang.textContent = sisaUang(s.skor, this.milik.habis);
    this.e.hitung.textContent = `${s.selesai}/${this.meta.jumlah ?? 0}`;
  }

  // ---------- alur misi ----------
  #latihan() {
    this.fase = 'latihan';
    this.kota.mode = 'main';
    this.#musik();
    this.e.petunjuk.hidden = false;
    this.e.petunjuk.textContent = 'Menunggu guru memulai. Sentuh kiri layar lalu geser untuk berjalan, geser kanan layar untuk melihat sekeliling. Tekan Masuk untuk naik mobilmu, atau pinjam mobil yang diparkir di pinggir jalan.';
  }
  #musik() {
    musik(NADA[this.kota.zona] ?? 0, 96);
  }
  #mulai() {
    this.#tutupLapisan();
    const { kota } = this;
    kota.uang = 0;
    kota.kunjungi.clear();
    kota.satwa.clear();
    this.item = [];
    this.#gambarItem();
    if (kota.tolong) kota.tolong = null;
    this.#awal(this.meta.zona);
    this.#hitungMundur(this.meta.mulai + HITUNG);
  }
  /** Masuk saat permainan sudah berjalan, atau halaman termuat ulang: kembali ke tempat dan uang terakhir. */
  #lanjutkan() {
    const s = this.simpanan;
    const { kota } = this;
    kota.uang = Math.max(this.meta.uang?.[`a${this.siapa.absen}`] ?? 0, s?.uang ?? 0);
    if (s) {
      kota.ganti(s.kd === JALAN_KAKI ? 0 : s.kd);
      this.#rupaTombol();
      // dimulai di tanah, walau tadi sedang terbang
      kota.taruh({ x: s.x, z: s.z, a: s.a, y: kota.k.udara ? undefined : s.y });
      this.item = (s.item ?? []).filter((n) => GADGET[n]);
      this.#gambarItem();
    }
    this.#hitungMundur(Math.max(this.meta.mulai + HITUNG, this.sesi.sekarang() + 1500));
  }
  #hitungMundur(saat) {
    this.e.petunjuk.hidden = true;
    this.fase = 'hitung';
    this.saatMulai = saat;
    this.angka = null;
    this.kota.mode = 'diam';
    this.#musik();
    this.kota.kirimLagi = true;
  }
  #hitungan() {
    if (this.meta.status === 'jeda') return void (this.saatMulai = Math.max(this.saatMulai, this.sesi.sekarang() + 1500));
    const sisa = this.saatMulai - this.sesi.sekarang();
    const n = sisa > 0 ? Math.min(3, Math.ceil(sisa / 1000)) : 0;
    if (n === this.angka) return;
    this.angka = n;
    this.e.mundur.replaceChildren(h('b', { class: n ? '' : 'go' }, n || 'MULAI!'));
    if (n) return suara.hitung();
    suara.mulai();
    setTimeout(() => this.e.mundur.replaceChildren(), 900);
    this.fase = 'main';
    this.kota.mode = 'main';
    void this.#misiBerikut(600);
  }
  #sisaSoal() {
    return (this.antrean ?? []).filter((id) => !statusMisi(this.jawab[id], false).selesai && !this.tertunda.has(id));
  }
  get #tuntas() {
    return !!this.antrean && this.adaJawab && !this.#sisaSoal().length;
  }
  async #misiBerikut(tunda = 0) {
    if (this.mencari || this.misi) return;
    this.mencari = true;
    await new Promise((r) => setTimeout(r, tunda));
    while ((!this.antrean || !this.adaJawab) && !this.podium) await new Promise((r) => setTimeout(r, 200));
    this.mencari = false;
    if (this.podium || this.fase !== 'main' || this.kuis) return;
    const sisa = this.#sisaSoal();
    if (!sisa.length) return this.#semuaSelesai();
    const m = this.daftarMisi[Math.min(this.daftarMisi.length - 1, this.antrean.length - sisa.length)];
    this.misi = m;
    this.kota.aturMisi(m);
    this.#spanduk(m);
    suara.misi();
  }
  /** Pembuka misi ala film: dua pita hitam dan judulnya. */
  #spanduk(m) {
    const k = KATEGORI[m.j];
    const x = h('div', { class: 'spanduk', style: `--w:${k.warna}` }, h('i'), h('div', null, gambar(k.ikon, 54), h('span', null, `Misi ${m.no} dari ${this.antrean.length} · ${k.nama}`), h('b', null, m.judul), h('small', null, `${m.tahap[0].teks} · ${zonaDari(m.zona).nama}`)), h('i'));
    this.e.atas.append(x);
    setTimeout(() => x.remove(), 2900);
  }
  #tahap(i, t) {
    const m = this.misi;
    if (!m) return;
    const k = KATEGORI[m.j];
    const e = this.e;
    const n = m.tahap.length;
    this.jarak = h('b', { class: 'jarak' }, '');
    this.batas = m.batas ? h('span', { class: 'batas' }) : null;
    e.kartu.hidden = false;
    e.kartu.style.setProperty('--w', k.warna);
    e.kartu.replaceChildren(gambar(k.ikon, 34), h('div', null, h('small', null, n > 1 ? `${i + 1}/${n} · ${m.judul}` : m.judul), h('b', null, t.teks)), h('div', { class: 'ukur' }, this.jarak, this.batas));
    if (i) this.kabarkan(t.teks, '', n > 1 ? kecil(`${i + 1} dari ${n}`) : null, 1500);
    this.#tawaran();
  }
  get #tertinggal() {
    return !!this.misi && this.#terlambat;
  }
  /** Misinya lebih sedikit daripada yang seharusnya selesai pada menit ini. */
  get #terlambat() {
    const terpakai = 1 - sisaWaktu(this.meta, this.sesi.sekarang()) / (this.meta.durasi * 60_000);
    return terpakai > (this.misi ? this.misi.no - 1 : this.nilai.selesai) / this.antrean.length + 0.08;
  }
  /** Tombol bantuan sesuai keadaan: kendaraan yang cocok, atau drone pengantar untuk tujuan yang jauh dan siswa yang tertinggal. */
  #tawaran() {
    const { misi: m, kota } = this;
    const isi = [];
    if (m && this.fase === 'main' && !this.kuis) {
      const saran = nomorKendaraan(m.kendaraan);
      if (saran !== kota.k.kd && !kota.k.kaki && kota.bolehGanti && kota.tahap === 0 && kota.lamaTahap < 25) isi.push(['pakai-saran', KENDARAAN[saran].id, `Pakai ${KENDARAAN[saran].nama}`, () => (kota.ganti(saran), this.#rupaTombol(), suara.miniTurbo(), this.#tawaran())]);
      const jatah = Math.max(35, ((this.meta.durasi * 60) / this.antrean.length) * 0.75);
      const jauh = kota.pandu.jarak < 1e5 ? kota.pandu.jarak : 0;
      const t = m.tahap[kota.tahap];
      if (['kaki', 'cincin'].includes(t.j) && !kota.k.kaki && !kota.k.udara && jauh < 60) isi.push(['turun-kaki', 'jalan', 'Turun, jalan kaki', () => this.#naikTurun()]);
      if (this.naik === 'panggil' && !['kaki', 'cincin'].includes(t.j) && jauh > 150) isi.push(['naik-lagi', 'garasi', 'Panggil mobilmu', () => this.#naikTurun()]);
      if (!kota.tolong && jauh > 130 && t.j !== 'lompat' && t.j !== 'cincin' && (this.#tertinggal || kota.lamaTahap > jatah)) isi.push(['antar', 'drone', 'Drone, antar aku', () => (kota.antar(), this.#tawaran())]);
    }
    const kunci = isi.map((x) => x[0] + x[1]).join();
    if (kunci === this.kunciTawar) return;
    this.kunciTawar = kunci;
    this.e.tawar.replaceChildren(...isi.map(([id, g, teks, fn]) => h('button', { type: 'button', id, class: 'kaca', onclick: fn }, gambar(g, 28), teks)));
  }
  async #capai(m) {
    this.misi = null;
    this.e.kartu.hidden = true;
    this.#tawaran();
    const sisa = this.#sisaSoal();
    if (this.fase !== 'main' || !sisa.length) return void this.#misiBerikut(300);
    this.misiSoal = m;
    await this.#tanya(sisa[0], m);
  }
  async #tanya(id, m) {
    const { kota } = this;
    // dijeda guru tepat saat sampai: soalnya dibuka setelah dilanjutkan
    kota.mode = 'kuis';
    kota.kirimLagi = true;
    this.#tutupLapisan();
    this.kendali.bersih();
    kota.mode = 'kuis';
    while (this.meta.status === 'jeda' && !this.podium) await new Promise((r) => setTimeout(r, 250));
    if (this.podium || !this.#aktif) return;
    const soal = this.soal[id];
    let terkirim = null; // jawaban yang sudah berangkat
    const janji = (v) => {
      this.tertunda.add(id);
      const jadi = (terkirim = this.sesi.jawab(id, v, false).finally(() => this.tertunda.delete(id)));
      jadi.catch(() => terkirim === jadi && (terkirim = null));
      // sinyal lemah: siswa boleh melanjutkan perjalanan, hasilnya menyusul
      return Promise.race([jadi, new Promise((r) => setTimeout(() => r({ selesai: true, tunda: jadi }), 6000))]);
    };
    const k = (this.kuis = bukaKuis(this.e.atas, soal, { cepat: true, judul: `Misi ${m.no} dari ${this.antrean.length}: ${m.judul}`, poin: soal.poin, kirim: janji }));
    k.id = id;
    let r = await k.janji;
    this.kuis = null;
    if (this.podium) return;
    // dijeda saat jawabannya sedang dikirim: tidak ditanyakan lagi, hasilnya menyusul
    if (!r && terkirim && this.meta.status === 'jeda') r = { tunda: terkirim, jeda: true };
    if (!r) {
      // tertutup karena jeda: soal yang sama dibuka lagi; karena waktu habis: selesai
      if (this.meta.status === 'jeda') return this.#tanya(id, m);
      return;
    }
    if (this.fase === 'main') kota.mode = 'main';
    kota.kirimLagi = true;
    if (r.tunda) {
      if (!r.jeda) this.kabarkan('Sinyal lemah. Hasil jawabanmu menyusul.');
      r.tunda.then((x) => this.#hasil(soal, x, m), () => (this.kabarkan('Jawaban tadi belum terkirim. Soalnya akan muncul lagi.'), this.#usaiBatal()));
      return void this.#misiBerikut(1200);
    }
    // sebelum pantauan database tiba, hasil ini sudah dipakai supaya soalnya tidak muncul lagi
    this.jawab = { ...this.jawab, [id]: r.catatan };
    this.#hasil(soal, r, m);
    void this.#misiBerikut(r.benar ? 3000 : 5200);
  }
  /** Jawaban terakhir gagal terkirim setelah layar akhir tampil: misinya dibuka lagi. */
  #usaiBatal() {
    if (this.fase !== 'usai' && this.fase !== 'bebas') return;
    this.usai?.remove();
    this.fase = 'main';
    this.kota.mode = 'main';
    void this.#misiBerikut();
  }
  #hasil(soal, r) {
    this.#skor();
    this.simpan();
    if (this.podium) return;
    const { kota } = this;
    const x = r.benar
      ? h('div', { class: 'hasil-misi lulus' }, h('b', null, 'MISSION PASSED!'), h('span', { class: 'upah' }, gambar('koin', 28), `+${UPAH.benar} Uang Kota`), this.#hadiah())
      : h('div', { class: 'hasil-misi separuh' }, h('b', null, 'MISI SELESAI (50%)'), h('span', { class: 'upah' }, gambar('koin', 24), `+${UPAH.salah} Uang Kota`), h('p', null, 'Jawaban yang benar: ', h('strong', null, r.kunci ? bacaKunci(soal, r.kunci.k).replaceAll('\n', ', ') : '-')));
    this.e.kabar.replaceChildren(x);
    setTimeout(() => x.remove(), r.benar ? 2900 : 5000);
    if (r.benar) {
      suara.lulus();
      kota.saya.ekspresi('senang', 2.6);
      const p = kota.saya.obj.position;
      mesin.dunia.efek.pesta(p.x, p.y + 0.5, p.z);
    } else suara.separuh();
  }
  #hadiah() {
    const n = pilihGadget(this.#terlambat);
    this.item = [...this.item, n].slice(-2);
    suara.dapatItem();
    this.#gambarItem();
    return h('span', { class: 'dapat-item' }, gambar(GADGET[n].ikon, 34), GADGET[n].nama);
  }
  #semuaSelesai() {
    if (this.fase !== 'main') return;
    this.kota.aturMisi(null);
    this.e.kartu.hidden = true;
    this.#tawaran();
    suara.finis();
    konfeti(this.e.atas, 4);
    this.simpan();
    this.fase = 'usai';
    this.kota.mode = 'santai';
    this.kota.kirimLagi = true;
    this.#layarUsai();
  }
  #layarUsai() {
    if (this.podium) return;
    this.usai?.remove();
    const n = this.nilai;
    this.usaiLama = `${n.nilai} ${n.skor}`;
    this.daftarUsai = h('ol');
    this.usai = h(
      'div',
      { class: 'usai kaca' },
      h('h2', null, `Semua ${this.meta.jumlah} misi selesai!`),
      h('p', null, h('b', { class: 'nilai-ujian', id: 'nilai-ujian' }, `Nilai ujian ${String(n.nilai).replace('.', ',')}`), h('span', null, `${n.benar} benar, ${n.salah} belum tepat · ${n.skor} Uang Kota`)),
      this.meta.bebas ? h('button', { type: 'button', class: 'tbl hijau', id: 'jelajah', onclick: () => this.#bebas() }, 'Jelajah bebas') : null,
      h('small', null, 'Uang Kota terbanyak sementara'),
      this.daftarUsai,
      this.sendiri ? h('button', { type: 'button', class: 'tbl kuning', id: 'ke-podium', onclick: () => void this.wasit?.akhiri() }, 'Lihat podium') : h('p', null, this.meta.bebas ? 'Nilai ujianmu sudah terkunci. Jelajah bebas hanya menambah Uang Kota.' : 'Menunggu teman lain. Podium tampil setelah guru mengakhiri permainan.'),
    );
    this.e.atas.append(this.usai);
    this.#isiUsai();
  }
  #isiUsai() {
    if (!this.usai?.isConnected || !this.nilai) return;
    // jawaban terakhir baru sampai: nilainya diperbarui
    if (this.usaiLama !== `${this.nilai.nilai} ${this.nilai.skor}`) return this.#layarUsai();
    this.daftarUsai.replaceChildren(...this.papan.slice(0, 5).map((b) => h('li', { class: b.uid === this.sesi.uid ? 'aku' : '' }, h('span', null, b.nama), h('b', null, b.skor))));
  }
  #bebas() {
    this.usai?.remove();
    this.fase = 'bebas';
    this.kota.mode = this.#aktif ? 'main' : 'santai';
    this.kabarkan('JELAJAH BEBAS', 'besar', kecil('Cari koper rahasia, pinjam mobil, dan coba tanjakan. Nilai ujianmu sudah terkunci.'), 3000);
  }

  // ---------- item ----------
  get #aktif() {
    return this.meta?.status === 'berjalan' && sisaWaktu(this.meta, this.sesi.sekarang()) > 0;
  }
  #gambarItem() {
    const [n, lagi] = this.item;
    const p = this.e.pakai;
    p.classList.toggle('kosong', !n);
    p.style.setProperty('--w', n ? GADGET[n].warna : 'transparent');
    p.replaceChildren(h('span', null, n ? gambar(GADGET[n].ikon, 46) : null, lagi ? h('i', null, gambar(GADGET[lagi].ikon, 22)) : null), h('small', null, n ? GADGET[n].nama : 'Gadget'));
    p.dataset.item = n ?? '';
  }
  #pakaiItem() {
    siapkanSuara();
    const n = this.item[0];
    if (!n || !this.#bisaJalan || this.kota.tolong) return;
    const tolak = this.kota.pakai(n);
    if (tolak) return this.kabarkan(tolak, '', null, 1800);
    this.#rupaTombol();
    this.item.shift();
    this.#gambarItem();
  }

  // ---------- kabar dari jalan ----------
  #kabarKota(jenis, isi) {
    const baru = (k) => !(this.pernah ??= new Set()).has(k) && this.pernah.add(k);
    if (jenis === 'uang') {
      const x = h('span', null, `+${isi.n}`, isi.sebab ? h('small', null, isi.sebab) : null);
      this.e.uangNaik.replaceChildren(x);
      setTimeout(() => x.remove(), 1100);
      this.#skor();
    }
    if (jenis === 'npc') this.kabarkan('Tiin! Hati-hati di jalan', '', baru('npc') ? kecil('Salip lewat jalur sebelah.') : null, 1500);
    if (jenis === 'tepi') this.kabarkan('Ini ujung laut', '', kecil('Kita putar balik ke pulau.'), 1800);
    if (jenis === 'jemput') this.kabarkan({ macet: 'Drone penyelamat datang!', reset: 'Kembali ke jalan', salah: 'Drone membawamu kembali', antar: 'Drone mengantarmu' }[isi], '', null, 1900);
    if (jenis === 'cebur') this.kabarkan('Byur! Ayo berenang', '', kecil(`${KENDARAAN[isi].nama} pulang ke garasi. Tekan Selam atau panggil Kapal.`), 3600);
    if (jenis === 'satwa') this.kabarkan(SATWA[isi].nama, 'kenal-satwa', kecil(SATWA[isi].fakta), 3600);
    if (jenis === 'sapa') this.kabarkan(`“${SAPAAN[Math.floor(Math.random() * SAPAAN.length)]}”`, 'sapa-warga', null, 2400);
    if (jenis === 'mode') this.#rupaTombol(), this.#tawaran(), this.kendali.bersih();
    if (jenis === 'autoDarat') this.kabarkan('Mendarat otomatis…', '', baru('autoDarat') ? kecil('Tekan Maju atau Naik untuk membatalkan.') : null, 1800);
    if (jenis === 'pinjam') this.kabarkan(`${KENDARAAN[isi].nama} dipinjam`, '', baru('pinjam') ? kecil('Nanti dikembalikan ke tempat parkirnya.') : null, 1700);
    if (jenis === 'dikirim') this.kabarkan(`${KENDARAAN[isi].nama} datang!`, '', null, 1300);
    if (jenis === 'zona') {
      const z = zonaDari(isi);
      if (this.kota.mode === 'main' && this.zonaKabar !== isi) this.kabarkan(z.nama, 'besar zona-baru', kecil(z.ket), 1900);
      this.zonaKabar = isi;
      this.#musik();
    }
  }
  bingkai(dt) {
    const { kota } = this;
    if (this.fase === 'hitung') this.#hitungan();
    const beku = this.meta?.status === 'jeda' || (this.meta?.status === 'berjalan' && !this.#aktif);
    const mode = kota.mode;
    if (beku) kota.mode = this.meta.status === 'jeda' ? 'beku' : 'santai';
    kota.langkah(dt, this.kendali.baca());
    if (beku) kota.mode = mode;
    this.e.salah.hidden = !(kota.pandu.salah && kota.mode === 'main' && !kota.tolong && !beku);
    kota.gambar(dt, this.fase === 'usai' || (beku && this.meta.status === 'berjalan') ? 'keliling' : 'kejar');
    this.#kirim();
  }
  /** Keadaan dikirim paling sering sekali per 0,5–1 detik; item dan perubahan keadaan langsung. */
  #kirim() {
    const { kota } = this;
    const kini = performance.now() / 1000;
    const jeda = kota.kirimLagi ? 0.12 : Object.keys(this.peserta).length > 12 ? 1 : 0.5;
    if (this.fase === 'muat' || kini - (this.kirimT ?? -9) < jeda) return;
    const teks = kota.tulis();
    kota.kirimLagi = false;
    if (teks === this.kirimTeks) return;
    this.kirimT = kini;
    this.kirimTeks = teks;
    void this.sesi.toko.tulis(`${this.sesi.akar}/pos/${this.sesi.uid}`, teks).catch(() => {});
  }
  #detik() {
    if (this.podium || !this.meta) return;
    const { e, kota, meta: m } = this;
    const { k } = kota;
    const n = (this.hitungDetik = (this.hitungDetik ?? 0) + 1);
    const jalan = kota.mode === 'main' && !document.hidden;
    bunyiJalan({ v: Math.min(1, Math.abs(k.v) / k.w.vmaks), turbo: k.dorong ? 1 : 0, drift: k.drift && !k.terbang ? 1 : 0, nada: k.w.nada, hidup: jalan && m.status !== 'jeda', terbang: k.terbang && (k.udara || k.kaki), jet: k.jet, baling: k.w.id === 'heli', hover: k.w.id === 'hover' || k.w.id === 'vtol', zona: kota.zona, hujan: mesin.dunia.hari.gerimis, laut: kota.zona === 'pantai' ? 1 : 0 });
    e.laju.firstChild.textContent = Math.round(Math.abs(k.v) * 3.6);
    e.laju.classList.toggle('turbo', !!k.dorong);
    e.laju.querySelector('i').style.width = `${Math.round((k.kaki ? k.bahan : k.nitro) * 100)}%`;
    if (k.udara || k.kaki) e.tinggi.textContent = `${Math.max(0, Math.round(k.y - Math.max(0, kota.peta.tanah(k.x, k.z))))} m`;
    if (n % 2 === 0) {
      const teman = [...kota.lawan.values()].map((r) => ({ x: r.x, z: r.z, warna: r.warna }));
      minimap(e.peta.getContext('2d'), 280, { x: k.x, z: k.z, a: kota.kam.a, rute: kota.pandu.rute?.titik, tujuan: kota.pandu.t, warna: this.misi ? KATEGORI[this.misi.j].warna : undefined, teman }, k.udara ? 380 : k.kaki ? 130 : 230);
    }
    if (this.misi && this.jarak) {
      const d = kota.pandu.jarak;
      this.jarak.textContent = d === Infinity ? '' : d >= 1000 ? `${(d / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(d)} m`;
      if (this.batas) {
        const s = this.misi.batas - kota.lamaMisi;
        this.batas.textContent = s > 0 ? `${Math.ceil(s)} dtk` : '';
        this.batas.classList.toggle('genting', s < 10);
      }
    }
    if (n % 3 === 0 && k.kaki) this.#rupaNaik();
    if (n % 5) return;
    if (this.misi) this.#tawaran();
    const sisa = sisaWaktu(m, this.sesi.sekarang());
    e.waktu.textContent = menit(sisa);
    e.waktu.parentElement.classList.toggle('genting', m.status === 'berjalan' && sisa < 60_000);
    if (m.status === 'berjalan' && sisa <= 0) {
      this.kuis?.tutup();
      this.#tutupLapisan();
      if (!this.habis) (this.habis = true), this.kabarkan('WAKTU HABIS! Menunggu hasil…', 'besar', null, 6000);
    }
    if (Object.keys(this.putus ?? {}).length) this.#teman();
    const hari = mesin.keadaanHari(this.jam());
    e.zona.textContent = `${zonaDari(kota.zona).pendek} · ${hari.cuaca === 'cerah' ? mesin.FASE[hari.fase].nama : mesin.CUACA[hari.cuaca]}`;
    this.#skor();
    this.#isiUsai();
    if (n % 20 === 0) this.simpan();
  }
  simpan() {
    if (this.podium || this.fase === 'muat' || this.fase === 'latihan') return;
    const { k, uang } = this.kota;
    ingat.tulis('progres', { kode: this.sesi.kode, absen: this.siapa.absen, x: k.x, y: k.y, z: k.z, a: k.a, kd: k.kd, uang, item: this.item });
  }

  async #selesai() {
    if (this.podium) return;
    this.podium = { jalan: null, T: 270 }; // upacaranya selalu siang yang cerah
    this.#tutupLapisan();
    this.kuis?.tutup();
    hentiMusik();
    bunyiJalan({ hidup: false });
    // papan terakhir ditulis sesaat sebelum status berubah; baca langsung supaya pasti yang terbaru
    const papan = (await this.sesi.toko.baca(`${this.sesi.akar}/papan`).catch(() => null)) ?? this.papan;
    const { juaraKota, pasangPodium } = await import('../dunia/podium.js');
    app.querySelector('.hud').hidden = true;
    const juara = juaraKota(papan);
    this.kota.buang();
    this.wasit?.henti();
    this.kelas?.henti();
    this.podium.jalan = pasangPodium(mesin.dunia, juara, (x) => (x.uid === this.sesi.uid ? this.siapa.karakter : (this.rupa[x.uid] ?? pembalapPeserta(x))));
    const saya = papan.find((b) => b.uid === this.sesi.uid);
    const ke = saya ? papan.indexOf(saya) + 1 : 0;
    ingat.tulis('progres', null);
    ingat.tulis('belanja', null);
    lupakanRuang();
    // nilai resmi dari tablet guru; bila belum ada, hitungan di HP memakai rumus yang sama
    const nilai = saya?.nilai ?? this.nilai?.nilai ?? 0;
    const benar = saya?.benar ?? this.nilai?.benar ?? 0;
    this.e.atas.replaceChildren(
      h(
        'div',
        { class: 'akhir' },
        h('h2', null, 'JUARA KOTA DJAWAS'),
        h('div', { class: 'juara' }, ...juara.map((j, i) => h('div', { class: `kartu-juara j${i + 1}` }, h('span', null, `Juara ${i + 1}`), h('b', null, j.nama), h('span', null, `${j.skor} Uang Kota`)))),
        h('div', { class: 'ringkas kaca' }, h('span', null, ke ? `Peringkat kota ke-${ke} dari ${papan.length} · ${saya.skor} Uang Kota` : 'Terima kasih sudah bermain'), h('b', { id: 'nilai-akhir' }, `Nilai ujian ${String(nilai).replace('.', ',')} · ${benar} benar dari ${this.meta.jumlah}`), h('button', { type: 'button', class: 'tbl kuning', onclick: () => keluar() }, 'Selesai')),
      ),
    );
    suara.juara();
    konfeti(this.e.atas, 9);
  }
  tutup() {
    clearInterval(this.detak);
    this.detak = null;
    this.kendali.henti();
    this.wasit?.henti();
    this.kelas?.henti();
    this.sesi.tutup();
  }
}
function keluar(pesan = '') {
  if (keluar.sudah) return;
  keluar.sudah = true;
  main?.tutup();
  keLobi(pesan);
}

/** Coba sendiri: pilih zona mulai dan banyaknya misi, seperti yang dilakukan guru. */
function pilihCoba() {
  return new Promise((ok) => {
    const usai = (v) => (tirai.remove(), ok(v));
    let bebas = true;
    const saklar = h('div', { class: 'segmen' }, ...[['Jelajah bebas setelah selesai', true], ['Langsung selesai', false]].map(([t, v]) => h('button', { type: 'button', 'aria-pressed': String(v === bebas), onclick: (e) => ((bebas = v), saklar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)))) }, t)));
    const tirai = h(
      'div',
      { class: 'tirai' },
      h('div', { class: 'kotak-menu kaca-terang pilih-cup', role: 'dialog', 'aria-label': 'Pilih zona mulai' }, h('header', null, h('h2', null, 'Mulai dari mana?'), saklar, h('button', { type: 'button', class: 'tbl polos', onclick: () => usai(null) }, 'Batal')), h('div', { class: 'kisi-cup' }, ...ZONA.map((z) => h('button', { type: 'button', 'data-zona': z.id, style: `--cup:${z.warna}`, onclick: () => usai({ mode: 'individu', ulang: false, durasi: 30, tambahan: { zona: z.id, bebas } }) }, h('b', null, z.nama), h('small', null, z.ket))))),
    );
    app.append(tirai);
  });
}

void mulaiLobi({
  nama: NAMA,
  judul: ['DJAWAS CITY', 'EXPLORER'],
  ajakan: 'Jelajahi enam wilayah dengan sepeda, motor, mobil, kapal, helikopter, dan jetpack. Selesaikan misinya, jawab soalnya, bangun kotamu!',
  panggilan: 'Penjelajah',
  coba: pilihCoba,
  contoh: async () => ({ soal: (await import('../data/contoh.js')).SOAL_CONTOH, KelasSimulasi: (await import('../data/bot.js')).KelasSimulasi }),
  masuk: masukRuang,
});
