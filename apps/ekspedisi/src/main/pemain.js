/** Gerak pemain sendiri: berjalan, melompat, mengendarai jip, dan kamera yang mengikuti. */
import { MULAI, PARKIR, diSungai, gerakkan, kePantai, penghalang, pijakan, tinggiTanah } from '../dunia/pulau.js';

const JALAN = 5;
const LARI = 8.2;
const GRAVITASI = 18;
const putar = (dari, ke, maks) => {
  const d = Math.atan2(Math.sin(ke - dari), Math.cos(ke - dari));
  return dari + Math.max(-maks, Math.min(maks, d));
};

export class Pemain {
  constructor(orang, awal) {
    this.o = orang;
    Object.assign(orang, { x: MULAI.x + (Math.random() - 0.5) * 8, z: MULAI.z + (Math.random() - 0.5) * 5, arah: MULAI.arah });
    if (awal) Object.assign(orang, awal);
    orang.y = pijakan(orang.x, orang.z);
    this.vy = 0;
    this.yaw = orang.arah + Math.PI; // letak kamera di belakang pemain
    this.pitch = 0.3;
    this.jarak = 6.2;
    this.aman = { x: orang.x, z: orang.z };
    this.jip = PARKIR.map((p) => ({ ...p, y: tinggiTanah(p.x, p.z) }));
    this.naik = null;
    this.laju = 0;
    this.cepat = 0; // detik sisa lari cepat hadiah streak
    this.kam = null;
  }
  jipDekat() {
    return this.jip.find((j) => Math.hypot(j.x - this.o.x, j.z - this.o.z) < 2.9 && Math.abs(j.y - this.o.y) < 2) ?? null;
  }
  naikTurun() {
    const o = this.o;
    if (this.naik) {
      const j = this.naik;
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
      j.dipakai = false;
      this.naik = null;
      this.laju = 0;
      return true;
    }
    const j = this.jipDekat();
    if (!j) return false;
    this.naik = j;
    j.dipakai = true;
    Object.assign(o, { x: j.x, y: j.y, z: j.z, arah: j.arah });
    return true;
  }
  lompat() {
    if (this.naik || !this.diTanah) return false;
    this.vy = 7.2;
    this.diTanah = false;
    return true;
  }
  pindah(x, z) {
    if (this.naik) this.naikTurun();
    Object.assign(this.o, { x, z, y: pijakan(x, z) });
    this.vy = 0;
    this.kam = null;
  }
  /** Mengembalikan 'cebur' bila jatuh ke sungai (pemain sudah dikembalikan ke tepi). */
  langkah(dt, k) {
    const o = this.o;
    this.yaw -= k.geser[0] * 0.0062;
    this.pitch = Math.max(-0.05, Math.min(1.1, this.pitch + k.geser[1] * 0.0045));
    if (k.geser[0]) this.tahanKamera = 1.2;
    this.tahanKamera = Math.max(0, (this.tahanKamera ?? 0) - dt);
    this.cepat = Math.max(0, this.cepat - dt);
    const kuat = Math.min(1, Math.hypot(k.x, k.y));
    const tuju = kuat ? Math.atan2(k.x, k.y) + this.yaw : 0;
    const dekatAir = tinggiTanah(o.x, o.z) < -0.1 && o.y < 0.2;
    let kejadian = null;

    if (this.naik) {
      const j = this.naik;
      const maks = 15 * (this.cepat ? 1.2 : 1);
      this.laju += ((kuat * maks) - this.laju) * Math.min(1, dt * (kuat ? 1.5 : 2.4));
      if (kuat) j.arah = putar(j.arah, tuju, dt * (1.1 + Math.min(1.5, this.laju * 0.16)));
      let bebas = true;
      const n = Math.max(1, Math.ceil((this.laju * dt) / 0.2));
      for (let i = 0; i < n; i++) bebas = gerakkan(j, (Math.sin(j.arah) * this.laju * dt) / n, (Math.cos(j.arah) * this.laju * dt) / n, true) && bebas;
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
      if (this.diTanah && !diSungai(o.x, o.y, o.z) && o.y > 0) {
        if (Math.hypot(o.x - this.aman.x, o.z - this.aman.z) > 3 && kePantai(o.x, o.z) > 0) this.aman = { x: o.x, z: o.z, lama: this.aman };
      }
      if (diSungai(o.x, o.y, o.z)) {
        const t = this.aman.lama ?? this.aman;
        this.pindah(t.x, t.z);
        kejadian = 'cebur';
      }
    }
    // kamera perlahan kembali ke belakang pemain ketika ia berjalan
    if (kuat && !this.tahanKamera) {
      const d = Math.atan2(Math.sin(o.arah + Math.PI - this.yaw), Math.cos(o.arah + Math.PI - this.yaw));
      if (Math.abs(d) < 2.5) this.yaw += d * dt * (this.naik ? 1.7 : 0.75);
    }
    return kejadian;
  }
  kamera(kam, dt) {
    const o = this.o;
    const jauh = this.naik ? 8.4 : this.jarak;
    const cp = Math.cos(this.pitch);
    const tuju = { x: o.x + Math.sin(this.yaw) * jauh * cp, y: o.y + 1.5 + Math.sin(this.pitch) * jauh, z: o.z + Math.cos(this.yaw) * jauh * cp };
    // tidak menembus tanah atau undakan
    for (const f of [0.35, 0.7, 1]) {
      const h = pijakan(o.x + (tuju.x - o.x) * f, o.z + (tuju.z - o.z) * f) + 0.55;
      const y = o.y + 1.5 + (tuju.y - o.y - 1.5) * f;
      if (y < h) tuju.y += (h - y) / f;
    }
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
    p.y += (tuju.y - p.y) * (1 - Math.exp(-dt * 7));
    p.z += (tuju.z - p.z) * a;
    p.fx += (o.x - p.fx) * a * 1.4;
    p.fy += (o.y + 1.45 - p.fy) * (1 - Math.exp(-dt * 9));
    p.fz += (o.z - p.fz) * a * 1.4;
    kam.position.set(p.x, p.y, p.z);
    kam.lookAt(p.fx, p.fy, p.fz);
  }
}
