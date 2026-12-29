/** Gerak astronot: berjalan, melompat menurut gravitasi planet, mengemudi rover, menunggang hover-bike, dan kamera yang mengikuti. */
import { HAMPA, MULAI, PLANET, gerakkan, halangDekat, nomorPlanet, tempat, tinggi } from '../dunia/tempat.js';

const JALAN = 5;
const LARI = 8.6;
const { sin, cos, atan2, hypot, min, max, abs, PI, sqrt } = Math;
/** Laju, laju Boost, percepatan, kelincahan, tinggi melayang. */
const KENDARAAN = {
  rover: { maks: 14, boost: 19, pacu: 1.4, belok: 1.5, melayang: 0, r: 1.35, gerak: 'k', jauh: 8.8 },
  hover: { maks: 20, boost: 29, pacu: 1.8, belok: 2.1, melayang: 0.45, r: 0.95, gerak: 'h', jauh: 8.2 },
};
const beda = (a, b) => atan2(sin(a - b), cos(a - b));
const putar = (dari, ke, m) => dari + max(-m, min(m, beda(ke, dari)));

export class Pemain {
  constructor(orang) {
    this.o = orang;
    this.pitch = 0.24;
    this.cepat = 0; // detik sisa Overdrive
    this.kendaraan = [];
  }
  /** Tiba di planet: di titik mulai, atau di tempat terakhir bila halaman dimuat ulang. */
  tiba(id, awal) {
    this.id = id;
    this.P = PLANET[nomorPlanet(id)];
    this.naik = null;
    this.laju = this.vy = 0;
    this.kendaraan = tempat(id).parkir.map((p) => ({ ...p, y: tinggi(id, p.x, p.z), arah: p.arah }));
    this.pindah(awal?.x ?? MULAI.x + (Math.random() - 0.5) * 6, awal?.z ?? MULAI.z + (Math.random() - 0.5) * 4, awal?.arah ?? MULAI.arah);
  }
  pindah(x, z, arah = MULAI.arah) {
    if (this.naik) this.naikTurun();
    if (tinggi(this.id, x, z) < HAMPA + 1) [x, z] = [MULAI.x, MULAI.z];
    Object.assign(this.o, { x, z, y: tinggi(this.id, x, z), arah, gerak: 'd', miringX: 0, miringZ: 0 });
    this.yaw = arah + Math.PI;
    this.vy = 0;
    this.diTanah = true;
    this.aman = { x, z };
    this.kam = null;
  }
  dekatKendaraan() {
    let baik = null;
    let d0 = 3.4;
    for (const j of this.kendaraan) {
      const d = hypot(j.x - this.o.x, j.z - this.o.z);
      if (d < d0 && abs(j.y - this.o.y) < 2.5) [d0, baik] = [d, j];
    }
    return baik;
  }
  naikTurun() {
    const o = this.o;
    const j = this.naik;
    if (j) {
      // turun di sisi yang kosong
      for (const s of [-1, 1, 0]) {
        const b = { x: j.x, y: j.y, z: j.z };
        const [c, d] = s ? [cos(j.arah) * s * 2, -sin(j.arah) * s * 2] : [-sin(j.arah) * 2.6, -cos(j.arah) * 2.6];
        gerakkan(this.id, b, c, d);
        if (hypot(b.x - j.x, b.z - j.z) > 1.3 || !s) {
          [o.x, o.z] = [b.x, b.z];
          break;
        }
      }
      o.y = tinggi(this.id, o.x, o.z);
      Object.assign(o, { miringX: 0, miringZ: 0 });
      j.dipakai = false;
      j.y = tinggi(this.id, j.x, j.z);
      this.naik = null;
      this.laju = 0;
      return true;
    }
    const k = this.diTanah && this.dekatKendaraan();
    if (!k) return false;
    this.naik = k;
    k.dipakai = true;
    Object.assign(o, { x: k.x, z: k.z, arah: k.arah });
    return true;
  }
  /** Panggil kendaraan terjauh ke samping pemain. Kendaraan ada di HP masing-masing, jadi tidak mengambil milik teman. */
  panggil() {
    const o = this.o;
    if (this.naik || !this.diTanah || !this.kendaraan.length) return false;
    const j = this.kendaraan.reduce((a, b) => (hypot(b.x - o.x, b.z - o.z) > hypot(a.x - o.x, a.z - o.z) ? b : a));
    for (let i = 0; i < 12; i++) {
      const a = o.arah + 1.57 + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * PI) / 6;
      const b = { x: o.x, y: o.y, z: o.z };
      const J = KENDARAAN[j.jenis];
      for (let n = 0; n < 10; n++) gerakkan(this.id, b, sin(a) * 0.26, cos(a) * 0.26, J.r);
      if (hypot(b.x - o.x, b.z - o.z) < 2.2 || abs(tinggi(this.id, b.x, b.z) - o.y) > 1.6) continue;
      Object.assign(j, { x: b.x, z: b.z, y: tinggi(this.id, b.x, b.z), arah: o.arah, miringX: 0, miringZ: 0 });
      return true;
    }
    return false;
  }
  lompat() {
    if (this.naik || !this.diTanah) return false;
    this.vy = this.P.lompat;
    this.diTanah = false;
    return true;
  }
  /** Kejadian: 'jatuh' (keluar platform Jupiter, sudah dikembalikan), 'mendarat' (dari lompatan tinggi), 'lontar' (bantalan atau geiser). */
  langkah(dt, k) {
    const o = this.o;
    const id = this.id;
    this.yaw -= k.geser[0] * 0.0062;
    this.pitch = max(-0.22, min(1.1, this.pitch + k.geser[1] * 0.0045));
    if (k.geser[0]) this.tahan = 1.2;
    this.tahan = max(0, (this.tahan ?? 0) - dt);
    this.cepat = max(0, this.cepat - dt);
    const kuat = min(1, hypot(k.x, k.y));
    const tuju = kuat ? atan2(k.x, k.y) + this.yaw : 0;
    let kejadian = null;
    if (this.naik) {
      const j = this.naik;
      const J = KENDARAAN[j.jenis];
      const maks = (k.lari ? J.boost : J.maks) * (this.cepat ? 1.35 : 1);
      this.laju += (kuat * maks - this.laju) * min(1, dt * (kuat ? J.pacu : 2.2));
      const arah0 = j.arah;
      if (kuat) j.arah = putar(j.arah, tuju, dt * (1.1 + min(J.belok, this.laju * 0.18)));
      const n = max(1, Math.ceil((this.laju * dt) / 0.25));
      let bebas = true;
      j.y -= J.melayang;
      for (let i = 0; i < n; i++) bebas = gerakkan(id, j, (sin(j.arah) * this.laju * dt) / n, (cos(j.arah) * this.laju * dt) / n, J.r) && bebas;
      if (!bebas && this.laju > 2) this.laju *= 1 - min(1, dt * 4);
      const h = (x, z) => {
        const y = tinggi(id, x, z);
        return y < HAMPA + 1 ? j.y : y;
      };
      const [s, c] = [sin(j.arah), cos(j.arah)];
      const l = J.melayang ? 1.4 : 1;
      this.goyang = (this.goyang ?? 0) + dt;
      const dasar = max(h(j.x, j.z), (h(j.x + s * l, j.z + c * l) + h(j.x - s * l, j.z - c * l)) / 2);
      j.y += (dasar - j.y) * min(1, dt * (J.melayang ? 9 : 14)) + J.melayang + (J.melayang ? sin(this.goyang * 2.4) * 0.002 : 0);
      j.y = max(j.y, dasar + J.melayang - 0.12);
      const mx = atan2(h(j.x - s * l, j.z - c * l) - h(j.x + s * l, j.z + c * l), 2 * l);
      const mz = atan2(h(j.x + c * l, j.z - s * l) - h(j.x - c * l, j.z + s * l), 2 * l);
      const belok = beda(j.arah, arah0) / max(dt, 0.001);
      j.miringX = (j.miringX ?? 0) + (mx - (j.miringX ?? 0)) * min(1, dt * 7);
      j.miringZ = (j.miringZ ?? 0) + (mz - (J.melayang ? max(-0.5, min(0.5, belok * 0.16)) : 0) - (j.miringZ ?? 0)) * min(1, dt * 7);
      Object.assign(o, { x: j.x, y: j.y, z: j.z, arah: j.arah, miringX: j.miringX, miringZ: j.miringZ, gerak: J.gerak, tanah: dasar });
      this.kecepatan = this.laju;
      if (bebas) this.aman = { x: j.x, z: j.z };
    } else {
      // menanjak curam lebih lambat
      const naik = this.diTanah && kuat ? (tinggi(id, o.x + sin(tuju), o.z + cos(tuju)) - tinggi(id, o.x, o.z)) : 0;
      const v = kuat * (k.lari ? LARI : JALAN) * (this.cepat ? 1.6 : 1) * max(0.45, min(1, 1.45 - naik * 0.7));
      this.kecepatan = v;
      if (kuat) {
        o.arah = putar(o.arah, tuju, dt * 11);
        const n = max(1, Math.ceil((v * dt) / 0.18));
        for (let i = 0; i < n; i++) gerakkan(id, o, (sin(tuju) * v * dt) / n, (cos(tuju) * v * dt) / n, 0.42, !this.diTanah);
      }
      const h = tinggi(id, o.x, o.z);
      if (this.diTanah && h - o.y > -0.7) {
        o.y = max(h - 0.1, o.y + (h - o.y) * min(1, dt * 20)); // menanjak kencang pun kaki tidak terbenam
        if (h > HAMPA) this.aman = { x: o.x, z: o.z };
        const b = tempat(id).bantal.find((b) => hypot(b.x - o.x, b.z - o.z) < (b.uap ? 1.7 : 1.4));
        if (b) {
          this.vy = sqrt(2 * this.P.g * (b.uap ? 20 : 13));
          this.diTanah = false;
          kejadian = 'lontar';
        }
      } else {
        this.vy -= this.P.g * dt;
        const y0 = o.y;
        o.y += this.vy * dt;
        // mendarat; di Jupiter hanya bila memang turun menembus permukaan platform
        // terbang ke arah lereng yang menanjak: ikut naik di permukaannya, tidak menembus bukit
        if (this.vy > 0 && o.y < h && y0 >= h - 3) o.y = h;
        if (this.vy <= 0 && o.y <= h && (id !== 'jupiter' || y0 >= h - 1)) {
          if (this.vy < -3) kejadian = 'mendarat';
          o.y = h;
          this.vy = 0;
          this.diTanah = true;
        } else this.diTanah = false;
        if (id === 'jupiter' && o.y < -22) {
          this.pindah(this.aman.x, this.aman.z, o.arah);
          kejadian = 'jatuh';
        }
      }
      o.tanah = max(h, -30);
      o.gerak = !this.diTanah ? 'a' : v < 0.4 ? 'd' : v > 6 ? 'l' : 'j';
    }
    if (kuat && !this.tahan) {
      const d = beda(o.arah + Math.PI, this.yaw);
      if (abs(d) < 2.5) this.yaw += d * dt * (this.naik ? 1.7 : 0.75);
    }
    return kejadian;
  }
  kamera(kam, dt) {
    const o = this.o;
    const jauh = (this.naik ? KENDARAAN[this.naik.jenis].jauh : 6) + min(2.2, (this.kecepatan ?? 0) * 0.07);
    const cp = cos(this.pitch);
    const tuju = { x: o.x + sin(this.yaw) * jauh * cp, y: o.y + 1.6 + sin(this.pitch) * jauh, z: o.z + cos(this.yaw) * jauh * cp };
    for (const f of [0.2, 0.4, 0.6, 0.8, 1]) {
      const h = tinggi(this.id, o.x + (tuju.x - o.x) * f, o.z + (tuju.z - o.z) * f) + 0.55;
      const y = o.y + 1.6 + (tuju.y - o.y - 1.6) * f;
      if (y < h) tuju.y += (h - y) / f;
    }
    // bangunan tepat di tempat kamera: geser ke samping
    for (const b of halangDekat(this.id, tuju.x, tuju.z)) {
      const [dx, dz] = [tuju.x - b.x, tuju.z - b.z];
      const d = hypot(dx, dz);
      if (d < b.r + 0.6 && tuju.y < b.t && b.r > 0.9) [tuju.x, tuju.z] = [b.x + (dx / (d || 1)) * (b.r + 0.6), b.z + (dz / (d || 1)) * (b.r + 0.6)];
    }
    const p = (this.kam ??= { ...tuju, fx: o.x, fy: o.y + 1.5, fz: o.z });
    const a = 1 - Math.exp(-dt * 11);
    p.x += (tuju.x - p.x) * a;
    p.y += (tuju.y - p.y) * (1 - Math.exp(-dt * 8));
    p.z += (tuju.z - p.z) * a;
    p.y = max(p.y, tinggi(this.id, p.x, p.z) + 0.4);
    p.fx += (o.x - p.fx) * min(1, a * 1.4);
    p.fy += (o.y + 1.55 - p.fy) * (1 - Math.exp(-dt * 10));
    p.fz += (o.z - p.fz) * min(1, a * 1.4);
    kam.position.set(p.x, p.y, p.z);
    kam.lookAt(p.fx, p.fy, p.fz);
  }
}
