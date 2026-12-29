/**
 * Mode Demo: database kecil di dalam browser dengan cara pakai yang sama seperti Firebase.
 * Tab guru dan tab siswa di perangkat yang sama saling terhubung lewat BroadcastChannel; isinya disimpan di localStorage.
 */
import { AWALAN } from './nama.js';

const KUNCI = `${AWALAN}.demo`;
export const TANDA_WAKTU = { '.sv': 'timestamp' };
const pecah = (p) => p.split('/').filter(Boolean);
const kosong = (v) => v === null || v === undefined || (typeof v === 'object' && !Object.keys(v).length);

export class TokoLokal {
  jenis = 'demo';
  constructor(simpan = globalThis.localStorage, saluran = globalThis.BroadcastChannel ? new BroadcastChannel(KUNCI) : null, uid) {
    this.simpan = simpan;
    this.saluran = saluran;
    this.pendengar = new Set();
    this.uid = uid;
    this.#muat();
    if (saluran)
      saluran.onmessage = ({ data }) => {
        // tab baru meminta keadaan terbaru; localStorage antar-tab bisa terlambat, jadi isinya dikirim langsung
        if (data === 'minta') Object.keys(this.pohon).length && saluran.postMessage({ pohon: this.pohon });
        else if (data.pohon) this.segarkan?.(data.pohon);
        else {
          for (const [p, v] of data) this.#pasang(p, v);
          this.#kabari(data.map(([p]) => p));
        }
      };
    globalThis.addEventListener?.('pagehide', () => {
      this.putus?.forEach((p) => this.tulis(p, null));
      this.#tulisSimpanan();
    });
  }
  /** Menunggu tab lain (bila ada) mengirim keadaan terbarunya. */
  async siap() {
    if (this.saluran)
      await new Promise((ok) => {
        this.segarkan = (pohon) => {
          this.segarkan = null;
          this.pohon = pohon;
          ok();
        };
        this.saluran.postMessage('minta');
        setTimeout(ok, 400);
      });
    return this.uid;
  }
  #muat() {
    try {
      this.pohon = JSON.parse(this.simpan?.getItem(KUNCI) ?? '{}');
    } catch {
      this.pohon = {};
    }
  }
  sekarang() {
    return Date.now();
  }
  pantauSambungan(cb) {
    cb(true);
    return () => {};
  }
  ambil(p) {
    let n = this.pohon;
    for (const k of pecah(p)) n = n?.[k];
    return kosong(n) ? null : n;
  }
  async baca(p) {
    return structuredClone(this.ambil(p));
  }
  async tulis(p, v) {
    await this.perbarui({ [p]: v });
  }
  /** Beberapa jalur sekaligus. Penilaian jawaban ditolak bila tidak cocok dengan kunci, sama seperti aturan Firebase. */
  async perbarui(isi) {
    const waktu = Date.now();
    const daftar = Object.entries(isi).map(([p, v]) => [p, JSON.parse(JSON.stringify(v ?? null), (_, x) => (x && typeof x === 'object' && x['.sv'] === 'timestamp' ? waktu : x))]);
    for (const [p, v] of daftar) {
      const m = /^sesi\/(\w+)\/jawab\/([^/]+)\/([^/]+)\/h([12])$/.exec(p);
      if (m && v !== (this.ambil(`sesi/${m[1]}/kunci/${m[3]}/k`) === this.ambil(`sesi/${m[1]}/jawab/${m[2]}/${m[3]}/p${m[4]}`))) throw Object.assign(new Error('ditolak'), { code: 'PERMISSION_DENIED' });
    }
    for (const [p, v] of daftar) this.#pasang(p, v);
    this.saluran?.postMessage(daftar);
    this.#kabari(daftar.map(([p]) => p));
  }
  /** cb(nilai) sekarang dan setiap kali isi jalur itu berubah. */
  pantau(p, cb) {
    const d = { p: pecah(p).join('/'), cb };
    this.pendengar.add(d);
    queueMicrotask(() => this.pendengar.has(d) && cb(structuredClone(this.ambil(p))));
    return () => this.pendengar.delete(d);
  }
  /** HP yang sama dipakai siswa lain: tanda pengenal baru, jawaban siswa sebelumnya tidak tersentuh. */
  async gantiIdentitas() {
    for (const p of this.putus ?? []) await this.tulis(p, null);
    this.putus?.clear();
    this.uid = `s${Math.random().toString(36).slice(2, 10)}`;
    globalThis.sessionStorage?.setItem(`${AWALAN}.uid`, this.uid);
  }
  saatPutus(p) {
    (this.putus ??= new Set()).add(p);
  }
  #pasang(p, v) {
    const k = pecah(p);
    const akhir = k.pop();
    let n = this.pohon;
    for (const x of k) n = n[x] && typeof n[x] === 'object' ? n[x] : (n[x] = {});
    if (kosong(v)) delete n[akhir];
    else n[akhir] = v;
    if (!/\/pos(\/|$)/.test(p) && !this.jadwal) this.jadwal = setTimeout(() => this.#tulisSimpanan(), 400);
  }
  #tulisSimpanan() {
    clearTimeout(this.jadwal);
    this.jadwal = null;
    try {
      this.simpan?.setItem(KUNCI, JSON.stringify(this.pohon));
    } catch {
      /* penuh: demo tetap jalan selama tab terbuka */
    }
  }
  #kabari(jalur) {
    for (const d of [...this.pendengar]) if (jalur.some((p) => p === d.p || p.startsWith(`${d.p}/`) || d.p.startsWith(`${p}/`))) d.cb(structuredClone(this.ambil(d.p)));
  }
}
/** Satu sesi demo saja yang disimpan; yang lama dibuang agar penyimpanan browser tidak penuh. */
export const bersihkanDemo = (toko) => toko.tulis('sesi', null);
