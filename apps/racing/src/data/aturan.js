/** Aturan skor Djawas Racing. Nilai ujian hanya dari jawaban; bonus finis dan item hanya masuk Poin Game. */
import { statusMisi } from '../../../ekspedisi/src/aturan.js';
import { bacaKart } from './pos.js';

export const PUTARAN = 3;
/** 1 poin soal di Bank Soal = 10 poin kuis di balapan. */
export const KALI_POIN = 10;
/** Bonus tiap arena menurut urutan finis (1 = pertama). */
export const bonusFinis = (ke) => Math.max(10, 103 - 3 * ke);

/** Nilai ujian 0–100: jumlah benar ÷ jumlah soal × 100, satu angka di belakang koma. */
export const nilaiUjian = (benar, jumlah) => (jumlah ? Math.round((benar / jumlah) * 1000) / 10 : 0);

/** Urutan soal untuk seorang siswa: acak, berbeda tiap siswa, dan tetap sama bila halamannya dimuat ulang. */
export function antreanSoal(ids, kunci) {
  let s = 2166136261;
  for (const c of String(kunci)) s = Math.imul(s ^ c.charCodeAt(0), 16777619) >>> 0;
  const acak = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const a = [...ids].sort((x, y) => Number(x.slice(1)) - Number(y.slice(1)));
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(acak() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/** Soal berikutnya yang belum pernah dijawab siswa ini; null = semua soal sudah habis. */
export const soalBerikut = (antrean, jawab) => antrean.find((id) => !statusMisi(jawab?.[id], false).selesai) ?? null;

/** meta.balap = { a<absen>: { s0: waktu, s1: … } } → { absen: [bonus tiap arena] }. */
export function bonusBalap(balap) {
  const hasil = {};
  for (let i = 0; i < 4; i++)
    Object.entries(balap ?? {})
      .map(([k, v]) => ({ absen: Number(k.slice(1)), t: v?.[`s${i}`] }))
      .filter((x) => x.t)
      .sort((x, y) => x.t - y.t || x.absen - y.absen)
      .forEach((x, n) => ((hasil[x.absen] ??= [])[i] = { ke: n + 1, bonus: bonusFinis(n + 1) }));
  return hasil;
}
export function skorBalap(jawab, poin, balap) {
  const jadi = Object.entries(jawab ?? {})
    .map(([id, j]) => ({ id, ...statusMisi(j, false) }))
    .filter((x) => x.selesai && poin[x.id] !== undefined);
  const benar = jadi.filter((x) => x.benar);
  const kuis = benar.reduce((n, x) => n + poin[x.id] * KALI_POIN, 0);
  const finis = (balap ?? []).filter(Boolean).reduce((n, x) => n + x.bonus, 0);
  return { skor: kuis + finis, dasar: kuis, bonus: finis, benar: benar.length, selesai: jadi.length, salah: jadi.length - benar.length, terakhir: jadi.length ? Math.max(...jadi.map((x) => x.t ?? 0)) : null, nilai: nilaiUjian(benar.length, Object.keys(poin).length) };
}

/** Dipasang ke Wasit (tablet guru): mencatat waktu finis dari kiriman tiap kart dan menghitung Poin Game. Setiap siswa punya jawabannya sendiri, juga di Mode Cup. */
export const ATURAN_BALAP = {
  sendiri: true,
  pasang(wasit) {
    const { sesi } = wasit;
    const kirim = new Set();
    let semua = null;
    const periksa = () => {
      const m = wasit.meta;
      if (!m?.mulai || m.status === 'selesai' || !wasit.masuk) return;
      const beda = {};
      for (const [uid, teks] of Object.entries(semua ?? {})) {
        const absen = wasit.masuk[uid]?.absen;
        const o = absen && bacaKart(teks);
        o?.fin.forEach((t, i) => {
          const k = `a${absen}/s${i}`;
          if (!t || m.balap?.[`a${absen}`]?.[`s${i}`] || kirim.has(k)) return;
          kirim.add(k);
          beda[`${sesi.akar}/meta/balap/${k}`] = t;
        });
      }
      if (Object.keys(beda).length) sesi.toko.perbarui(beda).catch(() => Object.keys(beda).forEach((k) => kirim.delete(k.split('/balap/')[1])));
    };
    // halaman guru yang baru dimuat ulang bisa menerima posisi lebih dulu daripada daftar siswanya
    sesi.pantau('pos', (v) => ((semua = v), periksa()));
    sesi.pantau('peserta', periksa);
    sesi.pantau('meta', periksa);
  },
  skor(wasit) {
    const bonus = bonusBalap(wasit.meta.balap);
    return (uid, p) => skorBalap(wasit.jawab[uid], wasit.poin, bonus[p.absen]);
  },
};
