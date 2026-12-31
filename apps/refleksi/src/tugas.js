/** Aturan tugas: soal berikutnya, jawaban pertama, Buku Catatan, dan apa yang perlu dikirim. Tanpa DOM, jadi mudah diuji. */
import { dariBank } from '../../ekspedisi/src/soal/bank.js';

const TUTUP_DISIMPAN = 8;
export const soalTugas = (daftar) => daftar.map((q, i) => ({ ...dariBank(q, i)?.soal, id: q.id, no: i + 1 })).filter((q) => q.tipe);
export const tugasBaru = (x) => ({ id: x.id, judul: x.judul, mapel: x.mapel, tenggat: x.tenggat ?? null, soal: x.soal, jawab: {}, paham: {}, belajar: '', belum: '', ms: 0, skor: {}, kirim: null, mauKirim: false, tutup: false });

/**
 * Tugas dari server disatukan dengan yang ada di HP. Jawaban yang sudah sampai di server menang (itulah yang dinilai);
 * jawaban yang belum terkirim tidak pernah hilang, juga kalau tugasnya sudah ditutup.
 */
export function satukan(lama, baru) {
  const hasil = baru.map((x) => {
    const ada = lama.find((t) => t.id === x.id);
    const t = { ...tugasBaru({ ...x, soal: soalTugas(x.soal) }), ...(ada ? { jawab: { ...ada.jawab }, paham: ada.paham, belajar: ada.belajar, belum: ada.belum, ms: ada.ms, skor: { ...ada.skor }, kirim: ada.kirim, mauKirim: ada.mauKirim } : {}) };
    for (const q of Object.keys(t.jawab)) if (!t.soal.some((s) => s.id === q)) delete t.jawab[q];
    const k = x.terkirim;
    if (!k) return Object.assign(t, { kirim: null });
    for (const [q, j] of Object.entries(k.jawab)) {
      const s = t.soal.find((y) => y.id === q);
      if (s) t.jawab[q] = { p: j.p, t: j.t, benar: s.kunci === j.p };
    }
    t.belajar ||= k.belajar;
    t.belum ||= k.belum;
    for (const [g, n] of Object.entries(k.skor ?? {})) t.skor[g] = Math.max(t.skor[g] ?? 0, n);
    t.kirim = { nilai: k.nilai, benar: k.benar, kirim: k.kirim, telat: k.telat, sidik: sidikDari(Object.keys(k.jawab).length, k.belajar, k.belum) };
    return t;
  });
  const sisa = lama.filter((t) => !baru.some((x) => x.id === t.id)).map((t) => ({ ...t, tutup: true }));
  // yang belum sempat dikirim selalu disimpan; sisanya cukup beberapa untuk dibaca lagi sebelum ulangan
  return [...hasil, ...sisa.filter((t, i) => i < TUTUP_DISIMPAN || perluKirim(t))];
}

const terjawab = (t) => Object.keys(t.jawab).length;
const sidikDari = (n, a, b) => `${n}|${a}|${b}`;
export const sidik = (t) => sidikDari(terjawab(t), t.belajar, t.belum);
export const perluKirim = (t) => (terjawab(t) > 0 || !!t.belajar || !!t.belum) && t.kirim?.sidik !== sidik(t);
export const ringkas = (t) => ({ total: t.soal.length, terjawab: terjawab(t), benar: Object.values(t.jawab).filter((j) => j.benar).length });
export const lewat = (t, kini = Date.now()) => !!t.tenggat && kini > Date.parse(t.tenggat);

/** Soal berikutnya: yang belum dijawab menurut urutan guru, lalu yang masih salah, lalu ulangan acak. latihan = tidak mengubah nilai. */
export function soalBerikut(t, terakhir = null, acak = Math.random) {
  const belum = t.soal.find((s) => !t.jawab[s.id]);
  if (belum) return { soal: belum, latihan: false };
  const salah = t.soal.filter((s) => !t.jawab[s.id].benar && !t.paham[s.id]);
  const dari = salah.length ? salah : t.soal;
  const pilih = dari.length > 1 ? dari.filter((s) => s.id !== terakhir) : dari;
  return { soal: pilih[Math.floor(acak() * pilih.length)], latihan: true };
}
/** Catat satu jawaban. Hanya jawaban pertama yang dinilai. */
export function catatJawaban(t, soal, p, kini = Date.now()) {
  const benar = p === soal.kunci;
  if (!t.jawab[soal.id]) t.jawab[soal.id] = { p, t: kini, benar };
  else if (benar) t.paham[soal.id] = true;
  return benar;
}
/** Buku Catatan: semua soal yang jawaban pertamanya belum tepat. */
export const bukuCatatan = (t) => t.soal.filter((s) => t.jawab[s.id] && !t.jawab[s.id].benar).map((s) => ({ soal: s, jawabku: t.jawab[s.id].p, paham: !!t.paham[s.id] }));
export const isiKiriman = (kode, t) => ({
  kode,
  tugas: t.id,
  jawab: Object.fromEntries(Object.entries(t.jawab).map(([q, j]) => [q, { p: j.p, t: j.t }])),
  belajar: t.belajar,
  belum: t.belum,
  ms: Math.min(100 * 3_600_000, Math.round(t.ms)),
  skor: Object.fromEntries(Object.entries(t.skor).map(([g, n]) => [g, Math.round(n)])),
});
const hari = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
export const bacaTanggal = (x) => hari.format(new Date(x)).replace('.', ':');
