import { describe, expect, it } from 'vitest';
import { Kendara, selisih } from '../gerak/fisika.js';
import { KENDARAAN, nomorKendaraan } from '../gerak/kendaraan.js';
import { Pandu, tahapTercapai } from '../gerak/pandu.js';
import { isiPulau } from '../peta/isi.js';
import { HALTE, ZONA } from '../peta/zona.js';
import { UPAH, antreanSoal, batasJalanan, nilaiUjian, skorKota } from './aturan.js';
import { KATEGORI, susunMisi } from './misi.js';
import { bacaKota, tulisKota } from './pos.js';
import { rekap } from './rekap.js';

const jawab = (h) => ({ p1: 'A', t1: 10, h1: h });
const buat = (n, bobot = () => 10) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`q${i + 1}`, bobot(i)]));
const isi = (poin, benar, salah) => Object.fromEntries(Object.keys(poin).slice(0, benar + salah).map((id, i) => [id, jawab(i < benar)]));

describe('Nilai Ujian dan Uang Kota', () => {
  it('benar 100%, salah 50%, belum dijawab 0, berapa pun jumlah soalnya', () => {
    for (const n of [10, 20, 30, 50, 73]) {
      const poin = buat(n);
      for (const [b, s] of [[0, 0], [n, 0], [0, n], [3, 4], [n - 5, 5]]) expect(skorKota(isi(poin, b, s), poin).nilai).toBe(Math.round(((b + s * 0.5) / n) * 1000) / 10);
    }
  });
  it('memakai perbandingan bobot bila poin soal berbeda', () => {
    const poin = { q1: 30, q2: 10, q3: 60 };
    expect(skorKota({ q1: jawab(true), q2: jawab(false) }, poin).nilai).toBe(35);
    expect(nilaiUjian(30, 10, 100)).toBe(35);
  });
  it('uang jalanan sebanyak apa pun tidak mengubah nilai', () => {
    const poin = buat(10);
    const j = isi(poin, 4, 2);
    const [a, b] = [skorKota(j, poin, 0), skorKota(j, poin, 1e9)];
    expect(a.nilai).toBe(b.nilai);
    expect(a.skor).toBe(4 * UPAH.benar + 2 * UPAH.salah);
    expect(b.skor).toBe(a.skor + batasJalanan(6, 10));
  });
  it('jawaban yang belum dinilai dan soal asing tidak dihitung', () => {
    const s = skorKota({ q1: { p1: 'A', t1: 1 }, zz: jawab(true) }, buat(10));
    expect([s.selesai, s.nilai, s.skor]).toEqual([0, 0, 0]);
  });
  it('antrean soal tidak berulang dan berbeda antarsiswa', () => {
    const id = Object.keys(buat(50));
    const [a, b] = [antreanSoal(id, 'X-1'), antreanSoal(id, 'X-2')];
    expect(new Set(a).size).toBe(50);
    expect([...a].sort()).toEqual([...id].sort());
    expect(a).not.toEqual(b);
    expect(antreanSoal(id, 'X-1')).toEqual(a);
  });
  it('rekap memuat kolom yang diminta, urut nomor absen', () => {
    const r = rekap([{ absen: 9, nama: '=Budi', selesai: 7, benar: 5, nilai: 60, skor: 900, peringkat: 1 }, { absen: 2, nama: 'Ani', selesai: 10, benar: 10, nilai: 100, skor: 800, peringkat: 2 }], { jumlah: 10 });
    expect(r.kepala.slice(0, 7)).toEqual(['No. Absen', 'Nama', 'Progres', 'Benar', 'Salah', 'Nilai Ujian (0-100)', 'Uang Kota']);
    expect(r.isi).toEqual([[2, 'Ani', '10/10', 10, 0, 100, 800, 2], [9, "'=Budi", '7/10', 5, 2, 60, 900, 1]]);
  });
});

describe('Misi', () => {
  it('jumlah misi = jumlah soal, semua kategori dan zona kebagian, tidak ada kategori berturut-turut', () => {
    for (const n of [1, 10, 20, 30, 50, 100]) {
      const m = susunMisi({ jumlah: n, kunci: 'AB-7', zona: 'hutan', detik: 60 });
      expect(m.map((x) => x.no)).toEqual(Array.from({ length: n }, (_, i) => i + 1));
      expect(m[0].zona).toBe('hutan');
      for (const x of m) {
        expect(KENDARAAN[nomorKendaraan(x.kendaraan)].id).toBe(x.kendaraan);
        expect(x.tahap.length).toBeGreaterThan(0);
        for (const t of x.tahap) expect([t.x, t.y, t.z, t.r].every(Number.isFinite)).toBe(true);
      }
      if (n < 20) continue;
      expect(new Set(m.map((x) => x.j)).size).toBe(Object.keys(KATEGORI).length);
      expect(new Set(m.map((x) => x.zona)).size).toBe(ZONA.length);
      for (let i = 1; i < n; i++) expect(m[i].j).not.toBe(m[i - 1].j);
    }
  });
  it('sama untuk siswa yang sama, berbeda untuk siswa lain', () => {
    const f = (kunci) => JSON.stringify(susunMisi({ jumlah: 20, kunci, zona: 'kota', detik: 60 }));
    expect(f('K-1')).toBe(f('K-1'));
    expect(f('K-1')).not.toBe(f('K-2'));
  });
});

describe('Kiriman keadaan', () => {
  it('≤ 40 huruf dan terbaca lagi dengan tepat', () => {
    const o = { x: -1464.3, y: 211.4, z: 1399.8, a: 4.2, v: 66.1, kd: 6, k: 19, cat: 7, s: 't', uang: 12345, misi: 99, ev: { jenis: 'b', no: 35, x: -20.4, z: 800.1 } };
    const t = tulisKota(o);
    expect(t.length).toBeLessThanOrEqual(40);
    const q = bacaKota(t);
    for (const n of ['x', 'y', 'z', 'v']) expect(q[n]).toBeCloseTo(o[n], 1);
    expect(Math.abs(selisih(q.a, o.a))).toBeLessThan(0.01);
    expect([q.kd, q.k, q.cat, q.s, q.uang, q.misi, q.ev.jenis, q.ev.no]).toEqual([6, 19, 7, 't', 12345, 99, 'b', 35]);
    expect(bacaKota('rusak')).toBeNull();
  });
});

describe('Berkendara dan pemandu', () => {
  const P = isiPulau();
  const h = P.peta.simpang[HALTE[0].id];
  it('salah arah terdeteksi bila terus menjauh, dan hilang setelah berbalik', () => {
    const pandu = new Pandu(P.peta);
    const e = h.ruas[0];
    const t = P.peta.titik(e, 4);
    pandu.tujuan({ x: t.x, z: t.z, y: t.y });
    let kabar = 0;
    const jalan = [...Array(120)].map((_, i) => i * 0.1);
    const lewat = (f) => jalan.forEach((w) => {
      const q = P.peta.rute(t.x, t.z, ...[P.peta.simpang.f2.x, P.peta.simpang.f2.z], t.y + 1).titik;
      const i = Math.min(q.length - 1, Math.floor(f(w) / 8));
      if (pandu.langkah(0.1, { x: q[i][0], y: q[i][1], z: q[i][2], v: 20, udara: false })) kabar++;
    });
    lewat((w) => 40 + w * 20);
    expect(kabar).toBe(1);
    expect(pandu.salah).toBe(true);
    expect(pandu.panah().length).toBeGreaterThan(1);
    lewat((w) => 280 - w * 20);
    expect(pandu.salah).toBe(false);
  });
  it('mobil yang masuk laut minta dijemput, kapal amfibi tidak', () => {
    for (const [id, harus] of [['sport', true], ['amfibi', false]]) {
      const k = new Kendara(P, 0);
      k.ganti(nomorKendaraan(id));
      k.taruh(-1380, 1200, 0, 0);
      const e = [];
      for (let i = 0; i < 90; i++) k.langkah(1 / 30, { belok: 0, gas: 1, rem: false, drift: false, nitro: false, naik: 0 }), e.push(...k.kejadian.splice(0).map((x) => x[0]));
      expect(e.includes('tenggelam')).toBe(harus);
    }
  });
  it('kendaraan terbang tidak pernah menembus batas tinggi dan mendarat sendiri dengan lembut', () => {
    for (const id of ['heli', 'vtol']) {
      const k = new Kendara(P, 0);
      k.ganti(nomorKendaraan(id));
      k.taruh(h.x, h.z, 0);
      for (let i = 0; i < 1500; i++) k.langkah(1 / 30, { belok: 0.1, gas: 1, rem: false, naik: 1 });
      expect(k.y).toBeLessThanOrEqual(261);
      let keras = 0;
      for (let i = 0; i < 3000 && k.terbang; i++) k.langkah(1 / 30, { belok: 0, gas: 0, rem: true, naik: -1 }), (keras = k.vy);
      expect(k.terbang).toBe(false);
      expect(keras).toBeGreaterThan(-3);
    }
  });
  it('tahap berhenti menunggu kendaraan benar-benar diam', () => {
    const t = { j: 'berhenti', x: 0, y: 0, z: 0, r: 8 };
    expect(tahapTercapai(t, { x: 3, y: 0, z: 0 }, 0.2)).toBe(false);
    expect(tahapTercapai(t, { x: 3, y: 0, z: 0 }, 0.9)).toBe(true);
    expect(tahapTercapai({ ...t, j: 'mendarat' }, { x: 3, y: 0, z: 0, terbang: true }, 2)).toBe(false);
  });
});
