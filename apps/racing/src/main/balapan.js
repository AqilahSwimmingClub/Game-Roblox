/** Isi satu balapan di layar: kart sendiri, kart teman, kotak soal, item, dan kamera. Tidak tahu apa pun tentang database atau soal. */
import * as THREE from 'three';
import { grid, lebihDepan } from '../atur.js';
import { PUTARAN } from '../data/aturan.js';
import { KEADAAN, tulisKart } from '../data/pos.js';
import { statistik } from '../data/pembalap.js';
import { beriTurbo, kartBaru, langkah, pental, tingkatDrift } from '../balap/fisika.js';
import { ArahSalah, GERBANG, Putaran } from '../balap/putaran.js';
import { permukaan, sentuh } from '../balap/rintangan.js';
import { Kart3D } from '../dunia/pembalap3d.js';
import { berdebu } from '../dunia/sirkuit.js';
import { bunyiMesin, suara } from './suara.js';

const { abs, min, max, floor, atan2 } = Math;
export const JARAK_KOTAK = 3.3;
const letakKotak = (b, i) => (i - (b.jumlah - 1) / 2) * JARAK_KOTAK;
const MUNCUL = 2.5; // kotak kembali setelah sekian detik
const LAMA_ROKET = 1.7;
const LAMA_TOLONG = 1.1; // drone mengangkat, membawa, menurunkan
const BIASA = { lambat: 1, cengkeram: 1, angin: 0, jenis: null };
const halus = (t) => t * t * (3 - 2 * t);
const jepit = (x, a, b) => max(a, min(b, x));
const lewatTitik = (p, d, s0, s1) => s1 > s0 && floor((s1 - d) / p) > floor((s0 - d) / p);

/** Papan nama di atas kart. */
function papanNama(nama, warna) {
  const c = document.createElement('canvas');
  [c.width, c.height] = [256, 64];
  const g = c.getContext('2d');
  g.font = '700 34px "Segoe UI", Roboto, Arial, sans-serif';
  const w = min(240, g.measureText(nama).width + 40);
  g.fillStyle = 'rgba(10,18,44,.78)';
  g.beginPath();
  g.roundRect((256 - w) / 2, 8, w, 48, 24);
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = warna;
  g.stroke();
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(nama, 128, 33, 200);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), fog: false, depthWrite: false, toneMapped: false }));
  s.material.map.colorSpace = THREE.SRGBColorSpace;
  s.scale.set(3, 0.75, 1);
  s.position.y = 3.15;
  return s;
}

export class Balapan {
  /** saat = { kotak(emas), putaran(n), finis(), kabar(jenis, isi), jam() } — jam: detik bersama semua HP, untuk letak rintangan. */
  constructor(sirkuit, { uid, k, tim, nama, warna }, saat) {
    Object.assign(this, { S: sirkuit, uid, tim, nama, warna, saat });
    this.lawan = new Map();
    this.jeli = [];
    this.roket = [];
    this.pecah = new Map();
    this.a = 0;
    this.fin = [0, 0, 0, 0];
    this.t = 0;
    this.efek = { perisai: 0, topeng: 0, aman: 0 };
    this.noEv = 0;
    this.mode = 'diam';
    this.posisi = 1;
    this.salah = new ArahSalah();
    this.kenal = new Set();
    this.k = kartBaru(grid(0));
    this.gantiPembalap(k);
  }
  gantiPembalap(k) {
    if (this.saya) this.S.scene.remove(this.saya.obj);
    this.pilihan = k;
    this.stat = statistik(k);
    this.saya = new Kart3D(k, { rinci: max(0.75, this.S.k.rinci), bayangan: true, bulu: this.S.k.bulu });
    this.saya.obj.userData.kart = true;
    this.S.scene.add(this.saya.obj);
  }
  get L() {
    return this.S.K?.L;
  }
  get total() {
    return this.L ? this.L.panjang * PUTARAN : 1;
  }
  get putaran() {
    return jepit((this.sah?.lap ?? 0) + 1, 1, PUTARAN);
  }
  get maju() {
    return jepit(this.k.d / this.total, 0, 1);
  }
  /** Kembali ke garis start (atau ke tempat terakhir setelah halaman termuat ulang). */
  taruh(tempat) {
    this.k = kartBaru(tempat);
    this.jeli = [];
    this.roket = [];
    this.pecah.clear();
    this.efek = { perisai: 0, topeng: 0, aman: 0 };
    this.tolong = null;
    this.salah = new ArahSalah();
    this.sah = this.L ? new Putaran(this.L.panjang, this.k.d) : null;
    this.S.kam = null;
  }
  /** Detik untuk letak rintangan: sama di semua HP. */
  get T() {
    return this.saat.jam?.() ?? this.t;
  }
  get kebal() {
    return this.efek.perisai > 0 || this.efek.topeng > 0;
  }
  bersihArena() {
    this.pecah.clear();
    this.jeli = this.jeli.filter((j) => j.a === this.a);
    for (const r of this.lawan.values()) if (r.o.a !== this.a) this.#sembunyi(r);
  }

  // ---------- teman ----------
  /** o = hasil bacaKart; dipanggil hanya bila isinya berubah. */
  kabarLawan(uid, { nama, tim, warna, absen }, o, k) {
    let r = this.lawan.get(uid);
    if (!r) this.lawan.set(uid, (r = { uid, d: o.d, l: o.l, v: o.v, h: 0, vh: 0, psi: 0, evLalu: o.ev?.no ?? null }));
    Object.assign(r, { nama, tim, warna, absen, t: this.t });
    if (r.k !== k) {
      this.#sembunyi(r);
      r.k = k;
    }
    if (r.o && r.o.a !== o.a) Object.assign(r, { d: o.d, l: o.l, v: o.v });
    r.o = o;
    if (o.ev && r.evLalu !== o.ev.no) this.#kejadian(r, o);
    r.evLalu = o.ev ? o.ev.no : r.evLalu;
  }
  hapusLawan(uid) {
    const r = this.lawan.get(uid);
    if (!r) return;
    this.#sembunyi(r);
    this.lawan.delete(uid);
  }
  #sembunyi(r) {
    if (!r.x) return;
    this.S.scene.remove(r.x.obj);
    r.label.material.map.dispose();
    r.label.material.dispose();
    r.x = null;
  }
  #kejadian(r, { ev, a }) {
    if (ev.jenis === 'b') return void this.jeli.push({ dari: r.uid, tim: r.tim, a, d: ev.d, l: ev.l, sisa: 40 });
    const ke = ev.absen === this.absen ? this.uid : [...this.lawan.values()].find((x) => x.absen === ev.absen)?.uid;
    if (!ke) return;
    this.roket.push({ dari: r.uid, ke, a, t: 0 });
    if (ke === this.uid && a === this.a && this.mode === 'main') this.saat.kabar('bahaya', r.nama);
  }
  #lawanMaju(r, dt, jumlah) {
    const { L, S } = this;
    const { o } = r;
    if (o.a !== this.a || !L) return this.#sembunyi(r);
    const umur = min(1.6, this.t - r.t);
    const diam = o.s === KEADAAN.selesai;
    const beda = o.d + (diam ? 0 : o.v * umur) - r.d;
    const dulu = r.d;
    if (abs(beda) > 45) r.d += beda;
    else {
      r.v += ((diam ? 0 : o.v) - r.v) * min(1, dt * 4);
      r.d += max(-2 * dt, r.v * dt + beda * min(1, dt * 2.2));
    }
    const l0 = r.l;
    r.l += (o.l - r.l) * min(1, dt * 3);
    r.psi += (jepit(atan2((r.l - l0) / max(dt, 1e-3), max(8, r.v)), -0.6, 0.6) - r.psi) * min(1, dt * 6);
    for (const x of L.lewat('lompat', dulu, r.d)) if (r.h <= 0 && abs(r.l - x.l) < x.lebar) (r.h = 0.01), (r.vh = x.kuat * (4.6 + r.v * 0.13));
    if (r.h > 0) (r.vh -= (S.K.a.gravitasi ?? 26) * dt), (r.h = max(0, r.h + r.vh * dt));
    if (beda < 45 && o.s !== KEADAAN.kuis)
      for (const b of L.lewat('kotak', dulu, r.d)) {
        const i = Math.round(r.l / JARAK_KOTAK + (b.jumlah - 1) / 2);
        if (i >= 0 && i < b.jumlah && r.h < 2.4) this.#pecahkan(b, i);
      }
    // Semua kart di depan selalu digambar. Jatah HP hanya menentukan bentuknya: yang terdekat rinci, sisanya ringkas.
    const p = L.panjang;
    const j = ((((r.d - this.k.d) % p) + p * 1.5) % p) - p / 2;
    r.jarak = j;
    if (j < -40 || j > (r.x?.obj.visible ? 250 : 240)) {
      if (r.x) r.x.obj.visible = false;
      return;
    }
    jumlah.n++;
    if (!r.x) {
      if (jumlah.baru) return; // satu kart baru tiap bingkai supaya tidak tersendat
      jumlah.baru = true;
      r.x = new Kart3D(r.k, { ringan: !S.k.kartJauh, bayangan: S.k.kartJauh > 0, rinci: 0.7 });
      r.x.obj.userData.kart = true;
      r.label = papanNama(r.nama.split(' ')[0].slice(0, 12), r.warna);
      r.x.obj.add(r.label);
      S.scene.add(r.x.obj);
    }
    r.x.obj.visible = true;
    // ambang keluar lebih longgar daripada ambang masuk, supaya bentuk dan papan nama tidak bolak-balik berganti
    r.rinci = jumlah.n <= jumlah.maks + (r.rinci ? 3 : 0) && abs(j) < (r.rinci ? 80 : 70);
    r.lengkap = r.rinci && abs(j) <= S.k.kartJauh + (r.lengkap ? 3 : 0);
    r.x.jauhkan(r.lengkap ? 0 : r.rinci ? 1 : 2);
    r.label.visible = r.rinci && j > 2;
    const t = S.letakkan(r.x, r);
    const turbo = o.s === KEADAAN.turbo ? 1 : 0;
    r.x.gerak(dt, { v: r.v, setir: r.psi * 1.6, kena: o.s === KEADAAN.kena ? 1 : 0, perisai: o.s === KEADAAN.perisai, topeng: o.s === KEADAAN.topeng, turbo });
    if (abs(j) < 45) S.efek.kart(r.uid, { ...t }, { v: r.v, drift: 0, turbo, bahu: abs(r.l) > 9, h: r.h, basah: S.K.a.jalan.basah, sembur: r.x.sembur, warnaDebu: berdebu(S.K.a) }, dt);
  }
  /** Semua pembalap menurut urutan balapan; dipakai peringkat, roket, dan peta. */
  urutan() {
    const aku = { uid: this.uid, aku: true, a: this.a, d: this.fin[this.a] ? this.total : this.k.d, fin: this.fin, tim: this.tim, warna: this.warna, nama: this.nama };
    const semua = [aku, ...[...this.lawan.values()].map((r) => ({ uid: r.uid, a: r.o.a, d: r.o.a === this.a ? r.d : r.o.d, fin: r.o.fin, tim: r.tim, warna: r.warna, nama: r.nama, s: r.o.s, absen: r.absen }))].sort(lebihDepan);
    this.posisi = semua.indexOf(aku) + 1;
    this.jumlah = semua.length;
    return semua;
  }

  // ---------- kotak dan item ----------
  #pecahkan(b, i) {
    const kunci = `${b.no}:${i}`;
    if ((this.pecah.get(kunci) ?? -9) > this.t - MUNCUL) return false;
    this.pecah.set(kunci, this.t);
    const q = this.L.titik(b.d, letakKotak(b, i));
    this.S.efek.pecah(q.x, q.y, q.z, b.emas && i === 2);
    return true;
  }
  #gambarKotak() {
    const { L } = this;
    const p = L.panjang;
    const daftar = [];
    for (const b of L.benda.kotak) {
      const j = (((b.d - this.S.pusatD) % p) + p) % p;
      if (j > 260 && j < p - 20) continue;
      for (let i = 0; i < b.jumlah; i++) {
        const umur = this.t - (this.pecah.get(`${b.no}:${i}`) ?? -99);
        if (umur < MUNCUL) continue;
        daftar.push({ ...L.titik(b.d, letakKotak(b, i)), emas: b.emas && i === 2, besar: min(1, (umur - MUNCUL) * 3) });
      }
    }
    this.S.efek.gambarKotak(daftar);
  }
  /** Pembalap lawan terdekat di depan yang bisa dikejar roket. */
  sasaran() {
    return [...this.lawan.values()].filter((r) => r.o.a === this.a && !r.o.fin[this.a] && (!this.tim || r.tim !== this.tim) && r.d > this.k.d + 2 && r.d - this.k.d < 260).sort((x, y) => x.d - y.d)[0] ?? null;
  }
  /** true = item terpakai. */
  pakai(item) {
    const { k } = this;
    if (item === 'nitro') beriTurbo(k, 2.4, 0.46), suara.nitro();
    if (item === 'perisai') (this.efek.perisai = 9), suara.perisai();
    if (item === 'topeng') (this.efek.topeng = 6.5), beriTurbo(k, 6.5, 0.24), suara.topeng();
    if (item === 'roket') {
      const r = this.sasaran();
      if (!r) return false;
      this.ev = { jenis: 'r', no: ++this.noEv % 36, absen: r.absen };
      this.roket.push({ dari: this.uid, ke: r.uid, a: this.a, t: 0 });
      suara.roket();
    }
    if (item === 'jeli') {
      this.ev = { jenis: 'b', no: ++this.noEv % 36, d: max(-150, k.d - 4), l: k.l };
      this.jeli.push({ dari: this.uid, tim: this.tim, a: this.a, d: this.ev.d, l: k.l, sisa: 40 });
      suara.jeli();
    }
    if (this.ev) this.evSisa = 3;
    this.kirimLagi = true;
    return true;
  }
  #kena(jenis) {
    const e = this.efek;
    if (this.mode !== 'main' || e.topeng > 0 || e.aman > 0) return;
    e.aman = 4;
    if (e.perisai > 0) {
      e.perisai = 0;
      suara.tahan();
      return this.saat.kabar('tahan', jenis);
    }
    Object.assign(this.k, { kena: jenis === 'roket' ? 2 : 1.6, drift: 0, isi: 0, turbo: 0 });
    this.S.goyang = 0.8;
    suara.kena();
    this.saat.kabar('kena', jenis);
  }

  // ---------- rintangan dan penyelamatan ----------
  /** Terpental ringan. Perisai dan Topeng Sakti membuat kart menembusnya tanpa habis terpakai. */
  #rintangan({ r, b }) {
    const { k, efek: e } = this;
    if (e.aman > 0) return;
    e.aman = 2.6;
    if (this.kebal) return suara.tahan();
    const q = this.L.titik(k.d + 1, k.l, 0.6);
    this.S.efek.ledak(q.x, q.y, q.z, '#ffe08a');
    pental(k, r.j === 'gerbang' ? -b.sisi : abs(k.l - b.l) > 0.3 ? Math.sign(k.l - b.l) : k.l > 0 ? -1 : 1);
    this.S.goyang = 0.6;
    this.saya.ekspresi('kaget', 1);
    suara.pental();
    this.saat.kabar('rintangan', r);
  }
  /** Drone penyelamat menjemput kart lalu menurunkannya di titik terakhir, menghadap arah yang benar. */
  #jemput(sebab) {
    const { k } = this;
    const { x, y, z } = this.L.titik(k.d, k.l, 0);
    if (sebab === 'jatuh') this.S.efek.cebur(x, y - 0.6, z, this.S.K.a);
    Object.assign(k, { v: 0, vl: 0, vh: 0, turbo: 0, kuat: 0, drift: 0, isi: 0, kena: 0, balik: false, tahan: 0 });
    this.tolong = { t: 0, sebab, dari: { d: k.d, l: k.l, h: k.h, psi: k.psi }, ke: min(k.d, this.sah.tempat) };
    this.salah.lama = 0;
    suara.jemput();
    this.saat.kabar('jemput', sebab);
    this.kirimLagi = true;
  }
  #tolongMaju(dt) {
    const { k, tolong: o } = this;
    o.t += dt;
    const f = min(1, o.t / LAMA_TOLONG);
    const g = halus(jepit((f - 0.22) / 0.56, 0, 1));
    k.d = o.dari.d + (o.ke - o.dari.d) * g;
    k.l = o.dari.l * (1 - g);
    k.h = f < 0.25 ? o.dari.h + (2.8 - o.dari.h) * halus(f / 0.25) - (o.sebab === 'jatuh' ? 1.8 * Math.sin((f / 0.25) * Math.PI) : 0) : f < 0.75 ? 2.8 : 2.8 * (1 - halus((f - 0.75) / 0.25));
    k.psi = Math.atan2(Math.sin(o.dari.psi), Math.cos(o.dari.psi)) * (1 - g);
    k.pintas = g > 0.3 ? null : k.pintas;
    if (f < 1) return;
    this.tolong = null;
    Object.assign(k, { h: 0, psi: 0, l: 0, v: 15, pintas: null });
    this.efek.aman = 2.6;
    this.kirimLagi = true;
  }
  #arah(dt) {
    const { k } = this;
    const x = this.salah.langkah(dt, k.maju, k.psi);
    if (x === 'jemput') return this.#jemput('arah');
    if (!this.salah.tampil) return void (this.bunyiSalah = 0);
    if ((this.bunyiSalah = (this.bunyiSalah ?? 0) - dt) <= 0) (this.bunyiSalah = 0.7), suara.salahArah();
  }
  /** Pindah tempat dengan sah (dipakai uji otomatis). */
  loncat(d, isi = {}) {
    Object.assign(this.k, { d, l: 0, h: 0, vl: 0, psi: 0, pintas: null, ...isi });
    this.sah = new Putaran(this.L.panjang, d);
  }

  // ---------- putaran ----------
  /** mode: 'main' (dikendalikan siswa), 'kuis' (jalan sendiri pelan, kebal), 'santai' (setelah finis), 'diam'. */
  langkah(dt, masukan) {
    const { L, S, k, efek: e, mode } = this;
    if (!L) return;
    this.t += dt;
    const a = S.K.a;
    for (const n of ['perisai', 'topeng', 'aman']) if (mode !== 'kuis' || n === 'aman') e[n] = max(0, e[n] - dt);
    if (this.evSisa > 0 && (this.evSisa -= dt) <= 0) this.ev = null;
    if (mode === 'diam') {
      Object.assign(k, { v: 0, vl: 0, turbo: 0, drift: 0, isi: 0 });
      k.setir += (masukan.belok - k.setir) * min(1, dt * 8);
    } else if (this.tolong) this.#tolongMaju(dt);
    else {
      const T = this.T;
      const p = L.panjang;
      if (this.sah?.p !== p) this.sah = new Putaran(p, k.d);
      const pr = mode === 'main' && !this.kebal ? permukaan(L.rintangan, k, T, p) : BIASA;
      if (pr.jenis && !this.kenal.has(pr.jenis)) this.kenal.add(pr.jenis), this.saat.kabar('permukaan', pr.jenis);
      this.permukaan = pr.jenis;
      const susul = this.jumlah > 1 ? 1 + 0.05 * ((this.posisi - 1) / (this.jumlah - 1)) : 1;
      const o = { cengkeram: a.cengkeram * pr.cengkeram, gravitasi: a.gravitasi, angin: pr.angin, tembus: this.kebal, batas: a.laju * (mode === 'kuis' ? 0.22 : mode === 'santai' ? 0.45 : susul * (k.turbo > 0 ? 0.5 + pr.lambat / 2 : pr.lambat)), otomatis: mode !== 'main', tujuL: jepit(k.l, -6, 6) };
      for (let sisa = dt; sisa > 1e-4; sisa -= 1 / 30) {
        const dulu = k.d;
        const kejadian = langkah(k, masukan, min(sisa, 1 / 30), L, this.stat, o);
        if (mode === 'main') this.#suaraKejadian(kejadian);
        if (mode === 'kuis') {
          // putaran tetap dihitung selama soal terbuka; di ujung putaran terakhir kart menunggu di depan garis finis sampai siswa menjawab
          if (this.sah.lap === PUTARAN - 1 && this.sah.gerbang === GERBANG && k.d > this.total - 4) Object.assign(k, { d: max(dulu, this.total - 4), v: 0 });
          if (this.#hitungPutaran(dulu, kejadian)) break;
        }
        if (mode !== 'main') continue;
        for (const b of L.lewat('kotak', dulu, k.d)) {
          const i = Math.round(k.l / JARAK_KOTAK + (b.jumlah - 1) / 2);
          if (i < 0 || i >= b.jumlah || k.h > 2.4 || !this.#pecahkan(b, i)) continue;
          suara.kotak();
          this.saat.kotak(b.emas && i === 2);
        }
        for (const j of this.jeli)
          if (j.a === this.a && j.dari !== this.uid && (!this.tim || j.tim !== this.tim) && k.h < 0.6 && abs(j.l - k.l) < 1.7 && lewatTitik(L.panjang, j.d, dulu, k.d)) (j.sisa = 0), this.#kena('jeli');
        if (this.#hitungPutaran(dulu, kejadian)) break;
        if (this.mode !== 'main') break;
        const x = sentuh(L.rintangan, k, T, p);
        if (x) this.#rintangan(x);
      }
      if (this.mode === 'main' && !this.tolong) this.#senggol(dt), this.#arah(dt);
    }
    this.jeli = this.jeli.filter((j) => (j.sisa -= dt) > 0);
  }
  /** Catat gerbang dan garis start yang dilewati dari `dulu` ke tempat sekarang. true = kart dipindahkan (putaran tidak sah, atau dijemput). */
  #hitungPutaran(dulu, kejadian) {
    const { k, sah } = this;
    const s = sah.langkah(dulu, k.d);
    if (s === 'putaran') sah.lap < PUTARAN ? this.saat.putaran(this.putaran) : this.saat.finis();
    if (s === 'taksah') return (k.d -= sah.p), this.saat.kabar('taksah'), true;
    if (kejadian.includes('jatuh')) return this.#jemput('jatuh'), true;
    return false;
  }
  #suaraKejadian(daftar) {
    for (const x of daftar) {
      if (x === 'pagar') (this.S.goyang = 0.5), suara.pagar();
      if (x === 'lompat') suara.lompat(), this.saya.ekspresi('senang', 1);
      if (x === 'dorong' || x.startsWith('turbo')) suara.miniTurbo();
      if (x === 'turbo2') this.saat.kabar('turbo2');
      if (x.startsWith('peti')) {
        const q = this.L.titik(this.k.d + 1, this.k.l, 0.4);
        this.S.K.petiPecah = this.t;
        this.S.efek.petiPecah(q.x, q.y, q.z);
        suara.peti();
        if (x === 'petiTabrak' && !this.kebal) pental(this.k, 0, 1), (this.S.goyang = 0.6), this.saat.kabar('peti');
      }
    }
  }
  /** Kart yang bersenggolan saling bergeser pelan, tanpa merugikan siapa pun. */
  #senggol(dt) {
    const { k } = this;
    for (const r of this.lawan.values()) {
      if (r.o.a !== this.a || r.o.s === KEADAAN.kuis || r.o.s === KEADAAN.selesai) continue;
      const [dd, dl] = [r.d - k.d, r.l - k.l];
      if (abs(dd) > 2.4 || abs(dl) > 1.8 || abs(r.h - k.h) > 1.5) continue;
      const t = this.L.batas(k.d, k.l, k.pintas);
      k.l = jepit(k.l - (dl >= 0 ? 1 : -1) * (1.8 - abs(dl)) * min(1, dt * 7), t.kiri, t.kanan);
      if (this.t - (this.senggolT ?? -9) > 0.6) (this.senggolT = this.t), suara.pagar();
    }
  }
  /** Gambar semua yang bergerak. kamera = cara kamera mengikuti ('kejar', 'pamer', 'tonton'). */
  gambar(dt, kamera = 'kejar') {
    const { L, S, k, efek: e, mode } = this;
    if (!L) return;
    const kuis = mode === 'kuis';
    if (kamera !== this.kamera) (this.kamera = kamera), (this.kameraT = this.t), (S.kam = null);
    const turbo = k.turbo;
    const t = S.letakkan(this.saya, k);
    this.saya.obj.visible = true;
    this.saya.gerak(dt, { v: k.v, setir: k.setir, drift: k.drift, kena: k.kena, perisai: e.perisai > 0 || kuis, topeng: e.topeng > 0, turbo });
    const letak = { x: t.x, y: t.y, z: t.z, a: t.a - k.psi };
    S.efek.kart('saya', letak, { v: k.v, drift: k.drift, isi: k.isi, turbo, bahu: abs(k.l) > 9, h: k.h, basah: S.K.a.jalan.basah, sembur: this.saya.sembur, warnaDebu: berdebu(S.K.a) }, dt);
    S.efek.gambarDrone(this.tolong ? { ...letak, f: this.tolong.t / LAMA_TOLONG } : null);
    S.efek.gambarPanah(this.salah.tampil && !this.tolong ? [1, 2, 3, 4, 5].map((i) => { const c = Math.cos(k.psi) < 0 ? -1 : 1; return { ...L.titik(k.d + c * (4 + i * 5.5), k.l * 0.6, 0.25) }; }) : []);
    S.T = this.T;
    const jumlah = { n: 0, maks: { rendah: 9, sedang: 16 }[S.tingkat] ?? 40, baru: false };
    const urutan = (r) => (r.jarak == null ? 999 : r.jarak < -6 ? 300 - r.jarak : abs(r.jarak)); // yang di belakang kamera paling akhir
    for (const r of [...this.lawan.values()].sort((x, y) => urutan(x) - urutan(y))) this.#lawanMaju(r, dt, jumlah);
    // roket di udara
    this.roket = this.roket.filter((r) => {
      r.t += dt;
      if (r.t < LAMA_ROKET) return true;
      if (r.a === this.a) {
        if (r.ke === this.uid) this.#kena('roket');
        const x = r.ke === this.uid ? k : this.lawan.get(r.ke);
        if (x) {
          const q = L.titik(x.d, x.l, x.h);
          S.efek.ledak(q.x, q.y, q.z, '#ff8ad8');
          if (r.dari === this.uid) this.saat.kabar('roketKena', x.nama);
        }
      }
      return false;
    });
    const tempat = (uid) => (uid === this.uid ? k : this.lawan.get(uid));
    S.efek.gambarRoket(
      this.roket.filter((r) => r.a === this.a).flatMap((r) => {
        const [p, q] = [tempat(r.dari), tempat(r.ke)];
        if (!p || !q) return [];
        r.d0 ??= p.d + 2;
        r.l0 ??= p.l;
        const f = r.t / LAMA_ROKET;
        return [L.titik(r.d0 + (q.d - r.d0) * f, r.l0 + (q.l - r.l0) * f + Math.sin(f * 9) * 1.2 * (1 - f), 0.4 + Math.sin(f * Math.PI) * 1.2)];
      }),
    );
    const p = L.panjang;
    const jauh = (d) => ((((d - k.d) % p) + p * 1.2) % p) - p * 0.2;
    S.efek.gambarJeli(this.jeli.filter((j) => j.a === this.a && jauh(j.d) < 160).sort((x, y) => jauh(x.d) - jauh(y.d)).slice(0, 12).map((j) => L.titik(j.d, j.l)));

    let lihat = k;
    if (kamera === 'tonton') lihat = [...this.lawan.values()].filter((r) => r.o.a === this.a && !r.o.fin[this.a]).sort((x, y) => y.d - x.d)[0] ?? null;
    if (lihat !== this.lihat) (this.lihat = lihat), (S.kam = null);
    S.pusatD = lihat?.d ?? this.t * 14;
    this.#gambarKotak();
    if (kamera === 'pamer') S.ikuti(k, dt, { mode: 'pamer', t: this.t - this.kameraT });
    else if (!lihat) S.ikuti({ d: this.t * 14 }, dt, { mode: 'terbang', t: this.t });
    else S.ikuti(lihat === k ? k : { d: lihat.d, l: lihat.l, h: lihat.h, v: lihat.v }, dt);
    const fokus = lihat === k || !lihat ? letak : L.titik(lihat.d, lihat.l);
    S.gambar(dt, fokus, { cepat: lihat === k && kamera === 'kejar' && turbo > 0 ? 1 : 0, laju: { a: letak.a, v: k.v } });
    if ((this.bunyi = (this.bunyi ?? 0) + dt) > 0.05) {
      this.bunyi = 0;
      bunyiMesin(min(1, k.v / 40), turbo > 0 ? 1 : 0, k.drift && k.h <= 0 ? 0.5 + 0.25 * tingkatDrift(k) : 0, mode !== 'diam' || kamera === 'kejar');
    }
  }
  tulis() {
    const { k, efek: e } = this;
    const selesai = this.fin[this.a];
    const s = selesai ? KEADAAN.selesai : this.mode === 'kuis' ? KEADAAN.kuis : k.kena > 0 || this.tolong ? KEADAAN.kena : e.topeng > 0 ? KEADAAN.topeng : e.perisai > 0 ? KEADAAN.perisai : k.turbo > 0 ? KEADAAN.turbo : KEADAAN.biasa;
    return tulisKart({ a: this.a, d: selesai ? this.total : k.d, l: k.l, v: selesai ? 0 : k.v, h: k.h, k: this.pilihan, s, fin: this.fin, ev: this.ev });
  }
}
