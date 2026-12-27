import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import { config } from './config.js';
import { query } from './db/pool.js';

export const COOKIE = 'edu_token';

export interface TeacherClaims {
  sub: string;
  email: string;
  name: string;
  /** Versi kata sandi saat token dibuat (tidak ada = token lama, dianggap 0). */
  v?: number;
}

/** Guru yang sedang masuk, dibaca dari basis data setiap permintaan. */
export interface Teacher {
  sub: string;
  email: string;
  name: string;
  admin: boolean;
  classes: string[];
}
/** Milik sendiri, atau siapa pun bila admin. */
export const canManage = (t: Teacher, ownerId: string) => t.admin || t.sub === ownerId;

export async function hashPassword(pw: string): Promise<string> {
  return bcrypt.hash(pw, 11);
}

export async function verifyPassword(pw: string, hash: string): Promise<boolean> {
  return bcrypt.compare(pw, hash);
}

export function signTeacher(c: TeacherClaims): string {
  return jwt.sign(c, config.jwtSecret, { expiresIn: '12h', algorithm: 'HS256' });
}

/** Token yang sudah dikeluarkan (logout) → ditolak sampai kedaluwarsa. Disimpan di memori instance. */
const revoked = new Map<string, number>();
export function revokeToken(token: string | undefined) {
  if (!token) return;
  const d = jwt.decode(token) as { exp?: number } | null;
  revoked.set(token, (d?.exp ?? Date.now() / 1000 + 12 * 3600) * 1000);
  const now = Date.now();
  for (const [t, exp] of revoked) if (exp < now) revoked.delete(t);
}

export function verifyTeacherToken(token: string | undefined): TeacherClaims | null {
  if (!token || revoked.has(token)) return null;
  try {
    return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }) as TeacherClaims;
  } catch {
    return null;
  }
}

export function setAuthCookie(res: Response, token: string) {
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd && !config.lanHttp,
    maxAge: 12 * 3600 * 1000,
    path: '/',
  });
}

/** Ambil token dari cookie httpOnly atau header Authorization (untuk uji/integrasi). */
export function tokenFrom(req: Request): string | undefined {
  const c = (req.cookies as Record<string, string> | undefined)?.[COOKIE];
  if (c) return c;
  const h = req.headers.authorization;
  return h?.startsWith('Bearer ') ? h.slice(7) : undefined;
}

/** Token sah DAN akunnya masih ada dengan kata sandi yang sama (akun dihapus / sandi diganti → keluar). */
export async function teacherFromToken(token: string | undefined): Promise<Teacher | null> {
  const c = verifyTeacherToken(token);
  if (!c) return null;
  const r = await query<{ email: string | null; username: string | null; name: string; is_admin: boolean; classes: string[]; token_version: number }>(
    'SELECT email, username, name, is_admin, classes, token_version FROM teachers WHERE id = $1',
    [c.sub],
  );
  const t = r.rows[0];
  if (!t || t.token_version !== (c.v ?? 0)) return null;
  return { sub: c.sub, email: t.email ?? t.username ?? '', name: t.name, admin: t.is_admin, classes: t.classes };
}

export function requireTeacher(req: Request, res: Response, next: NextFunction) {
  teacherFromToken(tokenFrom(req))
    .then((t) => {
      if (!t) return void res.status(401).json({ error: 'Silakan masuk sebagai guru.' });
      res.locals.teacher = t;
      next();
    })
    .catch(next);
}

export function teacherOf(res: Response): Teacher {
  return res.locals.teacher as Teacher;
}

/** Parse cookie mentah (untuk handshake Socket.IO). */
export function parseCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return undefined;
}
