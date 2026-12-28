/** Aturan main murni (tanpa DOM/3D/jaringan): skor, streak, peringkat, tim, waktu. Dipakai HP siswa dan tablet guru. */
export const ZONA = ['pantai', 'hutan', 'desa', 'laut', 'sungai', 'candi', 'gunung', 'pulau'];
export const NAMA_ZONA = { pantai: 'Pantai Pasir Putih', hutan: 'Hutan Hujan', sungai: 'Jembatan Gantung', candi: 'Candi & Gua Kristal', desa: 'Desa Nelayan', laut: 'Laguna Bawah Laut', gunung: 'Gunung Api', pulau: 'Pulau Harta Karun' };
export const TIM = {
  merah: { nama: 'Tim Merah', warna: '#e5484d' },
  biru: { nama: 'Tim Biru', warna: '#2f7fe6' },
  hijau: { nama: 'Tim Hijau', warna: '#2f9e5b' },
  kuning: { nama: 'Tim Kuning', warna: '#f2b01e' },
};
/** Game lain boleh memberi nama dan warna sendiri; tanda di database tetap sama. */
export const namaiTim = (baru) => Object.entries(baru).forEach(([id, t]) => Object.assign(TIM[id], t));
export const MAKS_SISWA = 40;
export const MAKS_SOAL = 100;
/** Setiap benar beruntun sebanyak ini memberi bonus separuh poin soal terakhir + lari cepat. */
export const STREAK = 3;
export const LARI_CEPAT_DETIK = 12;

export const bersihNama = (s) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
export const bersihKode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
/** Kode ruang tanpa huruf/angka yang mirip (0/O, 1/I/L). */
export function kodeAcak(acak = Math.random) {
  const h = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => h[Math.floor(acak() * h.length)]).join('');
}

export function zonaDari(teks) {
  const s = String(teks ?? '').toLowerCase();
  if (/laguna|bawah laut|dasar laut|karang|selam|^laut$|^6$/.test(s)) return 'laut';
  if (/pantai|laut|pesisir|^1$/.test(s)) return 'pantai';
  if (/desa|kampung|nelayan|^5$/.test(s)) return 'desa';
  if (/gunung|kawah|^7$/.test(s)) return 'gunung';
  if (/pulau|harta|mercusuar|^8$/.test(s)) return 'pulau';
  if (/hutan|rimba|^2$/.test(s)) return 'hutan';
  if (/sungai|jembatan|^3$/.test(s)) return 'sungai';
  if (/candi|gua|puncak|kristal|^4$/.test(s)) return 'candi';
  return null;
}

/** Status satu misi dari catatan jawaban {p1,h1,t1,p2,h2,t2}. `ulang` = guru memberi kesempatan kedua. */
export function statusMisi(j, ulang) {
  if (!j || typeof j.h1 !== 'boolean') return { selesai: false, benar: false, ke: 1 };
  if (j.h1) return { selesai: true, benar: true, ke: 1, t: j.t1 };
  if (!ulang) return { selesai: true, benar: false, ke: 1, t: j.t1 };
  if (typeof j.h2 !== 'boolean') return { selesai: false, benar: false, ke: 2 };
  return { selesai: true, benar: j.h2, ke: 2, t: j.t2 };
}

/**
 * Skor seorang siswa dari catatan jawabannya. poin = { idSoal: poin }.
 * Benar pertama: penuh. Benar kedua: separuh. Tiga kali benar-pertama beruntun: bonus separuh poin soal itu.
 */
export function hitungSkor(jawab, poin, ulang = true) {
  const jadi = Object.entries(jawab ?? {})
    .map(([id, j]) => ({ id, ...statusMisi(j, ulang) }))
    .filter((x) => x.selesai && poin[x.id])
    .sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1));
  let dasar = 0;
  let bonus = 0;
  let streak = 0;
  let benar = 0;
  for (const x of jadi) {
    if (x.benar) {
      benar++;
      dasar += x.ke === 1 ? poin[x.id] : Math.round(poin[x.id] / 2);
    }
    streak = x.benar && x.ke === 1 ? streak + 1 : 0;
    if (streak && streak % STREAK === 0) bonus += Math.round(poin[x.id] / 2);
  }
  const total = Object.values(poin).reduce((a, b) => a + b, 0);
  return { skor: dasar + bonus, dasar, bonus, benar, selesai: jadi.length, streak, permata: benar * 5 + (bonus ? Math.floor(bonus / 5) : 0), terakhir: jadi.at(-1)?.t ?? null, nilai: total ? Math.round((dasar / total) * 100) : 0 };
}

/**
 * Mode kelompok: setiap soal milik satu tim, bukan satu siswa. Dari semua percobaan anggota tim (urut waktu):
 * jawaban benar pertama menutup soal (separuh poin bila tim sudah pernah salah), dan jatah salah tim sama dengan jatah siswa di mode individu.
 * Hasil per soal: selesai { u, b, k, t } (penjawab, benar, percobaan ke-, waktu) atau baru salah sekali { u, p, t }.
 */
export function milikTim(jawab, anggota, ulang) {
  const coba = {};
  for (const u of anggota)
    for (const [q, j] of Object.entries(jawab?.[u] ?? {}))
      for (const n of [1, 2]) if (typeof j[`h${n}`] === 'boolean') (coba[q] ??= []).push({ u, b: j[`h${n}`], t: j[`t${n}`] ?? 0, p: j[`p${n}`] });
  const jatah = ulang ? 2 : 1;
  return Object.fromEntries(
    Object.entries(coba).map(([q, l]) => {
      l.sort((a, b) => a.t - b.t || (a.u < b.u ? -1 : 1));
      const i = l.findIndex((x) => x.b);
      if (i >= 0) return [q, { u: l[i].u, b: true, k: Math.min(i + 1, jatah), t: l[i].t }];
      const x = l[Math.min(l.length, jatah) - 1];
      return [q, l.length >= jatah ? { u: x.u, b: false, k: jatah, t: x.t } : { u: x.u, p: x.p, t: x.t }];
    }),
  );
}
/** Catatan jawaban seorang siswa menurut hasil timnya: hanya soal yang ia tutup sendiri, supaya tidak ada poin ganda. */
export function jawabDari(milik, uid) {
  return Object.fromEntries(
    Object.entries(milik ?? {})
      .filter(([, m]) => m.u === uid && typeof m.b === 'boolean')
      .map(([q, m]) => [q, m.k === 2 ? { h1: false, t1: m.t, h2: m.b, t2: m.t } : { h1: m.b, t1: m.t }]),
  );
}

/** Peringkat: skor tertinggi; bila sama, yang lebih dulu menyelesaikan misi terakhirnya; lalu nomor absen. */
export function urutkan(baris) {
  return [...baris].sort((a, b) => b.skor - a.skor || (a.terakhir ?? Infinity) - (b.terakhir ?? Infinity) || (a.absen ?? 999) - (b.absen ?? 999)).map((b, i) => ({ ...b, peringkat: i + 1 }));
}
/** Skor tim = jumlah poin anggotanya; bila sama, tim yang lebih dulu mencapai skornya. */
export function urutkanTim(baris, tim) {
  return urutkan(
    tim.map((id) => {
      const a = baris.filter((b) => b.tim === id);
      const t = a.map((b) => b.terakhir).filter((x) => x);
      return { uid: id, tim: id, nama: TIM[id].nama, skor: a.reduce((n, b) => n + b.skor, 0), dasar: a.reduce((n, b) => n + (b.dasar ?? 0), 0), selesai: a.reduce((n, b) => n + b.selesai, 0), anggota: a.length, terakhir: t.length ? Math.max(...t) : null };
    }),
  );
}

/** Sisa waktu (ms) dari data sesi menurut jam server. */
export function sisaWaktu(meta, sekarang) {
  if (!meta) return 0;
  if (meta.status === 'berjalan') return Math.max(0, meta.berakhir - sekarang);
  if (meta.status === 'jeda') return meta.sisaMs ?? 0;
  if (meta.status === 'lobi') return meta.durasi * 60_000;
  return 0;
}
export const menit = (ms) => {
  const d = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(d / 60)).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`;
};

/** Bilangan acak berbenih: dunia sama persis di semua HP. */
export function acakBenih(n) {
  let s = n >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
