/** REST API: autentikasi guru, sesi, bank soal, impor/ekspor, endpoint publik. */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { GAME_NAMA, gameOffline, gameTablet, DEFAULT_SETTINGS, MISI_MAX, SUBJECTS, WORLDS, QUESTION_IMAGE_MAX, OPTION_IMAGE_MAX, OPTION_MAX, OPTIONS_MAX, PROMPT_MAX, STIMULUS_MAX, type SessionSettings } from '@eduverse/shared';
import { query } from './db/pool.js';
import { config } from './config.js';
import { hashPassword, verifyPassword, signTeacher, setAuthCookie, requireTeacher, teacherOf, canManage, lupakanAkun, COOKIE, revokeToken, tokenFrom } from './auth.js';
import * as repo from './questionsRepo.js';
import { templateXlsx, simpleTemplate, normSubject } from './importer.js';
import { importSources, ImportError, type ImportResult } from './importFiles.js';
import { templateDocx } from './wordTemplate.js';
import { templateAiDocx } from './wordTemplate.js';
import { GambarGagal, pelukis } from './gambarAi.js';
import { arsipXlsx, resultsCsv, resultsXlsx, resultsPdf, sessionResults } from './exporter.js';
import type { RuntimeRegistry } from './game/runtime.js';
import { newCode } from './codes.js';
import * as siswa from './classStudents.js';
import * as ekspedisi from './ekspedisi.js';
import * as refleksi from './refleksi.js';
import { arsip, hasilUjian, hitungUlang } from './nilai.js';
import { AccountError, deleteTeacher, getSchool, listTeachers, saveSchool, saveTeacher } from './school.js';

const wrap = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => {
  fn(req, res).catch(next);
};

const settingsSchema = z
  .object({
    durationMinutes: z.number().int().min(1).max(120),
    basePoints: z.number().int().min(10).max(1000),
    worlds: z.array(z.enum(['kota', 'hutan', 'laut', 'angkasa'])).min(1),
    subjects: z.array(z.string().max(60)).max(20),
    grade: z.number().int().min(1).max(6).nullable(),
    questionMode: z.enum(['misi', 'tanpa-batas', 'jumlah']),
    questionCount: z.number().int().min(1).max(500),
    allowRepeat: z.boolean(),
    secondChance: z.boolean(),
    pointMode: z.enum(['personal', 'rebutan', 'daurulang']),
    density: z.number().min(0.2).max(1),
    requireApproval: z.boolean(),
    showLeaderboard: z.boolean(),
    allowGifts: z.boolean(),
    allowTrades: z.boolean(),
    difficulties: z.array(z.enum(['mudah', 'sedang', 'sulit'])).max(3),
    randomCount: z.number().int().min(1).max(10000).nullable(),
    acakSoal: z.boolean(),
    acakOpsi: z.boolean(),
    tampilNilai: z.boolean(),
    kunciKeluar: z.boolean(),
    penilaian: z.enum(['penuh', 'sebagian']),
    game: z.enum(['eduverse', 'ekspedisi', 'tata-surya', 'racing', 'city', 'refleksi']),
    mode: z.enum(['individu', 'kelompok']),
    tim: z.number().int().min(2).max(4),
    cup: z.enum(['nature', 'urban', 'climate', 'cosmic']),
    zona: z.enum(['kota', 'pantai', 'hutan', 'bandara', 'salju', 'masa']),
    bebas: z.boolean(),
    tenggat: z.string().datetime().nullable(),
  })
  .partial();

const keySchema = z.union([
  z.object({ type: z.literal('pg'), index: z.number().int() }),
  z.object({ type: z.literal('pgk'), indices: z.array(z.number().int()).max(OPTIONS_MAX) }),
  z.object({ type: z.literal('kategori'), values: z.array(z.number().int()).max(OPTIONS_MAX) }),
  z.object({ type: z.literal('bs'), value: z.boolean() }),
  z.object({ type: z.literal('isian'), accepted: z.array(z.string().max(40)).max(10) }),
  z.object({ type: z.literal('jodoh'), pairs: z.array(z.number().int()).max(5) }),
]);

const questionSchema = z.object({
  subject: z.string().min(1).max(60),
  grade: z.number().int(),
  phase: z.string().max(2).default('C'),
  topic: z.string().max(200).default(''),
  learningOutcome: z.string().max(500).default(''),
  type: z.enum(['pg', 'pgk', 'kategori', 'bs', 'isian', 'jodoh']),
  prompt: z.string().max(PROMPT_MAX),
  stimulus: z.string().max(STIMULUS_MAX).default(''),
  options: z.array(z.string().max(OPTION_MAX)).max(OPTIONS_MAX).default([]),
  optionImages: z.array(z.string().max(OPTION_IMAGE_MAX).nullable()).max(OPTIONS_MAX).default([]),
  right: z.array(z.string().max(120)).max(5).default([]),
  key: keySchema,
  explanation: z.string().max(1000).default(''),
  difficulty: z.enum(['mudah', 'sedang', 'sulit']).default('sedang'),
  points: z.number().int(),
  world: z.enum(['semua', 'kota', 'hutan', 'laut', 'angkasa']).default('semua'),
  image: z.string().max(QUESTION_IMAGE_MAX).nullable().optional(),
});

/** Saringan soal sesi dari pengaturan (+ soal terpilih). */
function poolOf(settings: Partial<SessionSettings>, ids: string[] | null | undefined): repo.PoolFilter {
  const st = { ...DEFAULT_SETTINGS, ...settings };
  return { subjects: st.subjects, grade: st.grade, difficulties: st.difficulties, ids: ids?.length ? ids : null };
}

const ACTIVE_WORLDS = new Set(WORLDS.filter((w) => w.tersedia).map((w) => w.id));

/** SHA commit yang ditulis workflow deploy (apps/server/BUILD_COMMIT) saat image dibangun dari unggahan langsung. */
function buildCommitFile(): string {
  try {
    return fs.readFileSync(path.resolve(process.cwd(), 'BUILD_COMMIT'), 'utf8').trim();
  } catch {
    return '';
  }
}

export function apiRouter(registry: RuntimeRegistry) {
  const r = express.Router();
  const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'Terlalu banyak percobaan masuk. Coba lagi 15 menit lagi.' } });
  const apiLimiter = rateLimit({ windowMs: 60_000, limit: 600, standardHeaders: true, legacyHeaders: false });
  // satu kelas biasanya keluar lewat satu alamat IP Wi-Fi sekolah, jadi batasnya harus cukup untuk beberapa kelas yang masuk bersamaan
  const publicLimiter = rateLimit({ windowMs: 60_000, limit: 400, standardHeaders: true, legacyHeaders: false });
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 25 * 1024 * 1024, files: 3, fieldSize: 4 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => cb(null, /\.(xlsx|docx|doc|csv|tsv|json|txt|md)$/i.test(file.originalname)),
  });

  // Versi kode yang sedang berjalan (Railway/Render mengisi SHA commit otomatis) — untuk memastikan backend sudah terbaru.
  const build = {
    commit: (process.env.RAILWAY_GIT_COMMIT_SHA ?? process.env.RENDER_GIT_COMMIT ?? process.env.GIT_SHA ?? buildCommitFile()).slice(0, 7) || null,
    branch: process.env.RAILWAY_GIT_BRANCH ?? process.env.RENDER_GIT_BRANCH ?? null,
    fitur: ['heartbeat-20-25', 'rejoin-pulih', 'podium-sinkron'],
  };
  r.get('/health', (_req, res) => res.json({ ok: true, time: Date.now(), build }));

  // ───────── Publik (siswa) ─────────
  r.get(
    '/public/session/:code',
    publicLimiter,
    wrap(async (req, res) => {
      const code = String(req.params.code).toUpperCase().replace(/[^A-Z0-9]/g, '');
      const s = await query<{ title: string; class_name: string; status: string; settings: Partial<SessionSettings> }>(
        'SELECT title, class_name, status, settings FROM sessions WHERE code = $1',
        [code],
      );
      const row = s.rows[0];
      if (!row) return res.status(404).json({ error: 'Kode kelas tidak ditemukan.' });
      res.json({ code, title: row.title, className: row.class_name, status: row.status, worlds: { ...DEFAULT_SETTINGS, ...row.settings }.worlds });
    }),
  );

  // Halaman masuk siswa: kode ini untuk game yang mana? (kode pribadi → ruang yang sedang dibuka gurunya)
  r.get('/public/masuk/:code', publicLimiter, wrap(async (req, res) => {
    const code = String(req.params.code).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    const pemilik = code ? await siswa.studentByCode(code) : null;
    const id = pemilik ? await siswa.sessionFor(pemilik) : null;
    // tidak ada ujian yang dibuka: kodenya dipakai untuk tugas rumahnya
    if (pemilik && !id && (await siswa.tugasRefleksi(pemilik)).length) return res.json({ game: 'refleksi' });
    const s = (await query<{ id: string; code: string; title: string; settings: Partial<SessionSettings> }>('SELECT id, code, title, settings FROM sessions WHERE ' + (pemilik ? 'id = $1' : 'code = $1'), [pemilik ? id : code])).rows[0];
    if (!s) return res.status(404).json({ error: pemilik ? `Halo ${pemilik.nama}! Gurumu belum membuka permainan. Tunggu sebentar, lalu coba lagi.` : 'Kode tidak ditemukan. Periksa lagi kodenya.' });
    const game = s.settings.game ?? 'eduverse';
    if (gameOffline(game)) return res.json({ game, judul: s.title });
    if (!gameTablet(game)) return res.json({ game });
    if (!pemilik && s.settings.kodeKelas) return res.status(403).json({ error: 'Kelas ini memakai kode pribadi. Ketik kode yang ada di kartumu.' });
    res.json({ game, kode: s.code, judul: s.title, ...(pemilik ? await ekspedisi.pesertaRuang(s.id, pemilik) : {}) });
  }));

  // Tugas Refleksi: ambil soal dengan kode di kartu, lalu kirim jawabannya setelah bermain tanpa internet
  const kodeSiswa = (v: unknown) => siswa.studentByCode(String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8));
  r.post('/public/refleksi/ambil', publicLimiter, wrap(async (req, res) => {
    const s = await kodeSiswa(req.body?.kode);
    if (s) return res.json(await refleksi.ambilTugas(s));
    const kode = String(req.body?.kode ?? '').toUpperCase().slice(0, 8);
    const tugas = (await query<{ title: string }>("SELECT title FROM sessions WHERE code = $1 AND settings->>'game' = 'refleksi'", [kode])).rows[0];
    res.status(404).json(tugas ? { judul: tugas.title, error: `Itu kode tugas "${tugas.title}". Sekarang ketik kode yang ada di kartumu.` } : { error: 'Kode tidak ditemukan. Ketik kode yang ada di kartumu.' });
  }));
  r.post('/public/refleksi/kirim', publicLimiter, wrap(async (req, res) => {
    const b = refleksi.kirimanTugasSchema.safeParse(req.body);
    if (!b.success) return res.status(400).json({ error: 'Kiriman tidak terbaca. Muat ulang halaman ini, lalu coba lagi.' });
    const s = await kodeSiswa(b.data.kode);
    if (!s) return res.status(404).json({ error: 'Kode kartumu sudah diganti gurumu. Minta kode yang baru, lalu masuk lagi. Jawabanmu masih tersimpan.' });
    try {
      const h = await refleksi.terimaTugas(s, b.data);
      registry.drop(b.data.tugas);
      res.json(h);
    } catch (e) {
      if (!(e instanceof refleksi.TugasTutup)) throw e;
      res.status(409).json({ error: e.message });
    }
  }));

  // ───────── Autentikasi guru ─────────
  r.post(
    '/auth/register',
    authLimiter,
    wrap(async (req, res) => {
      const b = z
        .object({ email: z.string().email().max(120), name: z.string().min(2).max(80), password: z.string().min(8).max(100), school: z.string().max(120).optional(), registrationCode: z.string().max(100).optional() })
        .safeParse(req.body);
      if (!b.success) return res.status(400).json({ error: 'Data pendaftaran tidak lengkap. Kata sandi minimal 8 karakter.' });
      const n = Number((await query<{ n: string }>('SELECT count(*)::text n FROM teachers')).rows[0]?.n ?? 0);
      if (n > 0) {
        if (!config.registrationCode) return res.status(403).json({ error: 'Pendaftaran guru baru ditutup. Hubungi admin sekolah.' });
        const a = Buffer.from(b.data.registrationCode ?? '');
        const e = Buffer.from(config.registrationCode);
        if (a.length !== e.length || !crypto.timingSafeEqual(a, e)) return res.status(403).json({ error: 'Kode pendaftaran guru salah.' });
      }
      const email = b.data.email.toLowerCase();
      const ins = await query<{ id: string }>('INSERT INTO teachers (email, name, school, password_hash, is_admin) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (email) DO NOTHING RETURNING id', [
        email,
        b.data.name,
        b.data.school ?? null,
        await hashPassword(b.data.password),
        n === 0, // guru pertama = admin sekolah
      ]);
      if (!ins.rows[0]) return res.status(409).json({ error: 'Email sudah terdaftar.' });
      const token = signTeacher({ sub: ins.rows[0].id, email, name: b.data.name });
      setAuthCookie(res, token);
      res.json({ ok: true, teacher: { id: ins.rows[0].id, email, name: b.data.name } });
    }),
  );

  r.post(
    '/auth/login',
    authLimiter,
    wrap(async (req, res) => {
      const b = z.object({ email: z.string().max(120), password: z.string().max(100) }).safeParse(req.body);
      if (!b.success) return res.status(400).json({ error: 'Isi username atau email, lalu kata sandi.' });
      const t = await query<{ id: string; email: string | null; username: string | null; name: string; password_hash: string; token_version: number }>('SELECT * FROM teachers WHERE email = $1 OR lower(username) = $1 LIMIT 1', [b.data.email.trim().toLowerCase()]);
      const row = t.rows[0];
      // bandingkan dengan hash palsu bila email tidak ada (waktu respons seragam)
      const ok = await verifyPassword(b.data.password, row?.password_hash ?? '$2a$11$0000000000000000000000000000000000000000000000000000.');
      if (!row || !ok) return res.status(401).json({ error: 'Username/email atau kata sandi salah.' });
      const email = row.email ?? row.username ?? '';
      const token = signTeacher({ sub: row.id, email, name: row.name, v: row.token_version });
      setAuthCookie(res, token);
      // token juga dikirim di body: Dashboard di domain lain (Vercel) memakainya sebagai header Authorization
      res.json({ ok: true, token, expiresInSec: 12 * 3600, teacher: { id: row.id, email, name: row.name } });
    }),
  );

  r.post('/auth/logout', (req, res) => {
    revokeToken(tokenFrom(req));
    res.clearCookie(COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  r.get('/auth/me', requireTeacher, wrap(async (_req, res) => {
    const t = teacherOf(res);
    const s = await getSchool();
    res.json({ teacher: { id: t.sub, email: t.email, name: t.name, admin: t.admin, classes: t.classes }, sekolah: s.name, batas: s.limits });
  }));

  r.post('/auth/password', requireTeacher, authLimiter, wrap(async (req, res) => {
    const t = teacherOf(res);
    const b = z.object({ lama: z.string().max(100), baru: z.string().min(8).max(100) }).safeParse(req.body);
    if (!b.success) return res.status(400).json({ error: 'Password baru minimal 8 karakter.' });
    const row = (await query<{ password_hash: string }>('SELECT password_hash FROM teachers WHERE id = $1', [t.sub])).rows[0]!;
    if (!(await verifyPassword(b.data.lama, row.password_hash))) return res.status(400).json({ error: 'Password lama tidak cocok.' });
    // perangkat lain yang masih masuk dengan sandi lama ikut keluar
    const v = (await query<{ token_version: number }>('UPDATE teachers SET password_hash = $2, token_version = token_version + 1 WHERE id = $1 RETURNING token_version', [t.sub, await hashPassword(b.data.baru)])).rows[0]!.token_version;
    lupakanAkun();
    const token = signTeacher({ sub: t.sub, email: t.email, name: t.name, v });
    setAuthCookie(res, token);
    res.json({ ok: true, token });
  }));

  // Semua endpoint di bawah ini wajib login guru
  r.use(requireTeacher, apiLimiter);

  /** Pemilik soal/ujian yang dituju: diri sendiri, atau guru lain (?pemilik=…) bila admin. */
  const ownerOf = (req: Request, res: Response): string => {
    const t = teacherOf(res);
    const o = String(req.query.pemilik ?? '');
    return t.admin && /^[0-9a-f-]{36}$/.test(o) ? o : t.sub;
  };
  const adminOnly = (_req: Request, res: Response, next: NextFunction) => (teacherOf(res).admin ? next() : void res.status(403).json({ error: 'Hanya admin yang dapat melakukan ini.' }));

  // ───────── Guru & pengaturan (admin) ─────────
  r.get('/guru', adminOnly, wrap(async (_req, res) => res.json({ items: await listTeachers() })));
  r.post('/guru', adminOnly, wrap(async (req, res) => {
    const b = z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().trim().min(2, 'Isi nama guru.').max(80),
        username: z.string().trim().min(3, 'Username minimal 3 huruf.').max(120).regex(/^\S+$/, 'Username tidak boleh memakai spasi.'),
        classes: z.array(z.string().trim().min(1).max(40)).max(30),
        password: z.string().min(8, 'Password minimal 8 karakter.').max(100).optional(),
      })
      .safeParse(req.body);
    if (!b.success) return res.status(400).json({ error: b.error.issues[0]?.message ?? 'Data guru belum lengkap.' });
    try {
      await saveTeacher(b.data);
    } catch (e) {
      if (!(e instanceof AccountError)) throw e;
      return res.status(400).json({ error: e.message });
    }
    res.json({ ok: true });
  }));
  r.post('/guru/hapus', adminOnly, wrap(async (req, res) => {
    const id = z.string().uuid().safeParse(req.body?.id);
    const admin = teacherOf(res).sub;
    if (!id.success || !(await deleteTeacher(id.data, admin))) return res.status(404).json({ error: 'Akun guru tidak ditemukan.' });
    for (const rt of registry.all()) if (rt.teacherId === id.data) rt.teacherId = admin;
    res.json({ ok: true });
  }));
  /** Pemakaian database online; batas paket gratis Supabase 500 MB (DB_BATAS_MB=0 bila tidak dibatasi). */
  r.get('/penyimpanan', adminOnly, wrap(async (_req, res) => {
    const p = (await query<{ total: string; soal: string; hasil: string; n: number; gambar: number }>(
      `SELECT pg_database_size(current_database())::text AS total, pg_total_relation_size('questions')::text AS soal,
              (pg_total_relation_size('answers') + pg_total_relation_size('session_roster') + pg_total_relation_size('sessions'))::text AS hasil,
              (SELECT count(*)::int FROM questions) AS n, (SELECT count(*)::int FROM questions WHERE image IS NOT NULL) AS gambar`,
    )).rows[0]!;
    res.json({ total: Number(p.total), soal: Number(p.soal), hasil: Number(p.hasil), jumlahSoal: p.n, bergambar: p.gambar, batas: config.dbBatasMb * 1024 * 1024 });
  }));
  r.put('/pengaturan', adminOnly, wrap(async (req, res) => {
    const n = z.coerce.number().min(1).max(100);
    const b = z.object({ sekolah: z.string().trim().min(2).max(100), batas: z.object({ istimewa: n, baik: n, memadai: n }) }).safeParse(req.body);
    if (!b.success) return res.status(400).json({ error: 'Isi nama sekolah dan ketiga batas capaian (1–100).' });
    const { istimewa, baik, memadai } = b.data.batas;
    if (!(istimewa > baik && baik > memadai)) return res.status(400).json({ error: 'Batas capaian harus menurun: Sangat Baik, Baik, lalu Cukup.' });
    await saveSchool(b.data.sekolah, b.data.batas);
    res.json({ ok: true });
  }));

  // ───────── Arsip nilai ─────────
  r.get('/arsip', wrap(async (_req, res) => res.json(await arsip(teacherOf(res)))));
  r.get('/arsip.xlsx', wrap(async (req, res) => {
    const kelas = String(req.query.kelas ?? '').slice(0, 40);
    const buf = await arsipXlsx(await arsip(teacherOf(res)), kelas);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(`Arsip Nilai ${kelas || 'Semua Kelas'}.xlsx`)}"`);
    res.send(buf);
  }));

  // ───────── Sesi ─────────
  r.get(
    '/sessions',
    wrap(async (_req, res) => {
      const t = teacherOf(res);
      const s = await query(
        `SELECT s.id, s.code, s.title, s.class_name, s.status, s.created_at, s.started_at, s.ended_at, s.subject,
                (s.settings->>'durationMinutes')::int AS duration, s.settings->>'kodeKelas' AS kode_kelas,
                COALESCE(s.settings->>'game', 'eduverse') AS game, s.settings->>'mode' AS mode, s.settings->>'tenggat' AS tenggat,
                CASE WHEN s.settings->>'questionMode' = 'misi' THEN cardinality(s.question_ids) END AS soal,
                CASE WHEN s.teacher_id <> $2 THEN t.name END AS pemilik,
                (SELECT count(*) FROM session_roster r WHERE r.session_id = s.id AND NOT r.kicked)::int AS peserta,
                (SELECT count(*) FROM session_roster r WHERE r.session_id = s.id AND r.claimed_at IS NOT NULL AND NOT r.kicked)::int AS students,
                (SELECT count(*) FROM answers a WHERE a.session_id = s.id)::int AS answers
           FROM sessions s JOIN teachers t ON t.id = s.teacher_id WHERE ($1::boolean OR s.teacher_id = $2) ORDER BY s.created_at DESC LIMIT 200`,
        [t.admin, t.sub],
      );
      res.json({ items: s.rows });
    }),
  );

  r.post(
    '/sessions',
    wrap(async (req, res) => {
      const t = teacherOf(res);
      const b = z
        .object({
          title: z.string().min(2).max(100),
          className: z.string().min(1).max(40).optional(),
          /** Kelas peserta (dari menu Peserta). Daftar kosong = semua kelas. */
          kelas: z.array(z.string().trim().min(1).max(40)).max(60).optional(),
          settings: settingsSchema.default({}),
          questionIds: z.array(z.string().uuid()).max(5000).optional(),
          roster: z.array(z.object({ absen: z.number().int().min(1).max(99), nama: z.string().min(1).max(20) })).max(99).optional(),
          /** false → sesi ini memakai kode kelas walau kelasnya punya kode pribadi. */
          kodePribadi: z.boolean().default(true),
        })
        .safeParse(req.body);
      if (!b.success) {
        const salah = b.error.issues.map((i) => i.path.join('.'));
        const error = salah.includes('settings.durationMinutes') ? 'Waktu ujian harus 1 sampai 120 menit.' : salah.includes('title') ? 'Nama ujian harus 2 sampai 100 huruf.' : `Data ujian belum benar: ${salah.slice(0, 3).join(', ')}.`;
        return res.status(400).json({ error, detail: b.error.issues.slice(0, 5) });
      }
      if (!b.data.kelas && !b.data.className) return res.status(400).json({ error: 'Pilih kelas peserta.' });
      const owner = ownerOf(req, res); // ujian mengikuti pemilik soalnya
      const settings: SessionSettings = { ...DEFAULT_SETTINGS, ...b.data.settings };
      settings.worlds = settings.worlds.filter((w) => ACTIVE_WORLDS.has(w));
      if (!settings.worlds.length) settings.worlds = ['kota'];
      let questionIds = b.data.questionIds?.length ? b.data.questionIds : null;
      let dilewati = 0;
      if (gameOffline(settings.game) && !b.data.kelas) return res.status(400).json({ error: 'Pilih kelas peserta. Siswa mengambil tugas dengan kode di kartunya.' });
      if (gameTablet(settings.game) || gameOffline(settings.game)) {
        settings.questionMode = 'misi';
        // nilai Djawas Racing murni jumlah benar ÷ jumlah soal: satu kesempatan, benar atau salah
        if (settings.game === 'racing') Object.assign(settings, { cup: settings.cup ?? 'nature', secondChance: false, penilaian: 'penuh' });
        // Djawas City Explorer selalu individu dan satu kesempatan; jawaban salah tetap mendapat separuh bobot
        if (settings.game === 'city') Object.assign(settings, { mode: 'individu', zona: settings.zona ?? 'kota', bebas: settings.bebas ?? true, secondChance: false, penilaian: 'penuh' });
        // yang dinilai jawaban pertama; soal yang salah boleh diulang untuk belajar
        if (gameOffline(settings.game)) Object.assign(settings, { mode: 'individu', secondChance: false, tenggat: settings.tenggat ?? null, refleksi: {} });
        const asal = questionIds?.length ?? 0;
        questionIds = await ekspedisi.soalCocok(owner, questionIds ?? []);
        dilewati = asal - questionIds.length;
        if (!questionIds.length) return res.status(400).json({ error: `${GAME_NAMA[settings.game]} memakai soal pilihan ganda, PG kompleks, dan Benar/Salah. Paket ini hanya berisi isian atau menjodohkan.` });
      }
      const pool = poolOf(settings, questionIds);
      if (settings.randomCount && !questionIds) {
        questionIds = await repo.randomIds(owner, pool, settings.randomCount);
        pool.ids = questionIds;
      }
      const count = (await repo.poolCount(owner, pool)).total;
      if (!count)
        return res.status(400).json({ error: `Bank soal untuk pilihan ini kosong. Tambahkan/impor soal Anda di Bank Soal atau ubah mapel, kelas, atau tingkat kesulitan.` });
      if (settings.questionMode === 'misi') {
        if (count > MISI_MAX) return res.status(400).json({ error: `Mode Misi memuat paling banyak ${MISI_MAX} soal per sesi (sekarang ${count}). Pilih satu paket soal atau "Acak sejumlah soal".` });
        // kunci daftar soalnya: soal yang ditambah ke bank nanti tidak mengubah misi sesi ini
        questionIds = (await repo.missionQuestions(owner, pool, settings.worlds)).map((q) => q.id);
        if (!questionIds.length) return res.status(400).json({ error: 'Tidak ada soal untuk dunia yang dipilih. Ubah pilihan dunia atau soalnya.' });
      }
      // Siswa di menu Peserta masuk dengan kode pribadinya; daftarnya dipakai langsung
      const keys = b.data.kelas ? b.data.kelas.map(siswa.classKey) : b.data.kodePribadi && !b.data.roster?.length ? [siswa.classKey(b.data.className!)] : null;
      const peserta = keys ? await siswa.listStudents(t, keys.length ? keys : undefined) : [];
      if (b.data.kelas && !peserta.length) return res.status(400).json({ error: 'Kelas yang dipilih belum punya siswa. Isi dulu di menu Peserta.' });
      if (peserta.length > 99) return res.status(400).json({ error: `Satu permainan memuat paling banyak 99 siswa (dipilih ${peserta.length}). Pilih kelas lebih sedikit, lalu buat ujian terpisah untuk kelas lainnya.` });
      const namaKelas = [...new Set(peserta.map((x) => x.className))];
      const className = (b.data.className ?? namaKelas.join(', ')).slice(0, 40);
      settings.kelas = [...new Set(peserta.map((x) => x.classKey))];
      settings.kodeKelas = settings.kelas[0] ?? null;
      const info = (await query<{ subject: string; points: number }>('SELECT subject, sum(points)::int AS points FROM questions WHERE id = ANY($1::uuid[]) GROUP BY 1 ORDER BY count(*) DESC, 1', [questionIds ?? []])).rows;
      const subject = info[0]?.subject ?? (settings.subjects.length === 1 ? settings.subjects[0]! : '');
      const totalPoints = settings.questionMode === 'misi' ? info.reduce((a, x) => a + x.points, 0) : null;
      let id: string | null = null;
      let code = '';
      for (let i = 0; i < 8 && !id; i++) {
        code = newCode();
        if (await siswa.studentByCode(code)) continue;
        const ins = await query<{ id: string }>(
          'INSERT INTO sessions (teacher_id, code, title, class_name, settings, question_ids, subject, total_points) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (code) DO NOTHING RETURNING id',
          [owner, code, b.data.title, className, JSON.stringify(settings), questionIds, subject, totalPoints],
        );
        id = ins.rows[0]?.id ?? null;
      }
      if (!id) return res.status(500).json({ error: 'Gagal membuat kode kelas unik.' });
      // satu kelas: nomor di permainan = nomor absen; beberapa kelas: diberi nomor urut
      const urut = new Set(peserta.map((x) => x.absen)).size !== peserta.length;
      const roster = peserta.length
        ? peserta.map((x, i) => ({ absen: urut ? i + 1 : x.absen, nama: siswa.gameName(x.nama), student_id: x.id, full_name: x.nama, class_name: x.className }))
        : (b.data.roster ?? []).filter((x, i, l) => l.findIndex((y) => y.absen === x.absen) === i).map((x) => ({ absen: x.absen, nama: x.nama.trim() }));
      if (roster.length)
        await query(
          `INSERT INTO session_roster (session_id, absen, nickname, preset, approved, student_id, full_name, class_name)
           SELECT $1, absen, nama, true, true, student_id, full_name, class_name FROM jsonb_to_recordset($2::jsonb) AS x(absen int, nama text, student_id uuid, full_name text, class_name text)`,
          [id, JSON.stringify(roster)],
        );
      if (gameOffline(settings.game)) await query("UPDATE sessions SET status = 'berjalan', started_at = now() WHERE id = $1", [id]); // langsung bisa diambil siswa
      res.json({ id, code, link: `${config.publicUrl}/?kode=${code}`, questionCount: settings.questionMode === 'misi' ? questionIds!.length : count, dilewati });
    }),
  );

  // ───────── Siswa & kode pribadi ─────────
  r.get('/siswa', wrap(async (_req, res) => {
    const list = await siswa.listStudents(teacherOf(res));
    res.json({ items: list.map(({ teacherId: _t, ...x }) => x) });
  }));
  const simpanSiswa = async (res: Response, list: siswa.StudentInput[]) => {
    try {
      const out = await siswa.saveStudents(teacherOf(res), list);
      res.json({ ok: true, saved: list.length, ...out });
    } catch (e) {
      if (!(e instanceof siswa.StudentError)) throw e;
      res.status(400).json({ error: e.message });
    }
  };
  // Tambah/ubah satu siswa, atau impor sebanyak apa pun dari Excel/e-Rapor
  r.post('/siswa/impor', wrap(async (req, res) => {
    const b = z
      .object({ baris: z.array(z.object({ id: z.string().uuid().optional(), nama: z.string().max(120), kelas: z.string().max(40).default(''), nisn: z.string().max(40).default(''), absen: z.number().int().min(1).max(99).optional() })).min(1).max(2000) })
      .safeParse(req.body);
    if (!b.success) return res.status(400).json({ error: 'Data siswa tidak terbaca (paling banyak 2000 siswa, nomor absen 1–99).' });
    await simpanSiswa(res, b.data.baris);
  }));
  r.post('/siswa', wrap(async (req, res) => {
    const b = z.object({ className: z.string().trim().min(1).max(40), siswa: z.array(z.object({ absen: z.number().int().min(1).max(99), nama: z.string().max(120) })).min(1).max(99) }).safeParse(req.body);
    if (!b.success) return res.status(400).json({ error: 'Isi nama kelas dan minimal satu siswa (nomor absen 1–99 dan nama).' });
    const dobel = b.data.siswa.find((s, i, l) => l.findIndex((x) => x.absen === s.absen) !== i);
    if (dobel) return res.status(400).json({ error: `Nomor absen ${dobel.absen} tertulis dua kali.` });
    // nomor absen yang sudah ada berganti nama; kodenya tetap
    const have = new Map((await siswa.listStudents(teacherOf(res), [siswa.classKey(b.data.className)])).map((x) => [x.absen, x.id]));
    await simpanSiswa(res, b.data.siswa.map((x) => ({ id: have.get(x.absen), nama: x.nama, absen: x.absen, kelas: b.data.className })));
  }));
  r.post('/siswa/hapus', wrap(async (req, res) => {
    const b = z.object({ ids: z.array(z.string().uuid()).min(1).max(5000) }).safeParse(req.body);
    if (!b.success) return res.status(400).json({ error: 'Pilih siswa yang akan dihapus.' });
    res.json({ deleted: await siswa.deleteStudents(teacherOf(res), b.data.ids) });
  }));
  r.post('/siswa/:id/kode', wrap(async (req, res) => {
    const id = z.string().uuid().safeParse(req.params.id);
    const code = id.success ? await siswa.renewCode(teacherOf(res), id.data) : null;
    if (!code) return res.status(404).json({ error: 'Siswa tidak ditemukan.' });
    res.json({ code });
  }));

  async function ownedRuntime(req: Request, res: Response) {
    const id = String(req.params.id);
    if (!/^[0-9a-f-]{36}$/.test(id)) {
      res.status(404).json({ error: 'Sesi tidak ditemukan.' });
      return null;
    }
    const rt = await registry.load(id);
    if (!rt || !canManage(teacherOf(res), rt.teacherId)) {
      res.status(404).json({ error: 'Sesi tidak ditemukan.' });
      return null;
    }
    return rt;
  }

  r.get(
    '/sessions/:id',
    wrap(async (req, res) => {
      const rt = await ownedRuntime(req, res);
      if (!rt) return;
      res.json({ id: rt.id, code: rt.code, title: rt.title, className: rt.className, settings: rt.settings, questionIds: rt.questionIds, link: `${config.publicUrl}/?kode=${rt.code}`, live: rt.liveData() });
    }),
  );

  r.patch(
    '/sessions/:id',
    wrap(async (req, res) => {
      const rt = await ownedRuntime(req, res);
      if (!rt) return;
      const b = z.object({ title: z.string().min(2).max(100).optional(), className: z.string().min(1).max(40).optional(), settings: settingsSchema.optional() }).safeParse(req.body);
      if (!b.success) return res.status(400).json({ error: 'Pengaturan tidak valid.' });
      if (gameOffline(rt.settings.game)) return res.status(409).json({ error: 'Tugas refleksi diatur dari halaman hasilnya.' });
      if (rt.status !== 'menunggu' && b.data.settings && Object.keys(b.data.settings).some((k) => !['showLeaderboard', 'secondChance', 'allowRepeat', 'allowGifts', 'allowTrades', 'tampilNilai', 'kunciKeluar'].includes(k)))
        return res.status(409).json({ error: 'Sebagian pengaturan hanya bisa diubah sebelum permainan dimulai.' });
      const settings = { ...rt.settings, ...(b.data.settings ?? {}) };
      settings.worlds = settings.worlds.filter((w) => ACTIVE_WORLDS.has(w));
      if (!settings.worlds.length) settings.worlds = ['kota'];
      await query('UPDATE sessions SET settings = $2, title = COALESCE($3, title), class_name = COALESCE($4, class_name) WHERE id = $1', [rt.id, JSON.stringify(settings), b.data.title ?? null, b.data.className ?? null]);
      await rt.updateSettings(settings, b.data.title, b.data.className);
      res.json({ ok: true, settings });
    }),
  );

  // Riwayat hadiah & tukar barang (pemberi, penerima, barang, jumlah, waktu, status)
  r.get(
    '/sessions/:id/offers',
    wrap(async (req, res) => {
      const rt = await ownedRuntime(req, res);
      if (!rt) return;
      res.json({ offers: await rt.offerHistory() });
    }),
  );

  r.delete(
    '/sessions/:id',
    wrap(async (req, res) => {
      const rt = await ownedRuntime(req, res);
      if (!rt) return;
      if (rt.status === 'berjalan' || rt.status === 'jeda' || rt.status === 'hitung') return res.status(409).json({ error: 'Akhiri permainan sebelum menghapus sesi.' });
      if (rt.players.size) rt.notifyAll('Sesi ditutup guru.');
      await query('DELETE FROM sessions WHERE id = $1', [rt.id]);
      registry.drop(rt.id);
      res.json({ ok: true });
    }),
  );

  for (const action of ['start', 'pause', 'resume', 'end', 'reopen', 'podium', 'extend'] as const) {
    r.post(
      `/sessions/:id/${action}`,
      wrap(async (req, res) => {
        const rt = await ownedRuntime(req, res);
        if (!rt) return;
        if (gameOffline(rt.settings.game)) return res.status(409).json({ error: 'Tugas refleksi dibuka dan ditutup dari halaman hasilnya.' });
        if (gameTablet(rt.settings.game)) return res.status(409).json({ error: `Permainan ${GAME_NAMA[rt.settings.game]} dikendalikan dari halaman Pantau di tablet guru.` });
        const err =
          action === 'start'
            ? await rt.start()
            : action === 'pause'
              ? await rt.pause()
              : action === 'resume'
                ? await rt.resume()
                : action === 'end'
                  ? await rt.end()
                  : action === 'reopen'
                    ? await rt.reopen(Number((req.body as { minutes?: number })?.minutes ?? 10))
                  : action === 'podium'
                    ? await rt.showPodium((req.body as { laguGuru?: unknown })?.laguGuru === true)
                    : await rt.extend(Number((req.body as { minutes?: number })?.minutes ?? 5));
        if (err) return res.status(409).json({ error: err });
        res.json({ ok: true, live: rt.liveData() });
      }),
    );
  }

  for (const action of ['approve', 'reject', 'reset', 'restart', 'kick', 'unlock'] as const) {
    r.post(
      `/sessions/:id/roster/:absen/${action}`,
      wrap(async (req, res) => {
        const rt = await ownedRuntime(req, res);
        if (!rt) return;
        const absen = Number(req.params.absen);
        const ok =
          action === 'approve' ? await rt.approve(absen, true) : action === 'reject' ? await rt.approve(absen, false) : action === 'reset' ? await rt.resetClaim(absen) : action === 'restart' ? await rt.restart(absen) : action === 'unlock' ? await rt.unlock(absen) : await rt.kick(absen);
        if (!ok) return res.status(404).json({ error: 'Siswa tidak ditemukan.' });
        res.json({ ok: true });
      }),
    );
  }

  // ───────── Ekspedisi Pulau & Jelajah Tata Surya: tablet guru mengambil soal & daftar siswa, lalu mengirim jawabannya ─────────
  r.get('/sessions/:id/ekspedisi', wrap(async (req, res) => {
    const rt = await ownedRuntime(req, res);
    if (!rt) return;
    if (!gameTablet(rt.settings.game)) return res.status(409).json({ error: 'Ujian ini dimainkan di EDUVERSE.' });
    res.json(await ekspedisi.dataRuang(rt.id));
  }));
  r.post('/sessions/:id/ekspedisi', wrap(async (req, res) => {
    const rt = await ownedRuntime(req, res);
    if (!rt) return;
    if (!gameTablet(rt.settings.game)) return res.status(409).json({ error: 'Ujian ini dimainkan di EDUVERSE.' });
    const b = ekspedisi.kirimanSchema.safeParse(req.body);
    if (!b.success) return res.status(400).json({ error: 'Data permainan tidak terbaca.' });
    const ok = await ekspedisi.simpanHasil(rt.id, b.data);
    registry.drop(rt.id);
    if (!ok) return res.status(409).json({ error: 'Hasil yang tersimpan lebih lengkap daripada kiriman ini, jadi tidak ditimpa.' });
    res.json({ ok: true });
  }));

  r.post('/sessions/:id/refleksi', wrap(async (req, res) => {
    const rt = await ownedRuntime(req, res);
    if (!rt) return;
    if (!gameOffline(rt.settings.game)) return res.status(409).json({ error: 'Ini bukan tugas refleksi.' });
    const b = z.object({ tutup: z.boolean().optional(), tenggat: z.string().datetime().nullable().optional() }).safeParse(req.body);
    if (!b.success) return res.status(400).json({ error: 'Batas waktu belum benar.' });
    await refleksi.aturTugas(rt.id, b.data);
    registry.drop(rt.id);
    res.json({ ok: true });
  }));

  // Halaman Hasil: nilai 0–100, capaian, analisis soal, dan lembar jawaban
  r.get('/sessions/:id/hasil', wrap(async (req, res) => {
    const id = String(req.params.id);
    if (!/^[0-9a-f-]{36}$/.test(id)) return res.status(404).json({ error: 'Sesi tidak ditemukan.' });
    // kepemilikan dan isinya dibaca serentak (tanpa menyalakan ruang permainannya); hasil baru dikirim setelah pemiliknya cocok
    const [s, d] = await Promise.all([query<{ teacher_id: string }>('SELECT teacher_id FROM sessions WHERE id = $1', [id]), hasilUjian(id).catch((e: unknown) => ({ galat: e }))]);
    if (!s.rows[0] || !canManage(teacherOf(res), s.rows[0].teacher_id)) return res.status(404).json({ error: 'Sesi tidak ditemukan.' });
    if ('galat' in d) throw d.galat;
    res.json(d);
  }));
  r.post('/sessions/:id/sinkron', wrap(async (req, res) => {
    const rt = await ownedRuntime(req, res);
    if (!rt) return;
    if (rt.status !== 'selesai') return res.status(409).json({ error: 'Akhiri permainan dulu, baru perbarui kunci dan bobotnya.' });
    if (rt.settings.questionMode !== 'misi') return res.status(409).json({ error: 'Hanya ujian mode Misi yang nilainya bisa dihitung ulang.' });
    const out = await hitungUlang(rt.id);
    rt.applyScores(out.rows);
    res.json({ updated: out.updated, skipped: out.skipped });
  }));

  r.get(
    '/sessions/:id/results',
    wrap(async (req, res) => {
      const rt = await ownedRuntime(req, res);
      if (!rt) return;
      const { info, rows, answers } = await sessionResults(rt.id);
      const perSubject = new Map<string, { benar: number; total: number }>();
      for (const a of answers) {
        const k = a.subject ?? '-';
        const v = perSubject.get(k) ?? { benar: 0, total: 0 };
        v.total++;
        if (a.correct) v.benar++;
        perSubject.set(k, v);
      }
      const perWorld: Record<string, number> = {};
      for (const a of answers) perWorld[a.world ?? '-'] = (perWorld[a.world ?? '-'] ?? 0) + 1;
      res.json({ info, rows, answerCount: answers.length, perSubject: Object.fromEntries(perSubject), perWorld, recent: answers.slice(-50).reverse() });
    }),
  );

  r.get(
    '/sessions/:id/export.xlsx',
    wrap(async (req, res) => {
      const rt = await ownedRuntime(req, res);
      if (!rt) return;
      const buf = await resultsXlsx(rt.id);
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="Djawas-EduPlay-${rt.code}.xlsx"`);
      res.send(buf);
    }),
  );

  r.get(
    '/sessions/:id/export.csv',
    wrap(async (req, res) => {
      const rt = await ownedRuntime(req, res);
      if (!rt) return;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="Djawas-EduPlay-${rt.code}.csv"`);
      res.send(Buffer.from(await resultsCsv(rt.id)));
    }),
  );

  r.get(
    '/sessions/:id/export.pdf',
    wrap(async (req, res) => {
      const rt = await ownedRuntime(req, res);
      if (!rt) return;
      const q = z.object({ kelas: z.string().max(40).optional(), guru: z.string().trim().max(60).optional(), kertas: z.enum(['A4', 'F4']).optional(), capaian: z.enum(['0', '1']).optional() }).safeParse(req.query);
      if (!q.success) return res.status(400).json({ error: 'Pilihan PDF tidak valid.' });
      const buf = await resultsPdf(rt.id, { ...q.data, capaian: q.data.capaian !== '0' });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="Djawas-EduPlay-${rt.code}.pdf"`);
      res.send(buf);
    }),
  );

  // ───────── Bank soal ─────────
  r.get(
    '/questions',
    wrap(async (req, res) => {
      const q = req.query as Record<string, string | undefined>;
      res.json(
        await repo.listQuestions(ownerOf(req, res), {
          search: q.search?.slice(0, 100),
          subject: q.subject,
          grade: q.grade ? Number(q.grade) : undefined,
          type: q.type,
          difficulty: q.difficulty,
          topic: q.topic === undefined ? undefined : String(q.topic).slice(0, 200),
          oldestFirst: q.urut === 'lama',
          page: q.page ? Number(q.page) : 1,
          pageSize: q.pageSize ? Number(q.pageSize) : 25,
        }),
      );
    }),
  );

  r.get(
    '/questions/stats',
    wrap(async (req, res) => {
      const t = { sub: ownerOf(req, res) };
      const s = await query<{ subject: string; grade: number; n: number }>('SELECT subject, grade, count(*)::int n FROM questions WHERE teacher_id = $1 GROUP BY 1,2 ORDER BY 1,2', [t.sub]);
      const b = await query('SELECT id, filename, question_count, created_at FROM import_batches WHERE teacher_id = $1 ORDER BY created_at DESC LIMIT 20', [t.sub]);
      res.json({ total: s.rows.reduce((a, x) => a + x.n, 0), bySubject: s.rows, subjects: SUBJECTS, imports: b.rows });
    }),
  );

  // Paket soal (seperti di aplikasi CBT): soal dikelompokkan menurut mapel + kelas + judul
  const keySchemaPaket = z.object({ subject: z.string().max(100), grade: z.number().int(), topic: z.string().max(200) });
  const newPaket = z.object({ subject: z.enum(SUBJECTS as unknown as [string, ...string[]]), grade: z.number().int().min(1).max(6), topic: z.string().trim().min(1).max(200) });
  const durasi = z.number().int().min(3).max(120);
  const salahPaket = { error: 'Isi judul, mata pelajaran, kelas, dan waktu paket (3–120 menit).' };
  r.get('/questions/paket', wrap(async (req, res) => {
    const t = teacherOf(res);
    const items = await repo.listPaket(t.admin && !req.query.pemilik ? null : ownerOf(req, res));
    res.json({ items: items.map(({ owner, ownerName, ...p }) => (owner === t.sub ? p : { ...p, owner, ownerName })) });
  }));
  r.post('/questions/paket', wrap(async (req, res) => {
    const b = newPaket.extend({ duration: durasi.default(20) }).safeParse(req.body);
    if (!b.success) return res.status(400).json(salahPaket);
    if (!(await repo.createPaket(ownerOf(req, res), b.data, b.data.duration))) return res.status(409).json({ error: 'Paket dengan judul, mata pelajaran, dan kelas itu sudah ada.' });
    res.json({ ok: true });
  }));
  r.put('/questions/paket', wrap(async (req, res) => {
    const b = z.object({ from: keySchemaPaket, to: newPaket, duration: durasi.optional() }).safeParse(req.body);
    if (!b.success) return res.status(400).json(salahPaket);
    res.json({ updated: await repo.renamePaket(ownerOf(req, res), b.data.from, b.data.to, b.data.duration) });
  }));
  r.post('/questions/paket/salin', wrap(async (req, res) => {
    const b = keySchemaPaket.safeParse(req.body);
    if (!b.success) return res.status(400).json({ error: 'Paket tidak ditemukan.' });
    res.json({ paket: await repo.copyPaket(ownerOf(req, res), b.data, teacherOf(res).sub) });
  }));
  const hapusSoal = async (res: Response, hapus: () => Promise<number>) => {
    try {
      res.json({ deleted: await hapus() });
    } catch (e) {
      if (!(e instanceof repo.SoalDipakai)) throw e;
      res.status(409).json({ error: e.message });
    }
  };
  r.post('/questions/paket/hapus', wrap(async (req, res) => {
    const b = keySchemaPaket.safeParse(req.body);
    if (!b.success) return res.status(400).json({ error: 'Paket tidak ditemukan.' });
    await hapusSoal(res, () => repo.deletePaket(ownerOf(req, res), b.data));
  }));
  r.post('/questions/bobot', wrap(async (req, res) => {
    const b = z.object({ poin: z.record(z.string().uuid(), z.number().int().min(1).max(1000)) }).safeParse(req.body);
    if (!b.success) return res.status(400).json({ error: 'Bobot setiap soal antara 1 dan 1000.' });
    res.json({ updated: await repo.setPoints(ownerOf(req, res), b.data.poin) });
  }));
  r.post('/questions/geser', wrap(async (req, res) => {
    const b = z.object({ id: z.string().uuid(), arah: z.enum(['naik', 'turun']) }).safeParse(req.body);
    if (!b.success) return res.status(400).json({ error: 'Soal tidak ditemukan.' });
    res.json({ moved: await repo.moveQuestion(ownerOf(req, res), b.data.id, b.data.arah === 'naik') });
  }));

  r.post(
    '/questions',
    wrap(async (req, res) => {
      const b = questionSchema.safeParse(req.body);
      if (!b.success) return res.status(400).json({ errors: ['Format soal tidak valid.'] });
      const out = await repo.createQuestion(ownerOf(req, res), b.data);
      if (out.errors.length) return res.status(400).json({ errors: out.errors });
      res.json({ id: out.id });
    }),
  );

  r.put(
    '/questions/:id',
    wrap(async (req, res) => {
      const b = questionSchema.safeParse(req.body);
      const id = String(req.params.id);
      if (!b.success || !/^[0-9a-f-]{36}$/.test(id)) return res.status(400).json({ errors: ['Format soal tidak valid.'] });
      const errors = await repo.updateQuestion(ownerOf(req, res), id, b.data);
      if (errors.length) return res.status(400).json({ errors });
      res.json({ ok: true });
    }),
  );

  r.post(
    '/questions/delete',
    wrap(async (req, res) => {
      const b = z.object({ ids: z.array(z.string().uuid()).min(1).max(500) }).safeParse(req.body);
      if (!b.success) return res.status(400).json({ error: 'Pilih soal yang akan dihapus.' });
      await hapusSoal(res, () => repo.deleteQuestions(ownerOf(req, res), b.data.ids));
    }),
  );

  // Pratinjau jumlah soal yang cocok dengan pengaturan sesi (mapel, kelas, kesulitan, soal terpilih)
  r.post(
    '/questions/pool-count',
    wrap(async (req, res) => {
      const b = z.object({ settings: settingsSchema.default({}), questionIds: z.array(z.string().uuid()).max(10000).optional() }).safeParse(req.body);
      if (!b.success) return res.status(400).json({ error: 'Pengaturan tidak valid.' });
      res.json(await repo.poolCount(ownerOf(req, res), poolOf(b.data.settings, b.data.questionIds)));
    }),
  );

  r.get(
    '/questions/template.xlsx',
    wrap(async (_req, res) => {
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename="template-soal-eduverse.xlsx"');
      res.send(await templateXlsx());
    }),
  );

  for (const kind of ['xlsx', 'csv', 'json'] as const) {
    r.get(
      `/questions/template-misi.${kind}`,
      wrap(async (_req, res) => {
        const t = await simpleTemplate(kind);
        res.setHeader('Content-Type', t.type);
        res.setHeader('Content-Disposition', `attachment; filename="template-soal-misi.${kind}"`);
        res.send(t.body);
      }),
    );
  }

  // ───────── Buat soal dengan AI ─────────
  const lukis = config.cfAccountId && config.cfAiToken ? pelukis(config.cfAccountId, config.cfAiToken) : null;
  r.get('/questions/gambar-ai', (_req, res) => res.json({ aktif: !!lukis }));
  r.post(
    '/questions/gambar-ai',
    rateLimit({ windowMs: 60_000, limit: 40, standardHeaders: true, legacyHeaders: false, message: { error: 'Terlalu banyak gambar sekaligus. Tunggu sebentar.' } }),
    wrap(async (req, res) => {
      if (!lukis) return res.status(503).json({ error: 'Ilustrasi otomatis belum diaktifkan di server ini.' });
      const b = z.object({ isi: z.string().trim().min(1).max(600), inggris: z.string().trim().max(900).default('') }).safeParse(req.body);
      if (!b.success) return res.status(400).json({ error: 'Tulis dahulu gambar apa yang diinginkan.' });
      try {
        res.json({ gambar: await lukis(b.data.isi, b.data.inggris) });
      } catch (e) {
        if (!(e instanceof GambarGagal)) throw e;
        res.status(e.status).json({ error: e.message });
      }
    }),
  );
  /** Perintah AI yang sama sebagai berkas Word, untuk dilampirkan ke AI. */
  r.get(
    '/questions/template-ai.docx',
    wrap(async (req, res) => {
      const ya = z.enum(['0', '1']).default('0').transform((x) => x === '1');
      const q = z
        .object({ mode: z.enum(['baru', 'berkas']), output: z.enum(['tempel', 'word']), subject: z.string().max(60), grade: z.coerce.number().int().min(1).max(6), topic: z.string().max(300).default(''), count: z.coerce.number().int().min(1).max(50).default(20), level: z.string().max(60).default(''), mixed: ya, images: ya })
        .safeParse(req.query);
      if (!q.success) return res.status(400).json({ error: 'Isian perintah AI belum lengkap.' });
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', 'attachment; filename="template-soal-ai.docx"');
      res.send(await templateAiDocx({ ...q.data, illustrations: !!lukis }));
    }),
  );

  r.get(
    '/questions/template.docx',
    wrap(async (_req, res) => {
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', 'attachment; filename="template-soal-eduverse.docx"');
      res.send(await templateDocx());
    }),
  );

  r.get(
    '/questions/:id',
    wrap(async (req, res) => {
      const id = String(req.params.id);
      if (!/^[0-9a-f-]{36}$/.test(id)) return res.status(404).json({ error: 'Soal tidak ditemukan.' });
      const q = await repo.getQuestion(ownerOf(req, res), id);
      if (!q) return res.status(404).json({ error: 'Soal tidak ditemukan.' });
      res.json(q);
    }),
  );

  r.post(
    '/questions/import/preview',
    (req, res, next) =>
      upload.array('file', 3)(req, res, (err: unknown) => {
        if (err) return res.status(400).json({ error: 'File terlalu besar (maks 25 MB), lebih dari 3 file, atau tidak valid.' });
        next();
      }),
    wrap(async (req, res) => {
      const files = ((req.files ?? []) as Express.Multer.File[]).map((f) => ({ name: Buffer.from(f.originalname, 'latin1').toString('utf8'), buffer: f.buffer }));
      // bawaan untuk soal yang tidak menyebut mapel/kelas sendiri (berkas CBT memang tidak menyebutkannya)
      const b = z
        .object({
          text: z.string().max(3_000_000).default(''),
          subject: z.string().max(60).default(''),
          grade: z.coerce.number().int().min(1).max(6).default(5),
          topic: z.string().max(200).default(''),
          difficulty: z.enum(['mudah', 'sedang', 'sulit']).default('sedang'),
        })
        .safeParse(req.body ?? {});
      if (!b.success) return res.status(400).json({ error: 'Isian impor tidak valid.' });
      if (!files.length && !b.data.text.trim()) return res.status(400).json({ error: 'Unggah berkas Excel, Word, CSV, atau JSON, atau tempel teks soalnya.' });
      let out: ImportResult;
      try {
        out = await importSources(files, b.data.text, { ...b.data, subject: normSubject(b.data.subject) });
      } catch (e) {
        if (!(e instanceof ImportError)) console.error('[impor]', (e as Error).message);
        return res.status(400).json({ error: e instanceof ImportError ? e.message : 'File tidak dapat dibaca. Simpan ulang sebagai .docx atau .xlsx lalu coba lagi.' });
      }
      const { rows } = out;
      const fps = rows.map((x) => x.fingerprint).filter((x): x is string => !!x);
      const have = await repo.existingFingerprints(ownerOf(req, res), fps);
      const inFile = new Set<string>();
      for (const row of rows) {
        if (!row.fingerprint) continue;
        row.duplicate = have.has(row.fingerprint) || inFile.has(row.fingerprint);
        inFile.add(row.fingerprint);
      }
      res.json({
        filename: (files.map((f) => f.name).join(' + ') || 'Teks tempelan').replace(/[^\w.\- ]/g, '_').slice(0, 120),
        total: rows.length,
        valid: rows.filter((x) => !x.errors.length).length,
        duplicates: rows.filter((x) => x.duplicate).length,
        rows,
        images: out.images,
        notes: out.notes,
      });
    }),
  );

  r.post(
    '/questions/import/commit',
    wrap(async (req, res) => {
      // Dashboard mengirim per bagian (mis. 500 soal) → jumlah total soal dalam satu file tidak dibatasi angka tetap
      const b = z
        .object({
          filename: z.string().max(120),
          questions: z.array(questionSchema).min(1).max(1000),
          skipDuplicates: z.boolean().optional(),
          duplicateMode: z.enum(['lewati', 'perbarui', 'tambah']).optional(),
        })
        .safeParse(req.body);
      if (!b.success) return res.status(400).json({ error: 'Data impor tidak valid.' });
      const t = { sub: ownerOf(req, res) };
      const { validateQuestion } = await import('@eduverse/shared');
      const valid = b.data.questions.filter((q) => validateQuestion(q).length === 0);
      const invalid = b.data.questions.length - valid.length;
      const mode = b.data.duplicateMode ?? (b.data.skipDuplicates === false ? 'tambah' : 'lewati');
      if (!valid.length) return res.json({ inserted: 0, updated: 0, skipped: b.data.questions.length, invalid });
      const out = await repo.importQuestions(t.sub, b.data.filename, valid, mode);
      res.json({ ...out, skipped: out.skipped + invalid, invalid });
    }),
  );

  return r;
}
