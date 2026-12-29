/**
 * Halaman guru (tablet) yang dipakai semua game berbasis Firebase: sesi baru → lobi & kontrol langsung → podium.
 * G = { nama, alamat, juara, KelasSimulasi, letakMisi, teks, peta: { judul, label, gambar(kanvas, siswa, misi, meta) }, tempat(posisi, meta)?, podium(kanvas, meta) → { susun, berhenti } }.
 * Boleh ada: bacaPos (isi `pos`), rupa(peserta, pilihan), aturan (cara menilai, lihat Wasit), cup [{ id, nama }], pilihan [{ id, label, isi: [[nilai, tulisan]], awal }] (pengaturan khas game), hanyaIndividu, satuan (sebutan skor), rekap(baris, meta) → { kepala, isi, ket }.
 */
import '../../../dashboard/src/style.css';
import './gaya.css';
import QRCode from 'qrcode';
import { btn, field, modal, toast } from '../../../dashboard/src/lib.ts';
import { ikon } from '../../../dashboard/src/ikon.ts';
import { MAKS_SISWA, TIM, menit, sisaWaktu, statusMisi, urutkanTim } from '../aturan.js';
import { warnaPeserta } from '../data/bot-dasar.js';
import { bacaPosisi, karakterPeserta } from '../data/karakter.js';
import { AWALAN } from '../data/nama.js';
import { Sesi, bukaToko, firebaseTerisi } from '../data/sesi.js';
import { Wasit, simpananTitipan } from '../data/wasit.js';
import { layarMenyala } from '../layar.js';
import { el, h, konfeti } from '../ui.js';
import { siapkanSuara, suara } from '../main/suara.js';
import { daftarPaket } from './simpanan.js';
import { halamanSoal, namaBerkas, unduh, unduhExcel, unduhTabel } from './soal.js';
import { DASHBOARD, Penyimpan, ambilUjian, hapusUjian, hasil } from './dashboard.js';

const params = new URLSearchParams(location.search);
/** Ujian yang dibuat di Dashboard. Tanpa ini: Mode Demo, atau `?mandiri` (paket soal di tablet, tanpa Dashboard). */
const idUjian = params.get('ujian');
const demo = !idUjian && (params.has('demo') || !firebaseTerisi());
const mandiri = !idUjian && !demo && params.has('mandiri');
const KUNCI = `${AWALAN}.guru.${demo ? 'demo' : 'kode'}`;
let G;
const bacaPos = (t) => (G.bacaPos ?? bacaPosisi)(t) ?? {};
let akar = h('main');
let toko;
let sesi;
let wasit;
let kelas;
let penyimpan;
let ujian;
let lepasHalaman = () => {};
let membuka;
const tokoGuru = async () =>
  (toko = await (membuka ??= bukaToko({ demo, peran: 'guru' }).catch((e) => {
    membuka = null;
    throw e;
  })));

const MENU = demo || mandiri ? [['#main', 'Permainan', 'main'], ['#soal', 'Paket soal', 'soal'], ['#cara', 'Cara main', 'cara']] : [['#main', 'Pantau', 'main'], ['#cara', 'Cara main', 'cara'], [`${DASHBOARD}#/`, 'Ujian', 'ujian'], [`${DASHBOARD}#/soal`, 'Bank Soal', 'soal'], [`${DASHBOARD}#/peserta`, 'Peserta', 'peserta'], [`${DASHBOARD}#/arsip`, 'Arsip Nilai', 'arsip']];
const menu = h('nav', { class: 'menu', 'aria-label': 'Menu' }, ...MENU.map(([href, t, gbr]) => h('a', { href, 'data-ke': href.startsWith('#') ? href.slice(1) : '' }, ikon(gbr), t)));
el('app').append(
  h(
    'header',
    { class: 'atas' },
    h('aside', { class: 'sisi' }, h('img', { class: 'lambang', src: `${import.meta.env.BASE_URL}merek/maskot.webp`, alt: 'Djawas EduPlay' }), menu, h('a', { class: 'btn keluar', href: DASHBOARD }, ikon('keluar'), 'Dashboard')),
    h('div', { class: 'puncak nama-game' }, h('strong', { id: 'nama-game' }), h('small', null, demo ? 'Djawas EduPlay · Mode Demo' : 'Djawas EduPlay')),
  ),
  akar,
);
function pesan(e) {
  const t = `${e?.code} ${e?.message}`;
  if (/permission[_ -]?denied/i.test(t)) return 'Firebase menolak. Pastikan isi database.rules.json sudah dipasang di tab Rules.';
  if (/auth\/(operation-not-allowed|admin-restricted|configuration-not-found)/i.test(t)) return 'Masuk anonim belum aktif. Di Firebase buka Authentication → Sign-in method → Anonymous → Enable.';
  if (/auth\/|network/i.test(t)) return 'Belum bisa tersambung ke Firebase. Periksa internet dan isi firebase-config.js.';
  return e?.message ?? 'Terjadi kesalahan.';
}
async function halaman() {
  lepasHalaman();
  lepasHalaman = () => {};
  // wadah baru tiap pindah halaman: halaman lama yang masih memuat tidak menimpa yang baru
  const lama = akar;
  akar = h('main');
  lama.replaceWith(akar);
  const id = location.hash.slice(1) || 'main';
  menu.querySelectorAll('a').forEach((a) => (a.dataset.ke === id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  try {
    if (id === 'cara') return caraMain();
    if (idUjian) return await halamanUjian();
    if (!demo && !mandiri) return await halamanPindah();
    if (id === 'soal') return await halamanSoal(akar, { mainkan: (p) => ((terpilih = p), (location.hash = 'main')), ...G.soal });
    await halamanMain();
  } catch (e) {
    console.error(e);
    akar.replaceChildren(h('section', { class: 'card col' }, h('h1', null, 'Belum bisa dibuka'), h('p', { class: 'err' }, pesan(e)), h('div', null, btn('Coba lagi', 'utama', halaman))));
  }
}
let terpilih = null;

// ================= ujian dari Dashboard =================
const RUANG = `${AWALAN}.guru.ruang`; // kode ruang yang pernah dibuka tablet ini: ruang lama yang hasilnya sudah tersimpan dibersihkan
const ruangLama = () => JSON.parse(localStorage.getItem(RUANG) ?? '{}');
const catatRuang = (kode, tersimpan) => localStorage.setItem(RUANG, JSON.stringify({ ...ruangLama(), [kode]: tersimpan }));
async function bersihkanRuang(kecuali) {
  const semua = ruangLama();
  for (const [kode, tersimpan] of Object.entries(semua)) {
    if (kode === kecuali || !tersimpan) continue;
    await new Sesi(toko, kode).hapus().catch(() => {});
    delete semua[kode];
  }
  localStorage.setItem(RUANG, JSON.stringify(semua));
}
const kabari = (judul, isi, ...tombol) => akar.replaceChildren(h('section', { class: 'card col' }, h('h1', null, judul), h('p', null, isi), h('div', { class: 'aksi' }, ...tombol)));
async function halamanUjian() {
  if (sesi) return ruang();
  const wadah = akar;
  wadah.replaceChildren(h('p', { class: 'muted' }, 'Menyiapkan ruang…'));
  ujian = await ambilUjian(idUjian);
  await tokoGuru();
  const s = new Sesi(toko, ujian.kode);
  const m = await s.meta();
  if (!wadah.isConnected) return;
  const keHasil = h('a', { class: 'btn utama', href: hasil(idUjian) }, 'Hasil dan nilai');
  if (!m && ujian.status === 'selesai') return kabari(ujian.judul, 'Permainan ini sudah selesai dan nilainya sudah tersimpan.', keHasil);
  if (m && m.guru !== toko.uid) return kabari('Dibuka di perangkat lain', 'Ruang permainan ini dibuat dari tablet atau browser lain. Lanjutkan di perangkat itu, karena perangkat yang membuatnya menjadi pengatur permainan. Kalau perangkatnya tidak ada, buat ujian baru dari paket yang sama.', h('a', { class: 'btn utama', href: `${DASHBOARD}#/` }, 'Kembali ke Ujian'), keHasil);
  await bersihkanRuang(ujian.kode);
  if (!m) await Sesi.buat(toko, { kode: ujian.kode, judul: ujian.judul, mode: ujian.mode, tim: Object.keys(TIM).slice(0, ujian.tim), durasi: ujian.durasi, ulang: ujian.ulang && !G.tanpaUlang, soal: ujian.soal, cup: ujian.cup ?? G.cup?.[0].id, tambahan: Object.fromEntries((G.pilihan ?? []).map((p) => [p.id, ujian[p.id] ?? p.awal])) });
  catatRuang(ujian.kode, false);
  if (!wadah.isConnected) return;
  sesi = s;
  await ruang();
}
/** Halaman lama tanpa ujian: sekarang semuanya diatur dari Dashboard. Paket yang dulu disimpan di tablet tetap bisa diambil. */
async function halamanPindah() {
  const paket = await daftarPaket().catch(() => []);
  akar.replaceChildren(
    h('section', { class: 'card col' }, h('h1', null, `${G.nama} diatur dari Dashboard`), h('p', null, `Bank Soal, Peserta, dan nilainya menjadi satu dengan game Djawas EduPlay lainnya. Di menu Ujian tekan Buat ujian, lalu pilih game ${G.nama}.`), h('div', { class: 'aksi' }, h('a', { class: 'btn utama', href: `${DASHBOARD}#/` }, 'Buka Dashboard'), h('a', { class: 'btn', href: '?demo' }, 'Coba Mode Demo'))),
    ...(paket.length ? [h('section', { class: 'card col' }, h('h2', null, 'Paket lama di tablet ini'), h('p', null, 'Unduh, lalu unggah lagi di Bank Soal.'), ...paket.map((p) => h('div', { class: 'baris' }, h('div', null, h('b', null, p.nama), h('div', { class: 'muted' }, `${p.soal.length} soal`)), btn('Unduh Excel', '', () => unduhExcel(`${namaBerkas(p.nama)}.xlsx`, p.soal)))))] : []),
  );
}

// ================= sesi baru =================
async function halamanMain() {
  const wadah = akar;
  if (sesi) return ruang();
  await tokoGuru();
  const kode = localStorage.getItem(KUNCI);
  if (kode) {
    const s = new Sesi(toko, kode);
    const m = await s.meta();
    if (m && m.guru === toko.uid) {
      sesi = s;
      return ruang();
    }
    localStorage.removeItem(KUNCI);
  }
  const paket = await daftarPaket();
  if (!paket.length)
    return wadah.replaceChildren(
      h('section', { class: 'card col' }, h('h1', null, 'Siapkan soalnya dulu'), h('p', null, G.teks.misi), h('div', { class: 'aksi' }, h('a', { class: 'btn utama', href: '#soal' }, 'Buka Paket soal'))),
    );
  const pilihPaket = h('select', { class: 'in', 'data-field': 'paket' }, ...paket.map((p) => h('option', { value: p.id, selected: p.id === terpilih }, `${p.nama} (${p.soal.length} soal)`)));
  const mode = h('select', { class: 'in', 'data-field': 'mode' }, h('option', { value: 'individu' }, 'Individu'), h('option', { value: 'kelompok' }, G.teks.kelompok ?? 'Kelompok (misi dikerjakan bersama satu tim)'));
  const tim = h('select', { class: 'in', 'data-field': 'tim' }, ...[2, 3, 4].map((n) => h('option', { value: String(n), selected: n === 4 }, `${n} tim: ${Object.values(TIM).slice(0, n).map((t) => t.nama.replace('Tim ', '')).join(', ')}`)));
  const fTim = field('Tim', tim);
  const segar = () => (fTim.hidden = mode.value !== 'kelompok');
  mode.addEventListener('change', segar);
  segar();
  const cup = G.cup && h('select', { class: 'in', 'data-field': 'cup' }, ...G.cup.map((c) => h('option', { value: c.id }, c.nama)));
  const pilihan = (G.pilihan ?? []).map((p) => ({ ...p, el: h('select', { class: 'in', 'data-field': p.id }, ...p.isi.map(([v, t], i) => h('option', { value: String(i), selected: v === p.awal }, t))) }));
  const durasi = h('input', { class: 'in', type: 'number', min: '3', max: '120', inputmode: 'numeric', value: '20', 'data-field': 'durasi' });
  const ulang = h('select', { class: 'in', 'data-field': 'ulang' }, h('option', { value: '1' }, 'Boleh coba sekali lagi, separuh poin'), h('option', { value: '0' }, 'Langsung selesai'));
  wadah.replaceChildren(
    h(
      'section',
      { class: 'card col' },
      h('h1', null, 'Sesi baru'),
      h('div', { class: 'kisi' }, field('Paket soal', pilihPaket), G.hanyaIndividu ? null : field('Mode', mode), fTim, ...pilihan.map((p) => field(p.label, p.el)), cup ? field('Cup', cup) : null, field('Waktu (menit)', durasi), G.tanpaUlang ? null : field('Bila jawaban salah', ulang)),
      h(
        'div',
        { class: 'aksi' },
        btn('Buat sesi', 'utama besar', async () => {
          siapkanSuara();
          const p = paket.find((x) => x.id === pilihPaket.value);
          const d = Math.round(Number(durasi.value));
          if (!(d >= 3 && d <= 120)) return toast('Waktu diisi 3 sampai 120 menit', true);
          try {
            sesi = await Sesi.buat(toko, { judul: p.nama, mode: mode.value, tim: Object.keys(TIM).slice(0, Number(tim.value)), durasi: d, ulang: ulang.value === '1' && !G.tanpaUlang, soal: p.soal, cup: cup?.value, tambahan: Object.fromEntries(pilihan.map((x) => [x.id, x.isi[Number(x.el.value)][0]])) });
          } catch (e) {
            console.error(e);
            throw new Error(pesan(e));
          }
          localStorage.setItem(KUNCI, sesi.kode);
          await ruang();
        }),
      ),
    ),
    ...(demo ? [infoDemo()] : []),
  );
}
const infoDemo = () => h('section', { class: 'card col' }, h('h2', null, 'Mode Demo'), h('p', null, 'Semua berjalan di tablet ini saja, tanpa internet. Siswa bisa dicoba di tab lain browser ini, dan kelasnya bisa diisi siswa simulasi. Untuk bermain dari HP masing-masing, isi pengaturan Firebase dulu (lihat docs/EKSPEDISI-PULAU.md).'));

// ================= ruang =================
async function ruang() {
  const wadah = akar;
  const s = sesi;
  const [soal, awal] = await Promise.all([toko.baca(`${s.akar}/soal`), s.meta()]);
  if (!wadah.isConnected) return; // guru sudah pindah halaman
  if (!awal || !soal) {
    if (!idUjian) localStorage.removeItem(KUNCI);
    sesi = null;
    return halaman();
  }
  let meta = awal;
  let hadir = {};
  let pos = {};
  const rupa = {}; // karakter pilihan siswa, tetap diingat untuk podium walau HP-nya sudah ditutup
  let papan = awal.mode === 'kelompok' ? 'kelompok' : 'individu';
  const misi = G.letakMisi(soal);
  const alamat = `${location.origin}${import.meta.env.BASE_URL}${ujian?.kodePribadi ? '' : `?${demo ? 'demo&' : ''}kode=${s.kode}`}`;
  const simpanan = h('span', { class: 'chip', id: 'simpanan', role: 'status', hidden: true });
  const qr = h('canvas', { class: 'qr', 'aria-label': 'Kode QR untuk masuk' });
  void QRCode.toCanvas(qr, alamat, { width: 176, margin: 1, color: { dark: '#172b4a' } });
  const jam = h('div', { class: 'jam', id: 'jam' }, '--:--');
  const status = h('span', { class: 'chip biru', id: 'status' });
  const aksi = h('div', { class: 'aksi' });
  const jumlah = h('p', { class: 'muted', role: 'status', id: 'jumlah' });
  const daftar = h('ol', { class: 'peringkat', id: 'peringkat' });
  const saklar = h('div', { class: 'tabs', role: 'tablist' }, ...[['individu', 'Individu'], ['kelompok', 'Kelompok']].map(([id, t]) => h('button', { type: 'button', role: 'tab', 'data-tab': id, onclick: () => ((papan = id), gambar()) }, t)));
  saklar.hidden = awal.mode !== 'kelompok';
  const peta = h('canvas', { class: 'peta-guru', width: 720, height: 720, 'aria-label': G.peta.label });
  const analisis = h('div');
  const undang = h('section', { class: 'card undang' }, qr, h('div', { class: 'col' }, ...(ujian?.kodePribadi ? [h('span', null, 'Cara masuk'), h('strong', { style: 'font-size:1.5rem' }, 'Kode pribadi di kartu siswa')] : [h('span', null, 'Kode ruang'), h('strong', { class: 'kode-besar', id: 'kode' }, s.kode)]), demo ? h('p', { class: 'muted' }, 'Mode Demo: buka halaman siswa di tab lain tablet ini.') : h('p', null, 'Siswa memindai QR ini, atau membuka ', h('b', null, `${location.host}${G.alamat}`), ujian?.kodePribadi ? ' lalu mengetik kode di kartunya.' : ' lalu mengetik kodenya.'), h('div', { class: 'aksi' }, h('a', { class: 'btn', href: alamat, target: '_blank', rel: 'noopener' }, 'Buka halaman siswa'), demo ? btn('Tambah 32 siswa simulasi', 'kuning', simulasi) : null)));

  async function simulasi() {
    kelas ??= new G.KelasSimulasi(s);
    await kelas.isi(32, meta);
  }
  const yakin = (judul, isi, label, fn) => {
    const m = modal(h('div', { class: 'card col' }, h('h2', null, judul), h('p', null, isi), h('div', { class: 'kaki-dialog' }, btn('Batal', '', () => m.close()), btn(label, 'merah', async () => (await fn(), m.close())))));
  };
  const aman = (fn) => async () => {
    siapkanSuara();
    try {
      await fn();
    } catch (e) {
      console.error(e);
      throw new Error(pesan(e));
    }
  };
  const tombol = () => {
    const st = meta.status;
    const akhiri = btn('Akhiri sesi', 'merah', () => yakin('Akhiri sesi sekarang?', 'Permainan semua siswa berhenti dan podium ditampilkan.', 'Akhiri', aman(() => wasit.akhiri())));
    aksi.replaceChildren(
      ...(st === 'lobi'
        ? [btn('Mulai permainan', 'utama besar', aman(async () => {
            if (!wasit.baris.length) return toast('Belum ada siswa yang masuk', true);
            await s.mulai(meta);
            suara.mulai();
          })), idUjian ? btn('Hapus ujian', '', () => yakin('Hapus ujian ini?', 'Ruangnya ditutup dan ujian ini dihapus dari Dashboard. Paket soalnya tetap ada.', 'Hapus', hapusSemua)) : btn('Batalkan', '', () => yakin('Batalkan sesi ini?', 'Semua siswa keluar dari ruang.', 'Batalkan', tutupRuang))]
        : st === 'berjalan'
          ? [btn('Jeda', 'kuning besar', aman(() => s.jeda(meta))), akhiri]
          : st === 'jeda'
            ? [btn('Lanjutkan', 'utama besar', aman(() => s.lanjut(meta))), akhiri]
            : idUjian
            ? [btn('Lihat podium', 'kuning besar', () => podium()), h('a', { class: 'btn utama besar', href: hasil(idUjian) }, 'Hasil dan nilai')]
            : [btn('Lihat podium', 'kuning besar', () => podium()), btn('Unduh nilai (CSV)', '', unduhNilai), btn('Sesi baru', 'utama', tutupRuang)]),
    );
  };
  async function tutupRuang() {
    wasit?.henti();
    kelas?.henti();
    s.tutup();
    await s.hapus().catch(() => {});
    localStorage.removeItem(KUNCI);
    [sesi, wasit, kelas] = [null, null, null];
    await halaman();
  }
  async function hapusSemua() {
    penyimpan?.henti();
    await hapusUjian(idUjian);
    await s.hapus().catch(() => {});
    catatRuang(s.kode, true);
    location.href = `${DASHBOARD}#/`;
  }
  const tabelRekap = () => {
    const r = G.rekap(wasit?.baris ?? [], meta);
    return [r.kepala, ...r.isi];
  };
  function unduhNilai() {
    if (G.rekap) return unduhCsv(tabelRekap());
    const tim = meta.mode === 'kelompok' ? Object.fromEntries(urutkanTim(wasit.baris, meta.tim).map((t) => [t.tim, t])) : null;
    const total = Object.values(soal).reduce((n, q) => n + q.poin, 0);
    const nilai = (x) => (tim ? Math.round(((tim[x.tim]?.dasar ?? 0) / Math.max(1, total)) * 100) : x.nilai);
    const b = [['peringkat', 'absen', 'nama', 'tim', tim ? 'sumbangan_poin' : 'skor', ...(tim ? ['skor_tim'] : []), tim ? 'nilai_tim_0_100' : 'nilai_0_100', 'benar', 'selesai', 'jumlah_soal'], ...wasit.baris.map((x) => [x.peringkat, x.absen, /^[=+\-@]/.test(x.nama) ? `'${x.nama}` : x.nama, x.tim ? TIM[x.tim].nama : '', x.skor, ...(tim ? [tim[x.tim]?.skor ?? 0] : []), nilai(x), x.benar, x.selesai, meta.jumlah])];
    unduhCsv(b);
  }
  function unduhCsv(b) {
    unduh(`nilai-${AWALAN}-${s.kode}.csv`, `\ufeff${b.map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(',')).join('\r\n')}`, 'text/csv');
  }
  const rekap = G.rekap && h('div', { class: 'gulir' });

  /** Tempat siswa sekarang (misalnya nama planet); untuk tim: tempat para anggotanya. */
  const lencana = (b) => {
    const ada = {};
    for (const u of b.anggota === undefined ? [b.uid] : (wasit?.baris ?? []).filter((x) => x.tim === b.tim).map((x) => x.uid)) {
      const t = hadir[u] && pos[u] && G.tempat(bacaPos(pos[u]), meta);
      if (t) (ada[t.nama] ??= { ...t, n: 0 }).n++;
    }
    return h('span', { class: 'lencana' }, ...Object.values(ada).map((t) => h('i', { style: `--w:${t.warna}` }, b.anggota === undefined ? t.nama : `${t.nama}: ${t.n} siswa`)));
  };
  let tempatLama = '';
  const gambar = () => {
    const baris = wasit?.baris ?? [];
    jumlah.textContent = `${baris.length} siswa masuk · ${baris.filter((b) => hadir[b.uid]).length} tersambung${baris.length > MAKS_SISWA ? ` · melebihi ${MAKS_SISWA}` : ''}`;
    saklar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === papan)));
    const isi = papan === 'kelompok' && meta.mode === 'kelompok' ? urutkanTim(baris, meta.tim) : baris;
    daftar.replaceChildren(
      ...isi.map((b) =>
        h(
          'li',
          { class: `${b.selesai && b.peringkat <= 3 ? `atas-${b.peringkat}` : ''}${b.anggota === undefined && !hadir[b.uid] ? ' putus' : ''}`, 'data-uid': b.uid },
          h('span', { class: 'no' }, b.peringkat),
          h('span', { class: 'siapa' }, h('strong', null, b.nama), h('small', null, b.anggota === undefined ? `Absen ${b.absen}${b.tim ? ` · ${TIM[b.tim].nama}` : ''}${b.dilepas ? ' · dilepas, jawabannya disimpan' : hadir[b.uid] ? '' : ' · terputus'}` : `${b.anggota} siswa`), G.tempat ? lencana(b) : null),
          h('span', { class: 'maju' }, h('i', { style: `width:${Math.round((b.selesai / Math.max(1, meta.jumlah)) * 100)}%;background:${b.tim ? TIM[b.tim].warna : '#1568bd'}` }), h('small', null, b.anggota === undefined ? `${b.selesai}/${meta.jumlah}` : `${b.selesai}/${meta.jumlah}`)),
          h('b', { class: 'nilai' }, b.skor, G.satuan && b.nilai !== undefined ? h('small', null, `Nilai ${String(b.nilai).replace('.', ',')}`) : null),
          b.anggota === undefined && meta.status !== 'selesai' ? (b.dilepas ? btn('Hapus', 'kecil', () => yakin(`Hapus ${b.nama}?`, 'Jawaban yang disimpan ikut dihapus.', 'Hapus', () => wasit.hapusTitipan(b.absen))) : btn('Lepas', 'kecil', () => yakin(`Lepas ${b.nama}?`, 'Pakai ini bila siswa ganti HP atau salah nama. Jawabannya disimpan dan dilanjutkan saat ia masuk lagi dengan nama dan nomor absen yang sama.', 'Lepas', () => wasit.lepas(b.uid)))) : h('span'),
        ),
      ),
    );
    if (!isi.length) daftar.replaceChildren(h('li', { class: 'kosong' }, 'Belum ada siswa. Minta mereka memindai QR di atas.'));
    if (rekap) {
      const [kepala, ...isi] = tabelRekap();
      rekap.replaceChildren(isi.length ? h('table', { class: 'rekap', id: 'rekap' }, h('thead', null, h('tr', null, ...kepala.map((t) => h('th', { scope: 'col' }, t)))), h('tbody', null, ...isi.map((r) => h('tr', null, ...r.map((v) => h('td', null, String(v))))))) : h('p', { class: 'muted' }, 'Terisi setelah siswa masuk.'));
    }
    // soal yang paling banyak salah
    const jawab = wasit?.jawab ?? {};
    const st = Object.entries(soal)
      .map(([id, q]) => {
        const x = Object.values(jawab).map((j) => statusMisi(j[id], meta.mode !== 'kelompok' && meta.ulang)).filter((v) => v.selesai);
        return { q, n: x.length, salah: x.filter((v) => !v.benar).length };
      })
      .filter((x) => x.salah)
      .sort((a, b) => b.salah / b.n - a.salah / a.n || b.n - a.n)
      .slice(0, 5);
    analisis.replaceChildren(...(st.length ? st.map((x) => h('div', { class: 'baris' }, h('div', null, h('b', null, `Soal ${x.q.no}`), h('div', { class: 'muted potong' }, x.q.teks)), h('span', { class: 'chip oranye' }, `${x.salah} dari ${x.n} salah`))) : [h('p', { class: 'muted' }, 'Muncul setelah siswa mulai menjawab.')]));
  };
  const detik = () => {
    jam.textContent = menit(sisaWaktu(meta, s.sekarang()));
    G.peta.gambar(peta, Object.entries(pos).filter(([u]) => hadir[u] && wasit?.peserta[u]).map(([u, p]) => ({ ...bacaPos(p), warna: warnaPeserta(wasit.peserta[u], u) })), misi, meta);
  };
  wadah.replaceChildren(
    h('div', { class: 'judul' }, h('div', null, h('h1', null, meta.judul), h('p', null, status, ' ', simpanan, ` ${meta.jumlah} soal · ${meta.mode === 'kelompok' ? 'Kelompok' : 'Individu'}`)), h('div', { class: 'row' }, jam, aksi)),
    undang,
    h('div', { class: 'grid dua-kolom' }, h('section', { class: 'card col' }, h('div', { class: 'row' }, h('h2', { class: 'grow' }, 'Peringkat langsung'), saklar), jumlah, daftar), h('div', { class: 'col' }, h('section', { class: 'card col' }, h('h2', null, G.peta.judul), peta), h('section', { class: 'card col' }, h('h2', null, 'Soal yang paling banyak salah'), analisis))),
    ...(rekap ? [h('section', { class: 'card col' }, h('div', { class: 'row' }, h('h2', { class: 'grow' }, 'Rekap nilai'), btn('Unduh CSV', 'kecil', unduhNilai), btn('Unduh Excel', 'kecil', () => unduhTabel(`nilai-${AWALAN}-${s.kode}.xlsx`, tabelRekap(), 'Rekap nilai'))), rekap, h('p', { class: 'muted' }, G.rekap([], meta).ket))] : []),
  );

  wasit ??= new Wasit(s, soal, gambar, simpananTitipan(`${AWALAN}.guru.titipan`, s.kode), G.aturan);
  layarMenyala();
  wasit.berubah = gambar;
  const kabarSimpan = (k, galat, keadaan) => {
    simpanan.hidden = false;
    simpanan.className = `chip ${{ simpan: 'abu', tersimpan: 'hijau', gagal: 'oranye', login: 'oranye' }[k]}`;
    simpanan.textContent = { simpan: 'Menyimpan nilai…', tersimpan: 'Nilai tersimpan', gagal: 'Nilai belum tersimpan, dicoba lagi', login: 'Login habis. ' }[k];
    if (k === 'login') simpanan.append(h('a', { href: `${DASHBOARD}#/masuk`, target: '_blank', rel: 'noopener' }, 'Masuk lagi di tab baru'));
    simpanan.title = galat ?? '';
    // ruang baru boleh dibersihkan bila yang tersimpan memang hasil akhirnya, bukan kiriman sesaat sebelum selesai
    if (k === 'tersimpan' && keadaan === 'selesai') catatRuang(s.kode, true);
  };
  if (idUjian) {
    penyimpan ??= new Penyimpan(idUjian, soal, wasit, kabarSimpan);
    penyimpan.kabar = kabarSimpan;
  }
  let pertama = true;
  const stop = [
    s.pantau('meta', (m) => {
      if (!m) return;
      const lama = meta.status;
      meta = m;
      status.textContent = { lobi: 'Menunggu siswa', berjalan: 'Sedang bermain', jeda: 'Dijeda', selesai: 'Selesai' }[m.status];
      undang.classList.toggle('ringkas', m.status !== 'lobi');
      undang.hidden = m.status === 'selesai';
      if (pertama || m.status !== lama) tombol();
      if (pertama || m.status !== lama) void penyimpan?.tuntaskan();
      if (!pertama && m.status === 'selesai' && lama !== 'selesai') void podium();
      pertama = false;
      gambar();
    }),
    s.pantau('hadir', (v) => ((hadir = v ?? {}), gambar())),
    s.pantau('pos', (v) => {
      pos = v ?? {};
      for (const [u, p] of Object.entries(pos)) rupa[u] = bacaPos(p).karakter ?? rupa[u];
      if (!G.tempat) return;
      const kini = JSON.stringify(Object.entries(pos).map(([u, p]) => [u, G.tempat(bacaPos(p), meta)?.nama]).sort());
      if (kini !== tempatLama) (tempatLama = kini), gambar();
    }),
  ];
  const timer = setInterval(detik, 500);
  lepasHalaman = () => {
    clearInterval(timer);
    stop.forEach((f) => f());
    if (wasit) wasit.berubah = () => {};
  };
  // siswa simulasi dilanjutkan bila halaman termuat ulang
  if (demo && !kelas && meta.status !== 'selesai' && Object.keys((await toko.baca(`${s.akar}/peserta`)) ?? {}).some((u) => u.startsWith('bot-'))) {
    kelas = new G.KelasSimulasi(s);
    await kelas.lanjut();
  }
  detik();
  gambar();

  // ================= podium =================
  async function podium() {
    if (document.querySelector('.podium-layar')) return;
    const kanvas = h('canvas');
    const teks = h('div', { class: 'podium-teks' }, h('h1', null, G.juara));
    let berhenti = () => {};
    const layar = h('div', { class: 'podium-layar' }, h('div', { class: 'podium-3d' }, kanvas), teks);
    document.body.append(layar);
    document.documentElement.requestFullscreen?.().catch(() => {});
    let lihat = papan;
    let susun = () => {};
    const isi = () => {
      const data = lihat === 'kelompok' ? urutkanTim(wasit.baris, meta.tim) : wasit.baris;
      susun();
      teks.replaceChildren(
        h('h1', null, G.juara),
        h('div', { class: 'podium-juara' }, ...data.filter((b) => b.selesai).slice(0, 3).map((b, i) => h('div', { class: `pj p${i + 1}` }, h('span', null, `Juara ${i + 1}`), h('b', null, b.nama), h('span', null, `${b.skor} ${G.satuan ?? 'poin'}`), lihat === 'kelompok' ? h('small', null, wasit.baris.filter((o) => o.tim === b.tim).map((o) => o.nama.split(' ')[0]).join(', ')) : null))),
        h('div', { class: 'aksi' }, meta.mode === 'kelompok' ? btn(lihat === 'kelompok' ? 'Lihat individu' : 'Lihat tim', '', () => ((lihat = lihat === 'kelompok' ? 'individu' : 'kelompok'), isi())) : null, btn('Tutup', 'kuning', () => (berhenti(), layar.remove(), document.fullscreenElement && document.exitFullscreen()))),
      );
    };
    isi();
    suara.juara();
    konfeti(layar, 12);
    try {
      const p = await G.podium(kanvas, meta);
      susun = () => p.susun(wasit.baris.map((b) => ({ ...b, warna: warnaPeserta(b, b.uid), karakter: (G.rupa ?? karakterPeserta)(b, rupa[b.uid]) })), lihat === 'kelompok' && meta.tim);
      susun();
      berhenti = p.berhenti;
      if (!layar.isConnected) berhenti();
    } catch (e) {
      console.error(e); // tanpa 3D, nama juara tetap tampil
    }
  }
}

const LANGKAH = [
  'Isi soal di Bank Soal dan daftar siswa di Peserta, lewat Dashboard.',
  (G) => `Di menu Ujian tekan Buat ujian, pilih game ${G.nama}${G.hanyaIndividu ? '' : ', lalu individu atau kelompok'}.`,
  'Siswa memindai QR atau membuka alamatnya, lalu mengetik kode.',
  'Tekan Mulai permainan. Jeda dan Akhiri sesi ada di kanan atas.',
  'Jangan tutup halaman ini selama bermain: tablet guru yang menghitung peringkat dan menghentikan waktu. Nilainya otomatis masuk ke Hasil di Dashboard.',
];
const LANGKAH_TABLET = [
  'Buka Paket soal, lalu unggah berkas soalmu (Excel, CSV, JSON, atau Word).',
  'Di Permainan, pilih paket, mode, dan waktunya, lalu tekan Buat sesi.',
  'Siswa memindai QR atau mengetik kode ruang, lalu mengisi nama dan nomor absen.',
  'Tekan Mulai permainan. Jeda dan Akhiri sesi ada di kanan atas.',
  'Jangan tutup halaman ini selama bermain: tablet guru yang menghitung peringkat dan menghentikan waktu.',
];
function caraMain() {
  akar.replaceChildren(
    h(
      'section',
      { class: 'card col' },
      h('h1', null, 'Cara main'),
      h('ol', { class: 'langkah' }, ...(demo || mandiri ? LANGKAH_TABLET : LANGKAH).map((t) => h('li', null, typeof t === 'function' ? t(G) : t))),
      ...(G.teks.cara ? [h('h2', null, 'Alur permainan'), h('p', null, G.teks.cara)] : []),
      h('h2', null, 'Penilaian'),
      G.teks.penilaian ? h('p', null, G.teks.penilaian) : h('p', null, `Benar di percobaan pertama mendapat poin penuh, percobaan kedua separuh. Tiga jawaban benar beruntun memberi bonus separuh poin soal itu dan ${G.teks.streak}. Skor sama diurutkan dari yang lebih dulu menyelesaikan misi terakhirnya.`),
      h('h2', null, G.hanyaIndividu ? 'Selalu individu' : 'Individu atau kelompok'),
      G.hanyaIndividu ? null : h('p', null, 'Individu: setiap siswa mengerjakan semua soal. Pakai ini untuk ulangan.'),
      h('p', null, G.teks.caraKelompok ?? 'Kelompok: soal yang sudah dijawab seorang anggota selesai untuk seluruh timnya, dan poinnya langsung masuk ke tim. Siswa bebas berpencar. Bila seorang anggota salah, teman setimnya diberi tahu dan boleh membantu dengan kesempatan terakhir, separuh poin. Di akhir, seluruh anggota tim juara naik podium bersama.'),
    ),
    ...(demo ? [infoDemo()] : []),
  );
}

export function mulaiGuru(game) {
  G = game;
  el('nama-game').textContent = G.nama;
  addEventListener('hashchange', halaman);
  void halaman();
}
