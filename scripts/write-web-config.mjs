/**
 * Tulis alamat backend ke apps/game/dist/eduverse-config.js (dibaca game di "/" dan Dashboard di "/guru/").
 * Dipakai saat frontend di-host terpisah dari backend (Vercel ↔ Render).
 *   EDUVERSE_SERVER_URL=https://nama-layanan.onrender.com node scripts/write-web-config.mjs
 * Tanpa variabel: memakai DEFAULT_SERVER di bawah (alamat layanan dari render.yaml).
 */
import fs from 'node:fs';

// Backend online yang dipakai sekarang (Railway). Bisa ditimpa variabel EDUVERSE_SERVER_URL di Vercel.
const DEFAULT_SERVER = 'https://djawas-eduplay.up.railway.app';
const raw = (process.env.EDUVERSE_SERVER_URL ?? DEFAULT_SERVER).trim().replace(/\/+$/, '');
if (raw && !/^https?:\/\/[a-z0-9.-]+(:\d+)?$/i.test(raw)) {
  console.error(`EDUVERSE_SERVER_URL tidak valid: "${raw}" (contoh: https://eduverse-aqilah-api.onrender.com)`);
  process.exit(1);
}
const isi = `// Dibuat otomatis saat build. Alamat server EDUVERSE (API + Socket.IO).\nwindow.EDUVERSE_CONFIG = ${JSON.stringify({ server: raw })};\n`;
for (const f of ['eduverse-config.js', 'ekspedisi/eduverse-config.js', 'tata-surya/eduverse-config.js', 'racing/eduverse-config.js', 'city/eduverse-config.js', 'refleksi/eduverse-config.js']) fs.writeFileSync(new URL(`../apps/game/dist/${f}`, import.meta.url), isi);
console.log(`[eduverse] server frontend → ${raw || '(origin yang sama)'}`);
