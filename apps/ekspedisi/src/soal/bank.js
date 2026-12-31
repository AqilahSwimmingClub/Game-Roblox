/** Soal di Bank Soal → bentuk soal di dalam game. */
const HURUF = 'ABCDEFGH';
/** Soal Bank Soal Dashboard → soal game. */
export function dariBank(q, i) {
  const k = q.key;
  const kunci = k.type === 'pg' ? HURUF[k.index] : k.type === 'pgk' ? [...k.indices].sort().map((x) => HURUF[x]).join(',') : k.type === 'kategori' ? k.values.map((v) => (v ? 'S' : 'B')).join(',') : k.type === 'bs' ? (k.value ? 'A' : 'B') : null;
  if (!kunci) return null;
  const opsi = k.type === 'bs' ? ['Benar', 'Salah'] : q.options;
  return { baris: i + 1, galat: [], catatan: [], soal: { id: String(i + 1), tipe: { pg: 'pg', bs: 'pg', pgk: 'pgk', kategori: 'bs' }[k.type], teks: q.prompt, bacaan: q.stimulus ?? '', opsi, kunci, ...(k.type === 'kategori' ? { label: q.right } : {}), pembahasan: q.explanation ?? '', poin: q.points, zona: null, ...(q.image ? { gambar: q.image } : {}), ...(q.optionImages?.some(Boolean) ? { opsiGambar: q.optionImages.map((x) => x ?? '') } : {}) } };
}
