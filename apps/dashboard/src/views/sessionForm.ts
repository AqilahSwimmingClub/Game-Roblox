/** Buat sesi: kelas, mapel/paket soal, dunia aktif, durasi, poin, aturan, daftar siswa (opsional). */
import { plainText, DEFAULT_SETTINGS, MISI_MAX, SUBJECTS, WORLDS, QUESTION_SOURCE_LABEL, type SessionSettings, type QuestionRecord } from '@eduverse/shared';
import { h, api, btn, modal, toast } from '../lib.js';
import { kelasKey, listSiswa, type Siswa } from './siswa.js';
import { listPaket, paketIds, paketName, typeSummary, type PaketKey } from './questions.js';

export function sessionFormView(): HTMLElement {
  const s: SessionSettings = { ...DEFAULT_SETTINGS };
  const err = h('div', { class: 'err' });
  const title = h('input', { class: 'in', value: 'Petualangan Dunia Kota', maxlength: 100 }) as HTMLInputElement;
  const cls = h('input', { class: 'in', placeholder: 'mis. 5B', maxlength: 40 }) as HTMLInputElement;
  const num = (v: number, min: number, max: number, step = 1) => h('input', { class: 'in', type: 'number', value: String(v), min: String(min), max: String(max), step: String(step) }) as HTMLInputElement;
  const duration = num(s.durationMinutes, 3, 120);
  const base = num(s.basePoints, 10, 1000, 10);
  const count = num(s.questionCount, 1, 500);
  const grade = h('select', { class: 'in' }, h('option', { value: '' }, 'Semua kelas'), ...[1, 2, 3, 4, 5, 6].map((g) => h('option', { value: String(g) }, `Kelas ${g}`))) as HTMLSelectElement;
  const mode = h('select', { class: 'in', 'data-field': 'questionMode' }, h('option', { value: 'misi' }, 'Misi: 1 soal = 1 titik misi'), h('option', { value: 'tanpa-batas' }, 'Tanpa batas (semua soal yang cocok)'), h('option', { value: 'jumlah' }, 'Jumlah soal tertentu per siswa')) as HTMLSelectElement;
  const pointMode = h('select', { class: 'in' }, h('option', { value: 'personal' }, 'Personal — setiap siswa punya titiknya sendiri'), h('option', { value: 'rebutan' }, 'Rebutan — titik hilang setelah dijawab benar'), h('option', { value: 'daurulang' }, 'Daur ulang — titik bisa dibuka lagi setelah jeda')) as HTMLSelectElement;
  const density = h('select', { class: 'in' }, h('option', { value: '0.3' }, 'Rendah (30%)'), h('option', { value: '0.5', selected: true }, 'Sedang (50%)'), h('option', { value: '0.8' }, 'Tinggi (80%)')) as HTMLSelectElement;
  const check = (label: string, on: boolean) => {
    const i = h('input', { type: 'checkbox', checked: on }) as HTMLInputElement;
    return { el: h('label', { class: 'check' }, i, label), i };
  };
  const subjectChecks = SUBJECTS.map((sub) => ({ sub, ...check(sub, false) }));
  const worldChecks = WORLDS.map((w) => {
    const c = check(w.tersedia ? w.nama : `${w.nama} (segera hadir)`, w.id === 'kota');
    c.i.disabled = !w.tersedia;
    return { w, ...c };
  });
  const allowRepeat = check('Izinkan pengulangan soal untuk siswa yang sama', s.allowRepeat);
  const secondChance = check('Kesempatan kedua (poin 50%) bila jawaban belum tepat', s.secondChance);
  const approval = check('Guru menyetujui identitas siswa sebelum bermain', s.requireApproval);
  const showLb = check('Tampilkan papan skor ke siswa selama bermain', s.showLeaderboard);
  const allowGifts = check('Izinkan siswa memberi barang (penerima harus menekan TERIMA)', s.allowGifts);
  const allowTrades = check('Izinkan siswa tukar barang (kedua siswa harus setuju)', s.allowTrades);
  // ── Sumber & pemilihan soal ──
  const sourceSel = h(
    'select',
    { class: 'in', 'data-field': 'questionSource' },
    ...(['guru', 'bawaan', 'gabungan'] as const).map((v) => h('option', { value: v, selected: v === 'guru' }, QUESTION_SOURCE_LABEL[v])),
  ) as HTMLSelectElement;
  const diffChecks = (['mudah', 'sedang', 'sulit'] as const).map((d) => ({ d, ...check(d[0]!.toUpperCase() + d.slice(1), false) }));
  const pickMode = h('select', { class: 'in', 'data-field': 'pickMode' }, h('option', { value: 'semua' }, 'Semua soal yang cocok'), h('option', { value: 'paket' }, 'Paket soal tertentu'), h('option', { value: 'acak' }, 'Acak sejumlah soal'), h('option', { value: 'pilih' }, 'Pilih soal tertentu')) as HTMLSelectElement;
  const randomN = num(20, 1, 10000);
  const chosen = new Set<string>();
  /** Paket yang dicentang → daftar id soalnya. */
  const pakets = new Map<string, string[]>();
  const paketKey = (p: PaketKey) => `${p.subject}|${p.grade}|${p.topic}|${p.source}`;
  const paketWrap = h('div', { class: 'col', style: 'display:none;gap:.2rem;max-height:300px;overflow:auto' });
  const pickedIds = () => (pickMode.value === 'pilih' ? [...chosen] : pickMode.value === 'paket' ? [...pakets.values()].flat() : undefined);
  async function drawPaket(first?: PaketKey) {
    const all = await listPaket();
    paketWrap.replaceChildren(
      ...(all.length ? [] : [h('p', { class: 'muted' }, 'Belum ada paket di Bank Soal.')]),
      ...all.map((p) => {
        const cb = h('input', { type: 'checkbox', 'data-paket': paketName(p) }) as HTMLInputElement;
        const toggle = async () => {
          if (cb.checked) {
            pakets.set(paketKey(p), await paketIds(p));
            if (p.source === 'bawaan' && sourceSel.value === 'guru') sourceSel.value = 'gabungan';
          } else pakets.delete(paketKey(p));
          updateCount();
        };
        cb.addEventListener('change', () => void toggle().catch((e: Error) => toast(e.message, true)));
        if (first && paketKey(first) === paketKey(p)) {
          cb.checked = true;
          void toggle();
        }
        return h('label', { class: 'check', style: 'align-items:flex-start' }, cb, h('span', null, paketName(p), h('div', { class: 'muted', style: 'font-weight:400;font-size:.9rem' }, `${p.subject}, kelas ${p.grade}. ${typeSummary(p.types)}${p.source === 'bawaan' ? ' (soal contoh)' : ''}`)));
      }),
    );
  }
  const chosenInfo = h('span', { class: 'muted', style: 'font-weight:600' }, 'Belum ada soal dipilih');
  const poolInfo = h('div', { class: 'pool-info', style: 'font-weight:600' }, 'Menghitung soal…');
  const randomWrap = h('label', { class: 'f', style: 'display:none' }, 'Jumlah soal acak untuk sesi ini', randomN);
  const pickWrap = h('div', { class: 'row', style: 'display:none;gap:8px;align-items:center' }, btn('Pilih Soal…', 'kecil', () => void openPicker()), chosenInfo);
  let poolTotal = -1;
  const currentPool = () => ({
    settings: { subjects: subjectChecks.filter((c) => c.i.checked).map((c) => c.sub), grade: grade.value ? Number(grade.value) : null, questionSource: sourceSel.value as SessionSettings['questionSource'], difficulties: diffChecks.filter((x) => x.i.checked).map((x) => x.d) },
    questionIds: pickedIds(),
  });
  let countTimer = 0;
  const updateCount = () => {
    randomWrap.style.display = pickMode.value === 'acak' ? '' : 'none';
    paketWrap.style.display = pickMode.value === 'paket' ? 'flex' : 'none';
    if (pickMode.value === 'paket' && !paketWrap.childElementCount) void drawPaket();
    pickWrap.style.display = pickMode.value === 'pilih' ? 'flex' : 'none';
    chosenInfo.textContent = chosen.size ? `${chosen.size} soal dipilih` : 'Belum ada soal dipilih';
    clearTimeout(countTimer);
    countTimer = window.setTimeout(async () => {
      if (pickedIds()?.length === 0) {
        poolTotal = 0;
        poolInfo.style.color = '#C2410C';
        poolInfo.textContent = pickMode.value === 'paket' ? 'Centang minimal satu paket.' : 'Pilih minimal satu soal.';
        submit.disabled = true;
        return;
      }
      try {
        const r = await api<{ total: number }>('/questions/pool-count', { method: 'POST', json: currentPool() });
        poolTotal = r.total;
        const n = pickMode.value === 'acak' ? Math.min(Number(randomN.value) || 0, r.total) : r.total;
        poolInfo.style.color = r.total ? '#15803D' : '#C2410C';
        poolInfo.textContent = r.total
          ? mode.value === 'misi'
            ? n > MISI_MAX
              ? `${n} soal terlalu banyak untuk mode Misi (paling banyak ${MISI_MAX}). Pilih satu paket soal atau "Acak sejumlah soal".`
              : `✓ ${n} soal = ${n} titik misi untuk setiap siswa (${QUESTION_SOURCE_LABEL[sourceSel.value as 'guru']})`
            : `✓ ${pickMode.value === 'acak' ? `${n} soal acak dari ${r.total} soal yang cocok` : `${r.total} soal akan dipakai`} (${QUESTION_SOURCE_LABEL[sourceSel.value as 'guru']})`
          : `Bank soal untuk pilihan ini kosong (${QUESTION_SOURCE_LABEL[sourceSel.value as 'guru']}). Tambahkan/impor soal di Bank Soal, atau ubah sumber, mapel, kelas, atau tingkat kesulitan.`;
        const banyak = mode.value === 'misi' && n > MISI_MAX;
        if (banyak) poolInfo.style.color = '#C2410C';
        submit.disabled = !r.total || banyak;
      } catch {
        poolInfo.textContent = 'Jumlah soal belum bisa dihitung.';
      }
    }, 250);
  };
  async function openPicker() {
    const search = h('input', { class: 'in', placeholder: 'Cari soal…' }) as HTMLInputElement;
    const list = h('div', { class: 'col', style: 'gap:4px;max-height:55vh;overflow:auto' });
    let items: QuestionRecord[] = [];
    const src = sourceSel.value;
    for (let page = 1; page < 200; page++) {
      const qs = new URLSearchParams({ page: String(page), pageSize: '500' });
      if (src !== 'gabungan') qs.set('source', src);
      const r = await api<{ items: QuestionRecord[]; total: number }>(`/questions?${qs}`);
      items = items.concat(r.items);
      if (items.length >= r.total || !r.items.length) break;
    }
    const render = () => {
      const t = search.value.trim().toLowerCase();
      list.replaceChildren(
        ...items
          .filter((q) => !t || q.prompt.toLowerCase().includes(t) || q.topic.toLowerCase().includes(t) || q.subject.toLowerCase().includes(t))
          .slice(0, 1000)
          .map((q) => {
            const cb = h('input', { type: 'checkbox', checked: chosen.has(q.id), 'data-qid': q.id }) as HTMLInputElement;
            cb.onchange = () => (cb.checked ? chosen.add(q.id) : chosen.delete(q.id));
            return h('label', { class: 'check', style: 'align-items:flex-start' }, cb, h('span', null, h('b', null, plainText(q.prompt)), h('div', { class: 'muted', style: 'font-size:12px' }, `${q.subject} · Kls ${q.grade} · ${q.difficulty}${q.source === 'bawaan' ? ' · bawaan' : ''}`)));
          }),
      );
    };
    search.oninput = render;
    render();
    const m = modal(
      h(
        'div',
        { class: 'card col', style: 'max-width:760px' },
        h('h2', null, `Pilih Soal (${items.length} di bank)`),
        search,
        h('div', { class: 'row' }, btn('Pilih semua yang tampil', 'kecil', () => {
          list.querySelectorAll<HTMLInputElement>('input[type=checkbox]').forEach((c) => {
            c.checked = true;
            chosen.add(c.dataset.qid!);
          });
        }), btn('Kosongkan', 'kecil', () => {
          chosen.clear();
          render();
        })),
        list,
        btn('Selesai', 'utama', () => {
          m.close();
          updateCount();
        }),
      ),
    );
  }
  const roster = h('textarea', { class: 'in', placeholder: '1 Adit\n2 Bima\n3 Citra\n… (satu siswa per baris: nomor absen lalu nama panggilan)' }) as HTMLTextAreaElement;
  // Kelas yang siswanya sudah punya kode pribadi: tidak perlu menulis daftar siswa lagi
  let semuaSiswa: Siswa[] = [];
  const kelasList = h('datalist', { id: 'daftar-kelas' });
  cls.setAttribute('list', 'daftar-kelas');
  const pakaiKode = check('Siswa masuk dengan kode pribadi di kartunya', true);
  const kodeInfo = h('p', { class: 'muted', style: 'margin:0' });
  const kodeWrap = h('div', { class: 'col', style: 'display:none', 'data-field': 'kodePribadi' }, pakaiKode.el, kodeInfo);
  const rosterWrap = h('div', { class: 'col' }, h('label', { class: 'f' }, 'Daftar siswa (opsional)', roster), h('p', { class: 'muted', style: 'margin:0' }, 'Bila diisi, siswa cukup memilih namanya. Bila kosong, siswa mengetik nomor absen dan nama panggilan sendiri. Ingin setiap siswa punya satu kode tetap? ', h('a', { href: '#/siswa' }, 'Buat kode siswa'), '.'));
  const siswaKelas = () => semuaSiswa.filter((x) => x.classKey === kelasKey(cls.value));
  const aturKelas = () => {
    const n = siswaKelas().length;
    const kode = n > 0 && pakaiKode.i.checked;
    kodeWrap.style.display = n ? '' : 'none';
    kodeInfo.textContent = kode ? `${n} siswa kelas ini langsung masuk dengan kodenya masing-masing, tanpa memilih nama dan tanpa persetujuan.` : 'Siswa memakai kode kelas, lalu mengisi nomor absen dan nama.';
    rosterWrap.style.display = kode ? 'none' : '';
    approval.el.style.display = kode ? 'none' : '';
  };
  cls.addEventListener('input', aturKelas);
  pakaiKode.i.addEventListener('change', aturKelas);
  void listSiswa()
    .then((all) => {
      semuaSiswa = all;
      const nama = [...new Set(all.map((x) => x.className))];
      kelasList.replaceChildren(...nama.map((v) => h('option', { value: v })));
      if (!cls.value && nama.length === 1) cls.value = nama[0]!;
      aturKelas();
    })
    .catch(() => undefined);
  const aturMode = () => {
    const misi = mode.value === 'misi';
    count.parentElement!.style.display = mode.value === 'jumlah' ? '' : 'none';
    // Mode Misi: titik & poin sudah ditentukan soalnya sendiri
    for (const el of [density, base, pointMode]) el.parentElement!.style.display = misi ? 'none' : '';
    allowRepeat.el.style.display = misi ? 'none' : '';
    misiInfo.style.display = misi ? '' : 'none';
    updateCount();
  };
  mode.addEventListener('change', aturMode);

  const submit = btn('Buat Sesi & Kode Kelas', 'utama besar', async () => {
    err.textContent = '';
    const kodePribadi = pakaiKode.i.checked && siswaKelas().length > 0;
    const rosterRows = (kodePribadi ? '' : roster.value)
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const m = /^(\d{1,2})[\s.,:;-]+(.{1,20})$/.exec(l);
        return m ? { absen: Number(m[1]), nama: m[2]!.trim() } : null;
      });
    if (rosterRows.some((r) => r === null)) return void (err.textContent = 'Format daftar siswa: "nomor nama" per baris, mis. "7 Raka".');
    if (!cls.value.trim()) return void (err.textContent = 'Isi nama kelas.');
    const settings: Partial<SessionSettings> = {
      durationMinutes: Number(duration.value),
      basePoints: Number(base.value),
      worlds: worldChecks.filter((w) => w.i.checked).map((w) => w.w.id),
      subjects: subjectChecks.filter((c) => c.i.checked).map((c) => c.sub),
      grade: grade.value ? Number(grade.value) : null,
      questionMode: mode.value as SessionSettings['questionMode'],
      questionCount: Number(count.value),
      allowRepeat: allowRepeat.i.checked,
      secondChance: secondChance.i.checked,
      pointMode: pointMode.value as SessionSettings['pointMode'],
      density: Number(density.value),
      requireApproval: approval.i.checked,
      showLeaderboard: showLb.i.checked,
      questionSource: sourceSel.value as SessionSettings['questionSource'],
      difficulties: diffChecks.filter((x) => x.i.checked).map((x) => x.d),
      randomCount: pickMode.value === 'acak' ? Math.max(1, Number(randomN.value) || 1) : null,
      allowGifts: allowGifts.i.checked,
      allowTrades: allowTrades.i.checked,
    };
    if (!settings.worlds!.length) return void (err.textContent = 'Aktifkan minimal satu dunia.');
    try {
      if (poolTotal === 0) return void (err.textContent = 'Bank soal untuk pilihan ini kosong. Tambahkan soal Anda dulu.');
      const r = await api<{ id: string }>('/sessions', { method: 'POST', json: { title: title.value.trim(), className: cls.value.trim(), settings, questionIds: pickedIds(), roster: rosterRows.length ? rosterRows : undefined, kodePribadi } });
      location.hash = `#/sesi/${r.id}`;
    } catch (e) {
      err.textContent = (e as Error).message;
    }
  });

  const misiInfo = h('p', { class: 'muted', style: 'margin:0;font-size:13px' }, 'Nilai setiap misi mengikuti kolom poin pada soalnya. Jawaban benar di kesempatan kedua mendapat setengahnya, dan tidak ada bonus lain.');
  const countWrap = h('label', { class: 'f', style: 'display:none' }, 'Jumlah soal per siswa', count);
  const sec = (t: string, ...c: (HTMLElement | null)[]) => h('div', { class: 'card col' }, h('h2', null, t), ...c);
  for (const el of [sourceSel, pickMode, randomN, grade, ...diffChecks.map((x) => x.i), ...subjectChecks.map((c) => c.i)]) el.addEventListener('change', updateCount);
  randomN.addEventListener('input', updateCount);
  // datang dari tombol "Mainkan paket ini" di Bank Soal
  try {
    const p = JSON.parse(sessionStorage.getItem('eduverse.paket') ?? 'null') as PaketKey | null;
    sessionStorage.removeItem('eduverse.paket');
    if (p) {
      pickMode.value = 'paket';
      title.value = paketName(p).slice(0, 100);
      void drawPaket(p);
    }
  } catch {
    /* abaikan */
  }
  // ditunda satu putaran: label pembungkus isian baru ada setelah halaman disusun
  queueMicrotask(aturMode);
  return h(
    'main',
    null,
    h('h1', null, 'Buat Sesi Permainan'),
    h(
      'div',
      { class: 'grid g2' },
      sec('Identitas sesi', h('label', { class: 'f' }, 'Judul sesi', title), h('label', { class: 'f' }, 'Kelas', cls), kelasList, kodeWrap, rosterWrap),
      sec(
        'Sumber & pilihan soal',
        h('label', { class: 'f' }, 'Sumber soal', sourceSel),
        h('p', { class: 'muted', style: 'margin:0;font-size:13px' }, 'Hanya Soal Guru = memakai soal buatan/impor Anda saja (disarankan untuk pembelajaran resmi). Soal bawaan EDUVERSE tidak dicampur tanpa izin Anda.'),
        h('div', { style: 'font-weight:600' }, 'Tingkat kesulitan (kosongkan = semua)'),
        h('div', { class: 'row', style: 'gap:12px' }, ...diffChecks.map((x) => x.el)),
        h('label', { class: 'f' }, 'Cara bermain', mode),
        countWrap,
        misiInfo,
        h('label', { class: 'f' }, 'Soal yang dimainkan', pickMode),
        randomWrap,
        paketWrap,
        pickWrap,
        poolInfo,
      ),
      sec('Saringan soal', h('div', { style: 'font-weight:600' }, 'Mata pelajaran (kosongkan = semua)'), h('div', { class: 'grid', style: 'grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:4px' }, ...subjectChecks.map((c) => c.el)), h('label', { class: 'f' }, 'Tingkat kelas soal', grade)),
      sec('Dunia & durasi', ...worldChecks.map((w) => w.el), h('label', { class: 'f' }, 'Durasi (menit)', duration), h('label', { class: 'f' }, 'Kepadatan titik soal', density)),
      sec('Poin & aturan', h('label', { class: 'f' }, 'Poin dasar per soal', base), h('label', { class: 'f' }, 'Mode titik soal', pointMode), allowRepeat.el, secondChance.el, approval.el, showLb.el),
      sec('Interaksi siswa', allowGifts.el, allowTrades.el, h('p', { class: 'muted', style: 'margin:0;font-size:13px' }, 'Bisa diubah kapan saja dari halaman sesi. Uang virtual tidak pernah bisa dipindahkan antarsiswa.')),
    ),
    h('div', { class: 'card row' }, err, h('div', { class: 'grow' }), btn('Batal', 'putih', () => void (location.hash = '#/')), submit),
  );
}
