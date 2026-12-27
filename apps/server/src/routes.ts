/** REST API: autentikasi guru, sesi, bank soal, impor/ekspor, endpoint publik. */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { DEFAULT_SETTINGS, MISI_MAX, SUBJECTS, WORLDS, QUESTION_IMAGE_MAX, OPTION_IMAGE_MAX, OPTION_MAX, OPTIONS_MAX, PROMPT_MAX, STIMULUS_MAX, QUESTION_SOURCE_LABEL, questionFingerprint, type SessionSettings } from '@eduverse/shared';
import { query } from './db/pool.js';
import { config } from './config.js';
import { hashPassword, verifyPassword, signTeacher, setAuthCookie, requireTeacher, teacherOf, COOKIE, revokeToken, tokenFrom } from './auth.js';
import * as repo from './questionsRepo.js';
import { templateXlsx, simpleTemplate, normSubject } from './importer.js';
import { importSources, ImportError, type ImportResult } from './importFiles.js';
import { templateDocx } from './wordTemplate.js';
import { templateAiDocx } from './wordTemplate.js';
import { GambarGagal, pelukis } from './gambarAi.js';
import { resultsCsv, resultsXlsx, resultsPdf, sessionResults } from './exporter.js';
import { SAMPLE_QUESTIONS } from './data/sampleQuestions.js';
import type { RuntimeRegistry } from './game/runtime.js';
import { newCode } from './codes.js';
import * as siswa from './classStudents.js';

const wrap = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => {
  fn(req, res).catch(next);
};

const settingsSchema = z
  .object({
    durationMinutes: z.number().int().min(3).max(120),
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
    questionSource: z.enum(['guru', 'bawaan', 'gabungan']),
    difficulties: z.array(z.enum(['mudah', 'sedang', 'sulit'])).max(3),
    randomCount: z.number().int().min(1).max(10000).nullable(),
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
  return { subjects: st.subjects, grade: st.grade, source: st.questionSource, difficulties: st.difficulties, ids: ids?.length ? ids : null };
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
  const publicLimiter = rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false });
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
      const ins = await query<{ id: string }>('INSERT INTO teachers (email, name, school, password_hash) VALUES ($1,$2,$3,$4) ON CONFLICT (email) DO NOTHING RETURNING id', [
        email,
        b.data.name,
        b.data.school ?? null,
        await hashPassword(b.data.password),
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
      if (!b.success) return res.status(400).json({ error: 'Isi email dan kata sandi.' });
      const t = await query<{ id: string; email: string; name: string; password_hash: string }>('SELECT * FROM teachers WHERE email = $1', [b.data.email.toLowerCase()]);
      const row = t.rows[0];
      // bandingkan dengan hash palsu bila email tidak ada (waktu respons seragam)
      const ok = await verifyPassword(b.data.password, row?.password_hash ?? '$2a$11$0000000000000000000000000000000000000000000000000000.');
      if (!row || !ok) return res.status(401).json({ error: 'Email atau kata sandi salah.' });
      const token = signTeacher({ sub: row.id, email: row.email, name: row.name });
      setAuthCookie(res, token);
      // token juga dikirim di body: Dashboard di domain lain (Vercel) memakainya sebagai header Authorization
      res.json({ ok: true, token, expiresInSec: 12 * 3600, teacher: { id: row.id, email: row.email, name: row.name } });
    }),
  );

  r.post('/auth/logout', (req, res) => {
    revokeToken(tokenFrom(req));
    res.clearCookie(COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  r.get('/auth/me', requireTeacher, (_req, res) => {
    const t = teacherOf(res);
    res.json({ teacher: { id: t.sub, email: t.email, name: t.name } });
  });

  // Semua endpoint di bawah ini wajib login guru
  r.use(requireTeacher, apiLimiter);

  // ───────── Sesi ─────────
  r.get(
    '/sessions',
    wrap(async (_req, res) => {
      const t = teacherOf(res);
      const s = await query(
        `SELECT s.id, s.code, s.title, s.class_name, s.status, s.created_at, s.started_at, s.ended_at,
                (SELECT count(*) FROM session_roster r WHERE r.session_id = s.id AND r.claim_hash IS NOT NULL)::int AS students,
                (SELECT count(*) FROM answers a WHERE a.session_id = s.id)::int AS answers
           FROM sessions s WHERE s.teacher_id = $1 ORDER BY s.created_at DESC LIMIT 200`,
        [t.sub],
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
          className: z.string().min(1).max(40),
          settings: settingsSchema.default({}),
          questionIds: z.array(z.string().uuid()).max(5000).optional(),
          roster: z.array(z.object({ absen: z.number().int().min(1).max(99), nama: z.string().min(1).max(20) })).max(99).optional(),
          /** false → sesi ini memakai kode kelas walau kelasnya punya kode pribadi. */
          kodePribadi: z.boolean().default(true),
        })
        .safeParse(req.body);
      if (!b.success) return res.status(400).json({ error: 'Data sesi tidak valid.', detail: b.error.issues.slice(0, 5) });
      const settings: SessionSettings = { ...DEFAULT_SETTINGS, ...b.data.settings };
      settings.worlds = settings.worlds.filter((w) => ACTIVE_WORLDS.has(w));
      if (!settings.worlds.length) settings.worlds = ['kota'];
      // Sumber soal mengikuti pilihan guru; bila kosong, beri tahu — jangan diam-diam memakai soal contoh.
      let questionIds = b.data.questionIds?.length ? b.data.questionIds : null;
      const pool = poolOf(settings, questionIds);
      if (settings.randomCount && !questionIds) {
        questionIds = await repo.randomIds(t.sub, pool, settings.randomCount);
        pool.ids = questionIds;
      }
      const count = (await repo.poolCount(t.sub, pool)).total;
      if (!count)
        return res.status(400).json({ error: `Bank soal untuk pilihan ini kosong (sumber: ${QUESTION_SOURCE_LABEL[settings.questionSource]}). Tambahkan/impor soal Anda di Bank Soal atau ubah sumber, mapel, kelas, atau tingkat kesulitan.` });
      if (settings.questionMode === 'misi') {
        if (count > MISI_MAX) return res.status(400).json({ error: `Mode Misi memuat paling banyak ${MISI_MAX} soal per sesi (sekarang ${count}). Pilih satu paket soal atau "Acak sejumlah soal".` });
        // kunci daftar soalnya: soal yang ditambah ke bank nanti tidak mengubah misi sesi ini
        questionIds = (await repo.missionQuestions(t.sub, pool, settings.worlds)).map((q) => q.id);
        if (!questionIds.length) return res.status(400).json({ error: 'Tidak ada soal untuk dunia yang dipilih. Ubah pilihan dunia atau soalnya.' });
      }
      // Kelas yang siswanya sudah punya kode pribadi: daftar siswanya dipakai langsung
      const kelas = b.data.kodePribadi && !b.data.roster?.length ? await siswa.listStudents(t.sub, siswa.classKey(b.data.className)) : [];
      settings.kodeKelas = kelas[0]?.classKey ?? null;
      let id: string | null = null;
      let code = '';
      for (let i = 0; i < 8 && !id; i++) {
        code = newCode();
        if (await siswa.studentByCode(code)) continue;
        const ins = await query<{ id: string }>(
          'INSERT INTO sessions (teacher_id, code, title, class_name, settings, question_ids) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (code) DO NOTHING RETURNING id',
          [t.sub, code, b.data.title, b.data.className, JSON.stringify(settings), questionIds],
        );
        id = ins.rows[0]?.id ?? null;
      }
      if (!id) return res.status(500).json({ error: 'Gagal membuat kode kelas unik.' });
      const seen = new Set<number>();
      for (const s of kelas.length ? kelas : (b.data.roster ?? [])) {
        if (seen.has(s.absen)) continue;
        seen.add(s.absen);
        await query('INSERT INTO session_roster (session_id, absen, nickname, preset, approved) VALUES ($1,$2,$3,true,true)', [id, s.absen, s.nama.trim()]);
      }
      res.json({ id, code, link: `${config.publicUrl}/?kode=${code}`, questionCount: settings.questionMode === 'misi' ? questionIds!.length : count });
    }),
  );

  // ───────── Siswa & kode pribadi ─────────
  r.get('/siswa', wrap(async (_req, res) => {
    const list = await siswa.listStudents(teacherOf(res).sub);
    res.json({ items: list.map(({ id, className, classKey, absen, nama, code }) => ({ id, className, classKey, absen, nama, code })) });
  }));
  r.post('/siswa', wrap(async (req, res) => {
    const b = z.object({ className: z.string().trim().min(1).max(40), siswa: z.array(z.object({ absen: z.number().int().min(1).max(99), nama: z.string().max(80) })).min(1).max(99) }).safeParse(req.body);
    if (!b.success) return res.status(400).json({ error: 'Isi nama kelas dan minimal satu siswa (nomor absen 1–99 dan nama).' });
    const list = b.data.siswa.map((s) => ({ absen: s.absen, nama: siswa.cleanName(s.nama) }));
    const pendek = list.find((s) => s.nama.length < 2);
    if (pendek) return res.status(400).json({ error: `Nama absen ${pendek.absen} minimal 2 huruf.` });
    const dobel = list.find((s, i) => list.findIndex((x) => x.absen === s.absen) !== i);
    if (dobel) return res.status(400).json({ error: `Nomor absen ${dobel.absen} tertulis dua kali.` });
    await siswa.saveStudents(teacherOf(res).sub, b.data.className, list);
    res.json({ ok: true, saved: list.length });
  }));
  r.post('/siswa/hapus', wrap(async (req, res) => {
    const b = z.object({ ids: z.array(z.string().uuid()).min(1).max(99) }).safeParse(req.body);
    if (!b.success) return res.status(400).json({ error: 'Pilih siswa yang akan dihapus.' });
    res.json({ deleted: await siswa.deleteStudents(teacherOf(res).sub, b.data.ids) });
  }));
  r.post('/siswa/:id/kode', wrap(async (req, res) => {
    const id = z.string().uuid().safeParse(req.params.id);
    const code = id.success ? await siswa.renewCode(teacherOf(res).sub, id.data) : null;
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
    if (!rt || rt.teacherId !== teacherOf(res).sub) {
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
      if (rt.status !== 'menunggu' && b.data.settings && Object.keys(b.data.settings).some((k) => !['showLeaderboard', 'secondChance', 'allowRepeat', 'allowGifts', 'allowTrades'].includes(k)))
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

  for (const action of ['start', 'pause', 'resume', 'end', 'podium', 'extend'] as const) {
    r.post(
      `/sessions/:id/${action}`,
      wrap(async (req, res) => {
        const rt = await ownedRuntime(req, res);
        if (!rt) return;
        const err =
          action === 'start'
            ? await rt.start()
            : action === 'pause'
              ? await rt.pause()
              : action === 'resume'
                ? await rt.resume()
                : action === 'end'
                  ? await rt.end()
                  : action === 'podium'
                    ? await rt.showPodium((req.body as { laguGuru?: unknown })?.laguGuru === true)
                    : await rt.extend(Number((req.body as { minutes?: number })?.minutes ?? 5));
        if (err) return res.status(409).json({ error: err });
        res.json({ ok: true, live: rt.liveData() });
      }),
    );
  }

  for (const action of ['approve', 'reject', 'reset', 'kick'] as const) {
    r.post(
      `/sessions/:id/roster/:absen/${action}`,
      wrap(async (req, res) => {
        const rt = await ownedRuntime(req, res);
        if (!rt) return;
        const absen = Number(req.params.absen);
        const ok =
          action === 'approve' ? await rt.approve(absen, true) : action === 'reject' ? await rt.approve(absen, false) : action === 'reset' ? await rt.resetClaim(absen) : await rt.kick(absen);
        if (!ok) return res.status(404).json({ error: 'Siswa tidak ditemukan.' });
        res.json({ ok: true });
      }),
    );
  }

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
      res.setHeader('Content-Disposition', `attachment; filename="EDUVERSE-${rt.code}.xlsx"`);
      res.send(buf);
    }),
  );

  r.get(
    '/sessions/:id/export.csv',
    wrap(async (req, res) => {
      const rt = await ownedRuntime(req, res);
      if (!rt) return;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="EDUVERSE-${rt.code}.csv"`);
      res.send(Buffer.from(await resultsCsv(rt.id)));
    }),
  );

  r.get(
    '/sessions/:id/export.pdf',
    wrap(async (req, res) => {
      const rt = await ownedRuntime(req, res);
      if (!rt) return;
      const buf = await resultsPdf(rt.id);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="EDUVERSE-${rt.code}.pdf"`);
      res.send(buf);
    }),
  );

  // ───────── Bank soal ─────────
  r.get(
    '/questions',
    wrap(async (req, res) => {
      const q = req.query as Record<string, string | undefined>;
      res.json(
        await repo.listQuestions(teacherOf(res).sub, {
          search: q.search?.slice(0, 100),
          subject: q.subject,
          grade: q.grade ? Number(q.grade) : undefined,
          type: q.type,
          source: q.source === 'guru' || q.source === 'bawaan' ? q.source : undefined,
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
    wrap(async (_req, res) => {
      const t = teacherOf(res);
      const s = await query<{ subject: string; grade: number; n: number }>('SELECT subject, grade, count(*)::int n FROM questions WHERE teacher_id = $1 GROUP BY 1,2 ORDER BY 1,2', [t.sub]);
      const b = await query('SELECT id, filename, question_count, created_at FROM import_batches WHERE teacher_id = $1 ORDER BY created_at DESC LIMIT 20', [t.sub]);
      const src = await query<{ source: string; n: number }>('SELECT source, count(*)::int n FROM questions WHERE teacher_id = $1 GROUP BY 1', [t.sub]);
      const bySource = { guru: 0, bawaan: 0, ...Object.fromEntries(src.rows.map((x) => [x.source, x.n])) };
      res.json({ total: s.rows.reduce((a, x) => a + x.n, 0), bySubject: s.rows, bySource, subjects: SUBJECTS, imports: b.rows });
    }),
  );

  // Paket soal (seperti di aplikasi CBT): soal dikelompokkan menurut mapel + kelas + judul
  r.get(
    '/questions/paket',
    wrap(async (_req, res) => {
      res.json({ items: await repo.listPaket(teacherOf(res).sub) });
    }),
  );
  r.put(
    '/questions/paket',
    wrap(async (req, res) => {
      const key = z.object({ subject: z.string().trim().min(1).max(100), grade: z.number().int().min(1).max(6), topic: z.string().trim().max(200) });
      const b = z.object({ from: z.object({ subject: z.string().max(100), grade: z.number().int(), topic: z.string().max(200) }), to: key }).safeParse(req.body);
      if (!b.success || !(SUBJECTS as readonly string[]).includes(b.data.to.subject)) return res.status(400).json({ error: 'Isi judul, mata pelajaran, dan kelas paket.' });
      res.json({ updated: await repo.renamePaket(teacherOf(res).sub, b.data.from, b.data.to) });
    }),
  );

  r.post(
    '/questions',
    wrap(async (req, res) => {
      const b = questionSchema.safeParse(req.body);
      if (!b.success) return res.status(400).json({ errors: ['Format soal tidak valid.'] });
      const out = await repo.createQuestion(teacherOf(res).sub, b.data);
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
      const errors = await repo.updateQuestion(teacherOf(res).sub, id, b.data);
      if (errors.length) return res.status(400).json({ errors });
      res.json({ ok: true });
    }),
  );

  r.post(
    '/questions/delete',
    wrap(async (req, res) => {
      const b = z.object({ ids: z.array(z.string().uuid()).min(1).max(500) }).safeParse(req.body);
      if (!b.success) return res.status(400).json({ error: 'Pilih soal yang akan dihapus.' });
      res.json({ deleted: await repo.deleteQuestions(teacherOf(res).sub, b.data.ids) });
    }),
  );

  r.post(
    '/questions/sample',
    wrap(async (_req, res) => {
      const t = teacherOf(res);
      const fps = SAMPLE_QUESTIONS.map((q) => questionFingerprint(q));
      const have = await repo.existingFingerprints(t.sub, fps, 'bawaan');
      const fresh = SAMPLE_QUESTIONS.filter((_, i) => !have.has(fps[i]!));
      if (!fresh.length) return res.json({ inserted: 0 });
      // disimpan sebagai SOAL BAWAAN: hanya dipakai bila guru memilih sumber "Soal Bawaan" atau "Gabungan"
      const out = await repo.insertBatch(t.sub, 'Contoh soal EDUVERSE', fresh, 'bawaan');
      res.json(out);
    }),
  );

  // Hapus seluruh soal bawaan dari bank guru (soal guru tidak tersentuh; riwayat sesi tetap utuh lewat cuplikan jawaban)
  r.post(
    '/questions/delete-bawaan',
    wrap(async (_req, res) => {
      const d = await query("DELETE FROM questions WHERE teacher_id = $1 AND source = 'bawaan'", [teacherOf(res).sub]);
      res.json({ deleted: d.rowCount ?? 0 });
    }),
  );

  // Pratinjau jumlah soal yang cocok dengan pengaturan sesi (sumber, mapel, kelas, kesulitan, soal terpilih)
  r.post(
    '/questions/pool-count',
    wrap(async (req, res) => {
      const b = z.object({ settings: settingsSchema.default({}), questionIds: z.array(z.string().uuid()).max(10000).optional() }).safeParse(req.body);
      if (!b.success) return res.status(400).json({ error: 'Pengaturan tidak valid.' });
      res.json(await repo.poolCount(teacherOf(res).sub, poolOf(b.data.settings, b.data.questionIds)));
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
      const q = await repo.getQuestion(teacherOf(res).sub, id);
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
      const have = await repo.existingFingerprints(teacherOf(res).sub, fps);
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
      const t = teacherOf(res);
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
