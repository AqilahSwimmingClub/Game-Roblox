import { describe, expect, it } from 'vitest';
import { Kendara, selisih } from '../gerak/fisika.js';
import { JALAN_KAKI, KENDARAAN, jelajah, nomorKendaraan } from '../gerak/kendaraan.js';
import { Pandu, tahapTercapai } from '../gerak/pandu.js';
import { isiPulau } from '../peta/isi.js';
import { HALTE, RUAS, ZONA, didalam, zonaDi } from '../peta/zona.js';
import { UPAH, antreanSoal, batasJalanan, nilaiUjian, skorKota } from './aturan.js';
import { GADGET, pilihGadget } from './gadget.js';
import { JENIS_PARKIR, Pejalan, koper, parkir, parkirTerdekat } from './keramaian.js';
import { JARAK_PINDAH, KATEGORI, jarakMisi, susunMisi } from './misi.js';
import { bacaKota, tulisKota } from './pos.js';
import { rekap } from './rekap.js';
import { WARGA } from './warga.js';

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
  it('waktu longgar: tiap misi pindah wilayah dan tidak pernah lebih dekat dari jarak minimum', () => {
    for (const [n, detik] of [[10, 180], [20, 120], [20, 90]])
      for (let absen = 1; absen <= 8; absen++) {
        const D = jarakMisi(detik);
        expect(D).toBeGreaterThanOrEqual(JARAK_PINDAH);
        const m = susunMisi({ jumlah: n, kunci: `J-${absen}`, zona: 'kota', detik });
        for (let i = 1; i < n; i++) {
          expect(m[i].zona).not.toBe(m[i - 1].zona);
          if (m[i].j === 'kejar') continue; // gerbang pertamanya memang di tengah perjalanan
          const [a, b] = [m[i - 1].tahap.at(-1), m[i].tahap[0]];
          expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(D * 0.4);
        }
      }
  });
  it('tujuan jalan kaki selalu di tanah kering dan tidak di dalam bangunan', () => {
    const P = isiPulau();
    let n = 0;
    for (let absen = 1; absen <= 12; absen++)
      for (const t of susunMisi({ jumlah: 30, kunci: `K-${absen}`, zona: 'pantai', detik: 60 }).flatMap((x) => x.tahap)) {
        expect(didalam(t.x, t.z, 100)).toBe(true);
        if (t.j !== 'kaki') continue;
        n++;
        expect(P.peta.tanah(t.x, t.z)).toBeGreaterThan(0.5);
        expect(P.tabrak(t.x, t.z, 0.5, t.y)).toBeNull();
      }
    expect(n).toBeGreaterThan(20);
  });
  it('sama untuk siswa yang sama, berbeda untuk siswa lain', () => {
    const f = (kunci) => JSON.stringify(susunMisi({ jumlah: 20, kunci, zona: 'kota', detik: 60 }));
    expect(f('K-1')).toBe(f('K-1'));
    expect(f('K-1')).not.toBe(f('K-2'));
  });
});

describe('Kiriman keadaan', () => {
  it('≤ 40 huruf dan terbaca lagi dengan tepat', () => {
    const o = { x: -2239.4, y: 211.4, z: 2739.8, a: 4.2, v: 66.1, kd: 11, k: 19, cat: 7, s: 't', uang: 12345, misi: 99, ev: { jenis: 'b', no: 35, x: -20.4, z: 800.1 } };
    const t = tulisKota(o);
    expect(t.length).toBeLessThanOrEqual(40);
    const q = bacaKota(t);
    for (const n of ['x', 'y', 'z', 'v']) expect(q[n]).toBeCloseTo(o[n], 1);
    expect(Math.abs(selisih(q.a, o.a))).toBeLessThan(0.01);
    expect([q.kd, q.k, q.cat, q.s, q.uang, q.misi, q.ev.jenis, q.ev.no]).toEqual([11, 19, 7, 't', 12345, 99, 'b', 35]);
    expect(bacaKota('rusak')).toBeNull();
  });
});

describe('Peta', () => {
  const { peta } = isiPulau();
  it('semua simpang tersambung, halte berada di wilayahnya, dan jalannya di dalam peta', () => {
    const lihat = new Set(['k23']);
    for (const id of lihat) for (const e of peta.simpang[id].ruas) lihat.add(e.a).add(e.b);
    expect(Object.keys(peta.simpang).filter((id) => !lihat.has(id))).toEqual([]);
    expect(peta.ruas.length).toBe(RUAS.length);
    for (const h of HALTE) expect(`${h.id} ${zonaDi(peta.simpang[h.id].x, peta.simpang[h.id].z).id}`).toBe(`${h.id} ${h.zona}`);
    for (const e of peta.ruas) for (let k = 0; k <= e.n; k++) expect(didalam(e.x[k], e.z[k], 150)).toBe(true);
  });
  it('wilayah berjauhan: pusatnya paling dekat 1,1 km satu sama lain', () => {
    for (const a of ZONA) for (const b of ZONA) if (a !== b) expect(Math.hypot(a.pusat[0] - b.pusat[0], a.pusat[1] - b.pusat[1])).toBeGreaterThan(1100);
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
  it('mobil yang masuk laut dalam mengapung dan siswanya berenang, kapal amfibi tidak', () => {
    for (const [id, harus] of [['sport', true], ['amfibi', false]]) {
      const k = new Kendara(P, 0);
      k.ganti(nomorKendaraan(id));
      k.taruh(-1400, 1600, 0, 0);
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
  const kaki = () => {
    const k = new Kendara(P, 2);
    k.ganti(JALAN_KAKI);
    k.taruh(0, 90, 0);
    return k;
  };
  const diam = { jx: 0, jy: 0, naik: 0, arah: 0 };
  it('berjalan mengikuti arah tongkat, berlari lebih cepat, dan melompat sekali tiap tekan', () => {
    const jauh = (m) => {
      const k = kaki();
      for (let i = 0; i < 60; i++) k.langkah(1 / 30, { ...diam, jy: 1, ...m });
      return Math.hypot(k.x, k.z - 90);
    };
    expect(jauh({})).toBeGreaterThan(7);
    expect(jauh({ drift: true })).toBeGreaterThan(jauh({}) * 1.5);
    const k = kaki();
    let lompat = 0;
    let atas = 0;
    for (let i = 0; i < 120; i++) k.langkah(1 / 30, { ...diam, naik: 1 }), (lompat += k.kejadian.splice(0).filter((e) => e[0] === 'lompatKaki').length), (atas = Math.max(atas, k.y));
    expect(lompat).toBe(1);
    expect(k.terbang).toBe(false);
    expect(atas - k.y).toBeGreaterThan(1);
  });
  it('jetpack terbang, habis lalu meluncur pelan ke tanah, dan terisi lagi sendiri', () => {
    const k = kaki();
    let atas = 0;
    for (let i = 0; i < 30 * 9; i++) k.langkah(1 / 30, { ...diam, jy: 1, nitro: true }), (atas = Math.max(atas, k.y));
    expect(k.bahan).toBeLessThan(0.05);
    expect(atas).toBeGreaterThan(30);
    expect(atas).toBeLessThan(160);
    let jatuh = 0;
    for (let i = 0; i < 1200 && k.terbang; i++) k.langkah(1 / 30, diam), i > 30 && (jatuh = Math.min(jatuh, k.vy));
    expect(k.terbang).toBe(false);
    expect(jatuh).toBeGreaterThan(-6);
    for (let i = 0; i < 90; i++) k.langkah(1 / 30, diam);
    expect(k.bahan).toBe(1);
  });
  it('jatuh ke laut: berenang, bisa keluar dengan jetpack, tidak pernah tenggelam', () => {
    const k = kaki();
    k.taruh(-1400, 1600, 0, 0);
    for (let i = 0; i < 200; i++) k.langkah(1 / 30, { ...diam, jy: 1 });
    expect(k.renang).toBe(true);
    expect(k.kejadian.some((e) => e[0] === 'tenggelam')).toBe(false);
    for (let i = 0; i < 30; i++) k.langkah(1 / 30, { ...diam, nitro: true });
    expect(k.y).toBeGreaterThan(3);
  });
  it('mendarat otomatis dari mana pun setelah diminta', () => {
    for (const id of ['heli', 'vtol']) {
      const k = new Kendara(P, 0);
      k.ganti(nomorKendaraan(id));
      k.taruh(h.x, h.z, 0);
      for (let i = 0; i < 300; i++) k.langkah(1 / 30, { belok: 0, gas: 1, naik: 1 });
      k.autoDarat = true;
      const e = [];
      for (let i = 0; i < 3000 && !e.includes('sudahDarat'); i++) k.langkah(1 / 30, { belok: 0, gas: 0, naik: 0 }), e.push(...k.kejadian.splice(0).map((x) => x[0]));
      expect(e).toContain('sudahDarat');
      expect(k.terbang).toBe(false);
    }
  });
  it('kecepatan jelajah naik menurut jarak dan ada batasnya', () => {
    expect(jelajah(100)).toBe(1);
    expect(jelajah(900)).toBeGreaterThan(1.1);
    expect(jelajah(9000)).toBe(jelajah(3000));
    expect(jelajah(Infinity)).toBe(1);
  });
  it('tahap jalan kaki harus benar-benar turun dari kendaraan', () => {
    const t = { j: 'kaki', x: 0, y: 0, z: 0, r: 4.5 };
    expect(tahapTercapai(t, { x: 1, y: 0, z: 0, kaki: false }, 9)).toBe(false);
    expect(tahapTercapai(t, { x: 1, y: 0, z: 0, kaki: true }, 0)).toBe(true);
  });
  it('tahap berhenti menunggu kendaraan benar-benar diam', () => {
    const t = { j: 'berhenti', x: 0, y: 0, z: 0, r: 8 };
    expect(tahapTercapai(t, { x: 3, y: 0, z: 0 }, 0.2)).toBe(false);
    expect(tahapTercapai(t, { x: 3, y: 0, z: 0 }, 0.9)).toBe(true);
    expect(tahapTercapai({ ...t, j: 'mendarat' }, { x: 3, y: 0, z: 0, terbang: true }, 2)).toBe(false);
  });
});

describe('Pijakan', () => {
  it('kaki berpijak di trotoar, aspal, dan simpang yang terlihat, tidak tenggelam', () => {
    const P = isiPulau();
    const k = new Kendara(P, 0);
    k.ganti(JALAN_KAKI);
    const tinggi = (e, s, l) => {
      const t = P.peta.titik(e, s, l);
      k.taruh(t.x, t.z, t.a);
      for (let i = 0; i < 20; i++) k.langkah(1 / 30, { belok: 0, gas: 0, jx: 0, jy: 0 });
      return [k.y - t.y, k.terbang];
    };
    const kota = P.peta.ruas.filter((e) => e.tepi === 'gedung' && !e.melayang && !['rn', 're', 'rs', 'rw'].includes(e.a) && e.total > 120);
    expect(kota.length).toBeGreaterThan(5);
    for (const e of kota) {
      for (const s of [-1, 1]) {
        const [h, terbang] = tinggi(e, e.total / 2, s * (e.lebar / 2 + 1.2));
        expect(h).toBeGreaterThan(0.16);
        expect(terbang).toBe(false);
      }
      expect(tinggi(e, e.total / 2, 0)[0]).toBeGreaterThan(0.06);
    }
    const s = P.peta.simpang[kota[0].a];
    k.taruh(s.x, s.z, 0);
    for (let i = 0; i < 20; i++) k.langkah(1 / 30, { belok: 0, gas: 0, jx: 0, jy: 0 });
    expect(k.y - s.y).toBeGreaterThan(0.08);
  });
  it('dari jalan ke trotoar lalu ke rumput bisa dilewati berjalan kaki bolak-balik', () => {
    const P = isiPulau();
    for (const e of P.peta.ruas.filter((e) => e.tepi === 'gedung' && !e.melayang && e.total > 120))
      for (const s of [-1, 1]) {
        const k = new Kendara(P, 0);
        k.ganti(JALAN_KAKI);
        const t = P.peta.titik(e, e.total / 2, 0);
        const ke = t.a + (s * Math.PI) / 2;
        k.taruh(t.x, t.z, ke);
        for (let i = 0; i < 40; i++) k.langkah(1 / 30, { belok: 0, gas: 0, jx: 0, jy: 1, arah: ke });
        const jauh = Math.hypot(k.x - t.x, k.z - t.z);
        for (let i = 0; i < 90; i++) k.langkah(1 / 30, { belok: 0, gas: 0, jx: 0, jy: 1, arah: ke + Math.PI });
        expect(jauh).toBeGreaterThan(4);
        expect((k.x - t.x) * Math.sin(ke) + (k.z - t.z) * Math.cos(ke)).toBeLessThan(jauh - 3);
      }
  });
});

describe('Isi kota', () => {
  const P = isiPulau();
  it('mobil parkir di pinggir jalan, tidak di jalur, dan jauh dari tempat mulai', () => {
    const { isi } = parkir(P.peta);
    expect(isi.length).toBeGreaterThan(150);
    for (const m of isi) {
      expect(JENIS_PARKIR).toContain(m.kd);
      expect(P.tabrak(m.x, m.z, 0.8, m.y, {})).toBeFalsy();
      for (const h of HALTE) expect(Math.hypot(P.peta.simpang[h.id].x - m.x, P.peta.simpang[h.id].z - m.z)).toBeGreaterThan(60);
    }
  });
  it('mobil parkir terdekat bisa dipinjam sekali, lalu hilang dari tempatnya', () => {
    const p = parkir(P.peta);
    const m = p.isi[10];
    expect(parkirTerdekat(p, m.x + 1, m.y, m.z, new Set())).toBe(m);
    expect(parkirTerdekat(p, m.x + 1, m.y, m.z, new Set([m.i]))).not.toBe(m);
  });
  it('koper rahasia ada di tanah kering dan bisa didatangi', () => {
    const { isi } = koper(P);
    expect(isi.length).toBeGreaterThan(80);
    for (const q of isi) expect(q.y).toBeGreaterThan(1.7), expect(P.tabrak(q.x, q.z, 1, q.y, {})).toBeFalsy();
  });
  it('warga sama letaknya di semua HP dan menepi dari kendaraan yang ngebut', () => {
    const lihat = (mobil, dt = 0.016, n = 1) => {
      const w = new Pejalan(P.peta);
      let hasil = [];
      for (let i = 0; i < n; i++) (hasil = []), w.sekitar(500, dt, 170, 60, 80, mobil, (q) => hasil.push([q.x, q.z]));
      return hasil;
    };
    const diam = { x: 1e6, z: 0, v: 0 };
    const a = lihat(diam);
    expect(a.length).toBeGreaterThan(3);
    expect(lihat(diam)).toEqual(a);
    const mobil = { x: a[0][0] + 1, z: a[0][1], v: 20 };
    const b = lihat(mobil, 0.1, 20);
    expect(Math.hypot(b[0][0] - a[0][0], b[0][1] - a[0][1])).toBeGreaterThan(1);
  });
  it('20 karakter manusia berbeda, beberapa berhijab', () => {
    expect(WARGA).toHaveLength(20);
    expect(new Set(WARGA.map((w) => w.nama)).size).toBe(20);
    expect(WARGA.filter((w) => w.wujud.rambut === 'hijab').length).toBeGreaterThanOrEqual(3);
  });
  it('gadget hanya untuk diri sendiri; yang tertinggal lebih sering mendapat drone', () => {
    for (const r of [0, 0.4, 0.7, 0.99]) for (const t of [true, false]) expect(GADGET[pilihGadget(t, () => r)]).toBeTruthy();
    expect(pilihGadget(true, () => 0.5)).toBe('drone');
  });
});
