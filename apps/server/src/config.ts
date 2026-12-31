/** Konfigurasi dari environment. Lihat .env.example di akar repository. */
function req(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === '') throw new Error(`Variabel lingkungan ${name} wajib diisi`);
  return v;
}

const isProd = process.env.NODE_ENV === 'production';

export const config = {
  isProd,
  /** Server Sekolah di jaringan lokal tanpa HTTPS (npm run sekolah): jangan paksa https/HSTS/cookie Secure. */
  lanHttp: process.env.LAN_HTTP === '1',
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: req('DATABASE_URL', isProd ? undefined : 'postgres://eduverse:eduverse@localhost:5432/eduverse'),
  jwtSecret: req('JWT_SECRET', isProd ? undefined : 'dev-only-secret-ganti-di-produksi'),
  publicUrl: (process.env.PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? 3000}`).replace(/\/$/, ''),
  /** Kode untuk mendaftarkan guru tambahan (guru pertama boleh mendaftar tanpa kode). */
  registrationCode: process.env.TEACHER_REGISTRATION_CODE ?? '',
  redisUrl: process.env.REDIS_URL ?? '',
  /** Ilustrasi soal otomatis (opsional): Cloudflare Workers AI, jatah harian gratis. Kosong = fitur ilustrasi disembunyikan. */
  cfAccountId: process.env.CF_ACCOUNT_ID ?? '',
  cfAiToken: process.env.CF_AI_TOKEN ?? '',
  /** Folder build frontend (game di "/", dashboard di "/guru/"). */
  gameDist: process.env.GAME_DIST ?? new URL('../../game/dist', import.meta.url).pathname,
  tataSuryaDist: process.env.TATA_SURYA_DIST ?? new URL('../../tata-surya/dist', import.meta.url).pathname,
  racingDist: process.env.RACING_DIST ?? new URL('../../racing/dist', import.meta.url).pathname,
  cityDist: process.env.CITY_DIST ?? new URL('../../city/dist', import.meta.url).pathname,
  refleksiDist: process.env.REFLEKSI_DIST ?? new URL('../../refleksi/dist', import.meta.url).pathname,
  ekspedisiDist: process.env.EKSPEDISI_DIST ?? new URL('../../ekspedisi/dist', import.meta.url).pathname,
  dashboardDist: process.env.DASHBOARD_DIST ?? new URL('../../dashboard/dist', import.meta.url).pathname,
  /** Jumlah proxy tepercaya di depan server (Render/Nginx = 1). 0 = tidak percaya X-Forwarded-For. */
  trustProxy: Math.max(0, Math.min(5, Number(process.env.TRUST_PROXY ?? 0) || 0)),
  /**
   * Origin frontend yang boleh memanggil API & Socket.IO (frontend di domain lain, mis. Vercel).
   * Pisahkan dengan koma; '*' boleh dipakai sebagai wildcard satu label, mis.
   * https://eduverse-web-preview.vercel.app,https://eduverse-web-preview-*.vercel.app
   */
  dbBatasMb: Math.max(0, Number(process.env.DB_BATAS_MB ?? 500) || 0),
  corsOrigins: (process.env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean),
  maxPlayersPerNode: Number(process.env.MAX_PLAYERS_PER_NODE ?? 600),
  /** Batas gabung per IP per menit. Satu kelas biasanya berbagi satu IP publik (NAT sekolah), jadi jangan terlalu kecil. */
  joinRatePerMin: Number(process.env.JOIN_RATE_PER_MIN ?? 600),
};
