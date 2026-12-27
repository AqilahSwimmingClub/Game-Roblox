/**
 * Perkiraan jam server di perangkat siswa.
 *
 * Contoh utama: pulang-pergi (kirim t0 → server menjawab jamnya → terima t1). Jam server saat dijawab berada di antara
 * t0 dan t1, jadi galatnya paling besar setengah waktu tempuh. Contoh dengan waktu tempuh TERPENDEK yang dipakai:
 * balasan yang tertahan karena HP sibuk memuat dunia otomatis kalah oleh balasan yang cepat.
 *
 * Contoh satu arah (jam server di dalam pesan biasa) hanya cadangan sebelum ada balasan pulang-pergi / untuk server
 * lama: keterlambatan selalu membuat selisih terlihat lebih kecil, jadi yang terbesar paling mendekati benar.
 */
export class ServerClock {
  private samples: { offset: number; rtt: number; at: number }[] = [];
  private oneWay: number | null = null;

  constructor(
    private keep = 12,
    private maxAgeMs = 10 * 60_000,
  ) {}

  /** Pesan satu arah berisi jam server, diterima pada `now` (jam perangkat). */
  addOneWay(serverNow: number, now: number) {
    if (!Number.isFinite(serverNow)) return;
    const off = serverNow - now;
    this.oneWay = this.oneWay === null ? off : Math.max(this.oneWay, off);
  }

  /** Balasan pulang-pergi: dikirim `t0`, diterima `t1` (jam perangkat). */
  addRoundTrip(t0: number, serverNow: number, t1: number) {
    const rtt = t1 - t0;
    if (!Number.isFinite(serverNow) || rtt < 0) return; // jam perangkat mundur di tengah pengukuran
    const s = { offset: serverNow - (t0 + t1) / 2, rtt, at: t1 };
    const best = this.best();
    // Di luar batas galat keduanya → jam perangkat diubah; contoh lama tidak berlaku lagi
    if (best && Math.abs(best.offset - s.offset) > (best.rtt + rtt) / 2 + 50) this.samples = [];
    this.samples = this.samples.filter((x) => t1 - x.at <= this.maxAgeMs);
    this.samples.push(s);
    if (this.samples.length > this.keep) this.samples.shift();
  }

  private best() {
    let b: { offset: number; rtt: number } | null = null;
    for (const s of this.samples) if (!b || s.rtt < b.rtt) b = s;
    return b;
  }

  /** Selisih jam server − jam perangkat (ms). */
  offset() {
    return this.best()?.offset ?? this.oneWay ?? 0;
  }
}
