/** Halaman Soal: daftar paket, unggah/tempel/AI/Bank Soal seperti aplikasi CBT, pratinjau, dan pengaturan zona & poin. */
import { SUBJECTS, aiPrompt } from '@eduverse/shared';
import { api, btn, field, getToken, modal, toast } from '../../../dashboard/src/lib.ts';
import { NAMA_ZONA, ZONA } from '../aturan.js';
import { SOAL_CONTOH } from '../soal/contoh.js';
import { GalatImpor, bacaBerkas, bacaTeks, keCsv, keJson, keTabel, pasangGambar, periksaJumlah, perkecil } from '../soal/impor.js';
import { HURUF, bacaKunci, h, rich, richInline } from '../ui.js';
import { daftarPaket, hapusPaket, simpanPaket } from './simpanan.js';

const TIPE = { pg: 'Pilihan ganda', pgk: 'PG kompleks', bs: 'Benar/Salah' };
export function unduh(nama, isi, jenis = 'text/plain') {
  const a = h('a', { href: URL.createObjectURL(new Blob([isi], { type: jenis })), download: nama });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export const unduhExcel = (nama, soal) => unduhTabel(nama, keTabel(soal), 'Soal');
export async function unduhTabel(nama, tabel, lembar) {
  const X = await import('../../../dashboard/src/vendor/xlsx.js');
  const b = X.utils.book_new();
  X.utils.book_append_sheet(b, X.utils.aoa_to_sheet(tabel), lembar);
  X.writeFile(b, nama);
}
export const namaBerkas = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'paket-soal';

// ================= daftar paket =================
export async function halamanSoal(akar, { mainkan, contoh = { nama: 'Contoh: Alam & Hitungan', soal: SOAL_CONTOH }, ket = 'Satu soal menjadi satu titik misi di pulau.' }) {
  const paket = await daftarPaket();
  const segar = () => halamanSoal(akar, { mainkan, contoh, ket });
  akar.replaceChildren(
    h('div', { class: 'judul' }, h('div', null, h('h1', null, 'Paket soal'), h('p', null, ket)), h('div', { class: 'aksi' }, btn('Tambah paket soal', 'utama', () => unggah(akar, segar)))),
    h(
      'section',
      { class: 'card' },
      paket.length
        ? h('div', null, ...paket.map((p) => h('div', { class: 'baris', 'data-paket': p.id }, h('div', null, h('b', null, p.nama), h('div', { class: 'muted' }, `${p.soal.length} soal · ${p.soal.reduce((a, s) => a + s.poin, 0)} poin`)), h('div', { class: 'aksi' }, btn('Mainkan', 'kuning', () => mainkan(p.id)), btn('Lihat & ubah', '', () => tinjau(akar, p, segar))))))
        : h('div', { class: 'col' }, h('p', null, 'Belum ada paket soal. Unggah berkas yang biasa kamu pakai di aplikasi CBT, atau mulai dengan soal contoh.'), h('div', { class: 'aksi' }, btn(`Pakai ${contoh.soal.length} soal contoh`, '', async () => (await simpanPaket({ id: crypto.randomUUID(), ...contoh }), segar())))),
    ),
  );
}

// ================= tambah paket =================
function unggah(akar, kembali) {
  const nama = h('input', { class: 'in', maxlength: 80, placeholder: 'mis. IPAS Bab 3: Rantai Makanan', 'data-field': 'nama' });
  const berkas = h('input', { type: 'file', multiple: true, accept: '.csv,.json,.tsv,.xlsx,.xls,.docx,.txt', 'data-field': 'berkas', 'aria-label': 'Pilih berkas soal' });
  const berkasAI = h('input', { type: 'file', accept: '.docx,.txt,.md,.csv,.json,.xlsx', 'aria-label': 'Unggah berkas dari AI' });
  const tempel = h('textarea', { class: 'in', style: 'min-height:180px', 'data-field': 'tempel', placeholder: '1. Hasil dari 12 × 5 adalah ....\nA. 50\nB. 60\nC. 65\nD. 70\nKunci: B\nPembahasan: 12 × 5 = 60' });
  const galat = h('p', { class: 'err', role: 'alert' });
  let tab = 'berkas';

  const lanjut = async (r) => {
    await pasangGambar(r);
    const besar = periksaJumlah(r.hasil.length);
    if (besar) throw new GalatImpor(besar);
    tinjau(akar, { id: crypto.randomUUID(), nama: nama.value.trim() || 'Paket soal', baru: true }, kembali, r);
  };
  const periksa = async (daftar) => {
    galat.textContent = '';
    try {
      if (daftar?.length) {
        if (!nama.value.trim()) nama.value = daftar[0].name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 80);
        await lanjut(await bacaBerkas(daftar));
      } else if (tempel.value.trim()) await lanjut(bacaTeks(tempel.value));
      else throw new GalatImpor(tab === 'berkas' ? 'Pilih berkas soalnya dulu.' : 'Tempel teks soalnya dulu.');
    } catch (e) {
      if (!(e instanceof GalatImpor)) console.error(e);
      galat.textContent = e instanceof GalatImpor ? e.message : 'Berkas tidak bisa dibaca. Coba simpan ulang, atau pakai templat Excel.';
    }
  };
  berkas.addEventListener('change', async () => {
    await periksa([...berkas.files]);
    berkas.value = '';
  });
  berkasAI.addEventListener('change', async () => {
    await periksa([...berkasAI.files]);
    berkasAI.value = '';
  });

  // ---------- AI ----------
  const mapel = h('select', { class: 'in', 'data-field': 'mapel' }, h('option', { value: '' }, 'Pilih…'), ...SUBJECTS.map((s) => h('option', { value: s }, s)));
  const kelas = h('select', { class: 'in', 'data-field': 'kelas' }, h('option', { value: '' }, 'Pilih…'), ...[1, 2, 3, 4, 5, 6].map((k) => h('option', { value: String(k) }, `Kelas ${k}`)));
  const materi = h('input', { class: 'in', maxlength: 300, placeholder: 'mis. rantai makanan', 'data-field': 'materi' });
  const jumlah = h('input', { class: 'in', type: 'number', min: '1', max: '50', value: '20' });
  const mode = h('select', { class: 'in' }, h('option', { value: 'baru' }, 'Buat soal baru'), h('option', { value: 'berkas' }, 'Rapikan soal dari PDF, foto, atau Word saya'));
  const perintah = h('textarea', { class: 'in', readonly: true, style: 'min-height:160px;font-size:13px', 'data-field': 'perintah' });
  const kabar = h('p', { class: 'muted', role: 'status' });
  const tulis = () => (perintah.value = aiPrompt({ mode: mode.value, subject: mapel.value, grade: Number(kelas.value), topic: materi.value.trim(), count: Math.min(50, Math.max(1, Number(jumlah.value) || 20)), mixed: false, images: false, output: 'tempel' }));
  for (const e of [mapel, kelas, materi, jumlah, mode]) e.addEventListener('input', tulis);
  tulis();
  const salin = btn('Salin perintah', 'kuning', async () => {
    const kurang = !mapel.value ? [mapel, 'mata pelajaran'] : !kelas.value ? [kelas, 'kelas'] : mode.value === 'baru' && !materi.value.trim() ? [materi, 'materi'] : null;
    if (kurang) {
      kurang[0].focus();
      return toast(`Isi ${kurang[1]} dahulu`, true);
    }
    tulis();
    if (!nama.value.trim() && materi.value.trim()) nama.value = materi.value.trim().slice(0, 80);
    let ok = true;
    try {
      await navigator.clipboard.writeText(perintah.value);
    } catch {
      perintah.closest('details').open = true;
      perintah.select();
      ok = document.execCommand('copy');
    }
    kabar.textContent = ok ? 'Perintah tersalin. Buka ChatGPT, Gemini, atau AI lain, tempel, lalu kirim.' : 'Belum tersalin. Tekan lama pada teks perintah, lalu pilih Salin.';
  });

  // ---------- Bank Soal EDUVERSE ----------
  const bank = h('div', { class: 'col' });
  const isiBank = async () => {
    if (!getToken()) return bank.replaceChildren(h('p', null, 'Masuk dulu ke Panel Guru EDUVERSE di tablet ini, lalu buka lagi tab ini.'), h('div', null, h('a', { class: 'btn', href: '/guru/', target: '_blank', rel: 'noopener' }, 'Buka Panel Guru')));
    bank.replaceChildren(h('p', { class: 'muted' }, 'Memuat Bank Soal…'));
    try {
      const { items } = await api('/questions/paket');
      bank.replaceChildren(
        ...(items.length
          ? items.map((p) =>
              h(
                'div',
                { class: 'baris' },
                h('div', null, h('b', null, p.topic || `${p.subject} Kelas ${p.grade}`), h('div', { class: 'muted' }, `${p.subject} · Kelas ${p.grade} · ${p.n} soal`)),
                btn('Ambil', 'utama', async () => {
                  const q = new URLSearchParams({ subject: p.subject, grade: String(p.grade), topic: p.topic, source: p.source, urut: 'lama', page: '1', pageSize: '100', ...(p.owner ? { pemilik: p.owner } : {}) });
                  const r = await api(`/questions?${q}`);
                  if (!nama.value.trim()) nama.value = p.topic || `${p.subject} Kelas ${p.grade}`;
                  const cocok = r.items.map(dariBank);
                  const lewat = cocok.filter((x) => !x).length;
                  const catatan = [];
                  if (lewat) catatan.push(`${lewat} soal isian/menjodohkan dilewati karena game ini memakai pilihan.`);
                  if (r.total > r.items.length) catatan.push(`Diambil ${r.items.length} soal pertama dari ${r.total}.`);
                  await lanjut({ hasil: cocok.filter(Boolean), catatan });
                }),
              ),
            )
          : [h('p', null, 'Bank Soal EDUVERSE masih kosong.')]),
      );
    } catch (e) {
      bank.replaceChildren(h('p', { class: 'err' }, e.message));
    }
  };

  const panel = {
    berkas: h(
      'div',
      { class: 'col' },
      h('p', null, 'Pilih berkas Excel, CSV, JSON, atau Word. Berkas soal dari aplikasi CBT bisa langsung dipakai.'),
      h('div', { class: 'row' }, h('span', { class: 'btn utama unggah' }, 'Pilih berkas', berkas)),
      h('div', { class: 'row' }, h('b', null, 'Unduh templat:'), btn('Excel', 'kecil', () => unduhExcel('templat-soal-ekspedisi.xlsx', SOAL_CONTOH)), btn('CSV', 'kecil', () => unduh('templat-soal-ekspedisi.csv', keCsv(SOAL_CONTOH), 'text/csv')), btn('JSON', 'kecil', () => unduh('templat-soal-ekspedisi.json', keJson(SOAL_CONTOH), 'application/json'))),
      h('p', { class: 'muted' }, 'Kolom: id_soal, pertanyaan, opsi_a, opsi_b, opsi_c, opsi_d, jawaban_benar (A–D), poin, zona (pantai, hutan, sungai, candi, desa, gunung, laut, pulau), pembahasan. Kolom id_soal, poin, zona, dan pembahasan boleh kosong.'),
      h('details', null, h('summary', null, 'Cara menulis soal di Word'), h('pre', { class: 'contoh' }, '1. Isi pertanyaan ....\nA. pilihan pertama\nB. pilihan kedua\nC. pilihan ketiga\nD. pilihan keempat\nKunci: B\nPembahasan: boleh dikosongkan'), h('p', { class: 'muted' }, 'Gambar di dalam Word ikut terambil. Bila kuncinya ada di berkas terpisah, pilih kedua berkas sekaligus.')),
    ),
    tempel: h('div', { class: 'col' }, h('p', null, 'Tempel sel dari Excel/Google Sheets (beserta baris judul kolomnya), atau soal bernomor dengan pilihan A. B. C. D. dan baris "Kunci:".')),
    ai: h(
      'div',
      { class: 'col' },
      h('fieldset', { class: 'col' }, h('legend', null, '1. Isi kebutuhan soal'), h('div', { class: 'kisi' }, field('Yang diminta ke AI', mode), field('Mata pelajaran', mapel), field('Kelas', kelas), field('Materi', materi), field('Jumlah soal', jumlah))),
      h('fieldset', { class: 'col' }, h('legend', null, '2. Kirim ke AI'), h('p', null, 'Salin perintah ini, lalu tempel di ChatGPT, Gemini, atau AI lain.'), h('details', null, h('summary', null, 'Lihat isi perintah'), perintah), h('div', { class: 'row' }, salin), kabar),
      h('h3', null, '3. Tempel jawaban AI di sini'),
      h('div', { class: 'row' }, h('span', { class: 'btn unggah' }, 'Unggah berkas dari AI', berkasAI)),
    ),
    bank,
  };
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const wadah = h('div', { class: 'col' });
  const cek = btn('Periksa soal', 'utama', () => periksa());
  const buka = (id) => {
    tab = id;
    galat.textContent = '';
    tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === id)));
    const teks = id === 'tempel' || id === 'ai';
    wadah.replaceChildren(panel[id], ...(teks ? [tempel] : []));
    cek.hidden = !teks;
    if (id === 'bank') void isiBank();
  };
  for (const [id, t] of [['berkas', 'Pilih berkas'], ['tempel', 'Tempel teks'], ['ai', 'Buat dengan AI'], ['bank', 'Ambil dari Bank Soal']]) tabs.append(h('button', { type: 'button', role: 'tab', 'data-tab': id, onclick: () => buka(id) }, t));
  buka('berkas');
  akar.replaceChildren(h('div', { class: 'judul' }, h('h1', null, 'Tambah paket soal'), h('div', { class: 'aksi' }, btn('Kembali', '', kembali))), h('section', { class: 'card col' }, field('Nama paket', nama), tabs, wadah, galat, h('div', { class: 'row' }, cek)));
}

/** Soal Bank Soal Dashboard → soal game. */
export function dariBank(q, i) {
  const k = q.key;
  const kunci = k.type === 'pg' ? HURUF[k.index] : k.type === 'pgk' ? [...k.indices].sort().map((x) => HURUF[x]).join(',') : k.type === 'kategori' ? k.values.map((v) => (v ? 'S' : 'B')).join(',') : k.type === 'bs' ? (k.value ? 'A' : 'B') : null;
  if (!kunci) return null;
  const opsi = k.type === 'bs' ? ['Benar', 'Salah'] : q.options;
  return { baris: i + 1, galat: [], catatan: [], soal: { id: String(i + 1), tipe: { pg: 'pg', bs: 'pg', pgk: 'pgk', kategori: 'bs' }[k.type], teks: q.prompt, bacaan: q.stimulus ?? '', opsi, kunci, ...(k.type === 'kategori' ? { label: q.right } : {}), pembahasan: q.explanation ?? '', poin: q.points, zona: null, ...(q.image ? { gambar: q.image } : {}), ...(q.optionImages?.some(Boolean) ? { opsiGambar: q.optionImages.map((x) => x ?? '') } : {}) } };
}

// ================= tinjau & ubah =================
function tinjau(akar, paket, kembali, impor) {
  const baris = impor ? impor.hasil : paket.soal.map((s, i) => ({ baris: i + 1, galat: [], catatan: [], soal: structuredClone(s) }));
  const nama = h('input', { class: 'in', maxlength: 80, value: paket.nama, 'data-field': 'nama' });
  const daftar = h('div');
  const ringkas = h('p', { role: 'status' });
  const simpan = btn('Simpan paket', 'utama', async () => {
    const soal = baris.filter((b) => !b.galat.length).map((b) => b.soal);
    if (!soal.length) return toast('Belum ada soal yang bisa disimpan', true);
    await simpanPaket({ id: paket.id, nama: nama.value.trim() || 'Paket soal', soal });
    toast(`${soal.length} soal tersimpan`);
    kembali();
  });
  const segar = () => {
    const rusak = baris.filter((b) => b.galat.length).length;
    ringkas.textContent = `${baris.length - rusak} soal siap${rusak ? ` · ${rusak} soal perlu diperbaiki dan tidak akan disimpan` : ''}`;
    simpan.disabled = baris.length === rusak;
    daftar.replaceChildren(...baris.map(kartu));
  };
  const kartu = (b) => {
    const s = b.soal;
    const poin = h('input', { class: 'in', type: 'number', min: '1', max: '1000', value: String(s.poin), 'aria-label': 'Poin', style: 'width:6rem' });
    poin.addEventListener('change', () => {
      const v = Math.round(Number(poin.value));
      if (v >= 1 && v <= 1000) s.poin = v;
      poin.value = s.poin;
    });
    const zona = h('select', { class: 'in', 'aria-label': 'Zona', style: 'width:auto' }, h('option', { value: '' }, 'Zona otomatis'), ...ZONA.map((z) => h('option', { value: z, selected: s.zona === z }, NAMA_ZONA[z])));
    zona.addEventListener('change', () => (s.zona = zona.value || null));
    const gambar = h('input', { type: 'file', accept: 'image/*', 'aria-label': 'Pasang gambar' });
    gambar.addEventListener('change', async () => {
      try {
        s.gambar = await perkecil(gambar.files[0]);
        segar();
      } catch {
        toast('Gambar tidak dapat dipakai', true);
      }
    });
    const huruf = s.kunci.split(',');
    return h(
      'div',
      { class: `kartu-soal${b.galat.length ? ' bad' : ''}` },
      h('div', { class: 'row' }, h('b', { class: 'grow' }, `Soal ${s.id}`), h('span', { class: 'chip biru' }, TIPE[s.tipe]), zona, poin, h('span', null, 'poin')),
      s.bacaan ? h('div', { class: 'stim' }, rich(s.bacaan)) : null,
      s.gambar ? h('img', { src: s.gambar, alt: 'Gambar soal' }) : null,
      rich(s.teks || '(kosong)'),
      s.tipe === 'bs' ? h('div', null, ...s.opsi.map((o, i) => h('div', null, `${i + 1}. `, richInline(o)))) : h('ol', null, ...s.opsi.map((o, i) => h('li', { class: huruf.includes(HURUF[i]) ? 'kunci' : '' }, richInline(o), s.opsiGambar?.[i] ? h('img', { src: s.opsiGambar[i], alt: '' }) : null))),
      s.kunci && !b.galat.length ? h('div', { style: 'color:var(--hijau);font-weight:700' }, `Kunci: ${s.tipe === 'bs' ? bacaKunci(s, s.kunci) : s.kunci}`) : null,
      s.pembahasan ? h('div', { class: 'muted' }, rich(`Pembahasan: ${s.pembahasan}`)) : null,
      b.galat.length ? h('div', { class: 'err' }, b.galat.join(' · ')) : null,
      ...b.catatan.map((c) => h('div', { style: 'color:#8a4b00;font-weight:600' }, c)),
      h('div', { class: 'row' }, btn('Ubah teks', 'kecil', () => ubah(b, segar)), h('span', { class: 'btn kecil unggah' }, s.gambar ? 'Ganti gambar' : 'Pasang gambar', gambar), s.gambar ? btn('Lepas gambar', 'kecil', () => (delete s.gambar, segar())) : null, btn('Hapus', 'kecil merah', () => (baris.splice(baris.indexOf(b), 1), segar()))),
    );
  };
  akar.replaceChildren(
    h('div', { class: 'judul' }, h('h1', null, impor ? 'Periksa soal' : 'Ubah paket'), h('div', { class: 'aksi' }, btn('Batal', '', kembali), simpan)),
    ...(impor?.catatan ?? []).map((c) => h('p', { class: 'chip kuning' }, c)),
    h('section', { class: 'card col' }, field('Nama paket', nama), ringkas),
    h('section', { class: 'card', id: 'daftar-soal' }, daftar),
    impor
      ? null
      : h('section', { class: 'card row' }, h('b', { class: 'grow' }, 'Unduh paket'), btn('Excel', 'kecil', () => unduhExcel(`${namaBerkas(paket.nama)}.xlsx`, paket.soal)), btn('CSV', 'kecil', () => unduh(`${namaBerkas(paket.nama)}.csv`, keCsv(paket.soal), 'text/csv')), hapus(paket, kembali)),
  );
  segar();
  scrollTo(0, 0);
}
function hapus(paket, kembali) {
  return btn('Hapus paket', 'kecil merah', () => {
    const m = modal(h('div', { class: 'card col' }, h('h2', null, `Hapus "${paket.nama}"?`), h('p', null, 'Paket ini hilang dari tablet dan tidak bisa dikembalikan.'), h('div', { class: 'kaki-dialog' }, btn('Batal', '', () => m.close()), btn('Hapus', 'merah', async () => (await hapusPaket(paket.id), m.close(), kembali())))));
  });
}
function ubah(b, segar) {
  const s = b.soal;
  const teks = h('textarea', { class: 'in' }, s.teks);
  const opsi = s.opsi.map((o, i) => h('input', { class: 'in', value: o, 'aria-label': `Pilihan ${HURUF[i]}` }));
  while (s.tipe !== 'bs' && opsi.length < 4) opsi.push(h('input', { class: 'in', 'aria-label': `Pilihan ${HURUF[opsi.length]}` }));
  const kunci = h('input', { class: 'in', value: s.kunci, placeholder: s.tipe === 'bs' ? 'mis. B,S,B' : 'mis. B' });
  const bahas = h('textarea', { class: 'in' }, s.pembahasan);
  const err = h('p', { class: 'err', role: 'alert' });
  const m = modal(
    h(
      'div',
      { class: 'card col', style: 'width:min(38rem,100%);max-height:90vh;overflow:auto' },
      h('h2', null, `Soal ${s.id}`),
      field('Pertanyaan', teks),
      ...opsi.map((o, i) => field(s.tipe === 'bs' ? `Pernyataan ${i + 1}` : `Pilihan ${HURUF[i]}`, o)),
      field('Kunci', kunci),
      field('Pembahasan', bahas),
      err,
      h(
        'div',
        { class: 'kaki-dialog' },
        btn('Batal', '', () => m.close()),
        btn('Simpan', 'utama', () => {
          const isi = opsi.map((o) => o.value.trim());
          const n = isi.findLastIndex((x, i) => x || s.opsiGambar?.[i]) + 1;
          const k = kunci.value.toUpperCase().split(/[^A-Z]+/).filter(Boolean);
          const pakai = isi.slice(0, n);
          if (!teks.value.trim()) return void (err.textContent = 'Pertanyaan masih kosong.');
          if (n < 2 || pakai.some((x, i) => !x && !s.opsiGambar?.[i])) return void (err.textContent = 'Isi paling sedikit dua pilihan, tanpa ada yang terlewat.');
          if (s.tipe === 'bs' ? k.length !== n || k.some((x) => !/^[BS]$/.test(x)) : !k.length || k.some((x) => x.length > 1 || HURUF.indexOf(x) < 0 || HURUF.indexOf(x) >= n)) return void (err.textContent = 'Kuncinya tidak cocok dengan pilihannya.');
          const unik = s.tipe === 'bs' ? k : [...new Set(k)].sort();
          Object.assign(s, { teks: teks.value.trim(), opsi: pakai, kunci: unik.join(','), pembahasan: bahas.value.trim(), ...(s.tipe === 'bs' ? {} : { tipe: unik.length > 1 ? 'pgk' : 'pg' }) });
          b.galat = [];
          m.close();
          segar();
        }),
      ),
    ),
    true,
  );
}
