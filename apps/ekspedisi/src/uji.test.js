import { describe, expect, it } from 'vitest';
import { hitungSkor, jawabDari, kodeAcak, milikTim, sisaWaktu, statusMisi, urutkan, urutkanTim, zonaDari } from './aturan.js';
import { TokoLokal } from './data/toko-lokal.js';
import { Sesi } from './data/sesi.js';
import { Wasit } from './data/wasit.js';
import { majukan, rute } from './data/bot.js';
import { BATAS, JAMUR, JEMBATAN, LUNCUR, MULAI, MUTIARA, PARKIR, RAK_SELAM, SEMUA_DERMAGA, TAMBAT, TITIK, diPulauKecil, diSungai, gerakkan, kePantai, letakMisi, penghalang, pijakan, tinggiTanah } from './dunia/pulau.js';
import { Pemain } from './main/pemain.js';
import { bacaBerkas, bacaTabel, bacaTeks, keCsv, keJson } from './soal/impor.js';
import { SOAL_CONTOH } from './soal/contoh.js';

const berkas = (nama, isi) => ({ name: nama, arrayBuffer: async () => new TextEncoder().encode(isi).buffer });
const b1 = (t) => ({ p1: 'A', h1: true, t1: t });
const salah = (t) => ({ p1: 'A', h1: false, t1: t });

describe('skor', () => {
  const poin = { q1: 10, q2: 10, q3: 20, q4: 10, q5: 15 };
  it('penuh, separuh, dan bonus tiga beruntun', () => {
    expect(hitungSkor({ q1: b1(1), q2: b1(2), q3: b1(3) }, poin)).toMatchObject({ skor: 50, bonus: 10, benar: 3, streak: 3, terakhir: 3 });
    // benar di kesempatan kedua: separuh poin dan streak kembali nol
    expect(hitungSkor({ q1: b1(1), q2: { ...salah(2), p2: 'B', h2: true, t2: 3 }, q3: b1(4), q4: b1(5) }, poin)).toMatchObject({ skor: 45, bonus: 0, streak: 2 });
  });
  it('jawaban salah pertama belum selesai bila boleh mengulang', () => {
    expect(statusMisi(salah(1), true)).toMatchObject({ selesai: false, ke: 2 });
    expect(statusMisi(salah(1), false)).toMatchObject({ selesai: true, benar: false });
    expect(statusMisi({ p1: 'A', t1: 5 }, true).selesai).toBe(false);
  });
  it('soal yang tidak dikenal tidak dihitung', () => expect(hitungSkor({ q99: b1(1) }, poin).skor).toBe(0));
  it('seri dimenangkan yang lebih cepat, juga antartim', () => {
    const b = [{ uid: 'a', skor: 30, terakhir: 900, absen: 1, tim: 'merah', selesai: 3 }, { uid: 'b', skor: 30, terakhir: 500, absen: 2, tim: 'biru', selesai: 3 }, { uid: 'c', skor: 0, terakhir: null, absen: 3, tim: 'merah', selesai: 0 }];
    expect(urutkan(b).map((x) => x.uid)).toEqual(['b', 'a', 'c']);
    expect(urutkanTim(b, ['merah', 'biru']).map((x) => [x.tim, x.skor, x.anggota])).toEqual([['biru', 30, 1], ['merah', 30, 2]]);
  });
  it('waktu dan kode', () => {
    expect(sisaWaktu({ status: 'berjalan', berakhir: 5000 }, 2000)).toBe(3000);
    expect(sisaWaktu({ status: 'jeda', sisaMs: 777 }, 9e9)).toBe(777);
    expect(kodeAcak()).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  });
});

describe('impor soal', () => {
  it('CSV dengan kolom yang diminta', async () => {
    const csv = 'id_soal,pertanyaan,opsi_a,opsi_b,opsi_c,opsi_d,jawaban_benar,poin,zona\nS-7,"Ibu kota Jawa Barat, adalah?",Bandung,Bogor,Bekasi,Banjar,A,25,Hutan Hujan\nS-8,2+2?,3,4,5,6,b,,\n';
    const { hasil } = await bacaBerkas([berkas('soal.csv', csv)]);
    expect(hasil.map((x) => x.galat)).toEqual([[], []]);
    expect(hasil[0].soal).toMatchObject({ id: 'S-7', teks: 'Ibu kota Jawa Barat, adalah?', kunci: 'A', poin: 25, zona: 'hutan', opsi: ['Bandung', 'Bogor', 'Bekasi', 'Banjar'] });
    expect(hasil[1].soal).toMatchObject({ kunci: 'B', poin: 10, zona: null });
  });
  it('CSV titik koma dari Excel Indonesia dan JSON', async () => {
    const a = await bacaBerkas([berkas('a.csv', '\ufeffid_soal;pertanyaan;opsi_a;opsi_b;opsi_c;opsi_d;jawaban_benar;poin;zona\n1;Tes?;a;b;c;d;D;10;candi')]);
    expect(a.hasil[0].soal).toMatchObject({ kunci: 'D', zona: 'candi' });
    const b = await bacaBerkas([berkas('b.json', JSON.stringify([{ id_soal: 3, pertanyaan: 'Tes?', opsi_a: 'x', opsi_b: 'y', opsi_c: 'z', opsi_d: 'w', jawaban_benar: 'C', poin: 5, zona: 'jembatan' }]))]);
    expect(b.hasil[0].soal).toMatchObject({ id: '3', kunci: 'C', poin: 5, zona: 'sungai' });
  });
  it('teks bernomor gaya CBT: PG, PG kompleks, benar/salah, soal uraian dilewati', () => {
    const { hasil, catatan } = bacaTeks('1. Hasil 12 × 5 ....\nA. 50\nB. 60\nC. 65\nD. 70\nKunci: B\nPembahasan: 12 × 5 = 60\n\n2. Pilih kelipatan 6!\nA. 12\nB. 16\nC. 18\nD. 20\nKunci: A, C\n\n3. Tentukan benar atau salah!\nA. Air mendidih 100 derajat\nB. Es itu panas\nKunci: B, S\n\n4. Jelaskan daur air!');
    expect(hasil.map((x) => [x.soal.tipe, x.soal.kunci, x.galat.length])).toEqual([['pg', 'B', 0], ['pgk', 'A,C', 0], ['bs', 'B,S', 0]]);
    expect(hasil[0].soal.pembahasan).toContain('60');
    expect(catatan[0]).toContain('4');
  });
  it('kesalahan guru ditunjukkan per baris, bukan menggagalkan semuanya', () => {
    const r = bacaTabel([['pertanyaan', 'opsi_a', 'opsi_b', 'jawaban_benar', 'poin'], ['Baik?', 'ya', 'tidak', 'A', '10'], ['Tanpa kunci', 'ya', 'tidak', '', '10'], ['Kunci salah', 'ya', 'tidak', 'D', '10'], ['Poin aneh', 'ya', 'tidak', 'A', 'banyak'], ['Kunci berupa isi', 'ya', 'tidak', 'tidak', '10']].map((cells, i) => ({ n: i + 1, cells })));
    expect(r.map((x) => x.galat.length)).toEqual([0, 1, 1, 1, 0]);
    expect(r[4].soal.kunci).toBe('B');
  });
  it('berkas tanpa soal memberi pesan yang jelas', async () => {
    await expect(bacaBerkas([berkas('x.csv', 'nama,umur\nA,3')])).rejects.toThrow(/tidak ada soal/);
    await expect(bacaBerkas([berkas('x.pdf', '%PDF')])).rejects.toThrow(/CSV, JSON, Excel, atau Word/);
  });
  it('paket yang diunduh bisa diunggah lagi persis sama', async () => {
    for (const [n, isi] of [['p.csv', keCsv(SOAL_CONTOH)], ['p.json', keJson(SOAL_CONTOH)]]) {
      const { hasil } = await bacaBerkas([berkas(n, isi)]);
      expect(hasil.map((x) => x.soal)).toEqual(SOAL_CONTOH);
    }
  });
  it('zona', () => expect(['Pantai', 'Jembatan Gantung', 'gua kristal', 'hutan', '4', 'bulan', ''].map(zonaDari)).toEqual(['pantai', 'sungai', 'candi', 'hutan', 'candi', null, null]));
  it('zona baru', () => expect(['Desa Nelayan', 'laut', 'terumbu karang', 'Gunung Api', 'Pulau Harta Karun', 'tepi laut'].map(zonaDari)).toEqual(['desa', 'laut', 'laut', 'gunung', 'pulau', 'pantai']));
});

describe('pulau', () => {
  it('jumlah titik misi = jumlah soal, sampai 100 soal, tanpa titik kembar', () => {
    for (const n of [1, 10, 33, 100]) {
      const soal = Object.fromEntries(Array.from({ length: n }, (_, i) => [`q${i + 1}`, { no: i + 1, poin: 10, zona: i % 3 ? null : 'hutan' }]));
      const m = letakMisi(soal);
      expect(m).toHaveLength(n);
      expect(new Set(m.map((x) => `${x.x},${x.z}`)).size).toBe(n);
      expect(m.filter((x) => x.no % 3 === 1).every((x) => x.zona === 'hutan')).toBe(true);
    }
  });
  it('soal yang semuanya di satu zona pun mendapat tempat', () => {
    const soal = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`q${i + 1}`, { no: i + 1, poin: 10, zona: 'candi' }]));
    expect(letakMisi(soal)).toHaveLength(60);
  });
  it('jembatan bisa diseberangi, jurang di sebelahnya tidak', () => {
    const jalan = (x) => {
      const b = { x, z: JEMBATAN.z0 + 2, y: 99 };
      b.y = pijakan(b.x, b.z);
      for (let i = 0; i < 400; i++) {
        gerakkan(b, 0, -0.15);
        b.y = pijakan(b.x, b.z, b.y + 0.3);
        if (diSungai(b.x, b.y, b.z)) return 'cebur';
      }
      return b.z;
    };
    expect(jalan(JEMBATAN.x)).toBeLessThan(JEMBATAN.z1 - 2);
    expect(jalan(JEMBATAN.x + 9)).toBe('cebur');
  });
  it('siswa simulasi menemukan rute ke semua titik lewat jembatan', () => {
    for (const t of Object.values(TITIK).flat()) expect(rute(MULAI, t).at(-1)).toEqual({ x: t.x, z: t.z });
    expect(rute(MULAI, TITIK.candi[0]).some((p) => Math.abs(p.x - 10) < 1 && Math.abs(p.z + 34) < 4)).toBe(true);
  });
});

describe('menjelajah', () => {
  const DIAM = { x: 0, y: 0, geser: [0, 0] };
  const siap = (x, z) => {
    const p = new Pemain({});
    p.pindah(x, z);
    return p;
  };
  /** Dorong pemain lurus ke arah (x,z) selama sekian detik. */
  const menuju = (p, x, z, detik, tombol = {}, cukup = 1.5) => {
    const kejadian = [];
    for (let i = 0; i < detik * 30; i++) {
      p.yaw = 0;
      const [dx, dz] = [x - p.o.x, z - p.o.z];
      const d = Math.hypot(dx, dz);
      if (d < cukup) break;
      const k = p.langkah(1 / 30, { ...DIAM, x: dx / d, y: dz / d, ...tombol });
      if (k) kejadian.push(k);
    }
    return kejadian;
  };
  it('berjalan ke laut = berenang, dan selalu bisa kembali ke darat dari mana pun', () => {
    const p = siap(-30, 92);
    expect(menuju(p, -30, 140, 60)).toContain('air');
    expect(p.air).toBe(true);
    let n = 0;
    for (let a = 0; a < 6.28; a += 0.13) {
      const q = siap(Math.cos(a) * 255, Math.sin(a) * 255);
      if (tinggiTanah(q.o.x, q.o.z) > -1.2) continue; // kebetulan di pulau kecil
      expect(q.air).toBe(true);
      // berenang lurus ke daratan terdekat menurut arah kemiringan pantai
      for (let i = 0; i < 30 * 90 && q.air; i++) {
        const { x, z } = q.o;
        const gx = kePantai(x + 1, z) - kePantai(x - 1, z);
        const gz = kePantai(x, z + 1) - kePantai(x, z - 1);
        const l = Math.hypot(gx, gz) || 1;
        q.yaw = 0;
        q.langkah(1 / 30, { ...DIAM, x: gx / l, y: gz / l, lari: true });
      }
      expect(q.air, `tersangkut di ${q.o.x.toFixed(0)},${q.o.z.toFixed(0)}`).toBe(false);
      n++;
    }
    expect(n).toBeGreaterThan(40);
  });
  it('menyelam butuh alat; udara habis membawa naik lagi', () => {
    const p = siap(20, 150);
    for (let i = 0; i < 60; i++) p.langkah(1 / 30, { ...DIAM, turun: true });
    expect(p.menyelam).toBe(false);
    p.pindah(RAK_SELAM[0].x + 1, RAK_SELAM[0].z - 1.5);
    expect(p.langkah(1 / 30, DIAM)).toBe('alat');
    p.pindah(20, 150);
    for (let i = 0; i < 90; i++) p.langkah(1 / 30, { ...DIAM, turun: true });
    expect(p.menyelam).toBe(true);
    const dalam = p.o.y;
    for (let i = 0; i < 30; i++) p.langkah(1 / 30, { ...DIAM, jeda: true }); // sedang menjawab: udara tidak berkurang
    const kejadian = [];
    for (let i = 0; i < 30 * 85 && !kejadian.includes('udara'); i++) kejadian.push(p.langkah(1 / 30, { ...DIAM, turun: true }));
    for (let i = 0; i < 150; i++) p.langkah(1 / 30, DIAM);
    expect(kejadian).toContain('udara');
    expect(p.o.y).toBeGreaterThan(dalam + 2);
    expect(p.udara).toBeGreaterThan(70);
  });
  it('semua misi laguna bisa dicapai penyelam dari dermaga', () => {
    for (const m of TITIK.laut) {
      const p = siap(11, 121);
      p.alat = true;
      menuju(p, m.x, m.z, 60, { lari: true });
      for (let i = 0; i < 150; i++) p.langkah(1 / 30, { ...DIAM, turun: true });
      expect(Math.hypot(p.o.x - m.x, p.o.z - m.z)).toBeLessThan(3);
      expect(Math.abs(p.o.y - m.y)).toBeLessThan(2.4);
    }
  });
  it('dari air bisa melompat naik ke dermaga', () => {
    const p = siap(9.5, 113);
    expect(p.air).toBe(true);
    menuju(p, 6, 113, 0.6, {}, 0.2);
    expect(p.lompat()).toBe(true);
    menuju(p, 6, 113, 1.5, {}, 0.2);
    for (let i = 0; i < 30; i++) p.langkah(1 / 30, DIAM);
    expect(p.o.y).toBeCloseTo(SEMUA_DERMAGA[0].y, 1);
  });
  it('perahu: naik dari dermaga, berlayar ke pulau, turun di dermaganya', () => {
    for (const [i, asal] of TAMBAT.entries()) {
      const d = SEMUA_DERMAGA.find((q) => Math.abs(q.x - asal.x) < 5);
      const p = siap(d.x + Math.sign(asal.x - d.x), asal.z);
      expect(p.naikTurun(), `perahu ${i}`).toBe(true);
      expect(p.naik.jenis).toBe('perahu');
    }
    for (const t of [SEMUA_DERMAGA[2], SEMUA_DERMAGA[3]]) {
      const p = siap(7, 111);
      p.naikTurun();
      menuju(p, 14, 130, 20, {}, 3);
      menuju(p, t.x + 3.2, t.z0 - 3, 40, {}, 3);
      menuju(p, t.x + 3.2, t.z0 + 6, 10, {}, 2);
      p.naikTurun();
      expect(p.naik).toBe(null);
      expect(p.air).toBe(false);
      menuju(p, t.x, t.z1 + 6, 20, { lari: true });
      expect(diPulauKecil(p.o.x, p.o.z) && kePantai(p.o.x, p.o.z) > 8).toBe(true);
    }
  });
  it('perahu tidak pernah naik ke darat atau keluar batas', () => {
    let s = 5;
    const acak = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const p = siap(7, 111);
    p.naikTurun();
    for (let i = 0; i < 12000; i++) {
      if (i % 90 === 0) p.arahUji = acak() * 6.28;
      p.yaw = 0;
      p.langkah(1 / 30, { ...DIAM, x: Math.sin(p.arahUji), y: Math.cos(p.arahUji) });
      expect(tinggiTanah(p.o.x, p.o.z) < -0.5 && Math.abs(p.o.x) <= BATAS && Math.abs(p.o.z) <= BATAS).toBe(true);
    }
  });
  it('jamur memantulkan, tali luncur mendarat di pantai', () => {
    for (const j of JAMUR) {
      const k = [[2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2]].flatMap(([a, b]) => menuju(siap(j.x + a, j.z + b), j.x, j.z, 3, {}, 0.1));
      expect(k, `jamur ${j.x},${j.z}`).toContain('pantul');
    }
    const p = siap(LUNCUR.dari.x + 1, LUNCUR.dari.z);
    expect(p.meluncur()).toBe(true);
    let k;
    for (let i = 0; i < 600 && k !== 'sampai'; i++) k = p.langkah(1 / 30, DIAM);
    for (let i = 0; i < 60; i++) p.langkah(1 / 30, DIAM);
    expect(k).toBe('sampai');
    expect(p.diTanah && Math.hypot(p.o.x - LUNCUR.ke.x, p.o.z - LUNCUR.ke.z) < 3).toBe(true);
  });
  it('semua misi darat, jip, dan mutiara bisa dicapai berjalan kaki dari titik mulai atau dermaga pulau', () => {
    const G = 1;
    const k = (i, j) => i * 1000 + j;
    const jelajah = (x0, z0) => {
      const a = [Math.round(x0 / G), Math.round(z0 / G)];
      const y = new Map([[k(...a), pijakan(x0, z0)]]);
      const antre = [a];
      while (antre.length) {
        const [i, j] = antre.pop();
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const n = k(i + di, j + dj);
          if (y.has(n)) continue;
          const b = { x: i * G, z: j * G, y: y.get(k(i, j)) };
          for (let s = 0; s < 5; s++) {
            gerakkan(b, di * 0.2, dj * 0.2);
            b.y = pijakan(b.x, b.z, b.y + 0.3);
          }
          if (Math.hypot(b.x - (i + di), b.z - (j + dj)) > 0.35 || b.y < -0.9) continue;
          y.set(n, b.y);
          antre.push([i + di, j + dj]);
        }
      }
      return y;
    };
    const utama = jelajah(MULAI.x, MULAI.z);
    const pulau = [SEMUA_DERMAGA[2], SEMUA_DERMAGA[3]].map((d) => jelajah(d.x, d.z1 + 3));
    const sampai = (p, r) => {
      for (const y of [utama, ...pulau]) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (y.has(k(Math.round(p.x) + i, Math.round(p.z) + j))) return true;
      return false;
    };
    const gagal = [];
    for (const [zona, l] of Object.entries(TITIK)) if (zona !== 'laut') for (const m of l) if (!sampai(m, 2)) gagal.push([zona, m.x, m.z]);
    for (const m of [...PARKIR, ...JAMUR, LUNCUR.dari, ...RAK_SELAM, ...MUTIARA.filter((q) => q.y > 0)]) if (!sampai(m, 1)) gagal.push(['lain', m.x, m.z]);
    expect(gagal).toEqual([]);
    expect(MUTIARA.filter((q) => penghalang(q.x, q.y, q.z, 0.1))).toEqual([]);
  });
});

describe('siswa simulasi', () => {
  it('langkahnya selalu selesai dan tepat jauhnya', () => {
    let n = 12;
    const acak = () => (n = (n * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 100_000; i++) {
      const t = { x: acak() * 100, z: acak() * 100 };
      const b = { x: t.x + acak() * 4, z: t.z + acak() * 4, jalan: [t] };
      const awal = { x: b.x, z: b.z };
      const [d, maju] = [Math.hypot(t.x - b.x, t.z - b.z), acak() * 5];
      majukan(b, maju);
      if (Math.abs(Math.hypot(b.x - awal.x, b.z - awal.z) - Math.min(d, maju)) > 1e-6) throw new Error(`${i}`);
    }
  });
  it('punya rute ke semua zona', () => {
    for (const l of Object.values(TITIK)) for (const m of l.slice(0, 8)) {
      const j = rute(MULAI, m);
      expect(j.length).toBeGreaterThan(2);
      for (let i = 1; i < j.length - 1; i++) expect(Math.hypot(j[i].x - j[i - 1].x, j[i].z - j[i - 1].z)).toBeLessThan(9);
    }
  });
});

describe('mode kelompok', () => {
  const poin = { q1: 10, q2: 10, q3: 10, q4: 10 };
  const benar = (t) => ({ p1: 'B', h1: true, t1: t });
  it('soal selesai sekali untuk satu tim; poin masuk ke penjawab yang menutupnya', () => {
    const m = milikTim({ a: { q1: benar(5), q2: salah(1) }, b: { q1: benar(9), q2: benar(4) }, lain: { q3: benar(1) } }, ['a', 'b'], true);
    expect(m).toEqual({ q1: { u: 'a', b: true, k: 1, t: 5 }, q2: { u: 'b', b: true, k: 2, t: 4 } });
    expect(hitungSkor(jawabDari(m, 'a'), poin).skor).toBe(10);
    expect(hitungSkor(jawabDari(m, 'b'), poin).skor).toBe(5);
  });
  it('salah sekali: teman boleh membantu; jatah salah tim habis: soal tertutup', () => {
    expect(milikTim({ a: { q1: salah(1) } }, ['a', 'b'], true)).toEqual({ q1: { u: 'a', p: 'A', t: 1 } });
    expect(milikTim({ a: { q1: salah(1) }, b: { q1: salah(3) } }, ['a', 'b'], true)).toEqual({ q1: { u: 'b', b: false, k: 2, t: 3 } });
    expect(milikTim({ a: { q1: salah(1) } }, ['a', 'b'], false)).toEqual({ q1: { u: 'a', b: false, k: 1, t: 1 } });
  });
  it('wasit menulis hasil tim, dan melepas siswa membuka lagi soalnya', async () => {
    const guru = new TokoLokal({ getItem: () => null, setItem() {} }, null, 'guru');
    const s = await Sesi.buat(guru, { judul: 'Uji', mode: 'kelompok', tim: ['merah', 'biru'], durasi: 10, ulang: true, soal: SOAL_CONTOH });
    for (const [uid, absen, tim] of [['ani', 1, 'merah'], ['budi', 2, 'merah'], ['cici', 3, 'biru']]) {
      guru.uid = uid;
      await s.gabung({ nama: uid, absen, tim });
    }
    const w = new Wasit(s, await guru.baca(`${s.akar}/soal`));
    await s.mulai(await s.meta());
    guru.uid = 'ani';
    await s.jawab('q1', 'B', true);
    guru.uid = 'budi';
    await s.jawab('q2', 'A', true);
    await new Promise((r) => setTimeout(r, 30));
    const m = await s.meta();
    expect(m.milik).toMatchObject({ merah: { q1: { u: 'ani', b: true, k: 1 }, q2: { u: 'budi', p: 'A' } } });
    expect(m.milik.biru).toBeUndefined();
    expect(m.skorTim).toEqual({ merah: 10 });
    await s.keluarkan('ani', 1);
    await new Promise((r) => setTimeout(r, 30));
    expect((await s.meta()).milik.merah.q1).toBeUndefined();
    expect((await s.meta()).skorTim.merah).toBe(0);
    w.henti();
  });
});

describe('sesi lokal', () => {
  const simpan = () => ({ isi: {}, getItem(k) { return this.isi[k] ?? null; }, setItem(k, v) { this.isi[k] = v; } });
  it('alur lengkap: buat, gabung, jawab, nomor absen ganda ditolak', async () => {
    const guru = new TokoLokal(simpan(), null, 'guru');
    const s = await Sesi.buat(guru, { judul: 'Uji', mode: 'individu', durasi: 10, ulang: true, soal: SOAL_CONTOH });
    expect(JSON.stringify(await guru.baca(`${s.akar}/soal`))).not.toContain('kunci');
    guru.uid = 'ani';
    await s.gabung({ nama: ' <b>Ani</b> ', absen: 4 });
    expect((await guru.baca(`${s.akar}/peserta/ani`)).nama).toBe('bAni/b');
    guru.uid = 'budi';
    await expect(s.gabung({ nama: 'Budi', absen: 4 })).rejects.toThrow(/sudah dipakai/);
    guru.uid = 'ani';
    const a = await s.jawab('q1', 'A', true);
    expect(a).toMatchObject({ selesai: false, ke: 2, kunci: null });
    const b = await s.jawab('q1', 'B', true);
    expect(b).toMatchObject({ selesai: true, benar: true, ke: 2 });
    expect(b.kunci.k).toBe('B');
    // menjawab lagi soal yang sudah selesai tidak mengubah apa pun
    expect((await s.jawab('q1', 'C', true)).catatan).toEqual(b.catatan);
  });
});
