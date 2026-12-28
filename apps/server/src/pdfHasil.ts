/** PDF HASIL UJIAN UNTUK ORANG TUA — tata letaknya sama persis dengan aplikasi CBT, dengan logo Djawas EduPlay. */
/* Ditulis sendiri tanpa pustaka tambahan. Huruf Helvetica selalu tersedia di
   pembaca PDF, jadi tidak perlu disertakan; lebar hurufnya (per 1000) ada di bawah untuk meratakan teks. */
const L1 = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const L2 = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
const rapi = (t: unknown) => String(t ?? '').replace(/[‘’`]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/\s+/g, ' ').replace(/[^\x20-\x7e\xa1-\xff]/g, '?');
const lebarTeks = (t: string, u: number, tebal = false) => [...t].reduce((a, k) => a + ((tebal ? L2 : L1)[k.charCodeAt(0) - 32] ?? 600), 0) * u / 1000;
const baris2 = (t: string, u: number, tebal: boolean, lebar: number) => { const b = ['']; for (const k of rapi(t).split(' ')) { const coba: string = b.at(-1) ? `${b.at(-1)} ${k}` : k; if (b.at(-1) && lebarTeks(coba, u, tebal) > lebar) b.push(k); else b[b.length - 1] = coba; } return b; };
const rgb = (w: string) => [0, 2, 4].map(i => (parseInt(w.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
const WARNA: Record<string, [string, string]> = { 'Sangat Baik': ['0F4A86', 'D9EAFB'], Baik: ['0D5430', 'D8EFE1'], Cukup: ['5C4300', 'FFEDB8'], Kurang: ['8C1D18', 'FBDEDB'] };
const TUA = '172B4A', TINTA = '16222E', SAMAR = '40536A', GARIS = 'C9D5E1';

/* PNG berpalet dapat dimasukkan ke PDF apa adanya, tanpa dibuka dulu. */
function bacaPng(b: Uint8Array) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), idat: Uint8Array[] = [];
  let p = 8;
  let plte: Uint8Array | undefined;
  let k: { w: number; h: number; bit: number; tipe: number; jalin: number } | undefined;
  while (p < b.length) {
    const n = v.getUint32(p), jenis = String.fromCharCode(...b.subarray(p + 4, p + 8)), isi = b.subarray(p + 8, p + 8 + n);
    if (jenis === 'IHDR') k = { w: v.getUint32(p + 8), h: v.getUint32(p + 12), bit: isi[8]!, tipe: isi[9]!, jalin: isi[12]! };
    if (jenis === 'PLTE') plte = isi; if (jenis === 'IDAT') idat.push(isi);
    p += n + 12;
  }
  return k?.tipe === 3 && !k.jalin && plte ? { ...k, plte, idat } : null;
}

/* A4 = 21 x 29,7 cm; F4 (folio) yang dijual di Indonesia = 21,5 x 33 cm. */
const KERTAS: Record<'A4' | 'F4', [number, number]> = { A4: [595.28, 841.89], F4: [609.45, 935.43] }, TEPI = 40;
export interface DataPdf {
  sekolah: string;
  judul: string;
  ket: string[];
  kelas: string;
  capaian: boolean;
  guru?: string;
  tanggal: string;
  kertas?: 'A4' | 'F4';
  baris: { nama: string; kelas: string; benar: number; total: number; nilai: number | null; capaian: string }[];
}
interface Gaya {
  tebal?: boolean;
  warna?: string;
  rata?: 'kiri' | 'tengah' | 'kanan';
  muat?: number;
}
/* data: { sekolah, judul, ket: [baris], kelas: '' bila kolom Kelas ditampilkan, capaian: bool, guru, tanggal, kertas: 'A4' | 'F4',
           baris: [{ nama, kelas, benar, total, nilai: angka|null, capaian }] } ; logo: isi PNG atau null */
export function pdfHasil(d: DataPdf, logo: Uint8Array | null): Uint8Array {
  const [W, H] = KERTAS[d.kertas ?? 'A4'], png = logo && bacaPng(logo), hal: string[][] = [];
  let o: string[] = [];
  const teks = (t: string, x: number, y: number, u: number, { tebal = false, warna = TINTA, rata = 'tengah', muat = 0 }: Gaya = {}) => {
    let s = rapi(t); while (muat && u > 7 && lebarTeks(s, u, tebal) > muat) u -= 0.25;
    if (muat && lebarTeks(s, u, tebal) > muat) { while (s && lebarTeks(`${s}...`, u, tebal) > muat) s = s.slice(0, -1); s += '...'; }
    const l = lebarTeks(s, u, tebal), kiri = rata === 'kiri' ? x : rata === 'kanan' ? x - l : x - l / 2;
    o.push(`BT /F${tebal ? 2 : 1} ${u} Tf ${rgb(warna)} rg ${kiri.toFixed(2)} ${(H - y).toFixed(2)} Td (${s.replace(/[\\()]/g, '\\$&')}) Tj ET`);
  };
  const kotak = (x: number, y: number, w: number, h: number, isi?: string, tepi?: string) => o.push(`${isi ? `${rgb(isi)} rg ` : ''}${tepi ? `${rgb(tepi)} RG .6 w ` : ''}${x.toFixed(2)} ${(H - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${isi && tepi ? 'B' : isi ? 'f' : 'S'}`);
  const halaman = () => { o = []; hal.push(o); };

  /* kop: teks di tengah kertas, baris terakhirnya sejajar dengan tulisan logo */
  halaman();
  const tl = 112, wl = png ? tl * png.w / png.h : 0, ruang = W - 2 * (TEPI + wl + 10), kecil = baris2(d.judul.toUpperCase(), 21, true, ruang).length > 2, uj = kecil ? 17 : 21, tj = kecil ? 21 : 25, judul = baris2(d.judul.toUpperCase(), uj, true, ruang);
  const tinggiTeks = 20 + judul.length * tj + d.ket.length * 14, bawah = 34 + Math.max(png ? tl : 0, tinggiTeks);
  if (png) o.push(`q ${wl.toFixed(2)} 0 0 ${tl} ${TEPI + 4} ${(H - bawah).toFixed(2)} cm /Logo Do Q`);
  let y = bawah - tinggiTeks + 14;
  teks(d.sekolah, W / 2, y, 14.5, { tebal: true, warna: '1568BD', muat: ruang }); y += tj;
  for (const b of judul) { teks(b, W / 2, y, uj, { tebal: true, warna: TUA, muat: ruang }); y += tj; } y -= tj - 18;
  for (const k of d.ket) { teks(k, W / 2, y, 10.5, { warna: SAMAR, muat: ruang }); y += 14; }
  y = bawah + 7; kotak(TEPI, y, W - 2 * TEPI, 3.5, 'FFB02E'); y += 3.5;

  const kolom: [string, number][] = [['No', 30], ['Nama Siswa', 0], ...(d.kelas ? [] : [['Kelas', 50] as [string, number]]), ['Benar', 62], ['Nilai', 58], ...(d.capaian ? [['Capaian', 84] as [string, number]] : [])];
  kolom[1]![1] = W - 2 * TEPI - kolom.reduce((a, k) => a + k[1], 0);
  const kepala = () => { let x = TEPI; for (const [t, w] of kolom) { kotak(x, y, w, 24, TUA, GARIS); teks(t, x + w / 2, y + 15.5, 10.5, { tebal: true, warna: 'FFFFFF' }); x += w; } y += 24; };
  const nilai = d.baris.map(b => b.nilai).filter((n): n is number => n !== null), koma = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
  const ekor = 54 + (d.guru ? 88 : 0), batas = H - 42;
  /* Satu kelas diusahakan muat selembar: tinggi baris menyesuaikan jumlah siswa. */
  const pas = (batas - y - 24 - ekor) / Math.max(1, d.baris.length), tb = pas < 13 ? 19 : Math.min(21, pas), uh = tb < 14 ? 9 : tb < 17 ? 9.5 : 10.5;
  kepala();
  d.baris.forEach((b, i) => {
    if (y + tb > batas) { halaman(); y = 36; kepala(); }
    const isi = [String(i + 1), b.nama, ...(d.kelas ? [] : [b.kelas]), ...(b.nilai === null ? ['-', '-'] : [`${b.benar} dari ${b.total}`, koma(b.nilai)]), ...(d.capaian ? [b.nilai === null ? 'Belum ikut' : b.capaian] : [])]; let x = TEPI;
    isi.forEach((t, k) => {
      const [nama, w] = kolom[k]!, c = nama === 'Capaian' ? WARNA[t] : undefined;
      kotak(x, y, w, tb, c ? c[1] : i % 2 ? 'F1F6FB' : 'FFFFFF', GARIS);
      teks(t, x + w / 2, y + tb / 2 + uh * 0.35, uh, { tebal: !!c || nama === 'Nilai', warna: c ? c[0] : t === 'Belum ikut' ? SAMAR : TINTA, muat: w - 8 }); x += w;
    }); y += tb;
  });
  if (y + ekor > batas) { halaman(); y = 36; }

  y += 12; const ringkas: [string, string][] = [['Sudah mengerjakan', `${nilai.length} dari ${d.baris.length} siswa`], ['Rata-rata kelas', nilai.length ? koma(nilai.reduce((a, b) => a + b, 0) / nilai.length) : '-'], ['Nilai tertinggi', nilai.length ? koma(Math.max(...nilai)) : '-']], wr = (W - 2 * TEPI) / 3;
  ringkas.forEach(([t, v], i) => { const x = TEPI + i * wr; kotak(x, y, wr, 40, 'DCE9F6', 'FFFFFF'); teks(t, x + wr / 2, y + 15, 9.5, { warna: SAMAR }); teks(v, x + wr / 2, y + 31, 13, { tebal: true, warna: TUA }); }); y += 40;
  if (d.guru) {
    const x = W - TEPI - 95; teks(d.tanggal, x, y + 24, 10.5); teks(`Guru Kelas${d.kelas ? ` ${d.kelas}` : ''}`, x, y + 39, 10.5);
    teks(d.guru, x, y + 84, 11, { tebal: true, muat: 185 }); const l = Math.min(185, lebarTeks(rapi(d.guru), 11, true)); o.push(`${rgb(TINTA)} RG .8 w ${(x - l / 2).toFixed(2)} ${(H - y - 86.5).toFixed(2)} m ${(x + l / 2).toFixed(2)} ${(H - y - 86.5).toFixed(2)} l S`);
  }
  hal.forEach((h, i) => { o = h; teks('Djawas EduPlay', TEPI, H - 22, 8, { rata: 'kiri', warna: SAMAR }); teks(`Halaman ${i + 1} dari ${hal.length}`, W - TEPI, H - 22, 8, { rata: 'kanan', warna: SAMAR }); });

  /* susunan berkas */
  const byte = (t: string) => Uint8Array.from(t, k => k.charCodeAt(0)), potong: Uint8Array[] = [], letak: number[] = []; let n = 0;
  const tulis = (x: string | Uint8Array) => { const b = typeof x === 'string' ? byte(x) : x; potong.push(b); n += b.length; };
  const benda = (no: number, ...isi: (string | Uint8Array)[]) => { letak[no] = n; tulis(`${no} 0 obj\n`); isi.forEach(tulis); tulis('\nendobj\n'); };
  const awal = 7;
  tulis('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  benda(1, '<< /Type /Catalog /Pages 2 0 R /Lang (id-ID) /ViewerPreferences << /DisplayDocTitle true >> >>');
  benda(2, `<< /Type /Pages /Count ${hal.length} /Kids [${hal.map((_, i) => `${awal + i * 2} 0 R`).join(' ')}] >>`);
  benda(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  benda(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  benda(5, `<< /Title (${rapi(`${d.judul} - ${d.sekolah}`).replace(/[\\()]/g, '\\$&')}) /Creator (Djawas EduPlay) >>`);
  if (png) benda(6, `<< /Type /XObject /Subtype /Image /Width ${png.w} /Height ${png.h} /BitsPerComponent ${png.bit} /ColorSpace [/Indexed /DeviceRGB ${png.plte.length / 3 - 1} <${[...png.plte].map(x => x.toString(16).padStart(2, '0')).join('')}>] /Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors 1 /BitsPerComponent ${png.bit} /Columns ${png.w} >> /Length ${png.idat.reduce((a, b) => a + b.length, 0)} >>\nstream\n`, ...png.idat, '\nendstream');
  else benda(6, 'null');
  hal.forEach((h, i) => {
    const isi = byte(h.join('\n'));
    benda(awal + i * 2, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${png ? ' /XObject << /Logo 6 0 R >>' : ''} >> /Contents ${awal + i * 2 + 1} 0 R >>`);
    benda(awal + i * 2 + 1, `<< /Length ${isi.length} >>\nstream\n`, isi, '\nendstream');
  });
  const xref = n, jumlah = awal + hal.length * 2;
  tulis(`xref\n0 ${jumlah}\n0000000000 65535 f \n${letak.slice(1).map(x => `${String(x).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${jumlah} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const hasil = new Uint8Array(n); let p = 0; for (const b of potong) { hasil.set(b, p); p += b.length; }
  return hasil;
}
