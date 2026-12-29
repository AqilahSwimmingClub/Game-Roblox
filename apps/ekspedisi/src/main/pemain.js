/** Gerak pemain sendiri: berjalan, melompat, berenang, menyelam, mengemudi jip/perahu, meluncur di tali, dan kamera yang mengikuti. */
import { bukaPandang } from './pandang.js';
import { JAMUR, LUNCUR, MULAI, PARKIR, RAK_SELAM, TAMBAT, diSungai, gerakkan, kePantai, menutup, penghalang, pijakan, tinggiTanah, titikLuncur } from '../dunia/pulau.js';

const JALAN = 5;
const LARI = 8.2;
const GRAVITASI = 18;
/** Tinggi kaki saat mengapung, dan kedalaman air mulai berenang. */
const APUNG = -0.95;
const RENANG = -1.15;
export const UDARA_DETIK = 75;
const putar = (dari, ke, maks) => {
  const d = Math.atan2(Math.sin(ke - dari), Math.cos(ke - dari));
  return dari + Math.max(-maks, Math.min(maks, d));
};

export class Pemain {
  constructor(orang, awal) {
    this.o = orang;
    Object.assign(orang, { x: MULAI.x + (Math.random() - 0.5) * 8, z: MULAI.z + (Math.random() - 0.5) * 5, arah: MULAI.arah });
    if (awal) Object.assign(orang, awal);
    this.#berdiri();
    this.udara = UDARA_DETIK;
    this.alat = false; // tabung selam sudah dibawa
    this.vy = 0;
    this.yaw = orang.arah + Math.PI; // letak kamera di belakang pemain
    this.pitch = 0.3;
    this.jarak = 6.2;
    this.aman = { x: orang.x, z: orang.z };
    this.kendaraan = [...PARKIR.map((p) => ({ ...p, jenis: 'jip', y: tinggiTanah(p.x, p.z) })), ...TAMBAT.map((p) => ({ ...p, jenis: 'perahu', y: 0 }))];
    this.naik = null;
    this.laju = 0;
    this.cepat = 0; // detik sisa lari cepat hadiah streak
    this.kam = null;
  }
  #berdiri() {
    const o = this.o;
    o.y = pijakan(o.x, o.z);
    this.air = o.y < RENANG && !diSungai(o.x, o.y, o.z);
    if (this.air) o.y = APUNG;
    this.diTanah = !this.air;
  }
  get menyelam() {
    return this.air && this.o.y < -1.5;
  }
  dekatKendaraan() {
    if (this.menyelam || this.luncur) return null;
    let baik = null;
    let d0 = 9;
    for (const j of this.kendaraan) {
      const d = Math.hypot(j.x - this.o.x, j.z - this.o.z) - (j.jenis === 'perahu' ? 1.6 : 0);
      if (d < 3.2 && d < d0 && Math.abs(j.y - this.o.y) < 2.4) [d0, baik] = [d, j];
    }
    return baik;
  }
  dekatLuncur() {
    return !this.naik && !this.luncur && Math.hypot(this.o.x - LUNCUR.dari.x, this.o.z - LUNCUR.dari.z) < 3.2;
  }
  meluncur() {
    if (!this.dekatLuncur()) return false;
    this.luncur = { t: 0, v: 5 };
    this.air = this.diTanah = false;
    return true;
  }
  naikTurun() {
    const o = this.o;
    if (this.naik) {
      const j = this.naik;
      if (j.jenis === 'perahu') {
        // turun ke dermaga atau pantai terdekat; di tengah laut langsung berenang
        let tuju = null;
        for (const jauh of [2, 2.8, 3.6, 4.4])
          for (let i = 0; i < 16 && !tuju; i++) {
            const x = j.x + Math.sin(i * 0.3927) * jauh;
            const z = j.z + Math.cos(i * 0.3927) * jauh;
            const h = pijakan(x, z, 2);
            if (h > -0.3 && h < 2.2 && !penghalang(x, h + 0.3, z)) tuju = { x, z };
          }
        [o.x, o.z] = tuju ? [tuju.x, tuju.z] : [j.x + Math.cos(j.arah) * 1.9, j.z - Math.sin(j.arah) * 1.9];
        o.y = tuju ? pijakan(o.x, o.z, 2) : APUNG;
        this.air = !tuju;
        this.diTanah = !!tuju;
        j.miringZ = 0;
      } else {
        // turun di sisi yang kosong; bila semua tertutup, berdiri di atas jip lalu tergeser sendiri
        for (const s of [-1, 1, 0]) {
          const b = { x: j.x, y: j.y, z: j.z };
          const a = j.arah;
          gerakkan(b, s ? Math.cos(a) * s * 1.9 : -Math.sin(a) * 2.4, s ? -Math.sin(a) * s * 1.9 : -Math.cos(a) * 2.4);
          if (Math.hypot(b.x - j.x, b.z - j.z) > 1.3 || !s) {
            [o.x, o.z] = [b.x, b.z];
            break;
          }
        }
        o.y = pijakan(o.x, o.z, j.y + 1);
      }
      j.dipakai = false;
      this.naik = null;
      this.laju = 0;
      return true;
    }
    const j = this.dekatKendaraan();
    if (!j) return false;
    this.naik = j;
    this.air = false;
    this.udara = UDARA_DETIK;
    this.diTanah = true;
    this.vy = 0;
    j.dipakai = true;
    Object.assign(o, { x: j.x, y: j.y, z: j.z, arah: j.arah });
    return true;
  }
  lompat() {
    if (this.naik || this.luncur || this.menyelam || (!this.diTanah && !this.air)) return false;
    this.vy = this.air ? 8.8 : 7.2; // dari air: cukup tinggi untuk naik ke dermaga
    this.air = false;
    this.diTanah = false;
    return true;
  }
  pindah(x, z) {
    if (this.naik) this.naikTurun();
    Object.assign(this.o, { x, z });
    this.luncur = null;
    this.vy = 0;
    this.#berdiri();
    this.kam = null;
  }
  /** Kejadian: 'cebur' (jatuh ke sungai, sudah dikembalikan ke tepi), 'air' (masuk laut), 'pantul', 'alat' (dapat tabung selam), 'udara' (udara habis), 'sampai' (akhir tali luncur). */
  langkah(dt, k) {
    const o = this.o;
    this.yaw -= k.geser[0] * 0.0062;
    this.pitch = Math.max(this.menyelam ? -0.7 : -0.05, Math.min(1.1, this.pitch + k.geser[1] * 0.0045));
    if (k.geser[0]) this.tahanKamera = 1.2;
    this.tahanKamera = Math.max(0, (this.tahanKamera ?? 0) - dt);
    this.cepat = Math.max(0, this.cepat - dt);
    const kuat = Math.min(1, Math.hypot(k.x, k.y));
    const tuju = kuat ? Math.atan2(k.x, k.y) + this.yaw : 0;
    const dasar = tinggiTanah(o.x, o.z);
    const dekatAir = dasar < -0.1 && o.y < 0.2;
    let kejadian = null;

    if (!this.alat && ((this.naik?.jenis === 'perahu') || RAK_SELAM.some((p) => Math.hypot(p.x - o.x, p.z - o.z) < 2.6))) {
      this.alat = true;
      kejadian = 'alat';
    }
    if (!this.menyelam) this.udara = Math.min(UDARA_DETIK, this.udara + dt * 40);

    if (this.luncur) {
      const l = this.luncur;
      const panjang = Math.hypot(LUNCUR.ke.x - LUNCUR.dari.x, LUNCUR.ke.z - LUNCUR.dari.z);
      l.v = Math.min(19, l.v + dt * 7);
      l.t = Math.min(1, l.t + (l.v * dt) / panjang);
      const p = titikLuncur(l.t);
      Object.assign(o, { x: p.x, y: p.y - 2.25, z: p.z, arah: Math.atan2(LUNCUR.ke.x - LUNCUR.dari.x, LUNCUR.ke.z - LUNCUR.dari.z), gerak: 'z', tanah: dasar });
      this.kecepatan = l.v;
      if (l.t === 1) {
        this.luncur = null;
        this.vy = 0;
        kejadian = 'sampai';
      }
    } else if (this.naik?.jenis === 'perahu') {
      const j = this.naik;
      const maks = (k.lari ? 21 : 16) * (this.cepat ? 1.2 : 1);
      this.laju += (kuat * maks - this.laju) * Math.min(1, dt * (kuat ? 0.9 : 0.7));
      const arah0 = j.arah;
      if (kuat) j.arah = putar(j.arah, tuju, dt * (0.7 + Math.min(1, this.laju * 0.1)));
      let bebas = true;
      const n = Math.max(1, Math.ceil((this.laju * dt) / 0.3));
      for (let i = 0; i < n; i++) bebas = gerakkan(j, (Math.sin(j.arah) * this.laju * dt) / n, (Math.cos(j.arah) * this.laju * dt) / n, 'perahu') && bebas;
      if (!bebas && this.laju > 1) this.laju *= 0.8;
      this.goyang = (this.goyang ?? 0) + dt;
      j.y = Math.sin(this.goyang * 1.7) * 0.07;
      j.miringX = -Math.min(0.14, this.laju * 0.008) + Math.sin(this.goyang * 1.3) * 0.02;
      const belok = (j.arah - arah0) / Math.max(dt, 0.001);
      j.miringZ = (j.miringZ ?? 0) + (-belok * 0.12 - (j.miringZ ?? 0)) * Math.min(1, dt * 4);
      Object.assign(o, { x: j.x, y: j.y, z: j.z, arah: j.arah, miringX: j.miringX, miringZ: j.miringZ, gerak: 'p', tanah: -9 });
      this.kecepatan = this.laju;
    } else if (this.air) {
      const v = kuat * (this.menyelam ? (k.lari ? 5.8 : 4.2) : k.lari ? 5 : 3.8) * (this.cepat ? 1.35 : 1);
      this.kecepatan = v;
      if (kuat) {
        o.arah = putar(o.arah, tuju, dt * 6);
        const n = Math.max(1, Math.ceil((v * dt) / 0.18));
        for (let i = 0; i < n; i++) gerakkan(o, (Math.sin(tuju) * v * dt) / n, (Math.cos(tuju) * v * dt) / n, 'air');
      }
      if (this.menyelam && !k.jeda) this.udara -= dt;
      if (this.udara <= 0 && !this.kehabisan) {
        this.kehabisan = true;
        kejadian = 'udara';
      }
      const naik = k.naik || this.kehabisan;
      const mau = naik ? 3.2 : k.turun && this.alat ? -3.2 : this.menyelam ? 0 : (APUNG - o.y) * 4;
      this.vy += (mau - this.vy) * Math.min(1, dt * 5);
      const bawah = tinggiTanah(o.x, o.z);
      o.y = Math.min(APUNG, Math.max(bawah + 0.35, o.y + this.vy * dt));
      if (o.y >= APUNG - 0.02) this.kehabisan = false;
      o.gerak = this.menyelam || (k.turun && this.alat) ? 's' : 'r';
      o.renang = kuat;
      o.tanah = bawah;
      if (bawah > RENANG + 0.08 && !this.menyelam) {
        this.air = false;
        this.diTanah = true;
        this.vy = 0;
        o.y = bawah;
      }
    } else if (this.naik) {
      const j = this.naik;
      const maks = 15 * (this.cepat ? 1.2 : 1);
      this.laju += ((kuat * maks) - this.laju) * Math.min(1, dt * (kuat ? 1.5 : 2.4));
      if (kuat) j.arah = putar(j.arah, tuju, dt * (1.1 + Math.min(1.5, this.laju * 0.16)));
      let bebas = true;
      const n = Math.max(1, Math.ceil((this.laju * dt) / 0.2));
      for (let i = 0; i < n; i++) bebas = gerakkan(j, (Math.sin(j.arah) * this.laju * dt) / n, (Math.cos(j.arah) * this.laju * dt) / n, 'jip') && bebas;
      if (!bebas && this.laju > 1) this.laju *= 0.8;
      const h = tinggiTanah(j.x, j.z);
      j.y += (h - j.y) * Math.min(1, dt * 12);
      const [s, c] = [Math.sin(j.arah), Math.cos(j.arah)];
      const mx = Math.atan2(tinggiTanah(j.x - s, j.z - c) - tinggiTanah(j.x + s, j.z + c), 2);
      const mz = Math.atan2(tinggiTanah(j.x + c, j.z - s) - tinggiTanah(j.x - c, j.z + s), 2);
      j.miringX = (j.miringX ?? 0) + (mx - (j.miringX ?? 0)) * Math.min(1, dt * 8);
      j.miringZ = (j.miringZ ?? 0) + (mz - (j.miringZ ?? 0)) * Math.min(1, dt * 8);
      Object.assign(o, { x: j.x, y: j.y, z: j.z, arah: j.arah, miringX: j.miringX, miringZ: j.miringZ, gerak: 'k' });
      this.kecepatan = this.laju;
    } else {
      const v = kuat * (k.lari ? LARI : JALAN) * (this.cepat ? 1.35 : 1) * (dekatAir ? 0.6 : 1);
      this.kecepatan = v;
      if (kuat) {
        o.arah = putar(o.arah, tuju, dt * 11);
        const n = Math.max(1, Math.ceil((v * dt) / 0.18));
        for (let i = 0; i < n; i++) gerakkan(o, (Math.sin(tuju) * v * dt) / n, (Math.cos(tuju) * v * dt) / n);
      }
      const h = pijakan(o.x, o.z, o.y + 0.3);
      if (this.diTanah && h - o.y > -0.55) o.y += (h - o.y) * Math.min(1, dt * (h > o.y ? 16 : 24));
      else {
        this.vy -= GRAVITASI * dt;
        o.y += this.vy * dt;
        if (o.y <= h && this.vy <= 0) {
          o.y = h;
          this.vy = 0;
          this.diTanah = true;
        } else this.diTanah = false;
      }
      o.tanah = h;
      o.gerak = !this.diTanah ? 'a' : v < 0.4 ? 'd' : v > 6 ? 'l' : 'j';
      const jamur = this.diTanah && JAMUR.find((p) => Math.hypot(o.x - p.x, o.z - p.z) < 0.95 * p.s && Math.abs(o.y - p.y) < 0.35);
      if (jamur) {
        this.vy = 12.5;
        this.diTanah = false;
        jamur.pantul = 1;
        kejadian = 'pantul';
      }
      if (this.diTanah && !diSungai(o.x, o.y, o.z) && o.y > 0) {
        if (Math.hypot(o.x - this.aman.x, o.z - this.aman.z) > 3 && kePantai(o.x, o.z) > 0) this.aman = { x: o.x, z: o.z, lama: this.aman };
      }
      if (diSungai(o.x, o.y, o.z)) {
        const t = this.aman.lama ?? this.aman;
        this.pindah(t.x, t.z);
        kejadian = 'cebur';
      } else if (o.y < -0.9 && h < RENANG && this.vy <= 0) {
        this.air = true;
        this.diTanah = false;
        this.vy = Math.max(this.vy * 0.4, -3);
        o.gerak = 'r';
        kejadian = 'air';
      }
    }
    // kamera perlahan kembali ke belakang pemain ketika ia berjalan
    if (kuat && !this.tahanKamera) {
      const d = Math.atan2(Math.sin(o.arah + Math.PI - this.yaw), Math.cos(o.arah + Math.PI - this.yaw));
      if (Math.abs(d) < 2.5) this.yaw += d * dt * (this.naik || this.luncur ? 1.7 : 0.75);
    }
    return kejadian;
  }
  kamera(kam, dt) {
    const o = this.o;
    const jauh = this.naik ? (this.naik.jenis === 'perahu' ? 10.5 : 8.4) : this.luncur ? 7.5 : this.jarak;
    const selam = this.menyelam;
    const pusat = selam ? 0.8 : 1.5;
    const cp = Math.cos(this.pitch);
    const tuju = { x: o.x + Math.sin(this.yaw) * jauh * cp, y: o.y + pusat + Math.sin(this.pitch) * jauh, z: o.z + Math.cos(this.yaw) * jauh * cp };
    // tidak menembus tanah atau undakan
    for (const f of [0.35, 0.7, 1]) {
      const h = (selam ? tinggiTanah : pijakan)(o.x + (tuju.x - o.x) * f, o.z + (tuju.z - o.z) * f) + 0.55;
      const y = o.y + pusat + (tuju.y - o.y - pusat) * f;
      if (y < h) tuju.y += (h - y) / f;
    }
    // kamera selalu jelas di atas atau di bawah permukaan air, tidak di antaranya
    const batasAir = (y) => (selam ? Math.min(y, -0.45) : Math.max(y, 0.5));
    tuju.y = batasAir(tuju.y);
    // batang pohon atau batu tepat di tempat kamera: geser ke samping
    const b = penghalang(tuju.x, tuju.y, tuju.z);
    if (b) {
      const dx = tuju.x - b.x;
      const dz = tuju.z - b.z;
      const d = Math.hypot(dx, dz) || 0.01;
      tuju.x = b.x + (dx / d) * (b.r + 0.6);
      tuju.z = b.z + (dz / d) * (b.r + 0.6);
    }
    const p = (this.kam ??= { ...tuju, fx: o.x, fy: o.y + 1.45, fz: o.z });
    const a = 1 - Math.exp(-dt * 11);
    p.x += (tuju.x - p.x) * a;
    p.y = batasAir(p.y + (tuju.y - p.y) * (1 - Math.exp(-dt * 7)));
    p.z += (tuju.z - p.z) * a;
    p.fx += (o.x - p.fx) * a * 1.4;
    p.fy += (o.y + pusat - 0.05 - p.fy) * (1 - Math.exp(-dt * 9));
    p.fz += (o.z - p.fz) * a * 1.4;
    // dinding gua, candi, atau rumah di antara kamera dan pemain: kamera maju ke depannya, lalu berputar pelan ke sisi yang lapang
    if (!selam) {
      const putar = bukaPandang(menutup, { x: o.x, y: o.y + pusat, z: o.z }, p);
      this.yaw += putar * dt * 1.3;
    }
    kam.position.set(p.x, p.y, p.z);
    kam.lookAt(p.fx, p.fy, p.fz);
  }
}
