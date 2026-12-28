/** Siswa simulasi untuk Mode Demo: berjalan di jalan setapak ke titik misi, lalu menjawab. Hanya untuk database lokal. */
import { TIM, statusMisi } from '../aturan.js';
import { KARAKTER, tulisPosisi } from './karakter.js';
import { JALUR, JALUR_LAUT, MULAI, letakMisi, pijakan } from '../dunia/pulau.js';

const NAMA = 'Aisyah,Bagas,Citra,Dimas,Eka,Farhan,Gita,Hafiz,Intan,Joko,Kirana,Lutfi,Maya,Nanda,Oki,Putri,Qori,Rafi,Salma,Tegar,Umar,Vina,Wahyu,Xena,Yusuf,Zahra,Arif,Bunga,Candra,Dewi,Fajar,Hana,Ilham,Laras'.split(',');
/** Karakter tiap siswa simulasi, sesuai namanya. */
const PUTRA = new Set('Bagas,Dimas,Farhan,Hafiz,Joko,Lutfi,Oki,Rafi,Tegar,Umar,Wahyu,Yusuf,Arif,Candra,Fajar,Ilham'.split(','));
const nomor = (putra) => KARAKTER.flatMap((k, i) => ((k.jenis === 'putra') === putra ? [i] : []));
const [NOMOR_PUTRA, NOMOR_PUTRI] = [nomor(true), nomor(false).sort((a, b) => ((a * 7) % 17) - ((b * 7) % 17))];
const RUPA = NAMA.map((n, i) => {
  const putra = PUTRA.has(n);
  const urut = NAMA.slice(0, i).filter((m) => PUTRA.has(m) === putra).length;
  const daftar = putra ? NOMOR_PUTRA : NOMOR_PUTRI;
  return daftar[urut % daftar.length];
});

// ---------- jaring jalan ----------
const simpul = [];
const sambung = [];
for (const j of [...JALUR, ...JALUR_LAUT, [[10, -22], [10, -46]]]) {
  let sebelum = -1;
  for (let i = 0; i < j.length - 1; i++) {
    const [ax, az] = j[i];
    const [bx, bz] = j[i + 1];
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 4);
    for (let k = i ? 1 : 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n;
      const z = az + ((bz - az) * k) / n;
      let s = simpul.findIndex((p) => Math.hypot(p.x - x, p.z - z) < 1.2);
      if (s < 0) {
        s = simpul.push({ x, z }) - 1;
        sambung.push(new Set());
      }
      if (sebelum >= 0 && sebelum !== s) {
        sambung[s].add(sebelum);
        sambung[sebelum].add(s);
      }
      sebelum = s;
    }
  }
}
const dekat = (p) => simpul.reduce((b, s, i) => (Math.hypot(s.x - p.x, s.z - p.z) < Math.hypot(simpul[b].x - p.x, simpul[b].z - p.z) ? i : b), 0);
export function rute(dari, ke) {
  const a = dekat(dari);
  const b = dekat(ke);
  const asal = new Map([[a, -1]]);
  const antre = [a];
  while (antre.length && !asal.has(b)) {
    const s = antre.shift();
    for (const t of sambung[s]) if (!asal.has(t)) asal.set(t, s), antre.push(t);
  }
  const jalan = [{ x: ke.x, z: ke.z }];
  for (let s = b; s >= 0 && asal.has(s); s = asal.get(s)) jalan.unshift(simpul[s]);
  return jalan;
}

/** Majukan b sejauh `maju` meter menyusuri b.jalan. Berhenti begitu jaraknya habis di tengah ruas: sisa pembulatan tidak boleh diulang (bisa tanpa akhir). */
export function majukan(b, maju) {
  while (maju > 0 && b.jalan.length) {
    const t = b.jalan[0];
    const d = Math.hypot(t.x - b.x, t.z - b.z);
    if (d >= 0.01) b.arah = Math.atan2(t.x - b.x, t.z - b.z);
    if (d > maju) {
      b.x += ((t.x - b.x) * maju) / d;
      b.z += ((t.z - b.z) * maju) / d;
      return;
    }
    [b.x, b.z] = [t.x, t.z];
    maju -= d;
    b.jalan.shift();
  }
}

export class KelasSimulasi {
  constructor(sesi) {
    this.sesi = sesi;
    this.bot = [];
  }
  /** Daftarkan n siswa simulasi (nomor absen dari belakang agar tidak bentrok dengan siswa yang mencoba). */
  async isi(n, meta) {
    const ada = (await this.sesi.toko.baca(`${this.sesi.akar}/peserta`)) ?? {};
    const dipakai = new Set(Object.values(ada).map((p) => p.absen));
    const tim = meta.mode === 'kelompok' ? meta.tim : null;
    const tulis = {};
    for (let i = 0, absen = 1; i < Math.min(n, NAMA.length); i++) {
      const uid = `bot-${i + 1}`;
      if (ada[uid]) continue;
      while (dipakai.has(absen)) absen++;
      dipakai.add(absen);
      tulis[`${this.sesi.akar}/peserta/${uid}`] = { nama: NAMA[i], absen, ...(tim ? { tim: tim[i % tim.length] } : {}) };
      tulis[`${this.sesi.akar}/absen/${absen}`] = uid;
      tulis[`${this.sesi.akar}/hadir/${uid}`] = true;
    }
    await this.sesi.toko.perbarui(tulis);
    await this.lanjut();
  }
  /** Jalankan lagi semua bot yang sudah terdaftar (juga setelah halaman dimuat ulang). */
  async lanjut() {
    const s = this.sesi;
    const [peserta, soal, kunci, jawab, pos] = await Promise.all(['peserta', 'soal', 'kunci', 'jawab', 'pos'].map((k) => s.toko.baca(`${s.akar}/${k}`)));
    this.misi = letakMisi(soal ?? {});
    this.kunci = kunci ?? {};
    this.soal = soal ?? {};
    for (const uid of Object.keys(peserta ?? {})) {
      if (!uid.startsWith('bot-') || this.bot.some((b) => b.uid === uid)) continue;
      const i = this.bot.length;
      const [x, z] = pos?.[uid]?.split(',').map(Number) ?? [MULAI.x + Math.cos(i * 2.4) * (2 + (i % 5)), MULAI.z + Math.sin(i * 2.4) * (2 + (i % 5))];
      this.bot.push({ uid, karakter: RUPA[(Number(uid.slice(4)) - 1) % RUPA.length], tim: peserta[uid].tim, x, z, arah: i, pintar: 0.45 + ((i * 7) % 10) / 20, laju: 4.4 + ((i * 3) % 7) * 0.35, sisa: new Set(this.misi.filter((m) => !statusMisi(jawab?.[uid]?.[m.id], true).selesai).map((m) => m.id)), pikir: 0 });
    }
    this.stopMeta ??= s.pantau('meta', (m) => (this.meta = m));
    this.jam ??= setInterval(() => this.#langkah(), 1000);
  }
  henti() {
    clearInterval(this.jam);
    this.jam = null;
    this.bot = [];
  }
  #langkah() {
    const st = this.meta?.status;
    if (!this.meta || st === 'selesai') return this.henti();
    const kirim = {};
    for (const [i, b] of this.bot.entries()) {
      let gerak = 'd';
      if (st === 'lobi') {
        if (Math.random() < 0.12) [b.x, b.z, b.arah, gerak] = [MULAI.x + (Math.random() - 0.5) * 12, MULAI.z + (Math.random() - 0.5) * 9, Math.random() * 6, 'j'];
        else if (b.pernah) continue;
      } else if (st === 'berjalan') {
        // mode kelompok: soal yang sudah ditutup teman setim dilewati
        const milik = this.meta.milik?.[b.tim];
        if (milik) for (const id of b.sisa) if (typeof milik[id]?.b === 'boolean') b.sisa.delete(id);
        if (b.tuju && !b.sisa.has(b.tuju.id)) [b.tuju, b.jalan, b.pikir] = [null, null, 0];
        if (b.pikir > 0) {
          if (--b.pikir === 0) this.#jawab(b);
          continue;
        }
        if (!b.jalan) {
          const pilih = this.misi.filter((m) => b.sisa.has(m.id)).sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) + ((p.no * (i + 3)) % 9) * 6 - Math.hypot(q.x - b.x, q.z - b.z) - ((q.no * (i + 3)) % 9) * 6)[0];
          if (!pilih) continue;
          const a = (i / 8) * 6.28;
          b.tuju = pilih;
          b.jalan = rute(b, { x: pilih.x + Math.cos(a) * 1.7, z: pilih.z + Math.sin(a) * 1.7 });
        }
        const diAir = pijakan(b.x, b.z) < -1.2;
        const selam = diAir && b.tuju.zona === 'laut';
        const perahu = diAir && !selam && !b.selam;
        const maju = perahu ? 13 : b.laju;
        majukan(b, maju);
        gerak = b.laju > 5.4 ? 'l' : 'j';
        if (!b.jalan.length) {
          b.jalan = null;
          b.pikir = 4 + Math.floor(Math.random() * 9);
          b.arah = Math.atan2(b.tuju.x - b.x, b.tuju.z - b.z);
          gerak = 'd';
        }
        // di laut: menyelam ke misi laguna, berenang pulang, atau naik perahu ke pulau
        b.y = undefined;
        const h = pijakan(b.x, b.z);
        if (h < -1.2) {
          gerak = b.tuju.zona === 'laut' ? 's' : b.selam ? 'r' : 'p';
          if (gerak === 's') {
            b.y = Math.max(h + 0.5, b.jalan ? -3.2 : -99);
            b.selam = true;
          }
        } else b.selam = false;
      } else continue;
      b.pernah = true;
      kirim[`${this.sesi.akar}/pos/${b.uid}`] = tulisPosisi({ ...b, gerak });
    }
    if (Object.keys(kirim).length) void this.sesi.toko.perbarui(kirim);
  }
  async #jawab(b) {
    const id = b.tuju.id;
    const k = this.kunci[id].k;
    const s = this.soal[id];
    const salah = s.tipe === 'pg' ? [...'ABCDEF'.slice(0, s.opsi.length)].find((h) => h !== k && Math.random() < 0.6) ?? (k === 'A' ? 'B' : 'A') : s.tipe === 'bs' ? k.replace(/[BS]/, (c) => (c === 'B' ? 'S' : 'B')) : 'A';
    const r = await this.sesi.jawab(id, Math.random() < b.pintar ? k : salah, this.meta.ulang, b.uid);
    if (r.selesai) b.sisa.delete(id);
    else b.pikir = 5;
  }
}
export const warnaPeserta = (p, uid) => {
  if (p?.tim) return TIM[p.tim].warna;
  let h = 7;
  for (const c of uid) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return ['#e5604d', '#2f8fe6', '#35a866', '#f0a92b', '#9b6be0', '#e66aa5', '#25a9a0', '#d9772e', '#5d7be8', '#8aa82c'][h % 10];
};
