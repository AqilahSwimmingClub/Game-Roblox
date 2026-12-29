/** Pembantu dashboard: DOM, panggilan API (token Bearer; server boleh di domain lain), toast. */
import { SERVER_URL } from './server.js';

const TOKEN_KEY = 'eduverse.guru.token';
let memToken = '';
/** Token login guru (12 jam). Disimpan di localStorage agar tetap masuk saat tablet memuat ulang halaman. */
export function getToken(): string {
  try {
    // selalu dari simpanan: guru bisa saja masuk lagi di tab lain
    memToken = localStorage.getItem(TOKEN_KEY) ?? memToken;
  } catch {
    /* mode privat */
  }
  return memToken;
}
export function setToken(t: string) {
  memToken = t;
  lupakanData();
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* abaikan */
  }
}
export const apiUrl = (path: string) => `${SERVER_URL}/api${path}`;
type Child = Node | string | number | null | undefined | false;
type Attrs = Record<string, unknown>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs | null = null, ...children: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
      else if (k === 'class') el.className = String(v);
      else if (k in el && typeof v !== 'string') (el as unknown as Record<string, unknown>)[k] = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  return el;
}

export class ApiError extends Error {
  constructor(
    msg: string,
    readonly status: number,
    readonly data: unknown,
  ) {
    super(msg);
  }
}

/** Admin membuka bank soal milik guru lain: semua panggilan /questions diarahkan ke pemiliknya. Dibersihkan saat pindah halaman. */
let pemilik = '';
export const getPemilik = () => pemilik;
export function setPemilik(id = '') {
  pemilik = id;
}

/**
 * Ingatan halaman (hanya di memori tab, hilang saat ditutup atau keluar): menu yang pernah dibuka langsung tampil dari sini,
 * lalu disegarkan di belakang layar. Setiap perubahan data (POST/PUT/PATCH/DELETE) mengosongkannya, jadi hasil simpan selalu
 * dibaca ulang dari server. Pantauan langsung (/sessions/:id) tidak pernah diingat.
 */
const BOLEH_INGAT = /^\/(sessions|siswa|arsip|guru|questions\/paket(?:\?.*)?|questions\?.*|sessions\/[0-9a-f-]{36}\/hasil)$/;
const ingatan = new Map<string, string>();
const berjalan = new Map<string, Promise<string>>();
let versiData = 0;
export function lupakanData() {
  versiData++;
  ingatan.clear();
  berjalan.clear();
}
/** Gambar ulang sesudah data disegarkan memakai data itu apa adanya, supaya tidak mengecek berputar-putar. */
let sedangGambarUlang = false;
export const setGambarUlang = (v: boolean) => void (sedangGambarUlang = v);
/** Dipanggil bila data yang sudah tampil ternyata berubah di server. */
let saatBerubah: (path: string) => void = () => undefined;
export const pantauPerubahan = (fn: (path: string) => void) => void (saatBerubah = fn);

function ambilTeks(path: string): Promise<string> {
  const ada = berjalan.get(path);
  if (ada) return ada;
  const v = versiData;
  const p = kirim(path).then((d) => {
    const teks = JSON.stringify(d);
    if (v === versiData) {
      if (ingatan.size > 60) ingatan.delete(ingatan.keys().next().value!);
      ingatan.set(path, teks);
    }
    return teks;
  });
  berjalan.set(path, p);
  const selesai = () => void (berjalan.get(path) === p && berjalan.delete(path));
  p.then(selesai, selesai);
  return p;
}
const denganPemilik = (path: string) => (pemilik && path.startsWith('/questions') ? `${path}${path.includes('?') ? '&' : '?'}pemilik=${pemilik}` : path);

/** Muat lebih dulu supaya siap saat dibuka; gagal pun tidak apa-apa. */
export function siapkan(path: string) {
  if (getToken() && BOLEH_INGAT.test(path) && !ingatan.has(path)) void ambilTeks(path).catch(() => undefined);
}

/** `segar` = jangan pakai ingatan (untuk data yang langsung dipakai menyimpan sesuatu). */
export async function api<T = unknown>(path: string, init: RequestInit & { json?: unknown; segar?: boolean } = {}): Promise<T> {
  const { segar, ...rest } = init;
  path = denganPemilik(path);
  if ((rest.method ?? 'GET') !== 'GET') {
    lupakanData();
    try {
      return await kirim<T>(path, rest);
    } finally {
      lupakanData(); // bacaan yang berangkat selagi menyimpan bisa berisi data lama
    }
  }
  if (segar || !BOLEH_INGAT.test(path)) return kirim<T>(path, rest);
  const ada = ingatan.get(path);
  if (!ada) return JSON.parse(await ambilTeks(path)) as T;
  if (!sedangGambarUlang) {
    const v = versiData;
    void ambilTeks(path).then((teks) => v === versiData && teks !== ada && saatBerubah(path), () => undefined);
  }
  return JSON.parse(ada) as T;
}

async function kirim<T = unknown>(path: string, init: RequestInit & { json?: unknown; tetap?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  let body = init.body;
  if (init.json !== undefined) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(init.json);
  }
  const tok = getToken();
  if (tok) headers.authorization = `Bearer ${tok}`;
  let res: Response;
  try {
    res = await fetch(apiUrl(path), { ...init, headers, body, credentials: 'same-origin' });
  } catch {
    throw new ApiError(`Server Djawas EduPlay belum bisa dihubungi (${SERVER_URL || location.origin}). Bila server baru dinyalakan, tunggu ±1 menit lalu muat ulang.`, 0, null);
  }
  const ct = res.headers.get('content-type') ?? '';
  const data = ct.includes('json') ? await res.json() : null;
  if (!res.ok) {
    if (res.status === 401 && !init.tetap && !path.startsWith('/auth/login')) {
      setToken('');
      location.hash = '#/masuk';
    }
    const d = data as { error?: string; errors?: string[] } | null;
    throw new ApiError(d?.error ?? d?.errors?.join(' · ') ?? `Galat ${res.status}`, res.status, data);
  }
  return data as T;
}

/** Unduh file dari API (ekspor/templat) dengan token guru. */
export async function download(path: string, fallbackName: string, saveAs?: string) {
  const res = await fetch(apiUrl(path), { headers: getToken() ? { authorization: `Bearer ${getToken()}` } : {}, credentials: 'same-origin' });
  if (!res.ok) throw new Error(res.status === 401 ? 'Sesi login habis. Silakan masuk lagi.' : `Gagal mengunduh (${res.status})`);
  const cd = res.headers.get('content-disposition') ?? '';
  const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
  const name = saveAs ?? (m ? decodeURIComponent(m[1]!) : fallbackName);
  const url = URL.createObjectURL(await res.blob());
  const a = h('a', { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function toast(text: string, isErr = false) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const el = h('div', { class: `toast${isErr ? ' err' : ''}`, role: 'status' }, text);
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

export function btn(label: string, cls: string, onClick: () => void | Promise<void>, attrs: Attrs = {}) {
  const b = h('button', { type: 'button', class: `btn ${cls}`, ...attrs }, label);
  b.addEventListener('click', async () => {
    b.disabled = true;
    try {
      await onClick();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Terjadi kesalahan', true);
    } finally {
      b.disabled = false;
    }
  });
  return b;
}

export function fmtDate(v: string | null | undefined) {
  if (!v) return '—';
  return new Date(v).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** Pembersih saat pindah halaman (socket, timer). */
let cleanups: (() => void)[] = [];
export function onLeave(fn: () => void) {
  cleanups.push(fn);
}
export function runLeave() {
  for (const fn of cleanups) {
    try {
      fn();
    } catch {
      /* abaikan */
    }
  }
  cleanups = [];
  pemilik = '';
}

/** `sticky` = ketukan di luar kotak tidak menutup (isian guru tidak hilang karena salah sentuh). */
export function modal(content: HTMLElement, sticky = false) {
  const m = h('div', { class: 'modal', onclick: (e: Event) => !sticky && e.target === m && m.remove() }, content);
  document.body.appendChild(m);
  return { close: () => m.remove() };
}

/** Tabel data seperti di aplikasi CBT: di layar HP setiap baris menjadi kartu (memakai data-label). */
export function tabel(heads: string[], rows: { cells: (Node | string | number | null)[]; attrs?: Attrs }[], angka: string[] = []): HTMLElement {
  const cls = (i: number) => (angka.includes(heads[i]!) ? 'angka' : '');
  return h(
    'div',
    { class: 'tablewrap' },
    h(
      'table',
      { class: 'data' },
      h('thead', null, h('tr', null, ...heads.map((t, i) => h('th', { class: cls(i) }, t)))),
      h('tbody', null, ...rows.map((r) => h('tr', r.attrs ?? null, ...r.cells.map((c, i) => h('td', { class: cls(i), 'data-label': heads[i] }, c))))),
    ),
  );
}

export const angka = (n: number) => String(n).replace('.', ',');
/** Dialog berisi formulir; galat dari server tampil di dalamnya, isian guru tidak hilang. */
export function formDialog(title: string, isi: (Node | null)[], label: string, simpan: () => Promise<void>, lebar = '34rem') {
  const err = h('p', { class: 'err', role: 'alert' });
  const kirim = h('button', { type: 'submit', class: 'btn utama' }, label);
  const form = h('form', { class: 'card col', style: `width:min(${lebar},100%)`, novalidate: true }, h('h2', null, title), ...isi, err, h('div', { class: 'kaki-dialog' }, btn('Batal', '', () => m.close()), kirim));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.textContent = '';
    kirim.disabled = true;
    try {
      await simpan();
      m.close();
    } catch (x) {
      err.textContent = (x as Error).message;
    } finally {
      kirim.disabled = false;
    }
  });
  const m = modal(form, true);
  form.querySelector<HTMLElement>('input, select, textarea')?.focus();
  return { ...m, kirim, err };
}
export function field(label: string, input: HTMLElement, hint?: string) {
  return h('label', { class: 'f' }, label, input, hint ? h('small', null, hint) : null);
}
/** Robot untuk kolom password: matanya terpejam saat password tersembunyi, menyala saat password terlihat. */
const ROBOT =
  '<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><path d="M16 8V4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle class="lampu" cx="16" cy="3.8" r="2.3"/><rect x="1.8" y="14" width="4.5" height="8" rx="2" fill="currentColor"/><rect x="25.7" y="14" width="4.5" height="8" rx="2" fill="currentColor"/><rect x="5" y="8" width="22" height="20" rx="6.5" class="kepala"/><rect x="8" y="12" width="16" height="9" rx="4.5" class="layar"/><g class="buka"><circle cx="12.3" cy="16.5" r="2.5"/><circle cx="19.7" cy="16.5" r="2.5"/></g><path class="pejam" d="M10 16.2q2.3 2.2 4.6 0M17.4 16.2q2.3 2.2 4.6 0"/><path class="mulut" d="M12.8 24.3h6.4"/></svg>';
/** Kolom password dengan ikon robot untuk melihat ketikan. Kembaliannya: kotak untuk ditampilkan dan isiannya. */
export function sandi(name: string, attrs: Attrs = {}) {
  const i = h('input', { class: 'in', type: 'password', 'data-field': name, autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', ...attrs });
  const robot = h('button', { type: 'button', 'data-lihat': '', 'aria-pressed': 'false', 'aria-label': 'Lihat password' });
  robot.innerHTML = ROBOT;
  robot.addEventListener('click', () => {
    const buka = i.type === 'password';
    i.type = buka ? 'text' : 'password';
    robot.setAttribute('aria-pressed', String(buka));
    robot.setAttribute('aria-label', buka ? 'Sembunyikan password' : 'Lihat password');
  });
  return { el: h('span', { class: 'sandi' }, i, robot), i };
}
export function input(name: string, attrs: Attrs = {}) {
  return h('input', { class: 'in', 'data-field': name, autocomplete: 'off', ...attrs });
}
