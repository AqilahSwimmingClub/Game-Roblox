import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { bagianBenar, worldLayout, type WorldId } from '@eduverse/shared';
import { importSources } from './importFiles.js';
import { simpleTemplate } from './importer.js';
import { toCsv } from './tableText.js';
import { acakMisi, planMissions } from './game/missions.js';
import { bacaPilihan, percobaan } from './ekspedisi.js';
import { pdfHasil } from './pdfHasil.js';

const D = { subject: 'IPAS', grade: 5, topic: 'Uji', difficulty: 'sedang' as const };
const file = (name: string, s: string | Buffer) => ({ name, buffer: Buffer.from(s) });
const brief = (r: Awaited<ReturnType<typeof importSources>>) => r.rows.map((x) => [x.question?.type, x.question?.key, x.question?.points, x.errors.length]);

describe('impor tabel soal (pertanyaan, opsi_a…d, jawaban_benar, poin)', () => {
  it('templat Excel, CSV, dan JSON dapat langsung diunggah dan isinya sama', async () => {
    const all = await Promise.all((['xlsx', 'csv', 'json'] as const).map(async (k) => importSources([file(`t.${k}`, (await simpleTemplate(k)).body)], '', D)));
    for (const r of all) {
      expect(brief(r)).toEqual([
        ['pg', { type: 'pg', index: 1 }, 10, 0],
        ['pg', { type: 'pg', index: 0 }, 10, 0],
        ['pg', { type: 'pg', index: 2 }, 20, 0],
      ]);
      expect(r.rows[2]!.question).toMatchObject({ options: ['Kucing', 'Ayam', 'Kupu-kupu', 'Ikan'], subject: 'IPAS', grade: 5, topic: 'Uji' });
    }
  });

  it('CSV: titik koma, BOM, kutip berisi koma & baris baru, kunci berupa huruf kecil/isi jawaban/opsi_c, kolom acak', async () => {
    const csv = '\uFEFFpoin;pertanyaan;opsi_a;opsi_b;opsi_c;opsi_d;jawaban_benar\r\n5;"Warna; langit\ncerah?";Merah;Biru;"Kuning ""muda""";Hijau;b\r\n;Pilih!;Satu;Dua;;;Dua\r\n1;Lagi;A1;B1;C1;D1;opsi_c\r\n\r\n';
    const r = await importSources([file('soal.csv', csv)], '', D);
    expect(brief(r)).toEqual([
      ['pg', { type: 'pg', index: 1 }, 5, 0],
      ['pg', { type: 'pg', index: 1 }, 100, 0],
      ['pg', { type: 'pg', index: 2 }, 1, 0],
    ]);
    expect(r.rows[0]!.question!.prompt).toBe('Warna; langit\ncerah?');
    expect(r.rows[0]!.question!.options[2]).toBe('Kuning "muda"');
    expect(r.rows.map((x) => x.row)).toEqual([2, 4, 5]);
  });

  it('CSV lama dari Excel Windows (ANSI) tetap terbaca', async () => {
    const r = await importSources([file('soal.csv', Buffer.from('pertanyaan,opsi_a,opsi_b,jawaban_benar,poin\n2 \xd7 3 = ?,6,5,A,10', 'latin1'))], '', D);
    expect(r.rows[0]!.question!.prompt).toBe('2 × 3 = ?');
  });

  it('tempelan: sel dari Excel/Google Sheets (tab), JSON berpagar, opsi berupa daftar, Benar/Salah', async () => {
    const tab = await importSources([], 'pertanyaan\topsi_a\topsi_b\topsi_c\topsi_d\tjawaban_benar\tpoin\nBerapa, 2+2?\t3\t4\t5\t6\t4\t15', D);
    expect(brief(tab)).toEqual([['pg', { type: 'pg', index: 1 }, 15, 0]]);
    const json = await importSources([], '```json\n{"soal":[{"pertanyaan":"P?","opsi":["x","y","z"],"jawaban_benar":"C","poin":30},{"pertanyaan":"Bumi bulat.","jawaban_benar":"Benar","poin":10}]}\n```', D);
    expect(brief(json)).toEqual([
      ['pg', { type: 'pg', index: 2 }, 30, 0],
      ['pg', { type: 'pg', index: 0 }, 10, 0],
    ]);
    // soal bernomor biasa (memuat koma) tetap dibaca sebagai naskah
    const teks = await importSources([], '1. Soal, dengan koma, dua\nA. satu\nB. dua\nKunci: B', D);
    expect(brief(teks)).toEqual([['pg', { type: 'pg', index: 1 }, 100, 0]]);
  });

  it('baris keliru dilaporkan satu per satu; berkas yang salah bentuk ditolak dengan pesan jelas', async () => {
    const r = await importSources([file('a.csv', 'pertanyaan,opsi_a,opsi_b,jawaban_benar,poin\nBaik,1,2,A,10\nKunci salah,1,2,E,10\nPoin salah,1,2,A,banyak\nPoin nol,1,2,A,0\nTanpa kunci,1,2,,10')], '', D);
    expect(r.rows.map((x) => x.errors.length > 0)).toEqual([false, true, true, true, true]);
    expect(r.rows[2]!.errors.join()).toMatch(/Poin harus 1–1000/);
    await expect(importSources([file('a.csv', 'nama,nilai\nA,1')], '', D)).rejects.toThrow(/tidak ada kolom "pertanyaan"/);
    await expect(importSources([file('a.csv', 'pertanyaan,opsi_a\n"belum ditutup,1')], '', D)).rejects.toThrow(/tanda kutip/);
    await expect(importSources([file('a.json', '[{"pertanyaan": "x",]')], '', D)).rejects.toThrow(/JSON tidak terbaca/);
    await expect(importSources([file('a.json', '{}')], '', D)).rejects.toThrow(/daftar soal/);
  });

  it('Bobot gaya CBT tetap × 100', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('x');
    ws.addRows([['No', 'Pertanyaan', 'A', 'B', 'Kunci', 'Bobot'], [1, 'P', 'x', 'y', 'A', 2]]);
    const r = await importSources([file('cbt.xlsx', Buffer.from(await wb.xlsx.writeBuffer()))], '', D);
    expect(brief(r)).toEqual([['pg', { type: 'pg', index: 0 }, 200, 0]]);
  });

  it('ekspor CSV: kutip, angka, dan teks mirip rumus aman dibuka di Google Sheets', () => {
    expect(toCsv([['Nama', 'Nilai'], ['Budi "B", S', 90], ['=1+1', null]])).toBe('\uFEFFNama,Nilai\r\n"Budi ""B"", S",90\r\n\'=1+1,\r\n');
  });
});

describe('rencana misi', () => {
  const qs = (n: number, world = 'semua') => Array.from({ length: n }, (_, i) => ({ id: `${world}-${String(i).padStart(3, '0')}`, world }));
  it('15 soal = 15 titik berbeda yang tersebar, sama setiap kali disusun, berbeda antarsesi', () => {
    const a = planMissions('sesi-a', qs(15), ['kota']);
    expect(a).toHaveLength(15);
    expect(new Set(a.map((m) => m.pointId)).size).toBe(15);
    expect(new Set(a.map((m) => m.questionId)).size).toBe(15);
    expect(new Set(a.map((m) => m.spawn.zone)).size).toBeGreaterThanOrEqual(10);
    expect(planMissions('sesi-a', [...qs(15)].reverse(), ['kota'])).toEqual(a);
    expect(planMissions('sesi-b', qs(15), ['kota']).map((m) => m.pointId)).not.toEqual(a.map((m) => m.pointId));
  });
  it('titik rahasia tidak pernah dipakai dan setiap dunia sanggup memuat 100 misi', () => {
    for (const w of ['kota', 'hutan', 'laut', 'angkasa'] as WorldId[]) {
      const m = planMissions('x', qs(100), [w]);
      expect(m).toHaveLength(100);
      expect(new Set(m.map((x) => x.pointId)).size).toBe(100);
      expect(m.some((x) => x.spawn.hidden)).toBe(false);
      const vendors = new Set(worldLayout(w).living.vendors.map((v) => v.id));
      expect(m.filter((x) => x.pointId.includes('~')).some((x) => vendors.has(x.spawn.id))).toBe(false);
    }
  });
  it('beberapa dunia: soal "semua" dibagi rata, soal khusus dunia tetap di dunianya', () => {
    const m = planMissions('x', [...qs(8), ...qs(4, 'laut')], ['kota', 'laut']);
    expect(m).toHaveLength(12);
    expect(m.filter((x) => x.questionId.startsWith('laut')).every((x) => x.world === 'laut')).toBe(true);
    expect(m.filter((x) => x.world === 'kota')).toHaveLength(6);
  });
});

describe('acak urutan soal per siswa', () => {
  const soal = Array.from({ length: 12 }, (_, i) => ({ id: `q${i}`, world: i < 3 ? 'laut' : 'semua' }));
  const misi = planMissions('sesi', soal, ['kota', 'laut']);
  it('setiap siswa mendapat semua soal tepat sekali, tetap di dunia yang sama, dan susunannya tidak berubah saat dihitung ulang', () => {
    const a = acakMisi('sesi:a', misi);
    const b = acakMisi('sesi:b', misi);
    expect([...a.values()].sort()).toEqual(soal.map((q) => q.id).sort());
    expect(acakMisi('sesi:a', misi)).toEqual(a);
    expect([...a]).not.toEqual([...b]);
    const dunia = new Map(misi.map((m) => [m.questionId, m.world]));
    for (const m of misi) expect(dunia.get(a.get(m.pointId)!)).toBe(m.world);
  });
});

describe('penilaian sebagian (rumus aplikasi CBT)', () => {
  it('PG kompleks: pilihan salah mengurangi; Benar/Salah: per pernyataan', () => {
    const k = { type: 'pgk' as const, indices: [0, 2] };
    expect(bagianBenar(k, { type: 'pgk', indices: [0] })).toBe(0.5);
    expect(bagianBenar(k, { type: 'pgk', indices: [0, 1] })).toBe(0);
    expect(bagianBenar(k, { type: 'pgk', indices: [0, 1, 2, 3] })).toBe(0);
    expect(bagianBenar({ type: 'kategori', values: [0, 1, 0, 1] }, { type: 'kategori', values: [0, 1, 1, 1] })).toBe(0.75);
    expect(bagianBenar({ type: 'pg', index: 1 }, { type: 'pg', index: 0 })).toBe(0);
  });
});

describe('jawaban dari Ekspedisi Pulau', () => {
  const q = { type: 'pg', options: ['a', 'b', 'c'], answer_key: { type: 'pg' as const, index: 1 } };
  it('pilihan game dibaca menurut bentuk soalnya', () => {
    expect(bacaPilihan('pg', 3, 'B')).toEqual({ type: 'pg', index: 1 });
    expect(bacaPilihan('pg', 3, 'D')).toBeNull();
    expect(bacaPilihan('bs', 0, 'A')).toEqual({ type: 'bs', value: true });
    expect(bacaPilihan('pgk', 4, 'A,C')).toEqual({ type: 'pgk', indices: [0, 2] });
    expect(bacaPilihan('kategori', 3, 'B,S,B')).toEqual({ type: 'kategori', values: [0, 1, 0] });
    expect(bacaPilihan('kategori', 3, 'B,S')).toBeNull();
  });
  it('percobaan berhenti di jawaban benar pertama atau saat jatah habis, juga bila datang dari beberapa anggota tim', () => {
    const benar = (l: ReturnType<typeof percobaan>) => l.map((x) => x.benar);
    expect(benar(percobaan(q, [{ p1: 'A', t1: 5, p2: 'B', t2: 9 }], 2))).toEqual([false, true]);
    expect(benar(percobaan(q, [{ p1: 'A', t1: 5, p2: 'B', t2: 9 }], 1))).toEqual([false]);
    expect(benar(percobaan(q, [{ p1: 'A', t1: 5 }, { p1: 'B', t1: 3 }], 2))).toEqual([true]);
    expect(benar(percobaan(q, [{ p1: 'A', t1: 1 }, { p1: 'C', t1: 2 }, { p1: 'B', t1: 3 }], 2))).toEqual([false, true]);
  });
});

describe('PDF hasil ujian', () => {
  const baris = Array.from({ length: 33 }, (_, i) => ({ nama: `Siswa (${i + 1}) Ñ`, kelas: '5A', benar: 8, total: 10, nilai: i ? 80 : null, capaian: i ? 'Baik' : '' }));
  it('satu kelas 33 siswa muat selembar dengan logo dan nama aplikasi; ukuran kertas mengikuti pilihan', () => {
    const logo = new Uint8Array(fs.readFileSync(new URL('./aset/kop.png', import.meta.url)));
    const isi = (kertas: 'A4' | 'F4', l: Uint8Array | null) => Buffer.from(pdfHasil({ sekolah: 'SD Uji', judul: 'Hasil IPAS', ket: ['IPAS. Kelas 5A.'], kelas: '5A', capaian: true, guru: 'Bu Guru', tanggal: '1 Januari 2027', kertas, baris }, l)).toString('latin1');
    const a = isi('A4', logo);
    expect(a.startsWith('%PDF-1.4')).toBe(true);
    expect(a).toContain('/Count 1 ');
    expect(a).toContain('/Logo Do');
    expect(a).toContain('(Djawas EduPlay)');
    expect(a).toContain('[0 0 595.28 841.89]');
    expect(isi('F4', null)).toContain('[0 0 609.45 935.43]');
  });
});
