/** Halaman siswa Djawas Racing: lobi → garasi → 4 arena × 3 putaran → Babak Ekstra → podium. */
import '../../../ekspedisi/src/main/gaya.css';
import './gaya.css';
import { TIM, menit, sisaWaktu, statusMisi, urutkanTim } from '../../../ekspedisi/src/aturan.js';
import { AWALAN } from '../../../ekspedisi/src/data/nama.js';
import { Sesi } from '../../../ekspedisi/src/data/sesi.js';
import { bacaKunci, el, h, ikon, konfeti } from '../../../ekspedisi/src/ui.js';
import { galat3D, layarMenyala, pulihkanGrafis, tahanGalat } from '../../../ekspedisi/src/layar.js';
import { bukaKuis } from '../../../ekspedisi/src/main/kuis.js';
import { ingat, ingatRuang, keLobi, lupakanRuang, mulaiLobi, putarHP } from '../../../ekspedisi/src/main/lobi.js';
import { aturBisu, bisu, guntur, siapkanSuara } from '../../../ekspedisi/src/main/suara.js';
import { NAMA, grid, jatahSoal, warnaPeserta } from '../atur.js';
import { ITEM, pilihItem } from '../balap/item.js';
import { ATURAN_BALAP, KALI_POIN, PUTARAN, antreanSoal, bonusBalap, bonusFinis, skorBalap } from '../data/aturan.js';
import { pembalapPeserta, pembalapSah } from '../data/pembalap.js';
import { bacaKart } from '../data/pos.js';
import { CUP, arenaCup, cupDari } from '../dunia/arena.js';
import { pilihPembalap } from './garasi.js';
import { gambar } from './ikon.js';
import { Kendali } from './kendali.js';
import { aturMusik, bunyiMesin, hentiMusik, musik, musikMati, suara } from './suara.js';

const app = el('app');
const params = new URLSearchParams(location.search);
const lemah = (navigator.deviceMemory ?? 8) <= 3 || (navigator.hardwareConcurrency ?? 8) <= 4;
const TINGKAT = [['Rendah', 'rendah'], ['Sedang', 'sedang'], ['Tinggi', 'tinggi'], ['Ultra', 'ultra']];
const kualitas = params.get('grafis') ?? ingat.baca('grafis') ?? (lemah ? 'rendah' : matchMedia('(pointer: coarse)').matches ? 'sedang' : 'tinggi');
const HITUNG = 3400; // 3-2-1-MULAI
const NADA = [0, 3, -2, 5];

/** Tulisan saat tersentuh rintangan: [sebutan, cara menghindar]. */
const HINDAR = 'Tunggu lewat, atau pakai Perisai.';
const RINTANGAN = {
  gelinding: ['Duk! Batu menggelinding', HINDAR], batu: ['Duk! Batu menggelinding', HINDAR], bara: ['Duk! Batu panas', HINDAR], tong: ['Duk! Tong menggelinding', HINDAR], bola: ['Boing! Bola pantai', HINDAR], jerami: ['Duk! Gulungan jerami', HINDAR], salju: ['Bruk! Bola salju', HINDAR], es: ['Duk! Bongkah es', HINDAR], kayu: ['Duk! Batang kayu', HINDAR],
  gerbang: ['Palang tertutup!', 'Lewat sisi yang tidak menyala.'], derek: ['Kena peti kemas!', 'Lihat ayunannya, lewat di sisi yang kosong.'],
  lewat: ['Bruk! Kendaraan', 'Salip lewat jalur sebelah.'], sembur: ['Wusss! Kena semburan', 'Lantai yang berbuih sebentar lagi menyembur.'],
};
const kecil = (t) => h('p', null, t);
const PERMUKAAN = { lumpur: ['Jalan lengket!', '', kecil('Kart melambat. Lewat sisi yang kering.')], licin: ['Jalan licin!', '', kecil('Mulai belok atau drift lebih awal.')], angin: ['Angin kencang!', '', kecil('Tahan setir melawan arah angin.')] };
let mesin; // { sirkuit, Balapan, … } setelah 3D siap
let main = null; // permainan yang sedang berlangsung
let pamer = null; // kart di garasi
const siap3D = (async () => {
  await new Promise((r) => setTimeout(r, 30)); // lobi tampil dulu
  const [{ Sirkuit }, { Balapan }, { Kart3D }, peta] = await Promise.all([import('../dunia/sirkuit.js'), import('./balapan.js'), import('../dunia/pembalap3d.js'), import('../dunia/peta.js')]);
  mesin = { sirkuit: new Sirkuit(el('kanvas'), kualitas), Balapan, Kart3D, peta };
  // HP yang terlalu berat: lain kali langsung mutu Rendah, kecuali siswa memilih sendiri
  mesin.sirkuit.saatBerat = () => ingat.baca('grafis') ?? ingat.tulis('grafis', 'rendah');
  putaran();
  void mesin.sirkuit.muat('pantai');
  pulihkanGrafis(el('kanvas'), { nama: AWALAN, boleh: () => !main?.podium, sebelum: () => main?.simpan(), ringankan: () => ingat.tulis('grafis', 'rendah') });
  return mesin;
})();
siap3D.catch((e) => {
  console.error(e);
  app.append(h('div', { class: 'galat3d', role: 'alert' }, galat3D(e)));
});

function putaran() {
  const { sirkuit } = mesin;
  let lalu = performance.now();
  let t = 0;
  sirkuit.renderer.setAnimationLoop(tahanGalat((n) => {
    const dt = Math.max(0, Math.min(0.1, (n - lalu) / 1000)); // bingkai pertama bisa bertanda waktu sebelum `lalu`
    lalu = n;
    t += dt;
    if (!sirkuit.K) return;
    if (main?.podium) {
      main.podium(dt, sirkuit.kamera);
      sirkuit.gambar(dt, main.podium.fokus);
    } else if (main) main.bingkai(dt);
    else if (pamer) {
      sirkuit.letakkan(pamer, { d: 4, l: 0 });
      pamer.gerak(dt, {});
      sirkuit.ikuti({ d: 4, l: 0 }, dt, { mode: 'pamer', t: (pamer.umur = (pamer.umur ?? 0) + dt) });
      sirkuit.gambar(dt, pamer.obj.position);
    } else {
      sirkuit.pusatD = t * 9;
      sirkuit.ikuti({ d: t * 9 }, dt, { mode: 'terbang', t });
      sirkuit.gambar(dt, sirkuit.kamera.position);
    }
  }));
}
/** Pasang kart di garis start untuk dilihat di garasi; kart sebelumnya dilepas. */
function tampilkan(k) {
  if (pamer) mesin.sirkuit.scene.remove(pamer.obj);
  pamer = null;
  const kam = mesin.sirkuit.kamera;
  if (k === null) return void (kam.clearViewOffset(), mesin.sirkuit.ukur());
  pamer = new mesin.Kart3D(k, { rinci: 1, bulu: 10 });
  pamer.obj.userData.kart = true;
  pamer.ekspresi('senang', 1.2);
  mesin.sirkuit.scene.add(pamer.obj);
  // panel pilihan ada di kanan: kartnya digeser ke tengah ruang kosong di kiri
  kam.setViewOffset(1000, 1000 / kam.aspect, 235, 105, 1000, 1000 / kam.aspect);
}

/** Tirai pemuatan arena; menutup layar selama dunia lama dibuang dan yang baru dibangun. */
function tiraiArena(cup, i) {
  const a = arenaCup(cup, i);
  const isi = h('i');
  const x = h('div', { class: 'tirai-arena', style: `--cup:${cupDari(cup).warna}`, role: 'status' }, h('small', null, `${cupDari(cup).nama} · Arena ${i + 1} dari 4`), h('h2', null, a.nama), h('p', null, a.ket), h('span', { class: 'muat' }, isi));
  return { x, maju: (f) => (isi.style.width = `${Math.round(f * 100)}%`) };
}

async function masukRuang(t, kode, siapa, { sendiri = false } = {}) {
  const sesi = new Sesi(t, kode);
  const meta = await sesi.gabung(siapa);
  const tunggu = tiraiArena(meta.cup, 0);
  app.append(tunggu.x);
  await siap3D;
  const { sirkuit } = mesin;
  if (sirkuit.K?.id !== arenaCup(meta.cup, 0).id) await sirkuit.muat(arenaCup(meta.cup, 0).id, tunggu.maju);
  tunggu.x.remove();
  if (!pembalapSah(siapa.karakter)) {
    app.querySelector('.layar-lobi')?.remove();
    siapa.karakter = await pilihPembalap(app, { awal: ingat.baca('pembalap') ?? pembalapPeserta(siapa), pamer: tampilkan });
    ingat.tulis('pembalap', siapa.karakter);
    tampilkan(null);
    await sesi.gabung(siapa); // selama memilih, guru bisa saja melepas siswa atau mengakhiri permainan
  }
  ingatRuang(sesi, siapa, sendiri);
  layarMenyala();
  main = new Permainan(sesi, siapa, sendiri, meta);
  if (params.has('uji')) window.__racing = { main, mesin };
}

class Permainan {
  constructor(sesi, siapa, sendiri, meta) {
    Object.assign(this, { sesi, siapa, sendiri, cup: cupDari(meta.cup) });
    this.soal = {};
    this.jawab = {};
    this.poin = {};
    this.papan = [];
    this.peserta = {};
    this.posisi = {};
    this.rupa = {}; // pembalap teman; tetap diingat untuk podium
    this.item = [];
    this.tertunda = new Set(); // jawaban yang belum sampai karena sinyal
    this.tim = siapa.tim ? TIM[siapa.tim].nama : null;
    this.fase = 'muat';
    const simpanan = ingat.baca('progres');
    this.simpanan = simpanan?.kode === sesi.kode && simpanan.uid === sesi.uid ? simpanan : null;
    this.balap = new mesin.Balapan(mesin.sirkuit, { uid: sesi.uid, k: siapa.karakter, tim: siapa.tim, nama: siapa.nama, warna: warnaPeserta(siapa, sesi.uid) }, {
      kotak: (emas) => this.#kotak(emas),
      putaran: (n) => this.#putaran(n),
      finis: () => this.#finis(),
      kabar: (jenis, isi) => this.#kabarBalap(jenis, isi),
      jam: () => (this.sesi.sekarang() / 1000) % 86_400,
    });
    this.balap.absen = siapa.absen;
    mesin.sirkuit.saatPetir = () => setTimeout(guntur, 700);
    this.#hud();
    sesi.pantau('meta', (m) => this.#meta(m));
    sesi.pantau('peserta', (v) => this.#peserta(v ?? {}));
    sesi.pantau('hadir', (v) => ((this.hadir = v ?? {}), sesi.jagaHadir(v), this.#teman()));
    sesi.pantau('pos', (v) => ((this.posisi = v ?? {}), this.#teman()));
    sesi.pantau('papan', (v) => this.#papan(v ?? []));
    sesi.pantau(`jawab/${sesi.uid}`, (v) => ((this.jawab = v ?? {}), (this.adaJawab = true), this.#skor()));
    let pernah = false;
    sesi.lepas.push(
      sesi.toko.pantauSambungan((ok) => {
        this.e.putus.hidden = ok || !pernah;
        if (!ok) return;
        if (pernah) void sesi.tandaiHadir();
        pernah = this.balap.kirimLagi = true;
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
    this.wasit = new Wasit(this.sesi, await this.sesi.toko.baca(`${this.sesi.akar}/soal`), undefined, null, ATURAN_BALAP);
  }

  // ---------- tampilan ----------
  #hud() {
    const e = (this.e = {});
    const t = (k, x) => (e[k] = x);
    const s = this.siapa;
    app.replaceChildren(
      h(
        'div',
        { class: 'hud balap', style: `--cup:${this.cup.warna}` },
        h('section', { class: 'kiri-atas' }, h('div', { class: 'posisi', title: 'Posisi' }, t('posisi', h('b', { id: 'posisi' }, '-')), t('dari', h('small', null, ''))), h('div', { class: 'kaca data-saya' }, h('span', { class: 'nama' }, s.nama), s.tim ? h('span', { class: 'tim', style: `--tim:${TIM[s.tim].warna}` }, this.tim, ' ', t('skorTim', h('b', { id: 'skor-tim' }, '0'))) : null, h('span', { class: 'poin-game' }, ikon('bintang', 18), t('skor', h('b', { id: 'skor' }, '0')), h('small', null, 'poin')))),
        h('section', { class: 'kanan-atas' }, h('div', { class: 'kaca data-balap' }, t('arena', h('b', { id: 'arena' }, 'ARENA 1/4 • LAP 1/3')), h('span', null, h('span', null, 'Soal: ', t('hitungSoal', h('b', { id: 'soal' }, '0/0'))), h('span', { class: 'waktu' }, ikon('jam', 15), t('waktu', h('b', { id: 'waktu' }, '00:00'))))), h('button', { type: 'button', class: 'menu kaca', 'aria-label': 'Menu', onclick: () => this.#menu() }, ikon('menu', 24))),
        t('peta', h('canvas', { class: 'peta-lintasan', width: 260, height: 260, 'aria-label': 'Peta lintasan' })),
        t('petunjuk', h('div', { class: 'petunjuk kaca tunggu', hidden: true })),
        t('hitung', h('div', { class: 'hitung-mundur', 'aria-live': 'assertive' })),
        t('salah', h('div', { class: 'salah-arah', hidden: true, role: 'alert' }, gambar('balik', 84), h('b', null, 'SALAH ARAH!'))),
        t('putus', h('div', { class: 'putus', hidden: true, role: 'status' }, 'Sinyal terputus. Menyambungkan lagi…')),
        t('kabar', h('div', { class: 'kabar', role: 'status' })),
        t('kabarTim', h('div', { class: 'kabar-tim', role: 'status' })),
        t('laju', h('div', { class: 'laju' }, h('b', null, '0'), h('small', null, 'km/j'), h('span', null, h('i')))),
        t('stik', h('div', { class: 'stik kaca', 'aria-label': 'Joystick' }, t('kepala', h('i')))),
        h('div', { class: 'aksi-balap' }, t('gas', h('button', { type: 'button', class: 'bulat gas', 'aria-label': 'Gas', hidden: true }, gambar('gas', 34), h('small', null, 'Gas'))), t('rem', h('button', { type: 'button', class: 'bulat rem', 'aria-label': 'Rem dan mundur' }, gambar('rem', 26), h('small', null, 'Rem'))), t('drift', h('button', { type: 'button', class: 'bulat drift', 'aria-label': 'Drift' }, gambar('drift', 36), h('small', null, 'Drift'))), t('pakai', h('button', { type: 'button', class: 'bulat slot-item kosong', id: 'item', 'aria-label': 'Pakai item' }, h('span'), h('small', null, 'Item')))),
      ),
      t('atas', h('div', { class: 'atas-semua' })),
      putarHP(),
    );
    e.pakai.addEventListener('pointerdown', (ev) => (ev.preventDefault(), this.#pakaiItem()));
    e.pakai.addEventListener('click', (ev) => ev.detail === 0 && this.#pakaiItem()); // papan ketik
    this.kendali = new Kendali({ ...e, layar: el('kanvas') }, () => this.#pakaiItem());
    this.#gasOtomatis(ingat.baca('gas', true));
  }
  #gasOtomatis(v) {
    this.kendali.otomatis = v;
    this.e.gas.hidden = v;
    ingat.tulis('gas', v);
  }
  kabarkan(teks, kelas = '', rincian = null, lama = 2600) {
    const x = h('div', { class: `kabar-isi ${kelas}` }, teks, rincian);
    this.e.kabar.replaceChildren(x);
    setTimeout(() => x.remove(), lama);
  }
  #kabarTim(teks) {
    const x = h('div', { style: `--tim:${TIM[this.siapa.tim].warna}` }, teks);
    this.e.kabarTim.replaceChildren(x);
    setTimeout(() => x.remove(), 3600);
  }
  #menu() {
    siapkanSuara();
    const tutup = () => tirai.remove();
    const segmen = (isi, kini, fn) => h('div', { class: 'segmen' }, ...isi.map(([n, v]) => h('button', { type: 'button', 'aria-pressed': String(v === kini), onclick: (e) => ([...e.currentTarget.parentElement.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))), fn(v)) }, n)));
    const tirai = h(
      'div',
      { class: 'tirai', onclick: (e) => e.target === tirai && tutup() },
      h(
        'div',
        { class: 'kotak-menu kaca-terang', role: 'dialog', 'aria-label': 'Menu' },
        h('h2', null, 'Pengaturan'),
        h('div', { class: 'baris-menu' }, h('span', null, 'Grafis'), segmen(TINGKAT, mesin.sirkuit.tingkat, (v) => (ingat.tulis('grafis', v), this.simpan(), location.reload()))),
        h('div', { class: 'baris-menu' }, h('span', null, 'Suara'), segmen([['Nyala', false], ['Mati', true]], bisu, aturBisu)),
        h('div', { class: 'baris-menu' }, h('span', null, 'Musik'), segmen([['Nyala', false], ['Mati', true]], musikMati, aturMusik)),
        h('div', { class: 'baris-menu' }, h('span', null, 'Gas'), segmen([['Otomatis', true], ['Tombol', false]], this.kendali.otomatis, (v) => this.#gasOtomatis(v))),
        this.fase === 'latihan' ? h('div', { class: 'baris-menu' }, h('span', null, 'Pembalap'), h('button', { type: 'button', class: 'tbl polos', onclick: () => (tutup(), void this.#gantiPembalap()) }, 'Ganti pembalap')) : null,
        h('footer', null, h('button', { type: 'button', class: 'tbl polos', onclick: () => keluar() }, 'Keluar'), h('button', { type: 'button', class: 'tbl kuning', onclick: tutup }, 'Lanjut balapan')),
      ),
    );
    this.e.atas.append(tirai);
  }
  async #gantiPembalap() {
    this.garasi = true;
    this.balap.mode = 'diam';
    this.balap.saya.obj.visible = false;
    const k = await pilihPembalap(this.e.atas, { awal: this.siapa.karakter, tombol: 'PAKAI', batal: true, pamer: (i) => tampilkan(i) });
    tampilkan(null);
    this.garasi = false;
    if (k !== null) {
      this.siapa.karakter = k;
      ingat.tulis('pembalap', k);
      ingatRuang(this.sesi, this.siapa, this.sendiri);
      this.balap.gantiPembalap(k);
    }
    if (this.fase === 'latihan') this.balap.mode = 'main';
    this.balap.kirimLagi = true;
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
      else await this.#lanjutkan();
    } else if (this.fase === 'latihan' && m.status === 'berjalan') this.#mulai();
    this.#skor();
  }
  async #ambilSoal() {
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
    // acaknya mengikuti nomor absen, jadi urutannya sama walau siswa berganti HP
    this.antrean = antreanSoal(Object.keys(this.soal), `${this.sesi.kode}-${this.siapa.absen}`);
    this.#skor();
  }
  #peserta(v) {
    this.peserta = v;
    const aku = v[this.sesi.uid];
    if (aku) this.terdaftar = true;
    else if (this.terdaftar && this.meta?.status !== 'selesai') return keluar('Guru melepas namamu dari ruang. Kamu bisa masuk lagi.');
    if (aku?.tim && aku.tim !== this.siapa.tim && !this.podium) {
      this.siapa.tim = aku.tim;
      ingatRuang(this.sesi, this.siapa, this.sendiri);
      return location.reload();
    }
    this.#teman();
  }
  #teman() {
    if (this.podium) return;
    this.teks ??= {};
    this.putus ??= {};
    for (const [uid, p] of Object.entries(this.peserta)) {
      if (uid === this.sesi.uid) continue;
      const teks = this.posisi[uid];
      // sinyal teman putus sebentar: kart-nya ditunggu 8 detik, tidak langsung hilang lalu muncul lagi
      if (this.hadir?.[uid]) delete this.putus[uid];
      else if (this.balap.lawan.has(uid)) this.putus[uid] ??= performance.now();
      if (!teks || (!this.hadir?.[uid] && !(performance.now() - this.putus[uid] < 8000))) {
        delete this.putus[uid];
        this.balap.hapusLawan(uid);
        delete this.teks[uid];
        continue;
      }
      if (this.teks[uid] === teks) continue;
      this.teks[uid] = teks;
      const o = bacaKart(teks);
      if (!o) continue;
      this.rupa[uid] = pembalapPeserta(p, o.k);
      this.balap.kabarLawan(uid, { nama: p.nama, tim: p.tim ?? null, absen: p.absen, warna: warnaPeserta(p, uid) }, o, this.rupa[uid]);
    }
    for (const uid of this.balap.lawan.keys()) if (!this.peserta[uid]) this.balap.hapusLawan(uid);
  }
  #papan(v) {
    const lama = Object.fromEntries(this.papan.map((b) => [b.uid, b]));
    this.papan = v;
    if (this.siapa.tim && !this.podium)
      for (const b of v) {
        const naik = b.uid !== this.sesi.uid && b.tim === this.siapa.tim && lama[b.uid] ? b.skor - lama[b.uid].skor : 0;
        if (naik > 0) this.#kabarTim(`${b.nama.split(' ')[0]} baru menyumbang +${naik} untuk ${this.tim}!`);
      }
    this.#skor();
  }
  #skor() {
    if (!this.meta) return;
    const s = (this.nilai = skorBalap(this.jawab, this.poin, bonusBalap(this.meta.balap)[this.siapa.absen]));
    const e = this.e;
    e.skor.textContent = s.skor;
    e.hitungSoal.textContent = `${s.selesai}/${this.meta.jumlah ?? 0}`;
    if (this.siapa.tim) e.skorTim.textContent = Math.max(s.skor, urutkanTim(this.papan, this.meta.tim).find((x) => x.tim === this.siapa.tim)?.skor ?? 0);
  }

  // ---------- alur Cup ----------
  /** Tempat di garis start: menurut nomor absen di antara semua peserta. */
  get #grid() {
    const urut = Object.values(this.peserta).map((p) => p.absen).sort((a, b) => a - b);
    return grid(Math.max(0, urut.indexOf(this.siapa.absen)));
  }
  #latihan() {
    this.fase = 'latihan';
    this.balap.taruh(this.#grid);
    this.balap.mode = 'main';
    this.#musik();
    this.e.petunjuk.hidden = false;
    this.e.petunjuk.textContent = 'Menunggu guru memulai. Pemanasan dulu: sentuh kiri layar untuk menyetir, coba drift, dan ambil kotak tanda tanya!';
  }
  #musik() {
    musik(NADA[this.balap.a] + CUP.indexOf(this.cup), 132 + this.balap.a * 5);
  }
  #mulai() {
    this.e.petunjuk.hidden = true;
    this.garasi = false;
    app.querySelector('.garasi')?.remove();
    this.item = [];
    this.#gambarItem();
    this.balap.a = 0;
    this.balap.taruh(this.#grid);
    this.#hitungMundur(this.meta.mulai + HITUNG);
  }
  /** Masuk saat permainan sudah berjalan, atau halaman termuat ulang: kembali ke arena dan tempat terakhir. */
  async #lanjutkan() {
    const s = this.simpanan;
    const catatan = this.meta.balap?.[`a${this.siapa.absen}`] ?? {};
    const fin = [0, 1, 2, 3].map((i) => catatan[`s${i}`] ?? s?.fin?.[i] ?? 0);
    const b = this.balap;
    b.fin = fin;
    b.a = Math.min(3, fin.findIndex((x) => !x) < 0 ? 3 : fin.findIndex((x) => !x));
    if (b.a > 0) await this.#muatArena();
    if (fin[3]) return void this.#setelahCup();
    b.taruh(s?.a === b.a && s.d > 0 ? { d: Math.min(s.d, b.total - 60), l: s.l } : this.#grid);
    this.item = s?.a === b.a ? (s.item ?? []) : [];
    this.#gambarItem();
    this.#hitungMundur(Math.max(this.meta.mulai + HITUNG, this.sesi.sekarang() + HITUNG));
  }
  async #muatArena() {
    this.fase = 'muat';
    this.balap.mode = 'diam';
    hentiMusik();
    bunyiMesin(0, 0, 0, false);
    const t = tiraiArena(this.cup.id, this.balap.a);
    this.e.atas.append(t.x);
    this.e.kabar.replaceChildren();
    const lama = new Promise((r) => setTimeout(r, 1200));
    await new Promise((r) => setTimeout(r, 60)); // tirainya tergambar dulu
    if (this.podium) return;
    await mesin.sirkuit.muat(arenaCup(this.cup.id, this.balap.a).id, t.maju);
    this.balap.bersihArena();
    await lama;
    t.x.remove();
  }
  #hitungMundur(saat) {
    this.fase = 'hitung';
    this.saatMulai = saat;
    this.angka = null;
    this.balap.mode = 'diam';
    this.#musik();
    this.balap.kirimLagi = true;
  }
  #hitungan() {
    if (this.meta.status === 'jeda') return void (this.saatMulai = Math.max(this.saatMulai, this.sesi.sekarang() + 1500));
    const sisa = this.saatMulai - this.sesi.sekarang();
    const n = sisa > 0 ? Math.min(3, Math.ceil(sisa / 1000)) : 0;
    if (n === this.angka) return;
    this.angka = n;
    this.e.hitung.replaceChildren(h('b', { class: n ? '' : 'go' }, n || 'MULAI!'));
    if (n) return suara.hitung();
    suara.mulai();
    setTimeout(() => this.e.hitung.replaceChildren(), 900);
    this.fase = 'balap';
    this.balap.mode = 'main';
  }
  #putaran(n) {
    if (this.fase !== 'balap') return;
    suara.putaran();
    this.kabarkan(n === PUTARAN ? 'PUTARAN TERAKHIR!' : `PUTARAN ${n}`, 'besar', null, 1500);
  }
  async #finis() {
    if (this.fase !== 'balap') return;
    const b = this.balap;
    this.fase = 'finis';
    b.fin[b.a] = Math.max(1, this.sesi.sekarang() - this.meta.mulai);
    b.mode = 'santai';
    b.kirimLagi = true;
    this.kuis?.batal();
    this.simpan();
    suara.finis();
    b.saya.ekspresi('senang', 4);
    konfeti(this.e.atas, 3);
    const ke = this.#urutanFinis(b.a);
    this.kabarkan(`FINIS KE-${ke}!`, 'benar finis', h('p', null, `Bonus +${bonusFinis(ke)} poin`), 3400);
    await new Promise((r) => setTimeout(r, 3600));
    if (this.podium || this.fase !== 'finis') return;
    if (b.a === 3) return this.#setelahCup();
    b.a++;
    await this.#muatArena();
    if (this.podium) return;
    b.taruh(this.#grid);
    this.#hitungMundur(this.sesi.sekarang() + HITUNG);
  }
  #urutanFinis(a) {
    const saya = this.balap.fin[a];
    const waktu = {};
    for (const [k, v] of Object.entries(this.meta.balap ?? {})) if (v[`s${a}`]) waktu[k.slice(1)] = v[`s${a}`];
    for (const r of this.balap.lawan.values()) if (r.o.fin[a]) waktu[r.absen] = r.o.fin[a];
    delete waktu[this.siapa.absen];
    return 1 + Object.values(waktu).filter((t) => t < saya).length;
  }
  /** Semua arena selesai. Individu: Babak Ekstra langsung dimulai supaya semua soal terjawab. Cup: sisa soal boleh dijawab untuk tim. */
  async #setelahCup() {
    this.fase = 'usai';
    this.balap.mode = 'santai';
    this.balap.kirimLagi = true;
    this.item = [];
    this.#gambarItem();
    while ((!this.antrean || !this.adaJawab) && !this.podium) await new Promise((r) => setTimeout(r, 200));
    if (this.meta.mode === 'individu') await this.#babakEkstra();
    if (!this.podium) this.#layarUsai();
  }
  #sisaSoal() {
    return (this.antrean ?? []).filter((id) => !statusMisi(this.jawab[id], false).selesai && !this.tertunda.has(id));
  }
  async #babakEkstra() {
    if (this.fase === 'ekstra' || !this.#sisaSoal().length) return;
    this.fase = 'ekstra';
    this.usai?.remove();
    this.kabarkan('BABAK EKSTRA!', 'besar', h('p', null, `Jawab ${this.#sisaSoal().length} soal terakhir.`), 2000);
    await new Promise((r) => setTimeout(r, 2000));
    while (!this.podium && this.#sisaSoal().length) {
      // dijeda guru, juga di sela dua soal: tunggu sampai dilanjutkan
      if (this.meta.status === 'jeda') {
        await new Promise((ok) => setTimeout(ok, 300));
        continue;
      }
      if (!this.#aktif) break;
      const r = await this.#bukaSoal(this.#sisaSoal()[0], false);
      await new Promise((ok) => setTimeout(ok, r && !r.benar ? 2200 : 900));
    }
    this.fase = 'usai';
    if (!this.podium) this.#layarUsai();
  }
  /** Sudah selesai semuanya: menonton teman sambil melihat papan sementara. */
  #layarUsai() {
    if (this.podium) return;
    this.usai?.remove();
    this.usaiLama = this.#keadaanUsai;
    const n = this.nilai;
    const sisa = this.#sisaSoal().length;
    this.daftarUsai = h('ol');
    this.usai = h(
      'div',
      { class: 'usai kaca' },
      h('h2', null, `${this.cup.nama} selesai!`),
      h('p', null, h('b', { class: 'nilai-ujian', id: 'nilai-ujian' }, this.meta.mode === 'individu' && !sisa ? `Nilai ujian ${String(n.nilai).replace('.', ',')}` : `${n.skor} poin`), h('span', null, `${n.benar} benar dari ${this.meta.jumlah} soal`)),
      sisa && this.#aktif ? h('button', { type: 'button', class: 'tbl hijau', id: 'jawab-sisa', onclick: () => void this.#babakEkstra() }, `Jawab ${sisa} soal lagi${this.tim ? ` untuk ${this.tim}` : ''}`) : null,
      h('small', null, 'Papan sementara'),
      this.daftarUsai,
      this.sendiri ? h('button', { type: 'button', class: 'tbl kuning', id: 'ke-podium', onclick: () => void this.wasit?.akhiri() }, 'Lihat podium') : h('p', null, 'Menunggu pembalap lain. Podium tampil setelah guru mengakhiri permainan.'),
    );
    this.e.atas.append(this.usai);
    this.#isiUsai();
  }
  get #keadaanUsai() {
    return `${this.#sisaSoal().length} ${this.#aktif} ${this.nilai?.skor}`;
  }
  #isiUsai() {
    if (!this.usai?.isConnected) return;
    // jawaban terakhir gagal terkirim, nilai menyusul, atau jeda berakhir: tombol dan nilainya diperbarui
    if (this.fase === 'usai' && this.usaiLama !== this.#keadaanUsai) return this.#layarUsai();
    const isi = this.siapa.tim ? urutkanTim(this.papan, this.meta.tim) : this.papan;
    this.daftarUsai.replaceChildren(...isi.slice(0, 5).map((b) => h('li', { class: b.uid === this.sesi.uid || b.uid === this.siapa.tim ? 'aku' : '' }, h('span', null, b.nama), h('b', null, b.skor))));
  }

  // ---------- kotak soal ----------
  get #aktif() {
    return this.meta?.status === 'berjalan' && sisaWaktu(this.meta, this.sesi.sekarang()) > 0;
  }
  #kotak(emas) {
    const b = this.balap;
    if (this.fase === 'balap' && this.#aktif && !this.kuis) {
      const sisa = this.#sisaSoal();
      if (sisa.length && this.antrean.length - sisa.length < jatahSoal(this.antrean.length, b.a, b.maju, 1 - sisaWaktu(this.meta, this.sesi.sekarang()) / (this.meta.durasi * 60_000))) return void this.#bukaSoal(sisa[0], true, emas);
    }
    if (this.fase === 'balap' || this.fase === 'latihan') this.#beriItem(emas);
  }
  #beriItem(emas) {
    const n = pilihItem(this.balap.posisi, this.balap.jumlah ?? 1, emas);
    this.item = [...this.item, n].slice(-2);
    suara.dapatItem();
    this.#gambarItem();
    return n;
  }
  #gambarItem() {
    const [n, lagi] = this.item;
    const p = this.e.pakai;
    p.classList.toggle('kosong', !n);
    p.style.setProperty('--w', n ? ITEM[n].warna : 'transparent');
    p.replaceChildren(h('span', null, n ? gambar(n, 52) : null, lagi ? h('i', null, gambar(lagi, 24)) : null), h('small', null, n ? ITEM[n].nama : 'Item'));
    p.dataset.item = n ?? '';
  }
  #pakaiItem() {
    siapkanSuara();
    const n = this.item[0];
    if (!n || this.balap.mode !== 'main' || this.balap.k.kena > 0) return;
    if (!this.balap.pakai(n)) return this.kabarkan('Belum ada lawan di depan. Simpan dulu roketnya!', '', null, 1600);
    this.item.shift();
    this.#gambarItem();
  }
  /** Buka satu soal. `item` = jawaban benar mendapat item (di lintasan). */
  async #bukaSoal(id, item, emas) {
    const soal = this.soal[id];
    const b = this.balap;
    const ekstra = this.fase === 'ekstra';
    if (item) (b.mode = 'kuis'), (b.kirimLagi = true);
    const nomor = this.antrean.length - this.#sisaSoal().length + 1;
    const poin = soal.poin * KALI_POIN;
    const janji = (v) => {
      this.tertunda.add(id);
      const jadi = this.sesi.jawab(id, v, false).finally(() => this.tertunda.delete(id));
      // sinyal lemah: kart boleh melaju lagi, hasilnya menyusul
      return Promise.race([jadi, new Promise((r) => setTimeout(() => r({ selesai: true, tunda: jadi }), 6000))]);
    };
    const k = (this.kuis = bukaKuis(this.e.atas, soal, { cepat: true, judul: `${ekstra ? 'Babak Ekstra · ' : ''}Soal ${nomor} dari ${this.antrean.length}`, poin, kirim: janji }));
    k.id = id;
    const r = await k.janji;
    this.kuis = null;
    if (item && b.mode === 'kuis') {
      b.mode = this.fase === 'balap' ? 'main' : b.mode;
      b.efek.aman = Math.max(b.efek.aman, 1.6);
      b.kirimLagi = true;
    }
    if (!r) return null;
    if (r.tunda) {
      this.kabarkan('Sinyal lemah. Hasil jawabanmu menyusul.');
      r.tunda.then((x) => this.#hasil(soal, x, poin, item && this.fase === 'balap', emas), () => this.kabarkan('Jawaban tadi belum terkirim. Soalnya akan muncul lagi.'));
      return { benar: true };
    }
    // sebelum pantauan database tiba, hasil ini sudah dipakai supaya soalnya tidak muncul lagi
    this.jawab = { ...this.jawab, [id]: r.catatan };
    this.#hasil(soal, r, poin, item, emas);
    return r;
  }
  #hasil(soal, r, poin, item, emas) {
    this.#skor();
    this.simpan();
    if (this.podium) return;
    const b = this.balap;
    if (r.benar) {
      const n = item ? this.#beriItem(emas) : null;
      b.saya.ekspresi('senang', 1.8);
      const p = b.saya.obj.position;
      mesin.sirkuit.efek.pesta(p.x, p.y, p.z);
      return this.kabarkan(`BENAR! +${poin}`, 'benar', n ? h('p', null, `${ITEM[n].nama}: ${ITEM[n].ket}`) : null, 2200);
    }
    this.kabarkan('Belum tepat', 'salah', h('p', null, `Jawaban yang benar: ${r.kunci ? bacaKunci(soal, r.kunci.k).replaceAll('\n', ', ') : '-'}`), 4200);
  }

  // ---------- putaran ----------
  #kabarBalap(jenis, isi) {
    if (jenis === 'bahaya') suara.bahaya(), this.kabarkan('AWAS, ROKET!', 'awas', h('p', null, `Dari ${isi.split(' ')[0]}. Pakai Perisai!`), 1500);
    if (jenis === 'tahan') this.kabarkan('TERTAHAN PERISAI!', 'benar', null, 1400);
    if (jenis === 'kena') this.kabarkan(isi === 'jeli' ? 'Kena jeli lengket!' : 'Kena roket!', 'awas', null, 1400);
    if (jenis === 'roketKena') this.kabarkan(`Roketmu mengenai ${isi.split(' ')[0]}!`, '', null, 1600);
    if (jenis === 'rintangan') this.#kabarPelan(RINTANGAN[isi.rupa] ?? RINTANGAN[isi.j], isi.j);
    if (jenis === 'permukaan') this.kabarkan(...PERMUKAAN[isi], 2400);
    if (jenis === 'jemput') this.kabarkan('Drone penyelamat datang!', '', h('p', null, isi === 'jatuh' ? 'Lompat dari tanjakan dengan kecepatan penuh.' : 'Kamu dikembalikan ke arah yang benar.'), 1900);
    if (jenis === 'peti') this.kabarkan('Peti menghalangi!', '', h('p', null, 'Pakai Nitro untuk menembusnya.'), 1900);
    if (jenis === 'taksah') this.kabarkan('Putaran belum sah', 'awas', h('p', null, 'Lewati semua bagian lintasan dulu.'), 2200);
    if (jenis === 'turbo2') this.kabarkan('TURBO!', 'turbo', null, 800);
  }
  /** Penjelasan menghindar hanya saat pertama kali tersentuh; sesudahnya cukup sebutannya. */
  #kabarPelan([judul, saran], j) {
    this.pernahKena ??= new Set();
    this.kabarkan(judul, '', this.pernahKena.has(j) ? null : h('p', null, saran), this.pernahKena.has(j) ? 1000 : 2300);
    this.pernahKena.add(j);
  }
  bingkai(dt) {
    const b = this.balap;
    if (this.garasi) {
      if (!pamer) return;
      const { sirkuit } = mesin;
      sirkuit.letakkan(pamer, { d: 4, l: 0 });
      pamer.gerak(dt, {});
      sirkuit.ikuti({ d: 4, l: 0 }, dt, { mode: 'pamer', t: (pamer.umur = (pamer.umur ?? 0) + dt) });
      return sirkuit.gambar(dt, pamer.obj.position);
    }
    if (this.fase === 'hitung') this.#hitungan();
    const beku = this.meta?.status === 'jeda' || (this.meta?.status === 'berjalan' && !this.#aktif);
    const mode = b.mode;
    if (beku) b.mode = 'diam';
    const v = b.k.v;
    b.langkah(dt, this.kendali.baca());
    if (beku) (b.mode = mode), this.meta.status === 'jeda' && (b.k.v = v);
    this.e.salah.hidden = !(b.salah.tampil && b.mode === 'main' && !b.tolong);
    b.gambar(dt, this.fase === 'finis' ? 'pamer' : this.fase === 'usai' || this.fase === 'ekstra' ? 'tonton' : 'kejar');
    this.#kirim();
  }
  /** Keadaan kart dikirim paling sering sekali per 0,5–1 detik; item dan perubahan keadaan langsung. */
  #kirim() {
    const b = this.balap;
    const kini = performance.now() / 1000;
    const jeda = b.kirimLagi ? 0.12 : Object.keys(this.peserta).length > 12 ? 1 : 0.5;
    if (this.fase === 'muat' || kini - (this.kirimT ?? -9) < jeda) return;
    const teks = b.tulis();
    b.kirimLagi = false;
    if (teks === this.kirimTeks) return;
    this.kirimT = kini;
    this.kirimTeks = teks;
    void this.sesi.toko.tulis(`${this.sesi.akar}/pos/${this.sesi.uid}`, teks).catch(() => {});
  }
  #detik() {
    if (this.podium || !this.meta) return;
    const { meta: m, e, balap: b } = this;
    const sisa = sisaWaktu(m, this.sesi.sekarang());
    e.waktu.textContent = menit(sisa);
    e.waktu.parentElement.classList.toggle('genting', m.status === 'berjalan' && sisa < 60_000);
    if (m.status === 'berjalan' && sisa <= 0) {
      this.kuis?.tutup();
      if (!this.habis) (this.habis = true), this.kabarkan('WAKTU HABIS! Menunggu hasil…', 'besar', null, 6000);
    }
    if (Object.keys(this.putus ?? {}).length) this.#teman();
    const semua = b.urutan();
    e.posisi.textContent = this.fase === 'latihan' ? '-' : b.posisi;
    e.dari.textContent = `/${semua.length}`;
    e.arena.textContent = this.fase === 'latihan' ? 'PEMANASAN' : `ARENA ${b.a + 1}/4 • LAP ${b.putaran}/${PUTARAN}`;
    const v = Math.round(b.k.v * 3.6);
    e.laju.firstChild.textContent = v;
    e.laju.querySelector('i').style.width = `${Math.min(100, (v / 170) * 100)}%`;
    e.laju.classList.toggle('turbo', b.k.turbo > 0);
    if (b.L && mesin.sirkuit.K) {
      const g = e.peta.getContext('2d');
      g.clearRect(0, 0, 260, 260);
      mesin.peta.gambarLintasan(g, b.L, 260, [...semua.filter((x) => !x.aku && x.a === b.a && !x.fin[x.a]).reverse().map((x) => ({ d: x.d, warna: x.warna, r: 7 })), { d: b.k.d, warna: '#ffd23c', r: 11, aku: true }], { tepi: 20, tebal: 13 });
    }
    this.#skor();
    this.#isiUsai();
    if ((this.hitungDetik = (this.hitungDetik ?? 0) + 1) % 8 === 0) this.simpan();
  }
  simpan() {
    const b = this.balap;
    if (this.podium || this.fase === 'muat' || this.fase === 'latihan') return;
    ingat.tulis('progres', { kode: this.sesi.kode, uid: this.sesi.uid, a: b.a, d: b.k.d, l: b.k.l, fin: b.fin, item: this.item });
  }

  async #selesai() {
    if (this.podium) return;
    this.podium = Object.assign(() => {}, { fokus: { x: 0, y: 0, z: 0 } });
    this.kuis?.tutup();
    hentiMusik();
    bunyiMesin(0, 0, 0, false);
    // papan terakhir ditulis sesaat sebelum status berubah; baca langsung supaya pasti yang terbaru
    const papan = (await this.sesi.toko.baca(`${this.sesi.akar}/papan`).catch(() => null)) ?? this.papan;
    const { juaraBalap, pasangPodium } = await import('../dunia/podium.js');
    app.querySelector('.hud').hidden = true;
    app.querySelector('.garasi')?.remove();
    tampilkan(null);
    const { sirkuit } = mesin;
    while (!sirkuit.K) await new Promise((r) => setTimeout(r, 100)); // sedang memuat arena berikutnya
    const kelompok = this.meta.mode === 'kelompok';
    const juara = juaraBalap(papan, kelompok && this.meta.tim);
    for (const uid of [...this.balap.lawan.keys()]) this.balap.hapusLawan(uid);
    sirkuit.scene.remove(this.balap.saya.obj);
    sirkuit.efek.bersih();
    this.podium = pasangPodium(sirkuit, juara, (x) => (x.uid === this.sesi.uid ? this.siapa.karakter : (this.rupa[x.uid] ?? pembalapPeserta(x))));
    this.wasit?.henti();
    this.kelas?.henti();
    const saya = papan.find((b) => b.uid === this.sesi.uid);
    const ke = saya ? papan.indexOf(saya) + 1 : 0;
    const tim = kelompok ? urutkanTim(papan, this.meta.tim) : [];
    ingat.tulis('progres', null);
    lupakanRuang();
    const nilai = `${this.nilai.benar} benar dari ${this.meta.jumlah}`;
    this.e.atas.replaceChildren(
      h(
        'div',
        { class: 'akhir', style: `--cup:${this.cup.warna}` },
        h('h2', null, `JUARA ${this.cup.nama.toUpperCase()}`),
        h('div', { class: 'juara' }, ...juara.map((j, i) => h('div', { class: `kartu-juara j${i + 1}` }, h('span', null, `Juara ${i + 1}`), h('b', null, j.nama), h('span', null, j.anggota ? `${j.skor} poin · ${j.anggota} anggota` : `${j.skor} poin`)))),
        h('div', { class: 'ringkas kaca' }, h('span', null, kelompok ? `${this.tim} peringkat ${tim.find((t) => t.tim === this.siapa.tim)?.peringkat ?? '-'} dari ${tim.length}` : ke ? `Peringkat balap ke-${ke} dari ${papan.length} · ${this.nilai.skor} poin` : 'Terima kasih sudah bermain'), h('b', { id: 'nilai-akhir' }, kelompok ? `Sumbanganmu ${saya?.skor ?? 0} poin · ${nilai}` : `Nilai ujian ${String(this.nilai.nilai).replace('.', ',')} · ${nilai}`), h('button', { type: 'button', class: 'tbl kuning', onclick: () => keluar() }, 'Selesai')),
      ),
    );
    suara.juara();
    konfeti(this.e.atas, 9);
  }
  tutup() {
    clearInterval(this.jam);
    this.jam = null;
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

/** Coba sendiri: pilih cara main dan Cup dulu, seperti yang dilakukan guru. */
function pilihCoba() {
  return new Promise((ok) => {
    let mode = 'individu';
    const usai = (v) => (tirai.remove(), ok(v));
    const segmen = h('div', { class: 'segmen' }, ...[['Individu', 'individu'], ['Mode Cup (tim)', 'kelompok']].map(([t, v]) => h('button', { type: 'button', 'aria-pressed': String(v === mode), onclick: (e) => ((mode = v), segmen.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)))) }, t)));
    const tirai = h(
      'div',
      { class: 'tirai' },
      h('div', { class: 'kotak-menu kaca-terang pilih-cup', role: 'dialog', 'aria-label': 'Pilih Cup' }, h('header', null, h('h2', null, 'Pilih Cup'), segmen, h('button', { type: 'button', class: 'tbl polos', onclick: () => usai(null) }, 'Batal')), h('div', { class: 'kisi-cup' }, ...CUP.map((c) => h('button', { type: 'button', 'data-cup': c.id, style: `--cup:${c.warna}`, onclick: () => usai({ mode, cup: c.id, ulang: false, ...(mode === 'kelompok' ? { tim: Object.keys(TIM) } : {}) }) }, h('b', null, c.nama), h('span', null, c.julukan), h('small', null, c.arena.map((_, i) => arenaCup(c.id, i).nama).join(' · ')))))),
    );
    app.append(tirai);
  });
}

void mulaiLobi({
  nama: NAMA,
  judul: ['DJAWAS', 'RACING'],
  ajakan: 'Pecahkan kotak soal, dapatkan item, dan melesat di 16 arena. Jawabanmu yang membawamu ke podium!',
  panggilan: 'Pembalap',
  coba: pilihCoba,
  contoh: async () => ({ soal: (await import('../data/contoh.js')).SOAL_CONTOH, KelasSimulasi: (await import('../data/bot.js')).KelasSimulasi }),
  masuk: masukRuang,
});
