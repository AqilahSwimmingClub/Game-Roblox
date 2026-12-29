/** Siswa simulasi untuk Mode Demo: berkendara ke misi, menjawab soal, dan mengumpulkan uang. Hanya untuk database lokal. */
import { sisaWaktu } from '../../../ekspedisi/src/aturan.js';
import { KelasSimulasi as Dasar } from '../../../racing/src/data/bot.js';
import { soalBerikut } from '../../../racing/src/data/aturan.js';
import { PEMBALAP } from '../../../racing/src/data/pembalap.js';
import { KENDARAAN, jelajah, nomorKendaraan } from '../gerak/kendaraan.js';
import { peta } from '../peta/peta.js';
import { HALTE } from '../peta/zona.js';
import { antreanSoal, batasJalanan } from './aturan.js';
import { susunMisi } from './misi.js';
import { bacaKota, tulisKota } from './pos.js';

/** Pendaftaran bot sama dengan Djawas Racing; yang berbeda caranya bergerak. */
export class KelasSimulasi extends Dasar {
  async lanjut() {
    const s = this.sesi;
    const [peserta, soal, kunci, jawab, pos, meta] = await Promise.all(['peserta', 'soal', 'kunci', 'jawab', 'pos', 'meta'].map((k) => s.toko.baca(`${s.akar}/${k}`)));
    Object.assign(this, { soal: soal ?? {}, kunci: kunci ?? {}, meta });
    const id = Object.keys(this.soal);
    const P = peta();
    const h = HALTE.find((x) => x.zona === meta?.zona) ?? HALTE[0];
    const e = P.simpang[h.id].ruas[0];
    for (const [uid, p] of Object.entries(peserta ?? {})) {
      if (!uid.startsWith('bot-') || this.bot.some((x) => x.uid === uid)) continue;
      const n = Number(uid.slice(4)) - 1;
      const q = pos?.[uid] ? bacaKota(pos[uid]) : null;
      const g = P.titik(e, Math.min(e.total - 8, 14 + n * 6), (n % 2 ? 1 : -1) * e.lebar * 0.22);
      this.bot.push({
        uid, absen: p.absen, k: (n * 7 + 3) % PEMBALAP.length, cat: n % 5, kd: [0, 1, 9, 10, 2, 3, 7][n % 7], x: q?.x ?? g.x, y: q?.y ?? g.y, z: q?.z ?? g.z, a: q?.a ?? g.a, v: 0, uang: q?.uang ?? 0,
        laju: 22 + ((n * 5) % 9), pintar: 0.45 + ((n * 7) % 10) / 20, jawab: { ...jawab?.[uid] }, antre: antreanSoal(id, uid), kuis: 0, kena: 0, no: 0, titik: null,
        misi: susunMisi({ jumlah: id.length, kunci: `${s.kode}-${p.absen}`, zona: meta?.zona, detik: ((meta?.durasi ?? 30) * 60) / Math.max(1, id.length) }),
      });
    }
    this.stop ??= [s.pantau('meta', (m) => (this.meta = m)), s.pantau('pos', (v) => this.#lihat(v ?? {}))];
    this.jam ??= setInterval(() => this.#langkah(), 1000);
  }
  /** Roket dari pemain sungguhan mengenai bot. */
  #lihat(v) {
    this.catat ??= {};
    for (const [uid, t] of Object.entries(v)) {
      const o = uid.startsWith('bot-') ? null : bacaKota(t);
      if (!o) continue;
      this.orang = { ...this.orang, [uid]: o };
      if (o.ev?.jenis !== 'r' || this.catat[uid] === o.ev.no) continue;
      this.catat[uid] = o.ev.no;
      const x = this.bot.find((y) => y.absen === o.ev.absen);
      if (x) x.kena = 3;
    }
  }
  #langkah() {
    const m = this.meta;
    if (!m || m.status === 'selesai') return this.henti();
    const kirim = {};
    const kini = this.sesi.sekarang();
    for (const b of this.bot) {
      if (m.status === 'lobi') {
        if (b.pernah) continue;
      } else if (m.status !== 'berjalan' || kini < m.mulai + 3400 || sisaWaktu(m, kini) <= 0) continue;
      else this.#maju(b);
      b.pernah = true;
      const s = b.kuis > 0 ? 'q' : b.kena > 0 ? 'x' : b.selesai ? 'f' : 'n';
      kirim[`${this.sesi.akar}/pos/${b.uid}`] = tulisKota({ ...b, s, misi: Object.keys(b.jawab).length, ev: b.evSisa > 0 ? b.ev : null });
    }
    if (Object.keys(kirim).length) void this.sesi.toko.perbarui(kirim);
  }
  #maju(b) {
    const P = peta();
    if (b.evSisa > 0) b.evSisa--;
    if (b.kena > 0) return void (b.kena--, (b.v = 0));
    if (b.kuis > 0) {
      b.v = 0;
      if (--b.kuis === 0) void this.#jawab(b);
      return;
    }
    if (b.menunggu) return;
    if (!b.titik) {
      const no = Object.keys(b.jawab).length;
      const m = b.misi[no];
      const t = m ? m.tahap.at(-1) : HALTE.map((h) => P.simpang[h.id])[Math.floor(Math.random() * HALTE.length)];
      b.selesai = !m;
      // kendaraan darat saja: rutenya mengikuti jalan
      if (m) b.kd = KENDARAAN[nomorKendaraan(m.kendaraan)].medan === 'udara' ? 0 : nomorKendaraan(m.kendaraan);
      const r = P.rute(b.x, b.z, t.x, t.z, b.y + 1);
      b.titik = r.titik.slice(1);
      b.cepat = jelajah(r.jarak);
    }
    let sisa = Math.min(b.laju, KENDARAAN[b.kd].vmaks) * (b.cepat ?? 1) * (0.85 + Math.random() * 0.3);
    b.v = sisa;
    while (sisa > 0 && b.titik.length) {
      const [x, y, z] = b.titik[0];
      const d = Math.hypot(x - b.x, z - b.z);
      if (d > 0.2) b.a = Math.atan2(x - b.x, z - b.z);
      const f = d > 0 ? Math.min(1, sisa / d) : 1;
      b.x += (x - b.x) * f;
      b.y += (y - b.y) * f;
      b.z += (z - b.z) * f;
      sisa -= d;
      if (f >= 1) b.titik.shift();
    }
    if (Math.random() < 0.12) b.uang = Math.min(b.uang + 5, batasJalanan(Object.keys(b.jawab).length, b.antre.length));
    if (b.titik.length) return;
    b.titik = null;
    if (!b.selesai) b.kuis = 4 + Math.floor(Math.random() * 7);
  }
  async #jawab(b) {
    const id = soalBerikut(b.antre, b.jawab);
    if (!id) return;
    const { tipe, opsi } = this.soal[id];
    const k = this.kunci[id].k;
    const benar = Math.random() < b.pintar;
    const salah = tipe === 'pg' ? [...'ABCDEF'.slice(0, opsi.length)].find((h) => h !== k && Math.random() < 0.6) ?? (k === 'A' ? 'B' : 'A') : tipe === 'bs' ? k.replace(/[BS]/, (c) => (c === 'B' ? 'S' : 'B')) : 'A';
    b.menunggu = true;
    const r = await this.sesi.jawab(id, benar ? k : salah, false, b.uid).catch(() => null);
    b.menunggu = false;
    if (!r) return void (b.kuis = 3);
    b.jawab[id] = r.catatan;
    // sesekali meluncurkan roket ke pemain sungguhan yang dekat
    const dekat = Object.entries(this.orang ?? {}).find(([, o]) => o.s === 'n' && Math.hypot(o.x - b.x, o.z - b.z) < 140);
    if (r.benar && dekat && Math.random() < 0.3) {
      const p = await this.sesi.toko.baca(`${this.sesi.akar}/peserta/${dekat[0]}`);
      if (p) Object.assign(b, { ev: { jenis: 'r', no: ++b.no % 36, absen: p.absen }, evSisa: 4 });
    }
  }
}
