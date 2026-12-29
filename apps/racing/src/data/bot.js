/** Pembalap simulasi (AI) untuk Mode Demo: melaju, menjawab kuis, dan memakai item. Hanya untuk database lokal. */
import { BENDA } from '../balap/rintangan.js';
import { sisaWaktu, statusMisi } from '../../../ekspedisi/src/aturan.js';
import { NAMA_BOT } from '../../../ekspedisi/src/data/bot-dasar.js';
import { grid, jatahSoal } from '../atur.js';
import { PEMBALAP } from './pembalap.js';
import { arenaCup } from '../dunia/arena.js';
import { Lintasan } from '../dunia/lintasan.js';
import { PUTARAN, antreanSoal, soalBerikut } from './aturan.js';
import { bacaKart, tulisKart } from './pos.js';

const jalan = new Map();
/** Lintasan tiap arena; dihitung sekali. */
export const lintasanCup = (cup, i) => {
  const a = arenaCup(cup, i);
  if (!jalan.has(a.id)) jalan.set(a.id, new Lintasan(a));
  return jalan.get(a.id);
};
const ada = (v) => Object.values(v ?? {});

export class KelasSimulasi {
  constructor(sesi) {
    this.sesi = sesi;
    this.bot = [];
  }
  async isi(n, meta) {
    const lama = (await this.sesi.toko.baca(`${this.sesi.akar}/peserta`)) ?? {};
    const dipakai = new Set(ada(lama).map((p) => p.absen));
    const tim = meta.mode === 'kelompok' ? meta.tim : null;
    const tulis = {};
    for (let i = 0, absen = 1; i < Math.min(n, NAMA_BOT.length); i++) {
      const uid = `bot-${i + 1}`;
      if (lama[uid]) continue;
      while (dipakai.has(absen)) absen++;
      dipakai.add(absen);
      tulis[`${this.sesi.akar}/peserta/${uid}`] = { nama: NAMA_BOT[i], absen, ...(tim ? { tim: tim[i % tim.length] } : {}) };
      tulis[`${this.sesi.akar}/absen/${absen}`] = uid;
      tulis[`${this.sesi.akar}/hadir/${uid}`] = true;
    }
    await this.sesi.toko.perbarui(tulis);
    await this.lanjut();
  }
  async lanjut() {
    const s = this.sesi;
    const [peserta, soal, kunci, jawab, pos, meta] = await Promise.all(['peserta', 'soal', 'kunci', 'jawab', 'pos', 'meta'].map((k) => s.toko.baca(`${s.akar}/${k}`)));
    Object.assign(this, { soal: soal ?? {}, kunci: kunci ?? {}, meta });
    for (const [uid, p] of Object.entries(peserta ?? {})) {
      if (!uid.startsWith('bot-') || this.bot.some((x) => x.uid === uid)) continue;
      const n = Number(uid.slice(4)) - 1;
      const q = pos?.[uid] ? bacaKart(pos[uid]) : null;
      const g = grid(n + 1);
      this.bot.push({
        uid, absen: p.absen, tim: p.tim, k: (n * 7 + 3) % PEMBALAP.length, a: q?.a ?? 0, d: q?.d ?? g.d, l: q?.l ?? g.l, g, v: 0, fin: q?.fin ?? [0, 0, 0, 0],
        laju: 24.5 + ((n * 5) % 11) * 0.62, pintar: 0.45 + ((n * 7) % 10) / 20, jalur: ((n * 3) % 5) - 2, jawab: { ...jawab?.[uid] }, antre: antreanSoal(Object.keys(this.soal), uid), kuis: 0, kena: 0, turbo: 0, tunggu: 0, no: 0,
      });
    }
    this.stop ??= [
      s.pantau('meta', (m) => (this.meta = m)),
      s.pantau('pos', (v) => this.#lawan(v ?? {})),
    ];
    this.jam ??= setInterval(() => this.#langkah(), 1000);
  }
  henti() {
    clearInterval(this.jam);
    this.jam = null;
    this.stop?.forEach((f) => f());
    this.stop = null;
    this.bot = [];
  }
  /** Item dari pembalap sungguhan yang mengenai bot. */
  #lawan(v) {
    this.catat ??= {};
    for (const [uid, t] of Object.entries(v)) {
      if (uid.startsWith('bot-')) continue;
      const o = bacaKart(t);
      if (!o) continue;
      this.orang = { ...this.orang, [uid]: o };
      if (!o.ev || this.catat[uid] === o.ev.no) continue;
      this.catat[uid] = o.ev.no;
      if (o.ev.jenis === 'r') {
        const x = this.bot.find((y) => y.absen === o.ev.absen);
        if (x) x.kena = 3;
      } else (this.jeli ??= []).push({ ...o.ev, a: o.a, sisa: 40 });
    }
  }
  #langkah() {
    const m = this.meta;
    if (!m || m.status === 'selesai') return this.henti();
    const kirim = {};
    const kini = this.sesi.sekarang();
    const jumlah = Object.keys(this.soal).length;
    this.jeli = (this.jeli ?? []).filter((j) => --j.sisa > 0);
    for (const [i, b] of this.bot.entries()) {
      if (m.status === 'lobi') {
        if (b.pernah) continue;
      } else if (m.status !== 'berjalan' || kini < m.mulai + 3400 || sisaWaktu(m, kini) <= 0) continue;
      else this.#maju(b, i, m, kini, jumlah);
      b.pernah = true;
      const s = b.fin[3] ? 'f' : b.kuis > 0 ? 'q' : b.kena > 0 ? 'x' : b.perisai > 0 ? 's' : b.turbo > 0 ? 't' : 'n';
      kirim[`${this.sesi.akar}/pos/${b.uid}`] = tulisKart({ ...b, s });
    }
    if (Object.keys(kirim).length) void this.sesi.toko.perbarui(kirim);
  }
  #maju(b, i, m, kini, jumlah) {
    if (b.evSisa > 0 && --b.evSisa === 0) b.ev = null;
    if (b.perisai > 0) b.perisai--;
    if (b.fin[3]) {
      // Babak Ekstra: sisa soal dijawab satu per satu
      b.v = 0;
      if (--b.kuis <= 0) this.#jawab(b, 4 + Math.random() * 4);
      return;
    }
    if (b.tunggu > 0) {
      if (--b.tunggu === 0) Object.assign(b, { a: b.a + 1, d: b.g.d, l: b.g.l });
      return;
    }
    const L = lintasanCup(m.cup, b.a);
    const total = L.panjang * PUTARAN;
    if (b.kena > 0) (b.v = 7), b.kena--;
    else if (b.kuis > 0) {
      b.v = 7.5;
      if (--b.kuis === 0) this.#jawab(b);
    } else {
      if (b.turbo > 0) b.turbo--;
      b.v = Math.min(b.v + 14, b.laju * (b.turbo > 0 ? 1.32 : 1) * (0.95 + Math.random() * 0.1));
    }
    const dulu = b.d;
    b.d += b.v;
    // kadang tersandung rintangan, seperti pemain sungguhan
    if (!b.kuis && !b.kena && b.perisai <= 0 && L.rintangan.some((r) => BENDA.includes(r.j) && r.j !== 'lewat' && r.d > dulu % L.panjang && r.d <= b.d % L.panjang) && Math.random() < 0.12) b.kena = 1;
    b.l += (b.jalur * 2.6 + Math.sin(b.d * 0.011 + i) * 1.6 - b.l) * 0.5;
    this.jeli = this.jeli.filter((j) => !(j.a === b.a && !b.kuis && j.d % L.panjang > dulu % L.panjang && j.d % L.panjang < b.d % L.panjang && Math.abs(j.l - b.l) < 1.6 && ((b.kena = 2), true)));
    if (!b.kuis && !b.kena && [...L.lewat('kotak', dulu, b.d)].length) {
      const sudah = b.antre.filter((id) => statusMisi(b.jawab[id], false).selesai).length;
      if (sudah < jatahSoal(jumlah, b.a, b.d / total) && soalBerikut(b.antre, b.jawab)) b.kuis = 3 + Math.floor(Math.random() * 5);
      else this.#item(b);
    }
    if (b.d >= total) {
      b.fin[b.a] = Math.max(1, kini - m.mulai);
      b.d = total;
      b.v = 0;
      if (b.a < 3) b.tunggu = 7;
      else b.kuis = 4;
    }
  }
  /** Bot memakai item secukupnya, supaya pemain sungguhan tetap bisa menang. */
  #item(b) {
    const r = Math.random();
    const depan = Object.entries(this.orang ?? {}).find(([, o]) => o.a === b.a && o.d > b.d && o.d - b.d < 90 && o.s === 'n');
    if (r < 0.16 && depan) {
      void this.sesi.toko.baca(`${this.sesi.akar}/peserta/${depan[0]}`).then((p) => {
        if (p && (!b.tim || p.tim !== b.tim)) Object.assign(b, { ev: { jenis: 'r', no: ++b.no % 36, absen: p.absen }, evSisa: 4 });
      });
    } else if (r < 0.3) Object.assign(b, { ev: { jenis: 'b', no: ++b.no % 36, d: b.d - 4, l: b.l }, evSisa: 4 });
    else if (r < 0.7) b.turbo = 2;
    else b.perisai = 6;
  }
  async #jawab(b, lagi = 0) {
    b.kuis = 0;
    const id = soalBerikut(b.antre, b.jawab);
    if (!id) return void (b.kuis = 1e9);
    const { tipe, opsi } = this.soal[id];
    const k = this.kunci[id].k;
    const benar = Math.random() < b.pintar;
    const salah = tipe === 'pg' ? [...'ABCDEF'.slice(0, opsi.length)].find((h) => h !== k && Math.random() < 0.6) ?? (k === 'A' ? 'B' : 'A') : tipe === 'bs' ? k.replace(/[BS]/, (c) => (c === 'B' ? 'S' : 'B')) : 'A';
    b.jawab[id] = { h1: benar };
    if (lagi) b.kuis = lagi;
    const r = await this.sesi.jawab(id, benar ? k : salah, false, b.uid).catch(() => null);
    if (r?.benar && !lagi) this.#item(b);
  }
}
