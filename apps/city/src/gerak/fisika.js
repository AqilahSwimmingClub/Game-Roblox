/** Gerak semua kendaraan di dunia terbuka. Arah 0 = ke +z, sudut positif = ke +x (kiri layar saat menghadap +z). */
import { TANJAKAN, X0, X1, Z0, Z1 } from '../peta/zona.js';
import { titikTanjakan } from '../data/misi.js';
import { TINGGI_MAKS, watak } from './kendaraan.js';

const { abs, sin, cos, min, max, hypot, PI, sign } = Math;
export const GRAVITASI = 24;
const DALAM = -1.1; // lebih dalam dari ini kendaraan darat mengapung dan siswa berenang
const SELAM = 7; // paling dalam menyelam
const TEPI = 100; // meter dari ujung peta
/** Jalan kaki: kecepatan, lompat, jetpack (bahan bakar 0–1), dan meluncur. */
export const KAKI = { jalan: 5.2, lari: 9.6, renang: 4.2, renangCepat: 7.5, jet: 17, luncur: 13, naik: 9.5, turun: -3.4, lompat: 9, habis: 0.15, isi: 0.42, isiUdara: 0.1, tinggi: 140 };
export const RAMP = { panjang: 9, lebar: 3.4, tinggi: 2.3 };
const lunak = (a, b, k) => a + (b - a) * min(1, k);
export const selisih = (a, b) => Math.atan2(sin(b - a), cos(b - a));

export class Kendara {
  constructor(isi, k = 0) {
    this.isi = isi;
    this.peta = isi.peta;
    this.karakter = k;
    this.kd = 0;
    this.naikkan = {};
    this.nitro = 0.4; // isi tabung 0–1
    this.kejadian = [];
    this.bawah = {};
    this.dekat = {};
    this.ramp = TANJAKAN.map(([a, b, f]) => titikTanjakan(this.peta, a, b, f, 0));
    this.jelajah = 1;
    this.bahan = 1; // jetpack
    this.ganti(0);
    this.taruh(0, 100, 0);
  }
  ganti(kd) {
    this.kd = kd;
    this.w = watak(kd, this.naikkan);
    this.udara = this.w.medan === 'udara';
    this.kaki = this.w.medan === 'kaki';
    this.autoDarat = false;
    this.jet = this.luncur = this.renang = false;
    this.dalam = 0; // kedalaman menyelam (m)
  }
  taruh(x, z, a = 0, y = null) {
    const l = this.peta.lantai(x, z, y ?? 1e9, this.bawah);
    Object.assign(this, { x, z, a, y: y ?? l.y, v: 0, vy: 0, gerak: a, setir: 0, drift: 0, lamaDrift: 0, kena: 0, turbo: 0, kebal: this.kebal ?? 0, terbang: false, lamaUdara: 0, diAir: 0, dalam: 0, macet: 0, miring: 0, dongak: 0, getar: 0 });
    this.aman = { x, z, a, y: this.y };
  }
  /** Lantai termasuk tanjakan lompat dan atap datar. */
  lantai(x, z, y) {
    const l = this.peta.lantai(x, z, y, this.bawah);
    l.ramp = null;
    for (const r of this.ramp) {
      const [dx, dz] = [x - r.x, z - r.z];
      if (abs(dx) > 14 || abs(dz) > 14) continue;
      const maju = dx * sin(r.a) + dz * cos(r.a);
      const samping = dx * cos(r.a) - dz * sin(r.a) ;
      if (maju < -RAMP.panjang || maju > 0 || abs(samping) > RAMP.lebar) continue;
      const h = r.y + RAMP.tinggi * ((maju + RAMP.panjang) / RAMP.panjang) ** 1.35;
      if (h > l.y && h < y + 1.3) (l.y = h), (l.ramp = r);
    }
    // kaki berpijak di permukaan yang terlihat: trotoar, aspal, simpang
    const h = this.kaki ? this.peta.lapis(x, z, y) : -1e9;
    if (h > l.y) (l.y = h), (l.air = false);
    const t = this.isi.atap(x, z, y);
    if (t > l.y) (l.y = t), (l.jalan = null), (l.air = false);
    return l;
  }
  /** m = { belok −1..1, gas 0..1, rem, drift, nitro, naik −1..1, jx, jy (tongkat), arah (arah kamera), pad (tempat mendarat dekat) } */
  langkah(dt, m) {
    const w = this.w;
    this.kena = max(0, this.kena - dt);
    this.turbo = max(0, this.turbo - dt);
    this.kebal = max(0, this.kebal - dt);
    this.getar = max(0, this.getar - dt * 3);
    const nitro = !this.kaki && m.nitro && this.nitro > 0.02 && this.kena <= 0 && this.v > 3;
    if (nitro) this.nitro = max(0, this.nitro - (dt * 0.36) / w.nitro);
    this.dorong = nitro || this.turbo > 0 || this.kebal > 0;
    if (this.kaki) this.#kaki(dt, m);
    else if (this.udara) this.#udara(dt, m, nitro);
    else this.#darat(dt, m, nitro);
    // batas dunia: diputar pelan ke arah pulau, tidak menabrak dinding tak terlihat
    const sisa = min(this.x - X0, X1 - this.x, this.z - Z0, Z1 - this.z) - TEPI;
    if (sisa < 60) {
      const ke = selisih(this.a, Math.atan2(-380 - this.x, -150 - this.z)) * min(1, dt * 2 * min(1, (60 - sisa) / 60));
      this.a += ke;
      this.x = max(X0 + TEPI, min(X1 - TEPI, this.x));
      this.z = max(Z0 + TEPI, min(Z1 - TEPI, this.z));
      if (!this.diTepi) this.kejadian.push(['tepi']);
      this.diTepi = true;
    } else this.diTepi = false;
  }
  #darat(dt, m, nitro) {
    const w = this.w;
    const l = this.lantai(this.x, this.z, this.y);
    const diAir = l.air && this.y < 0.6;
    const melayang = w.medan === 'layang';
    const perahu = w.medan === 'amfibi';
    // permukaan
    let [kesat, laju] = [1, 1];
    if (diAir) (kesat = 0.45), (laju = perahu ? w.vair / w.vmaks : 0.72);
    else if (!l.jalan && this.isi.keras(this.x, this.z)) (kesat = 1), (laju = 1);
    else if (l.jalan) (kesat = l.jalan.kesat), (laju = l.jalan.kesat < 0.8 ? 0.8 + w.liar * 0.2 : 1);
    else (kesat = 0.62 + w.liar * 0.2), (laju = 0.32 + w.liar * 0.62);
    if (melayang) kesat = max(kesat, 0.7);
    this.permukaan = diAir ? 'air' : l.jalan ? l.jalan.jenis : l.ramp ? 'jalan' : 'tanah';
    const jauh = diAir ? (perahu ? this.jelajah : 1) : l.jalan && l.jalan.kesat > 0.5 ? this.jelajah : 1 + (this.jelajah - 1) * 0.3;
    const vm = w.vmaks * laju * jauh * (this.kebal > 0 ? 1.18 : nitro || this.turbo > 0 ? 1.34 : 1);
    const gas = this.kena > 0 ? 0 : m.gas;
    const tarik = w.tarikan * jauh * (nitro || this.turbo > 0 || this.kebal > 0 ? 2.1 : 1);
    if (!this.terbang) {
      if (gas > 0 && this.v < vm) this.v = min(vm, this.v + tarik * gas * dt * (this.v < 0 ? 2.4 : max(0.16, 1 - (max(0, this.v) / vm) ** 2)));
      if (this.v > vm) this.v = lunak(this.v, vm, dt * 1.4);
      if (m.rem) this.v = this.v > 0.5 ? max(0, this.v - 34 * dt) : max(-9, this.v - 11 * dt);
      else if (gas <= 0) this.v -= sign(this.v) * min(abs(this.v), (this.kena > 0 ? 22 : 6) * dt);
    }
    // setir
    const pelan = min(1, abs(this.v) / 7);
    const cepat = 1 / (1 + (abs(this.v) / 38) ** 2 * 0.75);
    const mauDrift = m.drift && this.v > 11 && abs(m.belok) > 0.25 && !this.terbang && w.id !== 'bus' && w.nada > 0 && !diAir;
    if (mauDrift && !this.drift) this.drift = sign(m.belok);
    if (this.drift && (!m.drift || this.v < 8 || this.terbang)) this.#lepasDrift();
    this.setir = lunak(this.setir, m.belok, dt * 7);
    let putar = this.setir * w.belok * pelan * cepat;
    if (this.drift) {
      putar = (this.drift * 0.72 + this.setir * 0.62) * w.belok * 1.12 * cepat * 1.3;
      this.lamaDrift += dt * w.drift;
      this.nitro = min(1, this.nitro + dt * 0.12 * w.drift);
    }
    this.a -= putar * dt * (this.v < -0.3 ? -1 : 1) * (this.terbang ? 0.35 : 1);
    const cengkeram = (this.drift ? 2.6 : 9.5) * kesat * (this.terbang ? 0.05 : 1);
    this.gerak += selisih(this.gerak, this.a) * min(1, dt * cengkeram);
    const slip = abs(selisih(this.gerak, this.a));
    if (!this.terbang && slip > 0.12) this.v *= 1 - min(0.5, slip) * dt * 0.75;
    this.slip = slip;
    this.#maju(dt, diAir ? 0.6 : 0);
    // tinggi
    const b = this.lantai(this.x, this.z, this.y + 0.35);
    let g = b.y;
    const basah = b.air && this.y < 1;
    const dalam = basah && b.y < DALAM; // air dangkal boleh dilewati, rodanya tetap di dasar
    if (basah) g = !dalam && !perahu && !melayang ? b.y : perahu ? 0.05 + sin((this.ombak = (this.ombak ?? 0) + dt) * 1.9) * 0.1 : melayang ? 0 : -0.45;
    if (this.terbang) {
      this.vy -= GRAVITASI * dt;
      this.y += this.vy * dt;
      this.lamaUdara += dt;
      if (this.y <= g) {
        const keras = -this.vy;
        this.terbang = false;
        this.y = g;
        if (this.lamaUdara > 0.45) this.kejadian.push(['mendarat', this.lamaUdara, keras]);
        this.getar = min(1, keras / 16);
        this.vy = 0;
        this.lamaUdara = 0;
      }
    } else {
      const naik = (g - this.y) / max(dt, 1e-3);
      // tanah turun lebih cepat daripada jatuh bebas: melompat
      if (g < this.y - 0.12 && naik < this.vy - GRAVITASI * dt * 1.6 - 2 && abs(this.v) > 9) {
        this.terbang = true;
        this.vy = min(15, max(this.vy, this.dariRamp ? 7.5 + abs(this.v) * 0.1 : 0));
        this.lompat = !!this.dariRamp;
        this.kejadian.push(['lompat', this.lompat]);
      } else {
        this.vy = lunak(this.vy, max(-14, min(14, naik)), dt * 14);
        this.y = g > this.y ? lunak(this.y, g, dt * 26) : g;
        if (g - this.y > 0.6) this.y = g - 0.6;
      }
    }
    this.dariRamp = b.ramp ? b.ramp : this.terbang ? this.dariRamp : null;
    // lereng memperlambat atau mempercepat
    if (!this.terbang && !basah) {
      const d = 2.2;
      const depan = this.lantai(this.x + sin(this.a) * d, this.z + cos(this.a) * d, this.y + 1.6).y;
      const lereng = max(-1, min(1, (depan - this.y) / d));
      this.v -= lereng * 9.5 * dt * (abs(lereng) > 0.05 ? 1 : 0) * (l.jalan ? 0.55 : 1);
      if (lereng > 0.85 && this.v > 5) this.v = lunak(this.v, 4, dt * 6);
      this.dongak = lunak(this.dongak, -Math.atan(lereng), dt * 9);
    } else this.dongak = lunak(this.dongak, this.terbang ? -max(-0.35, min(0.3, this.vy * 0.022)) : -min(0.12, this.v * 0.004), dt * 3);
    this.miring = lunak(this.miring, (melayang || w.roda2 ? -0.46 : perahu && diAir ? -0.2 : 0.07) * this.setir * min(1, this.v / 20) * -1, dt * 7);
    // masuk air
    if (dalam && !perahu) {
      this.diAir += dt;
      if (this.diAir > (melayang ? 6 : 0.7)) this.kejadian.push(['tenggelam']), (this.diAir = 0);
    } else this.diAir = 0;
    // tempat aman terakhir untuk drone penyelamat
    if (b.jalan && !this.terbang && this.kena <= 0 && hypot(this.x - this.aman.x, this.z - this.aman.z) > 14) this.aman = { x: this.x, z: this.z, a: this.a, y: this.y };
    // macet: gas ditekan tetapi tidak bergerak
    this.macet = gas > 0.5 && abs(this.v) < 1.2 && !m.rem ? this.macet + dt : 0;
    if (this.macet > 3.5) this.kejadian.push(['macet']), (this.macet = -4);
  }
  #lepasDrift() {
    if (this.lamaDrift > 0.7) {
      this.turbo = this.lamaDrift > 1.7 ? 1.1 : 0.55;
      this.kejadian.push(['drift', this.lamaDrift]);
    }
    this.drift = this.lamaDrift = 0;
  }
  #maju(dt, sisa) {
    const [x0, z0] = [this.x, this.z];
    this.x += sin(this.gerak) * this.v * dt;
    this.z += cos(this.gerak) * this.v * dt;
    const k = this.isi.tabrak(this.x, this.z, this.w.r, this.y, this.dekat);
    if (!k) return;
    this.x = k.x;
    this.z = k.z;
    const masuk = -(sin(this.gerak) * k.nx + cos(this.gerak) * k.nz) * sign(this.v || 1);
    if (masuk > 0.05) {
      const keras = masuk * abs(this.v);
      if (keras > 7 && !(this.benturLalu > 0)) this.kejadian.push(['bentur', keras]), (this.benturLalu = 0.5);
      this.v *= 1 - min(0.9, masuk * (sisa || 0.9) * (masuk > 0.75 ? 1 : 0.1));
      if (masuk > 0.75 && abs(this.v) > 1) this.v = -sign(this.v) * 2;
      // menyerempet dinding: arahnya dibelokkan sejajar
      else if (this.v > 0) {
        const s = Math.atan2(-k.nz, k.nx);
        const sejajar = abs(selisih(this.a, s)) < abs(selisih(this.a, s + PI)) ? s : s + PI;
        this.a += selisih(this.a, sejajar) * min(1, dt * 5);
      }
    }
    this.benturLalu = max(0, (this.benturLalu ?? 0) - dt);
    if (hypot(this.x - x0, this.z - z0) > 6) (this.x = x0), (this.z = z0);
  }
  #udara(dt, m, nitro) {
    const w = this.w;
    // mendarat otomatis: diminta lewat tombol Turun, atau saat dilepas di atas bantalan H; dibatalkan dengan gas atau naik
    if (this.autoDarat && (m.gas > 0 || m.naik > 0)) this.autoDarat = false;
    const pad = m.pad && m.gas <= 0 && !m.naik && hypot(m.pad.x - this.x, m.pad.z - this.z) < m.pad.r ? m.pad : null;
    if (this.autoDarat || pad) {
      m = { ...m, belok: 0, gas: 0, rem: this.v > 0.6, naik: this.v < 9 ? -0.7 : 0 };
      if (pad && this.v < 6) (this.x += (pad.x - this.x) * min(1, dt * 0.8)), (this.z += (pad.z - this.z) * min(1, dt * 0.8));
    }
    const l = this.lantai(this.x, this.z, this.y + 0.5);
    const dasar = max(l.y, l.air ? 0.3 : -1e9);
    const tinggi = this.y - dasar;
    this.permukaan = 'udara';
    this.diDarat = tinggi < 0.25;
    const vm = w.vmaks * (this.diDarat ? 1 : this.jelajah) * (this.kebal > 0 ? 1.15 : nitro || this.turbo > 0 ? 1.3 : 1) * (this.diDarat ? 0.42 : 1);
    const gas = this.kena > 0 ? 0 : m.gas;
    if (gas > 0 && this.v < vm) this.v = min(vm, this.v + w.tarikan * this.jelajah * gas * dt * (nitro ? 1.8 : 1) * max(0.2, 1 - (max(0, this.v) / vm) ** 2));
    if (this.v > vm) this.v = lunak(this.v, vm, dt * 1.5);
    if (m.rem) this.v = this.v > 0.5 ? max(0, this.v - 24 * dt) : max(-7, this.v - 8 * dt);
    else if (gas <= 0) this.v -= sign(this.v) * min(abs(this.v), (w.sayap ? 5 : 9) * dt); // tanpa gas: meluncur pelan
    this.setir = lunak(this.setir, m.belok, dt * 4.5);
    this.a -= this.setir * w.belok * dt * (w.sayap ? 0.55 + 0.45 * min(1, this.v / 25) : 1) / (1 + this.v / 120);
    this.gerak += selisih(this.gerak, this.a) * min(1, dt * 3.4);
    // naik dan turun; di dekat tanah turunnya melambat sendiri supaya selalu mendarat lembut
    let vy = m.naik > 0 ? w.naik * m.naik : m.naik < 0 ? w.naik * 1.1 * m.naik : 0;
    if (!m.naik && w.sayap && gas <= 0 && !this.diDarat) vy = -2.2;
    if (vy < 0) vy = max(vy, -(1.2 + tinggi * 0.75));
    if (this.y > TINGGI_MAKS - 25 && vy > 0) vy *= max(0, (TINGGI_MAKS - this.y) / 25);
    this.vy = lunak(this.vy, vy, dt * 3.2);
    const [x0, z0] = [this.x, this.z];
    this.x += sin(this.gerak) * this.v * dt;
    this.z += cos(this.gerak) * this.v * dt;
    const k = this.isi.tabrak(this.x, this.z, w.r, this.y, this.dekat);
    if (k) {
      // di depan gedung: dinaikkan pelan melewatinya, tidak pernah jatuh
      this.x = k.x;
      this.z = k.z;
      if (hypot(k.x - x0, k.z - z0) > 8) (this.x = x0), (this.z = z0);
      this.v *= 1 - dt * 3;
      if (this.y > dasar + 3) this.vy = max(this.vy, 9);
    }
    this.y += this.vy * dt;
    const baru = this.lantai(this.x, this.z, this.y + 3);
    const lantai = max(baru.y, baru.air ? 0.3 : -1e9);
    // lereng naik di depan: pesawat ikut terangkat
    if (this.y < lantai) {
      if (this.vy < -1.5 && !this.diDarat) this.getar = 0.25;
      if (!this.diDarat && this.pernahTinggi) this.kejadian.push(['mendaratUdara']);
      this.y = lantai;
      this.vy = max(0, this.vy);
    }
    this.pernahTinggi = this.y - lantai > 6 ? true : this.y - lantai < 0.25 ? false : this.pernahTinggi;
    this.terbang = this.y - lantai > 0.25;
    if (this.autoDarat && !this.terbang) (this.autoDarat = false), this.kejadian.push(['sudahDarat', baru.air]);
    const f = min(1, abs(this.v) / w.vmaks);
    this.miring = lunak(this.miring, -this.setir * (w.sayap ? 0.75 * f + 0.1 : 0.32) * -1, dt * 3.5);
    this.dongak = lunak(this.dongak, w.sayap ? -this.vy * 0.022 * f : f * 0.24 * sign(this.v) - (m.rem ? 0.14 : 0), dt * 3);
    this.drift = 0;
    this.macet = 0;
    this.slip = 0;
    if (baru.jalan && !this.terbang) this.aman = { x: this.x, z: this.z, a: this.a, y: this.y };
  }
  /** Jalan, lari, lompat, berenang, dan jetpack. Arah tongkat mengikuti arah pandang kamera. */
  #kaki(dt, m) {
    const K = KAKI;
    const [jx, jy] = [m.jx ?? m.belok, m.jy ?? m.gas - (m.rem ? 1 : 0)];
    const kuat = this.kena > 0 ? 0 : min(1, hypot(jx, jy));
    const l = this.lantai(this.x, this.z, this.y + 0.5);
    const air = l.air && l.y < -1;
    const alas = air ? -0.95 - this.dalam : l.y;
    this.renang = air && this.y < 0.1 && !this.jet;
    const tinggi = this.y - alas;
    const selam = this.dalam > 0.3;
    this.jet = !!m.nitro && this.bahan > 0 && this.kena <= 0 && !selam;
    if (this.jet) {
      this.bahan = max(0, this.bahan - K.habis * dt);
      if (!this.bahan) this.kunciJet = true; // habis: tombolnya dilepas dulu
    } else this.bahan = min(1, this.bahan + (tinggi > 0.3 && !this.renang ? K.isiUdara : K.isi) * dt);
    if (this.kunciJet) this.jet = false;
    if (!m.nitro) this.kunciJet = false;
    if (kuat > 0.08) this.a += selisih(this.a, (m.arah ?? this.a) + Math.atan2(-jx, jy)) * min(1, dt * (this.terbang ? 5 : 11));
    this.gerak = this.a;
    const cepat = this.renang ? (m.drift ? K.renangCepat : K.renang) : this.jet ? K.jet : this.terbang && this.luncur ? K.luncur : m.drift ? K.lari : K.jalan;
    this.lari = !!m.drift && kuat > 0.3;
    const tuju = cepat * (kuat < 0.08 ? 0 : max(0.35, kuat)) * (this.kebal > 0 || this.turbo > 0 ? 1.5 : 1);
    this.v = lunak(this.v, tuju, dt * (this.terbang ? 2.2 : 10));
    const [x0, z0] = [this.x, this.z];
    this.x += sin(this.a) * this.v * dt;
    this.z += cos(this.a) * this.v * dt;
    const k = this.isi.tabrak(this.x, this.z, this.w.r, this.y, this.dekat);
    if (k) (this.x = k.x), (this.z = k.z);
    if (hypot(this.x - x0, this.z - z0) > 4) (this.x = x0), (this.z = z0);
    const b = this.lantai(this.x, this.z, this.y + 0.75);
    const basah = b.air && b.y < -1;
    // menyelam: Turun masuk ke air, Naik kembali ke permukaan; tidak ada napas yang habis
    const ke = !basah || this.terbang ? -99 : m.naik < 0 ? 3 : m.naik > 0 || (m.nitro && selam) ? -4.2 : 0;
    this.dalam = max(0, min(this.dalam + ke * dt, basah ? min(SELAM, -1.65 - b.y) : 0));
    const g = basah ? -0.95 - this.dalam : b.y;
    // tebing terjal tidak bisa didaki tanpa jetpack
    if (!this.terbang && !basah && g - this.y > 0.55 + this.v * dt * 1.6) (this.x = x0), (this.z = z0), (this.v = 0);
    const lompat = m.naik > 0 && !this.tahanLompat && !selam;
    this.tahanLompat = m.naik > 0;
    if (!this.terbang && (lompat || this.jet)) {
      this.terbang = true;
      this.vy = this.jet ? max(this.vy, 3) : K.lompat;
      if (lompat) this.kejadian.push(['lompatKaki']);
    }
    if (this.terbang) {
      this.lamaUdara += dt;
      const atas = this.y > K.tinggi + max(0, alas) ? 0 : 1;
      if (this.jet) this.vy = lunak(this.vy, K.naik * atas, dt * 3.4);
      else if (!this.luncur) this.vy -= GRAVITASI * dt;
      // jatuh dari tempat tinggi: sayap jetpack terbuka sendiri
      this.luncur = !this.jet && (this.luncur || (this.vy < K.turun && tinggi > 1.6 && this.lamaUdara > 0.5));
      if (this.luncur) this.vy = lunak(this.vy, K.turun, dt * 7);
      this.y += this.vy * dt;
      if (this.y <= g && this.vy <= 0) {
        this.y = g;
        this.terbang = this.luncur = false;
        this.getar = min(0.4, -this.vy / 30);
        if (this.lamaUdara > 2.5 && !basah) this.kejadian.push(['mendaratUdara']);
        this.vy = this.lamaUdara = 0;
      }
    } else if (this.y - g > 0.8) (this.terbang = true), (this.vy = 0), (this.lamaUdara = 0);
    else this.y = lunak(this.y, g, dt * 18);
    this.permukaan = basah ? 'air' : 'tanah';
    this.setir = this.miring = 0;
    this.dongak = lunak(this.dongak, this.terbang && (this.jet || this.luncur) ? 0.32 * min(1, this.v / 12) : 0, dt * 5);
    this.drift = this.macet = this.slip = this.diAir = 0;
    if (b.jalan && !this.terbang) this.aman = { x: this.x, z: this.z, a: this.a, y: this.y };
  }
  /** Kembali ke jalan terdekat, menghadap searah tujuan bila diketahui. */
  tolong(tuju) {
    const q = this.peta.jalanTerdekat(this.udara || !this.aman ? this.x : this.aman.x, this.udara || !this.aman ? this.z : this.aman.z, true);
    const p = this.peta.titik(q.e, max(8, min(q.e.total - 8, q.s)));
    let a = p.a;
    if (tuju) {
      const r = this.peta.rute(p.x, p.z, tuju.x, tuju.z, p.y);
      const t = r.titik[min(2, r.titik.length - 1)];
      if (r.titik.length > 1) a = Math.atan2(t[0] - r.titik[0][0], t[2] - r.titik[0][2]);
    }
    const s = this.peta.titik(q.e, max(8, min(q.e.total - 8, q.s)), (abs(selisih(p.a, a)) < PI / 2 ? 1 : -1) * q.e.lebar * -0.22);
    this.taruh(s.x, s.z, a, s.y);
    return s;
  }
}
