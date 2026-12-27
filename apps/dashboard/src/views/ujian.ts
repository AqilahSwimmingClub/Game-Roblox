/** Ujian: seperti di aplikasi CBT, tetapi satu ujian = satu permainan. Alamat siswa, daftar ujian, dan dialog Buat ujian. */
import QRCode from 'qrcode';
import { MISI_MAX, WORLDS, type WorldId } from '@eduverse/shared';
import { h, api, btn, formDialog, field, input, toast } from '../lib.js';
import { me } from '../sesi.js';
import { listSiswa } from './peserta.js';
import { listPaket, paketIds, paketName, type Paket, type PaketKey } from './questions.js';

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
}
export const STATUS: Record<string, string> = { menunggu: 'Belum dimulai', hitung: 'Hitung mundur', berjalan: 'Sedang dimainkan', jeda: 'Dijeda', selesai: 'Selesai' };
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

export async function ujianView(): Promise<HTMLElement> {
  const daftar = h('section', { class: 'card' });
  async function muat() {
    const { items } = await api<{ items: UjianItem[] }>('/sessions');
    daftar.replaceChildren(
      ...(items.length
        ? items.map((u) => {
            const aksi = async (path: string) => {
              await api(`/sessions/${u.id}/${path}`, { method: 'POST', json: {} });
            };
            const ket = [u.subject, u.soal ? `${u.soal} soal` : '', `${u.duration} menit`].filter(Boolean).join(', ');
            return h(
              'div',
              { class: 'baris', 'data-ujian': u.id },
              h(
                'div',
                null,
                h('h2', null, h('a', { href: `#/sesi/${u.id}` }, u.title)),
                h('p', { class: 'samar' }, `${ket}. ${namaKelas(u.class_name)}. ${u.kode_kelas ? `${u.students} dari ${u.peserta} siswa sudah masuk.` : `Kode kelas ${u.code}, ${u.students} siswa masuk.`}${u.pemilik ? ` Milik ${u.pemilik}.` : ''}`),
                h('p', null, h('span', { class: `status ${u.status}` }, STATUS[u.status] ?? u.status)),
              ),
              h(
                'div',
                { class: 'aksi' },
                h('a', { class: 'btn', href: `#/sesi/${u.id}` }, 'Pantau'),
                h('a', { class: 'btn', href: `#/sesi/${u.id}/hasil` }, 'Hasil'),
                u.status === 'menunggu'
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

  return h(
    'main',
    null,
    h('div', { class: 'judul' }, h('h1', null, 'Ujian'), btn('Buat ujian', 'utama', () => buatUjian())),
    h('section', { class: 'card alamat' }, qr, h('div', null, h('h2', null, 'Alamat untuk siswa'), h('strong', null, alamat), h('p', null, 'Siswa dapat memakai Wi-Fi atau paket data apa saja. Pindai QR atau ketik alamatnya di browser, lalu masukkan kode di kartu.'))),
    daftar,
  );
}

const acak = <T,>(list: T[]) => {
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
  const sama = (p: PaketKey) => awal && p.subject === awal.subject && p.grade === awal.grade && p.topic === awal.topic && p.source === awal.source && p.owner === awal.owner;
  const opsi = (p: Paket) => h('option', { value: String(paket.indexOf(p)), selected: !!sama(p) }, `${paketName(p)} (${p.n} soal)${p.ownerName ? ` — ${p.ownerName}` : ''}`);
  const contoh = paket.filter((p) => p.source === 'bawaan');
  const pilih = h('select', { class: 'in', 'data-field': 'paket' }, ...paket.filter((p) => p.source === 'guru').map(opsi), contoh.length ? h('optgroup', { label: 'Soal contoh EDUVERSE' }, ...contoh.map(opsi)) : null);
  const judul = input('judul', { maxlength: 100 });
  const waktu = input('waktu', { type: 'number', min: '3', max: '120', inputmode: 'numeric' });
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
  const atur = () => {
    isiKelas.hidden = kodeKelas.i.checked;
    isiKode.hidden = !kodeKelas.i.checked;
  };
  kodeKelas.i.addEventListener('change', atur);
  const p = () => paket[Number(pilih.value)]!;
  const hitung = () => {
    const n = Math.min(Number(jumlah.value) || p().n, p().n, MISI_MAX);
    info.textContent = `${n} soal = ${n} titik misi untuk setiap siswa.${n < p().n ? ` Diambil acak dari ${p().n} soal.` : ''}`;
  };
  const ganti = () => {
    judul.value = paketName(p()).slice(0, 100);
    waktu.value = String(p().duration);
    jumlah.value = p().n > MISI_MAX ? String(MISI_MAX) : '';
    jumlah.placeholder = `Semua (${p().n} soal)`;
    hitung();
  };
  pilih.addEventListener('change', ganti);
  jumlah.addEventListener('input', hitung);
  ganti();
  atur();

  const dlg = formDialog(
    'Buat ujian',
    [
      field('Paket soal', pilih),
      field('Nama ujian', judul),
      field('Waktu (menit)', waktu),
      isiKelas,
      isiKode,
      h('fieldset', null, h('legend', null, 'Aturan'), kesempatan.el, papan.el),
      h(
        'details',
        null,
        h('summary', null, 'Pengaturan permainan lainnya'),
        h(
          'div',
          { class: 'col', style: 'margin-top:.8rem' },
          h('fieldset', null, h('legend', null, 'Dunia yang terhubung lubang dimensi'), h('div', { class: 'cek-kisi' }, ...dunia.map((x) => x.el))),
          field('Jumlah soal', jumlah, 'Kosongkan bila semua soal dipakai.'),
          h('fieldset', null, h('legend', null, 'Barang virtual'), hadiah.el, tukar.el),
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
      const r = await api<{ id: string }>(`/sessions${pk.owner ? `?pemilik=${pk.owner}` : ''}`, {
        method: 'POST',
        json: {
          title: judul.value.trim() || paketName(pk).slice(0, 100),
          ...(kodeKelas.i.checked ? { className: nama.value.trim(), kodePribadi: false } : { kelas: pilihKelas.filter((x) => x.i.checked).map((x) => x.k) }),
          questionIds: n < ids.length ? acak(ids).slice(0, n) : ids,
          settings: {
            questionMode: 'misi',
            questionSource: pk.source,
            durationMinutes: Math.round(Number(waktu.value)) || pk.duration,
            worlds,
            secondChance: kesempatan.i.checked,
            showLeaderboard: papan.i.checked,
            requireApproval: kodeKelas.i.checked && setujui.i.checked,
            allowGifts: hadiah.i.checked,
            allowTrades: tukar.i.checked,
          },
        },
      });
      location.hash = `#/sesi/${r.id}`;
    },
    '40rem',
  );
}
