/**
 * Seed opsional: membuat akun guru dari variabel lingkungan.
 *   SEED_TEACHER_EMAIL, SEED_TEACHER_PASSWORD (min 8), SEED_TEACHER_NAME
 * Tidak ada kata sandi bawaan di kode.
 */
import { pool, query } from './pool.js';
import { migrate } from './migrate.js';
import { hashPassword } from '../auth.js';

async function main() {
  await migrate();
  const email = process.env.SEED_TEACHER_EMAIL?.toLowerCase();
  const password = process.env.SEED_TEACHER_PASSWORD;
  if (!email || !password || password.length < 8) {
    console.log('Lewati seed guru: isi SEED_TEACHER_EMAIL dan SEED_TEACHER_PASSWORD (min 8 karakter).');
    return;
  }
  const name = process.env.SEED_TEACHER_NAME ?? 'Guru';
  await query('INSERT INTO teachers (email, name, password_hash) VALUES ($1,$2,$3) ON CONFLICT (email) DO NOTHING', [email, name, await hashPassword(password)]);
  console.log(`Guru ${email} siap.`);
}

main()
  .then(() => pool.end())
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
