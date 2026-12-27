/** Bank Soal seperti di aplikasi CBT: daftar paket → isi paket (soal lengkap dengan kuncinya) → tambah, unggah, atau buat dengan AI. */
import { SUBJECTS, QUESTION_TYPE_LABEL as TYPE_LABEL, type QuestionRecord, type QuestionType } from '@eduverse/shared';
import { h, api, btn, toast, modal } from '../lib.js';
import { importer } from './importSoal.js';
import { soalIsi } from './soalTampil.js';
import { soalEditor, type PaketRef } from './soalEditor.js';

type Source = 'guru' | 'bawaan';
export interface PaketKey extends PaketRef {
  source: Source;
}
export interface Paket extends PaketKey {
  n: number;
  types: Partial<Record<QuestionType, number>>;
}
interface Page {
  total: number;
  page: number;
  pageSize: number;
  items: QuestionRecord[];
}

export const paketName = (p: PaketRef) => p.topic || `${p.subject} Kelas ${p.grade}`;
export const paketHash = (p: PaketRef, source: Source = 'guru') => `#/soal/paket/${encodeURIComponent(p.subject)}/${p.grade}/${source}/${encodeURIComponent(p.topic)}`;
export function paketFromHash(hash: string): PaketKey | null {
  const m = /^#\/soal\/paket\/([^/]+)\/([1-6])\/(guru|bawaan)\/([^/]*)$/.exec(hash);
  return m ? { subject: decodeURIComponent(m[1]!), grade: Number(m[2]), source: m[3] as Source, topic: decodeURIComponent(m[4]!) } : null;
}
export const listPaket = async () => (await api<{ items: Paket[] }>('/questions/paket')).items;
const paketQuery = (p: PaketKey, page: number, pageSize: number) => `/questions?${new URLSearchParams({ subject: p.subject, grade: String(p.grade), topic: p.topic, source: p.source, urut: 'lama', page: String(page), pageSize: String(pageSize) })}`;
export async function paketIds(p: PaketKey): Promise<string[]> {
  const ids: string[] = [];
  for (let page = 1; page < 200; page++) {
    const r = await api<Page>(paketQuery(p, page, 500));
    ids.push(...r.items.map((q) => q.id));
    if (!r.items.length || ids.length >= r.total) break;
  }
  return ids;
}
export const typeSummary = (t: Paket['types']) =>
  (Object.entries(t) as [QuestionType, number][]).map(([k, n]) => `${n} ${TYPE_LABEL[k].toLowerCase()}`).join(', ');
const go = (hash: string) => (location.hash === hash ? window.dispatchEvent(new HashChangeEvent('hashchange')) : (location.hash = hash));

/** Kotak judul, mata pelajaran, dan kelas sebuah paket (baru atau diubah). */
function paketDialog(old: PaketKey | null, done: (p: PaketRef) => Promise<void> | void) {
  const title = h('input', { class: 'in', maxlength: 200, value: old?.topic ?? '', placeholder: 'Contoh: Ulangan Pecahan 1', 'data-field': 'title' }) as HTMLInputElement;
  const subject = h('select', { class: 'in', 'data-field': 'subject' }, ...SUBJECTS.map((x) => h('option', { value: x, selected: old?.subject === x }, x))) as HTMLSelectElement;
  const grade = h('select', { class: 'in', 'data-field': 'grade' }, ...[1, 2, 3, 4, 5, 6].map((g) => h('option', { value: String(g), selected: (old?.grade ?? 5) === g }, `Kelas ${g}`))) as HTMLSelectElement;
  const err = h('p', { class: 'err', role: 'alert' });
  const m = modal(
    h(
      'div',
      { class: 'card col', style: 'width:min(34rem,100%)' },
      h('h2', null, old ? 'Ubah paket' : 'Buat paket soal'),
      h('label', { class: 'f' }, 'Judul', title),
      h('div', { class: 'kisi' }, h('label', { class: 'f' }, 'Mata pelajaran', subject), h('label', { class: 'f' }, 'Kelas', grade)),
      err,
      h('div', { class: 'kaki-dialog' }, btn('Batal', '', () => m.close()), btn(old ? 'Simpan' : 'Buat paket', 'utama', async () => {
        const p = { subject: subject.value, grade: Number(grade.value), topic: title.value.trim() };
        if (!p.topic) return void (err.textContent = 'Isi judul paketnya dulu.');
        await done(p);
        m.close();
      })),
    ),
    true,
  );
  title.focus();
}

/** Satu soal lengkap dengan tombolnya. */
function soalCard(q: QuestionRecord, no: number, reload: () => Promise<void> | void): HTMLElement {
  const ref = { subject: q.subject, grade: q.grade, topic: q.topic };
  return h(
    'article',
    { class: 'soal', 'data-id': q.id },
    h('b', null, String(no)),
    h(
      'div',
      null,
      h('div', { class: 'row', style: 'gap:.4rem' }, h('span', { class: 'chip' }, TYPE_LABEL[q.type]), h('span', { class: 'chip biru' }, `${q.points} poin`), h('span', { class: 'chip' }, q.difficulty)),
      ...soalIsi(q),
      q.explanation ? h('details', null, h('summary', null, 'Pembahasan'), h('div', { class: 'muted' }, q.explanation)) : null,
      h(
        'div',
        { class: 'aksi' },
        btn('Ubah', 'kecil', () => soalEditor(ref, q, reload)),
        btn('Salin', 'kecil', async () => {
          const { id: _id, ...copy } = q;
          await api('/questions', { method: 'POST', json: copy });
          toast('Soal disalin ke urutan terakhir');
          await reload();
        }),
        btn('Hapus', 'kecil merah', async () => {
          if (!confirm('Hapus soal ini?')) return;
          await api('/questions/delete', { method: 'POST', json: { ids: [q.id] } });
          toast('Soal dihapus');
          await reload();
        }),
      ),
    ),
  );
}

async function hapusPaket(p: Paket) {
  if (!confirm(`Hapus paket "${paketName(p)}" beserta ${p.n} soalnya? Hasil sesi lama tetap utuh.`)) return false;
  const ids = await paketIds(p);
  for (let i = 0; i < ids.length; i += 500) await api('/questions/delete', { method: 'POST', json: { ids: ids.slice(i, i + 500) } });
  toast(`${ids.length} soal dihapus`);
  return true;
}

export async function questionsView(): Promise<HTMLElement> {
  const list = h('section', { class: 'card' });
  const bawaan = h('section', { class: 'card col' });
  const chips = h('p');

  async function load() {
    const all = await listPaket();
    const mine = all.filter((p) => p.source === 'guru');
    const built = all.filter((p) => p.source === 'bawaan');
    const sum = (l: Paket[]) => l.reduce((a, p) => a + p.n, 0);
    chips.textContent = mine.length ? `${mine.length} paket berisi ${sum(mine)} soal buatan Anda.` : 'Belum ada soal buatan Anda.';
    const row = (p: Paket) =>
      h(
        'div',
        { class: 'baris', 'data-paket': paketName(p) },
        h('div', null, h('h2', null, h('a', { href: paketHash(p, p.source) }, paketName(p))), h('p', { class: 'samar' }, `${p.subject}, kelas ${p.grade}. ${p.n} soal: ${typeSummary(p.types)}.`)),
        h(
          'div',
          { class: 'aksi' },
          h('a', { class: 'btn', href: paketHash(p, p.source) }, 'Buka'),
          btn('Mainkan', '', () => mainkan(p)),
          p.source === 'guru' ? btn('Hapus', 'merah', async () => void ((await hapusPaket(p)) && (await load()))) : null,
        ),
      );
    list.replaceChildren(...(mine.length ? mine.map(row) : [h('p', { class: 'kosong' }, 'Belum ada paket soal. Buat paket, lalu unggah soal dari Word atau Excel, atau minta bantuan AI.')]));
    bawaan.replaceChildren(
      h('div', { class: 'judul' }, h('div', null, h('h2', null, 'Soal contoh EDUVERSE'), h('p', null, built.length ? `${sum(built)} soal contoh. Hanya dipakai bila Anda memilihnya saat membuat sesi.` : 'Belum dimuat. Cocok untuk mencoba permainan sebelum soal Anda siap.')), h('div', { class: 'aksi' }, btn('Muat Soal Bawaan', '', async () => {
        const r = await api<{ inserted?: number }>('/questions/sample', { method: 'POST' });
        toast(r.inserted ? `${r.inserted} soal contoh dimuat` : 'Soal contoh sudah lengkap');
        await load();
      }), built.length ? btn('Hapus Soal Bawaan', 'merah', async () => {
        if (!confirm('Hapus semua soal contoh EDUVERSE dari bank Anda? Soal buatan Anda tidak terhapus, dan hasil sesi lama tetap utuh.')) return;
        const r = await api<{ deleted: number }>('/questions/delete-bawaan', { method: 'POST' });
        toast(`${r.deleted} soal contoh dihapus`);
        await load();
      }) : null)),
      ...(built.length ? [h('details', null, h('summary', null, `Lihat ${built.length} paket contoh`), h('div', { style: 'margin-top:.8rem' }, ...built.map(row)))] : []),
    );
  }

  // ---------- cari di semua paket ----------
  const found = h('div');
  const search = h('input', { class: 'in', type: 'search', placeholder: 'Cari soal di semua paket…', 'aria-label': 'Cari soal' }) as HTMLInputElement;
  const type = h('select', { class: 'in', style: 'width:auto', 'aria-label': 'Bentuk soal' }, h('option', { value: '' }, 'Semua bentuk'), ...Object.entries(TYPE_LABEL).map(([v, l]) => h('option', { value: v }, l))) as HTMLSelectElement;
  const difficulty = h('select', { class: 'in', style: 'width:auto', 'aria-label': 'Tingkat kesulitan' }, h('option', { value: '' }, 'Semua kesulitan'), ...['mudah', 'sedang', 'sulit'].map((d) => h('option', { value: d }, d))) as HTMLSelectElement;
  let page = 1;
  let seq = 0;
  async function find() {
    const my = ++seq;
    const text = search.value.trim();
    const on = !!(text || type.value || difficulty.value);
    list.hidden = bawaan.hidden = on;
    if (!on) return void found.replaceChildren();
    const qs = new URLSearchParams({ page: String(page), pageSize: '20' });
    if (text) qs.set('search', text);
    if (type.value) qs.set('type', type.value);
    if (difficulty.value) qs.set('difficulty', difficulty.value);
    const r = await api<Page>(`/questions?${qs}`);
    if (my !== seq) return;
    const pages = Math.max(1, Math.ceil(r.total / r.pageSize));
    const turn = (d: number) => async () => {
      page += d;
      await find();
    };
    found.replaceChildren(
      h('p', { class: 'muted', style: 'margin:.8rem 0' }, r.total ? `${r.total} soal ditemukan.` : 'Tidak ada soal yang cocok.'),
      ...r.items.map((q, i) => {
        const el = soalCard(q, (page - 1) * r.pageSize + i + 1, find);
        el.querySelector('.row')!.append(h('a', { href: paketHash(q, q.source === 'bawaan' ? 'bawaan' : 'guru') }, paketName(q)));
        return el;
      }),
      pages > 1 ? h('div', { class: 'pager' }, btn('‹ Sebelumnya', 'kecil', turn(-1), { disabled: page <= 1 }), `Halaman ${page} dari ${pages}`, btn('Berikutnya ›', 'kecil', turn(1), { disabled: page >= pages })) : '',
    );
  }
  let deb = 0;
  for (const el of [search, type, difficulty])
    el.addEventListener('input', () => {
      clearTimeout(deb);
      deb = window.setTimeout(() => {
        page = 1;
        void find().catch((e: Error) => toast(e.message, true));
      }, 300);
    });

  await load();
  return h(
    'main',
    null,
    h(
      'div',
      { class: 'judul' },
      h('div', null, h('h1', null, 'Bank Soal'), chips),
      h('div', { class: 'aksi' }, btn('Buat dengan AI', '', () => importer(null, go, 'ai')), btn('Unggah soal', '', () => importer(null, go)), btn('Buat paket soal', 'utama', () => paketDialog(null, (p) => void go(paketHash(p))))),
    ),
    h('section', { class: 'card' }, h('div', { class: 'row' }, h('div', { class: 'grow', style: 'min-width:220px' }, search), type, difficulty), found),
    list,
    bawaan,
  );
}

function mainkan(p: PaketKey) {
  sessionStorage.setItem('eduverse.paket', JSON.stringify(p));
  go('#/sesi/baru');
}

/** Isi satu paket: semua soal tampil lengkap seperti di aplikasi CBT. */
export async function paketView(p: PaketKey): Promise<HTMLElement> {
  const sub = h('p');
  const list = h('section', { class: 'card' });
  const play = btn('Mainkan paket ini', 'kuning', () => mainkan(p));
  const own = p.source === 'guru';
  const PAGE = 100;
  let info: Paket = { ...p, n: 0, types: {} };
  let shown = 0;

  async function load() {
    const keep = Math.max(PAGE, shown);
    const all = await listPaket();
    info = all.find((x) => x.subject === p.subject && x.grade === p.grade && x.topic === p.topic && x.source === p.source) ?? { ...p, n: 0, types: {} };
    sub.textContent = `${p.subject}, kelas ${p.grade}. ${info.n} soal${info.n ? `: ${typeSummary(info.types)}` : ''}.`;
    play.disabled = !info.n;
    const r = await api<Page>(paketQuery(p, 1, Math.min(500, keep)));
    shown = r.items.length;
    list.replaceChildren(
      ...(r.items.length
        ? r.items.map((q, i) => soalCard(q, i + 1, load))
        : [h('div', { class: 'kosong' }, h('p', null, 'Paket ini masih kosong. Unggah berkas Word/Excel, buat dengan bantuan AI, atau tulis soalnya satu per satu.'), h('p', null, 'Paket tersimpan begitu soal pertamanya masuk.'))]),
    );
    more(r.total);
  }
  function more(total: number) {
    if (shown >= total) return;
    const wrap = h('p', { style: 'text-align:center;margin:0' }, btn(`Tampilkan lagi (${total - shown} soal)`, '', async () => {
      const r = await api<Page>(paketQuery(p, Math.floor(shown / PAGE) + 1, PAGE));
      wrap.remove();
      list.append(...r.items.slice(shown % PAGE).map((q, i) => soalCard(q, shown + i + 1, load)));
      shown += r.items.length - (shown % PAGE);
      more(total);
    }));
    list.append(wrap);
  }
  const afterSave = async (s: PaketRef) => {
    if (s.subject === p.subject && s.grade === p.grade && s.topic === p.topic) await load();
    else go(paketHash(s));
  };

  await load();
  return h(
    'main',
    null,
    h('a', { href: '#/soal' }, '‹ Semua paket'),
    h(
      'div',
      { class: 'judul' },
      h('div', null, h('h1', null, paketName(p)), sub),
      h(
        'div',
        { class: 'aksi' },
        ...(own
          ? [
              btn('Ubah paket', '', () => paketDialog(p, async (to) => {
                await api('/questions/paket', { method: 'PUT', json: { from: { subject: p.subject, grade: p.grade, topic: p.topic }, to } });
                go(paketHash(to));
              })),
              play,
              btn('Buat dengan AI', '', () => importer(p, go, 'ai')),
              btn('Unggah soal', '', () => importer(p, go)),
              btn('Tambah soal', 'utama', () => soalEditor(p, undefined, afterSave)),
            ]
          : [play]),
      ),
    ),
    list,
  );
}
