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
  try {
    await c.query('BEGIN');
    const r = await fn(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}
