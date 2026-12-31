import type { AvatarConfig } from './avatar.js';
import type { WorldId, SceneId } from './worlds.js';
import type { PublicQuestion, AnswerPayload } from './questions.js';
import type { ScoreBreakdown } from './scoring.js';

export type SessionStatus = 'menunggu' | 'hitung' | 'berjalan' | 'jeda' | 'selesai';
export type PointMode = 'personal' | 'rebutan' | 'daurulang';

export interface SessionSettings {
  durationMinutes: number;
  basePoints: number;
  worlds: WorldId[];
  subjects: string[]; // kosong = semua
  grade: number | null;
  /** 'misi': setiap soal menjadi tepat satu titik misi; jumlah misi = jumlah soal. */
  questionMode: 'misi' | 'tanpa-batas' | 'jumlah';
  questionCount: number; // dipakai bila questionMode = 'jumlah'
  allowRepeat: boolean; // guru mengizinkan pengulangan soal
  secondChance: boolean;
  pointMode: PointMode;
  density: number; // 0.3 | 0.5 | 0.8
  requireApproval: boolean; // identitas siswa harus disetujui guru
  /** Terisi (kunci kelas) bila siswa masuk dengan kode pribadinya, bukan kode kelas. */
  kodeKelas: string | null;
  /** Kunci semua kelas peserta: siswa baru di kelas ini bisa ikut walau ujiannya sudah dibuat. */
  kelas: string[];
  showLeaderboard: boolean;
  /** Tingkat kesulitan yang dipakai (kosong = semua). */
  difficulties: ('mudah' | 'sedang' | 'sulit')[];
  /** Pilih N soal acak dari bank saat sesi dibuat (null = semua soal yang cocok). */
  randomCount: number | null;
  /** Siswa boleh memberi barang ke teman (dengan persetujuan penerima). Bisa diubah guru saat sesi berjalan. */
  allowGifts: boolean;
  /** Siswa boleh bertukar barang dua arah (persetujuan kedua siswa). Bisa diubah guru saat sesi berjalan. */
  allowTrades: boolean;
  /** Mode Misi: soal di titik yang sama berbeda untuk setiap siswa. */
  acakSoal: boolean;
  /** Urutan pilihan jawaban diacak untuk setiap siswa. */
  acakOpsi: boolean;
  /** Nilai 0–100 ditampilkan kepada siswa setelah permainan diakhiri. */
  tampilNilai: boolean;
  /** Siswa yang membuka aplikasi/tab lain terkunci sampai guru membukanya. */
  kunciKeluar: boolean;
  /** PG kompleks & Benar/Salah per pernyataan: harus benar semua, atau dinilai sebagian. */
  penilaian: 'penuh' | 'sebagian';
  /** Game yang dimainkan. Selain EDUVERSE, game berjalan di /<id>/ dan jawabannya dikirim ke sini oleh tablet guru. */
  game: GameId;
  /** Game tablet (Ekspedisi, Tata Surya, Racing): individu atau kelompok (jumlah tim 2–4). */
  mode: 'individu' | 'kelompok';
  tim: number;
  /** Djawas Racing: Cup (4 arena) yang dimainkan. */
  cup?: CupId;
  /** Djawas City Explorer: zona tempat semua siswa mulai, dan bolehkah menjelajah setelah semua misi selesai. */
  zona?: ZonaKotaId;
  bebas?: boolean;
  /** Djawas Racing: { [absen]: [bonus finis, urutan] }; Djawas City Explorer: [Uang Kota, urutan]. Dikirim tablet guru bersama jawabannya. */
  balap?: Record<string, [number, number]>;
  /** Tugas Refleksi: batas waktu (ISO; kosong = tanpa batas) dan kiriman tiap siswa menurut id pesertanya. */
  tenggat?: string | null;
  refleksi?: Record<string, KirimanRefleksi>;
}

/** 'refleksi' = tugas rumah: soal diambil sekali, dimainkan tanpa internet di /refleksi/, lalu jawabannya dikirim HP siswa sendiri. */
export interface KirimanRefleksi {
  belajar: string;
  belum: string;
  /** Waktu kiriman terakhir, dan apakah kiriman pertamanya lewat batas. */
  kirim: string;
  telat: boolean;
  /** Skor terbaik di tiap game offline; tidak memengaruhi nilai. */
  skor: Record<string, number>;
}
export type GameId = 'eduverse' | 'ekspedisi' | 'tata-surya' | 'racing' | 'city' | 'refleksi';
export const CUPS = [
  { id: 'nature', nama: 'Nature Cup' },
  { id: 'urban', nama: 'Urban Cup' },
  { id: 'climate', nama: 'Climate Cup' },
  { id: 'cosmic', nama: 'Cosmic Cup' },
] as const;
export const ZONA_KOTA = [
  { id: 'kota', nama: 'Pusat Kota & Sekolah' },
  { id: 'pantai', nama: 'Pesisir & Kepulauan' },
  { id: 'hutan', nama: 'Hutan Tropis & Lembah Sungai' },
  { id: 'bandara', nama: 'Bandara & Kontainer' },
  { id: 'salju', nama: 'Pegunungan Salju & Gua Es' },
  { id: 'masa', nama: 'Distrik Futuristik & Observatorium' },
] as const;
export type ZonaKotaId = (typeof ZONA_KOTA)[number]['id'];
export type CupId = (typeof CUPS)[number]['id'];
export const GAME_NAMA: Record<GameId, string> = { eduverse: 'EDUVERSE', ekspedisi: 'Ekspedisi Pulau', 'tata-surya': 'Jelajah Tata Surya', racing: 'Djawas Racing', city: 'Djawas City Explorer', refleksi: 'Tugas Refleksi' };
/** Tidak dimainkan di EDUVERSE dan tidak punya halaman Pantau. */
export const gameOffline = (g?: string): g is 'refleksi' => g === 'refleksi';
/** Game yang dikendalikan dari tablet guru di /<id>/guru.html (lewat Firebase), bukan oleh server ini. */
export const gameTablet = (g?: string): g is Exclude<GameId, 'eduverse' | 'refleksi'> => g === 'ekspedisi' || g === 'tata-surya' || g === 'racing' || g === 'city';
/** Djawas Racing menghitung Poin Game = 10 × poin soal + bonus finis; Nilai Ujian tetap murni dari jumlah benar. */
export const POIN_BALAP = 10;
/**
 * Djawas City Explorer: benar mendapat 100% bobot soal, salah 50%, belum dijawab 0. Poin di database berupa bilangan bulat,
 * jadi yang disimpan dua kali bobotnya (benar 2 × bobot, salah 1 × bobot) supaya separuh dari bobot ganjil tetap tepat.
 */
export const KALI_KOTA = 2;
export const poinKota = (bobot: number, benar: boolean) => bobot * (benar ? KALI_KOTA : 1);

/** Batas soal per sesi dalam mode Misi (lebih dari ini tidak akan selesai dalam satu pelajaran). */
export const MISI_MAX = 100;

export const DEFAULT_SETTINGS: SessionSettings = {
  durationMinutes: 20,
  basePoints: 100,
  worlds: ['kota', 'hutan', 'laut', 'angkasa'],
  subjects: [],
  grade: null,
  questionMode: 'tanpa-batas',
  questionCount: 20,
  allowRepeat: false,
  secondChance: true,
  pointMode: 'personal',
  density: 0.5,
  kodeKelas: null,
  kelas: [],
  requireApproval: true, // guru menyetujui setiap siswa yang masuk (alur kelas resmi)
  showLeaderboard: true,
  difficulties: [],
  randomCount: null,
  allowGifts: true,
  allowTrades: true,
  acakSoal: false,
  acakOpsi: true,
  tampilNilai: true,
  kunciKeluar: false,
  penilaian: 'penuh',
  game: 'eduverse',
  mode: 'individu',
  tim: 4,
};

/** Batas server (anti curang & stabilitas). */
export const LIMITS = {
  stateHz: 10, // klien mengirim posisi 10×/detik
  snapshotHz: 10, // server mengirim pemain terdekat 10×/detik
  maxRunSpeed: 8.5, // m/detik (lari 7,5 + toleransi)
  maxBusSpeed: 14,
  interactDistance: 4.5, // m
  questionRequestsPerMinute: 8,
  visibleRadius: 150, // m — interest management
  maxVisiblePlayers: 30,
  instanceSize: 60, // pemain per instance dunia (visibilitas), leaderboard tetap satu
  codeAttemptsPerMinute: 8,
} as const;

/** Emote 0–5 = roda emote; 6–15 = kegiatan harian (senam, menyapu, memancing, …) yang tampil lebih lama. */
export const EMOTE_MAX = 15;
export const KEGIATAN_MS = 5500;

/** Mode Misi: jumlah misi yang belum selesai di tiap dunia. */
export type MisiSisa = Partial<Record<WorldId, number>>;

/** Status ringkas pemain lain yang dikirim server (interest management). */
export interface RemotePlayer {
  id: string;
  nama: string;
  absen: number;
  avatar: AvatarConfig;
  x: number;
  y: number;
  z: number;
  ry: number;
  anim: number; // 0 diam, 1 jalan, 2 lari, 3 lompat/jatuh, 4 renang, 5 duduk
  emote: number; // -1 tidak ada
  mode: number; // MODE_CODE (0 jalan, 2 sepeda, 3 motor, 4 mobil, 5 bus, 6 pesawat, 7 jetpack, 1 penumpang)
  tp: number; // bertambah setiap teleport (lift/lubang dimensi/koreksi) → klien tidak menginterpolasi lompatan
  vc: number; // warna kendaraan yang dikendarai
}

/** Snapshot ringkas: [id, x, y, z, ry, anim, emote, mode, tp, vc]. */
export type CompactPlayer = [string, number, number, number, number, number, number, number, number, number];

/** Status kendaraan yang bisa dikendarai (parkir / sedang dipakai) — dikirim saat berubah saja. */
export interface VehicleStateMsg {
  id: string;
  kind: string;
  x: number;
  y: number;
  z: number;
  heading: number;
  color: number;
  driver: string | null; // socket id pengemudi
}

export interface PlayerStateMsg {
  scene: SceneId;
  x: number;
  y: number;
  z: number;
  ry: number;
  anim: number;
  riding: boolean;
  /** Info saja (server memakai mode yang ia catat sendiri). */
  mode?: number;
  /** Untuk pesawat: kemiringan badan (radian), hanya visual. */
  pitch?: number;
  roll?: number;
}

export interface ActivePoint {
  id: string;
  x: number;
  y: number;
  z: number;
  zone: string;
  object: string;
  hidden: boolean;
  surprise: boolean;
  done: boolean; // sudah diselesaikan pemain ini
  /** Mode Misi: titik ini memegang satu soal tertentu (termasuk titik milik warga, id V…). */
  misi?: boolean;
}

export interface LeaderboardRow {
  studentId: string;
  nama: string;
  absen: number;
  poin: number;
  benar: number;
  rank: number;
  online: boolean;
  /** Misi selesai (benar maupun belum tepat). */
  dijawab?: number;
  /** Waktu bermain saat misi terakhir selesai (ms). */
  waktuMs?: number | null;
}

export interface SessionPublicState {
  sessionId: string;
  code: string;
  title: string;
  className: string;
  status: SessionStatus;
  worlds: WorldId[];
  endsAt: number | null; // epoch ms (waktu server)
  remainingMs: number | null; // saat jeda
  serverNow: number;
  showLeaderboard: boolean;
  allowGifts: boolean;
  allowTrades: boolean;
  progressTarget: number | null;
  /** Mode Misi aktif (satu soal = satu titik). */
  misi?: boolean;
}

export interface RosterEntry {
  absen: number;
  nama: string;
  taken: boolean;
}

export interface AnswerResultMsg {
  correct: boolean;
  canRetry: boolean;
  chosen: AnswerPayload;
  correctAnswer?: AnswerPayload; // dikirim hanya setelah percobaan terakhir salah
  breakdown?: ScoreBreakdown;
  /** Penilaian sebagian: poin yang didapat walau jawabannya belum tepat semua. */
  sebagian?: number;
  explanation?: string;
  streak: number;
  totalScore: number;
  answeredCorrect: number;
}

export interface FinalResultMsg {
  poin: number;
  benar: number;
  dijawab: number;
  rank: number;
  total: number;
  lencana: string[];
  saran: string;
  top3: PodiumEntry[];
  /** Jumlah misi sesi (mode Misi) & waktu bermain siswa ini. */
  target?: number | null;
  waktuMs?: number | null;
  /** Nilai 0–100; null = guru belum menampilkannya. */
  nilai?: number | null;
}

/** Jeda antara guru menekan tombol dan acara podium dimulai (agar semua HP sempat memuat panggung). */
export const PODIUM_LEAD_MS = 2500;

/** Event podium:show — linimasa acara penghargaan yang sama untuk semua siswa. */
export interface PodiumShowMsg {
  /** Id acara (= waktu server saat guru menekan tombol). Id baru = acara baru (mis. "Tampilkan Podium Lagi"). */
  id: number;
  /** Jam server (ms) saat acara dimulai. */
  startAt: number;
  top3: PodiumEntry[];
  total: number;
  /** Siswa lain (peringkat 4 ke bawah) yang menonton dari tribun. */
  penonton?: PodiumSpectator[];
  /** Guru memutar lagunya sendiri di kelas: melodi di HP siswa berhenti sejak juara 1 diumumkan. */
  laguGuru?: boolean;
}

export interface PodiumSpectator {
  absen: number;
  nama: string;
  avatar: AvatarConfig;
}

export interface PodiumEntry {
  rank: number;
  nama: string;
  absen: number;
  poin: number;
  avatar: AvatarConfig;
  waktuMs?: number | null;
}

/** Nama event Socket.IO (namespace /play untuk siswa, /teacher untuk guru). */
export const EV = {
  // klien siswa → server
  join: 'join', // {code, claimToken?} → ack
  claimIdentity: 'identity:claim', // {absen} → ack
  setAvatar: 'avatar:set',
  setReady: 'ready:set',
  enterWorld: 'world:enter', // {world} → ack
  leaveWorld: 'world:leave',
  clock: 'clock:sync', // → ack jam server (ms)
  state: 'player:state',
  interact: 'point:interact', // {pointId} → ack
  answer: 'answer:submit', // {token, answer} → ack
  closeQuestion: 'question:close',
  emote: 'emote',
  useLift: 'lift:use', // {liftId} → ack
  vehicleEnter: 'vehicle:enter', // {id} → ack {ok, vehicle}
  vehicleExit: 'vehicle:exit', // {x, y, z} → ack {ok, x, y, z}
  jetpack: 'jetpack:set', // {on, stationId?} → ack
  riftUse: 'rift:use', // {riftId} → ack {ok, target, nama}
  buy: 'shop:buy', // {vendorId, itemId, qty} → ack {ok, saldo, tas, total, sisa} (dinilai server)
  useItem: 'item:use', // {itemId} → ack {ok, saldo, tas, efek}
  give: 'item:give', // (lama) dipertahankan untuk kompatibilitas: kini membuat PERMINTAAN hadiah
  offerCreate: 'offer:create', // {kind:'hadiah'|'tukar', toId, give:{itemId,qty}, want?:{itemId,qty}} → ack {ok, offer, saldo, tas}
  offerRespond: 'offer:respond', // {id, accept} → ack {ok, offer, saldo, tas}
  offerCancel: 'offer:cancel', // {id} → ack {ok, offer, saldo, tas}
  offerPeek: 'offer:peek', // {toId} → ack {ok, nama, tas} (isi tas teman di dekat, untuk memilih barang tukar)
  // server → klien siswa
  session: 'session:state',
  roster: 'roster',
  identityApproved: 'identity:approved',
  players: 'players:snapshot',
  points: 'points:update',
  question: 'question:show',
  result: 'answer:result',
  score: 'score:update',
  leaderboard: 'leaderboard',
  notify: 'notify',
  countdown: 'countdown',
  teleport: 'teleport',
  vehicles: 'vehicles:state',
  wallet: 'wallet:update', // WalletMsg {saldo, tas} — setelah jawaban benar, pembelian, pemakaian, hadiah
  gift: 'item:gift', // {dari, itemId, qty, x, y, z} — barang dari teman sudah MASUK ke tasmu (setelah kamu TERIMA)
  offers: 'offer:list', // ItemOffer[] — permintaan yang masih menunggu & yang baru berubah status (untukmu) // VehicleStateMsg[] (penuh) saat masuk dunia & setiap perubahan
  ended: 'game:ended',
  left: 'game:left', // klien → server: siswa meninggalkan halaman (membuka aplikasi/tab lain) → ack {ok}
  locked: 'game:locked', // server → klien: {locked}
  podium: 'podium:show',
  kicked: 'kicked',
  waiting: 'waiting:list',
  // server → dashboard guru
  live: 'teacher:live',
  answerFeed: 'teacher:answer',
} as const;

export type { AnswerPayload, PublicQuestion };
