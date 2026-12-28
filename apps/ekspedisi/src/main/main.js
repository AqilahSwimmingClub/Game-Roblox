/** Halaman siswa: lobi → menjelajah → podium. */
import './gaya.css';
import { LARI_CEPAT_DETIK, NAMA_ZONA, STREAK, TIM, bersihKode, bersihNama, hitungSkor, jawabDari, menit, sisaWaktu, statusMisi, urutkanTim } from '../aturan.js';
import { warnaPeserta } from '../data/bot.js';
import { bacaPosisi, karakterPeserta, karakterSah } from '../data/karakter.js';
import { Sesi, bukaToko, firebaseTerisi } from '../data/sesi.js';
import { el, h, ikon, konfeti } from '../ui.js';
import { bukaKuis } from './kuis.js';
import { pilihKarakter } from './pilih.js';
import { SERVER_URL } from '../../../dashboard/src/server.ts';
import { aturBisu, bisu, siapkanSuara, suara, suasana } from './suara.js';

const app = el('app');
const ingat = {
  baca(k, d = null) {
    try {
      return JSON.parse(localStorage.getItem(`ekspedisi.${k}`)) ?? d;
    } catch {
      return d;
    }
  },
  tulis(k, v) {
    try {
      localStorage.setItem(`ekspedisi.${k}`, JSON.stringify(v));
    } catch {
      /* mode privat */
    }
  },
};
const params = new URLSearchParams(location.search);
const lemah = (navigator.deviceMemory ?? 8) <= 3 || (navigator.hardwareConcurrency ?? 8) <= 4;
const kualitas = params.get('grafis') ?? ingat.baca('grafis') ?? (lemah ? 'rendah' : 'sedang');

let mesin; // { dunia, rombongan, … } setelah 3D siap
const siap3D = (async () => {
  await new Promise((r) => setTimeout(r, 30)); // lobi tampil dulu
  const [{ Dunia }, { Rombongan }, { Misi3D }, { Pemain, UDARA_DETIK }, { Kendali }, pulau, peta, { JUMLAH_SATWA }] = await Promise.all([import('../dunia/dunia.js'), import('../dunia/penjelajah.js'), import('../dunia/misi3d.js'), import('./pemain.js'), import('./kendali.js'), import('../dunia/pulau.js'), import('../dunia/peta.js'), import('../dunia/satwa.js')]);
  const dunia = new Dunia(el('kanvas'), kualitas);
  mesin = { udaraDetik: UDARA_DETIK, JUMLAH_SATWA, dunia, rombongan: new Rombongan(dunia), Misi3D, Pemain, Kendali, pulau, peta };
  putaran();
  return mesin;
})();
siap3D.catch((e) => {
  console.error(e);
  app.append(h('div', { class: 'galat3d', role: 'alert' }, 'HP ini tidak bisa menampilkan dunia 3D. Coba buka lewat Chrome terbaru, atau pakai HP lain.'));
});

let main = null; // permainan yang sedang berlangsung
function putaran() {
  const { dunia, rombongan } = mesin;
  let lalu = performance.now();
  let t = 0;
  dunia.renderer.setAnimationLoop((n) => {
    const dt = Math.min(0.1, (n - lalu) / 1000);
    lalu = n;
    t += dt;
    let fokus;
    if (main?.podium) {
      main.podium(dt, dunia.kamera);
      fokus = { x: 0, y: 2.4, z: 63 };
    } else if (main) fokus = main.bingkai(dt, t);
    else {
      // lobi: kamera melayang mengitari pulau
      const a = t * 0.05 + 0.5;
      dunia.kamera.position.set(Math.sin(a) * 118, 34, 60 + Math.cos(a) * 82);
      dunia.kamera.lookAt(0, 4, 16);
      fokus = { x: Math.sin(a) * 60, y: 4, z: 34 + Math.cos(a) * 42 };
    }
    main?.misi?.gambar(t, dt);
    rombongan.gambar(dt, dunia.kamera);
    dunia.gambar(dt, fokus);
  });
}

// ================= lobi =================
function pesanGalat(e) {
  if (/network|auth\/|failed to fetch/i.test(`${e?.code} ${e?.message}`)) return 'Belum bisa tersambung ke Firebase. Periksa internet dan pengaturan Firebase.';
  if (/permission[_ -]?denied/i.test(`${e?.code} ${e?.message}`)) return 'Ditolak oleh database. Minta guru memeriksa aturan Firebase-nya.';
  return e?.message ?? 'Terjadi kesalahan.';
}

function lobi(pesan = '') {
  const lama = ingat.baca('siswa', {});
  const kode = h('input', { id: 'kode', class: 'isian kode', maxlength: 6, autocomplete: 'off', autocapitalize: 'characters', placeholder: 'ABC234', value: bersihKode(params.get('kode') ?? '') });
  const nama = h('input', { id: 'nama', class: 'isian', maxlength: 40, autocomplete: 'off', placeholder: 'Nama lengkap', value: lama.nama ?? '' });
  const absen = h('input', { id: 'absen', class: 'isian', type: 'number', inputmode: 'numeric', min: 1, max: 99, placeholder: 'No.', value: lama.absen ?? '' });
  const galat = h('p', { class: 'galat', role: 'alert' }, pesan);
  const masuk = h('button', { type: 'submit', class: 'tbl kuning besar' }, 'MASUK');
  const pilihTim = h('div', { class: 'pilih-tim', hidden: true, role: 'radiogroup', 'aria-label': 'Pilih tim' });
  let tim = null;
  let meta = null;
  const demo = params.has('demo') || !firebaseTerisi();
  // baru muncul bila kodenya kode kelas; kode kartu langsung mengisi nama dan nomor absen
  const isian = h('div', { class: 'dua', hidden: true }, h('label', null, 'Nama', nama), h('label', null, 'Absen', absen));
  const sapa = h('div', { class: 'sapa', hidden: true, role: 'status' });
  let ruang = ''; // kode ruang Firebase; berbeda dari yang diketik bila siswa memakai kode pribadi
  let milikku = null; // nama & absen dari kode pribadi
  let urutan = 0;
  const form = h(
    'form',
    { class: 'lobi kaca', novalidate: true },
    h('label', null, 'Kode dari guru atau kartumu', kode),
    isian,
    sapa,
    pilihTim,
    galat,
    masuk,
  );
  // halaman ini milik siswa: tanpa jalan ke Dashboard Guru; yang datang membawa kode langsung melihat tombol MASUK saja
  const aksiLobi = params.has('kode') ? [] : [h('div', { class: 'aksi-lobi' }, h('button', { type: 'button', class: 'tbl hijau', id: 'coba', onclick: () => cobaSendiri(galat) }, 'Coba sendiri (demo)'), params.has('demo') ? h('a', { class: 'tbl polos', href: `${import.meta.env.BASE_URL}guru.html?demo` }, 'Buka ruang (demo)') : null)];
  const layar = h(
    'div',
    { class: 'layar-lobi' },
    h('div', { class: 'judul-game' }, h('img', { class: 'merek-lobi', src: `${import.meta.env.BASE_URL}merek/logo.webp`, alt: 'Djawas EduPlay', width: 614, height: 895 }), h('div', null, h('h1', null, 'EKSPEDISI', h('br'), 'PULAU'), h('p', null, 'Daki gunung api, naik perahu, menyelam ke kapal karam. Jawab soalnya, temukan artefaknya!'), ...aksiLobi)),
    form,
  );
  if (demo) form.prepend(h('p', { class: 'ket-demo' }, 'Mode Demo: kode ruang hanya berlaku di perangkat ini.'));
  app.replaceChildren(layar, putarHP());

  const lihatRuang = async () => {
    kode.value = bersihKode(kode.value);
    const ini = ++urutan;
    meta = null;
    ruang = kode.value;
    milikku = null;
    isian.hidden = true;
    sapa.hidden = true;
    galat.textContent = '';
    pilihTim.hidden = true;
    if (kode.value.length !== 6) return;
    sapa.replaceChildren('Mencari namamu…');
    sapa.hidden = false;
    try {
      const r = demo ? null : await tanyaServer(kode.value);
      if (ini !== urutan) return;
      if (r?.game === 'eduverse') return void (location.href = `/?kode=${kode.value}`);
      if (r?.kode) ruang = r.kode;
      if (r?.absen) {
        milikku = { nama: bersihNama(r.nama), absen: r.absen };
        sapa.replaceChildren(h('span', null, h('small', null, 'Nama'), h('b', null, r.nama)), h('span', null, h('small', null, 'Nomor absen'), h('b', null, String(r.absen))));
      } else sapa.hidden = true;
      const m = r?.error && r.status === 403 ? null : await new Sesi(await tokoSiswa(), ruang).meta();
      if (ini !== urutan) return;
      meta = m;
      isian.hidden = !meta || !!milikku;
      if (meta?.mode === 'kelompok') {
        tim = meta.tim.includes(tim) ? tim : null;
        pilihTim.replaceChildren(...meta.tim.map((id) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(id === tim), style: `--tim:${TIM[id].warna}`, onclick: (e) => ((tim = id), pilihTim.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b === e.currentTarget)))) }, TIM[id].nama)));
        pilihTim.hidden = false;
      }
      galat.textContent = meta ? '' : (r?.error ?? (r?.game ? 'Gurumu belum membuka ruangnya. Tunggu sebentar, lalu tekan MASUK lagi.' : 'Kode ruang tidak ditemukan. Cek lagi kode di layar guru.'));
    } catch (e) {
      if (ini !== urutan) return;
      if (!milikku) sapa.hidden = true;
      galat.textContent = pesanGalat(e);
    }
  };
  kode.addEventListener('input', lihatRuang);
  if (kode.value) void lihatRuang();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    siapkanSuara();
    galat.textContent = '';
    if (bersihKode(kode.value).length !== 6) return (galat.textContent = 'Kode terdiri dari 6 huruf/angka.');
    if (!meta) await lihatRuang();
    const n = milikku?.nama ?? bersihNama(nama.value);
    const a = milikku?.absen ?? Number(absen.value);
    if (!meta) return;
    if (!n) return (galat.textContent = 'Tulis namamu dulu.');
    if (!Number.isInteger(a) || a < 1 || a > 99) return (galat.textContent = 'Nomor absen diisi angka 1 sampai 99.');
    masuk.disabled = true;
    masuk.textContent = 'MASUK…';
    try {
      if (meta.mode === 'kelompok' && !tim) return (galat.textContent = 'Pilih timmu dulu.');
      if (!milikku) ingat.tulis('siswa', { nama: n, absen: a });
      layarPenuh();
      await masukRuang(await tokoSiswa(), ruang, { nama: n, absen: a, tim: meta.mode === 'kelompok' ? tim : null });
    } catch (x) {
      console.error(x);
      galat.textContent = pesanGalat(x);
    } finally {
      masuk.disabled = false;
      masuk.textContent = 'MASUK';
    }
  });
}
/** Tanya server kode ini milik siapa dan untuk game yang mana. null = server tidak terjangkau; ruangnya tetap dicari di Firebase. */
async function tanyaServer(kode) {
  try {
    const r = await fetch(`${SERVER_URL}/api/public/masuk/${kode}`, { signal: AbortSignal.timeout(8000) });
    const d = await r.json();
    return { ...d, status: r.status };
  } catch {
    return null;
  }
}
let toko; // janji, supaya permintaan bersamaan tetap memakai satu sambungan
const tokoSiswa = () =>
  (toko ??= bukaToko({ demo: params.has('demo') }).catch((e) => {
    toko = null;
    throw e;
  }));

function layarPenuh() {
  const d = document.documentElement;
  if (!matchMedia('(pointer: coarse)').matches || document.fullscreenElement) return;
  d.requestFullscreen?.({ navigationUI: 'hide' })
    .then(() => screen.orientation?.lock?.('landscape'))
    .catch(() => {});
}
const putarHP = () => h('div', { class: 'putar-hp' }, h('div', { class: 'hp' }), h('b', null, 'Putar HP-mu ke samping'), h('span', null, 'Ekspedisi Pulau dimainkan dengan layar mendatar.'));

/** Satu ketukan: sesi demo lengkap dengan soal contoh dan teman simulasi, tanpa guru. */
async function cobaSendiri(galat) {
  siapkanSuara();
  layarPenuh();
  try {
    const { SOAL_CONTOH } = await import('../soal/contoh.js');
    const t = await bukaToko({ demo: true });
    const s = await Sesi.buat(t, { judul: 'Coba Ekspedisi', mode: 'individu', durasi: 15, ulang: true, soal: SOAL_CONTOH });
    const { KelasSimulasi } = await import('../data/bot.js');
    await new KelasSimulasi(s).isi(12, await s.meta());
    const lama = ingat.baca('siswa', {});
    await masukRuang(t, s.kode, { nama: lama.nama || 'Penjelajah', absen: 90 }, { sendiri: true });
    await main.sesi.mulai(await s.meta());
  } catch (e) {
    console.error(e);
    galat.textContent = pesanGalat(e);
  }
}

// ================= permainan =================
async function masukRuang(t, kode, siapa, { sendiri = false } = {}) {
  const sesi = new Sesi(t, kode);
  await sesi.gabung(siapa);
  if (!karakterSah(siapa.karakter)) {
    siapa.karakter = await pilihKarakter(app, { awal: ingat.baca('karakter'), tombol: 'MAIN' });
    ingat.tulis('karakter', siapa.karakter);
    await sesi.gabung(siapa); // selama memilih, guru bisa saja melepas siswa atau mengakhiri permainan
  }
  sessionStorage.setItem('ekspedisi.ruang', JSON.stringify({ kode: sesi.kode, siapa, sendiri }));
  app.querySelector('.layar-lobi')?.append(h('div', { class: 'memuat' }, 'Menyiapkan pulau…'));
  await siap3D;
  main = new Permainan(sesi, siapa, sendiri);
  if (params.has('uji')) window.__ekspedisi = { main, mesin };
}

class Permainan {
  constructor(sesi, siapa, sendiri) {
    Object.assign(this, { sesi, siapa, sendiri });
    this.soal = {};
    this.jawab = {};
    this.poin = {};
    this.papan = [];
    this.tim = siapa.tim ? TIM[siapa.tim].nama : null;
    this.milik = null;
    this.peserta = {};
    this.posisi = {};
    this.rupa = {}; // karakter teman; tetap diingat walau sinyalnya putus, untuk podium
    const simpanan = ingat.baca('progres');
    this.simpanan = simpanan?.kode === sesi.kode && simpanan.uid === sesi.uid ? simpanan : null;
    this.#hud();
    const { rombongan, Pemain, Kendali } = mesin;
    const warna = warnaPeserta(siapa, sesi.uid);
    this.saya = rombongan.atur(sesi.uid, { nama: siapa.nama, warna, utama: true, karakter: siapa.karakter });
    this.pemain = new Pemain(this.saya, this.simpanan?.pos);
    this.pemain.alat = this.saya.alat = !!this.simpanan?.alat;
    rombongan.parkir = this.pemain.kendaraan;
    mesin.dunia.mutiara = new Set(this.simpanan?.mutiara);
    const { satwa } = mesin.dunia;
    satwa.dikenal = new Set(this.simpanan?.satwa);
    satwa.main = this.saya;
    // penemuan hewan mengalah pada kabar misi: dicoba lagi kalau layar sedang dipakai
    satwa.temu = (_, j) => {
      if (!this.boleh || this.dekat || this.e.kabar.childElementCount) return false;
      this.kabarkan(`${j.nama} ditemukan!`, 'satwa', h('p', null, `${j.fakta[0].toUpperCase()}${j.fakta.slice(1)}. `, h('small', null, `Satwa ${satwa.dikenal.size + 1} dari ${mesin.JUMLAH_SATWA}`)));
      suara.mutiara();
      return true;
    };
    satwa.bunyi = (jenis, keras) => this.boleh && suara.satwa(jenis, keras);
    this.kendali = new Kendali({ stik: this.e.stik, kepala: this.e.kepala, layar: el('kanvas'), lompat: () => this.#lompat() });

    sesi.pantau('meta', (m) => this.#meta(m));
    sesi.pantau('peserta', (v) => this.#peserta(v ?? {}));
    sesi.pantau('hadir', (v) => ((this.hadir = v ?? {}), this.#teman()));
    sesi.pantau('pos', (v) => ((this.posisi = v ?? {}), this.#teman()));
    sesi.pantau('papan', (v) => ((this.papan = v ?? []), this.#skor()));
    sesi.pantau(`jawab/${sesi.uid}`, (v) => this.#jawabMasuk(v ?? {}));
    let pernah = false;
    sesi.lepas.push(
      sesi.toko.pantauSambungan((ok) => {
        this.e.putus.hidden = ok || !pernah;
        if (ok) {
          if (pernah) void sesi.tandaiHadir();
          pernah = true;
          this.kirimLagi = true;
        }
      }),
    );
    this.jam = setInterval(() => this.#detik(), 250);
    if (sendiri) this.#wasitSendiri();
  }
  async #wasitSendiri() {
    const [{ Wasit }, { KelasSimulasi }] = await Promise.all([import('../data/wasit.js'), import('../data/bot.js')]);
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
      b.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        fn();
      });
      b.addEventListener('click', (ev) => ev.detail === 0 && fn()); // papan ketik
      return b;
    };
    app.replaceChildren(
      h(
        'div',
        { class: 'hud' },
        h('section', { class: 'kartu-saya kaca' }, h('b', { class: 'nama' }, s.nama), s.tim ? h('span', { class: 'tim', style: `--tim:${TIM[s.tim].warna}` }, TIM[s.tim].nama) : null, h('div', { class: 'angka' }, h('span', { class: 'skor' }, ikon('bintang', 20), t('skor', h('b', { id: 'skor' }, '0'))), h('span', { class: 'permata' }, ikon('permata', 20), t('permata', h('b', null, '0'))), h('span', { class: 'mutiara', title: 'Mutiara tersembunyi' }, ikon('mutiara', 18), t('mutiara', h('b', null, '0'))), t('peringkat', h('span', { class: 'peringkat' }, '')))),
        h('section', { class: 'kartu-misi kaca' }, h('span', { class: 'artefak' }, 'Artefak: ', t('artefak', h('b', { id: 'artefak' }, '0/0'))), h('span', { class: 'waktu' }, ikon('jam', 18), t('waktu', h('b', { id: 'waktu' }, '00:00'))), h('button', { type: 'button', class: 'menu', 'aria-label': 'Menu', onclick: () => this.#menu() }, ikon('menu', 24))),
        t('petunjuk', h('div', { class: 'petunjuk kaca', hidden: true })),
        t('cepat', h('div', { class: 'cepat', hidden: true }, 'LARI CEPAT!')),
        t('udara', h('div', { class: 'udara kaca', hidden: true, role: 'meter', 'aria-label': 'Udara' }, 'Udara', h('span', null, h('i')))),
        t('putus', h('div', { class: 'putus', hidden: true, role: 'status' }, 'Sinyal terputus. Menyambungkan lagi…')),
        t('stik', h('div', { class: 'stik kaca', 'aria-label': 'Joystick' }, t('kepala', h('i')))),
        t('peta', h('canvas', { class: 'peta', width: 220, height: 220, role: 'button', tabindex: 0, 'aria-label': 'Peta, tekan untuk memperbesar', onclick: () => this.#petaBesar() })),
        t('periksa', h('button', { type: 'button', class: 'periksa tbl kuning besar', hidden: true, onclick: () => this.#bukaMisi() }, '▲ PERIKSA / MULAI KUIS')),
        h('div', { class: 'tombol' }, tombol('selam', 'selam', 'selam', 'Selam', () => this.#selam()), tombol('naikJip', 'jip', 'jip', 'Naik', () => this.#jip()), tombol('sprint', 'lari', 'lari', 'Sprint', () => this.#sprint()), tombol('lompat', 'lompat', 'lompat', 'Lompat', () => this.#lompat())),
        t('kabar', h('div', { class: 'kabar', role: 'status' })),
      ),
      t('atas', h('div', { class: 'atas-semua' })),
      putarHP(),
    );
    e.naikJip.hidden = e.selam.hidden = true;
    // tombol yang bisa ditahan: turun dan naik saat menyelam
    for (const [b, k] of [[e.selam, 'turun'], [e.lompat, 'naik']]) {
      b.addEventListener('pointerdown', (ev) => {
        this.kendali[k] = true;
        if (ev.isTrusted) b.setPointerCapture(ev.pointerId);
      });
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => (this.kendali[k] = false));
    }
  }
  kabarkan(teks, kelas = '', rincian = null) {
    const x = h('div', { class: `kabar-isi ${kelas}` }, teks, rincian);
    this.e.kabar.replaceChildren(x);
    setTimeout(() => x.remove(), 3600);
  }
  /** Peta seluruh dunia dengan nama tempat. */
  #petaBesar() {
    if (!this.boleh) return;
    const c = h('canvas', { width: 900, height: 900, 'aria-label': 'Peta besar' });
    const tutup = () => (clearInterval(jam), tirai.remove());
    const tirai = h('div', { class: 'tirai peta-besar', role: 'dialog', 'aria-label': 'Peta', onclick: tutup }, c, h('button', { type: 'button', class: 'tbl kuning' }, 'Tutup peta'));
    const gambar = () => {
      mesin.peta.gambarPeta(c, { x: 0, z: 58, radius: 218, titik: this.#titikPeta(1.5) });
      mesin.peta.namaTempat(c, { x: 0, z: 58, radius: 218 });
    };
    gambar();
    const jam = setInterval(gambar, 500);
    this.e.atas.append(tirai);
  }
  #menu() {
    siapkanSuara();
    const tutup = () => tirai.remove();
    const pilih = (v) => {
      ingat.tulis('grafis', v);
      this.#simpan();
      location.reload();
    };
    const tirai = h(
      'div',
      { class: 'tirai', onclick: (e) => e.target === tirai && tutup() },
      h(
        'div',
        { class: 'kotak-menu kaca-terang', role: 'dialog', 'aria-label': 'Menu' },
        h('h2', null, 'Pengaturan'),
        h('div', { class: 'baris-menu' }, h('span', null, 'Grafis'), h('div', { class: 'segmen' }, ...['rendah', 'sedang', 'tinggi'].map((k) => h('button', { type: 'button', 'aria-pressed': String(k === mesin.dunia.tingkat), onclick: () => pilih(k) }, k[0].toUpperCase() + k.slice(1))))),
        h('div', { class: 'baris-menu' }, h('span', null, 'Suara'), h('div', { class: 'segmen' }, ...[['Nyala', false], ['Mati', true]].map(([n, v]) => h('button', { type: 'button', 'aria-pressed': String(v === bisu), onclick: (e) => (aturBisu(v), [...e.target.parentElement.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.target)))) }, n)))),
        h('div', { class: 'baris-menu' }, h('span', null, 'Karakter'), h('button', { type: 'button', class: 'tbl polos', onclick: () => (tutup(), void this.#gantiKarakter()) }, 'Ganti karakter')),
        h('div', { class: 'baris-menu' }, h('span', null, 'Tersangkut?'), h('button', { type: 'button', class: 'tbl polos', onclick: () => (this.pemain.pindah(mesin.pulau.MULAI.x, mesin.pulau.MULAI.z), tutup()) }, 'Kembali ke titik mulai')),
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
    sessionStorage.setItem('ekspedisi.ruang', JSON.stringify({ kode: this.sesi.kode, siapa: this.siapa, sendiri: this.sendiri }));
    mesin.rombongan.atur(this.sesi.uid, { nama: this.siapa.nama, warna: this.saya.warna, utama: true, karakter: k });
    this.kirimLagi = true;
  }

  // ---------- data masuk ----------
  async #meta(m) {
    if (!m) return void (this.pernahMeta && keluar('Ruang ini sudah ditutup guru.'));
    this.pernahMeta = true;
    const lama = this.meta?.status;
    this.meta = m;
    if (['berjalan', 'jeda'].includes(m.status) && !this.misi && !this.memuatSoal) {
      this.memuatSoal = true;
      try {
        await this.#pasangSoal();
      } finally {
        this.memuatSoal = false;
      }
    }
    if (m.status !== lama) {
      if (m.status === 'berjalan' && lama === 'lobi') {
        suara.mulai();
        this.kabarkan('EKSPEDISI DIMULAI!', 'besar');
      }
      if (m.status === 'selesai') void this.#selesai();
    }
    const tutupan = { lobi: 'Menunggu guru memulai. Sambil menunggu, jelajahi pulau ini!', jeda: 'Permainan dijeda guru.' }[m.status];
    this.e.petunjuk.classList.toggle('tunggu', m.status === 'lobi');
    if (m.status === 'jeda') {
      this.kuis?.tutup();
      this.layarJeda ??= h('div', { class: 'tirai jeda' }, h('div', null, h('h2', null, 'JEDA'), h('p', null, tutupan)));
      this.e.atas.append(this.layarJeda);
    } else this.layarJeda?.remove();
    if (m.status === 'lobi') {
      this.e.petunjuk.hidden = false;
      this.e.petunjuk.textContent = tutupan;
    }
    this.#milik(m.milik?.[this.siapa.tim] ?? {});
    this.#skor();
  }
  async #pasangSoal() {
    // beberapa kali dicoba: aturan database baru membuka soal sesaat setelah status berubah
    for (let i = 0; i < 6; i++) {
      try {
        this.soal = (await this.sesi.toko.baca(`${this.sesi.akar}/soal`)) ?? {};
        break;
      } catch (e) {
        if (i === 5) throw e;
        await new Promise((r) => setTimeout(r, 700));
      }
    }
    this.poin = Object.fromEntries(Object.entries(this.soal).map(([id, s]) => [id, s.poin]));
    this.misi = new mesin.Misi3D(mesin.dunia, mesin.pulau.letakMisi(this.soal));
    this.#tandai();
  }
  /** Mode kelompok: hasil tiap soal untuk tim ini. Beri tahu siswa apa yang dikerjakan temannya. */
  #milik(baru) {
    if (!this.tim) return;
    const lama = this.milik;
    this.milik = baru;
    this.#tandai();
    if (!lama || !this.misi) return;
    for (const [id, m] of Object.entries(baru)) {
      if (m.u === this.sesi.uid || (lama[id]?.t === m.t && lama[id]?.u === m.u)) continue;
      const nama = this.peserta[m.u]?.nama?.split(' ')[0] ?? 'Temanmu';
      const no = this.soal[id]?.no;
      const usai = typeof m.b === 'boolean';
      if (usai && this.kuis?.id === id) this.kuis.batal();
      if (m.b) this.kabarkan(`${nama} menyelesaikan misi ${no}! +${m.k === 2 ? Math.round(this.poin[id] / 2) : this.poin[id]} untuk ${this.tim}`, 'benar');
      else if (usai) this.kabarkan(`Misi ${no} belum berhasil. Ayo cari misi lain!`);
      else this.kabarkan(`${nama} butuh bantuan di misi ${no}, ${NAMA_ZONA[this.misi.daftar.find((x) => x.id === id)?.zona]}!`);
    }
    if (this.#sisa() === 0 && Object.values(lama).filter((m) => typeof m.b === 'boolean').length < this.meta.jumlah) setTimeout(() => this.kabarkan(`Semua misi ${this.tim} selesai! Kamu bebas menjelajah sampai waktu habis.`, 'besar'), 2500);
  }
  #sisa() {
    return this.misi ? this.misi.daftar.filter((m) => m.status === 'aktif').length : Infinity;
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
    if (!this.misi) return;
    for (const id of Object.keys(this.soal)) {
      const s = this.#status(id);
      this.misi.tandai(id, !s.selesai ? 'aktif' : s.benar ? 'benar' : 'salah');
    }
  }
  #peserta(v) {
    this.peserta = v;
    if (v[this.sesi.uid]) this.terdaftar = true;
    else if (this.terdaftar && this.meta?.status !== 'selesai') return keluar('Guru melepas namamu dari ruang. Kamu bisa masuk lagi.');
    this.#teman();
  }
  #teman() {
    if (this.podium) return;
    const { rombongan, pulau } = mesin;
    const ada = new Set([this.sesi.uid]);
    for (const [uid, p] of Object.entries(this.peserta)) {
      const pos = this.posisi[uid];
      if (uid === this.sesi.uid || !pos || !this.hadir?.[uid]) continue;
      const { x, z, arah, gerak, y, karakter } = bacaPosisi(pos);
      this.rupa[uid] = karakterPeserta(p, karakter);
      ada.add(uid);
      const baru = !rombongan.orang.has(uid);
      const o = rombongan.atur(uid, { nama: p.nama, warna: warnaPeserta(p, uid), karakter: this.rupa[uid] });
      o.tuju = { x, z, arah, gerak, y };
      if (baru || Math.hypot(o.x - o.tuju.x, o.z - o.tuju.z) > 26) Object.assign(o, { x, z, arah, y: pulau.pijakan(x, z) });
      o.v = Math.max(3, Math.hypot(o.x - o.tuju.x, o.z - o.tuju.z) / 1.1);
    }
    for (const uid of [...rombongan.orang.keys()]) if (!ada.has(uid)) rombongan.hapus(uid);
  }
  #skor() {
    const s = (this.nilai = hitungSkor(this.tim ? jawabDari(this.milik, this.sesi.uid) : this.jawab, this.poin, this.meta?.ulang));
    const e = this.e;
    e.skor.textContent = this.tim ? (this.meta?.skorTim?.[this.siapa.tim] ?? 0) : s.skor;
    e.permata.textContent = s.permata;
    e.artefak.textContent = `${this.tim && this.misi ? this.meta.jumlah - this.#sisa() : s.selesai}/${this.meta?.jumlah ?? 0}`;
    const i = this.papan.findIndex((b) => b.uid === this.sesi.uid);
    if (this.siapa.tim && this.papan.length) {
      const t = urutkanTim(this.papan, this.meta.tim).find((x) => x.uid === this.siapa.tim);
      e.peringkat.textContent = `Tim ke-${t.peringkat}`;
    } else e.peringkat.textContent = i >= 0 && this.papan[i].selesai ? `Ke-${i + 1}` : '';
  }
  #simpan() {
    const o = this.saya;
    if (!o || this.podium) return;
    ingat.tulis('progres', { kode: this.sesi.kode, uid: this.sesi.uid, pos: { x: o.x, z: o.z, arah: o.arah }, jawab: this.jawab, skor: this.nilai?.skor ?? 0, alat: this.pemain?.alat, mutiara: [...(mesin.dunia.mutiara ?? [])], satwa: [...mesin.dunia.satwa.dikenal] });
  }

  // ---------- tindakan ----------
  get boleh() {
    return !this.kuis && !this.podium && this.meta?.status !== 'jeda';
  }
  #lompat() {
    siapkanSuara();
    if (this.boleh && this.pemain.lompat()) suara.lompat();
  }
  #sprint() {
    this.kendali.sprint = !this.kendali.sprint;
    this.e.sprint.classList.toggle('nyala', this.kendali.sprint);
  }
  #jip() {
    if (!this.boleh) return;
    if (this.pemain.meluncur()) return suara.luncur();
    if (this.pemain.naikTurun()) suara.tekan();
  }
  #selam() {
    if (this.boleh && !this.pemain.alat) this.kabarkan('Ambil alat selam dulu di rak kuning dekat dermaga.');
  }
  /** Akibat gerak pemain: suara dan pesan. */
  #kejadian(k) {
    if (k === 'cebur') {
      suara.cebur();
      this.kabarkan('Byur! Kamu kembali ke tepi sungai.');
    } else if (k === 'air') {
      suara.cebur();
      if (!this.pernahRenang) this.kabarkan(this.pemain.alat ? 'Tahan tombol Selam untuk menyelam.' : 'Kamu berenang! Ambil alat selam di dermaga untuk menyelam.');
      this.pernahRenang = true;
    } else if (k === 'alat') {
      this.saya.alat = true;
      suara.streak();
      this.kabarkan('ALAT SELAM DIDAPAT! Ayo menyelam!', 'benar');
    } else if (k === 'udara') this.kabarkan('Udaramu habis. Naik dulu untuk mengambil napas!');
    else if (k === 'pantul') suara.pantul();
  }
  #cariMutiara() {
    const { dunia, pulau } = mesin;
    const o = this.saya;
    pulau.MUTIARA.forEach((p, i) => {
      if (dunia.mutiara.has(i) || Math.hypot(p.x - o.x, p.z - o.z) > 1.9 || Math.abs(p.y - o.y - 0.7) > 2) return;
      dunia.mutiara.add(i);
      suara.mutiara();
      const n = dunia.mutiara.size;
      this.kabarkan(n === pulau.MUTIARA.length ? 'LUAR BIASA! Semua mutiara ditemukan!' : `Mutiara ditemukan! ${n} dari ${pulau.MUTIARA.length}`, 'benar');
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
    this.kendali.sx = this.kendali.sy = 0;
    const k = (this.kuis = bukaKuis(this.e.atas, soal, {
      ke: st.ke,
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
        const bonus = kini.bonus - sebelum.bonus;
        return { ...r, bonus, untuk: this.tim ? ` UNTUK ${this.tim.toUpperCase()}` : '', tambah: r.benar ? (r.ke === 1 ? soal.poin : Math.round(soal.poin / 2)) : 0 };
      },
    }));
    k.id = m.id;
    const r = await k.janji;
    this.kuis = null;
    if (!r) return;
    if (r.benar) {
      this.kabarkan(`ARTEFAK DITEMUKAN! +${r.tambah + r.bonus} POIN${r.untuk}`, 'benar');
      if (r.bonus) {
        this.pemain.cepat = LARI_CEPAT_DETIK;
        suara.streak();
      } else if (this.nilai.streak % STREAK === STREAK - 1) setTimeout(() => this.kabarkan('Satu jawaban benar lagi untuk bonus!'), 1800);
    }
    if (!this.tim && this.nilai.selesai === this.meta.jumlah) setTimeout(() => this.kabarkan('Semua artefak selesai! Kamu bebas menjelajah sampai waktu habis.', 'besar'), 2500);
  }

  // ---------- putaran ----------
  bingkai(dt, t) {
    const { rombongan, dunia, pulau } = mesin;
    const k = this.kendali.baca();
    if (!this.boleh) Object.assign(k, { x: 0, y: 0, naik: false, turun: false, jeda: true });
    // langkah kecil agar HP lambat pun tidak menembus dinding
    let sisa = dt;
    while (sisa > 0) {
      const d = Math.min(sisa, 1 / 30);
      const kejadian = this.pemain.langkah(d, k);
      k.geser = [0, 0];
      sisa -= d;
      if (kejadian) this.#kejadian(kejadian);
    }
    if (this.boleh && !this.pemain.naik && !this.pemain.air && !this.pemain.luncur) dunia.satwa.halangi(this.saya);
    for (const [uid, o] of rombongan.orang) {
      if (uid === this.sesi.uid || !o.tuju) continue;
      const dx = o.tuju.x - o.x;
      const dz = o.tuju.z - o.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.08) {
        const l = Math.min(1, (o.v * dt) / d);
        o.x += dx * l;
        o.z += dz * l;
        const a = Math.atan2(dx, dz);
        o.arah += Math.atan2(Math.sin(a - o.arah), Math.cos(a - o.arah)) * Math.min(1, dt * 8);
        o.gerak = o.tuju.gerak === 'd' ? 'j' : o.tuju.gerak;
        o.renang = 1;
      } else {
        o.gerak = 'kprsz'.includes(o.tuju.gerak) ? o.tuju.gerak : 'd';
        o.renang = 0.1;
        o.arah += Math.atan2(Math.sin(o.tuju.arah - o.arah), Math.cos(o.tuju.arah - o.arah)) * Math.min(1, dt * 6);
      }
      const y = o.tuju.y ?? (o.gerak === 'p' ? 0 : o.gerak === 'r' ? -0.95 : pulau.pijakan(o.x, o.z));
      o.y += (y - o.y) * Math.min(1, dt * (o.tuju.y === null ? 12 : 3));
      o.tanah = 'prsz'.includes(o.gerak) ? -30 : y;
    }
    this.pemain.kamera(dunia.kamera, dt);
    this.#kirim(t);
    return this.saya;
  }
  /** Posisi dikirim paling sering sekali per 0,6–1 detik, dan hanya bila berubah, supaya hemat kuota. */
  #kirim(t) {
    const o = this.saya;
    const jeda = Object.keys(this.peserta).length > 12 ? 1 : 0.6;
    if (t - (this.kirimT ?? -9) < jeda) return;
    const g = o.gerak === 'a' ? 'j' : o.gerak;
    const p = this.kirimP;
    if (p && !this.kirimLagi && Math.hypot(p.x - o.x, p.z - o.z, p.y - o.y) < 0.25 && p.g === g && Math.abs(Math.sin((p.a - o.arah) / 2)) < 0.15) return;
    this.kirimLagi = false;
    this.kirimT = t;
    this.kirimP = { x: o.x, z: o.z, y: o.y, a: o.arah, g };
    void this.sesi.kirimPosisi({ x: o.x, z: o.z, arah: Math.atan2(Math.sin(o.arah), Math.cos(o.arah)), gerak: g, y: g === 's' || g === 'z' ? o.y : undefined, karakter: this.siapa.karakter });
  }
  #detik() {
    if (this.podium || !this.meta) return;
    const o = this.saya;
    const m = this.meta;
    const sisa = sisaWaktu(m, this.sesi.sekarang());
    this.e.waktu.textContent = menit(sisa);
    this.e.waktu.parentElement.classList.toggle('genting', m.status === 'berjalan' && sisa < 60_000);
    if (m.status === 'berjalan' && sisa <= 0) {
      this.kuis?.tutup();
      this.habis ??= this.kabarkan('WAKTU HABIS! Menunggu hasil…', 'besar') ?? true;
    } else this.habis = null;
    this.dekat = m.status === 'berjalan' && sisa > 0 ? (this.pemain.luncur ? null : (this.misi?.terdekat(o, this.pemain.naik ? 4.5 : 3) ?? null)) : null;
    this.e.periksa.hidden = !this.dekat || !!this.kuis;
    if (this.dekat) this.e.kabar.querySelector('.satwa')?.remove();
    const pm = this.pemain;
    const kend = pm.naik ?? pm.dekatKendaraan();
    const luncur = !kend && pm.dekatLuncur();
    const bk = this.e.naikJip;
    bk.hidden = !kend && !luncur;
    const gambarBk = luncur ? 'luncur' : (kend?.jenis ?? 'jip');
    if (bk.dataset.gambar !== gambarBk) {
      bk.dataset.gambar = gambarBk;
      bk.firstElementChild.replaceWith(ikon(gambarBk, 28));
    }
    bk.querySelector('small').textContent = luncur ? 'Luncur' : pm.naik ? 'Turun' : 'Naik';
    this.e.selam.hidden = !pm.air;
    this.e.selam.classList.toggle('redup', !pm.alat);
    this.e.lompat.querySelector('small').textContent = pm.menyelam ? 'Naik' : 'Lompat';
    this.e.lompat.classList.toggle('redup', !!pm.naik || !!pm.luncur);
    this.e.udara.hidden = !pm.menyelam;
    if (pm.menyelam) {
      const u = Math.max(0, pm.udara / mesin.udaraDetik);
      this.e.udara.querySelector('i').style.width = `${Math.round(u * 100)}%`;
      this.e.udara.classList.toggle('tipis', u < 0.25);
      if (Math.random() < 0.12) suara.gelembung();
    }
    app.classList.toggle('bawah-air', pm.menyelam);
    this.#cariMutiara();
    this.e.mutiara.textContent = mesin.dunia.mutiara.size;
    this.e.cepat.hidden = !this.pemain.cepat;
    // petunjuk arah ke misi aktif terdekat
    const aktif = this.misi?.daftar.filter((x) => x.status === 'aktif') ?? [];
    const jarak = (x) => Math.hypot(x.x - o.x, x.z - o.z);
    const tuju = aktif.reduce((a, b) => (!a || jarak(b) < jarak(a) ? b : a), null);
    if (m.status !== 'lobi') {
      this.e.petunjuk.hidden = !tuju || !!this.dekat;
      if (tuju) {
        // misi laut butuh alat selam, misi pulau butuh perahu: tunjukkan dulu tempat mengambilnya
        const dekat = (l) => l.reduce((a, b) => (jarak(b) < jarak(a) ? b : a));
        let ke = tuju;
        let nama = NAMA_ZONA[tuju.zona];
        const { pulau } = mesin;
        if (tuju.zona === 'laut' && !pm.alat) [ke, nama] = [dekat(pulau.RAK_SELAM), 'Ambil alat selam'];
        else if (tuju.zona === 'pulau' && !pm.naik && !pulau.diPulauKecil(o.x, o.z) && jarak(tuju) > 60) [ke, nama] = [dekat(pm.kendaraan.filter((x) => x.jenis === 'perahu')), 'Naik perahu ke pulau'];
        else if (tuju.zona === 'laut' && jarak(tuju) < 12 && !pm.menyelam) nama = pm.air ? 'Tahan Selam' : pm.naik ? 'Turun, lalu menyelam' : nama;
        const a = Math.atan2(ke.x - o.x, ke.z - o.z) - pm.yaw + Math.PI;
        this.e.petunjuk.replaceChildren(h('i', { class: 'panah', style: `transform:rotate(${(-a).toFixed(2)}rad)` }, '▲'), `${nama} · ${Math.round(jarak(ke))} m`);
      }
    }
    this.tuju = tuju;
    mesin.peta.gambarPeta(this.e.peta, { x: o.x, z: o.z, radius: 58, titik: this.#titikPeta() });
    suasana(Math.max(0, 1 - Math.max(0, mesin.pulau.kePantai(o.x, o.z)) / 34));
    if ((this.hitung = (this.hitung ?? 0) + 1) % 12 === 0) this.#simpan();
  }

  #titikPeta(besar = 1) {
    const o = this.saya;
    return [
      ...Object.entries(this.posisi)
        .filter(([u]) => u !== this.sesi.uid && this.hadir?.[u] && this.peserta[u])
        .map(([u, p]) => ({ x: +p.split(',')[0], z: +p.split(',')[1], warna: warnaPeserta(this.peserta[u], u), r: 4.5 * besar })),
      ...this.pemain.kendaraan.filter((x) => !x.dipakai).map((x) => ({ x: x.x, z: x.z, warna: x.jenis === 'jip' ? '#7a4a1c' : '#e5533d', r: 5 * besar })),
      ...mesin.pulau.RAK_SELAM.filter(() => !this.pemain.alat).map((x) => ({ x: x.x, z: x.z, warna: '#ffd400', r: 5 * besar })),
      ...(this.misi?.daftar ?? []).map((x) => ({ x: x.x, z: x.z, warna: x.status === 'aktif' ? '#ffb700' : x.status === 'benar' ? '#35c46e' : '#93a5ae', r: x.status === 'aktif' ? 10 * besar : 6 * besar, bentuk: 'bintang', tepi: x === this.tuju })),
      { x: o.x, z: o.z, warna: '#1267c9', r: 11 * besar, bentuk: 'panah', arah: o.arah },
    ];
  }

  async #selesai() {
    this.kuis?.tutup();
    // papan terakhir ditulis sesaat sebelum status berubah; baca langsung supaya pasti yang terbaru
    const papan = (await this.sesi.toko.baca(`${this.sesi.akar}/papan`).catch(() => null)) ?? this.papan;
    const { rombongan, dunia } = mesin;
    const { juaraDari, pasangPodium } = await import('../dunia/podium3d.js');
    app.classList.remove('bawah-air');
    this.e.atas.querySelector('.peta-besar')?.click();
    if (this.pemain.naik) this.pemain.naikTurun();
    rombongan.parkir = [];
    const kelompok = this.meta.mode === 'kelompok';
    const juara = juaraDari(papan, kelompok && this.meta.tim);
    app.querySelector('.hud').hidden = true;
    this.podium = pasangPodium(dunia, rombongan, juara, (u) => (u === this.sesi.uid ? this.siapa.karakter : (this.rupa[u] ?? karakterPeserta(this.peserta[u]))));
    this.wasit?.henti();
    this.kelas?.henti();
    const saya = papan.findIndex((b) => b.uid === this.sesi.uid);
    const tim = kelompok ? urutkanTim(papan, this.meta.tim) : [];
    ingat.tulis('progres', null);
    sessionStorage.removeItem('ekspedisi.ruang');
    this.e.atas.replaceChildren(
      h(
        'div',
        { class: 'akhir' },
        h('h2', null, 'EKSPEDISI SELESAI!'),
        h('div', { class: 'juara' }, ...juara.map((j, i) => h('div', { class: `kartu-juara j${i + 1}` }, h('span', null, `Juara ${i + 1}`), h('b', null, j.nama), h('span', null, j.anggota ? `${j.skor} poin · ${j.anggota.length} anggota` : `${j.skor} poin`)))),
        h('div', { class: 'ringkas kaca' }, h('span', null, kelompok ? `${this.tim} peringkat ${tim.find((t) => t.tim === this.siapa.tim)?.peringkat ?? '-'} dari ${tim.length}` : saya >= 0 ? `Kamu peringkat ${saya + 1} dari ${papan.length}` : 'Terima kasih sudah bermain'), h('b', null, kelompok ? `Sumbanganmu ${papan[saya]?.skor ?? 0} poin dari ${papan[saya]?.benar ?? 0} jawaban benar` : `${this.nilai.skor} poin · ${this.nilai.benar} benar dari ${this.meta.jumlah}`), h('button', { type: 'button', class: 'tbl kuning', onclick: () => keluar() }, 'Selesai')),
      ),
    );
    suara.juara();
    konfeti(this.e.atas, 9);
  }
  tutup() {
    clearInterval(this.jam);
    this.wasit?.henti();
    this.kelas?.henti();
    this.sesi.tutup();
  }
}

/** Muat ulang halaman supaya dunia bersih; pesan ditampilkan di lobi. */
function keluar(pesan = '') {
  if (keluar.sudah) return;
  keluar.sudah = true;
  main?.tutup();
  sessionStorage.removeItem('ekspedisi.ruang');
  sessionStorage.setItem('ekspedisi.pesan', pesan);
  location.href = location.pathname + (params.has('demo') ? '?demo' : '');
}

// ================= mulai =================
(async () => {
  addEventListener('pointerdown', siapkanSuara, { once: true });
  const pesan = sessionStorage.getItem('ekspedisi.pesan') ?? '';
  sessionStorage.removeItem('ekspedisi.pesan');
  lobi(pesan);
  // halaman termuat ulang di tengah permainan → langsung kembali ke tempat terakhir
  const r = JSON.parse(sessionStorage.getItem('ekspedisi.ruang') ?? 'null');
  if (!r) return;
  try {
    const t = r.sendiri ? await bukaToko({ demo: true }) : await tokoSiswa();
    const m = await new Sesi(t, r.kode).meta();
    if (m && m.status !== 'selesai') await masukRuang(t, r.kode, r.siapa, { sendiri: r.sendiri });
    else sessionStorage.removeItem('ekspedisi.ruang');
  } catch (e) {
    console.error(e);
  }
})();
