/**
 * SessionRuntime — keadaan permainan satu sesi kelas yang otoritatif di server.
 *
 * - Identitas siswa terikat sesi (nomor absen unik + token klaim yang di-hash).
 * - Posisi dikirim klien (prediksi) tetapi divalidasi server (batas kecepatan, batas dunia).
 * - Soal, kunci, penilaian, skor, peringkat dan podium sepenuhnya di server.
 * - Interest management: tiap pemain hanya menerima pemain terdekat di instance-nya.
 */
import { plainText } from '@eduverse/shared';
import crypto from 'node:crypto';
import type { Namespace, Socket } from 'socket.io';
import {
  EV,
  LIMITS,
  DEFAULT_SETTINGS,
  QUESTION_TYPE_LABEL,
  buildLobby,
  worldLayout,
  WORLD_ENV,
  zoneIn,
  findZone,
  WATER_VEHICLES,
  checkAnswer,
  parseAnswer,
  computeScore,
  DEFAULT_RULES,
  type ScoringRules,
  rankEntries,
  sanitizeAvatar,
  DEFAULT_AVATAR,
  isWorldId,
  WORLDS,
  MODE_CODE,
  EMOTE_MAX,
  KEGIATAN_MS,
  type MisiSisa,
  MODE_LIMITS,
  VEHICLE_SPEC,
  KOTA_WORLD_HALF,
  riftExit,
  SHOP,
  CATALOG,
  checkBuy,
  parseOffer,
  canAccept,
  OFFER,
  sanitizeBag,
  isConsumable,
  bagCount,
  type Bag,
  type ItemOffer,
  type WalletMsg,
  type MoveMode,
  type VehicleKind,
  type VehicleStateMsg,
  type CompactPlayer,
  type AvatarConfig,
  type SessionSettings,
  type SessionStatus,
  type SessionPublicState,
  type SceneId,
  type WorldId,
  type QuestionRecord,
  type PublicQuestion,
  type ActivePoint,
  type LeaderboardRow,
  type RemotePlayer,
  type AnswerPayload,
  type AnswerResultMsg,
  type FinalResultMsg,
  type PodiumEntry,
  type PodiumShowMsg,
  PODIUM_LEAD_MS,
  type SpawnMarker,
  bagianBenar,
} from '@eduverse/shared';
import { query, tx, ulang } from '../db/pool.js';
import { getQuestion, loadQuestionPage, missionQuestions } from '../questionsRepo.js';
import { gameName, type ClassStudent } from '../classStudents.js';
import { nilaiDari } from '../nilai.js';
import { acakMisi, planMissions, type Mission } from './missions.js';

export const hashToken = (t: string) => crypto.createHash('sha256').update(t).digest('hex');

interface SessionRow {
  id: string;
  teacher_id: string;
  code: string;
  title: string;
  class_name: string;
  status: SessionStatus;
  settings: Partial<SessionSettings>;
  question_ids: string[] | null;
  started_at: Date | null;
  ends_at: Date | null;
  paused_remaining_ms: number | null;
  ended_at: Date | null;
  podium_at: Date | null;
}

interface RosterRow {
  id: string;
  absen: number;
  nickname: string;
  claim_hash: string | null;
  approved: boolean;
  avatar: AvatarConfig | null;
  score: number;
  correct: number;
  answered: number;
  last_correct_at: Date | null;
  preset: boolean;
  kicked: boolean;
  wallet?: number;
  inventory?: unknown;
  play_ms?: number;
  finish_ms?: number | null;
  locked?: boolean;
  left_count?: number;
  student_id?: string | null;
  class_name?: string | null;
}

export interface Student {
  rosterId: string;
  /** Siswa di menu Peserta (null = masuk dengan kode kelas). */
  studentId: string | null;
  kelas: string | null;
  absen: number;
  nama: string;
  claimHash: string | null;
  approved: boolean;
  preset: boolean;
  kicked: boolean;
  avatar: AvatarConfig;
  score: number;
  correct: number;
  answered: number;
  lastCorrectAt: number | null;
  streak: number;
  seen: Set<string>; // id soal yang sudah muncul
  done: Map<string, number>; // titik soal yang sudah diselesaikan → waktu
  cursor: number;
  socketId: string | null;
  lastScene: SceneId;
  lastPos: { x: number; y: number; z: number } | null;
  ready: boolean;
  /** Dompet Rupiah virtual & tas (tidak memengaruhi poin). */
  wallet: number;
  bag: Bag;
  buyTimes: number[];
  giveTimes: number[];
  /** Lama bermain (ms, tanpa jeda & saat terputus) dan nilainya saat misi terakhir selesai. */
  playMs: number;
  finishMs: number | null;
  /** Mode Misi: percobaan yang sudah terpakai per soal (menutup lalu membuka lagi tidak menghapusnya). */
  tries: Map<string, number>;
  /** Terkunci karena keluar dari halaman, dan berapa kali ia keluar. */
  locked: boolean;
  leftCount: number;
  /** Sudah diperingatkan sekali; keluar berikutnya langsung terkunci. */
  warned: boolean;
  /** Soal yang terbuka saat guru menjeda atau sinyalnya putus: jawabannya masih diterima sesudahnya. */
  tertunda: Pending | null;
  /** Jawaban terakhir yang sudah dinilai: kiriman ulang karena balasannya hilang di jalan tidak dihitung dua kali. */
  terakhir: { token: string; ke: number; hasil: AnswerResultMsg; simpan: Promise<void> } | null;
  /** Naik saat guru mengulang siswa dari awal: jawaban lama yang belum tersimpan dibatalkan. */
  putaran: number;
}

interface Pending {
  token: string;
  question: QuestionRecord;
  pointId: string;
  world: WorldId;
  zone: string;
  attempt: number;
  shownAt: number;
  optionPerm: number[] | null; // PG: indeks tampilan → indeks asli
  rightOrder: number[] | null; // Jodoh: indeks tampilan kanan → indeks asli
  hidden: boolean;
  surprise: boolean;
}

interface Player {
  socket: Socket;
  student: Student | null;
  scene: SceneId;
  instance: number;
  x: number;
  y: number;
  z: number;
  ry: number;
  anim: number;
  emote: number;
  emoteUntil: number;
  riding: boolean;
  /** Mode gerak yang dicatat SERVER (bukan klaim klien): jalan, kendaraan, jetpack. */
  mode: MoveMode;
  vehicleId: string | null;
  vehicleColor: number;
  hasJetpack: boolean;
  /** Kecepatan maks mode sebelumnya tetap berlaku sebentar setelah ganti mode (mis. turun dari motor yang masih meluncur). */
  graceSpeed: number;
  graceUntil: number;
  tp: number;
  lastRiftAt: number;
  lastStateAt: number;
  violations: number;
  known: Set<string>; // pemain lain yang metadatanya sudah dikirim
  pending: Pending | null;
  interactTimes: number[];
}

interface WorldPoints {
  active: Map<string, SpawnMarker & { surprise: boolean }>;
  cooldown: Map<string, number>; // titik rebutan yang sedang menunggu respawn
  pool: QuestionRecord[];
  poolExhausted: boolean;
  poolLoading: Promise<void> | null;
}

const rnd = (n: number) => crypto.randomInt(n);
/** Batas waktu permintaan hadiah/tukar (bawaan 60 dtk). OFFER_TTL_MS hanya untuk uji otomatis (3–120 dtk). */
const OFFER_TTL = (() => {
  const v = Number(process.env.OFFER_TTL_MS);
  return Number.isFinite(v) && v > 0 ? Math.max(3_000, Math.min(120_000, v)) : OFFER.ttlMs;
})();
function shuffled(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const TERKUNCI = 'Permainanmu terkunci karena kamu keluar dari halaman. Minta gurumu membukanya.';
const AVAILABLE_WORLDS = new Set(WORLDS.filter((w) => w.tersedia).map((w) => w.id));
const POOL_PAGE = 200;
/** Mode Misi: poin murni dari guru (kesempatan kedua setengahnya), tanpa bonus yang mengubah nilai. */
const MISSION_RULES: ScoringRules = { ...DEFAULT_RULES, speedBonus: 0, hiddenBonus: 0, streakBonus: 0 };

export class SessionRuntime {
  readonly id: string;
  /** Pemilik soal & ujian (berpindah ke admin bila akun gurunya dihapus). */
  teacherId: string;
  code: string;
  title: string;
  className: string;
  status: SessionStatus;
  settings: SessionSettings;
  questionIds: string[] | null;
  endsAt: number | null;
  pausedRemainingMs: number | null;
  podiumShown: boolean;
  /** Waktu (ms server) guru menekan Tampilkan Podium — menjadi id & jam mulai acara yang sama di semua perangkat. */
  podiumAt: number | null = null;
  private laguGuru = false;
  students = new Map<number, Student>();
  players = new Map<string, Player>(); // socket.id → Player
  worlds = new Map<WorldId, WorldPoints>();
  private lbDirty = true;
  private lastLb: LeaderboardRow[] = [];
  private countdownTimer: NodeJS.Timeout | null = null;
  private nextSurpriseAt = 0;
  /** Mode Misi: id titik → misi. null = mode lain. */
  private missions: Map<string, Mission> | null = null;
  private missionBank = new Map<string, QuestionRecord>();
  /** Soal yang dihapus guru di tengah permainan, dan susunan soal per siswa (Acak urutan soal). */
  private hilang = new Set<string>();
  private susunan = new Map<string, Map<string, string>>();
  private lastTickAt = Date.now();
  lastActivity = Date.now();

  constructor(
    row: SessionRow,
    roster: RosterRow[],
    private play: Namespace,
    private teacher: Namespace,
  ) {
    this.id = row.id;
    this.teacherId = row.teacher_id;
    this.code = row.code;
    this.title = row.title;
    this.className = row.class_name;
    this.status = row.status;
    this.settings = { ...DEFAULT_SETTINGS, ...row.settings };
    this.questionIds = row.question_ids && row.question_ids.length ? row.question_ids : null;
    this.endsAt = row.ends_at ? row.ends_at.getTime() : null;
    this.pausedRemainingMs = row.paused_remaining_ms;
    this.podiumShown = !!row.podium_at;
    this.podiumAt = row.podium_at ? row.podium_at.getTime() : null;
    for (const r of roster) this.students.set(r.absen, this.studentFromRow(r));
  }

  private studentFromRow(r: RosterRow): Student {
    return {
      rosterId: r.id,
      studentId: r.student_id ?? null,
      kelas: r.class_name ?? null,
      absen: r.absen,
      nama: r.nickname,
      claimHash: r.claim_hash,
      approved: r.approved,
      preset: r.preset,
      kicked: r.kicked,
      avatar: r.avatar ? sanitizeAvatar(r.avatar) : { ...DEFAULT_AVATAR },
      score: r.score,
      correct: r.correct,
      answered: r.answered,
      lastCorrectAt: r.last_correct_at ? r.last_correct_at.getTime() : null,
      streak: 0,
      seen: new Set(),
      done: new Map(),
      cursor: rnd(1_000_000),
      socketId: null,
      lastScene: 'lobi',
      lastPos: null,
      wallet: typeof r.wallet === 'number' ? r.wallet : SHOP.saldoAwal,
      bag: sanitizeBag(r.inventory),
      buyTimes: [],
      giveTimes: [],
      playMs: r.play_ms ?? 0,
      finishMs: r.finish_ms ?? null,
      tries: new Map(),
      locked: !!r.locked,
      leftCount: r.left_count ?? 0,
      warned: false,
      tertunda: null,
      terakhir: null,
      putaran: 0,
      ready: false,
    };
  }

  // ───────────────────────────── keadaan publik ─────────────────────────────

  get room() {
    return `s:${this.id}`;
  }
  worldRoom(w: WorldId) {
    return `w:${this.id}:${w}`;
  }
  get teacherRoom() {
    return `t:${this.id}`;
  }

  publicState(): SessionPublicState {
    return {
      sessionId: this.id,
      code: this.code,
      title: this.title,
      className: this.className,
      status: this.status,
      worlds: this.settings.worlds.filter((w) => AVAILABLE_WORLDS.has(w)),
      endsAt: this.endsAt,
      remainingMs: this.status === 'jeda' ? this.pausedRemainingMs : this.endsAt ? Math.max(0, this.endsAt - Date.now()) : null,
      serverNow: Date.now(),
      showLeaderboard: this.settings.showLeaderboard,
      allowGifts: this.settings.allowGifts !== false,
      allowTrades: this.settings.allowTrades !== false,
      progressTarget: this.missions ? (this.status === 'selesai' ? Math.max(this.missions.size - this.hilang.size, this.questionIds?.length ?? 0) : this.missions.size - this.hilang.size) : this.settings.questionMode === 'jumlah' ? this.settings.questionCount : null,
      misi: !!this.missions,
    };
  }

  rosterList() {
    return [...this.students.values()]
      .filter((s) => !s.kicked)
      .sort((a, b) => a.absen - b.absen)
      .map((s) => ({ absen: s.absen, nama: s.nama, taken: !!s.claimHash }));
  }

  broadcastState() {
    const st = this.publicState();
    this.play.to(this.room).emit(EV.session, st);
    this.teacher.to(this.teacherRoom).emit(EV.session, st);
  }

  notifyAll(text: string, kind: 'info' | 'sukses' | 'peringatan' = 'info') {
    this.play.to(this.room).emit(EV.notify, { text, kind });
  }

  // ───────────────────────────── identitas siswa ─────────────────────────────

  /** Siswa bergabung (atau tersambung ulang dengan token klaim). */
  attach(socket: Socket, claimToken: string | undefined): Student | null {
    this.lastActivity = Date.now();
    const p: Player = {
      socket,
      student: null,
      scene: 'lobi',
      instance: 0,
      x: 0,
      y: 0.2,
      z: 12,
      ry: 0,
      anim: 0,
      emote: -1,
      emoteUntil: 0,
      riding: false,
      mode: 'jalan',
      vehicleId: null,
      vehicleColor: 0,
      hasJetpack: false,
      graceSpeed: 0,
      graceUntil: 0,
      tp: 0,
      lastRiftAt: 0,
      lastStateAt: Date.now(),
      violations: 0,
      known: new Set(),
      pending: null,
      interactTimes: [],
    };
    this.players.set(socket.id, p);
    void socket.join(this.room);
    if (claimToken) {
      const h = hashToken(claimToken);
      const s = [...this.students.values()].find((x) => x.claimHash === h && !x.kicked);
      if (s) {
        this.bind(p, s);
        return s;
      }
    }
    return null;
  }

  knowsToken(token: string | undefined) {
    if (!token) return false;
    const h = hashToken(token);
    return [...this.students.values()].some((x) => x.claimHash === h && !x.kicked);
  }

  private bind(p: Player, s: Student) {
    // Satu identitas hanya boleh aktif di satu perangkat: putuskan sambungan lama
    if (s.socketId && s.socketId !== p.socket.id) {
      const old = this.players.get(s.socketId);
      if (old) {
        old.socket.emit(EV.kicked, { reason: 'Identitas ini dipakai di perangkat lain.' });
        old.student = null;
        old.socket.disconnect(true);
      }
    }
    p.student = s;
    s.socketId = p.socket.id;
    this.lbDirty = true;
  }

  async claim(socket: Socket, absen: number, nama: string | undefined): Promise<{ ok: true; token: string; student: Student } | { ok: false; error: string }> {
    const p = this.players.get(socket.id);
    if (!p) return { ok: false, error: 'Sambungan tidak dikenal.' };
    if (p.student) return { ok: false, error: 'Kamu sudah memilih identitas.' };
    if (!Number.isInteger(absen) || absen < 1 || absen > 99) return { ok: false, error: 'Nomor absen harus 1–99.' };
    if (this.status === 'selesai') return { ok: false, error: 'Sesi sudah selesai.' };
    let s = this.students.get(absen);
    if (s?.kicked) return { ok: false, error: 'Nomor absen ini dinonaktifkan guru.' };
    if (s?.claimHash) return { ok: false, error: `Nomor absen ${absen} sudah dipakai. Minta guru mereset jika itu kamu.` };
    const presetMode = [...this.students.values()].some((x) => x.preset);
    if (!s) {
      if (presetMode) return { ok: false, error: 'Nomor absen tidak ada di daftar kelas.' };
      const clean = (nama ?? '').replace(/[^\p{L}\p{N} .'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20);
      if (clean.length < 2) return { ok: false, error: 'Nama panggilan minimal 2 huruf.' };
      const dupName = [...this.students.values()].some((x) => x.nama.toLowerCase() === clean.toLowerCase());
      if (dupName) return { ok: false, error: 'Nama panggilan sudah dipakai teman. Tambahkan inisial.' };
      const r = await query<RosterRow>(
        `INSERT INTO session_roster (session_id, absen, nickname, approved) VALUES ($1,$2,$3,$4)
         ON CONFLICT (session_id, absen) DO NOTHING RETURNING *`,
        [this.id, absen, clean, !this.settings.requireApproval],
      );
      if (!r.rows[0]) return { ok: false, error: `Nomor absen ${absen} baru saja dipakai.` };
      s = this.studentFromRow(r.rows[0]);
      this.students.set(absen, s);
    }
    const token = crypto.randomBytes(24).toString('base64url');
    const h = hashToken(token);
    // Klaim atomik di DB: hanya berhasil bila belum diklaim (mencegah duplikat lintas perangkat)
    const u = await query('UPDATE session_roster SET claim_hash = $1, claimed_at = now(), approved = approved OR $4 WHERE id = $2 AND claim_hash IS NULL AND session_id = $3', [
      h,
      s.rosterId,
      this.id,
      !this.settings.requireApproval,
    ]);
    if (!u.rowCount) return { ok: false, error: `Nomor absen ${absen} sudah dipakai.` };
    s.claimHash = h;
    if (!this.settings.requireApproval) s.approved = true;
    this.bind(p, s);
    this.play.to(this.room).emit(EV.roster, this.rosterList());
    this.pushTeacher();
    return { ok: true, token, student: s };
  }

  /** Masuk dengan kode pribadi: identitas sudah pasti, jadi perangkat terbaru yang memakai kodenya selalu menggantikan yang lama. */
  async claimByCode(socket: Socket, siswa: ClassStudent): Promise<{ ok: true; token: string; student: Student; baru: boolean } | { ok: false; error: string }> {
    const p = this.players.get(socket.id);
    if (!p) return { ok: false, error: 'Sambungan tidak dikenal.' };
    const nama = gameName(siswa.nama);
    const punya = () => [...this.students.values()].find((x) => x.studentId === siswa.id);
    if (punya()?.kicked) return { ok: false, error: 'Kamu dikeluarkan dari permainan ini. Tanyakan kepada gurumu.' };
    const token = crypto.randomBytes(24).toString('base64url');
    const h = hashToken(token);
    let row: RosterRow | undefined;
    // siswa yang baru ditambahkan setelah ujian dibuat ikut dimasukkan: nomor absennya, atau nomor kosong bila sudah terpakai
    for (let i = 0; i < 100 && !row; i++) {
      row = (
        await query<RosterRow>(
          `UPDATE session_roster SET nickname = $3, full_name = $4, class_name = $5, approved = true, claim_hash = $6, claimed_at = now()
            WHERE session_id = $1 AND student_id = $2 AND NOT kicked RETURNING *`,
          [this.id, siswa.id, nama, siswa.nama, siswa.className, h],
        )
      ).rows[0];
      if (row) break;
      let absen = this.students.has(siswa.absen) || i ? 0 : siswa.absen;
      for (let n = 1 + Math.max(0, i - 1); !absen && n <= 99; n++) if (!this.students.has(n)) absen = n;
      if (!absen) return { ok: false, error: 'Permainan ini sudah penuh (99 siswa). Beri tahu gurumu.' };
      row = (
        await query<RosterRow>(
          `INSERT INTO session_roster (session_id, absen, nickname, preset, approved, claim_hash, claimed_at, student_id, full_name, class_name)
           VALUES ($1,$2,$3,true,true,$4,now(),$5,$6,$7) ON CONFLICT DO NOTHING RETURNING *`,
          [this.id, absen, nama, h, siswa.id, siswa.nama, siswa.className],
        )
      ).rows[0];
    }
    if (!row) return { ok: false, error: 'Server sedang sibuk. Coba lagi.' };
    let s = punya();
    if (!s) {
      s = this.studentFromRow(row);
      this.students.set(row.absen, s);
    }
    s.nama = nama;
    s.kelas = siswa.className;
    s.claimHash = h;
    s.approved = true;
    if (this.players.get(socket.id) !== p) return { ok: false, error: 'Sambungan terputus. Coba lagi.' };
    this.bind(p, s);
    this.play.to(this.room).emit(EV.roster, this.rosterList());
    this.pushTeacher();
    // baru = belum pernah memilih karakter di sesi ini
    return { ok: true, token, student: s, baru: !row.avatar };
  }

  async setAvatar(socket: Socket, raw: unknown) {
    const p = this.players.get(socket.id);
    if (!p?.student) return;
    p.student.avatar = sanitizeAvatar(raw);
    p.known.clear();
    for (const o of this.players.values()) o.known.delete(p.socket.id);
    await query('UPDATE session_roster SET avatar = $1 WHERE id = $2', [JSON.stringify(p.student.avatar), p.student.rosterId]);
  }

  setReady(socket: Socket, ready: boolean) {
    const p = this.players.get(socket.id);
    if (p?.student) p.student.ready = !!ready;
    this.pushTeacher();
  }

  async approve(absen: number, approved: boolean) {
    const s = this.students.get(absen);
    if (!s) return false;
    if (!approved) return this.rejectRequest(s);
    s.approved = approved;
    await query('UPDATE session_roster SET approved = $1 WHERE id = $2', [approved, s.rosterId]);
    if (s.socketId) this.play.to(s.socketId).emit(EV.identityApproved, { approved });
    this.pushTeacher();
    return true;
  }

  /**
   * Guru menolak permintaan masuk: klaim dilepas sehingga siswa bisa mencoba lagi dengan nomor/nama yang benar.
   * Nomor absen di luar daftar kelas yang belum punya jawaban dihapus agar nomornya bebas dipakai lagi.
   */
  private async rejectRequest(s: Student) {
    if (s.socketId) {
      const p = this.players.get(s.socketId);
      p?.socket.emit(EV.kicked, { reason: 'Guru belum menyetujui permintaan masuk. Periksa nomor absen dan nama panggilan, lalu coba lagi.', retry: true });
      if (p) p.student = null;
    }
    s.socketId = null;
    s.claimHash = null;
    s.approved = false;
    if (!s.preset && s.answered === 0) {
      this.students.delete(s.absen);
      await query('DELETE FROM session_roster WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM answers WHERE roster_id = $1)', [s.rosterId]);
    } else await query('UPDATE session_roster SET claim_hash = NULL, approved = false WHERE id = $1', [s.rosterId]);
    this.play.to(this.room).emit(EV.roster, this.rosterList());
    this.pushTeacher();
    return true;
  }

  /** Guru mereset klaim (siswa ganti perangkat / salah pilih). Skor tetap tersimpan. */
  async resetClaim(absen: number) {
    const s = this.students.get(absen);
    if (!s) return false;
    s.claimHash = null;
    if (s.socketId) {
      const p = this.players.get(s.socketId);
      p?.socket.emit(EV.kicked, { reason: 'Guru mereset identitasmu. Silakan pilih lagi.' });
      if (p) p.student = null;
    }
    s.socketId = null;
    s.locked = s.warned = false;
    await query('UPDATE session_roster SET claim_hash = NULL, locked = false WHERE id = $1', [s.rosterId]);
    this.play.to(this.room).emit(EV.roster, this.rosterList());
    this.pushTeacher();
    return true;
  }

  /** Siswa meninggalkan halaman permainan. Bila guru memakai kunci: soalnya ditutup dan ia menunggu guru. */
  async leave(socket: Socket, lama: number): Promise<{ terkunci: boolean; peringatan: boolean }> {
    const p = this.players.get(socket.id);
    const s = p?.student;
    if (!p || !s || s.locked || this.status !== 'berjalan' || !isWorldId(p.scene)) return { terkunci: !!s?.locked, peringatan: false };
    s.leftCount++;
    // seperti CBT: keluar sebentar (≤ 5 detik) diperingatkan sekali, selebihnya terkunci
    const kunci = !!this.settings.kunciKeluar && (lama > 5000 || s.warned);
    if (this.settings.kunciKeluar) s.warned = true;
    if (kunci) {
      s.locked = true;
      p.pending = s.tertunda = null;
      socket.emit(EV.locked, { locked: true });
    }
    await query('UPDATE session_roster SET locked = $2, left_count = $3 WHERE id = $1', [s.rosterId, s.locked, s.leftCount]);
    this.pushTeacher();
    return { terkunci: kunci, peringatan: !!this.settings.kunciKeluar && !kunci };
  }

  async unlock(absen: number) {
    const s = this.students.get(absen);
    if (!s) return false;
    s.locked = s.warned = false;
    await query('UPDATE session_roster SET locked = false WHERE id = $1', [s.rosterId]);
    if (s.socketId) this.play.to(s.socketId).emit(EV.locked, { locked: false });
    this.pushTeacher();
    return true;
  }

  /** Ulang dari awal: jawaban & nilai siswa ini di ujian ini dihapus, lalu ia masuk lagi. */
  async restart(absen: number) {
    const s = this.students.get(absen);
    if (!s) return false;
    if (s.socketId) {
      const p = this.players.get(s.socketId);
      if (p) {
        p.pending = null;
        p.student = null;
        p.socket.emit(EV.kicked, { reason: 'Guru mengulang permainanmu dari awal. Tekan Muat Ulang, lalu masuk lagi.' });
        p.socket.disconnect(true);
      }
    }
    Object.assign(s, { claimHash: null, socketId: null, score: 0, correct: 0, answered: 0, lastCorrectAt: null, streak: 0, playMs: 0, finishMs: null, lastScene: 'lobi', lastPos: null, ready: false, locked: false, leftCount: 0, warned: false, tertunda: null, terakhir: null, putaran: s.putaran + 1 });
    s.seen.clear();
    s.done.clear();
    s.tries.clear();
    await tx(async (c) => {
      await c.query('DELETE FROM answers WHERE roster_id = $1', [s.rosterId]);
      await c.query('UPDATE session_roster SET claim_hash = NULL, score = 0, correct = 0, answered = 0, last_correct_at = NULL, play_ms = 0, finish_ms = NULL, locked = false, left_count = 0 WHERE id = $1', [s.rosterId]);
    });
    this.lbDirty = true;
    this.pushTeacher();
    return true;
  }

  async kick(absen: number) {
    const s = this.students.get(absen);
    if (!s) return false;
    s.kicked = true;
    if (s.socketId) {
      const p = this.players.get(s.socketId);
      p?.socket.emit(EV.kicked, { reason: 'Kamu dikeluarkan dari sesi oleh guru.' });
      p?.socket.disconnect(true);
    }
    await query('UPDATE session_roster SET kicked = true, claim_hash = NULL WHERE id = $1', [s.rosterId]);
    this.lbDirty = true;
    this.pushTeacher();
    return true;
  }

  detach(socket: Socket) {
    const p = this.players.get(socket.id);
    if (!p) return;
    this.releaseVehicle(p);
    if (p.student && p.student.socketId === socket.id) {
      p.student.playMs = this.playTime(p.student);
      p.student.socketId = null;
      p.student.lastScene = p.scene;
      p.student.lastPos = { x: p.x, y: p.y, z: p.z };
      if (p.pending) p.student.tertunda = p.pending;
    }
    this.players.delete(socket.id);
    for (const o of this.players.values()) o.known.delete(socket.id);
    this.lbDirty = true;
  }

  // ───────────────────────────── adegan & gerak ─────────────────────────────

  /**
   * Masuk ke sebuah adegan. `via` = id lubang dimensi antardunia yang sedang dimasuki siswa (muncul di depan portal
   * pasangannya); `awal` = kembali ke tempat awal dunia itu. Tanpa keduanya: posisi terakhir siswa di dunia itu.
   */
  enterScene(socket: Socket, scene: SceneId, opts: { via?: unknown; awal?: boolean } = {}): { ok: true; spawn: { x: number; y: number; z: number; ry?: number }; sisa?: MisiSisa; points?: ActivePoint[]; done?: string[]; vehicles?: VehicleStateMsg[]; jetpack?: boolean; dompet?: WalletMsg; offers?: ItemOffer[] } | { ok: false; error: string } {
    const p = this.players.get(socket.id);
    if (!p?.student) return { ok: false, error: 'Pilih identitas dahulu.' };
    if (!p.student.approved) return { ok: false, error: 'Menunggu persetujuan guru.' };
    if (scene !== 'lobi' && scene !== 'podium') {
      if (!isWorldId(scene) || !AVAILABLE_WORLDS.has(scene)) return { ok: false, error: 'Dunia ini belum dibuka.' };
      if (!this.settings.worlds.includes(scene)) return { ok: false, error: 'Guru tidak mengaktifkan dunia ini.' };
      if (this.status !== 'berjalan' && this.status !== 'jeda') return { ok: false, error: 'Tunggu guru memulai permainan.' };
    }
    let keluar: { x: number; y: number; z: number; ry: number } | null = null;
    if (opts.via !== undefined) {
      const r = isWorldId(p.scene) ? worldLayout(p.scene).living.rifts.find((x) => x.id === opts.via) : undefined;
      const dari = p.scene;
      if (!r?.world || r.world !== scene) return { ok: false, error: 'Lubang dimensi tidak dikenal.' };
      if (p.vehicleId) return { ok: false, error: 'Turun dari kendaraan sebelum masuk lubang dimensi.' };
      if (p.pending) return { ok: false, error: 'Selesaikan soal dulu.' };
      if (Math.hypot(p.x - r.x, p.z - r.z) > 4 || Math.abs(p.y - r.y) > 4) return { ok: false, error: 'Mendekatlah ke lubang dimensi.' };
      const pasangan = worldLayout(r.world).living.rifts.find((x) => x.world === dari);
      if (pasangan) keluar = riftExit(pasangan);
    }
    if (p.scene !== 'lobi' && p.scene !== 'podium') void socket.leave(this.worldRoom(p.scene));
    if (p.pending) p.pending = null;
    this.releaseVehicle(p);
    p.mode = 'jalan';
    p.riding = false;
    p.tp++;
    const prev = p.student.lastScene === scene && !opts.awal ? p.student.lastPos : null;
    p.scene = scene;
    p.known.clear();
    for (const o of this.players.values()) o.known.delete(socket.id);
    // instance: isi instance yang ada sampai LIMITS.instanceSize
    const counts = new Map<number, number>();
    for (const o of this.players.values()) if (o !== p && o.scene === scene) counts.set(o.instance, (counts.get(o.instance) ?? 0) + 1);
    let inst = 0;
    while ((counts.get(inst) ?? 0) >= LIMITS.instanceSize) inst++;
    p.instance = inst;
    let spawn: { x: number; y: number; z: number; ry?: number };
    if (scene === 'lobi') spawn = { ...buildLobby().spawnPoint, x: (rnd(80) - 40) / 10 };
    else if (scene === 'podium') spawn = { x: (rnd(70) - 35) / 10, y: 0.2, z: 5 + rnd(90) / 10 }; // lorong tengah di antara tribun
    else {
      const sp = worldLayout(scene).spawnPoint;
      spawn = keluar ?? prev ?? { ...sp, x: sp.x + (rnd(120) - 60) / 10 };
    }
    p.x = spawn.x;
    p.y = spawn.y;
    p.z = spawn.z;
    p.lastStateAt = Date.now();
    p.student.lastScene = scene;
    this.pushTeacher();
    if (isWorldId(scene)) {
      void socket.join(this.worldRoom(scene));
      const w = this.ensureWorld(scene);
      setTimeout(() => this.emitVehicles(scene, p.instance), 0);
      return { ok: true, spawn, points: this.pointList(w, p.student), done: this.doneList(p.student), sisa: this.sisaMisi(p.student), vehicles: this.vehicleList(scene, p.instance), jetpack: p.hasJetpack, dompet: this.walletOf(p.student), offers: this.pendingOffersFor(p.student) };
    }
    return { ok: true, spawn };
  }

  /** Validasi posisi kiriman klien. Mengembalikan posisi koreksi bila tidak sah. */
  updateState(socket: Socket, raw: unknown) {
    const p = this.players.get(socket.id);
    if (!p?.student || !raw || typeof raw !== 'object') return;
    const m = raw as Record<string, unknown>;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
    const x = num(m.x);
    const y = num(m.y);
    const z = num(m.z);
    if (Number.isNaN(x + y + z)) return;
    if (m.scene !== p.scene) return; // paket basi dari adegan sebelumnya
    const now = Date.now();
    const dt = Math.min(2, Math.max(0.05, (now - p.lastStateAt) / 1000));
    // Penumpang Bus Kota hanya bisa diklaim saat berjalan kaki; kendaraan & jetpack dicatat server lewat event tersendiri.
    const riding = m.riding === true && p.mode === 'jalan';
    const mode: MoveMode = riding ? 'penumpang' : p.mode;
    const lim = MODE_LIMITS[mode];
    const maxSpeed = Math.max(lim.maxSpeed, now < p.graceUntil ? p.graceSpeed : 0);
    const horiz = Math.hypot(x - p.x, z - p.z);
    const half = p.scene === 'lobi' ? 46 : p.scene === 'podium' ? 40 : isWorldId(p.scene) ? WORLD_ENV[p.scene].half + 10 : KOTA_WORLD_HALF + 10;
    const tooFast = horiz > maxSpeed * dt * 1.35 + 1.5;
    const outside = Math.abs(x) > half || Math.abs(z) > half || y > lim.maxY + 5;
    const fell = y < -40;
    if (tooFast || outside || fell) {
      p.violations++;
      const back = fell || outside ? this.safeSpawn(p.scene) : { x: p.x, y: p.y, z: p.z };
      if (fell || outside) {
        // jatuh / keluar batas: lepaskan kendaraan agar tidak "terbawa" ke titik aman
        this.releaseVehicle(p);
        p.mode = 'jalan';
      }
      p.x = back.x;
      p.y = back.y;
      p.z = back.z;
      p.tp++;
      p.lastStateAt = now;
      socket.emit(EV.teleport, { ...back, reason: fell || outside ? 'pulih' : 'koreksi', mode: p.mode });
      return;
    }
    p.x = x;
    p.y = y;
    p.z = z;
    p.ry = num(m.ry) || 0;
    p.anim = Math.max(0, Math.min(6, Math.trunc(num(m.anim) || 0)));
    p.riding = riding;
    p.lastStateAt = now;
  }

  // ───────────────────────────── kendaraan, jetpack, lubang dimensi ─────────────────────────────

  /** Kendaraan per dunia per instance (kunci "dunia:instance"). */
  private vehicleSets = new Map<string, Map<string, VehicleStateMsg & { idleSince: number }>>();

  private vehiclesOf(world: SceneId, instance: number) {
    const key = `${world}:${instance}`;
    let set = this.vehicleSets.get(key);
    if (!set) {
      set = new Map();
      if (isWorldId(world))
        for (const v of worldLayout(world).living.vehicles) set.set(v.id, { id: v.id, kind: v.kind, x: v.x, y: v.y, z: v.z, heading: v.heading, color: v.color, driver: null, idleSince: Date.now() });
      this.vehicleSets.set(key, set);
    }
    return set;
  }

  vehicleList(world: SceneId, instance: number): VehicleStateMsg[] {
    return [...this.vehiclesOf(world, instance).values()].map(({ idleSince: _i, ...v }) => v);
  }

  private emitVehicles(world: SceneId, instance: number) {
    if (!isWorldId(world)) return;
    const list = this.vehicleList(world, instance);
    for (const o of this.players.values()) if (o.scene === world && o.instance === instance) o.socket.emit(EV.vehicles, list);
  }

  /** Lepaskan kendaraan yang sedang dikendarai: kendaraan tetap diparkir di posisi terakhir yang sah. */
  private releaseVehicle(p: Player) {
    if (!p.vehicleId) return;
    const v = this.vehiclesOf(p.scene, p.instance).get(p.vehicleId);
    if (v && v.driver === p.socket.id) {
      v.driver = null;
      v.x = p.x;
      // kendaraan air tetap di air (kapal selam di bawah permukaan); pesawat di darat; lainnya di atas tanah
      v.y = v.kind === 'pesawat' ? Math.min(p.y, 0.05) : WATER_VEHICLES.includes(v.kind as VehicleKind) ? Math.min(0, p.y) : Math.max(0, p.y);
      v.z = p.z;
      v.heading = p.ry;
      v.idleSince = Date.now();
    }
    p.graceSpeed = MODE_LIMITS[p.mode].maxSpeed;
    p.graceUntil = Date.now() + 2500;
    p.vehicleId = null;
    p.mode = 'jalan';
    this.emitVehicles(p.scene, p.instance);
  }

  enterVehicle(socket: Socket, id: unknown): { ok: true; vehicle: VehicleStateMsg } | { ok: false; error: string } {
    const p = this.players.get(socket.id);
    if (!p?.student || !isWorldId(p.scene)) return { ok: false, error: 'Tidak ada kendaraan di sini.' };
    if (p.mode !== 'jalan' || p.riding) return { ok: false, error: 'Turun dulu dari kendaraanmu.' };
    if (p.pending) return { ok: false, error: 'Selesaikan soal dulu.' };
    const v = typeof id === 'string' ? this.vehiclesOf(p.scene, p.instance).get(id) : undefined;
    if (!v) return { ok: false, error: 'Kendaraan tidak ditemukan.' };
    if (v.driver && v.driver !== socket.id) {
      if (this.players.has(v.driver)) return { ok: false, error: 'Kendaraan ini sedang dipakai teman.' };
      v.driver = null;
    }
    const spec = VEHICLE_SPEC[v.kind as VehicleKind];
    if (Math.hypot(p.x - v.x, p.z - v.z) > spec.interact + 2 || Math.abs(p.y - v.y) > 3) return { ok: false, error: 'Mendekatlah ke kendaraan.' };
    v.driver = socket.id;
    p.vehicleId = v.id;
    p.vehicleColor = v.color;
    p.mode = v.kind as MoveMode;
    p.x = v.x;
    p.y = v.y;
    p.z = v.z;
    p.ry = v.heading;
    p.lastStateAt = Date.now();
    this.emitVehicles(p.scene, p.instance);
    const { idleSince: _i, ...out } = v;
    return { ok: true, vehicle: out };
  }

  exitVehicle(socket: Socket, raw: unknown): { ok: true; x: number; y: number; z: number } | { ok: false; error: string } {
    const p = this.players.get(socket.id);
    if (!p?.student) return { ok: false, error: 'Belum bergabung.' };
    if (!p.vehicleId) return { ok: true, x: p.x, y: p.y, z: p.z };
    const m = (raw ?? {}) as Record<string, unknown>;
    const n = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
    let x = n(m.x, p.x);
    let y = n(m.y, p.y);
    let z = n(m.z, p.z);
    // Titik turun harus di samping kendaraan (≤ 8 m) — selain itu pakai posisi kendaraan.
    if (Math.hypot(x - p.x, z - p.z) > 8 || Math.abs(y - p.y) > 6) {
      x = p.x;
      y = p.y + 0.5;
      z = p.z;
    }
    this.releaseVehicle(p);
    p.x = x;
    p.y = y;
    p.z = z;
    p.lastStateAt = Date.now();
    return { ok: true, x, y, z };
  }

  setJetpack(socket: Socket, raw: unknown): { ok: true; on: boolean } | { ok: false; error: string } {
    const p = this.players.get(socket.id);
    if (!p?.student || !isWorldId(p.scene)) return { ok: false, error: 'Jetpack tidak tersedia di sini.' };
    const m = (raw ?? {}) as { on?: unknown; stationId?: unknown };
    if (m.on === true) {
      if (p.vehicleId) return { ok: false, error: 'Turun dari kendaraan dulu.' };
      if (!p.hasJetpack) {
        const st = worldLayout(p.scene).living.jetpacks.find((j) => j.id === m.stationId);
        if (!st || Math.hypot(p.x - st.x, p.z - st.z) > 5 || Math.abs(p.y - st.y) > 4) return { ok: false, error: 'Ambil jetpack di Stasiun Jetpack.' };
        p.hasJetpack = true;
      }
      p.mode = 'jetpack';
      return { ok: true, on: true };
    }
    if (p.mode === 'jetpack') {
      p.mode = 'jalan';
      p.graceSpeed = MODE_LIMITS.jetpack.maxSpeed;
      p.graceUntil = Date.now() + 2500;
    }
    return { ok: true, on: false };
  }

  useRift(socket: Socket, riftId: unknown): { ok: true; target: { x: number; y: number; z: number; ry: number }; nama: string } | { ok: false; error: string } {
    const p = this.players.get(socket.id);
    if (!p?.student || !isWorldId(p.scene)) return { ok: false, error: 'Lubang dimensi tidak aktif di sini.' };
    const rifts = worldLayout(p.scene).living.rifts;
    const r = rifts.find((x) => x.id === riftId);
    if (!r) return { ok: false, error: 'Lubang dimensi tidak dikenal.' };
    if (p.vehicleId) return { ok: false, error: 'Turun dari kendaraan sebelum masuk lubang dimensi.' };
    if (p.pending) return { ok: false, error: 'Selesaikan soal dulu.' };
    if (Math.hypot(p.x - r.x, p.z - r.z) > 4 || Math.abs(p.y - r.y) > 4) return { ok: false, error: 'Mendekatlah ke lubang dimensi.' };
    const now = Date.now();
    if (now - p.lastRiftAt < 2500) return { ok: false, error: 'Lubang dimensi sedang mengisi energi…' };
    const dest = rifts.find((x) => x.id === r.to);
    if (!dest) return { ok: false, error: 'Tujuan belum tersedia.' };
    const out = riftExit(dest);
    p.lastRiftAt = now;
    p.x = out.x;
    p.y = out.y;
    p.z = out.z;
    p.ry = out.ry;
    p.tp++;
    p.lastStateAt = now;
    return { ok: true, target: out, nama: dest.nama };
  }

  // ───────────────────────────── toko & tas ─────────────────────────────

  walletOf(s: Student): WalletMsg {
    return { saldo: s.wallet, tas: { ...s.bag } };
  }

  /** Beli barang dari pedagang: dekat pedagang, barang dijual pedagang itu, saldo cukup, tas muat. */
  async buy(socket: Socket, raw: unknown): Promise<({ ok: true; total: number; sisa: number; itemId: string; qty: number } & WalletMsg) | { ok: false; error: string; kurang?: number }> {
    const p = this.players.get(socket.id);
    const s = p?.student;
    if (!p || !s || !isWorldId(p.scene)) return { ok: false, error: 'Tidak ada toko di sini.' };
    if (this.status === 'selesai') return { ok: false, error: 'Permainan sudah selesai.' };
    const m = (raw ?? {}) as { vendorId?: unknown; itemId?: unknown; qty?: unknown };
    const v = worldLayout(p.scene).living.vendors.find((x) => x.id === m.vendorId);
    if (!v || !v.items.length) return { ok: false, error: 'Pedagang ini tidak berjualan.' };
    if (Math.hypot(p.x - v.x, p.z - v.z) > SHOP.jarakBeli || Math.abs(p.y - v.y) > 3) return { ok: false, error: 'Mendekatlah ke pedagang untuk membeli.' };
    const now = Date.now();
    s.buyTimes = s.buyTimes.filter((t) => now - t < 60_000);
    if (s.buyTimes.length >= SHOP.beliPerMenit) return { ok: false, error: 'Pelan-pelan belanjanya ya!' };
    const chk = checkBuy(s.wallet, s.bag, v.items, m.itemId, m.qty);
    if (!chk.ok) return chk;
    const itemId = m.itemId as string;
    const qty = m.qty as number;
    s.buyTimes.push(now);
    // Ubah status di memori SEBELUM await → dua pembelian serentak tidak bisa memakai saldo yang sama.
    const before = { wallet: s.wallet, bag: { ...s.bag } };
    s.wallet = chk.sisa;
    s.bag[itemId] = (s.bag[itemId] ?? 0) + qty;
    try {
      await tx(async (c) => {
        await c.query('UPDATE session_roster SET wallet = $2, inventory = $3 WHERE id = $1', [s.rosterId, s.wallet, JSON.stringify(s.bag)]);
        await c.query(
          'INSERT INTO purchases (session_id, roster_id, vendor_id, item_id, qty, unit_price, total, wallet_after) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
          [this.id, s.rosterId, v.id, itemId, qty, CATALOG[itemId]!.harga, chk.total, s.wallet],
        );
      });
    } catch (e) {
      s.wallet = before.wallet;
      s.bag = before.bag;
      throw e;
    }
    this.pushTeacher();
    return { ok: true, total: chk.total, sisa: chk.sisa, itemId, qty, ...this.walletOf(s) };
  }

  /** Pakai makanan/minuman/buah dari tas (efek: energi jetpack penuh di klien). */
  async useItem(socket: Socket, raw: unknown): Promise<({ ok: true; itemId: string; efek: 'energi' } & WalletMsg) | { ok: false; error: string }> {
    const s = this.players.get(socket.id)?.student;
    if (!s) return { ok: false, error: 'Belum bergabung.' };
    const itemId = (raw as { itemId?: unknown } | null)?.itemId;
    const it = typeof itemId === 'string' ? CATALOG[itemId] : undefined;
    if (!it || !(s.bag[it.id]! > 0)) return { ok: false, error: 'Barang ini tidak ada di tasmu.' };
    if (!isConsumable(it.kategori)) return { ok: false, error: `${it.nama} disimpan sebagai koleksi.` };
    const before = { ...s.bag };
    s.bag[it.id]!--;
    if (!s.bag[it.id]) delete s.bag[it.id];
    try {
      await query('UPDATE session_roster SET inventory = $2 WHERE id = $1', [s.rosterId, JSON.stringify(s.bag)]);
    } catch (e) {
      s.bag = before;
      throw e;
    }
    return { ok: true, itemId: it.id, efek: 'energi', ...this.walletOf(s) };
  }

  // ───────────────────────────── hadiah & tukar barang (perlu persetujuan) ─────────────────────────────

  /** Permintaan yang masih menunggu (+ yang baru selesai, untuk dikirim ulang ke klien). Sumber kebenaran: memori; DB untuk ketahanan. */
  private offers = new Map<string, ItemOffer & { fromRoster: string; toRoster: string }>();
  private pairCooldown = new Map<string, number>();

  private studentByRoster(id: string): Student | undefined {
    for (const st of this.students.values()) if (st.rosterId === id) return st;
    return undefined;
  }

  private playerOf(s: Student | undefined): Player | undefined {
    return s?.socketId ? this.players.get(s.socketId) : undefined;
  }

  private offerView(o: ItemOffer & { fromRoster?: string; toRoster?: string }): ItemOffer {
    const { fromRoster: _f, toRoster: _t, ...v } = o;
    return { ...v, dari: { ...v.dari }, ke: { ...v.ke }, give: { ...v.give }, want: v.want ? { ...v.want } : null };
  }

  /** Kirim status permintaan ke pemberi & penerima yang sedang online. */
  private emitOffer(o: ItemOffer & { fromRoster: string; toRoster: string }) {
    const view = this.offerView(o);
    for (const r of [o.fromRoster, o.toRoster]) this.playerOf(this.studentByRoster(r))?.socket.emit(EV.offers, [view]);
  }

  /** Permintaan menunggu yang melibatkan siswa ini (dikirim saat masuk/tersambung ulang → pop-up muncul lagi). */
  pendingOffersFor(s: Student): ItemOffer[] {
    return [...this.offers.values()].filter((o) => o.status === 'menunggu' && (o.fromRoster === s.rosterId || o.toRoster === s.rosterId)).map((o) => this.offerView(o));
  }

  /** Buat permintaan hadiah/tukar: barang pemberi DITAHAN (escrow) sampai dijawab. */
  async createOffer(socket: Socket, raw: unknown): Promise<({ ok: true; offer: ItemOffer } & WalletMsg) | { ok: false; error: string }> {
    const p = this.players.get(socket.id);
    const s = p?.student;
    if (!p || !s || !isWorldId(p.scene)) return { ok: false, error: 'Memberi & menukar barang hanya bisa di dalam dunia permainan.' };
    if (this.status === 'selesai') return { ok: false, error: 'Permainan sudah selesai.' };
    const m = (raw ?? {}) as { toId?: unknown; kind?: unknown };
    const kind = m.kind === 'tukar' ? 'tukar' : 'hadiah';
    if (kind === 'hadiah' && !this.settings.allowGifts) return { ok: false, error: 'Fitur memberi barang sedang dinonaktifkan guru.' };
    if (kind === 'tukar' && !this.settings.allowTrades) return { ok: false, error: 'Fitur tukar barang sedang dinonaktifkan guru.' };
    if (typeof m.toId !== 'string' || m.toId === socket.id) return { ok: false, error: 'Pilih teman yang akan diberi.' };
    const q = this.players.get(m.toId);
    const t = q?.student;
    if (!q || !t || t === s || t.kicked || !t.approved) return { ok: false, error: 'Temanmu sedang tidak ada di dekatmu.' };
    if (q.scene !== p.scene || q.instance !== p.instance || Math.hypot(q.x - p.x, q.z - p.z) > SHOP.jarakBeri || Math.abs(q.y - p.y) > 3)
      return { ok: false, error: `Dekati ${t.nama} (paling jauh ${SHOP.jarakBeri} m).` };
    const now = Date.now();
    s.giveTimes = s.giveTimes.filter((x) => now - x < 60_000);
    if (s.giveTimes.length >= SHOP.beriPerMenit) return { ok: false, error: 'Pelan-pelan ya! Coba lagi sebentar lagi.' };
    const mine = [...this.offers.values()].filter((o) => o.status === 'menunggu' && o.fromRoster === s.rosterId);
    if (mine.length >= OFFER.maxPendingFromGiver) return { ok: false, error: 'Tunggu jawaban temanmu dulu sebelum mengirim lagi.' };
    if (mine.some((o) => o.toRoster === t.rosterId)) return { ok: false, error: `Permintaanmu ke ${t.nama} masih menunggu jawaban.` };
    const cool = this.pairCooldown.get(`${s.rosterId}>${t.rosterId}`) ?? 0;
    if (now < cool) return { ok: false, error: `Tunggu ${Math.ceil((cool - now) / 1000)} detik sebelum mengirim lagi ke ${t.nama}.` };
    const parsed = parseOffer(raw, s.bag);
    if (!parsed.ok) return parsed;
    s.giveTimes.push(now);
    const id = crypto.randomUUID();
    const o: ItemOffer & { fromRoster: string; toRoster: string } = {
      id,
      kind: parsed.kind,
      status: 'menunggu',
      dari: { absen: s.absen, nama: s.nama, karakter: s.avatar.karakter },
      ke: { absen: t.absen, nama: t.nama, karakter: t.avatar.karakter },
      give: parsed.give,
      want: parsed.want,
      createdAt: now,
      expiresAt: now + OFFER_TTL,
      resolvedAt: null,
      reason: null,
      fromRoster: s.rosterId,
      toRoster: t.rosterId,
    };
    // escrow: kurangi tas pemberi sekarang (sinkron, sebelum await) → barang yang sama tidak bisa ditawarkan dua kali
    const before = { ...s.bag };
    s.bag[o.give.itemId]! -= o.give.qty;
    if (!s.bag[o.give.itemId]) delete s.bag[o.give.itemId];
    this.offers.set(id, o);
    try {
      await tx(async (c) => {
        await c.query('UPDATE session_roster SET inventory = $2 WHERE id = $1', [s.rosterId, JSON.stringify(s.bag)]);
        await c.query(
          `INSERT INTO item_offers (id, session_id, kind, from_roster, to_roster, give_item, give_qty, want_item, want_qty, expires_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [id, this.id, o.kind, o.fromRoster, o.toRoster, o.give.itemId, o.give.qty, o.want?.itemId ?? null, o.want?.qty ?? null, new Date(o.expiresAt)],
        );
      });
    } catch (e) {
      s.bag = before;
      this.offers.delete(id);
      throw e;
    }
    q.socket.emit(EV.offers, [this.offerView(o)]);
    this.pushTeacher();
    return { ok: true, offer: this.offerView(o), ...this.walletOf(s) };
  }

  /**
   * Akhiri permintaan tanpa memindahkan barang (ditolak/dibatalkan/kedaluwarsa): barang tahanan kembali ke pemberi.
   * Idempoten: status diubah sinkron di memori; di DB hanya bila masih 'menunggu'.
   */
  private async closeOffer(o: ItemOffer & { fromRoster: string; toRoster: string }, status: 'ditolak' | 'dibatalkan' | 'kedaluwarsa', reason: string | null) {
    if (o.status !== 'menunggu') return false;
    const giver = this.studentByRoster(o.fromRoster);
    o.status = status;
    o.resolvedAt = Date.now();
    o.reason = reason;
    if (giver) giver.bag[o.give.itemId] = (giver.bag[o.give.itemId] ?? 0) + o.give.qty;
    if (status !== 'dibatalkan') this.pairCooldown.set(`${o.fromRoster}>${o.toRoster}`, Date.now() + OFFER.pairCooldownMs);
    await tx(async (c) => {
      const r = await c.query("UPDATE item_offers SET status = $2, reason = $3, resolved_at = now() WHERE id = $1 AND status = 'menunggu' RETURNING give_qty", [o.id, status, reason]);
      // Kembalikan barang di DB hanya bila baris ini yang mengubah status (tidak pernah dikembalikan dua kali)
      if (r.rowCount && giver) await c.query('UPDATE session_roster SET inventory = $2 WHERE id = $1', [giver.rosterId, JSON.stringify(giver.bag)]);
    });
    const gp = this.playerOf(giver);
    if (giver && gp) gp.socket.emit(EV.wallet, this.walletOf(giver));
    this.emitOffer(o);
    this.offers.delete(o.id);
    this.pushTeacher();
    return true;
  }

  /** Penerima menjawab TERIMA / TOLAK. Jawaban kedua untuk permintaan yang sama tidak diproses lagi. */
  async respondOffer(socket: Socket, raw: unknown): Promise<({ ok: true; offer: ItemOffer } & WalletMsg) | { ok: false; error: string }> {
    const s = this.players.get(socket.id)?.student;
    if (!s) return { ok: false, error: 'Belum bergabung.' };
    const m = (raw ?? {}) as { id?: unknown; accept?: unknown };
    const o = typeof m.id === 'string' ? this.offers.get(m.id) : undefined;
    if (!o || o.toRoster !== s.rosterId) return { ok: false, error: 'Permintaan ini sudah tidak berlaku.' };
    if (o.status !== 'menunggu') return { ok: false, error: 'Permintaan ini sudah dijawab.' };
    if (Date.now() > o.expiresAt) {
      await this.closeOffer(o, 'kedaluwarsa', null);
      return { ok: false, error: 'Permintaan ini sudah kedaluwarsa.' };
    }
    if (m.accept !== true) {
      await this.closeOffer(o, 'ditolak', null);
      return { ok: true, offer: this.offerView(o), ...this.walletOf(s) };
    }
    if ((o.kind === 'hadiah' && !this.settings.allowGifts) || (o.kind === 'tukar' && !this.settings.allowTrades)) {
      await this.closeOffer(o, 'dibatalkan', 'Fitur dinonaktifkan guru.');
      return { ok: false, error: 'Fitur ini baru saja dinonaktifkan guru. Barang dikembalikan ke pemberi.' };
    }
    const giver = this.studentByRoster(o.fromRoster);
    if (!giver) return { ok: false, error: 'Pemberi tidak ditemukan.' };
    const chk = canAccept(o, s.bag);
    if (!chk.ok) return chk; // permintaan tetap menunggu: penerima bisa membuang barang dulu atau menolak
    if (o.want && bagCount(giver.bag) + o.want.qty > SHOP.maksIsiTas) return { ok: false, error: `Tas ${giver.nama} penuh, pertukaran belum bisa dilakukan.` };
    // pindahkan barang (sinkron), lalu simpan atomik; status 'menunggu' → 'diterima' hanya sekali
    const before = { to: { ...s.bag }, from: { ...giver.bag } };
    o.status = 'diterima';
    o.resolvedAt = Date.now();
    s.bag[o.give.itemId] = (s.bag[o.give.itemId] ?? 0) + o.give.qty;
    if (o.want) {
      s.bag[o.want.itemId]! -= o.want.qty;
      if (!s.bag[o.want.itemId]) delete s.bag[o.want.itemId];
      giver.bag[o.want.itemId] = (giver.bag[o.want.itemId] ?? 0) + o.want.qty;
    }
    try {
      await tx(async (c) => {
        const r = await c.query("UPDATE item_offers SET status = 'diterima', resolved_at = now() WHERE id = $1 AND status = 'menunggu' RETURNING id", [o.id]);
        if (!r.rowCount) throw new Error('offer-sudah-diproses');
        await c.query('UPDATE session_roster SET inventory = $2 WHERE id = $1', [s.rosterId, JSON.stringify(s.bag)]);
        if (o.want) await c.query('UPDATE session_roster SET inventory = $2 WHERE id = $1', [giver.rosterId, JSON.stringify(giver.bag)]);
      });
    } catch (e) {
      s.bag = before.to;
      giver.bag = before.from;
      if ((e as Error).message === 'offer-sudah-diproses') {
        this.offers.delete(o.id);
        return { ok: false, error: 'Permintaan ini sudah dijawab.' };
      }
      o.status = 'menunggu';
      o.resolvedAt = null;
      throw e;
    }
    const gp = this.playerOf(giver);
    if (gp) {
      gp.socket.emit(EV.wallet, this.walletOf(giver));
      if (o.want) gp.socket.emit(EV.gift, { dari: s.nama, itemId: o.want.itemId, qty: o.want.qty });
    }
    socket.emit(EV.gift, { dari: giver.nama, itemId: o.give.itemId, qty: o.give.qty });
    this.emitOffer(o);
    this.offers.delete(o.id);
    this.pushTeacher();
    return { ok: true, offer: this.offerView(o), ...this.walletOf(s) };
  }

  /** Pemberi membatalkan permintaan yang belum dijawab → barang kembali. */
  async cancelOffer(socket: Socket, raw: unknown): Promise<({ ok: true; offer: ItemOffer } & WalletMsg) | { ok: false; error: string }> {
    const s = this.players.get(socket.id)?.student;
    if (!s) return { ok: false, error: 'Belum bergabung.' };
    const id = (raw as { id?: unknown } | null)?.id;
    const o = typeof id === 'string' ? this.offers.get(id) : undefined;
    if (!o || o.fromRoster !== s.rosterId) return { ok: false, error: 'Permintaan ini sudah tidak berlaku.' };
    if (!(await this.closeOffer(o, 'dibatalkan', 'Dibatalkan pemberi.'))) return { ok: false, error: 'Permintaan ini sudah dijawab.' };
    return { ok: true, offer: this.offerView(o), ...this.walletOf(s) };
  }

  /** Lihat isi tas teman di dekat (untuk memilih barang yang diminta dalam tukar barang). */
  peekBag(socket: Socket, raw: unknown): { ok: true; nama: string; tas: Bag } | { ok: false; error: string } {
    const p = this.players.get(socket.id);
    const q = this.players.get(String((raw as { toId?: unknown } | null)?.toId ?? ''));
    if (!p?.student || !q?.student || q === p) return { ok: false, error: 'Temanmu tidak ditemukan.' };
    if (!this.settings.allowTrades) return { ok: false, error: 'Fitur tukar barang sedang dinonaktifkan guru.' };
    if (q.scene !== p.scene || Math.hypot(q.x - p.x, q.z - p.z) > SHOP.jarakBeri + 1) return { ok: false, error: `Dekati ${q.student.nama} dulu.` };
    return { ok: true, nama: q.student.nama, tas: { ...q.student.bag } };
  }

  /** Dipanggil tiap detik: permintaan yang lewat batas waktu → kedaluwarsa (barang kembali). */
  private async expireOffers() {
    const now = Date.now();
    for (const o of [...this.offers.values()]) if (o.status === 'menunggu' && now > o.expiresAt) await this.closeOffer(o, 'kedaluwarsa', null).catch((e) => console.error('[offer]', e));
  }

  /** Guru mematikan fitur: permintaan yang menunggu dibatalkan dengan aman (barang kembali ke pemberi). */
  private async cancelOffersOf(kind: 'hadiah' | 'tukar', reason: string) {
    for (const o of [...this.offers.values()]) if (o.status === 'menunggu' && o.kind === kind) await this.closeOffer(o, 'dibatalkan', reason).catch((e) => console.error('[offer]', e));
  }

  /** Setelah server dimulai ulang: permintaan 'menunggu' di DB dikembalikan ke pemberi (tidak ada barang hilang). */
  async recoverOffers() {
    const r = await query<{ id: string; from_roster: string; give_item: string; give_qty: number }>("SELECT id, from_roster, give_item, give_qty FROM item_offers WHERE session_id = $1 AND status = 'menunggu'", [this.id]);
    for (const row of r.rows) {
      await tx(async (c) => {
        const u = await c.query("UPDATE item_offers SET status = 'kedaluwarsa', reason = 'Server dimulai ulang', resolved_at = now() WHERE id = $1 AND status = 'menunggu' RETURNING id", [row.id]);
        const giver = this.studentByRoster(row.from_roster);
        if (u.rowCount && giver) {
          giver.bag[row.give_item] = (giver.bag[row.give_item] ?? 0) + row.give_qty;
          await c.query('UPDATE session_roster SET inventory = $2 WHERE id = $1', [giver.rosterId, JSON.stringify(giver.bag)]);
        }
      });
    }
    return r.rows.length;
  }

  /** Riwayat hadiah & tukar untuk Dashboard Guru. */
  async offerHistory(limit = 300) {
    const r = await query<{ id: string; kind: string; status: string; dari: string; dari_absen: number; ke: string; ke_absen: number; give_item: string; give_qty: number; want_item: string | null; want_qty: number | null; reason: string | null; created_at: Date; resolved_at: Date | null }>(
      `SELECT o.id, o.kind, o.status, f.nickname AS dari, f.absen AS dari_absen, t.nickname AS ke, t.absen AS ke_absen,
              o.give_item, o.give_qty, o.want_item, o.want_qty, o.reason, o.created_at, o.resolved_at
         FROM item_offers o JOIN session_roster f ON f.id = o.from_roster JOIN session_roster t ON t.id = o.to_roster
        WHERE o.session_id = $1 ORDER BY o.created_at DESC LIMIT $2`,
      [this.id, limit],
    );
    return r.rows;
  }

  /** Kendaraan yang ditinggal jauh dari tempat parkirnya > 4 menit kembali sendiri (tidak menumpuk/terjebak). */
  private tidyVehicles() {
    const now = Date.now();
    for (const [key, set] of this.vehicleSets) {
      const [world, instS] = key.split(':') as [SceneId, string];
      const inst = Number(instS);
      const home = new Map(isWorldId(world) ? worldLayout(world).living.vehicles.map((v) => [v.id, v]) : []);
      let changed = false;
      for (const v of set.values()) {
        if (v.driver && !this.players.has(v.driver)) {
          v.driver = null;
          v.idleSince = now;
          changed = true;
        }
        const h = home.get(v.id);
        if (!v.driver && h && now - v.idleSince > 240_000 && Math.hypot(v.x - h.x, v.z - h.z) > 3) {
          v.x = h.x;
          v.y = h.y;
          v.z = h.z;
          v.heading = h.heading;
          changed = true;
        }
      }
      if (changed) this.emitVehicles(world, inst);
    }
  }

  safeSpawn(scene: SceneId) {
    if (scene === 'lobi') return { ...buildLobby().spawnPoint };
    if (scene === 'podium') return { x: 0, y: 0.2, z: 14 };
    return { ...worldLayout(scene).spawnPoint };
  }

  emote(socket: Socket, id: unknown) {
    const p = this.players.get(socket.id);
    if (!p || typeof id !== 'number' || id < 0 || id > EMOTE_MAX) return;
    p.emote = Math.trunc(id);
    p.emoteUntil = Date.now() + (id > 5 ? KEGIATAN_MS : 3000);
  }

  useLift(socket: Socket, liftId: unknown) {
    const p = this.players.get(socket.id);
    if (!p?.student || !isWorldId(p.scene)) return { ok: false, error: 'Tidak ada lift di sini.' };
    const lift = worldLayout(p.scene).lifts.find((l) => l.id === liftId);
    if (!lift) return { ok: false, error: 'Lift tidak ditemukan.' };
    if (Math.hypot(p.x - lift.x, p.z - lift.z) > LIMITS.interactDistance + 2) return { ok: false, error: 'Mendekatlah ke lift.' };
    if (lift.locked && p.student.correct < 3) return { ok: false, error: 'Lift terkunci. Jawab 3 soal dengan benar untuk membukanya.' };
    if (p.vehicleId) return { ok: false, error: 'Turun dari kendaraan dulu.' };
    p.x = lift.target.x;
    p.y = lift.target.y;
    p.z = lift.target.z;
    p.tp++;
    p.lastStateAt = Date.now();
    return { ok: true, target: lift.target };
  }

  // ───────────────────────────── titik soal ─────────────────────────────

  private ensureWorld(w: WorldId): WorldPoints {
    let wp = this.worlds.get(w);
    if (wp) return wp;
    wp = { active: new Map(), cooldown: new Map(), pool: [], poolExhausted: false, poolLoading: null };
    this.worlds.set(w, wp);
    if (this.missions) {
      for (const m of this.missions.values()) if (m.world === w) wp.active.set(m.pointId, { ...m.spawn, id: m.pointId, surprise: false });
      return wp;
    }
    const spawns = worldLayout(w).spawns;
    // Kepadatan: aktifkan sebagian titik di tiap zona (dipilih acak, merata per zona)
    const byZone = new Map<string, SpawnMarker[]>();
    for (const s of spawns) {
      if (s.always) wp.active.set(s.id, { ...s, surprise: false });
      else byZone.set(s.zone, [...(byZone.get(s.zone) ?? []), s]);
    }
    for (const list of byZone.values()) {
      const n = Math.max(4, Math.round(list.length * this.settings.density));
      for (const i of shuffled(list.length).slice(0, n)) {
        const s = list[i]!;
        wp.active.set(s.id, { ...s, surprise: false });
      }
    }
    return wp;
  }

  /** Susun titik misi dari soal sesi ini (dipanggil saat sesi dimuat, dimulai, atau pengaturan soalnya berubah). */
  async prepareMissions() {
    if (this.settings.questionMode !== 'misi') {
      this.missions = null;
      return;
    }
    const worlds = this.settings.worlds.filter((w) => AVAILABLE_WORLDS.has(w));
    const list = await missionQuestions(this.teacherId, this.poolFilter(), worlds);
    this.missions = new Map(planMissions(this.id, list, worlds).map((m) => [m.pointId, m]));
    this.hilang.clear();
    this.susunan.clear();
    this.worlds.clear();
  }

  /** Soal di sebuah titik misi untuk siswa ini. */
  private soalDi(s: Student, m: Mission): string {
    if (!this.settings.acakSoal || !this.missions) return m.questionId;
    let peta = this.susunan.get(s.rosterId);
    if (!peta) this.susunan.set(s.rosterId, (peta = acakMisi(`${this.id}:${s.rosterId}`, [...this.missions.values()])));
    return peta.get(m.pointId) ?? m.questionId;
  }
  private titikSoal(s: Student, questionId: string) {
    return [...(this.missions?.values() ?? [])].find((m) => this.soalDi(s, m) === questionId)?.pointId;
  }

  /** Setelah server dimulai ulang: misi yang sudah selesai & percobaan yang terpakai dipulihkan dari jawaban tersimpan. */
  async restoreMissions() {
    if (!this.missions) return;
    const r = await query<{ roster_id: string; question_id: string; ok: boolean; tries: number }>(
      'SELECT roster_id, question_id, bool_or(correct) AS ok, max(attempt)::int AS tries FROM answers WHERE session_id = $1 AND question_id IS NOT NULL GROUP BY 1, 2',
      [this.id],
    );
    const byId = new Map([...this.students.values()].map((s) => [s.rosterId, s]));
    for (const a of r.rows) {
      const s = byId.get(a.roster_id);
      const pt = s && this.titikSoal(s, a.question_id);
      if (!s || !pt) continue;
      s.tries.set(a.question_id, a.tries);
      if (a.ok || a.tries >= 2 || !this.settings.secondChance) s.done.set(pt, Date.now());
    }
  }

  /** Soal milik titik misi. Soal yang dihapus guru di tengah permainan: titiknya dihilangkan untuk semua siswa. */
  private async missionQuestion(s: Student, m: Mission): Promise<QuestionRecord | null> {
    const id = this.soalDi(s, m);
    const have = this.missionBank.get(id);
    if (have) return have;
    const q = await getQuestion(this.teacherId, id);
    if (q) this.missionBank.set(q.id, q);
    else {
      this.hilang.add(id);
      for (const p of this.players.values()) {
        const wp = p.student && isWorldId(p.scene) ? this.worlds.get(p.scene) : undefined;
        if (wp) p.socket.emit(EV.points, { world: p.scene, points: this.pointList(wp, p.student!) });
      }
      this.broadcastState();
    }
    return q;
  }

  private missionsLeft(s: Student) {
    return this.missions ? [...this.missions.values()].filter((m) => !s.done.has(m.pointId) && !this.hilang.has(this.soalDi(s, m))).length : 1;
  }

  /** Misi yang belum selesai per dunia, supaya siswa tahu lubang dimensi mana yang harus dimasuki. */
  private sisaMisi(s: Student): MisiSisa | undefined {
    if (!this.missions) return undefined;
    const out: MisiSisa = {};
    for (const m of this.missions.values()) if (!s.done.has(m.pointId) && !this.hilang.has(this.soalDi(s, m))) out[m.world] = (out[m.world] ?? 0) + 1;
    return out;
  }

  private playTime(s: Student) {
    return Math.round(s.playMs + (this.clockRuns(s) ? Math.max(0, Math.min(5000, Date.now() - this.lastTickAt)) : 0));
  }

  /** Waktu siswa berjalan sejak pertama kali masuk dunia sampai semua misinya selesai. */
  private clockRuns(s: Student) {
    if (this.status !== 'berjalan' || !s.socketId || !this.missionsLeft(s)) return false;
    return s.playMs > 0 || isWorldId(this.players.get(s.socketId)?.scene ?? 'lobi');
  }

  private pointList(w: WorldPoints, s?: Student): ActivePoint[] {
    const ada = (id: string) => {
      const m = this.hilang.size && s ? this.missions?.get(id) : undefined;
      return !m || !this.hilang.has(this.soalDi(s!, m));
    };
    return [...w.active.values()].filter((x) => ada(x.id)).map((s) => ({ id: s.id, x: s.x, y: s.y, z: s.z, zone: s.zone, object: s.object, hidden: s.hidden, surprise: s.surprise, done: false, ...(this.missions ? { misi: true } : {}) }));
  }

  private doneList(s: Student): string[] {
    const now = Date.now();
    const out: string[] = [];
    for (const [id, t] of s.done) {
      if (!this.missions && this.settings.pointMode === 'daurulang' && now - t > 90_000) s.done.delete(id);
      else out.push(id);
    }
    return out;
  }

  private async nextQuestion(w: WorldId, wp: WorldPoints, s: Student, preferSubject: string | null = null): Promise<QuestionRecord | null> {
    for (let round = 0; round < 50; round++) {
      const pool = wp.pool;
      // Misi kontekstual (mis. pedagang pasar → Matematika): utamakan mapel yang cocok bila ada di bank soal guru.
      if (preferSubject && pool.length) {
        const pick = pool.find((q) => q.subject === preferSubject && !s.seen.has(q.id));
        if (pick) return pick;
      }
      if (pool.length) {
        for (let k = 0; k < pool.length; k++) {
          const q = pool[(s.cursor + k) % pool.length]!;
          if (!s.seen.has(q.id)) {
            s.cursor = (s.cursor + k + 1) % pool.length;
            return q;
          }
        }
      }
      if (!wp.poolExhausted) {
        if (!wp.poolLoading) {
          wp.poolLoading = loadQuestionPage(this.teacherId, this.id, {
            ...this.poolFilter(),
            world: w,
            limit: POOL_PAGE,
            offset: wp.pool.length,
          }).then((page) => {
            wp.pool.push(...page);
            if (page.length < POOL_PAGE) wp.poolExhausted = true;
          }).finally(() => (wp.poolLoading = null)); // gagal sekali: permintaan berikutnya memuat lagi
        }
        await wp.poolLoading;
        continue;
      }
      if (this.settings.allowRepeat && pool.length) {
        for (const q of pool) s.seen.delete(q.id);
        continue;
      }
      return null;
    }
    return null;
  }

  async interact(socket: Socket, pointId: unknown): Promise<{ ok: true; question: PublicQuestion } | { ok: false; error: string }> {
    const p = this.players.get(socket.id);
    if (!p?.student) return { ok: false, error: 'Pilih identitas dahulu.' };
    if (this.status !== 'berjalan') return { ok: false, error: this.status === 'jeda' ? 'Permainan sedang dijeda guru.' : 'Permainan belum berjalan.' };
    if (!isWorldId(p.scene)) return { ok: false, error: 'Tidak ada soal di sini.' };
    if (p.student.locked) return { ok: false, error: TERKUNCI };
    const now = Date.now();
    p.interactTimes = p.interactTimes.filter((t) => now - t < 60_000);
    if (p.interactTimes.length >= LIMITS.questionRequestsPerMinute) return { ok: false, error: 'Pelan-pelan ya! Coba lagi sebentar lagi.' };
    if (p.pending) return { ok: true, question: this.toPublic(p.pending) };
    const wp = this.ensureWorld(p.scene);
    const pt = typeof pointId === 'string' ? wp.active.get(pointId) : undefined;
    if (!pt) return { ok: false, error: 'Titik soal ini sudah tidak aktif.' };
    if (Math.hypot(p.x - pt.x, p.z - pt.z) > LIMITS.interactDistance + 1.5 || Math.abs(p.y - pt.y) > 4) return { ok: false, error: 'Mendekatlah ke objek.' };
    this.doneList(p.student);
    if (p.student.done.has(pt.id)) return { ok: false, error: 'Kamu sudah menyelesaikan titik ini.' };
    if (this.settings.questionMode === 'jumlah' && p.student.answered >= this.settings.questionCount)
      return { ok: false, error: `Hebat! Kamu sudah menjawab ${this.settings.questionCount} soal.` };
    const mission = this.missions?.get(pt.id);
    const world = p.scene;
    const student = p.student;
    const q = mission ? await this.missionQuestion(student, mission) : await this.nextQuestion(world, wp, student, pt.always ? pt.subject : null);
    if (!q) return { ok: false, error: mission ? 'Misi ini sudah ditutup gurumu. Ayo ke misi lain!' : 'Semua soal sudah kamu jawab. Hebat!' };
    // keadaan bisa berubah selama soal dimuat (ketukan ganda, pindah dunia, terputus)
    if (p.pending) return { ok: true, question: this.toPublic(p.pending) };
    if (student.locked) return { ok: false, error: TERKUNCI };
    if (p.student !== student || p.scene !== world) return { ok: false, error: 'Mendekatlah ke objek.' };
    p.interactTimes.push(now);
    student.tertunda = null;
    student.seen.add(q.id);
    const pend: Pending = {
      token: crypto.randomBytes(12).toString('base64url'),
      question: q,
      pointId: pt.id,
      world,
      zone: pt.zone,
      attempt: mission ? Math.min(2, (student.tries.get(q.id) ?? 0) + 1) : 1,
      shownAt: now,
      optionPerm: this.settings.acakOpsi !== false && (q.type === 'pg' || q.type === 'pgk') ? shuffled(q.options.length) : null,
      rightOrder: q.type === 'jodoh' ? shuffled(q.right.length) : null,
      hidden: pt.hidden,
      surprise: pt.surprise,
    };
    p.pending = pend;
    return { ok: true, question: this.toPublic(pend) };
  }

  private toPublic(pd: Pending): PublicQuestion {
    const q = pd.question;
    const zone = findZone(pd.zone);
    return {
      token: pd.token,
      type: q.type,
      typeLabel: QUESTION_TYPE_LABEL[q.type],
      subject: q.subject,
      topic: q.topic,
      prompt: q.prompt,
      options: pd.optionPerm ? pd.optionPerm.map((i) => q.options[i]!) : q.options,
      right: pd.rightOrder ? pd.rightOrder.map((i) => q.right[i]!) : q.type === 'kategori' ? q.right : [],
      points: this.basePointsFor(q),
      attempt: pd.attempt,
      location: zone?.nama ?? pd.zone,
      object: pd.pointId,
      surprise: pd.surprise,
      ...(q.image ? { image: q.image } : {}),
      ...(q.stimulus ? { stimulus: q.stimulus } : {}),
      ...(q.optionImages?.some(Boolean) ? { optionImages: q.options.map((_, i) => q.optionImages![pd.optionPerm ? pd.optionPerm[i]! : i] ?? null) } : {}),
    };
  }

  private basePointsFor(q: QuestionRecord) {
    // Mode Misi: nilai persis seperti kolom `poin` di berkas guru
    return this.missions ? Math.round(q.points) : Math.round((q.points * this.settings.basePoints) / 100);
  }

  closeQuestion(socket: Socket) {
    const p = this.players.get(socket.id);
    if (p?.student) p.student.tertunda = null;
    if (p) p.pending = null; // soal yang ditutup tetap dihitung "terlihat" (tidak diulang)
  }

  async answer(socket: Socket, raw: unknown): Promise<{ ok: true; result: AnswerResultMsg } | { ok: false; error: string }> {
    const p = this.players.get(socket.id);
    if (!p?.student) return { ok: false, error: 'Pilih identitas dahulu.' };
    if (p.student.locked) return { ok: false, error: TERKUNCI };
    const msg = (raw ?? {}) as { token?: unknown; answer?: unknown; ke?: unknown };
    const lalu = p.student.terakhir;
    if (lalu && msg.token === lalu.token && msg.ke === lalu.ke) {
      await lalu.simpan;
      return { ok: true, result: lalu.hasil };
    }
    if (this.status !== 'berjalan') return { ok: false, error: this.status === 'jeda' ? 'Permainan sedang dijeda guru. Jawab lagi setelah dilanjutkan.' : 'Permainan tidak sedang berjalan.' };
    const lama = p.student.tertunda;
    if (lama && msg.token === lama.token && lama.world === p.scene && !p.student.done.has(lama.pointId)) p.pending = lama;
    const pd = p.pending;
    if (!pd || msg.token !== pd.token) return { ok: false, error: 'Soal ini sudah tidak berlaku. Tutup, lalu buka lagi misinya.' };
    p.student.tertunda = null;
    const q = pd.question;
    const count = q.options.length; // dipakai tipe berpilihan; diabaikan untuk B/S & isian
    const ans = parseAnswer(msg.answer, q.type, count);
    if (!ans) return { ok: false, error: 'Bentuk jawaban tidak valid.' };
    const mapped: AnswerPayload = ans.type === 'pg' && pd.optionPerm ? { type: 'pg', index: pd.optionPerm[ans.index]! } : ans.type === 'pgk' && pd.optionPerm ? { type: 'pgk', indices: ans.indices.map((i) => pd.optionPerm![i]!) } : ans;
    const correct = checkAnswer(q.key, mapped, pd.rightOrder ?? undefined);
    const s = p.student;
    const ke = pd.attempt;
    const now = Date.now();
    const elapsed = now - pd.shownAt;
    let points = 0;
    let breakdown;
    const finalAttempt = correct || pd.attempt >= 2 || !this.settings.secondChance;
    if (correct) {
      s.streak++;
      breakdown = computeScore(
        {
        basePoints: this.basePointsFor(q),
        attempt: pd.attempt,
        elapsedSeconds: elapsed / 1000,
        hidden: pd.hidden,
        surprise: pd.surprise,
        streakAfter: s.streak,
        },
        this.missions ? MISSION_RULES : undefined,
      );
      points = breakdown.total;
      s.score += points;
      s.correct++;
      s.lastCorrectAt = now;
      s.wallet += SHOP.hadiahBenar; // hadiah uang virtual untuk jual beli (poin tetap terpisah)
    } else if (finalAttempt) {
      s.streak = 0;
      if (this.missions && this.settings.penilaian === 'sebagian') s.score += points = Math.round(this.basePointsFor(q) * bagianBenar(q.key, mapped) * (pd.attempt > 1 ? MISSION_RULES.secondChanceMultiplier : 1));
    }
    if (this.missions) s.tries.set(q.id, pd.attempt);
    if (finalAttempt) {
      if (correct || this.missions) s.finishMs = this.playTime(s);
      s.answered++;
      s.done.set(pd.pointId, now);
      // Misi terakhir: jam berhenti di sini, jadi sisa waktu sejak detak terakhir ikut dicatat (total ≥ waktu selesai)
      if (this.missions && s.finishMs && !this.missionsLeft(s)) s.playMs = s.finishMs;
      p.pending = null;
    } else {
      pd.attempt = 2;
      pd.shownAt = now;
    }
    this.lbDirty = true;
    this.lastActivity = now;
    if (correct && !this.missions && this.settings.pointMode === 'rebutan') this.consumePoint(pd.world, pd.pointId);
    const result: AnswerResultMsg = {
      correct,
      canRetry: !finalAttempt,
      chosen: ans,
      correctAnswer: finalAttempt && !correct ? this.displayKey(pd) : undefined,
      breakdown,
      ...(points && !correct ? { sebagian: points } : {}),
      explanation: finalAttempt ? q.explanation : undefined,
      streak: s.streak,
      totalScore: s.score,
      answeredCorrect: s.correct,
    };
    // Persistensi: setiap percobaan dicatat; skor siswa diperbarui atomik. Nilainya sudah pasti di memori, jadi database yang
    // tersendat tidak menggagalkan jawaban siswa: penyimpanan diulang di belakang layar, dan siswa ditahan paling lama 3 detik.
    const simpan = this.simpanJawaban(s, finalAttempt, [
      this.id,
      s.rosterId,
      q.id,
      pd.pointId,
      pd.world,
      pd.zone,
      JSON.stringify(mapped),
      correct,
      points,
      ke,
      Math.min(elapsed, 2_000_000_000),
      // cuplikan soal saat dijawab: riwayat sesi tidak berubah walau soal di bank diedit/dihapus kemudian
      JSON.stringify({ subject: q.subject, topic: q.topic, prompt: q.prompt, ...(q.stimulus ? { stimulus: q.stimulus } : {}), type: q.type, options: q.options, right: q.right, key: q.key, explanation: q.explanation }),
      new Date(now),
    ]);
    s.terakhir = { token: pd.token, ke, hasil: result, simpan };
    await simpan;
    if (finalAttempt && correct) socket.emit(EV.wallet, this.walletOf(s));
    this.teacher.to(this.teacherRoom).emit(EV.answerFeed, {
      at: now,
      absen: s.absen,
      nama: s.nama,
      subject: q.subject,
      topic: q.topic,
      prompt: plainText(q.prompt).slice(0, 120),
      correct,
      points,
      attempt: ke,
      zone: pd.zone,
      world: pd.world,
    });
    return { ok: true, result };
  }

  private belumTersimpan = new Set<Promise<void>>();
  /** Catat satu percobaan dan skor siswa. Selesai saat tersimpan, atau setelah 3 detik bila database lambat (tetap diulang di belakang layar). */
  private simpanJawaban(s: Student, akhir: boolean, isi: unknown[]): Promise<void> {
    const putaran = s.putaran;
    const kerja: Promise<void> = ulang(async () => {
      if (s.putaran !== putaran) return;
      // waktu jawabannya menjadi penanda: percobaan ulang tidak mencatat jawaban yang sama dua kali
      await query(
        `INSERT INTO answers (session_id, roster_id, question_id, point_id, world, zone, answer, correct, points, attempt, elapsed_ms, question_snapshot, created_at)
         SELECT $1::uuid,$2::uuid,$3::uuid,$4,$5,$6,$7::jsonb,$8::boolean,$9::int,$10::int,$11::int,$12::jsonb,$13::timestamptz
          WHERE NOT EXISTS (SELECT 1 FROM answers WHERE roster_id = $2::uuid AND point_id = $4 AND attempt = $10::int AND created_at = $13::timestamptz)`,
        isi,
      );
      if (akhir)
        await query('UPDATE session_roster SET score = $2, correct = $3, answered = $4, last_correct_at = $5, wallet = $6, play_ms = GREATEST(play_ms, $7), finish_ms = $8 WHERE id = $1', [
          s.rosterId, s.score, s.correct, s.answered, s.lastCorrectAt ? new Date(s.lastCorrectAt) : null, s.wallet, Math.round(s.playMs), s.finishMs,
        ]);
    }, 7)
      .catch((e) => console.error('[jawaban] gagal disimpan', e))
      .finally(() => this.belumTersimpan.delete(kerja));
    this.belumTersimpan.add(kerja);
    return Promise.race([kerja, new Promise<void>((r) => setTimeout(r, 3000).unref())]);
  }

  /** Kunci dalam urutan tampilan siswa (hanya dikirim setelah percobaan terakhir salah). */
  private displayKey(pd: Pending): AnswerPayload {
    const k = pd.question.key;
    switch (k.type) {
      case 'pg':
        return { type: 'pg', index: pd.optionPerm ? pd.optionPerm.indexOf(k.index) : k.index };
      case 'pgk':
        return { type: 'pgk', indices: k.indices.map((i) => (pd.optionPerm ? pd.optionPerm.indexOf(i) : i)) };
      case 'kategori':
        return { type: 'kategori', values: k.values };
      case 'bs':
        return { type: 'bs', value: k.value };
      case 'isian':
        return { type: 'isian', text: k.accepted[0] ?? '' };
      case 'jodoh':
        return { type: 'jodoh', pairs: k.pairs.map((orig) => (pd.rightOrder ? pd.rightOrder.indexOf(orig) : orig)) };
    }
  }

  /** Mode rebutan: titik hilang untuk semua, lalu muncul titik baru di zona yang sama. */
  private consumePoint(w: WorldId, pointId: string) {
    const wp = this.worlds.get(w);
    const pt = wp?.active.get(pointId);
    if (!wp || !pt) return;
    wp.active.delete(pointId);
    wp.cooldown.set(pointId, Date.now() + 30_000);
    const candidates = worldLayout(w).spawns.filter((s) => s.zone === pt.zone && !wp.active.has(s.id) && !wp.cooldown.has(s.id));
    if (candidates.length) {
      const n = candidates[rnd(candidates.length)]!;
      wp.active.set(n.id, { ...n, surprise: false });
    }
    this.play.to(this.worldRoom(w)).emit(EV.points, { world: w, points: this.pointList(wp) });
  }

  // ───────────────────────────── kendali guru ─────────────────────────────

  /** Saringan soal sesi ini: mapel, kelas, kesulitan, soal terpilih. */
  poolFilter() {
    return {
      subjects: this.settings.subjects,
      grade: this.settings.grade,
      difficulties: this.settings.difficulties ?? [],
      ids: this.questionIds,
    };
  }

  async start(): Promise<string | null> {
    if (this.status !== 'menunggu') return 'Sesi sudah dimulai.';
    // Pastikan ada soal untuk setiap dunia aktif (mode Misi: soal dibagi ke dunia, cukup ada satu misi)
    await this.prepareMissions();
    if (this.status !== 'menunggu') return 'Sesi sudah dimulai.';
    if (this.missions && !this.missions.size) return 'Bank soal untuk sesi ini kosong. Tambahkan/impor soal Anda dulu, lalu buat sesi lagi.';
    for (const w of this.missions ? [] : this.settings.worlds.filter((x) => AVAILABLE_WORLDS.has(x))) {
      const page = await loadQuestionPage(this.teacherId, this.id, { ...this.poolFilter(), world: w, limit: 1, offset: 0 });
      if (!page.length)
        return `Bank soal untuk sesi ini kosong (Dunia ${w}). Tambahkan/impor soal Anda atau ubah mapel, kelas, atau tingkat kesulitan.`;
    }
    if (this.missions) await query('UPDATE sessions SET total_points = (SELECT sum(points) FROM questions WHERE id = ANY($2::uuid[])) WHERE id = $1', [this.id, [...this.missions.values()].map((m) => m.questionId)]);
    if (this.status !== 'menunggu') return 'Sesi sudah dimulai.';
    this.status = 'hitung';
    this.broadcastState();
    let n = 3;
    this.play.to(this.room).emit(EV.countdown, { n });
    this.countdownTimer = setInterval(() => {
      n--;
      if (n > 0) {
        this.play.to(this.room).emit(EV.countdown, { n });
        return;
      }
      if (this.countdownTimer) clearInterval(this.countdownTimer);
      this.countdownTimer = null;
      this.status = 'berjalan';
      this.endsAt = Date.now() + this.settings.durationMinutes * 60_000;
      this.nextSurpriseAt = Date.now() + 120_000;
      const berakhir = new Date(this.endsAt);
      void ulang(() => query("UPDATE sessions SET status = 'berjalan', started_at = COALESCE(started_at, now()), ends_at = $2 WHERE id = $1 AND status = 'menunggu'", [this.id, berakhir]), 7).catch((e) => console.error('[mulai]', e));
      this.play.to(this.room).emit(EV.countdown, { n: 0 });
      this.broadcastState();
      this.notifyAll('Permainan dimulai! Masuk ke portal dan temukan soal.', 'sukses');
    }, 1000);
    return null;
  }

  async pause(): Promise<string | null> {
    if (this.status !== 'berjalan' || !this.endsAt) return 'Permainan tidak sedang berjalan.';
    this.pausedRemainingMs = Math.max(0, this.endsAt - Date.now());
    this.status = 'jeda';
    for (const p of this.players.values()) {
      if (p.pending && p.student) p.student.tertunda = p.pending;
      p.pending = null;
    }
    this.broadcastState();
    this.notifyAll('Guru menjeda permainan sebentar.', 'peringatan');
    await ulang(() => query("UPDATE sessions SET status = 'jeda', paused_remaining_ms = $2 WHERE id = $1", [this.id, this.pausedRemainingMs]));
    return null;
  }

  async resume(): Promise<string | null> {
    if (this.status !== 'jeda') return 'Permainan tidak sedang dijeda.';
    this.endsAt = Date.now() + (this.pausedRemainingMs ?? 0);
    this.pausedRemainingMs = null;
    this.status = 'berjalan';
    const berakhir = new Date(this.endsAt);
    this.broadcastState();
    this.notifyAll('Permainan dilanjutkan!', 'sukses');
    await ulang(() => query("UPDATE sessions SET status = 'berjalan', ends_at = $2, paused_remaining_ms = NULL WHERE id = $1", [this.id, berakhir]));
    return null;
  }

  async extend(minutes: number): Promise<string | null> {
    const m = Math.max(1, Math.min(30, Math.trunc(minutes)));
    if (this.status === 'berjalan' && this.endsAt) {
      this.endsAt += m * 60_000;
      await query('UPDATE sessions SET ends_at = $2 WHERE id = $1', [this.id, new Date(this.endsAt)]);
    } else if (this.status === 'jeda') {
      this.pausedRemainingMs = (this.pausedRemainingMs ?? 0) + m * 60_000;
      await query('UPDATE sessions SET paused_remaining_ms = $2 WHERE id = $1', [this.id, this.pausedRemainingMs]);
    } else return 'Waktu hanya bisa ditambah saat permainan berjalan.';
    this.broadcastState();
    this.notifyAll(`Guru menambah waktu ${m} menit.`);
    return null;
  }

  /** Buka lagi permainan yang sudah diakhiri: nilai & misi yang selesai tetap, siswa melanjutkan sisanya. */
  async reopen(minutes: number): Promise<string | null> {
    if (this.status !== 'selesai') return 'Permainan belum diakhiri.';
    const m = Math.max(1, Math.min(120, Math.trunc(minutes) || 10));
    this.missionBank.clear();
    await this.prepareMissions();
    await this.restoreMissions();
    this.podiumShown = false;
    this.podiumAt = null;
    this.endsAt = Date.now() + m * 60_000;
    this.status = 'berjalan';
    await query("UPDATE sessions SET status = 'berjalan', ends_at = $2, ended_at = NULL, podium_at = NULL, paused_remaining_ms = NULL WHERE id = $1", [this.id, new Date(this.endsAt)]);
    this.broadcastState();
    this.lbDirty = true;
    this.pushTeacher();
    return null;
  }

  /** Nilai dihitung ulang dari kunci terbaru (lihat nilai.ts): samakan yang ada di memori. */
  applyScores(rows: { roster_id: string; score: number; correct: number }[]) {
    const by = new Map(rows.map((r) => [r.roster_id, r]));
    for (const s of this.students.values()) {
      const r = by.get(s.rosterId);
      if (r) Object.assign(s, { score: r.score, correct: r.correct });
    }
    this.missionBank.clear();
    this.lbDirty = true;
    this.pushTeacher();
  }

  ranking() {
    const list = [...this.students.values()]
      .filter((s) => s.claimHash || s.answered > 0)
      .filter((s) => !s.kicked)
      .map((s) => ({ studentId: String(s.absen), nama: s.nama, absen: s.absen, poin: s.score, benar: s.correct, lastCorrectAt: s.lastCorrectAt, waktuMs: s.finishMs, s }));
    return rankEntries(list);
  }

  /** Akhiri permainan: kunci hasil, hitung peringkat gabungan, kirim hasil pribadi. */
  async end(): Promise<string | null> {
    if (this.status === 'selesai') return 'Sesi sudah selesai.';
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    for (const s of this.students.values()) s.playMs = this.playTime(s);
    this.status = 'selesai';
    this.endsAt = null;
    for (const p of this.players.values()) p.pending = null;
    for (const s of this.students.values()) s.tertunda = null;
    // siswa menerima hasilnya dari memori, tanpa menunggu database
    await this.kirimHasil();
    this.broadcastState();
    this.lbDirty = true;
    this.pushTeacher();
    await ulang(() => query("UPDATE sessions SET status = 'selesai', ended_at = now(), paused_remaining_ms = NULL WHERE id = $1", [this.id]));
    await Promise.race([Promise.all(this.belumTersimpan), new Promise((r) => setTimeout(r, 8000).unref())]);
    // Simpan skor akhir semua siswa (sumber kebenaran ada di DB)
    await Promise.all(
      [...this.students.values()].map((s) =>
        ulang(() =>
          query('UPDATE session_roster SET score = $2, correct = $3, answered = $4, last_correct_at = $5, play_ms = GREATEST(play_ms, $6), finish_ms = $7 WHERE id = $1', [
            s.rosterId,
            s.score,
            s.correct,
            s.answered,
            s.lastCorrectAt ? new Date(s.lastCorrectAt) : null,
            s.playMs,
            s.finishMs,
          ]),
        ),
      ),
    );
    return null;
  }

  /** Hasil pribadi ke setiap siswa yang masih membuka permainan (diulang saat guru menampilkan/menyembunyikan nilai). */
  private async kirimHasil() {
    const ranked = this.ranking();
    const top3 = this.top3(ranked);
    const total = this.settings.tampilNilai === false ? null : ((await ulang(() => query<{ total_points: number | null }>('SELECT total_points FROM sessions WHERE id = $1', [this.id])).catch(() => null))?.rows[0]?.total_points ?? null);
    for (const p of this.players.values()) {
      if (!p.student) continue;
      const me = ranked.find((r) => r.absen === p.student!.absen);
      const msg: FinalResultMsg = {
        poin: p.student.score,
        benar: p.student.correct,
        dijawab: p.student.answered,
        rank: me?.rank ?? ranked.length,
        total: ranked.length,
        lencana: this.badges(p.student),
        saran: this.advice(p.student),
        top3,
        target: this.publicState().progressTarget,
        waktuMs: p.student.finishMs,
        nilai: this.settings.tampilNilai === false ? null : nilaiDari({ total_points: total, settings: this.settings }, p.student),
      };
      p.socket.emit(EV.ended, msg);
    }
  }

  top3(ranked = this.ranking()): PodiumEntry[] {
    return ranked.slice(0, 3).map((r) => ({ rank: r.rank, nama: r.nama, absen: r.absen, poin: r.poin, avatar: r.s.avatar, waktuMs: r.waktuMs }));
  }

  /**
   * Acara podium yang sedang/telah berlangsung. Semua perangkat memutar linimasa yang sama berdasarkan startAt
   * (jam server), jadi juara & urutannya identik dan siswa yang tersambung ulang melanjutkan — tidak mengulang.
   */
  podiumPayload(): PodiumShowMsg | null {
    if (!this.podiumShown || this.status !== 'selesai' || !this.podiumAt) return null;
    const ranked = this.ranking();
    return {
      id: this.podiumAt,
      startAt: this.podiumAt + PODIUM_LEAD_MS,
      top3: this.top3(ranked),
      total: ranked.length,
      penonton: ranked.slice(3).map((r) => ({ absen: r.absen, nama: r.nama, avatar: r.s.avatar })),
      laguGuru: this.laguGuru,
    };
  }

  async showPodium(laguGuru = false): Promise<string | null> {
    if (this.status !== 'selesai') return 'Akhiri permainan terlebih dahulu.';
    this.laguGuru = laguGuru;
    this.podiumShown = true;
    this.podiumAt = Date.now();
    await query('UPDATE sessions SET podium_at = to_timestamp($2 / 1000.0) WHERE id = $1', [this.id, this.podiumAt]);
    const payload = this.podiumPayload()!;
    this.play.to(this.room).emit(EV.podium, payload);
    this.teacher.to(this.teacherRoom).emit(EV.podium, payload);
    return null;
  }

  private badges(s: Student): string[] {
    const out: string[] = [];
    if (s.correct >= 1) out.push('Penjelajah Pemula');
    if (s.correct >= 5) out.push('Pemburu Soal');
    if (s.answered > 0 && s.correct === s.answered && s.answered >= 3) out.push('Tanpa Salah');
    if (s.correct >= 10) out.push('Juara Kota');
    return out;
  }

  private advice(s: Student): string {
    if (!s.answered) return 'Ayo coba jelajahi kota dan temukan soal di sesi berikutnya!';
    const acc = s.correct / s.answered;
    if (acc >= 0.8) return 'Luar biasa! Pertahankan, dan coba soal yang lebih sulit.';
    if (acc >= 0.5) return 'Bagus! Baca kembali pembahasan soal yang salah agar makin paham.';
    return 'Tetap semangat! Pelajari lagi pembahasannya dan tanyakan pada guru.';
  }

  // ───────────────────────────── loop berkala ─────────────────────────────

  /** Dipanggil 10×/detik: snapshot pemain terdekat (interest management). */
  tickSnapshots() {
    const now = Date.now();
    const groups = new Map<string, Player[]>();
    for (const p of this.players.values()) {
      if (!p.student) continue;
      if (p.emote >= 0 && now > p.emoteUntil) p.emote = -1;
      const key = `${p.scene}#${p.instance}`;
      const g = groups.get(key);
      if (g) g.push(p);
      else groups.set(key, [p]);
    }
    const CELL = 50;
    for (const list of groups.values()) {
      if (list.length < 2) {
        for (const p of list) p.socket.volatile.emit(EV.players, { t: now, list: [], gone: [] });
        continue;
      }
      // grid spasial sederhana
      const grid = new Map<string, Player[]>();
      for (const p of list) {
        const k = `${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`;
        const c = grid.get(k);
        if (c) c.push(p);
        else grid.set(k, [p]);
      }
      const R = Math.ceil(LIMITS.visibleRadius / CELL);
      for (const p of list) {
        const cx = Math.floor(p.x / CELL);
        const cz = Math.floor(p.z / CELL);
        const near: { o: Player; d: number }[] = [];
        for (let dx = -R; dx <= R; dx++)
          for (let dz = -R; dz <= R; dz++) {
            const c = grid.get(`${cx + dx},${cz + dz}`);
            if (!c) continue;
            for (const o of c) {
              if (o === p) continue;
              const d = Math.hypot(o.x - p.x, o.z - p.z);
              if (d <= LIMITS.visibleRadius) near.push({ o, d });
            }
          }
        near.sort((a, b) => a.d - b.d);
        const vis = near.slice(0, LIMITS.maxVisiblePlayers);
        const ids = new Set(vis.map((v) => v.o.socket.id));
        const gone = [...p.known].filter((id) => !ids.has(id));
        for (const g of gone) p.known.delete(g);
        const out: (RemotePlayer | CompactPlayer)[] = vis.map(({ o }) => {
          const r2 = (v: number) => Math.round(v * 100) / 100;
          const mode = MODE_CODE[o.riding ? 'penumpang' : o.mode];
          if (p.known.has(o.socket.id)) return [o.socket.id, r2(o.x), r2(o.y), r2(o.z), r2(o.ry), o.anim, o.emote, mode, o.tp, o.vehicleColor];
          p.known.add(o.socket.id);
          return { id: o.socket.id, nama: o.student!.nama, absen: o.student!.absen, avatar: o.student!.avatar, x: o.x, y: o.y, z: o.z, ry: o.ry, anim: o.anim, emote: o.emote, mode, tp: o.tp, vc: o.vehicleColor };
        });
        p.socket.volatile.emit(EV.players, { t: now, list: out, gone });
      }
    }
  }

  /** Dipanggil 1×/detik: timer, kejutan, leaderboard, dashboard. */
  async tickSecond() {
    const now = Date.now();
    for (const s of this.students.values()) if (this.clockRuns(s)) s.playMs = this.playTime(s) || 1;
    this.lastTickAt = now;
    this.tidyVehicles();
    await this.expireOffers();
    if (this.status === 'berjalan' && this.endsAt && now >= this.endsAt) {
      await this.end();
      return;
    }
    if (this.status === 'berjalan' && !this.missions && now >= this.nextSurpriseAt) {
      this.nextSurpriseAt = now + 120_000;
      for (const [w, wp] of this.worlds) {
        for (const pt of wp.active.values()) pt.surprise = false;
        const all = [...wp.active.values()];
        if (!all.length) continue;
        const pick = all[rnd(all.length)]!;
        pick.surprise = true;
        const zone = findZone(pick.zone);
        this.play.to(this.worldRoom(w)).emit(EV.points, { world: w, points: this.pointList(wp) });
        this.play.to(this.worldRoom(w)).emit(EV.notify, { text: `⭐ Soal Kejutan (poin ×2) muncul di ${zone?.nama ?? pick.zone}!`, kind: 'sukses' });
      }
    }
    // respawn titik rebutan
    for (const wp of this.worlds.values()) for (const [id, t] of wp.cooldown) if (now > t) wp.cooldown.delete(id);
    if (this.lbDirty) {
      this.lbDirty = false;
      const online = new Set([...this.players.values()].map((p) => p.student?.absen).filter((x): x is number => x !== undefined));
      this.lastLb = this.ranking().map((r) => ({ studentId: r.studentId, nama: r.nama, absen: r.absen, poin: r.poin, benar: r.benar, rank: r.rank, online: online.has(r.absen), dijawab: r.s.answered, waktuMs: r.waktuMs }));
      if (this.settings.showLeaderboard || this.status === 'selesai') this.play.to(this.room).emit(EV.leaderboard, this.lastLb.slice(0, 10));
      for (const p of this.players.values()) {
        if (!p.student) continue;
        const me = this.lastLb.find((r) => r.absen === p.student!.absen);
        p.socket.emit(EV.score, { poin: p.student.score, benar: p.student.correct, dijawab: p.student.answered, rank: me?.rank ?? null, total: this.lastLb.length, streak: p.student.streak, sisa: this.sisaMisi(p.student) });
      }
    }
    this.pushTeacher();
  }

  /** Data langsung untuk Dashboard Guru — dari keadaan server yang sebenarnya. */
  liveData() {
    const byAbsen = new Map<number, Player>();
    for (const p of this.players.values()) if (p.student) byAbsen.set(p.student.absen, p);
    const ranked = this.ranking();
    const rankOf = new Map(ranked.map((r) => [r.absen, r.rank]));
    const students = [...this.students.values()]
      .filter((s) => !s.kicked)
      .sort((a, b) => a.absen - b.absen)
      .map((s) => {
        const p = byAbsen.get(s.absen);
        const zone = p && isWorldId(p.scene) ? zoneIn(p.scene, p.x, p.z) : null;
        return {
          absen: s.absen,
          nama: s.nama,
          kelas: s.kelas,
          claimed: !!s.claimHash,
          approved: s.approved,
          online: !!p,
          ready: s.ready,
          scene: p?.scene ?? null,
          zone: zone?.id ?? null,
          zoneName: zone?.nama ?? null,
          mode: p ? MODE_LIMITS[p.riding ? 'penumpang' : p.mode].label : null,
          saldo: s.wallet,
          barang: bagCount(s.bag),
          x: p ? Math.round(p.x) : null,
          z: p ? Math.round(p.z) : null,
          poin: s.score,
          benar: s.correct,
          dijawab: s.answered,
          waktuMs: s.finishMs,
          rank: rankOf.get(s.absen) ?? null,
          terkunci: s.locked,
          keluar: s.leftCount,
          avatar: s.avatar,
        };
      });
    const scenes: Record<string, number> = {};
    const zones: Record<string, number> = {};
    for (const s of students) {
      if (!s.online) continue;
      scenes[s.scene ?? '-'] = (scenes[s.scene ?? '-'] ?? 0) + 1;
      if (s.zone) zones[s.zone] = (zones[s.zone] ?? 0) + 1;
    }
    return { state: this.publicState(), students, scenes, zones, online: byAbsen.size, connections: this.players.size, podiumShown: this.podiumShown };
  }

  private lastTeacherPush = 0;
  pushTeacher() {
    const now = Date.now();
    if (now - this.lastTeacherPush < 400) return;
    this.lastTeacherPush = now;
    this.teacher.to(this.teacherRoom).emit(EV.live, this.liveData());
  }

  async updateSettings(patch: Partial<SessionSettings>, title?: string, className?: string) {
    const prev = this.settings;
    this.settings = { ...this.settings, ...patch };
    if (title) this.title = title;
    if (className) this.className = className;
    // pool & titik soal dibangun ulang hanya bila pengaturan soal/dunia berubah (bukan saat guru menyalakan/mematikan hadiah)
    const soalKeys: (keyof SessionSettings)[] = ['worlds', 'subjects', 'grade', 'density', 'questionMode', 'questionCount', 'allowRepeat', 'difficulties', 'acakSoal'];
    if (soalKeys.some((k) => JSON.stringify(prev[k]) !== JSON.stringify(this.settings[k]))) {
      this.worlds.clear();
      await this.prepareMissions();
    }
    if (prev.kunciKeluar && !this.settings.kunciKeluar) for (const s of this.students.values()) if (s.locked) await this.unlock(s.absen);
    if (prev.tampilNilai !== this.settings.tampilNilai && this.status === 'selesai') await this.kirimHasil();
    if (prev.allowGifts !== false && this.settings.allowGifts === false) {
      await this.cancelOffersOf('hadiah', 'Fitur memberi barang dinonaktifkan guru.');
      this.notifyAll('Guru menonaktifkan fitur memberi barang. Permintaan yang menunggu dibatalkan, barang kembali ke pemiliknya.', 'peringatan');
    }
    if (prev.allowTrades !== false && this.settings.allowTrades === false) {
      await this.cancelOffersOf('tukar', 'Fitur tukar barang dinonaktifkan guru.');
      this.notifyAll('Guru menonaktifkan fitur tukar barang.', 'peringatan');
    }
    if (prev.allowGifts === false && this.settings.allowGifts !== false) this.notifyAll('Guru mengaktifkan fitur memberi barang.', 'info');
    if (prev.allowTrades === false && this.settings.allowTrades !== false) this.notifyAll('Guru mengaktifkan fitur tukar barang.', 'info');
    this.broadcastState();
  }
}

// ───────────────────────────── registry runtime ─────────────────────────────

export class RuntimeRegistry {
  private map = new Map<string, SessionRuntime>();
  private loading = new Map<string, Promise<SessionRuntime | null>>();
  private timers: NodeJS.Timeout[] = [];

  constructor(
    private play: Namespace,
    private teacher: Namespace,
  ) {}

  startLoops() {
    this.timers.push(
      setInterval(() => {
        for (const r of this.map.values()) r.tickSnapshots();
      }, 1000 / LIMITS.snapshotHz),
    );
    this.timers.push(
      setInterval(() => {
        for (const r of this.map.values()) void r.tickSecond().catch((e) => console.error('[tick]', e));
        // bebaskan memori sesi yang sudah lama sepi
        for (const [id, r] of this.map) if (r.players.size === 0 && Date.now() - r.lastActivity > 30 * 60_000 && r.status !== 'berjalan') this.map.delete(id);
      }, 1000),
    );
  }

  stop() {
    for (const t of this.timers) clearInterval(t);
  }

  get(id: string) {
    return this.map.get(id);
  }

  all() {
    return [...this.map.values()];
  }

  async load(sessionId: string): Promise<SessionRuntime | null> {
    const have = this.map.get(sessionId);
    if (have) return have;
    let p = this.loading.get(sessionId);
    if (!p) {
      p = (async () => {
        const [s, r] = await Promise.all([
          query<SessionRow>('SELECT * FROM sessions WHERE id = $1', [sessionId]),
          query<RosterRow>('SELECT * FROM session_roster WHERE session_id = $1', [sessionId]),
        ]);
        if (!s.rows[0]) return null;
        const rt = new SessionRuntime(s.rows[0], r.rows, this.play, this.teacher);
        // permintaan hadiah/tukar yang tertinggal saat server mati → barang kembali ke pemberi
        await rt.prepareMissions();
        await rt.restoreMissions();
        await rt.recoverOffers().catch((e) => console.error('[offer] pemulihan', e));
        this.map.set(sessionId, rt);
        return rt;
      })().finally(() => this.loading.delete(sessionId));
      this.loading.set(sessionId, p);
    }
    return p;
  }

  async byCode(code: string): Promise<SessionRuntime | null> {
    const c = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    for (const r of this.map.values()) if (r.code === c) return r;
    const s = await query<{ id: string }>('SELECT id FROM sessions WHERE code = $1', [c]);
    return s.rows[0] ? this.load(s.rows[0].id) : null;
  }

  drop(id: string) {
    this.map.delete(id);
  }
}
