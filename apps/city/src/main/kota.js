/** Permainan di dunia: kendaraan sendiri, teman, misi, item, koin, dan kamera. Tampilan tombol ada di main.js. */
import * as THREE from 'three';
import { batasJalanan } from '../data/aturan.js';
import { MUNCUL_LAGI, NILAI_CINCIN, NILAI_KOIN, koin } from '../data/koin.js';
import { bacaKota, tulisKota } from '../data/pos.js';
import { Armada3D } from '../dunia/armada3d.js';
import { Penanda } from '../dunia/penanda.js';
import { Kendara, selisih } from '../gerak/fisika.js';
import { JALAN_KAKI, KENDARAAN, diUdara, jelajah } from '../gerak/kendaraan.js';
import { LaluLintas } from '../gerak/lalu.js';
import { Pandu, tahapTercapai } from '../gerak/pandu.js';
import { HALTE } from '../peta/zona.js';
import { suara } from './suara.js';

const { sin, cos, abs, min, max, hypot, atan2, PI } = Math;
const lunak = (a, b, k) => a + (b - a) * min(1, k);
const LAMA_DRONE = 1.7;
export const JARAK_ROKET = 160;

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
    this.isi = dunia.isi;
    this.peta = dunia.isi.peta;
    this.k = new Kendara(this.isi, k);
    this.k.naikkan = naik;
    this.k.ganti(0);
    this.pandu = new Pandu(this.peta);
    this.koin = koin(this.peta);
    this.lalu = new LaluLintas(this.peta, dunia.k.rinci < 0.5 ? 90 : 150);
    this.penanda = new Penanda(dunia, this.koin, this.lalu);
    this.saya = new Armada3D(k, 0, cat, { rinci: dunia.k.rinci < 0.5 ? 0.6 : 1, bayangan: dunia.k.bayangan > 0 });
    dunia.scene.add(this.saya.obj);
    this.parkir = null; // kendaraan yang ditinggal saat berjalan kaki
    this.langkahKe = 0;
    this.lawan = new Map();
    this.roket = [];
    this.jeli = [];
    this.ambil = new Map();
    this.efek = { perisai: 0, topeng: 0, aman: 0 };
    this.uang = 0; // uang jalanan
    this.selesai = 0;
    this.jumlah = 0;
    this.noEv = 0;
    this.mode = 'diam'; // diam | main | kuis | santai
    this.zona = 'kota';
    this.kunjungi = new Set();
    this.kam = { a: 0, dongak: 0, j: 0 };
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
    // dua belas siswa per ruas, dua-dua berselang-seling, supaya tidak bertumpuk dan tetap dekat haltenya
    const darat = s.ruas.filter((e) => !e.melayang);
    const e = darat[Math.floor(urut / 12) % darat.length] ?? s.ruas[0];
    const balik = e.a !== h.id;
    const jauh = min(e.total - 12, 18 + Math.floor((urut % 12) / 2) * 7);
    const p = this.peta.titik(e, balik ? e.total - jauh : jauh, ((urut % 2 ? 0.3 : 0.12) * e.lebar) * (balik ? -1 : 1));
    this.k.taruh(p.x, p.z, p.a + (balik ? PI : 0), p.y);
    this.#sampai();
  }
  taruh(o) {
    this.k.taruh(o.x, o.z, o.a, o.y);
    this.#sampai();
  }
  #sampai() {
    this.kam.a = this.k.a;
    this.kam.lompat = true;
    this.pandu.ulang();
    this.d.pindah(this.k);
    this.kirimLagi = true;
  }
  ganti(kd) {
    const { x, z, a, y } = this.k;
    if (kd === JALAN_KAKI && !this.k.kaki) return void this.keluar();
    this.#lepasParkir();
    this.k.ganti(kd);
    this.k.taruh(x, z, a, this.k.lantai(x, z, y + 1).y);
    this.saya.ganti(kd, this.cat);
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
      if (this.isi.tabrak(x, z, 0.5, k.y, {}) || abs(l.y - k.y) > 1.6) continue;
      di = { x, z, y: l.y };
      break;
    }
    di ??= p;
    k.ganti(JALAN_KAKI);
    k.taruh(di.x, di.z, p.a, di.y);
    this.saya.ganti(JALAN_KAKI, this.cat);
    this.parkir = p;
    this.mParkir ??= new Armada3D(k.karakter, p.kd, this.cat, { rinci: 0.6, bayangan: this.d.k.bayangan > 0 });
    this.mParkir.ganti(p.kd, this.cat);
    this.mParkir.kosongkan();
    this.d.scene.add(this.mParkir.obj);
    this.mParkir.obj.position.set(p.x, p.y, p.z);
    this.mParkir.obj.rotation.y = p.a;
    this.#pindahMode();
  }
  /** Naik lagi: kendaraan yang diparkir bila dekat, atau dikirim ke tempatmu bila jauh. */
  masuk() {
    const { k, parkir: p } = this;
    if (!k.kaki || this.tolong || k.terbang) return;
    const kd = p?.kd ?? 0;
    const dekat = p && hypot(p.x - k.x, p.z - k.z) < 12 && abs(p.y - k.y) < 5;
    this.#lepasParkir();
    const di = dekat ? p : { x: k.x, z: k.z, a: k.a, y: max(k.y, 0) };
    k.ganti(kd);
    k.taruh(di.x, di.z, di.a, di.y);
    this.saya.ganti(kd, this.cat);
    if (!dekat) this.d.efek.pesta(k.x, k.y + 0.5, k.z), this.saat.kabar('dikirim', kd);
    this.#pindahMode();
  }
  #pindahMode() {
    suara.pintu();
    this.pandu.ulang();
    this.kam.lompat = false;
    this.kirimLagi = true;
    this.saat.kabar('mode');
  }
  #lepasParkir() {
    this.parkir = null;
    this.mauKeluar = false;
    if (this.mParkir) this.d.scene.remove(this.mParkir.obj);
  }
  dandani({ cat = this.cat, naik = this.k.naikkan, karakter = this.k.karakter }) {
    this.cat = cat;
    Object.assign(this.k, { naikkan: naik, karakter });
    this.k.ganti(this.k.kd);
    this.saya.ganti(this.k.kd, cat, karakter);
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
  #koin() {
    const { k } = this;
    const kini = this.t;
    for (const [i, t] of this.ambil) if (kini - t > MUNCUL_LAGI) this.ambil.delete(i);
    this.koin.sekitar(k.x, k.z, 9, (q) => {
      if (this.ambil.has(q.i)) return;
      const d = hypot(q.x - k.x, q.z - k.z);
      if (q.udara ? d > 7.5 || abs(q.y - k.y - 1.5) > 7 : d > 2.7 || abs(q.y - k.y - 1) > 2.6) return;
      this.ambil.set(q.i, kini);
      suara.koin();
      this.d.efek.pecah(q.x, q.y - 1.5, q.z, true);
      this.tambahUang(q.udara ? NILAI_CINCIN : NILAI_KOIN, q.udara ? 'Cincin udara' : '');
    });
  }

  // ---------- item ----------
  terdekat(jauh = JARAK_ROKET) {
    let [baik, d] = [null, jauh];
    for (const r of this.lawan.values()) {
      if (!r.o || r.o.s === 'q' || r.o.s === 's' || r.o.s === 'm' || r.o.s === 'x') continue;
      const j = hypot(r.x - this.k.x, r.z - this.k.z);
      if (j < d) (d = j), (baik = r);
    }
    return baik;
  }
  /** Mengembalikan false bila belum bisa dipakai. */
  pakai(n) {
    const { k } = this;
    if (n === 'nitro') (k.nitro = 1), (k.turbo = 1.6), suara.nitro(), this.saya.ekspresi('senang', 1.4);
    if (n === 'perisai') (this.efek.perisai = 9), suara.perisai();
    if (n === 'topeng') (this.efek.topeng = 6), (k.kebal = 6), suara.topeng();
    if (n === 'jeli') {
      const [x, z] = [k.x - sin(k.a) * 4, k.z - cos(k.a) * 4];
      this.#ev({ jenis: 'b', x, z });
      this.#jeli({ x, z, milik: this.uid });
      suara.jeli();
    }
    if (n === 'roket') {
      const r = this.terdekat();
      if (!r) return false;
      this.#ev({ jenis: 'r', absen: r.absen });
      this.roket.push({ dari: this.uid, ke: r.uid, x: k.x, y: k.y, z: k.z, a: k.a, t: 0 });
      suara.roket();
    }
    this.kirimLagi = true;
    return true;
  }
  #ev(isi) {
    this.ev = { ...isi, no: ++this.noEv % 36 };
    this.evSampai = this.t + 3.5;
  }
  #jeli(q) {
    const y = this.peta.lantai(q.x, q.z, this.k.y + 2, {}).y;
    this.jeli.push({ ...q, y, a: 0, sampai: this.t + 35, aman: this.t + 1.2 });
    if (this.jeli.length > 12) this.jeli.shift();
  }
  #kena(jenis) {
    const { k, efek } = this;
    if (this.mode !== 'main' || this.tolong || efek.aman > 0) return;
    if (efek.perisai > 0 || efek.topeng > 0) {
      efek.perisai = 0;
      efek.aman = 2;
      suara.tahan();
      return this.saat.kabar('tahan');
    }
    // di udara tidak dijatuhkan, hanya melambat
    k.kena = 1.5;
    k.v *= 0.45;
    k.drift = 0;
    efek.aman = 6;
    suara.kena();
    this.saya.ekspresi('kaget', 1.4);
    this.d.efek.ledak(k.x, k.y, k.z, jenis === 'jeli' ? '#a05cff' : '#ffb21a');
    this.kirimLagi = true;
    this.saat.kabar('kena', jenis);
  }

  // ---------- teman ----------
  kabarLawan(uid, { nama, absen, warna }, o, karakter) {
    let r = this.lawan.get(uid);
    if (!r) this.lawan.set(uid, (r = { uid, x: o.x, y: o.y, z: o.z, a: o.a, evNo: o.ev?.no }));
    const loncat = hypot(o.x - r.x, o.z - r.z) > 90;
    Object.assign(r, { nama, absen, warna, o, karakter, tiba: this.t });
    if (loncat) Object.assign(r, { x: o.x, y: o.y, z: o.z, a: o.a });
    if (o.ev && o.ev.no !== r.evNo) {
      r.evNo = o.ev.no;
      if (o.ev.jenis === 'b') this.#jeli({ x: o.ev.x, z: o.ev.z, milik: uid });
      else {
        const ke = o.ev.absen === this.absen ? this.uid : [...this.lawan.values()].find((x) => x.absen === o.ev.absen)?.uid;
        if (ke) this.roket.push({ dari: uid, ke, x: r.x, y: r.y, z: r.z, a: r.a, t: 0 });
        if (ke === this.uid && this.mode === 'main') this.saat.kabar('bahaya', nama);
      }
    }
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
      const tanah = l.air ? 0 : l.y;
      r.y = lunak(r.y, udara ? max(tanah, o.y) : abs(o.y - tanah) > 2.4 ? o.y : tanah, dt * 7);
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
    this.efek.aman = 3.5;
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
    const { k, efek } = this;
    this.t += dt;
    for (const n in efek) efek[n] = max(0, efek[n] - dt);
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
      this.#koin();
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
    this.#roketJeli(dt);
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
      if (j === 'tenggelam') e.cebur(k.x, 0.2, k.z, { cair: { jenis: 'air', warna: '#2fa8c8' }, jalan: {} }), this.jemput('air');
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
  #roketJeli(dt) {
    for (const r of this.roket) {
      r.t += dt;
      const aku = r.ke === this.uid;
      const t = aku ? this.k : this.lawan.get(r.ke);
      if (!t || r.t > 5) {
        r.habis = true;
        continue;
      }
      r.a = atan2(t.x - r.x, t.z - r.z);
      const d = hypot(t.x - r.x, t.z - r.z);
      const maju = min(d, dt * (55 + r.t * 25));
      r.x += sin(r.a) * maju;
      r.z += cos(r.a) * maju;
      r.y = lunak(r.y, t.y + 0.4, dt * 5);
      if (d - maju > 2.2 || r.t < 0.9) continue;
      r.habis = true;
      if (aku) this.#kena('roket');
      else this.d.efek.ledak(t.x, t.y, t.z, '#ffb21a'), r.dari === this.uid && this.saat.kabar('roketKena', t.nama);
    }
    this.roket = this.roket.filter((r) => !r.habis);
    this.jeli = this.jeli.filter((j) => {
      if (j.sampai < this.t) return false;
      if (j.milik === this.uid && j.aman > this.t) return true;
      if (this.mode === 'main' && !this.tolong && hypot(j.x - this.k.x, j.z - this.k.z) < 2.1 && abs(j.y - this.k.y) < 2.4) return this.#kena('jeli'), false;
      for (const r of this.lawan.values()) if (r.uid !== j.milik && hypot(j.x - r.x, j.z - r.z) < 1.8) return false;
      return true;
    });
  }

  // ---------- gambar ----------
  gambar(dt, sudut = 'kejar') {
    const { k, d, saya } = this;
    const lantai = this.peta.lantai(k.x, k.z, k.y + 0.6, (this.lt ??= {}));
    const tanah = max(lantai.air ? 0 : lantai.y, this.isi.atap(k.x, k.z, k.y + 0.6));
    saya.obj.position.set(k.x, k.y, k.z);
    saya.obj.rotation.y = k.a;
    saya.gerak(dt, { v: k.v, setir: k.setir, drift: k.drift, kena: k.kena, turbo: k.dorong ? 1 : 0, miring: k.miring, dongak: k.dongak, tinggi: max(0, k.y - tanah), gas: 1, jet: k.jet, luncur: k.luncur, renang: k.renang });
    this.mParkir?.gerak(dt, {});
    if (this.warga) {
      const w = this.warga;
      w.obj.rotation.y = atan2(k.x - w.obj.position.x, k.z - w.obj.position.z);
      if (w.sorak <= 0.1) w.ekspresi('senang', 2);
      w.gerak(dt, {});
    }
    this.#pelindung();
    this.#gerakLawan(dt);
    const e = d.efek;
    if (this.mode === 'main' && !this.tolong) {
      const di = this.isi.keras(k.x, k.z);
      const debu = { tanah: di ? null : '#a08a62', salju: '#eef4ff', pasir: '#e6cf98' }[lantai.jalan ? (lantai.jalan.jenis === 'tanah' ? 'tanah' : lantai.jalan.jenis === 'salju' ? 'salju' : '') : this.zona === 'salju' && k.y > 24 ? 'salju' : 'tanah'];
      if (k.kaki) {
        // semburan jetpack dan percikan saat berenang
        if (k.jet) for (const s of [-1, 1]) if (Math.random() < dt * 70) e.nyala.tambah(k.x - sin(k.a) * 0.4 + cos(k.a) * s * 0.18, k.y + 0.75, k.z - cos(k.a) * 0.4 - sin(k.a) * s * 0.18, 0, -5, 0, Math.random() < 0.5 ? '#ffb21a' : '#5ad8ff', { lama: 0.3, u0: 0.42 });
        if (k.renang && k.v > 1 && Math.random() < dt * 18) e.debu.tambah(k.x, 0.1, k.z, 0, 1.6, 0, '#ffffff', { lama: 0.6, u0: 0.2, u1: 0.9, berat: 6, a: 0.5 });
      } else if (lantai.air && k.y < 0.8 && k.v > 6) {
        for (const s of [-1, 1]) if (Math.random() < dt * 40 * d.k.partikel) e.debu.tambah(k.x + cos(k.a) * s - sin(k.a) * 1.5, 0.2, k.z - sin(k.a) * s - cos(k.a) * 1.5, cos(k.a) * s * 3, 2.4, -sin(k.a) * s * 3, '#ffffff', { lama: 0.8, u0: 0.4, u1: 1.6, berat: 6, a: 0.6 });
      } else if (!k.udara) e.kart('aku', { x: k.x, y: k.y, z: k.z, a: k.a }, { v: k.v, drift: k.drift, isi: k.lamaDrift, turbo: k.dorong ? 1 : 0, bahu: !lantai.jalan && !di, h: k.terbang ? 1 : 0, basah: this.d.hari.gerimis, sembur: saya.R.sembur, warnaDebu: debu }, dt);
      else if (k.dorong && Math.random() < dt * 60) e.nyala.tambah(k.x - sin(k.a) * 4, k.y + 1.4, k.z - cos(k.a) * 4, 0, 0, 0, '#5ad8ff', { lama: 0.35, u0: 0.9 });
      if (k.udara && k.terbang && k.y - tanah < 7 && Math.random() < dt * 40) {
        const a = Math.random() * 6.3;
        e.debu.tambah(k.x + sin(a) * 3, tanah + 0.3, k.z + cos(a) * 3, sin(a) * 6, 0.6, cos(a) * 6, lantai.air ? '#ffffff' : '#cbb995', { lama: 0.8, u0: 0.5, u1: 1.8, a: 0.35 });
      }
    }
    e.gambarRoket(this.roket);
    e.gambarJeli(this.jeli.slice(-12));
    e.gambarDrone(this.tolong ? { x: k.x, y: k.y + (k.kd === 2 || k.udara ? 2.2 : k.kaki || k.w.roda2 ? 1.2 : 0.6), z: k.z, a: k.a, f: this.tolong.f } : null);
    e.gambarPanah(this.pandu.salah && this.mode === 'main' && !this.tolong ? this.pandu.panah() : []);
    this.penanda.rute(this.mode === 'main' || this.mode === 'kuis' ? this.pandu.rute?.titik : null);
    this.penanda.gerak(dt, k, this.ambil, this.T);
    this.#kamera(dt, sudut, tanah);
    if (this.lampu) {
      const nyala = d.hari.malam;
      this.lampu.intensity = nyala * 420;
      this.lampu.position.set(k.x + sin(k.a) * 1.6, k.y + 1.3, k.z + cos(k.a) * 1.6);
      this.lampu.target.position.set(k.x + sin(k.a) * 24, k.y - 1.5, k.z + cos(k.a) * 24);
    }
    d.gambar(dt, { x: k.x, y: k.y, z: k.z, a: k.a, v: k.v, zona: this.zona }, this.T, this.mode === 'main' && k.dorong && k.v > 12 ? 1 : 0);
  }
  #pelindung() {
    const { efek, saya } = this;
    if (efek.perisai > 0 && !this.gelembung) {
      this.gelembung = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { w: { value: new THREE.Color('#4fd0ff') } }, vertexShader: 'varying float f; void main(){ vec4 q = modelViewMatrix * vec4(position, 1.); f = 1. - abs(dot(normalize(normalMatrix * normal), normalize(-q.xyz))); gl_Position = projectionMatrix * q; }', fragmentShader: 'varying float f; uniform vec3 w; void main(){ gl_FragColor = vec4(w * (pow(f, 2.) * 1.5 + .12), 1.); }' }));
      saya.obj.add(this.gelembung);
    }
    if (!this.gelembung) return;
    this.gelembung.visible = efek.perisai > 0 || efek.topeng > 0;
    this.gelembung.material.uniforms.w.value.set(efek.topeng > 0 ? '#ffc531' : '#4fd0ff');
    const s = max(1.5, saya.R.panjang * 0.56) + sin(this.t * 4) * 0.05;
    this.gelembung.scale.set(s, s * 0.85, s);
    this.gelembung.position.y = 1.3;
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
        else if (k.v > 0.8 && abs(d) < 2.5) kam.a += d * min(1, dt * 1.5);
      } else kam.a += selisih(kam.a, arah) * (kam.lompat ? 1 : min(1, dt * (k.udara ? 2.6 : k.drift ? 3.2 : 5)));
      const j = jarak * (0.92 + cepat * 0.2) * potret * (this.tolong ? 1.5 : 1);
      const naik = k.udara ? max(-2, min(3, -k.vy * 0.16)) : 0;
      mata.set(k.x - sin(kam.a) * j, k.y + tinggi + naik, k.z - cos(kam.a) * j);
      const maju = 4 + cepat * 5;
      lihat.set(k.x + sin(kam.a) * maju, k.y + tinggi * 0.42 + (k.udara ? k.vy * 0.12 : 0), k.z + cos(kam.a) * maju);
      fov = 58 + cepat * 9 + (k.dorong ? 8 : 0);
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
    const bawah = k.lantai(mata.x, mata.z, k.y + 4); // termasuk tanjakan lompat
    mata.y = max(mata.y, (bawah.air ? 0 : bawah.y) + 1.1, tanah + 0.8);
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
    const { k, efek } = this;
    const s = this.mode === 'kuis' ? 'q' : k.kena > 0 ? 'x' : efek.topeng > 0 ? 'm' : efek.perisai > 0 ? 's' : k.dorong ? 't' : this.mode === 'santai' ? 'f' : 'n';
    if (this.ev && this.t > this.evSampai) this.ev = null;
    return tulisKota({ x: k.x, y: k.y, z: k.z, a: k.v < -0.5 ? k.a : k.gerak, v: this.tolong ? 0 : max(0, k.v), kd: k.kd, k: k.karakter, cat: this.cat, s, uang: this.uang, misi: this.selesai, ev: this.ev });
  }
  buang() {
    for (const uid of [...this.lawan.keys()]) this.hapusLawan(uid);
    this.#lepasParkir();
    this.#warga(null);
    this.d.scene.remove(this.saya.obj, this.penanda.obj);
    this.d.efek.bersih();
    if (this.lampu) this.lampu.intensity = 0;
  }
}
export { bacaKota, KENDARAAN };
