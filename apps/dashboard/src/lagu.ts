/**
 * Lagu Juara: guru memilih berkas lagu miliknya di perangkat ini. Berkas disimpan di browser ini saja (IndexedDB),
 * tidak diunggah ke server dan tidak dikirim ke HP siswa. Saat podium ditampilkan, lagu diputar dari perangkat guru
 * tepat ketika juara 1 diumumkan, dan musik latar di HP siswa berhenti supaya tidak bertabrakan.
 */
import { PODIUM_LEAD_MS, podiumTimeline } from '@eduverse/shared';
import { h, api, btn, modal, toast } from './lib.js';

interface Lagu {
  nama: string;
  blob: Blob;
  mulai: number;
}
const store = <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) =>
  new Promise<T>((res, rej) => {
    const open = indexedDB.open('eduverse-lagu', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('lagu');
    open.onerror = () => rej(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('lagu', mode);
      const r = fn(tx.objectStore('lagu'));
      tx.oncomplete = () => (open.result.close(), res(r.result));
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error);
    };
  });
const baca = () => store<Lagu | undefined>('readonly', (s) => s.get('juara')).catch(() => undefined);

let audio: HTMLAudioElement | null = null;
let bar: HTMLElement | null = null;
let timer = 0;
function berhenti() {
  clearTimeout(timer);
  if (audio) {
    audio.pause();
    URL.revokeObjectURL(audio.src);
  }
  audio = null;
  bar?.remove();
  bar = null;
}
function siapkan(l: Lagu) {
  berhenti();
  const a = new Audio(URL.createObjectURL(l.blob));
  a.addEventListener('loadedmetadata', () => l.mulai < a.duration && (a.currentTime = l.mulai), { once: true });
  a.addEventListener('ended', berhenti);
  audio = a;
  return a;
}

/** Tampilkan podium di HP siswa; bila guru punya Lagu Juara, jadwalkan lagunya. */
export async function tampilkanPodium<T extends { students: unknown[] }>(id: string, jumlahJuara: number): Promise<T> {
  const lagu = await baca();
  const a = lagu ? siapkan(lagu) : null;
  if (a) {
    // Browser HP hanya mengizinkan suara yang dimulai dari ketukan: buka izinnya sekarang, bunyikan nanti
    a.muted = true;
    await a.play().catch(() => undefined);
  }
  try {
    const r = await api<{ live: T }>(`/sessions/${id}/podium`, { method: 'POST', json: { laguGuru: !!a } });
    if (a && lagu) {
      const juara = podiumTimeline(Array.from({ length: jumlahJuara }, (_, i) => ({ rank: i + 1 }))).find((e) => e.phase === 'juara1')?.at ?? 0;
      a.pause();
      bar = h('div', { class: 'lagu-bar', role: 'status' }, h('span', null, `🎵 ${lagu.nama} diputar saat juara 1 diumumkan`), btn('Hentikan lagu', 'kecil', berhenti));
      document.body.appendChild(bar);
      timer = window.setTimeout(() => {
        if (audio !== a) return;
        a.muted = false;
        a.currentTime = lagu.mulai;
        a.play().catch(() => {
          berhenti();
          toast('Lagu tidak bisa diputar di perangkat ini. Coba pilih ulang berkasnya.', true);
        });
      }, PODIUM_LEAD_MS + juara * 1000);
    }
    return r.live;
  } catch (e) {
    berhenti();
    throw e;
  }
}

export async function pilihLagu() {
  const lama = await baca();
  const err = h('div', { class: 'err' });
  const file = h('input', { class: 'in', type: 'file', accept: 'audio/*', 'data-field': 'lagu' }) as HTMLInputElement;
  const mulai = h('input', { class: 'in', type: 'number', min: 0, max: 900, step: 1, value: String(lama?.mulai ?? 0), 'data-field': 'mulai' }) as HTMLInputElement;
  const isi = (): Lagu | null => {
    const f = file.files?.[0];
    const blob = f ?? lama?.blob;
    if (!blob) return (err.textContent = 'Pilih berkas lagunya dulu.'), null;
    if (f && f.size > 30 * 1024 * 1024) return (err.textContent = 'Berkas terlalu besar (maksimal 30 MB).'), null;
    err.textContent = '';
    return { nama: f?.name ?? lama!.nama, blob, mulai: Math.max(0, Number(mulai.value) || 0) };
  };
  const tutup = () => (berhenti(), m.close());
  const m = modal(
    h(
      'div',
      { class: 'card col', style: 'max-width:560px' },
      h('h2', null, 'Lagu Juara'),
      h('p', null, 'Pilih lagu dari perangkat ini. Lagunya diputar dari perangkat ini saat juara 1 diumumkan, jadi sambungkan ke speaker kelas. Musik di HP siswa otomatis berhenti.'),
      lama ? h('p', { class: 'muted' }, `Lagu sekarang: ${lama.nama}`) : null,
      h('label', { class: 'f' }, 'Berkas lagu (MP3, M4A, …)', file),
      h('label', { class: 'f' }, 'Mulai dari detik ke- (misalnya langsung ke bagian reff)', mulai),
      h('p', { class: 'muted' }, 'Berkas hanya tersimpan di browser ini, tidak diunggah. Pakai lagu yang memang boleh kamu putar.'),
      err,
      h(
        'div',
        { class: 'row' },
        btn('Simpan', 'utama', async () => {
          const l = isi();
          if (!l) return;
          await store('readwrite', (s) => s.put(l, 'juara'));
          tutup();
          toast('Lagu Juara disimpan');
        }),
        btn('Dengarkan', 'putih', async () => {
          const l = isi();
          if (l) await siapkan(l).play().catch(() => (err.textContent = 'Berkas ini tidak bisa diputar. Coba MP3.'));
        }),
        lama
          ? btn('Hapus lagu', 'merah', async () => {
              await store('readwrite', (s) => s.delete('juara'));
              tutup();
              toast('Kembali memakai musik bawaan game');
            })
          : null,
        btn('Batal', 'putih', tutup),
      ),
    ),
    true,
  );
}
