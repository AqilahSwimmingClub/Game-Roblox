/** Halaman siswa Jelajah Tata Surya: lobi → menjelajah empat planet → podium. */
import '../../../ekspedisi/src/main/gaya.css';
import './gaya.css';
import { NAMA, misiUntuk, terbuka, tujuanBerikut } from '../atur.js';
import { LARI_CEPAT_DETIK, STREAK, TIM, hitungSkor, jawabDari, menit, sisaWaktu, statusMisi, urutkanTim } from '../../../ekspedisi/src/aturan.js';
import { warnaPeserta } from '../../../ekspedisi/src/data/bot-dasar.js';
import { bacaPosisi, karakterPeserta, karakterSah } from '../../../ekspedisi/src/data/karakter.js';
import { AWALAN } from '../../../ekspedisi/src/data/nama.js';
import { Sesi } from '../../../ekspedisi/src/data/sesi.js';
import { el, h, ikon, konfeti } from '../../../ekspedisi/src/ui.js';
import { galat3D, layarMenyala, pulihkanGrafis, tahanGalat } from '../../../ekspedisi/src/layar.js';
import { bukaKuis } from '../../../ekspedisi/src/main/kuis.js';
import { pilihKarakter } from '../../../ekspedisi/src/main/pilih.js';
import { ingat, ingatRuang, keLobi, lupakanRuang, mulaiLobi, putarHP } from '../../../ekspedisi/src/main/lobi.js';
import { aturBisu, bisu, siapkanSuara } from '../../../ekspedisi/src/main/suara.js';
import { HAMPA, MULAI, PLANET, ROKET, letakMisi, tempat, tinggi } from '../dunia/tempat.js';
import { suara } from './suara.js';

const app = el('app');
const params = new URLSearchParams(location.search);
const lemah = (navigator.deviceMemory ?? 8) <= 3 || (navigator.hardwareConcurrency ?? 8) <= 4;
const kualitas = params.get('grafis') ?? ingat.baca('grafis') ?? (lemah ? 'rendah' : 'sedang');
const TEKS_KUIS = {
  semangat: ['Tidak apa-apa, astronot hebat belajar dari setiap percobaan!', 'Hampir! Sekarang kamu jadi tahu jawabannya.', 'Tetap semangat, sel energi lain menunggumu!'],
  pujian: ['Hebat sekali!', 'Luar biasa!', 'Keren, astronot!', 'Tepat sekali!'],
  dapat: 'SEL ENERGI DIDAPAT!',
  streak: 'Overdrive 12 detik',
  lanjut: 'LANJUT MENJELAJAH',
};

let mesin; // { semesta, rombongan, … } setelah 3D siap
const siap3D = (async () => {
  await new Promise((r) => setTimeout(r, 30)); // lobi tampil dulu
  const [{ Semesta }, { Rombongan }, { GAYA }, { Misi3D }, { Warp }, { Pemain }, { Kendali }, peta] = await Promise.all([import('../dunia/semesta.js'), import('../../../ekspedisi/src/dunia/penjelajah.js'), import('../dunia/astronot.js'), import('../dunia/misi.js'), import('../dunia/warp.js'), import('./pemain.js'), import('../../../ekspedisi/src/main/kendali.js'), import('../dunia/peta.js')]);
  const semesta = new Semesta(el('kanvas'), kualitas);
  await semesta.muat('bulan');
  mesin = { semesta, rombongan: new Rombongan(semesta, 48, GAYA), Misi3D, Warp, Pemain, Kendali, peta };
  putaran();
  pulihkanGrafis(el('kanvas'), { nama: AWALAN, boleh: () => !main?.podium, sebelum: () => main?.catatPosisi(), ringankan: () => ingat.tulis('grafis', 'rendah') });
  return mesin;
})();
siap3D.catch((e) => {
  console.error(e);
  app.append(h('div', { class: 'galat3d', role: 'alert' }, galat3D(e)));
});

let main = null; // permainan yang sedang berlangsung
function putaran() {
  const { semesta, rombongan } = mesin;
  let lalu = performance.now();
  let t = 0;
  semesta.renderer.setAnimationLoop(tahanGalat((n) => {
    const dt = Math.max(0, Math.min(0.1, (n - lalu) / 1000)); // bingkai pertama bisa bertanda waktu sebelum `lalu`
    lalu = n;
    t += dt;
    const kam = semesta.kamera;
    let fokus;
    if (main?.podium) {
      main.podium(dt, kam);
      fokus = { x: 0, y: 2, z: 4 };
    } else if (main) {
      fokus = main.bingkai(dt, t);
      if (main.warp?.diTerowongan || !semesta.K) return; // terowongan sudah digambar sendiri
    } else {
      // lobi: kamera melayang mengitari basecamp di Bulan dengan Bumi di langit
      const a = Math.sin(t * 0.06) * 0.55 + 0.25;
      kam.position.set(Math.sin(a) * 34, tinggi('bulan', 0, 0) + 6.5, Math.cos(a) * 34);
      kam.lookAt(-4, 9, -20);
      fokus = { x: 0, y: 1, z: -6 };
    }
    main?.misi?.gambar(t, dt, kam);
    rombongan.gambar(dt, kam);
    semesta.gambar(dt, fokus);
  }));
}

async function masukRuang(t, kode, siapa, { sendiri = false } = {}) {
  const sesi = new Sesi(t, kode);
  await sesi.gabung(siapa);
  if (!karakterSah(siapa.karakter)) {
    siapa.karakter = await pilihKarakter(app, { awal: ingat.baca('karakter'), tombol: 'MAIN' });
    ingat.tulis('karakter', siapa.karakter);
    await sesi.gabung(siapa); // selama memilih, guru bisa saja melepas siswa atau mengakhiri permainan
  }
  ingatRuang(sesi, siapa, sendiri);
  layarMenyala();
  app.querySelector('.layar-lobi')?.append(h('div', { class: 'memuat' }, 'Menyiapkan roket…'));
  await siap3D;
  main = new Permainan(sesi, siapa, sendiri);
  if (params.has('uji')) window.__tatasurya = { main, mesin };
}

class Permainan {
  constructor(sesi, siapa, sendiri) {
    Object.assign(this, { sesi, siapa, sendiri, uji: { tempat, ke: (i) => this.#pasangPlanet(i) } });
    this.soal = {};
    this.jawab = {};
    this.poin = {};
    this.papan = [];
    this.tim = siapa.tim ? TIM[siapa.tim].nama : null;
    this.milik = null;
    this.peserta = {};
    this.posisi = {};
    this.rupa = {}; // karakter teman; tetap diingat walau sinyalnya putus, untuk podium
    this.planet = 0;
    const simpanan = ingat.baca('progres');
    this.simpanan = simpanan?.kode === sesi.kode && simpanan.uid === sesi.uid ? simpanan : null;
    this.#hud();
    const { rombongan, semesta, Pemain, Kendali } = mesin;
    semesta.sampel = Object.fromEntries(PLANET.map((p) => [p.id, new Set(this.simpanan?.sampel?.[p.id])]));
    semesta.temu = Object.fromEntries(PLANET.map((p) => [p.id, new Set(this.simpanan?.temu?.[p.id])]));
    semesta.kabar = (k) => this.boleh && !this.dekat && this.meta?.status !== 'lobi' && (k.usai && !k.judul ? this.kabarkan(k.usai) : this.kabarkan(k.judul, 'fakta', h('p', null, k.teks)));
    semesta.sinyalLemah = () => this.kabarkan('Sinyal lemah. Gambar planet sedang dimuat lagi…');
    semesta.guntur = (jarak) => this.boleh && setTimeout(() => suara.guntur(Math.max(0.3, 1.3 - jarak / 400)), jarak * 3);
    this.saya = rombongan.atur(sesi.uid, { nama: siapa.nama, warna: warnaPeserta(siapa, sesi.uid), utama: true, karakter: siapa.karakter });
    this.pemain = new Pemain(this.saya);
    this.pemain.tiba('bulan');
    rombongan.parkir = this.pemain.kendaraan;
    this.kendali = new Kendali({ stik: this.e.stik, kepala: this.e.kepala, layar: el('kanvas'), peta: this.e.peta, lompat: () => this.#lompat() });
    semesta.K.penumpang = this.pemain;
    // siswa memuat ulang halaman di planet lain: langsung dikembalikan ke sana
    if (this.simpanan?.planet) this.pulih = this.#pasangPlanet(this.simpanan.planet, this.simpanan.pos);
    else if (this.simpanan?.pos) this.pemain.tiba('bulan', this.simpanan.pos), (rombongan.parkir = this.pemain.kendaraan);
    this.#namaPlanet();

    sesi.pantau('meta', (m) => this.#meta(m));
    sesi.pantau('peserta', (v) => this.#peserta(v ?? {}));
    sesi.pantau('hadir', (v) => ((this.hadir = v ?? {}), sesi.jagaHadir(v), this.#teman()));
    sesi.pantau('pos', (v) => ((this.posisi = v ?? {}), this.#teman()));
    sesi.pantau('papan', (v) => ((this.papan = v ?? []), this.#skor()));
    sesi.pantau(`jawab/${sesi.uid}`, (v) => this.#jawabMasuk(v ?? {}));
    let pernah = false;
    sesi.lepas.push(
      sesi.toko.pantauSambungan((ok) => {
        this.e.putus.hidden = ok || !pernah;
        if (!ok) return;
        if (pernah) void sesi.tandaiHadir();
        pernah = this.kirimLagi = true;
      }),
    );
    this.jam = setInterval(() => this.#detik(), 250);
    void import('../dunia/podium.js').catch(() => {}); // diunduh sejak awal: podium tetap tampil walau sinyal sedang hilang saat permainan diakhiri
    if (sendiri) void this.#wasitSendiri();
  }
  async #wasitSendiri() {
    const [{ Wasit }, { KelasSimulasi }] = await Promise.all([import('../../../ekspedisi/src/data/wasit.js'), import('../data/bot.js')]);
    this.kelas = new KelasSimulasi(this.sesi);
    await this.kelas.lanjut();
    this.wasit = new Wasit(this.sesi, await this.sesi.toko.baca(`${this.sesi.akar}/soal`));
  }

  // ---------- tampilan ----------
  #hud() {
    const e = (this.e = {});
    const t = (k, x) => (e[k] = x);
    const s = this.siapa;
    const tombol = (k, kelas, ik, teks, fn) => {
      const b = t(k, h('button', { type: 'button', class: `bulat ${kelas}`, 'aria-label': teks }, ikon(ik, 28), h('small', null, teks)));
      b.addEventListener('pointerdown', (ev) => (ev.preventDefault(), fn()));
      b.addEventListener('click', (ev) => ev.detail === 0 && fn()); // papan ketik
      // lompat ditahan = jetpack
      if (k === 'lompat') {
        b.addEventListener('pointerdown', (ev) => ((this.kendali.naik = true), ev.isTrusted && b.setPointerCapture(ev.pointerId)));
        for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => (this.kendali.naik = false));
      }
      return b;
    };
    app.replaceChildren(
      h(
        'div',
        { class: 'hud' },
        h('section', { class: 'kartu-saya kaca' }, t('planet', h('b', { class: 'planet', id: 'planet' })), h('span', { class: 'nama' }, s.nama), s.tim ? h('span', { class: 'tim', style: `--tim:${TIM[s.tim].warna}` }, this.tim) : null, h('div', { class: 'angka' }, h('span', { class: 'skor', title: 'Skor energi' }, ikon('energi', 20), t('skor', h('b', { id: 'skor' }, '0'))), h('span', { class: 'mutiara', title: 'Kristal angkasa' }, ikon('permata', 18), t('sampel', h('b', null, '0'))), h('span', { class: 'mutiara', title: 'Tempat ditemukan' }, ikon('bendera', 18), t('temu', h('b', { id: 'temu' }, '0/6'))), t('peringkat', h('span', { class: 'peringkat' }, '')))),
        h('section', { class: 'kartu-misi kaca' }, h('span', { class: 'artefak' }, t('misiPlanet', h('b', { id: 'misi-planet' }, 'Bulan: 0/0')), h('small', null, 'Total: ', t('artefak', h('b', { id: 'artefak' }, '0/0')))), t('roket', h('span', { class: 'isi-roket', role: 'meter', 'aria-label': 'Energi roket' }, ikon('roket', 18), h('span', null, h('i')))), h('span', { class: 'waktu' }, ikon('jam', 18), t('waktu', h('b', { id: 'waktu' }, '00:00'))), h('button', { type: 'button', class: 'menu', 'aria-label': 'Menu', onclick: () => this.#menu() }, ikon('menu', 24))),
        t('petunjuk', h('div', { class: 'petunjuk kaca', hidden: true })),
        t('cepat', h('div', { class: 'cepat', hidden: true }, 'OVERDRIVE!')),
        t('balap', h('div', { class: 'balap kaca', hidden: true, role: 'status' })),
        t('putus', h('div', { class: 'putus', hidden: true, role: 'status' }, 'Sinyal terputus. Menyambungkan lagi…')),
        t('stik', h('div', { class: 'stik kaca', 'aria-label': 'Joystick' }, t('kepala', h('i')))),
        t('peta', h('canvas', { class: 'peta radar', width: 220, height: 220, role: 'button', tabindex: 0, 'aria-label': 'Radar, tekan untuk peta planet', onclick: () => this.#petaPlanet() })),
        t('periksa', h('button', { type: 'button', class: 'periksa tbl kuning besar', hidden: true, onclick: () => this.#bukaMisi() }, '▲ PERIKSA / MULAI KUIS')),
        t('masukRoket', h('button', { type: 'button', class: 'periksa tbl hijau besar', hidden: true, onclick: () => this.#petaBintang(true) }, '▲ MASUK ROKET')),
        h('div', { class: 'tombol' }, tombol('naik', 'jip', 'rover', 'Naik', () => this.#naik()), tombol('boost', 'lari', 'kilat', 'Boost', () => this.#boost()), tombol('lompat', 'lompat', 'lompat', 'Lompat', () => this.#lompat())),
        t('kabar', h('div', { class: 'kabar', role: 'status' })),
      ),
      t('atas', h('div', { class: 'atas-semua' })),
      t('kilat', h('div', { class: 'kilat', 'aria-hidden': 'true' })),
      putarHP(),
    );
    e.naik.hidden = true;
  }
  kabarkan(teks, kelas = '', rincian = null) {
    const x = h('div', { class: `kabar-isi ${kelas}` }, teks, rincian);
    this.e.kabar.replaceChildren(x);
    setTimeout(() => x.remove(), kelas.startsWith('fakta') ? 5600 : 3600);
  }
  #namaPlanet() {
    const p = PLANET[this.planet];
    this.e.planet.textContent = p.nama.toUpperCase();
    app.style.setProperty('--planet', p.warna);
  }
  #menu() {
    siapkanSuara();
    const tutup = () => tirai.remove();
    const pilih = (v) => {
      ingat.tulis('grafis', v);
      this.#simpan();
      location.reload();
    };
    const segmen = (isi, kini, fn) => h('div', { class: 'segmen' }, ...isi.map(([n, v]) => h('button', { type: 'button', 'aria-pressed': String(v === kini), onclick: (e) => ([...e.currentTarget.parentElement.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))), fn(v)) }, n)));
    const tirai = h(
      'div',
      { class: 'tirai', onclick: (e) => e.target === tirai && tutup() },
      h(
        'div',
        { class: 'kotak-menu kaca-terang', role: 'dialog', 'aria-label': 'Menu' },
        h('h2', null, 'Pengaturan'),
        h('div', { class: 'baris-menu' }, h('span', null, 'Grafis'), segmen([['Rendah', 'rendah'], ['Sedang', 'sedang'], ['Tinggi', 'tinggi']], mesin.semesta.tingkat, pilih)),
        h('div', { class: 'baris-menu' }, h('span', null, 'Suara'), segmen([['Nyala', false], ['Mati', true]], bisu, aturBisu)),
        h('div', { class: 'baris-menu' }, h('span', null, 'Karakter'), h('button', { type: 'button', class: 'tbl polos', onclick: () => (tutup(), void this.#gantiKarakter()) }, 'Ganti karakter')),
        h('div', { class: 'baris-menu' }, h('span', null, 'Tersangkut?'), h('button', { type: 'button', class: 'tbl polos', onclick: () => (!this.warp && this.pemain.pindah(0, 3), tutup()) }, 'Kembali ke dekat roket')),
        h('footer', null, h('button', { type: 'button', class: 'tbl polos', onclick: () => keluar() }, 'Keluar'), h('button', { type: 'button', class: 'tbl kuning', onclick: tutup }, 'Lanjut main')),
      ),
    );
    this.e.atas.append(tirai);
  }
  async #gantiKarakter() {
    const k = await pilihKarakter(this.e.atas, { awal: this.siapa.karakter, tombol: 'PAKAI', batal: true });
    if (k === null || this.podium) return;
    this.siapa.karakter = k;
    ingat.tulis('karakter', k);
    ingatRuang(this.sesi, this.siapa, this.sendiri);
    mesin.rombongan.atur(this.sesi.uid, { nama: this.siapa.nama, warna: this.saya.warna, utama: true, karakter: k });
    this.kirimLagi = true;
  }

  // ---------- perjalanan antarplanet ----------
  /** Misi aktif yang tersisa di tiap planet. */
  get sisa() {
    return PLANET.map((_, i) => (this.semua ?? []).filter((m) => m.planet === i && !this.#status(m.id).selesai).length);
  }
  get diRoket() {
    const o = this.saya;
    return !this.pemain.naik && Math.hypot(o.x - ROKET.x, o.z - ROKET.z) < ROKET.r + 0.6;
  }
  /** Peta planet ini: posisi, misi, dan tempat bernama. Menekan nama tempat memasang petunjuk arah ke sana. */
  #petaPlanet() {
    if (!this.boleh || !mesin.semesta.K) return;
    siapkanSuara();
    const p = PLANET[this.planet];
    const T = tempat(p.id);
    const temu = mesin.semesta.temu[p.id];
    const o = this.saya;
    const tutup = () => tirai.remove();
    const kanvas = h('canvas', { width: 640, height: 640, role: 'img', 'aria-label': `Peta ${p.nama}` });
    const pilih = (i) => {
      this.tanda = this.tanda === i ? null : i;
      tutup();
    };
    const daftar = T.lokasi.map((l, i) => h('li', null, h('button', { type: 'button', class: temu.has(i) ? 'sudah' : '', 'aria-pressed': String(this.tanda === i), onclick: () => pilih(i) }, h('i', null, temu.has(i) ? '✓' : i + 1), h('span', null, h('b', null, temu.has(i) ? l.nama : 'Belum ditemukan'), h('small', null, `${Math.round(Math.hypot(l.x - o.x, l.z - o.z))} m · ${this.tanda === i ? 'sedang dituju' : 'tekan untuk menuju'}`)))));
    const tirai = h('div', { class: 'tirai peta-planet', role: 'dialog', 'aria-label': `Peta ${p.nama}`, onclick: (e) => e.target === tirai && tutup() }, h('div', null, kanvas, h('section', null, h('header', null, h('h2', null, `Peta ${p.nama}`), h('button', { type: 'button', class: 'tbl polos', onclick: tutup }, 'Tutup')), h('p', null, `Tempat ditemukan ${temu.size}/${T.lokasi.length} · Kristal ${mesin.semesta.sampel[p.id].size}/${T.sampel.length}`), T.luncur.length ? h('p', { class: 'keterangan' }, 'Garis putus-putus: luncuran · B: mulai Balap Cincin') : null, h('ul', null, ...daftar), this.semua ? h('button', { type: 'button', class: 'tbl kuning', onclick: () => (tutup(), this.#petaBintang()) }, 'Lihat planet lain') : null)));
    this.e.atas.append(tirai);
    mesin.peta.gambarPeta(kanvas, p.id, [
      ...T.lokasi.map((l, i) => ({ x: l.x, z: l.z, bentuk: 'tanya', huruf: temu.has(i) ? '✓' : String(i + 1), r: 19, warna: temu.has(i) ? '#1f9e63' : '#2f63c9' })),
      ...T.balap.slice(0, 1).map((x) => ({ x: x.x, z: x.z, bentuk: 'tanya', huruf: 'B', r: 16, warna: '#12805a' })),
      ...[...mesin.rombongan.orang].filter(([u]) => u !== this.sesi.uid).map(([, x]) => ({ x: x.x, z: x.z, warna: x.warna, r: 7 })),
      ...(this.misi?.daftar ?? []).map((x) => ({ x: x.x, z: x.z, bentuk: 'bintang', r: x.status === 'aktif' ? 15 : 9, warna: x.status === 'aktif' ? '#ffb700' : x.status === 'benar' ? '#35f08a' : '#7f93a6' })),
      { x: o.x, z: o.z, bentuk: 'panah', r: 15, warna: '#35c8ff' },
    ], o.arah);
  }
  /** Misi yang ditunjuk panah; tidak berganti-ganti sampai selesai. */
  #misiKu() {
    const aktif = (this.misi?.daftar ?? []).filter((x) => x.status === 'aktif');
    return (this.ditunjuk = aktif.find((x) => x.id === this.ditunjuk?.id) ?? misiUntuk(this.sesi.uid, aktif, this.saya));
  }
  /** Tempat bernama yang baru didatangi: fakta, Overdrive, dan tanda di peta. Tidak memengaruhi nilai. */
  #cariTempat() {
    const { semesta } = mesin;
    const p = PLANET[this.planet];
    const temu = semesta.temu[p.id];
    const o = this.saya;
    const L = tempat(p.id).lokasi;
    this.e.temu.textContent = `${temu.size}/${L.length}`;
    if (this.kuis || this.dekat) return;
    const i = L.findIndex((l, n) => !temu.has(n) && Math.hypot(l.x - o.x, l.z - o.z) < l.r && Math.abs(l.y - o.y) < 16);
    if (this.tanda != null && Math.hypot(L[this.tanda].x - o.x, L[this.tanda].z - o.z) < L[this.tanda].r) this.tanda = null;
    if (i < 0) return;
    temu.add(i);
    suara.temu();
    this.pemain.cepat = Math.max(this.pemain.cepat, 8);
    this.kabarkan(temu.size === L.length ? `SEMUA TEMPAT DI ${p.nama.toUpperCase()} DITEMUKAN!` : 'TEMPAT BARU DITEMUKAN!', 'fakta tempat', h('p', null, h('b', null, `${L[i].nama}. `), L[i].fakta));
    this.e.temu.textContent = `${temu.size}/${L.length}`;
    this.#simpan();
  }
  /** Peta bintang: semua planet, terkunci atau terbuka. `terbang` = sudah di roket. */
  #petaBintang(terbang = false) {
    if (!this.boleh || !this.semua) return;
    siapkanSuara();
    const sisa = this.sisa;
    const buka = terbuka(sisa);
    const usul = tujuanBerikut(sisa);
    const tutup = () => tirai.remove();
    const kartu = PLANET.map((p, i) => {
      const jumlah = this.semua.filter((m) => m.planet === i).length;
      const sini = i === this.planet;
      const bisa = terbang && buka[i] && !sini;
      const ket = sini ? 'Kamu di sini' : !buka[i] ? 'Terkunci' : jumlah && !sisa[i] ? 'Selesai' : jumlah ? 'Siap dikunjungi' : 'Bebas dijelajahi';
      return h(
        'button',
        { type: 'button', class: `kartu-planet ${p.id}${sini ? ' sini' : ''}${buka[i] ? '' : ' kunci'}${bisa && i === usul ? ' usul' : ''}`, disabled: !bisa, 'data-planet': p.id, onclick: () => (tutup(), this.#terbang(i)) },
        h('span', { class: 'bola', style: `--g:url(${import.meta.env.BASE_URL}tekstur/${{ bulan: 'bulan-warna', mars: 'mars-warna', jupiter: 'jupiter', saturnus: 'saturnus' }[p.id]}.webp)` }, h('i')),
        h('b', null, p.nama),
        h('small', null, p.julukan),
        h('span', { class: 'ket' }, ket),
        h('span', { class: 'hitung' }, jumlah ? `Misi ${jumlah - sisa[i]}/${jumlah}` : 'Tanpa misi'),
      );
    });
    const tirai = h('div', { class: 'tirai peta-bintang', role: 'dialog', 'aria-label': 'Peta bintang', onclick: (e) => e.target === tirai && tutup() }, h('div', null, h('header', null, h('h2', null, terbang ? 'Pilih tujuan' : 'Peta bintang'), h('button', { type: 'button', class: 'tbl polos', onclick: tutup }, 'Tutup')), h('div', { class: 'jajaran' }, ...kartu), h('p', null, terbang ? 'Tekan planet yang terbuka untuk meluncur.' : 'Selesaikan semua misi di planet ini, lalu masuk ke roket untuk terbang.')));
    this.e.atas.append(tirai);
    kartu[usul]?.focus?.({ preventScroll: true });
  }
  #terbang(ke) {
    if (this.warp || !this.boleh) return;
    this.saya.sembunyi = true;
    this.kendali.stik.lepas();
    const hud = app.querySelector('.hud');
    hud.classList.add('terbang');
    const p = PLANET[ke];
    this.warp = new mesin.Warp(mesin.semesta, ke, {
      pindah: (i) => this.#pasangPlanet(i).catch((e) => {
        location.reload(); // tetap gagal setelah dicoba dua menit: kembali ke planet asal, jawabannya utuh
        throw e;
      }),
      kejadian: (k) => {
        if (k === 'naik') suara.roket();
        if (k === 'warp') {
          this.#kilat();
          suara.warp();
        }
        if (k === 'tiba') {
          this.#kilat();
          this.kartuTiba?.remove();
          this.kartuTiba = h('div', { class: 'tiba' }, h('small', null, 'Selamat datang di'), h('h2', null, p.nama), h('p', null, p.julukan), h('dl', null, ...p.data.flatMap(([a, b]) => [h('div', null, h('dt', null, a), h('dd', null, b))])));
          this.e.atas.append(this.kartuTiba);
        }
        if (k === 'mendarat') suara.darat();
      },
    });
  }
  #kilat() {
    this.e.kilat.classList.remove('nyala');
    void this.e.kilat.offsetWidth;
    this.e.kilat.classList.add('nyala');
  }
  #tibaDiPlanet() {
    this.warp.buang();
    this.warp = null;
    this.saya.sembunyi = false;
    app.querySelector('.hud').classList.remove('terbang');
    this.kartuTiba?.remove();
    this.pemain.pindah(MULAI.x + (Math.random() - 0.5) * 6, MULAI.z); // menghadap roket dan langit planetnya
    this.kirimLagi = true;
    this.#teman();
    this.#simpan();
    setTimeout(() => this.boleh && !this.warp && this.kabarkan('', 'fakta', h('p', null, h('b', null, 'Tahukah kamu? '), PLANET[this.planet].fakta[Math.floor(Math.random() * 4)])), 1200);
    setTimeout(() => this.boleh && !this.dekat && this.kabarkan('YANG BISA KAMU COBA', 'fakta', h('p', null, { mars: 'Tahan tombol Lompat untuk jetpack. Cari Gua Lava, meluncur di Tali Olympus, dan melompat dengan rover di Laut Gumuk!', jupiter: 'Masuk ke lingkaran angin untuk terbang ke platform jauh. Cari Arena Hover dan Taman Bukit!', saturnus: 'Naiki Tangga Cincin, meluncur di perosotan es, dan berseluncur di Danau Beku!', bulan: 'Tahan tombol Lompat untuk jetpack.' }[PLANET[this.planet].id])), 7600);
  }
  /** Bangun planet ke-i (yang lama dibuang) lengkap dengan misi dan kendaraannya. */
  async #pasangPlanet(i, pos) {
    const { semesta, rombongan } = mesin;
    this.misi?.buang();
    this.misi = null;
    this.planet = i;
    this.tanda = null;
    await semesta.muat(PLANET[i].id);
    this.pemain.tiba(PLANET[i].id, pos);
    rombongan.parkir = this.pemain.kendaraan;
    semesta.K.penumpang = this.pemain;
    this.balapan = null;
    this.#namaPlanet();
    this.#pasangMisi();
    this.#teman();
    if (pos) this.pulih = null;
  }
  #pasangMisi() {
    this.misi?.buang();
    this.misi = null;
    if (!this.semua) return;
    this.misi = new mesin.Misi3D(mesin.semesta.scene, this.semua.filter((m) => m.planet === this.planet));
    this.#tandai();
  }

  // ---------- data masuk ----------
  async #meta(m) {
    if (!m) return void (this.pernahMeta && keluar('Ruang ini sudah ditutup guru.'));
    this.pernahMeta = true;
    const lama = this.meta?.status;
    this.meta = m;
    if (['berjalan', 'jeda'].includes(m.status) && !this.semua && !this.memuatSoal) {
      this.memuatSoal = true;
      try {
        await this.#pasangSoal();
      } finally {
        this.memuatSoal = false;
      }
      // selama soal dimuat, guru bisa saja sudah menjeda atau mengakhiri: kabar yang lama tidak boleh menimpanya
      if (this.meta.status !== m.status) return this.#skor();
      m = this.meta;
    }
    if (m.status !== lama) {
      if (m.status === 'berjalan' && lama === 'lobi') {
        suara.mulai();
        this.kabarkan('MISI DIMULAI!', 'besar', h('p', null, 'Kumpulkan sel energi di Bulan untuk menyalakan roket.'));
      }
      if (m.status === 'selesai') void this.#selesai();
    }
    this.e.petunjuk.classList.toggle('tunggu', m.status === 'lobi');
    if (m.status === 'jeda') {
      this.kuis?.tutup();
      this.layarJeda ??= h('div', { class: 'tirai jeda' }, h('div', null, h('h2', null, 'JEDA'), h('p', null, 'Permainan dijeda guru.')));
      this.e.atas.append(this.layarJeda);
    } else this.layarJeda?.remove();
    if (m.status === 'lobi') {
      this.e.petunjuk.hidden = false;
      this.e.petunjuk.textContent = 'Menunggu guru memulai. Sambil menunggu, coba lompat dan naik rover!';
    }
    this.#milik(m.milik?.[this.siapa.tim] ?? {});
    this.#skor();
  }
  async #pasangSoal() {
    // dicoba terus: aturan database baru membuka soal sesaat setelah status berubah, dan sinyal kelas bisa putus tepat saat mulai
    for (let i = 0; this.jam !== null; i++) {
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
    this.semua = letakMisi(this.soal);
    if (this.pulih) await this.pulih;
    if (!this.warp) this.#pasangMisi();
  }
  /** Mode kelompok: hasil tiap soal untuk tim ini. Beri tahu siswa apa yang dikerjakan temannya. */
  #milik(baru) {
    if (!this.tim) return;
    const lama = this.milik;
    this.milik = baru;
    this.#tandai();
    if (!lama || !this.semua) return;
    for (const [id, m] of Object.entries(baru)) {
      if (m.u === this.sesi.uid || (lama[id]?.t === m.t && lama[id]?.u === m.u)) continue;
      const nama = this.peserta[m.u]?.nama?.split(' ')[0] ?? 'Temanmu';
      const no = this.soal[id]?.no;
      const usai = typeof m.b === 'boolean';
      if (usai && this.kuis?.id === id) this.kuis.batal();
      if (m.b) this.kabarkan(`${nama} menyelesaikan misi ${no}! +${m.k === 2 ? Math.round(this.poin[id] / 2) : this.poin[id]} untuk ${this.tim}`, 'benar');
      else if (usai) this.kabarkan(`Misi ${no} belum berhasil. Ayo cari misi lain!`);
      else this.kabarkan(`${nama} butuh bantuan di misi ${no}, ${PLANET[this.semua.find((x) => x.id === id)?.planet]?.nama}!`);
    }
  }
  /** Hasil satu misi: milik tim didahulukan; jawaban sendiri dipakai sampai hasil tim tiba. */
  #status(id) {
    const m = this.milik?.[id];
    if (typeof m?.b === 'boolean') return { selesai: true, benar: m.b };
    const s = statusMisi(this.jawab[id], this.meta.ulang);
    if (!s.selesai && s.ke === 1 && m) return { selesai: false, ke: 2, dicoba: m.p, oleh: m.u };
    return { ...s, dicoba: this.jawab[id]?.p1 };
  }
  #jawabMasuk(v) {
    this.jawab = v;
    this.#tandai();
    this.#skor();
    this.#simpan();
  }
  #tandai() {
    if (!this.misi || !this.meta) return;
    for (const { id } of this.misi.daftar) {
      const s = this.#status(id);
      this.misi.tandai(id, !s.selesai ? 'aktif' : s.benar ? 'benar' : 'salah');
    }
    const sisa = this.sisa;
    const total = sisa.reduce((a, b) => a + b, 0);
    const siap = !sisa[this.planet] && !this.warp;
    mesin.semesta.siapTerbang(siap && !this.podium);
    // kabar sekali saat planet ini tuntas
    const tanda = `${this.planet}:${siap}`;
    if (siap && this.siapLama === `${this.planet}:false`) {
      suara.siap();
      const semua = !total;
      setTimeout(() => !this.podium && this.kabarkan(semua ? 'SEMUA PLANET SELESAI!' : 'ROKET SIAP MELUNCUR!', 'besar', h('p', null, semua ? 'Hebat! Kamu bebas terbang ke planet mana saja sampai waktu habis.' : `Masuk ke roket untuk terbang ke ${PLANET[tujuanBerikut(sisa)].nama}.`)), 2600);
    }
    this.siapLama = tanda;
  }
  #peserta(v) {
    this.peserta = v;
    const aku = v[this.sesi.uid];
    if (aku) this.terdaftar = true;
    else if (this.terdaftar && this.meta?.status !== 'selesai') return keluar('Guru melepas namamu dari ruang. Kamu bisa masuk lagi.');
    if (aku?.tim && aku.tim !== this.siapa.tim && !this.podium) {
      // jawaban dari HP lama milik tim yang lama: ikut kembali ke tim itu
      this.siapa.tim = aku.tim;
      ingatRuang(this.sesi, this.siapa, this.sendiri);
      return location.reload();
    }
    this.#teman();
  }
  /** Hanya teman di planet yang sama yang digambar. */
  #teman() {
    if (this.podium) return;
    const { rombongan } = mesin;
    const ada = new Set([this.sesi.uid]);
    const id = PLANET[this.planet].id;
    for (const [uid, p] of Object.entries(this.peserta)) {
      const pos = this.posisi[uid];
      if (uid === this.sesi.uid || !pos) continue;
      const { x, z, arah, gerak, y, karakter, planet = 0 } = bacaPosisi(pos);
      this.rupa[uid] = karakterPeserta(p, karakter);
      if (!this.hadir?.[uid] || planet !== this.planet) continue;
      ada.add(uid);
      const baru = !rombongan.orang.has(uid);
      const o = rombongan.atur(uid, { nama: p.nama, warna: warnaPeserta(p, uid), karakter: this.rupa[uid] });
      o.tuju = { x, z, arah, gerak, y };
      if (baru || Math.hypot(o.x - x, o.z - z) > 40) Object.assign(o, { x, z, arah, y: Math.max(-3, tinggi(id, x, z)) });
      o.v = Math.max(3, Math.hypot(o.x - x, o.z - z) / 1.1);
    }
    for (const uid of [...rombongan.orang.keys()]) if (!ada.has(uid)) rombongan.hapus(uid);
  }
  #skor() {
    if (!this.meta) return;
    const s = (this.nilai = hitungSkor(this.tim ? jawabDari(this.milik, this.sesi.uid) : this.jawab, this.poin, this.meta.ulang));
    const e = this.e;
    e.skor.textContent = this.tim ? (this.meta.skorTim?.[this.siapa.tim] ?? 0) : s.skor;
    const sisa = this.sisa;
    const jumlah = (i) => (this.semua ?? []).filter((m) => m.planet === i).length;
    const n = jumlah(this.planet);
    e.misiPlanet.textContent = `${PLANET[this.planet].nama}: ${n - sisa[this.planet]}/${n}`;
    e.artefak.textContent = `${this.semua ? this.semua.length - sisa.reduce((a, b) => a + b, 0) : 0}/${this.meta.jumlah ?? 0}`;
    const isi = this.semua ? (n ? (n - sisa[this.planet]) / n : 1) : 0;
    e.roket.querySelector('i').style.width = `${Math.round(isi * 100)}%`;
    e.roket.classList.toggle('penuh', isi === 1);
    if (this.siapa.tim && this.papan.length) {
      const t = urutkanTim(this.papan, this.meta.tim).find((x) => x.uid === this.siapa.tim);
      e.peringkat.textContent = `Tim ke-${t.peringkat}`;
    } else {
      const i = this.papan.findIndex((b) => b.uid === this.sesi.uid);
      e.peringkat.textContent = i >= 0 && this.papan[i].selesai ? `Ke-${i + 1}` : '';
    }
  }
  #simpan() {
    const o = this.saya;
    if (!o || this.podium || this.warp || this.pulih) return;
    const { sampel, temu } = mesin.semesta;
    const daftar = (x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, [...v]]));
    ingat.tulis('progres', { kode: this.sesi.kode, uid: this.sesi.uid, planet: this.planet, pos: { x: o.x, z: o.z, arah: o.arah }, jawab: this.jawab, skor: this.nilai?.skor ?? 0, sampel: daftar(sampel), temu: daftar(temu) });
  }

  // ---------- tindakan ----------
  get boleh() {
    return !this.kuis && !this.podium && !this.warp && this.meta?.status !== 'jeda';
  }
  #lompat() {
    siapkanSuara();
    if (this.boleh && this.pemain.lompat()) suara.lompat();
  }
  #boost() {
    this.kendali.sprint = !this.kendali.sprint;
    this.e.boost.classList.toggle('nyala', this.kendali.sprint);
  }
  #naik() {
    if (!this.boleh) return;
    if (this.pemain.naikTurun()) return void suara.tekan();
    const kini = performance.now();
    if (kini - (this.panggilT ?? -9e9) < 3000) return;
    if (this.pemain.panggil()) {
      this.panggilT = kini;
      suara.panggil();
    } else if (this.pemain.diTanah) this.kabarkan('Tempat ini terlalu sempit. Pindah sedikit, lalu panggil lagi.');
  }
  #cariSampel() {
    const { semesta } = mesin;
    const p = PLANET[this.planet];
    const dapat = semesta.sampel[p.id];
    const o = this.saya;
    tempat(p.id).sampel.forEach((s, i) => {
      if (dapat.has(i) || Math.hypot(s.x - o.x, s.z - o.z) > 2.2 || Math.abs(s.y - o.y) > 3) return;
      dapat.add(i);
      suara.sampel();
      const n = dapat.size;
      const jumlah = tempat(p.id).sampel.length;
      if (!this.dekat) this.kabarkan(n === jumlah ? `LUAR BIASA! Semua kristal ${p.nama} terkumpul!` : `Kristal angkasa! ${n} dari ${jumlah} di ${p.nama}`, n % 3 ? '' : 'fakta', n % 3 ? null : h('p', null, h('b', null, 'Tahukah kamu? '), p.fakta[(n / 3) % p.fakta.length]));
      this.#simpan();
    });
  }
  async #bukaMisi() {
    const m = this.dekat;
    if (!m || !this.boleh || this.meta.status !== 'berjalan') return;
    siapkanSuara();
    const soal = this.soal[m.id];
    const st = this.#status(m.id);
    if (st.selesai) return;
    const catatan = () => (this.tim ? jawabDari(this.milik, this.sesi.uid) : this.jawab);
    const sebelum = hitungSkor(catatan(), this.poin, this.meta.ulang);
    this.kendali.stik.lepas();
    const k = (this.kuis = bukaKuis(this.e.atas, soal, {
      ke: st.ke,
      teks: TEKS_KUIS,
      dicoba: st.ke === 2 ? st.dicoba : undefined,
      catatan: st.oleh ? `${this.peserta[st.oleh]?.nama?.split(' ')[0] ?? 'Temanmu'} sudah mencoba. Ini kesempatan terakhir tim, separuh poin.` : undefined,
      kirim: async (v) => {
        // dicatat sebelum mengirim: hasil tim bisa tiba lebih dulu daripada balasannya
        const dulu = this.#status(m.id);
        const r = await this.sesi.jawab(m.id, v, this.meta.ulang);
        let j = r.catatan;
        // teman setim sudah pernah salah di soal ini: jatah salah tim tinggal ini
        if (dulu.oleh) {
          Object.assign(r, { selesai: true, ke: 2 });
          j = { h1: false, t1: j.t1, h2: r.benar, t2: j.t1 };
        }
        const kini = hitungSkor({ ...catatan(), [m.id]: j }, this.poin, this.meta.ulang);
        return { ...r, bonus: kini.bonus - sebelum.bonus, untuk: this.tim ? ` UNTUK ${this.tim.toUpperCase()}` : '', tambah: r.benar ? (r.ke === 1 ? soal.poin : Math.round(soal.poin / 2)) : 0 };
      },
    }));
    k.id = m.id;
    const r = await k.janji;
    this.kuis = null;
    if (!r?.benar) return;
    suara.sel();
    this.kabarkan(`${TEKS_KUIS.dapat} +${r.tambah + r.bonus}${r.untuk}`, 'benar');
    if (r.bonus) {
      this.pemain.cepat = LARI_CEPAT_DETIK;
      suara.streak();
    } else if (this.nilai.streak % STREAK === STREAK - 1) setTimeout(() => this.boleh && this.kabarkan('Satu jawaban benar lagi untuk Overdrive!'), 1800);
  }

  // ---------- putaran ----------
  bingkai(dt, t) {
    const { rombongan, semesta } = mesin;
    if (this.warp) {
      if (this.warp.langkah(dt, semesta.kamera)) this.#tibaDiPlanet();
      return { x: 0, y: 0, z: -14 };
    }
    const k = this.kendali.baca();
    if (!this.boleh || this.pulih) Object.assign(k, { x: 0, y: 0, naik: false });
    // langkah kecil agar HP lambat pun tidak menembus dinding
    for (let sisa = dt; sisa > 0; sisa -= 1 / 30) {
      const kejadian = this.pemain.langkah(Math.min(sisa, 1 / 30), k);
      k.geser = [0, 0];
      if (kejadian === 'jatuh') this.kabarkan('Hati-hati di tepi platform! Kamu ditarik kembali.');
      if (kejadian === 'mendarat') suara.darat();
      if (kejadian === 'lontar') suara.lontar();
      if (kejadian === 'luncur') {
        suara.luncur();
        this.kabarkan(`${this.pemain.luncur.jalur.nama}!`);
      }
      if (kejadian === 'sampai') suara.darat();
    }
    const id = PLANET[this.planet].id;
    const o1 = this.saya;
    if (this.pemain.jet && t - (this.jetT ?? 0) > 0.11) (this.jetT = t), suara.jet();
    // pusaran debu Mars mengangkat yang mendekat
    if (!this.pemain.naik && !this.pemain.luncur && this.pemain.diTanah && semesta.K.pusar?.some((p) => Math.hypot(p.x - o1.x, p.z - o1.z) < 3.2)) {
      this.pemain.lontar(18);
      suara.lontar();
      this.kabarkan('Terangkat pusaran debu!');
    }
    if (this.boleh) this.#balap(t);
    for (const [uid, o] of rombongan.orang) {
      if (uid === this.sesi.uid || !o.tuju) continue;
      const [dx, dz] = [o.tuju.x - o.x, o.tuju.z - o.z];
      const d = Math.hypot(dx, dz);
      const naik = 'kh'.includes(o.tuju.gerak);
      if (d > 0.08) {
        const l = Math.min(1, (o.v * dt) / d);
        o.x += dx * l;
        o.z += dz * l;
        const a = Math.atan2(dx, dz);
        o.arah += Math.atan2(Math.sin(a - o.arah), Math.cos(a - o.arah)) * Math.min(1, dt * 8);
        o.gerak = o.tuju.gerak === 'd' ? 'j' : o.tuju.gerak;
      } else {
        o.gerak = naik ? o.tuju.gerak : 'd';
        o.arah += Math.atan2(Math.sin(o.tuju.arah - o.arah), Math.cos(o.tuju.arah - o.arah)) * Math.min(1, dt * 6);
      }
      const dasar = tinggi(id, o.x, o.z);
      const y = o.tuju.y ?? (dasar < HAMPA + 1 ? o.y : dasar) + (o.gerak === 'h' ? 0.45 : 0);
      o.y += (y - o.y) * Math.min(1, dt * 10);
      if (dasar > HAMPA + 1 && (id !== 'jupiter' || o.y > dasar - 2)) o.y = Math.max(o.y, dasar - 0.1);
      o.tanah = dasar;
    }
    this.pemain.kamera(semesta.kamera, dt);
    this.#kirim(t);
    return this.saya;
  }
  /** Balap cincin: lewati gerbang berurutan secepatnya. Hanya untuk seru-seruan, tidak memengaruhi nilai. */
  #balap(t) {
    const { K } = mesin.semesta;
    const id = PLANET[this.planet].id;
    const G = tempat(id).balap;
    if (!G.length) return;
    const b = this.balapan;
    const g = G[b ? b.ke : 0];
    const o = this.saya;
    K.balap.ke = b ? b.ke : -1;
    this.e.balap.hidden = !b;
    if (b) {
      this.e.balap.textContent = `BALAP ${b.ke}/${G.length} · ${(t - b.t0).toFixed(1)} dtk`;
      if (t - b.lalu > 45) {
        this.balapan = null;
        return this.kabarkan('Balapan berhenti. Lewati gerbang hijau untuk mulai lagi.');
      }
    }
    if (!this.pemain.diTanah && !this.pemain.naik) return;
    if (Math.hypot(g.x - o.x, g.z - o.z) > 5 || Math.abs(g.y - o.y) > 9) return void (this.lepasGerbang = true);
    if (!b) {
      if (!this.lepasGerbang) return; // baru saja finis di dekat sini
      this.balapan = { ke: 1, t0: t, lalu: t };
      suara.mulai();
      return this.kabarkan('BALAP CINCIN DIMULAI!', '', h('p', null, `Lewati ${G.length} gerbang secepatnya!`));
    }
    suara.gerbang(b.ke);
    b.lalu = t;
    if (++b.ke < G.length) return;
    const lama = t - b.t0;
    const rekor = ingat.baca('rekor') ?? {};
    const baru = !rekor[id] || lama < rekor[id];
    if (baru) ingat.tulis('rekor', { ...rekor, [id]: lama });
    this.balapan = null;
    this.lepasGerbang = false;
    this.pemain.cepat = Math.max(this.pemain.cepat, 8);
    suara.siap();
    this.kabarkan(`FINIS! ${lama.toFixed(1)} detik`, 'besar', h('p', null, baru ? 'Rekor barumu di planet ini!' : `Rekormu ${rekor[id].toFixed(1)} detik. Coba lagi!`));
  }
  /** Posisi dikirim paling sering sekali per 0,6–1 detik, dan hanya bila berubah, supaya hemat kuota. */
  #kirim(t) {
    const o = this.saya;
    const jeda = Object.keys(this.peserta).length > 12 ? 1 : 0.6;
    if (this.pulih || t - (this.kirimT ?? -9) < jeda) return;
    const g = o.gerak;
    const p = this.kirimP;
    if (p && !this.kirimLagi && Math.hypot(p.x - o.x, p.z - o.z, p.y - o.y) < 0.25 && p.g === g && Math.abs(Math.sin((p.a - o.arah) / 2)) < 0.15) return;
    this.kirimLagi = false;
    this.kirimT = t;
    this.kirimP = { x: o.x, z: o.z, y: o.y, a: o.arah, g };
    void this.sesi.kirimPosisi({ x: o.x, z: o.z, arah: Math.atan2(Math.sin(o.arah), Math.cos(o.arah)), gerak: g, y: g === 'a' || o.melayang ? o.y - (g === 'h' ? 0.45 : 0) : undefined, karakter: this.siapa.karakter, planet: this.planet });
  }
  #detik() {
    if (this.podium || !this.meta) return;
    const o = this.saya;
    const m = this.meta;
    const e = this.e;
    const sisa = sisaWaktu(m, this.sesi.sekarang());
    e.waktu.textContent = menit(sisa);
    e.waktu.parentElement.classList.toggle('genting', m.status === 'berjalan' && sisa < 60_000);
    if (m.status === 'berjalan' && sisa <= 0) {
      this.kuis?.tutup();
      this.habis ??= this.kabarkan('WAKTU HABIS! Menunggu hasil…', 'besar') ?? true;
    } else this.habis = null;
    const aktif = m.status === 'berjalan' && sisa > 0 && !this.warp;
    this.dekat = aktif ? (this.misi?.terdekat(o, this.pemain.naik ? 4.6 : 3.4) ?? null) : null;
    e.periksa.hidden = !this.dekat || !!this.kuis;
    const siap = aktif && !!this.semua && !this.sisa[this.planet];
    e.masukRoket.hidden = !siap || !this.diRoket || !!this.kuis || !!this.dekat;
    const pm = this.pemain;
    const kend = pm.naik ?? pm.dekatKendaraan();
    const jenis = PLANET[this.planet].kendaraan;
    e.lompat.style.setProperty('--isi', pm.bensin.toFixed(2));
    e.lompat.classList.toggle('terisi', pm.bensin < 0.99);
    e.naik.hidden = !!this.warp;
    if (e.naik.dataset.gambar !== jenis) {
      e.naik.dataset.gambar = jenis;
      e.naik.firstElementChild.replaceWith(ikon(jenis, 28));
    }
    e.naik.querySelector('small').textContent = pm.naik ? 'Turun' : kend ? 'Naik' : 'Panggil';
    e.lompat.classList.toggle('redup', !!pm.naik);
    e.cepat.hidden = !pm.cepat;
    if (!this.warp && !this.pulih) this.#cariSampel(), this.#cariTempat();
    e.sampel.textContent = Object.values(mesin.semesta.sampel).reduce((n, s) => n + s.size, 0);
    // petunjuk arah: misi untuk siswa ini, atau roket bila planet ini tuntas
    const jarak = (x) => Math.hypot(x.x - o.x, x.z - o.z);
    const T = tempat(PLANET[this.planet].id).lokasi;
    const gerbang = this.balapan && tempat(PLANET[this.planet].id).balap[this.balapan.ke];
    const tuju = gerbang ? { ...gerbang, gerbang: this.balapan.ke + 1 } : this.tanda != null ? { ...T[this.tanda], tempat: this.tanda } : this.#misiKu() ?? (siap ? { ...ROKET, roket: true } : null);
    if (m.status !== 'lobi') {
      e.petunjuk.hidden = !tuju || !!this.dekat || !e.masukRoket.hidden;
      if (tuju) {
        const a = Math.atan2(tuju.x - o.x, tuju.z - o.z) - pm.yaw + Math.PI;
        const nama = tuju.gerbang ? `Gerbang ${tuju.gerbang}` : tuju.tempat !== undefined ? (mesin.semesta.temu[PLANET[this.planet].id].has(tuju.tempat) ? tuju.nama : `Tempat misterius ${tuju.tempat + 1}`) : tuju.roket ? (pm.naik && jarak(tuju) < ROKET.r + 2 ? 'Turun, lalu masuk roket' : 'Ke roket') : ['Satelit jatuh', 'Suar', 'Terminal'][tuju.jenis];
        e.petunjuk.replaceChildren(h('i', { class: 'panah', style: `transform:rotate(${(-a).toFixed(2)}rad)` }, '▲'), `${nama} · ${Math.round(jarak(tuju))} m`);
      }
    }
    if (mesin.semesta.K && !this.warp)
      mesin.peta.gambarRadar(e.peta, PLANET[this.planet].id, {
        x: o.x, z: o.z, yaw: pm.yaw, arah: o.arah, radius: pm.naik ? 120 : 80, sapuan: (performance.now() / 1000) * 2.2 % 6.283,
        titik: [
          ...T.map((l, i) => ({ x: l.x, z: l.z, bentuk: 'tanya', huruf: mesin.semesta.temu[PLANET[this.planet].id].has(i) ? '✓' : '?', r: 9, warna: mesin.semesta.temu[PLANET[this.planet].id].has(i) ? '#1f9e63' : '#2f63c9', tepi: this.tanda === i })),
          ...tempat(PLANET[this.planet].id).balap.slice(0, 1).map((x) => ({ x: x.x, z: x.z, bentuk: 'tanya', huruf: 'B', r: 9, warna: '#12805a' })),
          ...pm.kendaraan.filter((x) => !x.dipakai).map((x) => ({ x: x.x, z: x.z, warna: '#f08a2c', r: 4.5 })),
          ...[...mesin.rombongan.orang].filter(([u]) => u !== this.sesi.uid).map(([, x]) => ({ x: x.x, z: x.z, warna: x.warna, r: 5 })),
          { ...ROKET, warna: siap ? '#35f0a0' : '#ff5a52', r: siap ? 11 : 8, tepi: siap },
          ...(this.misi?.daftar ?? []).map((x) => ({ x: x.x, z: x.z, warna: x.status === 'aktif' ? '#ffb700' : x.status === 'benar' ? '#35f08a' : '#7f93a6', r: x.status === 'aktif' ? 10 : 6, bentuk: 'bintang', tepi: x.status === 'aktif' })),
        ],
      });
    this.#skor();
    if ((this.hitung = (this.hitung ?? 0) + 1) % 12 === 0) this.#simpan();
  }

  async #selesai() {
    this.kuis?.tutup();
    // papan terakhir ditulis sesaat sebelum status berubah; baca langsung supaya pasti yang terbaru
    const papan = (await this.sesi.toko.baca(`${this.sesi.akar}/papan`).catch(() => null)) ?? this.papan;
    const { rombongan, semesta } = mesin;
    if (this.pulih) await this.pulih;
    // sedang di perjalanan: tunggu planetnya jadi supaya tidak ada dua pembangunan sekaligus
    if (this.warp) await new Promise((ok) => {
      const j = setInterval(() => (!this.warp || this.warp.galat) && (clearInterval(j), ok()), 100);
    });
    const { juaraDari, podiumBulan } = await import('../dunia/podium.js');
    if (this.pemain.naik) this.pemain.naikTurun();
    app.querySelector('.hud').hidden = true;
    this.podium = () => {}; // hentikan gerak pemain selama Bulan dibangun
    if (semesta.id !== 'bulan') {
      this.#kilat();
      await semesta.muat('bulan');
    }
    this.misi?.buang();
    this.misi = null;
    const kelompok = this.meta.mode === 'kelompok';
    const juara = juaraDari(papan, kelompok && this.meta.tim);
    this.saya.sembunyi = false;
    const rupa = (u) => (u === this.sesi.uid ? this.siapa.karakter : (this.rupa[u] ?? karakterPeserta(this.peserta[u])));
    // teman dari planet lain ikut hadir di Bulan
    for (const [uid, p] of Object.entries(this.peserta)) if (uid !== this.sesi.uid && this.hadir?.[uid]) rombongan.atur(uid, { nama: p.nama, warna: warnaPeserta(p, uid), karakter: rupa(uid) });
    this.podium = podiumBulan(semesta, rombongan, juara, rupa);
    this.wasit?.henti();
    this.kelas?.henti();
    const saya = papan.findIndex((b) => b.uid === this.sesi.uid);
    const tim = kelompok ? urutkanTim(papan, this.meta.tim) : [];
    ingat.tulis('progres', null);
    lupakanRuang();
    this.e.atas.replaceChildren(
      h(
        'div',
        { class: 'akhir' },
        h('h2', null, 'MISI SELESAI!'),
        h('div', { class: 'juara' }, ...juara.map((j, i) => h('div', { class: `kartu-juara j${i + 1}` }, h('span', null, `Juara ${i + 1}`), h('b', null, j.nama), h('span', null, j.anggota ? `${j.skor} poin · ${j.anggota.length} anggota` : `${j.skor} poin`)))),
        h('div', { class: 'ringkas kaca' }, h('span', null, kelompok ? `${this.tim} peringkat ${tim.find((t) => t.tim === this.siapa.tim)?.peringkat ?? '-'} dari ${tim.length}` : saya >= 0 ? `Kamu peringkat ${saya + 1} dari ${papan.length}` : 'Terima kasih sudah bermain'), h('b', null, kelompok ? `Sumbanganmu ${papan[saya]?.skor ?? 0} poin dari ${papan[saya]?.benar ?? 0} jawaban benar` : `${this.nilai.skor} poin · ${this.nilai.benar} benar dari ${this.meta.jumlah}`), h('button', { type: 'button', class: 'tbl kuning', onclick: () => keluar() }, 'Selesai')),
      ),
    );
    suara.juara();
    setTimeout(() => suara.roket(), 2400);
    konfeti(this.e.atas, 9);
  }
  catatPosisi() {
    this.#simpan();
  }
  tutup() {
    clearInterval(this.jam);
    this.jam = null;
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

void mulaiLobi({
  nama: NAMA,
  judul: ['JELAJAH', 'TATA SURYA'],
  ajakan: 'Melompat di Bulan, menyetir rover di Mars, melayang di awan Jupiter, dan melihat cincin Saturnus. Kumpulkan sel energinya!',
  contoh: async () => ({ soal: (await import('../data/contoh.js')).SOAL_CONTOH, KelasSimulasi: (await import('../data/bot.js')).KelasSimulasi }),
  masuk: masukRuang,
});
