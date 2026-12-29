import pg from 'pg';
import { config } from '../config.js';

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: Number(process.env.PG_POOL_MAX ?? 20),
  // Database ada di wilayah lain: menyambung ulang (TCP + TLS + masuk) memakan beberapa kali bolak-balik, jadi koneksi
  // ditahan 2 menit di antara klik guru. Jangan lebih lama atau memakai keepAlive: server gratis harus tetap bisa tidur.
  idleTimeoutMillis: 120_000,
  // Supabase/managed PostgreSQL: PGSSL=1. Sertifikat diverifikasi bila PGSSL_CA (isi PEM, mis. "Supabase root CA")
  // diberikan; PGSSL_STRICT=0 = terenkripsi tanpa verifikasi rantai (hanya bila CA belum dipasang).
  ssl: process.env.PGSSL === '1' ? { rejectUnauthorized: process.env.PGSSL_STRICT !== '0', ...(process.env.PGSSL_CA ? { ca: process.env.PGSSL_CA.replace(/\\n/g, '\n') } : {}) } : undefined,
});

// koneksi menganggur yang diputus dari sisi database cukup dibuang; tanpa ini servernya ikut mati
pool.on('error', (e) => console.warn('[db] koneksi menganggur terputus:', e.message));

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(text: string, params: unknown[] = []): Promise<pg.QueryResult<T>> {
  return pool.query<T>(text, params as never[]);
}

export async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  let rusak = false;
  try {
    await c.query('BEGIN');
    const r = await fn(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    // koneksinya sendiri yang putus: buang, dan laporkan galat aslinya
    await c.query('ROLLBACK').catch(() => (rusak = true));
    throw e;
  } finally {
    c.release(rusak);
  }
}

/** Jeda (ms) sebelum percobaan ke-2, ke-3, … saat database tersendat. */
const JEDA_ULANG = [300, 1000, 3000, 6000, 10_000, 15_000, 20_000];
/** Kesalahan pada perintah atau datanya (kelas SQLSTATE 22, 23, 42) tidak akan sembuh bila diulang. */
const galatTetap = (e: unknown) => /^(22|23|42)/.test(String((e as { code?: unknown } | null)?.code ?? ''));
/** Jalankan ulang penyimpanan yang gagal karena koneksi database putus sebentar. Hanya untuk perintah yang aman diulang. */
export async function ulang<T>(fn: () => Promise<T>, kali = 3): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= Math.min(kali, JEDA_ULANG.length) || galatTetap(e)) throw e;
      console.warn('[db] diulang:', (e as Error).message);
      await new Promise((r) => setTimeout(r, JEDA_ULANG[i]));
    }
  }
}
