import { describe, expect, it } from 'vitest';
import { hitungSkor, kodeAcak, sisaWaktu, statusMisi, urutkan, urutkanTim, zonaDari } from './aturan.js';
import { TokoLokal } from './data/toko-lokal.js';
import { Sesi } from './data/sesi.js';
import { rute } from './data/bot.js';
import { JEMBATAN, MULAI, TITIK, gerakkan, letakMisi, pijakan, diSungai } from './dunia/pulau.js';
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
