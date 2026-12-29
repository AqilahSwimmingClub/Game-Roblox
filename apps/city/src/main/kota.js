/** Permainan di dunia: berjalan kaki, kendaraan sendiri dan pinjaman, teman, misi, gadget, koper, dan kamera. Tampilan tombol ada di main.js. */
import * as THREE from 'three';
import { batasJalanan } from '../data/aturan.js';
import { MUNCUL_LAGI, NILAI_KOPER, koper, parkir, parkirTerdekat } from '../data/keramaian.js';
import { bacaKota, tulisKota } from '../data/pos.js';
import { Armada3D } from '../dunia/armada3d.js';
import { Keramaian } from '../dunia/keramaian3d.js';
import { Penanda } from '../dunia/penanda.js';
import { Kendara, selisih } from '../gerak/fisika.js';
import { JALAN_KAKI, KENDARAAN, diUdara, jelajah, nomorKendaraan } from '../gerak/kendaraan.js';
import { LaluLintas } from '../gerak/lalu.js';
import { Pandu, tahapTercapai } from '../gerak/pandu.js';
import { HALTE } from '../peta/zona.js';
import { suara } from './suara.js';

const { sin, cos, abs, min, max, hypot, atan2, PI } = Math;
const lunak = (a, b, k) => a + (b - a) * min(1, k);
const LAMA_DRONE = 1.7;
const KAPAL = nomorKendaraan('amfibi');

function papanNama(nama, warna) {
  const c = document.createElement('canvas');
  [c.width, c.height] = [256, 64];
  const g = c.getContext('2d');
  g.font = '700 34px "Segoe UI", Roboto, Arial, sans-serif';
  const w = min(240, g.measureText(nama).width + 40);
  g.fillStyle = 'rgba(10,24,44,.78)';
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
  return s;
}

export class Kota {
  /** saat = { capai(misi), tahap(i, n), kabar(jenis, isi), jam() } — jam: detik bersama semua HP. */
  constructor(dunia, { uid, k, cat = 0, naik = {}, nama, warna, absen }, saat) {
    Object.assign(this, { d: dunia, uid, nama, warna, absen, cat, saat });
    this.catKini = cat; // mobil pinjaman punya cat sendiri
    this.hilang = new Set(); // mobil parkir yang sedang dipinjam
    this.pinjaman = null;
    this.isi = dunia.isi;
    this.peta = dunia.isi.peta;
    this.k = new Kendara(this.isi, k);
    this.k.naikkan = naik;
    this.k.ganti(0);
    this.pandu = new Pandu(this.peta);
    this.koper = koper(this.isi);
    this.parkiran = parkir(this.peta);
    this.lalu = new LaluLintas(this.peta, dunia.k.rinci < 0.5 ? 90 : 150);
    this.penanda = new Penanda(dunia);
    this.ramai = new Keramaian(dunia, { parkir: this.parkiran, koper: this.koper, lalu: this.lalu });
    this.saya = new Armada3D(k, 0, cat, { rinci: dunia.k.rinci < 0.5 ? 0.6 : 1, bayangan: dunia.k.bayangan > 0 });
    dunia.scene.add(this.saya.obj);
    this.parkir = null; // kendaraan yang ditinggal saat berjalan kaki
    this.langkahKe = 0;
    this.lawan = new Map();
    this.ambil = new Map();
    
    this.uang = 0; // uang jalanan
    this.selesai = 0;
    this.jumlah = 0;
    this.mode = 'diam'; // diam | main | kuis | santai
    this.zona = 'kota';
    this.kunjungi = new Set();
    this.satwa = new Set(); // satwa yang sudah ditemui
    this.kam = { a: 0, putar: 0, tunduk: 0, tahan: 0 };
    this.t = 0;
    this.mata = new THREE.Vector3();
    this.lihat = new THREE.Vector3();
    if (dunia.k.rinci >= 1) {
      const l = (this.lampu = new THREE.SpotLight('#fff0cf', 0, 75, 0.55, 0.7, 1.3));
      dunia.scene.add(l, l.target);
    }
  }

  // ---------- letak ----------
  /** Tempat mulai di zona pilihan guru: berderet di jalan dekat haltenya, menurut nomor absen. */
  taruhAwal(zona, urut = 0) {
    const h = HALTE.find((x) => x.zona === zona) ?? HALTE[0];
    this.keHalte(h, urut);
  }
  keHalte(h, urut = Math.floor(Math.random() * 10)) {
    const s = this.peta.simpang[h.id];
    // dua belas siswa per ruas, berderet di tepi kiri jalan supaya tidak bertumpuk dan tetap dekat haltenya
    const darat = s.ruas.filter((e) => !e.melayang);
    const e = darat[Math.floor(urut / 12) % darat.length] ?? s.ruas[0];
    const balik = e.a !== h.id;
    const jauh = min(e.total - 12, 20 + (urut % 12) * 6.6);
    // digeser sedikit bila ada tiang di tempat turun atau di depan kameranya
    const [arah, tepi] = [balik ? -1 : 1, e.lebar / 2 - 1.5];
    const titik = (s, lat) => this.peta.titik(e, balik ? e.total - s : s, lat * arah);
    const tiang = (s) => { const t = ((((balik ? e.total - s : s) - 20) * arah) % 38 + 38) % 38; return t < 6 || t > 36.5; }; // lampu jalan berjarak 38 m
    const lega = (s) => [-4.5, -3, -1.5, 0].every((m) => { const q = titik(s + m, tepi + 1.9); return !this.isi.tabrak(q.x, q.z, 0.8, q.y, {}); }) && !tiang(s);
    const p = titik([0, 1.6, -1.6, 3.2, 4.8, -3.2, 6.4].map((g) => jauh + g).find(lega) ?? jauh, tepi);
    this.k.taruh(p.x, p.z, p.a + (balik ? PI : 0), p.y);
    this.#sampai();
  }
  taruh(o) {
    this.k.taruh(o.x, o.z, o.a, o.y);
    this.#sampai();
  }
  #sampai() {
    this.kam.a = this.k.a;
    this.kam.putar = this.kam.tunduk = this.kam.tahan = 0;
    this.kam.lompat = true;
    this.pandu.ulang();
    this.d.pindah(this.k);
    this.kirimLagi = true;
  }
  ganti(kd) {
    const { x, z, a, y } = this.k;
    if (kd === JALAN_KAKI && !this.k.kaki) return void this.keluar();
    this.#lepasParkir();
    this.#kembalikan();
    this.k.ganti(kd);
    this.k.taruh(x, z, a, this.k.lantai(x, z, y + 1).y);
    this.saya.ganti(kd, this.catKini);
    this.pandu.ulang();
    this.kirimLagi = true;
  }
  /** Kendaraan darat boleh diganti kapan saja di tanah; yang terbang harus mendarat dulu. */
  get bolehGanti() {
    return !this.k.terbang && !this.tolong && this.k.kena <= 0;
  }
  /** Turun dari kendaraan lalu berjalan kaki. Di udara: mendarat otomatis dulu. */
  keluar() {
    const { k } = this;
    if (k.kaki || this.tolong || k.kena > 0) return;
    if (k.udara && k.terbang) {
      k.autoDarat = true;
      this.mauKeluar = true;
      return this.saat.kabar('autoDarat');
    }
    if (k.terbang) return;
    this.mauKeluar = false;
    const p = { kd: k.kd, x: k.x, y: k.y, z: k.z, a: k.a };
    const sisi = k.w.r + 0.9;
    let di = null;
    for (const [u, v] of [[1, 0], [-1, 0], [0, -1.8], [0, 2]]) {
      const [x, z] = [k.x + cos(k.a) * u * sisi + sin(k.a) * v * sisi, k.z - sin(k.a) * u * sisi + cos(k.a) * v * sisi];
      const l = k.lantai(x, z, k.y + 1);
      const y = l.air ? max(-0.95, l.y) : l.y; // dari kapal: langsung berenang di sampingnya
      if (this.isi.tabrak(x, z, 0.5, k.y, {}) || abs(y - k.y) > 1.6) continue;
      di = { x, z, y };
      break;
    }
    di ??= p;
    k.ganti(JALAN_KAKI);
    k.taruh(di.x, di.z, p.a, di.y);
    this.saya.ganti(JALAN_KAKI, this.catKini);
    this.parkir = p;
    this.#tinggalkan(p);
    this.#pindahMode();
  }
  /** Gambar kendaraan kosong yang ditinggalkan. */
  #tinggalkan(p) {
    this.karam = null;
    this.mParkir ??= new Armada3D(this.k.karakter, p.kd, this.catKini, { rinci: 0.6, bayangan: this.d.k.bayangan > 0 });
    this.mParkir.ganti(p.kd, this.catKini);
    this.mParkir.kosongkan();
    this.d.scene.add(this.mParkir.obj);
    this.mParkir.obj.position.set(p.x, p.y, p.z);
    this.mParkir.obj.rotation.set(0, p.a, 0);
  }
  /** Kendaraan masuk air dalam: siswa keluar dan langsung berenang di tempat itu; kendaraannya mengapung sebentar lalu kembali ke garasi. */
  #cebur() {
    const { k } = this;
    const p = { kd: k.kd, x: k.x, y: k.y, z: k.z, a: k.a };
    const sisi = k.w.r + 1;
    const di = [1, -1].map((u) => ({ x: k.x + cos(k.a) * u * sisi, z: k.z - sin(k.a) * u * sisi })).find((q) => !this.isi.tabrak(q.x, q.z, 0.5, 0, {})) ?? p;
    k.ganti(JALAN_KAKI);
    k.taruh(di.x, di.z, p.a, max(-0.95, this.peta.tanah(di.x, di.z)));
    this.saya.ganti(JALAN_KAKI, this.catKini);
    this.#tinggalkan(p);
    this.karam = { ...p, t: 0 };
    this.parkir = null;
    this.kdAkhir = p.kd;
    this.#kembalikan();
    this.saya.ekspresi('kaget', 1);
    this.d.efek.cebur(p.x, 0.2, p.z, { cair: { jenis: 'air', warna: '#2fa8c8' }, jalan: {} });
    suara.cebur();
    this.#pindahMode();
    this.saat.kabar('cebur', p.kd);
  }
  /** Yang terjadi bila tombol naik ditekan: 'masuk' kendaraan sendiri, 'pinjam' mobil parkir, 'panggil' kendaraan sendiri, atau 'kapal' saat berenang. */
  get naikApa() {
    const { k, parkir: p } = this;
    const j = p && abs(p.y - k.y) < 5 ? hypot(p.x - k.x, p.z - k.z) : 1e9;
    const m = parkirTerdekat(this.parkiran, k.x, k.y, k.z, this.hilang);
    if (m && hypot(m.x - k.x, m.z - k.z) < j) return ['pinjam', m];
    return j < 8 ? ['masuk'] : [k.renang ? 'kapal' : 'panggil'];
  }
  /** Naik mobil parkir di dekatnya, kendaraan yang ditinggal, atau kendaraan sendiri yang dikirim ke tempatmu. */
  masuk() {
    const { k, parkir: p } = this;
    if (!k.kaki || this.tolong || k.terbang) return;
    const [apa, m] = this.naikApa;
    const kd = apa === 'pinjam' ? m.kd : apa === 'kapal' ? KAPAL : (p?.kd ?? this.kdAkhir ?? 0);
    const di = apa === 'pinjam' ? m : apa === 'masuk' ? p : { x: k.x, z: k.z, a: k.a, y: max(k.y, 0) };
    this.#lepasParkir();
    if (apa === 'pinjam') {
      this.#kembalikan();
      this.pinjaman = m.i;
      this.hilang.add(m.i);
      this.catKini = m.cat;
    }
    k.ganti(kd);
    k.taruh(di.x, di.z, di.a, di.y);
    this.saya.ganti(kd, this.catKini);
    if (apa === 'panggil' || apa === 'kapal') this.d.efek.pesta(k.x, k.y + 0.5, k.z), this.saat.kabar('dikirim', kd);
    if (apa === 'pinjam') this.saat.kabar('pinjam', kd);
    this.#pindahMode();
  }
  /** Mobil pinjaman kembali ke tempat parkirnya. */
  #kembalikan() {
    this.hilang.clear();
    this.pinjaman = null;
    this.catKini = this.cat;
  }
  #pindahMode() {
    suara.pintu();
    this.pandu.ulang();
    this.kirimLagi = true;
    this.saat.kabar('mode');
  }
  #lepasParkir() {
    this.parkir = this.karam = null;
    this.mauKeluar = false;
    if (this.mParkir) this.d.scene.remove(this.mParkir.obj);
  }
  dandani({ cat = this.cat, naik = this.k.naikkan, karakter = this.k.karakter }) {
    this.cat = cat;
    if (this.pinjaman === null) this.catKini = cat;
    Object.assign(this.k, { naikkan: naik, karakter });
    this.k.ganti(this.k.kd);
    this.saya.ganti(this.k.kd, this.catKini, karakter);
    this.kirimLagi = true;
  }

  // ---------- misi ----------
  aturMisi(m) {
    this.misi = m;
    this.tahap = 0;
    this.lamaMisi = 0;
    this.#pasangTahap();
  }
  #pasangTahap() {
    const t = this.misi?.tahap[this.tahap] ?? null;
    this.diam = 0;
    this.lamaTahap = 0;
    this.pandu.tujuan(t);
    this.penanda.tujuan(t, this.misi?.j);
    this.#warga(t?.j === 'kaki' ? t : null);
    this.titikAman = { x: this.k.x, z: this.k.z, a: this.k.a, y: this.k.y };
    if (t) this.saat.tahap(this.tahap, t);
  }
  /** Warga yang menunggu di tujuan, melambaikan tangan. */
  #warga(t) {
    if (this.warga) this.d.scene.remove(this.warga.obj);
    this.warga = null;
    if (!t) return;
    const k = (this.misi.no * 7 + this.absen) % 20;
    this.warga = new Armada3D(k === this.k.karakter ? (k + 1) % 20 : k, JALAN_KAKI, 0, { rinci: 0.6, bayangan: this.d.k.bayangan > 0 });
    this.warga.obj.position.set(t.x, t.y, t.z);
    this.d.scene.add(this.warga.obj);
  }
  #langkahMisi(dt) {
    const t = this.misi?.tahap[this.tahap];
    if (!t) return;
    this.lamaMisi += dt;
    this.lamaTahap += dt;
    this.diam = abs(this.k.v) < 2.2 && hypot(this.k.x - t.x, this.k.z - t.z) < t.r ? this.diam + dt : 0;
    if (!tahapTercapai(t, this.k, this.diam)) return;
    const p = this.saya.obj.position;
    this.d.efek.pesta(p.x, p.y + 0.5, p.z);
    this.saya.ekspresi('senang', 1.2);
    if (++this.tahap < this.misi.tahap.length) {
      suara.gerbang();
      return this.#pasangTahap();
    }
    const m = this.misi;
    const cepat = m.batas && this.lamaMisi <= m.batas;
    if (cepat) this.tambahUang(40, 'Tepat waktu');
    this.pandu.tujuan(null);
    this.penanda.tujuan(null);
    this.#warga(null);
    this.misi = null;
    this.saat.capai(m);
  }
  /** Drone mengantar ke dekat tujuan; ditawarkan bila siswa lama tersangkut di satu tahap. */
  antar() {
    const t = this.misi?.tahap[this.tahap];
    if (!t || this.tolong) return;
    const q = this.peta.jalanTerdekat(t.x, t.z, true);
    const p = this.peta.titik(q.e, max(6, min(q.e.total - 6, q.s - 22)));
    const s = abs(selisih(p.a, atan2(t.x - p.x, t.z - p.z))) < PI / 2 ? p.a : p.a + PI;
    this.jemput('antar', { x: p.x, z: p.z, a: s, y: p.y });
  }

  // ---------- uang jalanan ----------
  tambahUang(n, sebab) {
    const batas = batasJalanan(this.selesai, this.jumlah);
    const beri = max(0, min(n, batas - this.uang));
    if (!beri) return;
    this.uang += beri;
    this.saat.kabar('uang', { n: beri, sebab });
  }
  #koper() {
    const { k } = this;
    for (const [i, t] of this.ambil) if (this.t - t > MUNCUL_LAGI) this.ambil.delete(i);
    this.koper.sekitar(k.x, k.z, 4, (q) => {
      if (this.ambil.has(q.i) || hypot(q.x - k.x, q.z - k.z) > k.w.r + 1.3 || abs(q.y - k.y - 0.9) > 2.4) return;
      this.ambil.set(q.i, this.t);
      suara.koin();
      this.d.efek.pecah(q.x, q.y - 1.2, q.z, true);
      this.tambahUang(NILAI_KOPER, 'Koper rahasia');
    });
  }

  // ---------- gadget ----------
  /** Mengembalikan kalimat alasan bila belum bisa dipakai. */
  pakai(n) {
    const { k } = this;
    if (n === 'nitro') {
      if (k.kaki) return 'Naik kendaraan dulu, baru pakai Nitro.';
      (k.nitro = 1), (k.turbo = 1.6), suara.nitro();
    }
    if (n === 'heli') {
      if (!this.bolehGanti) return 'Mendarat dulu, baru panggil helikopter.';
      if (this.peta.lantai(k.x, k.z, k.y + 1, {}).air) return 'Helikopter tidak bisa mendarat di air.';
      this.ganti(5);
      this.d.efek.pesta(k.x, k.y + 0.5, k.z);
      this.#pindahMode();
    }
    if (n === 'drone') {
      const t = this.misi?.tahap[this.tahap];
      if (!t) return 'Drone baru bisa mengantar saat ada misi.';
      if (k.terbang) return 'Mendarat dulu, baru panggil drone.';
      this.antar();
    }
    this.kirimLagi = true;
    return '';
  }

  // ---------- teman ----------
  kabarLawan(uid, { nama, absen, warna }, o, karakter) {
    let r = this.lawan.get(uid);
    if (!r) this.lawan.set(uid, (r = { uid, x: o.x, y: o.y, z: o.z, a: o.a }));
    const loncat = hypot(o.x - r.x, o.z - r.z) > 90;
    Object.assign(r, { nama, absen, warna, o, karakter, tiba: this.t });
    if (loncat) Object.assign(r, { x: o.x, y: o.y, z: o.z, a: o.a });
  }
  hapusLawan(uid) {
    const r = this.lawan.get(uid);
    if (!r) return;
    this.lawan.delete(uid);
    if (r.m) this.d.scene.remove(r.m.obj);
    r.label?.material.map.dispose();
    r.label?.material.dispose();
  }
  #gerakLawan(dt) {
    const { k } = this;
    const batas = this.d.k.benda * 1.9;
    const urut = [...this.lawan.values()];
    for (const r of urut) r.j = hypot(r.x - k.x, r.z - k.z);
    urut.sort((a, b) => a.j - b.j);
    const penuh = this.d.berat ? 0 : this.d.k.dekat;
    urut.forEach((r, n) => {
      const { o } = r;
      const udara = diUdara(o.kd) || o.kd === JALAN_KAKI;
      // perkiraan letak sekarang dari kecepatan terakhir, lalu dikejar halus
      const lewat = min(1.6, this.t - r.tiba);
      const diam = o.s === 'q' || o.s === 'x';
      const [tx, tz] = [o.x + sin(o.a) * (diam ? 0 : o.v) * lewat, o.z + cos(o.a) * (diam ? 0 : o.v) * lewat];
      const lx = r.x;
      const lz = r.z;
      r.x = lunak(r.x, tx, dt * 3.2);
      r.z = lunak(r.z, tz, dt * 3.2);
      const v = hypot(r.x - lx, r.z - lz) / max(dt, 1e-3);
      const putar = selisih(r.a, o.a);
      r.a += putar * min(1, dt * 4);
      const dekat = r.j < batas;
      if (!dekat) {
        if (r.m) r.m.obj.visible = false;
        return;
      }
      if (!r.m) {
        r.m = new Armada3D(r.karakter, o.kd, o.cat, { ringan: !this.d.k.dekat, bayangan: this.d.k.bayangan > 0, rinci: 0.6 });
        r.label = papanNama(r.nama.split(' ')[0].slice(0, 12), r.warna);
        r.m.obj.add(r.label);
        this.d.scene.add(r.m.obj);
      }
      r.m.ganti(o.kd, o.cat, r.karakter);
      r.m.jauhkan(n < penuh && r.j < (r.m.jauh ? 42 : 50) ? 0 : 1);
      const l = this.peta.lantai(r.x, r.z, o.y + 2, (r.lt ??= {}));
      const tanah = l.air ? 0 : max(l.y, this.peta.lapis(r.x, r.z, l.y));
      r.y = lunak(r.y, l.air && o.kd === JALAN_KAKI ? o.y : udara ? max(tanah, o.y) : abs(o.y - tanah) > 2.4 ? o.y : tanah, dt * 7);
      const obj = r.m.obj;
      // teman yang berada tepat di depan kamera tidak menutupi layar
      obj.visible = hypot(r.x - this.d.kamera.position.x, r.z - this.d.kamera.position.z) > (o.kd === 2 ? 6 : 4.5) || r.j < 2;
      obj.position.set(r.x, r.y, r.z);
      obj.rotation.y = r.a;
      r.m.gerak(dt, { v: min(v, 80), setir: max(-1, min(1, -putar * 2)), kena: o.s === 'x' ? 1 : 0, turbo: o.s === 't' ? 1 : 0, tinggi: r.y - tanah, gas: 1, miring: diUdara(o.kd) ? max(-0.4, min(0.4, -putar)) : 0, jet: o.kd === JALAN_KAKI && r.y - tanah > 1.2, renang: o.kd === JALAN_KAKI && l.air && r.y < 0.2 });
      const s = max(3.4, r.j * 0.075);
      r.label.scale.set(s, s / 4, 1);
      r.label.position.y = (diUdara(o.kd) ? 5 : o.kd === 2 ? 4.6 : o.kd === JALAN_KAKI ? 2.6 : 3.4) + s * 0.1;
      r.label.visible = r.j > 2.5 && r.j < batas;
    });
  }

  // ---------- langkah ----------
  jemput(sebab, ke = null) {
    if (this.tolong) return;
    const { k } = this;
    const dari = { x: k.x, y: k.y, z: k.z, a: k.a };
    const t = this.pandu.t;
    if (ke) k.taruh(ke.x, ke.z, ke.a, ke.y);
    else k.tolong(t);
    this.tolong = { sebab, f: 0, dari, ke: { x: k.x, y: k.y, z: k.z, a: k.a } };
    this.kirimLagi = true;
    suara.jemput();
    this.saat.kabar('jemput', sebab);
  }
  #langkahTolong(dt) {
    const { tolong: q, k } = this;
    q.f = min(1, q.f + dt / LAMA_DRONE);
    const f = q.f * q.f * (3 - 2 * q.f);
    const jauh = hypot(q.ke.x - q.dari.x, q.ke.z - q.dari.z);
    k.x = q.dari.x + (q.ke.x - q.dari.x) * f;
    k.z = q.dari.z + (q.ke.z - q.dari.z) * f;
    k.y = q.dari.y + (q.ke.y - q.dari.y) * f + sin(PI * q.f) * min(26, 5 + jauh * 0.12);
    k.a = q.dari.a + selisih(q.dari.a, q.ke.a) * f;
    if (q.f < 1) return;
    k.taruh(q.ke.x, q.ke.z, q.ke.a, q.ke.y);
    this.tolong = null;
    this.pandu.ulang();
    this.kirimLagi = true;
  }
  /** m = masukan tombol. */
  langkah(dt, m) {
    const { k } = this;
    this.t += dt;
    this.#lihatSekeliling(dt, m.geser);
    m = { ...m, arah: this.kam.a, pad: this.misi?.tahap[this.tahap]?.j === 'mendarat' ? this.misi.tahap[this.tahap] : null };
    k.jelajah = lunak(k.jelajah, this.misi ? jelajah(this.pandu.jarak) : 1.15, dt * 0.8);
    const T = this.saat.jam();
    this.T = T;
    if (this.tolong) this.#langkahTolong(dt);
    else if (this.mode === 'main') {
      let sisa = dt;
      while (sisa > 1e-4) {
        const h = min(sisa, 1 / 45);
        k.langkah(h, m);
        sisa -= h;
      }
      this.#kejadian();
      this.#npc();
      this.#koper();
      this.#parkiran();
      if (this.mauKeluar && !k.autoDarat && k.terbang) this.mauKeluar = false;
      if (k.kaki && !k.terbang && !k.renang && (this.langkahKe += k.v * dt) > 1.9) (this.langkahKe = 0), suara.langkah();
      if (this.pandu.langkah(dt, { x: k.x, y: k.y, z: k.z, v: k.v, udara: k.udara || k.kaki })) suara.salahArah(), this.saat.kabar('salah');
      if (this.pandu.salah && this.misi?.j === 'kejar' && this.pandu.lama > 5) this.jemput('salah', this.titikAman && hypot(this.titikAman.x - k.x, this.titikAman.z - k.z) < 400 ? { ...this.titikAman, a: this.#arahTujuan(this.titikAman) } : null);
      this.#langkahMisi(dt);
    } else {
      // kuis, jeda, atau menonton: kendaraan darat mengerem, yang terbang melayang di tempat
      const lepas = k.kaki ? { jx: 0, jy: 0, naik: 0 } : k.udara ? { belok: 0, gas: 0, rem: k.v > 1, naik: 0 } : { belok: 0, gas: 0, rem: k.v > 0.6, naik: 0 };
      if (this.mode !== 'beku') k.langkah(min(dt, 0.05), lepas);
      if (k.v < 0) k.v = 0;
      k.kejadian.length = 0;
      k.macet = 0;
    }
    const z = this.peta.zona(k.x, k.z).id;
    if (z !== this.zona) {
      this.zona = z;
      this.saat.kabar('zona', z);
    }
    if (this.mode === 'main' && !this.kunjungi.has(z)) this.kunjungi.add(z), this.kunjungi.size > 1 && this.tambahUang(25, 'Zona baru');
  }
  #arahTujuan(p) {
    const t = this.pandu.t;
    if (!t) return p.a;
    const r = this.peta.rute(p.x, p.z, t.x, t.z, p.y + 1).titik;
    return r.length > 2 ? atan2(r[2][0] - r[0][0], r[2][2] - r[0][2]) : p.a;
  }
  #kejadian() {
    const { k } = this;
    const e = this.d.efek;
    for (const [j, a] of k.kejadian.splice(0)) {
      if (j === 'lompat' && a) suara.lompat(), this.saya.ekspresi('senang', 1.2);
      if (j === 'mendarat' && a > 0.7) this.tambahUang(min(60, Math.round(a * 18)), 'Lompatan'), suara.pagar();
      if (j === 'mendaratUdara') this.tambahUang(10, 'Mendarat mulus');
      if (j === 'drift') this.tambahUang(min(25, Math.round(a * 8)), 'Drift'), suara.miniTurbo();
      if (j === 'bentur') suara.pagar(), a > 14 && this.saya.ekspresi('kaget', 0.9);
      if (j === 'lompatKaki') suara.loncat();
      if (j === 'sudahDarat' && this.mauKeluar) (this.mauKeluar = false), this.keluar();
      if (j === 'tepi') this.saat.kabar('tepi');
      if (j === 'tenggelam') return this.#cebur();
      if (j === 'macet' && !this.tolong) this.jemput('macet');
    }
  }
  #npc() {
    const { k } = this;
    if (k.terbang || this.sentuhLalu > this.t) return;
    const m = this.lalu.sentuh(k.x, k.y, k.z, k.w.r);
    if (!m) return;
    this.sentuhLalu = this.t + 1.4;
    k.v *= 0.35;
    k.getar = 0.7;
    suara.klakson();
    this.saat.kabar('npc');
  }
  /** Mobil parkir itu padat: kendaraan terdorong ke samping dan melambat. */
  #parkiran() {
    const { k } = this;
    if (k.terbang || k.udara) return;
    this.parkiran.sekitar(k.x, k.z, 5, (m) => {
      if (this.hilang.has(m.i) || abs(m.y - k.y) > 2) return;
      // badan mobil = garis sepanjang arahnya
      const [dx, dz] = [k.x - m.x, k.z - m.z];
      const p = max(-1.3, min(1.3, dx * sin(m.a) + dz * cos(m.a))) * (m.kd > 6 ? 0.4 : 1);
      const [u, v] = [dx - sin(m.a) * p, dz - cos(m.a) * p];
      const j = hypot(u, v) || 0.01;
      const r = (m.kd > 6 ? 0.35 : 0.95) + (k.kaki ? 0.35 : k.w.roda2 ? 0.5 : 1);
      if (j >= r) return;
      k.x += (u / j) * (r - j);
      k.z += (v / j) * (r - j);
      if (k.kaki || abs(k.v) < 6) return;
      k.v *= 0.6;
      if (this.sentuhLalu > this.t) return;
      this.sentuhLalu = this.t + 0.8;
      k.getar = 0.5;
      suara.pagar();
    });
  }

  /** Kenalan dengan satwa yang baru pertama ditemui, dan sapaan warga saat berjalan kaki. */
  #sekitar() {
    if (this.mode !== 'main' || this.tolong || this.saat.sibuk?.()) return; // hasil misi dan kabar penting tidak ditimpa
    const { kenal, sapa } = this.ramai;
    if (kenal && !this.satwa.has(kenal) && !(this.kabarLagi > this.t)) {
      this.satwa.add(kenal);
      this.kabarLagi = this.t + 6;
      this.tambahUang(5, 'Satwa baru');
      this.saat.kabar('satwa', kenal);
    } else if (sapa && !(this.sapaLagi > this.t) && !(this.kabarLagi > this.t)) {
      this.sapaLagi = this.t + 22;
      this.saat.kabar('sapa');
    }
  }

  // ---------- gambar ----------
  gambar(dt, sudut = 'kejar') {
    const { k, d, saya } = this;
    const lantai = this.peta.lantai(k.x, k.z, k.y + 0.6, (this.lt ??= {}));
    const alas = max(lantai.air ? 0 : lantai.y, this.isi.atap(k.x, k.z, k.y + 0.6));
    const tampak = max(alas, lantai.air && !k.kaki ? 0 : this.peta.lapis(k.x, k.z, k.y + 0.6));
    const tanah = k.kaki ? tampak : alas;
    // roda ikut naik ke permukaan yang terlihat; hitungan geraknya tidak berubah
    this.angkat = lunak(this.angkat ?? 0, k.kaki || k.terbang || k.y - alas > 0.3 ? 0 : max(0, tampak - max(alas, k.y)), dt * 14);
    const e = d.efek;
    saya.obj.position.set(k.x, k.y + this.angkat, k.z);
    saya.obj.rotation.y = k.a;
    saya.gerak(dt, { v: k.v, setir: k.setir, drift: k.drift, kena: k.kena, turbo: k.dorong ? 1 : 0, miring: k.miring, dongak: k.dongak, tinggi: max(0, k.y - tanah), gas: 1, jet: k.jet, luncur: k.luncur, renang: k.renang });
    this.mParkir?.gerak(dt, {});
    if (this.karam) {
      // mengapung dua detik, lalu turun pelan ke bawah air
      const q = this.karam;
      const t = (q.t += dt);
      this.mParkir.obj.position.y = -0.45 + sin(t * 2.4) * 0.08 - max(0, t - 2) * 0.55;
      this.mParkir.obj.rotation.set(min(0.35, t * 0.06), q.a, sin(t * 1.7) * 0.06);
      if (Math.random() < dt * 14) e.debu.tambah(q.x + Math.random() * 2 - 1, 0.05, q.z + Math.random() * 2 - 1, 0, 0.7, 0, '#ffffff', { lama: 0.8, u0: 0.12, u1: 0.5, a: 0.5 });
      if (t > 7) this.#lepasParkir();
    }
    if (this.warga) {
      const w = this.warga;
      w.obj.rotation.y = atan2(k.x - w.obj.position.x, k.z - w.obj.position.z);
      if (w.sorak <= 0.1) w.ekspresi('senang', 2);
      w.gerak(dt, {});
    }
    this.#gerakLawan(dt);
    if (this.mode === 'main' && !this.tolong) {
      const di = this.isi.keras(k.x, k.z);
      const debu = { tanah: di ? null : '#a08a62', salju: '#eef4ff', pasir: '#e6cf98' }[lantai.jalan ? (lantai.jalan.jenis === 'tanah' ? 'tanah' : lantai.jalan.jenis === 'salju' ? 'salju' : '') : this.zona === 'salju' && k.y > 24 ? 'salju' : 'tanah'];
      if (k.kaki) {
        // semburan jetpack dan percikan saat berenang
        if (k.jet) for (const s of [-1, 1]) if (Math.random() < dt * 70) e.nyala.tambah(k.x - sin(k.a) * 0.4 + cos(k.a) * s * 0.18, k.y + 0.75, k.z - cos(k.a) * 0.4 - sin(k.a) * s * 0.18, 0, -5, 0, Math.random() < 0.5 ? '#ffb21a' : '#5ad8ff', { lama: 0.3, u0: 0.42 });
        if (k.renang && k.v > 1 && k.dalam < 0.4 && Math.random() < dt * 18) e.debu.tambah(k.x, 0.1, k.z, 0, 1.6, 0, '#ffffff', { lama: 0.6, u0: 0.2, u1: 0.9, berat: 6, a: 0.5 });
        if (k.dalam > 0.4 && Math.random() < dt * 5) e.debu.tambah(k.x, k.y + 1, k.z, 0, 1.4, 0, '#dff6ff', { lama: 1.2, u0: 0.08, u1: 0.16, a: 0.7 });
      } else if (lantai.air && k.y < 0.8 && k.v > 6) {
        for (const s of [-1, 1]) if (Math.random() < dt * 40 * d.k.partikel) e.debu.tambah(k.x + cos(k.a) * s - sin(k.a) * 1.5, 0.2, k.z - sin(k.a) * s - cos(k.a) * 1.5, cos(k.a) * s * 3, 2.4, -sin(k.a) * s * 3, '#ffffff', { lama: 0.8, u0: 0.4, u1: 1.6, berat: 6, a: 0.6 });
      } else if (!k.udara) e.kart('aku', { x: k.x, y: k.y, z: k.z, a: k.a }, { v: k.v, drift: k.drift, isi: k.lamaDrift, turbo: k.dorong ? 1 : 0, bahu: !lantai.jalan && !di, h: k.terbang ? 1 : 0, basah: this.d.hari.gerimis, sembur: saya.R.sembur, warnaDebu: debu }, dt);
      else if (k.dorong && Math.random() < dt * 60) e.nyala.tambah(k.x - sin(k.a) * 4, k.y + 1.4, k.z - cos(k.a) * 4, 0, 0, 0, '#5ad8ff', { lama: 0.35, u0: 0.9 });
      if (k.udara && k.terbang && k.y - tanah < 7 && Math.random() < dt * 40) {
        const a = Math.random() * 6.3;
        e.debu.tambah(k.x + sin(a) * 3, tanah + 0.3, k.z + cos(a) * 3, sin(a) * 6, 0.6, cos(a) * 6, lantai.air ? '#ffffff' : '#cbb995', { lama: 0.8, u0: 0.5, u1: 1.8, a: 0.35 });
      }
    }
    e.gambarDrone(this.tolong ? { x: k.x, y: k.y + (k.kd === 2 || k.udara ? 2.2 : k.kaki || k.w.roda2 ? 1.2 : 0.6), z: k.z, a: k.a, f: this.tolong.f } : null);
    e.gambarPanah(this.pandu.salah && this.mode === 'main' && !this.tolong ? this.pandu.panah() : []);
    this.penanda.rute(this.mode === 'main' || this.mode === 'kuis' ? this.pandu.rute?.titik : null);
    this.penanda.gerak(k);
    this.ramai.gerak(dt, k, this.T, this.hilang, this.ambil);
    this.#sekitar();
    this.#kamera(dt, sudut, tanah);
    if (this.lampu) {
      const nyala = d.hari.malam;
      this.lampu.intensity = nyala * 420;
      this.lampu.position.set(k.x + sin(k.a) * 1.6, k.y + 1.3, k.z + cos(k.a) * 1.6);
      this.lampu.target.position.set(k.x + sin(k.a) * 24, k.y - 1.5, k.z + cos(k.a) * 24);
    }
    d.gambar(dt, { x: k.x, y: k.y, z: k.z, a: k.a, v: k.v, zona: this.zona }, this.T, this.mode === 'main' && k.dorong && k.v > 12 ? 1 : 0);
  }
  /** Geseran jari di kanan layar. Berjalan: pandangan tetap di situ dan jadi arah maju; di kendaraan: kembali ke depan sesaat setelah dilepas. */
  #lihatSekeliling(dt, [gx, gy] = [0, 0]) {
    const { k, kam } = this;
    if (this.mode !== 'main' || this.tolong) return;
    if (gx || gy) {
      kam.tahan = 1.5;
      kam.putar -= gx * 0.0062;
      kam.tunduk = max(-0.12, min(0.75, kam.tunduk + gy * 0.0045));
    } else kam.tahan = max(0, kam.tahan - dt);
    if (k.kaki) (kam.a += kam.putar), (kam.putar = 0);
    else if (!kam.tahan) {
      const s = min(1, dt * 3);
      kam.putar -= selisih(0, kam.putar) * s;
      kam.putar = selisih(0, kam.putar);
      kam.tunduk -= kam.tunduk * s;
    }
  }
  #kamera(dt, sudut, tanah) {
    const { k, kam } = this;
    const kamera = this.d.kamera;
    const { mata, lihat } = this;
    const [jarak, tinggi] = k.w.kamera;
    const potret = kamera.aspect < 1 ? 1.35 : 1;
    let fov = 60;
    if (sudut === 'keliling') {
      kam.keliling = (kam.keliling ?? k.a + PI) + dt * 0.22;
      const j = jarak * 1.35 * potret;
      mata.set(k.x + sin(kam.keliling) * j, k.y + tinggi * 1.25 + 0.6, k.z + cos(kam.keliling) * j);
      lihat.set(k.x, k.y + 1.6, k.z);
    } else {
      kam.keliling = undefined;
      const cepat = min(1.3, abs(k.v) / k.w.vmaks);
      const arah = this.tolong ? k.a : k.v < -1.5 ? k.a : k.a + selisih(k.a, k.gerak) * 0.35;
      if (k.kaki) {
        // berjalan: kamera ikut berputar pelan, dan tidak berputar saat siswa mundur ke arahnya
        const d = selisih(kam.a, k.a);
        if (kam.lompat) kam.a = k.a;
        else if (k.v > 0.8 && abs(d) < 2.5 && !kam.tahan) kam.a += d * min(1, dt * 1.5);
      } else kam.a += selisih(kam.a, arah) * (kam.lompat ? 1 : min(1, dt * (k.udara ? 2.6 : k.drift ? 3.2 : 5)));
      const j = jarak * (0.92 + cepat * 0.2) * potret * (this.tolong ? 1.5 : 1);
      const naik = k.udara ? max(-2, min(3, -k.vy * 0.16)) : 0;
      const [a, jd] = [kam.a + kam.putar, j * cos(kam.tunduk)];
      mata.set(k.x - sin(a) * jd, k.y + tinggi + naik + sin(kam.tunduk) * j, k.z - cos(a) * jd);
      const maju = 4 + cepat * 5;
      lihat.set(k.x + sin(a) * maju, k.y + tinggi * (k.dalam > 0.7 ? 0.35 : 0.62) + (k.udara ? k.vy * 0.12 : 0), k.z + cos(a) * maju);
      fov = 55 + cepat * 9 + (k.dorong ? 8 : 0);
    }
    // kamera tidak menembus tanah dan gedung
    for (let i = 1; i <= 4; i++) {
      const f = i / 4;
      const [x, z] = [k.x + (mata.x - k.x) * f, k.z + (mata.z - k.z) * f];
      const y = k.y + 1.5 + (mata.y - k.y - 1.5) * f;
      if (!this.isi.tabrak(x, z, 0.7, y, (this.tk ??= {})) || this.tk.b.r < 3) continue;
      const g = max(0.3, (i - 1) / 4 + 0.05);
      mata.set(k.x + (mata.x - k.x) * g, mata.y + (1 - g) * 1.6, k.z + (mata.z - k.z) * g);
      break;
    }
    // dan tidak masuk ke badan mobil yang diparkir: kamera naik melewati atapnya
    const atap = (m, r) => m.kd < 7 && hypot(m.x - mata.x, m.z - mata.z) < r && abs(m.y - k.y) < 3 && (mata.y = max(mata.y, m.y + 3.4));
    this.parkiran.sekitar(mata.x, mata.z, 3, (m) => !this.hilang.has(m.i) && atap(m, 3));
    if (this.parkir) atap(this.parkir, k.renang ? 4.5 : 3);
    const bawah = k.lantai(mata.x, mata.z, k.y + 4); // termasuk tanjakan lompat
    const selam = k.dalam > 0.7 && sudut !== 'keliling';
    if (selam) mata.y = max(this.peta.tanah(mata.x, mata.z) + 0.7, min(mata.y, -0.45));
    else mata.y = max(mata.y, (bawah.air ? 0 : bawah.y) + 1.1, tanah + 0.8);
    const s = kam.lompat ? 1 : min(1, dt * (sudut === 'keliling' ? 2.4 : 14));
    if (kam.lompat) kamera.position.copy(mata), (kam.lihat ??= new THREE.Vector3()).copy(lihat);
    kam.lompat = false;
    kamera.position.lerp(mata, s);
    kam.lihat.lerp(lihat, min(1, dt * (sudut === 'keliling' ? 3 : 16)));
    // getar halus saat ngebut, mendarat, dan terkena gangguan
    const g = (this.mode === 'main' ? max(0, abs(k.v) / k.w.vmaks - 0.7) * 0.05 + (k.dorong ? 0.05 : 0) : 0) + k.getar * 0.22;
    kamera.position.x += sin(this.t * 41) * g * 0.6;
    kamera.position.y += sin(this.t * 53) * g;
    kamera.up.set(sin(k.miring * 0.22) * cos(kam.a) * -1, 1, sin(k.miring * 0.22) * sin(kam.a));
    if (sudut === 'keliling') kamera.up.set(0, 1, 0);
    kamera.lookAt(kam.lihat);
    if (abs(kamera.fov - fov) > 0.1) (kamera.fov = lunak(kamera.fov, fov, dt * 4)), kamera.updateProjectionMatrix();
  }

  // ---------- kiriman ----------
  tulis() {
    const { k } = this;
    const s = this.mode === 'kuis' ? 'q' : k.kena > 0 ? 'x' : k.dorong ? 't' : this.mode === 'santai' ? 'f' : 'n';
    return tulisKota({ x: k.x, y: k.y, z: k.z, a: k.v < -0.5 ? k.a : k.gerak, v: this.tolong ? 0 : max(0, k.v), kd: k.kd, k: k.karakter, cat: this.catKini, s, uang: this.uang, misi: this.selesai, ev: null });
  }
  buang() {
    for (const uid of [...this.lawan.keys()]) this.hapusLawan(uid);
    this.#lepasParkir();
    this.#warga(null);
    this.d.scene.remove(this.saya.obj, this.penanda.obj);
    this.ramai.buang();
    this.d.efek.bersih();
    if (this.lampu) this.lampu.intensity = 0;
  }
}
export { bacaKota, KENDARAAN };
