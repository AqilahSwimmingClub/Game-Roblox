/** Ujian: seperti di aplikasi CBT, tetapi satu ujian = satu permainan (EDUVERSE, Ekspedisi Pulau, Jelajah Tata Surya, Djawas Racing, atau Djawas City Explorer). Tugas Refleksi (PR) punya daftarnya sendiri. Alamat siswa, daftar ujian, dan dialog Buat ujian. */
import QRCode from 'qrcode';
import { CUPS, ZONA_KOTA, GAME_NAMA, gameOffline, gameTablet, MISI_MAX, WORLDS, type GameId, type WorldId } from '@eduverse/shared';
import { h, api, btn, formDialog, field, input, toast } from '../lib.js';
import { ikon, type NamaIkon } from '../ikon.js';
import { me } from '../sesi.js';
import { listSiswa } from './peserta.js';
import { listPaket, paketIds, paketName, type Paket, type PaketKey } from './questions.js';
import { bagikanTugas, buatTugas, hariJam } from './tugas.js';

interface UjianItem {
  id: string;
  code: string;
  title: string;
  class_name: string;
  subject: string;
  status: string;
  duration: number;
  soal: number | null;
  kode_kelas: string | null;
  peserta: number;
  students: number;
  pemilik: string | null;
  game: GameId;
  mode: string | null;
  tenggat: string | null;
}
export const STATUS: Record<string, string> = { menunggu: 'Belum dimulai', hitung: 'Hitung mundur', berjalan: 'Sedang dimainkan', jeda: 'Dijeda', selesai: 'Selesai' };
/** Halaman Pantau: EDUVERSE di dashboard ini, Tugas Refleksi langsung ke hasilnya, game lain di halamannya sendiri (tablet guru menjadi pengatur permainannya). */
export const linkPantau = (id: string, game?: string) => (gameTablet(game) ? `/${game}/guru.html?ujian=${id}` : gameOffline(game) ? `#/sesi/${id}/hasil` : `#/sesi/${id}`);
export const namaKelas = (k: string) => (/^(kelas|semua)\b/i.test(k) ? k : `Kelas ${k}`);

/** Buka lagi permainan yang sudah diakhiri, dengan waktu tambahan. */
export function bukaLagi(id: string, done: () => Promise<void> | void) {
  const menit = input('menit', { type: 'number', min: '1', max: '120', value: '10', inputmode: 'numeric' });
  formDialog('Buka lagi permainan', [h('p', null, 'Nilai dan misi yang sudah selesai tetap ada. Siswa masuk lagi dengan kodenya dan melanjutkan sisanya.'), field('Waktu tambahan (menit)', menit)], 'Buka lagi', async () => {
    await api(`/sessions/${id}/reopen`, { method: 'POST', json: { minutes: Number(menit.value) } });
    toast('Permainan dibuka lagi');
    await done();
  });
}

const KELOMPOK: [string, string, NamaIkon, (s: string) => boolean][] = [
  ['semua', 'Semua', 'semua', () => true],
  ['menunggu', 'Belum dimulai', 'menunggu', (s) => s === 'menunggu'],
  ['main', 'Dimainkan', 'main', (s) => s === 'hitung' || s === 'berjalan' || s === 'jeda'],
  ['selesai', 'Selesai', 'selesai', (s) => s === 'selesai'],
];
let saring = 'semua';
const GAME: { id: GameId; ket: string; href: string }[] = [
  { id: 'eduverse', ket: 'Empat dunia: kota, hutan, laut, angkasa', href: '/eduverse' },
  { id: 'ekspedisi', ket: 'Berburu artefak, sendiri atau bertim', href: '/ekspedisi/' },
  { id: 'tata-surya', ket: 'Terbang ke empat planet, sendiri atau bertim', href: '/tata-surya/' },
  { id: 'racing', ket: 'Balapan kart 3D, sendiri atau mode Cup bertim', href: '/racing/' },
  { id: 'city', ket: 'Kota terbuka: motor, mobil, kapal, helikopter, jetpack', href: '/city/' },
];
const gambar = (nama: string) => `${import.meta.env.BASE_URL}tampilan/${nama}.webp`;

export async function ujianView(): Promise<HTMLElement> {
  const daftar = h('section', { class: 'card' });
  const pilah = h('div', { class: 'pilah', role: 'group', 'aria-label': 'Saring ujian' });
  const jumlahTugas = h('small');
  const jumlahGame = new Map(GAME.map((g) => [g.id, h('small')]));
  const jumlah = { ujian: h('dd', null, '…'), siswa: h('dd', null, '…'), soal: h('dd', null, '…') };
  const daftarTugas = h('div');
  async function muat() {
    const { items: isi } = await api<{ items: UjianItem[] }>('/sessions');
    const semua = isi.filter((u) => !gameOffline(u.game));
    const tugas = isi.filter((u) => gameOffline(u.game));
    daftarTugas.replaceChildren(
      ...(tugas.length
        ? tugas.map((u) => {
            const telat = u.status !== 'selesai' && !!u.tenggat && new Date(u.tenggat).getTime() < Date.now();
            return h(
              'div',
              { class: 'baris berujian', 'data-tugas': u.id },
              h('img', { class: 'cuplik', src: gambar('refleksi'), alt: '', width: 480, height: 270 }),
              h(
                'div',
                null,
                h('h2', null, h('a', { href: `#/sesi/${u.id}/hasil` }, u.title)),
                h('p', { class: 'samar' }, `${u.subject ? `${u.subject}, ` : ''}${u.soal ?? 0} soal. ${namaKelas(u.class_name)}. ${u.students} dari ${u.peserta} siswa sudah mengumpulkan.${u.pemilik ? ` Milik ${u.pemilik}.` : ''}`),
                h('p', null, h('span', { class: `status ${u.status === 'selesai' ? 'selesai' : 'berjalan'}` }, u.status === 'selesai' ? 'Ditutup' : telat ? 'Lewat batas waktu, masih dibuka' : 'Dibuka'), u.tenggat ? h('span', { class: 'samar' }, ` Batas ${hariJam(u.tenggat)}`) : null),
              ),
              h('div', { class: 'aksi' }, u.status === 'selesai' ? null : btn('Bagikan', '', () => bagikanTugas({ id: u.id, judul: u.title, kelas: u.class_name, kode: u.code, tenggat: u.tenggat })), h('a', { class: 'btn utama', href: `#/sesi/${u.id}/hasil` }, 'Lihat hasil')),
            );
          })
        : [h('p', { style: 'margin:0' }, 'Belum ada tugas. Tekan Buat tugas untuk memberi PR yang dimainkan di rumah tanpa internet.')]),
    );
    jumlah.ujian.textContent = String(semua.length);
    jumlahTugas.textContent = `${tugas.length} tugas`;
    for (const [g, el] of jumlahGame) el.textContent = `${semua.filter((u) => u.game === g).length} ujian`;
    const items = semua.filter((u) => KELOMPOK.find(([k]) => k === saring)![3](u.status));
    pilah.hidden = !semua.length;
    pilah.replaceChildren(
      ...KELOMPOK.map(([k, nama, gbr, uji]) =>
        h('button', { type: 'button', 'aria-pressed': String(k === saring), onclick: () => ((saring = k), void muat().catch((e: Error) => toast(e.message, true))) }, ikon(gbr), nama, h('small', null, String(semua.filter((u) => uji(u.status)).length))),
      ),
    );
    daftar.replaceChildren(
      ...(items.length
        ? items.map((u) => {
            const aksi = async (path: string) => {
              await api(`/sessions/${u.id}/${path}`, { method: 'POST', json: {} });
            };
            const tablet = gameTablet(u.game);
            const ket = [u.subject, u.soal ? `${u.soal} soal` : '', `${u.duration} menit`].filter(Boolean).join(', ');
            return h(
              'div',
              { class: 'baris berujian', 'data-ujian': u.id },
              h('img', { class: 'cuplik', src: gambar(u.game), alt: '', width: 480, height: 270 }),
              h(
                'div',
                null,
                h('h2', null, h('a', { href: linkPantau(u.id, u.game) }, u.title)),
                h('p', { class: 'samar' }, `${ket}. ${namaKelas(u.class_name)}. ${u.kode_kelas ? `${u.students} dari ${u.peserta} siswa sudah masuk.` : `Kode kelas ${u.code}, ${u.students} siswa masuk.`}${u.pemilik ? ` Milik ${u.pemilik}.` : ''}`),
                h('p', null, h('span', { class: 'game-tag' }, `${GAME_NAMA[u.game]}${tablet ? (u.mode === 'kelompok' ? ', kelompok' : ', individu') : ''}`), h('span', { class: `status ${u.status}` }, STATUS[u.status] ?? u.status)),
              ),
              h(
                'div',
                { class: 'aksi' },
                h('a', { class: tablet && u.status !== 'selesai' ? 'btn utama' : 'btn', href: linkPantau(u.id, u.game) }, 'Pantau'),
                h('a', { class: 'btn', href: `#/sesi/${u.id}/hasil` }, 'Hasil'),
                tablet
                  ? null
                  : u.status === 'menunggu'
                  ? btn('Mulai permainan', 'utama', async () => {
                      await aksi('start');
                      location.hash = `#/sesi/${u.id}`;
                    })
                  : u.status === 'selesai'
                    ? btn('Buka lagi', '', () => bukaLagi(u.id, muat))
                    : btn('Akhiri permainan', 'merah', async () => {
                        if (!confirm(`Akhiri "${u.title}" sekarang? Siswa yang masih bermain langsung dihentikan. Jawaban yang sudah masuk tetap dinilai.`)) return;
                        await aksi('end');
                        await muat();
                      }),
              ),
            );
          })
        : semua.length
          ? [h('p', { style: 'margin:0' }, 'Tidak ada ujian di kelompok ini.')]
          : [h('p', { style: 'margin:0' }, 'Belum ada ujian. Isi ', h('a', { href: '#/peserta' }, 'Peserta'), ' dan ', h('a', { href: '#/soal' }, 'Bank Soal'), ', lalu tekan Buat ujian.')]),
    );
  }
  await muat();
  const alamat = window.location.origin;
  const qr = h('canvas', { 'aria-label': `QR alamat ${alamat}`, role: 'img' });
  void QRCode.toCanvas(qr, alamat, { width: 200, margin: 1, color: { dark: '#0b1a30', light: '#FFFFFF' } }).catch(() => undefined);

  // datang dari tombol "Buat ujian" di Bank Soal
  const titip = sessionStorage.getItem('eduverse.paket');
  sessionStorage.removeItem('eduverse.paket');
  if (titip) queueMicrotask(() => void buatUjian(JSON.parse(titip) as PaketKey).catch((e: Error) => toast(e.message, true)));

  // angka ringkas menyusul; daftar ujian tidak menunggunya
  void listSiswa().then((s) => (jumlah.siswa.textContent = String(s.length)), () => (jumlah.siswa.textContent = '-'));
  void listPaket().then((p) => (jumlah.soal.textContent = String(p.reduce((a, x) => a + x.n, 0))), () => (jumlah.soal.textContent = '-'));
  const buat = btn('Buat ujian', 'besar', () => buatUjian());
  buat.append(ikon('main'));

  return h(
    'main',
    { class: 'beranda' },
    h('section', { class: 'spanduk' }, h('div', null, h('p', null, 'Djawas EduPlay'), h('h2', null, 'Bermain sambil Belajar'), h('div', { class: 'aksi' }, buat, btn('Buat tugas rumah', 'besar', () => buatTugas(muat)))), h('img', { src: gambar('tokoh'), alt: '', width: 964, height: 721 })),
    h(
      'section',
      { class: 'para-game' },
      h('h2', null, 'Game'),
      h('div', null, ...GAME.map((g) => h('a', { class: 'kartu-game', href: g.href }, h('img', { src: gambar(g.id), alt: '', width: 480, height: 270 }), h('span', null, h('strong', null, GAME_NAMA[g.id]), h('span', null, g.ket), jumlahGame.get(g.id)!))), h('a', { class: 'kartu-game', href: '/refleksi/?contoh' }, h('img', { src: gambar('refleksi'), alt: '', width: 480, height: 270 }), h('span', null, h('strong', null, 'Game Offline'), h('span', null, 'Tiga game untuk PR dan refleksi di rumah, tanpa internet'), jumlahTugas))),
    ),
    h(
      'section',
      { class: 'semua-ujian' },
      h('h1', null, 'Ujian'),
      pilah,
      daftar,
      h('div', { class: 'judul', id: 'tugas' }, h('div', null, h('h1', null, 'Tugas Refleksi'), h('p', null, 'PR dengan Game Offline. Nilainya terpisah dari nilai ujian.')), h('div', { class: 'aksi' }, btn('Buat tugas', 'utama', () => buatTugas(muat)))),
      h('section', { class: 'card' }, daftarTugas),
    ),
    h(
      'section',
      { class: 'card alamat' },
      qr,
      h('div', null, h('h2', null, 'Alamat untuk siswa'), h('strong', null, alamat), h('p', null, 'Siswa dapat memakai Wi-Fi atau paket data apa saja. Pindai QR atau ketik alamatnya di browser, lalu masukkan kode di kartu.')),
      h('dl', null, ...([['Ujian', jumlah.ujian], ['Siswa', jumlah.siswa], ['Soal', jumlah.soal]] as const).map(([k, v]) => h('div', null, h('dt', null, k), v))),
      btn('Salin alamat', 'utama', async () => {
        await navigator.clipboard.writeText(alamat).catch(() => Promise.reject(new Error('Tidak bisa menyalin otomatis. Tekan lama alamatnya, lalu pilih Salin.')));
        toast('Alamat disalin');
      }),
    ),
  );
}

export const acak = <T,>(list: T[]) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};

async function buatUjian(awal?: PaketKey) {
  const [semua, siswa] = await Promise.all([listPaket(), listSiswa()]);
  const paket = semua.filter((p) => p.n > 0);
  if (!paket.length) {
    toast('Bank Soal masih kosong. Buat paket soal dulu.', true);
    location.hash = '#/soal';
    return;
  }
  const sama = (p: PaketKey) => awal && p.subject === awal.subject && p.grade === awal.grade && p.topic === awal.topic && p.owner === awal.owner;
  const opsi = (p: Paket) => h('option', { value: String(paket.indexOf(p)), selected: !!sama(p) }, `${paketName(p)} (${p.n} soal)${p.ownerName ? ` — ${p.ownerName}` : ''}`);
  const pilih = h('select', { class: 'in', 'data-field': 'paket' }, ...paket.map(opsi));
  const game = h('select', { class: 'in', 'data-field': 'game' }, h('option', { value: 'eduverse' }, 'EDUVERSE (jelajah dunia, main sendiri-sendiri)'), h('option', { value: 'ekspedisi' }, 'Ekspedisi Pulau (individu atau kelompok)'), h('option', { value: 'tata-surya' }, 'Jelajah Tata Surya (individu atau kelompok)'), h('option', { value: 'racing' }, 'Djawas Racing (individu atau mode Cup bertim)'), h('option', { value: 'city' }, 'Djawas City Explorer (kota terbuka, selalu individu)'));
  const cup = h('select', { class: 'in', 'data-field': 'cup' }, ...CUPS.map((c) => h('option', { value: c.id }, `${c.nama} (4 arena)`)));
  const zona = h('select', { class: 'in', 'data-field': 'zona' }, ...ZONA_KOTA.map((z) => h('option', { value: z.id }, z.nama)));
  const bebas = h('select', { class: 'in', 'data-field': 'bebas' }, h('option', { value: '1' }, 'Boleh jelajah bebas (nilai terkunci)'), h('option', { value: '0' }, 'Langsung selesai'));
  const mode = h('select', { class: 'in', 'data-field': 'mode' }, h('option', { value: 'individu' }, 'Individu, untuk ulangan'), h('option', { value: 'kelompok' }, 'Kelompok, untuk refleksi bersama'));
  const tim = h('select', { class: 'in', 'data-field': 'tim' }, ...[2, 3, 4].map((n) => h('option', { value: String(n), selected: n === 4 }, `${n} tim`)));
  const penilaian = h('select', { class: 'in', 'data-field': 'penilaian' }, h('option', { value: 'penuh' }, 'Harus benar semua untuk mendapat nilai'), h('option', { value: 'sebagian' }, 'Nilai sebagian sesuai jumlah yang benar'));
  const judul = input('judul', { maxlength: 100 });
  const waktu = input('waktu', { type: 'number', min: '1', max: '120', inputmode: 'numeric' });
  const jumlah = input('jumlah', { type: 'number', min: '1', max: String(MISI_MAX), inputmode: 'numeric' });
  const cek = (name: string, label: string, on: boolean) => {
    const i = h('input', { type: 'checkbox', checked: on, 'data-field': name });
    return { i, el: h('label', { class: 'check' }, i, label) };
  };
  const kelas = [...new Set(siswa.map((s) => s.className))].map((k) => ({ k, n: siswa.filter((s) => s.className === k).length }));
  const pilihKelas = kelas.map(({ k, n }) => ({ k, n, ...cek(`kelas-${k}`, `${k} (${n} siswa)`, kelas.length === 1) }));
  const kodeKelas = cek('kode-kelas', 'Siswa masuk dengan satu kode kelas, tanpa kode di kartu', !kelas.length);
  const nama = input('kelas', { maxlength: 40, placeholder: 'mis. 5B', value: me().classes.length === 1 ? me().classes[0] : '' });
  const setujui = cek('setujui', 'Guru menyetujui identitas siswa sebelum bermain', true);
  const acakSoal = cek('acakSoal', 'Acak urutan soal', true);
  const acakOpsi = cek('acakOpsi', 'Acak urutan pilihan jawaban', true);
  const tampilNilai = cek('tampilNilai', 'Tampilkan nilai kepada siswa setelah selesai', true);
  const kunci = cek('kunci', 'Kunci ujian bila siswa keluar dari halaman', true);
  const kesempatan = cek('kesempatan', 'Kesempatan kedua bila jawaban belum tepat (nilainya setengah)', true);
  const papan = cek('papan', 'Tampilkan papan skor kepada siswa selama bermain', true);
  const dunia = WORLDS.filter((w) => w.tersedia).map((w) => ({ id: w.id, ...cek(`dunia-${w.id}`, w.nama, true) }));
  const hadiah = cek('hadiah', 'Siswa boleh memberi barang ke teman', true);
  const tukar = cek('tukar', 'Siswa boleh bertukar barang', true);
  const info = h('p', { class: 'samar', role: 'status' });

  const isiKelas = h('fieldset', null, h('legend', null, 'Kelas peserta'), h('div', { class: 'cek-kisi' }, ...pilihKelas.map((x) => x.el)), h('p', { class: 'samar' }, 'Kosongkan bila semua kelas ikut. Siswa langsung masuk dengan kode di kartunya.'));
  const isiKode = h(
    'fieldset',
    null,
    h('legend', null, 'Kelas peserta'),
    kelas.length ? null : h('p', { class: 'samar' }, 'Menu ', h('a', { href: '#/peserta', onclick: () => dlg.close() }, 'Peserta'), ' masih kosong, jadi siswa masuk dengan satu kode kelas lalu mengetik nomor absen dan namanya.'),
    field('Nama kelas', nama),
    setujui.el,
  );
  const tablet = () => gameTablet(game.value);
  const isiMode = h('div', { class: 'kisi' }, field('Cara bermain', mode), field('Jumlah tim', tim), field('Cup', cup), field('Zona mulai', zona), field('Setelah semua misi selesai', bebas));
  const khusus = h('div', null, acakSoal.el, acakOpsi.el, tampilNilai.el, kunci.el, h('p', { class: 'samar' }, 'Siswa yang membuka tab atau aplikasi lain terkunci sampai Anda menekan Buka kunci di Pantau.'));
  const ketMode = h('p', { class: 'samar' });
  const isiPenilaian = field('Penilaian soal PG kompleks dan Benar/Salah', penilaian);
  const atur = () => {
    const balapan = game.value === 'racing';
    const kota = game.value === 'city';
    if (kota) mode.value = 'individu';
    mode.parentElement!.hidden = kota;
    zona.parentElement!.hidden = bebas.parentElement!.hidden = !kota;
    cup.parentElement!.hidden = !balapan;
    // nilai balapan selalu jumlah benar ÷ jumlah soal; nilai kota selalu benar 100%, salah 50%
    isiPenilaian.hidden = kesempatan.el.hidden = isiAturan.hidden = balapan || kota;
    mode.options[1]!.textContent = balapan ? 'Mode Cup (kelompok), poin anggota dijumlahkan' : 'Kelompok, untuk refleksi bersama';
    isiMode.hidden = !tablet();
    ketMode.hidden = !tablet();
    ketMode.textContent = kota ? 'Satu soal menjadi satu misi. Benar mendapat 100% bobot soal, salah 50%, belum dijawab 0. Uang Kota hanya untuk toko dan podium. Soal isian dan menjodohkan dilewati.' : balapan ? `${mode.value === 'kelompok' ? 'Setiap siswa balapan di HP-nya sendiri; semua poinnya masuk ke tim. Tidak masuk Arsip Nilai.' : 'Nilai ujian = jumlah benar ÷ jumlah soal × 100. Kecepatan balapan hanya menentukan Poin Game dan podium.'} Soal isian dan menjodohkan dilewati.` : mode.value === 'kelompok' ? 'Jawaban setiap anggota menjadi nilai timnya. Nilai kelompok tampil di Hasil, tetapi tidak masuk Arsip Nilai.' : 'Setiap siswa mengerjakan semua soal sendiri. Soal isian dan menjodohkan dilewati.';
    tim.parentElement!.hidden = mode.value !== 'kelompok';
    khusus.hidden = papan.el.hidden = isiDunia.hidden = isiBarang.hidden = setujui.el.hidden = tablet();
    isiKelas.hidden = kodeKelas.i.checked;
    isiKode.hidden = !kodeKelas.i.checked;
  };
  kodeKelas.i.addEventListener('change', atur);
  const isiDunia = h('fieldset', null, h('legend', null, 'Dunia yang terhubung lubang dimensi'), h('div', { class: 'cek-kisi' }, ...dunia.map((x) => x.el)));
  const isiBarang = h('fieldset', null, h('legend', null, 'Barang virtual'), hadiah.el, tukar.el);
  const isiAturan = h('fieldset', null, h('legend', null, 'Aturan'), khusus, kesempatan.el, papan.el);
  const p = () => paket[Number(pilih.value)]!;
  const hitung = () => {
    const n = Math.min(Number(jumlah.value) || p().n, p().n, MISI_MAX);
    info.textContent = `${game.value === 'racing' ? `${n} soal untuk setiap siswa, muncul dari kotak di lintasan.` : game.value === 'city' ? `${n} soal terdeteksi = ${n} misi untuk setiap siswa.` : `${n} soal = ${n} titik misi untuk setiap ${tablet() && mode.value === 'kelompok' ? 'tim' : 'siswa'}.`}${n < p().n ? ` Diambil acak dari ${p().n} soal.` : ''}`;
  };
  const ganti = () => {
    judul.value = paketName(p()).slice(0, 100);
    waktu.value = String(p().duration);
    jumlah.value = p().n > MISI_MAX ? String(MISI_MAX) : '';
    jumlah.placeholder = `Semua (${p().n} soal)`;
    hitung();
  };
  for (const x of [game, mode])
    x.addEventListener('change', () => {
      atur();
      hitung();
    });
  pilih.addEventListener('change', ganti);
  jumlah.addEventListener('input', hitung);
  ganti();
  atur();

  const dlg = formDialog(
    'Buat ujian',
    [
      field('Paket soal', pilih),
      field('Game', game),
      isiMode,
      ketMode,
      h('div', { class: 'kisi' }, field('Nama ujian', judul), field('Waktu (menit)', waktu)),
      isiKelas,
      isiKode,
      isiAturan,
      isiPenilaian,
      h(
        'details',
        null,
        h('summary', null, 'Pengaturan permainan lainnya'),
        h(
          'div',
          { class: 'col', style: 'margin-top:.8rem' },
          isiDunia,
          field('Jumlah soal', jumlah, 'Kosongkan bila semua soal dipakai.'),
          isiBarang,
          kelas.length ? kodeKelas.el : null,
        ),
      ),
      info,
    ],
    'Buat ujian',
    async () => {
      const worlds = dunia.filter((x) => x.i.checked).map((x) => x.id as WorldId);
      if (!worlds.length) throw new Error('Pilih minimal satu dunia.');
      if (kodeKelas.i.checked && !nama.value.trim()) throw new Error('Isi nama kelas.');
      const pk = p();
      const ids = await paketIds(pk);
      const n = Math.min(Number(jumlah.value) || ids.length, MISI_MAX);
      const r = await api<{ id: string; dilewati?: number }>(`/sessions${pk.owner ? `?pemilik=${pk.owner}` : ''}`, {
        method: 'POST',
        json: {
          title: judul.value.trim() || paketName(pk).slice(0, 100),
          ...(kodeKelas.i.checked ? { className: nama.value.trim(), kodePribadi: false } : { kelas: pilihKelas.filter((x) => x.i.checked).map((x) => x.k) }),
          questionIds: n < ids.length ? acak(ids).slice(0, n) : ids,
          settings: {
            questionMode: 'misi',
            game: game.value,
            ...(tablet() ? { mode: mode.value, tim: Number(tim.value), ...(game.value === 'racing' ? { cup: cup.value } : {}), ...(game.value === 'city' ? { zona: zona.value, bebas: bebas.value === '1' } : {}) } : { acakSoal: acakSoal.i.checked, acakOpsi: acakOpsi.i.checked, tampilNilai: tampilNilai.i.checked, kunciKeluar: kunci.i.checked }),
            penilaian: penilaian.value,
            durationMinutes: Math.round(Number(waktu.value)) || pk.duration,
            worlds,
            secondChance: kesempatan.i.checked,
            showLeaderboard: papan.i.checked,
            requireApproval: !tablet() && kodeKelas.i.checked && setujui.i.checked,
            allowGifts: hadiah.i.checked,
            allowTrades: tukar.i.checked,
          },
        },
      });
      saring = 'semua';
      if (r.dilewati) alert(`${r.dilewati} soal isian atau menjodohkan dilewati, karena ${GAME_NAMA[game.value as GameId]} memakai pilihan.`);
      location.href = linkPantau(r.id, game.value);
    },
    '40rem',
  );
}
