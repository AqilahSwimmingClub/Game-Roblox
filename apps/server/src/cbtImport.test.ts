import { gambarkan } from '../../dashboard/src/lukis.js';
import { pelukis } from './gambarAi.js';
import { templateAiDocx } from './wordTemplate.js';
import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { DAFTAR_GAMBAR, DAFTAR_UMUM, aiPrompt, contohSoal, checkAnswer, parseAnswer, parseRich, validateQuestion } from '@eduverse/shared';
import { readKeys, readQuestions, resolveKey, tidy } from './cbtText.js';
import { importSources } from './importFiles.js';
import { templateDocx } from './wordTemplate.js';
import { templateXlsx } from './importer.js';

const D = { subject: 'Matematika', grade: 5, topic: 'Sudut', difficulty: 'sedang' as const };
const txt = (name: string, s: string) => ({ name, buffer: Buffer.from(s) });
const xlsx = async (rows: unknown[][]) => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Soal');
  rows.forEach((r) => ws.addRow(r));
  return Buffer.from(await wb.xlsx.writeBuffer());
};
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"';
const docx = async (body: string, extra: Record<string, string | Buffer> = {}) => {
  const z = new JSZip();
  z.file('word/document.xml', `<?xml version="1.0"?><w:document ${NS}><w:body>${body}</w:body></w:document>`);
  for (const [k, v] of Object.entries(extra)) z.file(k, v);
  return z.generateAsync({ type: 'nodebuffer' });
};
const p = (s: string, num?: [number, number]) => `<w:p>${num ? `<w:pPr><w:numPr><w:ilvl w:val="${num[1]}"/><w:numId w:val="${num[0]}"/></w:numPr></w:pPr>` : ''}<w:r><w:t xml:space="preserve">${s}</w:t></w:r></w:p>`;

describe('naskah soal gaya CBT', () => {
  it('membaca bacaan bersama, pilihan sebaris, pernyataan bernomor, dan semua bentuk kunci', () => {
    const q = readQuestions(
      tidy(
        'Bacaan untuk soal nomor 1-2\nRani menanam bayam.\n\n1. Siapa yang menanam?\nA. Rani\tB. Budi\tC. Ani\tD. Edo\nKunci: A\n2. Perhatikan pernyataan berikut!\n1. Bayam hijau.\n2. Bayam biru.\nMana yang benar?\na. 1\nb. 2\nc. 1 dan 2\nd. tidak ada\n\nKunci Jawaban: A\nPembahasan: jelas\nBobot: 3\n\nTeks lain.\n\n3) Tentukan!\nA. satu\nB. dua\nC. tiga\nKunci: Benar, Salah, Benar\n4. Pilih!\nA. satu\nB. dua\nC. tiga\nKunci: A dan C\n5. Cocokkan!\nA. x\nB. y\nLabel: Sesuai/Tidak Sesuai\nKunci: S, B',
      ),
    );
    expect(q.map((x) => x.no)).toEqual([1, 2, 3, 4, 5]);
    expect(q[0]!.options.map((o) => o.text)).toEqual(['Rani', 'Budi', 'Ani', 'Edo']);
    expect(q[0]!.stimulus).toBe('Rani menanam bayam.');
    expect(q[1]!.stimulus).toBe('Rani menanam bayam.');
    expect(q[1]!.prompt).toContain('2. Bayam biru');
    expect([q[1]!.explanation, q[1]!.weight, q[2]!.stimulus]).toEqual(['jelas', 3, 'Teks lain.']);
    const k = q.map((x) => resolveKey(x.key, x.label, x.options.length));
    expect(k).toEqual([
      { type: 'pg', index: 0 },
      { type: 'pg', index: 0 },
      { type: 'kategori', values: [0, 1, 0], labels: ['Benar', 'Salah'] },
      { type: 'pgk', indices: [0, 2] },
      { type: 'kategori', values: [1, 0], labels: ['Sesuai', 'Tidak Sesuai'] },
    ]);
  });

  it('membaca kunci dalam bentuk tabel dan daftar', () => {
    const k = (t: string) => Object.fromEntries([...readKeys(t)].map(([n, x]) => [n, x.key]));
    expect(k('| No | 1 | 2 | 3 |\n| Jawaban | A | B | C |')).toEqual({ 1: 'A', 2: 'B', 3: 'C' });
    expect(k('| No | Kunci | No | Kunci |\n| 1 | A | 11 | D |\n| 2. | B, S, B | 12 | Benar, Salah |')).toEqual({ 1: 'A', 2: 'B, S, B', 11: 'D', 12: 'Benar, Salah' });
    expect(k('1. Jawaban: C\nPembahasan: x\n2) b\n3. Bacalah')).toEqual({ 1: 'C', 2: 'b' });
  });

  it('kunci yang tidak cocok ditolak dengan pesan jelas', () => {
    expect(resolveKey('', '', 4)).toMatch(/belum diisi/);
    expect(resolveKey('E', '', 4)).toMatch(/tidak cocok/);
    expect(resolveKey('B, S', '', 3)).toMatch(/3 pernyataan/);
    expect(resolveKey('B', '', 0)).toMatch(/Pilihan jawaban tidak ditemukan/);
    expect(resolveKey('60 atau enam puluh', '', 0)).toEqual({ type: 'isian', accepted: ['60', 'enam puluh'] });
  });

  it('membersihkan Markdown dan LaTeX dari jawaban AI', () => {
    const t = tidy('Tentu, ini soalnya:\n```\n=== MULAI SOAL ===\n**1.** Hasil $\\frac{1}{2} + \\frac{1}{4}$ adalah\n- **A.** $\\frac{3}{4}$\n- **B.** 5^2\n**Kunci:** A\n=== SELESAI SOAL ===\n```\nSemoga membantu');
    const [q, ...rest] = readQuestions(t);
    expect(rest).toHaveLength(0);
    expect(q).toMatchObject({ no: 1, prompt: 'Hasil {1/2} + {1/4} adalah', key: 'A' });
    expect(q!.options.map((o) => o.text)).toEqual(['{3/4}', '5²']);
  });
});

describe('impor berkas', () => {
  const NASKAH =
    'BANK SOAL MATEMATIKA\n| Nama Siswa : ........ | Nilai : ........ |\nBagian I: Pilihan Ganda\nBerilah tanda silang (X) pada jawaban yang benar!\n1. Titik sudutnya adalah ....\nA. A\nB. B\n2. Kaki sudutnya adalah ....\nA. BA\nB. BC\n\nBagian II: Isian\nIsilah titik-titik di bawah ini!\n3. Sudut 89° adalah ..........\nBagian III: Esai\nJawablah pertanyaan berikut!\n4. Tentukan:\n    a. Besar sudut x!\n    b. Jenis sudut x!';
  const KUNCI = 'KUNCI JAWABAN & PEMBAHASAN\n| No. | Jawaban | Pembahasan |\n| 1 | B | Titik pangkal. |\n| 2 | A, B | Dua kaki. |';

  it('berkas soal + berkas kunci terpisah, urutan bebas; isian/uraian tanpa kunci dilaporkan', async () => {
    for (const files of [[txt('soal.txt', NASKAH), txt('kunci.txt', KUNCI)], [txt('kunci.txt', KUNCI), txt('soal.txt', NASKAH)]]) {
      const r = await importSources(files, '', D);
      expect(r.rows.map((x) => [x.row, x.question!.type, x.errors])).toEqual([[1, 'pg', []], [2, 'pgk', []]]);
      expect(r.rows[0]!.question).toMatchObject({ subject: 'Matematika', grade: 5, phase: 'C', topic: 'Sudut', stimulus: '', explanation: 'Titik pangkal.', points: 100 });
      expect(r.rows[1]!.question!.points).toBe(200);
      expect(r.notes.join()).toMatch(/nomor 3, 4/);
    }
    await expect(importSources([txt('k.txt', KUNCI)], '', D)).rejects.toThrow(/hanya berisi kunci/);
    await expect(importSources([], 'halo semua', D)).rejects.toThrow(/Tidak ada soal/);
  });

  it('Excel gaya CBT (termasuk judul di atas tabel dan 1/2 yang berubah menjadi tanggal)', async () => {
    const buf = await xlsx([
      ['BANK SOAL CBT'],
      [],
      ['No', 'Bacaan/Stimulus', 'Pertanyaan', 'A', 'B', 'C', 'D', 'E', 'Kunci', 'Label', 'Pembahasan', 'Bobot'],
      [1, '', 'Hasil dari 12 × 5 adalah ....', 50, 60, 65, new Date(Date.UTC(2026, 1, 1)), '', 'B', '', '12 × 5 = 60', 3],
      [2, '', 'Kelipatan 6?', '12', '16', '18', '20', '', 'A, C', '', '', ''],
      [3, 'Panjang meja 2 m.', 'Tentukan benar atau salah.', 'Luas meja 2 m²', 'Keliling 5 m', 'Panjang 200 cm', '', '', 'B, S, B', 'Benar/Salah', '', ''],
      [4, '', 'Tanpa kunci', '1', '2', '', '', '', '', '', '', ''],
    ]);
    const r = await importSources([{ name: 'cbt.xlsx', buffer: buf }], '', D);
    expect(r.rows.map((x) => x.question!.type)).toEqual(['pg', 'pgk', 'kategori', 'pg']);
    expect(r.rows[0]!.question).toMatchObject({ options: ['50', '60', '65', '1/2'], points: 300, key: { type: 'pg', index: 1 } });
    expect(r.rows[2]!.question).toMatchObject({ stimulus: 'Panjang meja 2 m.', right: ['Benar', 'Salah'], key: { values: [0, 1, 0] } });
    expect(r.rows.slice(0, 3).every((x) => !x.errors.length)).toBe(true);
    expect(r.rows[3]!.errors).toEqual(['Kunci jawaban belum diisi']);
  });

  it('Word: nomor otomatis, pecahan Equation, garis bawah, tabel, gambar soal dan gambar pilihan', async () => {
    const lvl = (i: number, f: string) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${f}"/></w:lvl>`;
    const pic = (id: string) => `<w:p><w:r><w:drawing><a:blip r:embed="${id}"/></w:drawing></w:r></w:p>`;
    const frac = '<m:oMath><m:f><m:num><m:r><m:t>3</m:t></m:r></m:num><m:den><m:r><m:t>4</m:t></m:r></m:den></m:f></m:oMath>';
    const buf = await docx(
      [
        p('Lihat gambar!', [1, 0]),
        pic('rId1'),
        p('Bangun apakah itu?'),
        p('kubus', [1, 1]),
        p('balok', [1, 1]),
        p('Kunci: B'),
        `<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>Nilai </w:t></w:r>${frac}<w:r><w:rPr><w:u w:val="single"/></w:rPr><w:t> sama</w:t></w:r></w:p>`,
        '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>a</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>b</w:t></w:r></w:p></w:tc></w:tr></w:tbl>',
        `<w:p><w:pPr><w:numPr><w:ilvl w:val="1"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:drawing><a:blip r:embed="rId1"/></w:drawing></w:r></w:p>`,
        p('6/8', [1, 1]),
        p('Kunci: A'),
        pic('rId2'),
      ].join(''),
      {
        'word/numbering.xml': `<w:numbering ${NS}><w:abstractNum w:abstractNumId="0">${lvl(0, 'decimal')}${lvl(1, 'upperLetter')}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`,
        'word/_rels/document.xml.rels': '<Relationships xmlns="x"><Relationship Id="rId1" Target="media/a.png"/><Relationship Id="rId2" Target="media/b.emf"/></Relationships>',
        'word/media/a.png': Buffer.from('gambar'),
      },
    );
    const r = await importSources([{ name: 'ujian.docx', buffer: buf }], '', D);
    expect(r.rows.map((x) => x.errors)).toEqual([[], []]);
    expect(r.rows[0]).toMatchObject({ imageId: '0-rId1', question: { prompt: 'Lihat gambar!\n\nBangun apakah itu?', options: ['kubus', 'balok'], key: { index: 1 } } });
    expect(r.rows[1]!.question!.prompt).toBe('Nilai {3/4} __sama__\n| a | b |');
    expect(r.rows[1]!.optionImageIds).toEqual(['0-rId1', null]);
    expect(r.images['0-rId1']).toBe(`data:image/png;base64,${Buffer.from('gambar').toString('base64')}`);
    expect(r.notes.join()).toMatch(/1 gambar tidak didukung/);
  });

  it('templat EDUVERSE Word & Excel tetap terbaca seperti semula', async () => {
    const w = await importSources([{ name: 'templat.docx', buffer: await templateDocx() }], '', D);
    expect(w.rows.map((x) => [x.question!.type, x.errors])).toEqual([['pg', []], ['bs', []], ['jodoh', []]]);
    const x = await importSources([{ name: 'templat.xlsx', buffer: await templateXlsx() }], '', D);
    expect(x.rows.map((r) => [r.question!.type, r.errors])).toEqual([['pg', []], ['bs', []], ['isian', []], ['jodoh', []]]);
  });

  it('berkas palsu, .doc lama, dan biner berakhiran .txt ditolak', async () => {
    await expect(importSources([txt('a.docx', 'bukan zip')], '', D)).rejects.toThrow(/bukan dokumen/);
    await expect(importSources([txt('a.doc', 'x')], '', D)).rejects.toThrow(/simpan sebagai .docx/);
    await expect(importSources([{ name: 'a.txt', buffer: Buffer.from([1, 0, 2]) }], '', D)).rejects.toThrow(/bukan berkas teks/);
  });

  it('contoh pada perintah AI terbaca utuh oleh impor', async () => {
    const r = await importSources([], `Baik!\n${contohSoal({ subject: 'Matematika', mixed: true })}\nSelesai.`, D);
    expect(r.rows.map((x) => [x.question!.type, x.errors.length])).toEqual([['pg', 0], ['pg', 0], ['pg', 0], ['pgk', 0], ['kategori', 0]]);
    expect(r.rows[2]!.question!.stimulus).toContain('| Senin | 24 |');
    expect(aiPrompt({ mode: 'baru', subject: 'IPAS', grade: 4, topic: 'Air', count: 10, mixed: true })).toContain('Buatkan 10 soal');
  });

  it('perintah AI bergambar terbaca kembali: gambar tepat, svg, ilustrasi, dan foto', async () => {
    const minta = (o: object) => aiPrompt({ mode: 'baru', subject: 'Matematika', grade: 5, topic: 'Sudut', count: 5, mixed: true, images: true, ...o });
    for (const [subject, illustrations, want] of [['Matematika', false, /^lukis:sudut; besar=60/], ['IPAS', false, /^lukis:alur; data=/], ['IPAS', true, /^ilustrasi:Budi berseragam.*\|An Indonesian/]] as const) {
      const r = await importSources([], minta({ subject, illustrations }), D);
      expect(r.rows).toHaveLength(6);
      expect(r.rows.flatMap((x) => x.errors)).toEqual([]);
      expect(r.rows[5]!.imageId).toMatch(want);
      expect(r.rows[5]!.question!.prompt).not.toMatch(/\[|gambar:/);
    }
    expect(minta({})).not.toContain('[ilustrasi:');
    expect(minta({ illustrations: true })).toContain('CARA 3, foto asli');
    expect(minta({ images: false })).not.toContain('[gambar:');
    expect(minta({ grade: 2 })).toContain('paling banyak 8 kata');
    const r = await importSources([], '1. Jam yang benar?\nA. \\[gambar: jam; pukul=03.00\\]\nB. [gambar: jam; pukul=04.00]\nKunci: B\n\n2. Lihat!\n<svg viewBox="0 0 9 9">\n\n<circle r="3"/>\n</svg>\nApa itu?\nA. bulat\nB. [ilustrasi: kotak (besar) | a box]\nKunci: A\n\nBacaan untuk soal nomor 3-4\nAni ke pasar.\n[ilustrasi: Ani (kelas 5) di pasar | Ani at the market]\n3. Ke mana Ani?\nA. pasar\nB. sawah\nKunci: A\n4. Rumah apa?\n[foto: rumah gadang]\nA. gadang\nB. joglo\nKunci: A', D);
    expect(r.rows.flatMap((x) => x.errors)).toEqual([]);
    expect(r.rows[0]!.optionImageIds).toEqual(['lukis:jam; pukul=03.00', 'lukis:jam; pukul=04.00']);
    expect(r.rows[1]!.imageId).toBe('svg:<svg viewBox="0 0 9 9"> <circle r="3"/> </svg>');
    expect(r.rows[1]!.question!.options).toEqual(['bulat', 'kotak besar']);
    expect(r.rows[2]!.imageId).toBe('ilustrasi:Ani kelas 5 di pasar|Ani at the market');
    expect(r.rows[2]!.question!.stimulus).toBe('Ani ke pasar.');
  });

  it('templat Word untuk AI dapat dibuka dan terbaca sebagai soal', async () => {
    const buffer = await templateAiDocx({ mode: 'baru', subject: 'Matematika', grade: 5, topic: 'Sudut', count: 5, mixed: true, images: true });
    const r = await importSources([{ name: 'templat.docx', buffer }], '', D);
    expect(r.rows.map((x) => x.errors)).toEqual([[], [], [], [], [], []]);
  });

  it('semua contoh gambar di perintah AI dapat digambar; perintah rusak ditolak', () => {
    for (const g of [...DAFTAR_GAMBAR, ...DAFTAR_UMUM]) expect(gambarkan(g.slice(9, -1)), g).not.toMatch(/NaN|undefined|Infinity/);
    expect(gambarkan('sudut; besar=60; titik=A,B,C')).not.toContain('60°'); // jawabannya tidak bocor
    expect(gambarkan('persegi panjang; panjang=<b>; lebar=?')).toContain('&lt;b&gt;');
    for (const g of ['kucing', 'sudut', 'pecahan; nilai=5/0', 'jam; pukul=30.99', 'alur; data=Padi', 'termometer; suhu=900']) expect(() => gambarkan(g), g).toThrow();
  });

  it('ilustrasi: memakai versi Inggris, atau menerjemahkan dulu; jatah habis diberi pesan jelas', async () => {
    const calls: [string, { prompt?: string }][] = [];
    const palsu = (status: number, body: (u: string) => unknown) =>
      (async (u: string, o: { body: string }) => {
        calls.push([u, JSON.parse(o.body)]);
        return new Response(JSON.stringify(body(u)), { status });
      }) as unknown as typeof fetch;
    const l = pelukis('akun', 'token', palsu(200, (u) => ({ result: /m2m/.test(u) ? { translated_text: 'a cat' } : { image: 'QUJD' } })));
    expect(await l('kucing', '')).toBe('data:image/jpeg;base64,QUJD');
    expect(calls).toHaveLength(2);
    expect(calls[1]![1].prompt).toMatch(/^a cat\. .*No text/);
    await l('kucing', 'A dog');
    expect(calls[2]![1].prompt).toMatch(/^A dog/);
    await expect(pelukis('a', 't', palsu(429, () => ({ errors: [{ message: '4006: used up your daily free allocation of neurons' }] })))('a', 'b')).rejects.toMatchObject({ status: 429 });
    await expect(pelukis('a', 't', palsu(200, () => ({ result: {} })))('a', 'b')).rejects.toMatchObject({ status: 502 });
  });
});

describe('tipe soal baru', () => {
  const base = { subject: 'IPAS', grade: 5, phase: 'C', topic: '', learningOutcome: '', prompt: 'x', options: ['a', 'b', 'c'], right: [] as string[], explanation: '', difficulty: 'mudah' as const, points: 100, world: 'semua' };
  it('PG kompleks harus tepat semua', () => {
    const key = { type: 'pgk' as const, indices: [0, 2] };
    expect(validateQuestion({ ...base, type: 'pgk', key })).toEqual([]);
    expect(checkAnswer(key, parseAnswer({ indices: [2, 0] }, 'pgk', 3)!)).toBe(true);
    for (const a of [[0], [0, 1, 2], [0, 1]]) expect(checkAnswer(key, parseAnswer({ indices: a }, 'pgk', 3)!)).toBe(false);
    for (const a of [[], [0, 0], [3], ['0'], null]) expect(parseAnswer({ indices: a }, 'pgk', 3)).toBeNull();
  });
  it('benar/salah per pernyataan', () => {
    const key = { type: 'kategori' as const, values: [0, 1, 0] };
    expect(validateQuestion({ ...base, type: 'kategori', right: ['Benar', 'Salah'], key })).toEqual([]);
    expect(validateQuestion({ ...base, type: 'kategori', right: [], key: { type: 'kategori', values: [0] } })).toHaveLength(2);
    expect(checkAnswer(key, parseAnswer({ values: [0, 1, 0] }, 'kategori', 3)!)).toBe(true);
    expect(checkAnswer(key, parseAnswer({ values: [0, 1, 1] }, 'kategori', 3)!)).toBe(false);
    for (const a of [[0, 1], [0, 1, 2], 'x']) expect(parseAnswer({ values: a }, 'kategori', 3)).toBeNull();
  });
  it('tanda teks soal diurai tanpa HTML', () => {
    expect(parseRich('Hasil **{2 1/2}** dan {3/4} __ya__ *a* 2 * 3 * 4')).toEqual([
      { t: 'baris', isi: [{ t: 'teks', s: 'Hasil ' }, { t: 'tebal', isi: [{ t: 'pecahan', utuh: '2', atas: '1', bawah: '2' }] }, { t: 'teks', s: ' dan ' }, { t: 'pecahan', utuh: '', atas: '3', bawah: '4' }, { t: 'teks', s: ' ' }, { t: 'garis', isi: [{ t: 'teks', s: 'ya' }] }, { t: 'teks', s: ' ' }, { t: 'miring', isi: [{ t: 'teks', s: 'a' }] }, { t: 'teks', s: ' 2 * 3 * 4' }] },
    ]);
    expect(parseRich('| a | b |\n| 1 | 2 |\nx')).toHaveLength(2);
  });
});
