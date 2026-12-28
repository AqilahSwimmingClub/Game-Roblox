/**
 * Membaca soal buatan guru di browser, dengan pembaca yang sama seperti aplikasi CBT:
 * CSV / JSON / Excel (id_soal, pertanyaan, opsi_a…, jawaban_benar, poin, zona), Word dan teks bernomor (1. … A. … Kunci: B).
 */
import { applyKeys, readKeys, readQuestions, resolveKey, tidy } from '../../../server/src/cbtText.ts';
import { parseCsv, parseJsonTable, toCsv } from '../../../server/src/tableText.ts';
import { MAKS_SOAL, zonaDari } from '../aturan.js';

export class GalatImpor extends Error {}
const HURUF = 'ABCDEFGH';
const kepala = (v) => String(v ?? '').toLowerCase().replace(/[^a-z]/g, '');
const isi = (v) => String(v ?? '').trim();

/** Kunci bebas ("b", "opsi_b", atau isi pilihannya) → huruf. */
function hurufKunci(kunci, opsi) {
  const k = kunci.trim();
  const m = /^(?:opsi|pilihan)[\s_]*([a-h])$/i.exec(k);
  if (m) return m[1].toUpperCase();
  if (/^[a-h][.)]?$/i.test(k)) return k;
  const sama = (x) => x.trim().replace(/\s+/g, ' ').toLowerCase();
  const i = opsi.findIndex((o) => sama(o.text) === sama(k));
  return i >= 0 ? HURUF[i] : kunci;
}

/** Butir CBT → soal game, atau daftar galat. Kunci menjadi teks baku: "B" · "A,C" · "B,S,B". */
function jadikanSoal(it, baris, tambahan = {}) {
  const galat = [];
  const catatan = [...(it.notes ?? [])];
  const teks = isi(it.prompt);
  const opsi = it.options.map((o) => isi(o.text));
  if (!teks) galat.push('Pertanyaan kosong');
  if (teks.length > 1500) galat.push('Pertanyaan terlalu panjang (maksimal 1.500 huruf)');
  if (opsi.length > 6) galat.push('Pilihan paling banyak 6');
  if (opsi.some((o, i) => !o && !it.options[i].image)) galat.push('Ada pilihan yang kosong');
  const k = resolveKey(it.key, it.label ?? '', it.options.length);
  let tipe = 'pg';
  let kunci = '';
  let label;
  if (typeof k === 'string') galat.push(k);
  else if (k.type === 'isian') galat.push('Soal isian tidak dipakai di game ini. Beri pilihan A–D.');
  else if (k.type === 'pg') kunci = HURUF[k.index];
  else if (k.type === 'pgk') [tipe, kunci] = ['pgk', k.indices.map((i) => HURUF[i]).join(',')];
  else [tipe, kunci, label] = ['bs', k.values.map((v) => (v ? 'S' : 'B')).join(','), k.labels];
  // poin dari kolom dipakai apa adanya; bobot CBT 1 = 10 poin
  const poin = it.points ?? (it.weight ?? (tipe === 'pg' ? 1 : 2)) * 10;
  if (!Number.isInteger(poin) || poin < 1 || poin > 1000) galat.push('Poin harus angka 1–1000');
  const z = isi(tambahan.zona);
  const zona = zonaDari(z);
  if (z && !zona) catatan.push(`Zona "${z.slice(0, 20)}" tidak dikenal; tempatnya diatur otomatis`);
  return {
    baris,
    galat,
    catatan,
    gambarId: it.image || null,
    opsiGambarId: it.options.some((o) => o.image) ? it.options.map((o) => o.image || null) : null,
    soal: { id: isi(tambahan.id) || String(it.no || baris), tipe, teks, bacaan: isi(it.stimulus), opsi, kunci, ...(label ? { label } : {}), pembahasan: isi(it.explanation).slice(0, 800), poin, zona },
  };
}

/** Tabel (baris pertama = judul kolom) → soal. null bila bukan tabel soal. */
export function bacaTabel(baris) {
  const mulai = baris.findIndex((r) => r.cells.some((c) => /^(pertanyaan|soal$)/.test(kepala(c))));
  if (mulai < 0) return null;
  const h = Array.from(baris[mulai].cells, kepala);
  const kol = (...nama) => h.findIndex((x) => nama.some((n) => x.startsWith(n)));
  const di = { id: h.findIndex((x) => ['idsoal', 'id', 'no', 'nomor'].includes(x)), bacaan: kol('bacaan', 'stimulus'), teks: kol('pertanyaan', 'soal'), kunci: kol('kunci', 'jawaban'), label: kol('label'), bahas: kol('pembahasan', 'penjelasan'), bobot: kol('bobot'), poin: kol('poin', 'skor'), zona: kol('zona', 'area', 'lokasi') };
  const huruf = [...'abcdefgh'].map((l) => h.findIndex((y) => y === l || y === `opsi${l}` || y === `pilihan${l}`)).filter((i) => i >= 0);
  const out = [];
  for (const { n, cells } of baris.slice(mulai + 1)) {
    const v = (k) => (di[k] >= 0 ? isi(cells[di[k]]) : '');
    if (!v('teks')) continue;
    let options = huruf.map((i) => ({ text: isi(cells[i]), image: '' })).filter((o) => o.text);
    let key = hurufKunci(v('kunci'), options);
    if (!options.length && /^(benar|salah|true|false)$/i.test(key.trim())) {
      options = ['Benar', 'Salah'].map((text) => ({ text, image: '' }));
      key = /^(benar|true)$/i.test(key.trim()) ? 'A' : 'B';
    }
    const poin = v('poin');
    out.push(jadikanSoal({ no: out.length + 1, stimulus: v('bacaan'), prompt: v('teks'), image: '', options, key, label: v('label'), explanation: v('bahas'), weight: parseInt(v('bobot'), 10) || null, ...(poin ? { points: Math.round(Number(poin.replace(',', '.'))) } : {}) }, n, { id: v('id'), zona: v('zona') }));
  }
  return out;
}

const tabelTeks = (teks) => (/^\s*(?:```\w*\s*)?[[{]/.test(teks) ? parseJsonTable(teks) : parseCsv(teks));

/** Teks tempelan: sel Excel, CSV, JSON, atau soal bernomor. */
export function bacaTeks(teks, nama = 'Teks tempelan') {
  return gabungNaskah([{ nama, teks }]);
}

function tabelDariTeks(nama, teks, wajib) {
  let r;
  try {
    r = tabelTeks(teks);
  } catch (e) {
    if (!wajib && !/"?pertanyaan"?/i.test(teks)) return null;
    throw new GalatImpor(`${nama}: ${e.message}`);
  }
  const h = Array.from(r[0]?.cells ?? [], kepala);
  if (!wajib && !(h.some((x) => x.startsWith('pertanyaan') || x === 'soal') && h.some((x) => /^(kunci|jawaban)/.test(x)))) return null;
  const s = bacaTabel(r);
  if (!s?.length) throw new GalatImpor(`${nama}: tidak ada soal yang terbaca. Baris pertama harus berisi: id_soal, pertanyaan, opsi_a, opsi_b, opsi_c, opsi_d, jawaban_benar, poin, zona.`);
  return s;
}

/** Gabungan naskah bernomor; berkas yang hanya berisi kunci dipasangkan ke soalnya. */
function gabungNaskah(naskah) {
  const hasil = [];
  const catatan = [];
  const lembar = [];
  const kunci = new Map();
  for (const n of naskah) {
    const t = tabelDariTeks(n.nama, n.teks, false);
    if (t) {
      hasil.push(...t);
      continue;
    }
    const rapi = tidy(n.teks);
    const butir = readQuestions(rapi);
    if (butir.some((it) => it.options.length > 1 || (it.key && !it.options.length))) lembar.push(butir);
    else for (const [no, k] of readKeys(rapi)) kunci.set(no, k);
  }
  if (kunci.size && !lembar.length) throw new GalatImpor('Berkas ini hanya berisi kunci. Pilih juga berkas soalnya.');
  if (kunci.size && lembar.length > 1) throw new GalatImpor('Pilih satu berkas soal dan satu berkas kunci saja.');
  if (!lembar.length && !hasil.length) throw new GalatImpor('Tidak ada soal yang dikenali. Awali setiap soal dengan nomor, misalnya "1. ", dan pilihannya dengan A. B. C. D.');
  for (const butir of lembar) {
    applyKeys(butir, kunci);
    const uraian = butir.filter((it) => it.options.length < 2 && !it.key).map((it) => it.no);
    if (uraian.length) catatan.push(`Soal isian/uraian dilewati: nomor ${uraian.join(', ')}`);
    hasil.push(...butir.filter((it) => !uraian.includes(it.no)).map((it) => jadikanSoal(it, it.no)));
  }
  return { hasil, catatan };
}

function urai(buf) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder('windows-1252').decode(buf); // CSV lama dari Excel Windows
  }
}

/** Berkas dari pemilih berkas → { hasil: [{baris, soal, galat, catatan}], catatan }. */
export async function bacaBerkas(berkas) {
  const hasil = [];
  const naskah = [];
  const catatan = [];
  const gambar = new Map();
  for (const [i, f] of [...berkas].entries()) {
    const buf = new Uint8Array(await f.arrayBuffer());
    if (/\.doc$/i.test(f.name)) throw new GalatImpor(`${f.name}: format .doc lama. Simpan ulang sebagai .docx.`);
    if (/\.(json|csv|tsv)$/i.test(f.name)) {
      if (buf.includes(0)) throw new GalatImpor(`${f.name}: bukan berkas teks. Simpan ulang sebagai "CSV UTF-8".`);
      hasil.push(...tabelDariTeks(f.name, urai(buf), true));
    } else if (/\.(txt|md)$/i.test(f.name)) naskah.push({ nama: f.name, teks: urai(buf) });
    else if (/\.(xlsx|xls)$/i.test(f.name)) {
      const X = await import('../../../dashboard/src/vendor/xlsx.js');
      let buku;
      try {
        buku = X.read(buf, { type: 'array' });
      } catch {
        throw new GalatImpor(`${f.name}: berkas Excel tidak terbaca. Simpan ulang sebagai .xlsx.`);
      }
      let ada = null;
      for (const n of buku.SheetNames) {
        const s = X.utils.sheet_to_json(buku.Sheets[n], { header: 1, raw: false, defval: '' });
        ada = bacaTabel(s.map((cells, k) => ({ n: k + 1, cells })));
        if (ada?.length) break;
      }
      if (!ada?.length) throw new GalatImpor(`${f.name}: tidak ada kolom "pertanyaan" yang berisi soal.`);
      hasil.push(...ada);
    } else if (/\.docx$/i.test(f.name)) {
      const { readDocx } = await import('../../../server/src/cbtDocx.ts');
      let d;
      try {
        d = await readDocx(buf, `${i}-`);
      } catch {
        throw new GalatImpor(`${f.name}: berkas Word tidak terbaca. Simpan ulang sebagai .docx.`);
      }
      for (const [id, g] of d.images) gambar.set(id, new Blob([g.data], { type: g.mime }));
      naskah.push({ nama: f.name, teks: d.text });
    } else throw new GalatImpor(`${f.name}: pilih berkas CSV, JSON, Excel, atau Word.`);
  }
  if (naskah.length) {
    const n = gabungNaskah(naskah);
    hasil.push(...n.hasil);
    catatan.push(...n.catatan);
  }
  return { hasil, catatan, gambar };
}

/** Pasang gambar dari Word atau yang diminta AI ("lukis:…") ke soalnya, diperkecil agar ringan di HP. */
export async function pasangGambar({ hasil, gambar = new Map() }) {
  if (!hasil.some((x) => x.gambarId || x.opsiGambarId)) return;
  const { gambarkan, cetakPng } = await import('../../../dashboard/src/lukis.js');
  const ambil = async (id, ukuran) => {
    if (!id || /^(ilustrasi|foto):/.test(id)) return null;
    try {
      const svg = id.startsWith('lukis:') ? gambarkan(id.slice(6)) : id.startsWith('svg:') ? id.slice(4) : null;
      const blob = svg ? new Blob([await cetakPng(svg)], { type: 'image/png' }) : gambar.get(id);
      return blob ? await perkecil(blob, ukuran) : null;
    } catch {
      return null;
    }
  };
  for (const x of hasil) {
    if (x.gambarId) {
      x.soal.gambar = await ambil(x.gambarId, 640);
      if (!x.soal.gambar) x.catatan.push('Gambarnya tidak bisa dipasang otomatis; pasang sendiri');
    }
    if (x.opsiGambarId) {
      x.soal.opsiGambar = await Promise.all(x.opsiGambarId.map(async (id) => (await ambil(id, 260)) ?? ''));
      if (x.opsiGambarId.some((id, i) => id && !x.soal.opsiGambar[i])) x.galat.push('Gambar pilihan tidak terbaca');
    }
  }
}

export async function perkecil(blob, maks = 640) {
  const b = await createImageBitmap(blob);
  const k = Math.min(1, maks / Math.max(b.width, b.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(b.width * k));
  c.height = Math.max(1, Math.round(b.height * k));
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(b, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82);
}

export const periksaJumlah = (n) => (n > MAKS_SOAL ? `Paling banyak ${MAKS_SOAL} soal per paket. Bagi menjadi beberapa paket.` : null);

const KOLOM = ['id_soal', 'pertanyaan', 'opsi_a', 'opsi_b', 'opsi_c', 'opsi_d', 'jawaban_benar', 'poin', 'zona', 'pembahasan'];
/** Paket → tabel dengan kolom templat (untuk templat dan "Unduh paket"). */
export const keTabel = (soal) => [KOLOM, ...soal.map((s) => [s.id, s.teks, ...[0, 1, 2, 3].map((i) => s.opsi[i] ?? ''), s.kunci, s.poin, s.zona ?? '', s.pembahasan ?? ''])];
export const keCsv = (soal) => toCsv(keTabel(soal));
export const keJson = (soal) => JSON.stringify(keTabel(soal).slice(1).map((r) => Object.fromEntries(KOLOM.map((k, i) => [k, r[i]]))), null, 2);
