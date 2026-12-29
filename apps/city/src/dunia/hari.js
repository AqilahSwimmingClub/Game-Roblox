/** Waktu dan cuaca: pagi → siang → senja → malam, cerah → gerimis → kabut → berangin. Dihitung dari jam bersama, jadi sama di semua HP. */
import * as THREE from 'three';
import { angin } from '../../../racing/src/dunia/bahan.js';
import { buatCuaca } from '../../../racing/src/dunia/cuaca.js';
import { kubah, pantulan } from '../../../racing/src/dunia/langit.js';
import { acakTitik } from '../../../ekspedisi/src/dunia/derau.js';
import { uBasah } from './tanah.js';

const { min, max, sin, cos, PI, floor } = Math;
const C = (x) => new THREE.Color(x);
export const LAMA_HARI = 720; // detik untuk satu putaran pagi–malam
const LAMA_CUACA = 150;
export const FASE = [
  { id: 'pagi', nama: 'Pagi', atas: '#4a8fe0', tengah: '#f6c9a0', bawah: '#ffe3bd', cahaya: '#ffd9a8', kuat: 3, awan: '#ffeede', hemi: ['#dfeaff', '#b79a78', 1.15], kabut: '#f0dcc4', tebal: 0.00105, pajanan: 1.02, nyala: 0.12, bintang: 0 },
  { id: 'siang', nama: 'Siang', atas: '#1b74de', tengah: '#66b8f4', bawah: '#d2ecfa', cahaya: '#fff4dc', kuat: 3.7, awan: '#ffffff', hemi: ['#d2e9ff', '#a9a282', 1.15], kabut: '#c6e2f2', tebal: 0.0008, pajanan: 0.98, nyala: 0, bintang: 0 },
  { id: 'senja', nama: 'Senja', atas: '#46529e', tengah: '#ef8a55', bawah: '#ffc77c', cahaya: '#ffa45a', kuat: 3.3, awan: '#ffae84', hemi: ['#ffcfae', '#6d5a50', 1], kabut: '#eeb084', tebal: 0.00115, pajanan: 1, nyala: 0.6, bintang: 0.05 },
  { id: 'malam', nama: 'Malam', atas: '#050b22', tengah: '#10214a', bawah: '#27427a', cahaya: '#a9c4ff', kuat: 1.15, awan: '#31466f', hemi: ['#7f9de8', '#33406a', 1.25], kabut: '#1b2d58', tebal: 0.0012, pajanan: 1.28, nyala: 1, bintang: 1, malam: true },
];
export const CUACA = { cerah: 'Cerah', gerimis: 'Gerimis', kabut: 'Berkabut', angin: 'Berangin' };
/** detik = jam bersama. */
export function keadaanHari(detik) {
  const p = ((detik / LAMA_HARI) % 1) * 4;
  const i = floor(p);
  const f = max(0, min(1, (p - i - 0.72) / 0.28)); // bertahan lama, lalu berganti perlahan
  const n = floor(detik / LAMA_CUACA);
  const pilih = (k) => ['cerah', 'cerah', 'gerimis', 'cerah', 'kabut', 'angin', 'cerah'][floor(acakTitik(k, 17) * 7)];
  const t = (detik % LAMA_CUACA) / LAMA_CUACA;
  return { fase: i, lanjut: (i + 1) % 4, f, p: p / 4, cuaca: pilih(n), kuat: min(1, t * 9, (1 - t) * 9) };
}
export const uNyala = { value: 0 };

export class Hari {
  constructor(dunia) {
    this.d = dunia;
    this.w = FASE.map((f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === 'string' && v[0] === '#' ? C(v) : k === 'hemi' ? [C(v[0]), C(v[1]), v[2]] : v])));
    this.arena = (f, s) => ({ langit: { atas: f.atas, tengah: f.tengah, bawah: f.bawah, cahaya: f.cahaya, warnaAwan: f.awan, awan: 0.45, bintang: f.bintang, bulan: f.malam, surya: s }, hemi: f.hemi, malam: f.malam, jalan: { tepi: [] } });
    this.langit = kubah(this.arena(FASE[1], [0.4, 0.8, 0.3]));
    this.langit.renderOrder = 2;
    this.langit.frustumCulled = false;
    this.pantul = [];
    this.surya = new THREE.Vector3(0, 1, 0);
    this.hujan = buatCuaca({ jenis: 'hujan', kuat: 0.32 }, dunia.k.partikel);
    this.salju = buatCuaca({ jenis: 'salju', kuat: 0.6 }, dunia.k.partikel);
    this.kabut = C('#fff');
    dunia.scene.add(this.langit, this.hujan, this.salju);
  }
  #arahSurya(p) {
    // pagi rendah di timur, siang tinggi, senja rendah di barat, malam = bulan
    const s = p < 0.75 ? ((p + 0.06) / 0.81) * PI : 0;
    if (p >= 0.75) return this.surya.set(-0.35, 0.75, -0.5).normalize();
    return this.surya.set(cos(s) * 0.92, max(0.2, sin(s) * 0.95), 0.36).normalize();
  }
  langkah(detik, di) {
    const h = (this.kini = keadaanHari(detik));
    const { d } = this;
    const [a, b, f] = [this.w[h.fase], this.w[h.lanjut], h.f];
    const u = this.langit.material.uniforms;
    const mendung = (this.mendung = (this.mendung ?? 0) + ((h.cuaca === 'gerimis' ? 1 : h.cuaca === 'kabut' ? 0.6 : 0) * h.kuat - (this.mendung ?? 0)) * 0.02);
    for (const [n, k] of [['atas', 'atas'], ['tengah', 'tengah'], ['bawah', 'bawah'], ['cahaya', 'cahaya'], ['awanW', 'awan']]) {
      u[n].value.copy(a[k]).lerp(b[k], f);
      if (mendung > 0.01 && n !== 'cahaya') u[n].value.lerp(this.kabut, mendung * 0.55);
    }
    u.awan.value = 0.42 + mendung * 0.4;
    u.bintang.value = a.bintang + (b.bintang - a.bintang) * f;
    const malam = (this.malam = (a.malam ? 1 - f : 0) + (b.malam ? f : 0));
    u.malam.value = malam;
    u.bulan.value = malam > 0.6 ? 1 : 0;
    const redup = h.lanjut === 3 || h.fase === 3 ? max(0.12, Math.abs(f - 0.5) * 2) : 1; // matahari terbenam dulu, baru bulan terbit
    this.#arahSurya(h.fase === 3 && f > 0.5 ? 0.002 : h.fase === 2 && f > 0.5 ? 0.76 : h.p);
    u.surya.value.copy(this.surya);
    d.surya.color.copy(a.cahaya).lerp(b.cahaya, f);
    d.surya.intensity = (a.kuat + (b.kuat - a.kuat) * f) * redup * (1 - mendung * 0.55);
    d.hemi.color.copy(a.hemi[0]).lerp(b.hemi[0], f);
    d.hemi.groundColor.copy(a.hemi[1]).lerp(b.hemi[1], f);
    d.hemi.intensity = (a.hemi[2] + (b.hemi[2] - a.hemi[2]) * f) * 0.95;
    d.renderer.toneMappingExposure = a.pajanan + (b.pajanan - a.pajanan) * f;
    this.kabut.copy(a.kabut).lerp(b.kabut, f);
    d.scene.fog.color.copy(this.kabut);
    d.scene.fog.density = (a.tebal + (b.tebal - a.tebal) * f) * d.k.kabut * (1 + mendung * (h.cuaca === 'kabut' ? 3.2 : 1));
    uNyala.value = max(a.nyala + (b.nyala - a.nyala) * f, mendung * 0.35);
    // laut memantulkan langit yang sama
    const L = d.laut.material.uniforms;
    L.langit.value.copy(u.bawah.value);
    L.puncak.value.copy(u.atas.value);
    L.cahaya.value.copy(d.surya.color).multiplyScalar(min(1, d.surya.intensity / 3));
    L.surya.value.copy(this.surya);
    L.terang.value = 1 - malam * 0.72 - mendung * 0.2;
    // cuaca
    const berangin = h.cuaca === 'angin' ? h.kuat : 0;
    angin.value = 1 + berangin * 1.9 + mendung * 0.4;
    L.angin.value = 1 + berangin * 0.8;
    const bersalju = di.zona === 'salju';
    uBasah.value += ((h.cuaca === 'gerimis' && !bersalju ? h.kuat : 0) - uBasah.value) * 0.01;
    this.gerimis = h.cuaca === 'gerimis' && !bersalju && h.kuat > 0.2 ? h.kuat : 0;
    this.hujan.visible = this.gerimis > 0;
    this.salju.visible = bersalju && di.y > 20;
    for (const x of [this.hujan, this.salju]) if (x.visible) x.userData.langkah(d.kamera, di.laju, d.tinggi);
    this.langit.position.copy(d.kamera.position);
    // pantulan langit untuk kaca dan cat: satu gambar tiap fase, dibuat saat pertama dibutuhkan
    const q = f < 0.5 ? h.fase : h.lanjut;
    if (this.fasePantul !== q) {
      this.fasePantul = q;
      this.pantul[q] ??= pantulan(d.renderer, this.arena(FASE[q], [0.4, 0.6, 0.3])).target;
      d.scene.environment = this.pantul[q].texture;
    }
  }
  buang() {
    for (const p of this.pantul) p?.dispose();
  }
}

