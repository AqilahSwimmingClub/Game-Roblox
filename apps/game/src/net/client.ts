/**
 * Sambungan Socket.IO siswa (namespace /play).
 * - Token klaim identitas disimpan per kode kelas → saat tersambung ulang, siswa kembali
 *   ke identitas yang sama tanpa memilih lagi (dan tidak bisa diduplikasi perangkat lain).
 * - Jam server diukur pulang-pergi (ServerClock) agar timer & bus sama di semua perangkat.
 */
import { io, type Socket } from 'socket.io-client';
import { SERVER_URL, SERVER_LABEL } from './server.js';
import { EV, ServerClock, type MisiSisa, type PodiumShowMsg, type ItemOffer, type ItemLine, type OfferKind, type Bag, type WalletMsg, type VehicleStateMsg, type AnswerPayload, type AvatarConfig, type SceneId, type SessionPublicState, type RosterEntry, type PublicQuestion, type AnswerResultMsg, type ActivePoint, type GameId } from '@eduverse/shared';

export interface Me {
  absen: number;
  nama: string;
  avatar: AvatarConfig;
  approved: boolean;
  terkunci?: boolean;
  poin?: number;
  benar?: number;
  dijawab?: number;
  lastScene?: SceneId | null;
  dompet?: WalletMsg;
}

export interface JoinOk {
  ok: true;
  state: SessionPublicState;
  roster: RosterEntry[];
  preset: boolean;
  requireApproval: boolean;
  me: Me | null;
  /** Acara podium yang sedang/telah berlangsung (server baru) — dilanjutkan, tidak diulang. */
  podium?: PodiumShowMsg | null;
  /** Hanya bila masuk dengan kode pribadi: kode sesi & token identitas untuk sambung ulang. */
  code?: string;
  token?: string;
  /** Pertama kali masuk sesi ini (belum memilih karakter). */
  baru?: boolean;
}
/** `game` terisi bila kodenya milik game Djawas EduPlay yang lain. */
export type Fail = { ok: false; error: string; game?: GameId };

const tokenKey = (code: string) => `eduverse.claim.${code.toUpperCase()}`;

export class NetClient {
  readonly socket: Socket;
  code = '';
  private clock = new ServerClock();
  private clockTimer = 0;
  private reconnectHandlers = new Set<() => void>();
  connected = false;
  /** Pernah tersambung sejak halaman dibuka (membedakan "server belum bisa dihubungi" dari "putus sementara"). */
  everConnected = false;
  lastError = '';
  private statusHandlers = new Set<(s: { connected: boolean; error: string }) => void>();

  constructor() {
    // Server bisa berada di domain lain (frontend Vercel ↔ backend Render): WebSocket langsung ke sana (WSS).
    this.socket = io(`${SERVER_URL}/play`, { transports: ['websocket', 'polling'], reconnectionDelay: 800, reconnectionDelayMax: 5000, autoConnect: true, timeout: 20000 });
    this.socket.on('connect', () => {
      const was = this.everConnected;
      this.connected = true;
      this.everConnected = true;
      this.lastError = '';
      this.emitStatus();
      this.startClock();
      if (was || this.code) for (const h of this.reconnectHandlers) h();
    });
    this.socket.on('disconnect', () => {
      this.connected = false;
      this.emitStatus();
    });
    this.socket.on('connect_error', (e: Error) => {
      this.lastError = e.message;
      this.emitStatus();
    });
    this.socket.on(EV.session, (s: SessionPublicState) => this.clock.addOneWay(s.serverNow, Date.now()));
  }

  onStatus(fn: (s: { connected: boolean; error: string }) => void) {
    this.statusHandlers.add(fn);
  }
  private emitStatus() {
    for (const h of this.statusHandlers) h({ connected: this.connected, error: this.lastError });
  }
  /** Pesan yang jujur saat belum/tidak tersambung. */
  offlineMessage() {
    return this.everConnected
      ? 'Koneksi ke server terputus. Menyambung ulang otomatis…'
      : `Server Djawas EduPlay belum bisa dihubungi (${SERVER_LABEL}). Bila server baru dinyalakan, tunggu ±1 menit lalu coba lagi.`;
  }

  onReconnect(fn: () => void) {
    this.reconnectHandlers.add(fn);
  }

  /** Ukur jam server pulang-pergi: beberapa kali rapat setelah tersambung, lalu berkala. Server lama tidak menjawab → diabaikan. */
  private startClock() {
    clearTimeout(this.clockTimer);
    let n = 0;
    const ping = () => {
      if (!this.connected) return;
      const t0 = Date.now();
      this.socket.timeout(5000).emit(EV.clock, (err: Error | null, serverNow: number) => {
        if (!err) this.clock.addRoundTrip(t0, serverNow, Date.now());
      });
      this.clockTimer = window.setTimeout(ping, ++n < 8 ? 400 : 20_000);
    };
    ping();
  }

  serverNow() {
    return Date.now() + this.clock.offset();
  }

  private call<T>(ev: string, data?: unknown, timeout = 8000): Promise<T | Fail> {
    return new Promise((resolve) => {
      this.socket.timeout(timeout).emit(ev, data, (err: Error | null, res: T | Fail) => {
        if (err) resolve({ ok: false, error: this.connected ? 'Server tidak menjawab. Coba lagi.' : this.offlineMessage() });
        else resolve(res);
      });
    });
  }

  claimToken(code: string): string | undefined {
    try {
      return localStorage.getItem(tokenKey(code)) ?? undefined;
    } catch {
      return undefined;
    }
  }

  forgetClaim(code: string) {
    try {
      localStorage.removeItem(tokenKey(code));
    } catch {
      /* abaikan */
    }
  }

  async join(code: string): Promise<JoinOk | Fail> {
    const c = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const r = await this.call<JoinOk>(EV.join, { code: c, claimToken: this.claimToken(c) });
    if (r.ok) {
      this.code = r.code ?? c;
      if (r.token) this.saveClaim(r.token);
      this.clock.addOneWay(r.state.serverNow, Date.now());
    }
    return r;
  }

  async claim(absen: number, nama?: string): Promise<{ ok: true; token: string; me: Me } | Fail> {
    const r = await this.call<{ ok: true; token: string; me: Me }>(EV.claimIdentity, { absen, nama });
    if (r.ok) this.saveClaim(r.token);
    return r;
  }

  private saveClaim(token: string) {
    try {
      localStorage.setItem(tokenKey(this.code), token);
    } catch {
      /* mode privat: identitas tetap berlaku selama halaman terbuka */
    }
  }

  setAvatar(cfg: AvatarConfig) {
    return this.call<{ ok: boolean }>(EV.setAvatar, cfg);
  }

  /** Laporkan bahwa siswa meninggalkan halaman selama `lama` milidetik. */
  left(lama: number) {
    return this.call<{ ok: true; terkunci?: boolean; peringatan?: boolean }>(EV.left, { lama });
  }

  setReady(v: boolean) {
    this.socket.emit(EV.setReady, v);
  }

  /** `via`: lubang dimensi antardunia yang dimasuki; `awal`: kembali ke tempat awal dunia. */
  enter(scene: SceneId, opts: { via?: string; awal?: boolean } = {}) {
    return this.call<{ ok: true; spawn: { x: number; y: number; z: number; ry?: number }; sisa?: MisiSisa; points?: ActivePoint[]; done?: string[]; vehicles?: VehicleStateMsg[]; jetpack?: boolean; dompet?: WalletMsg; offers?: ItemOffer[] }>(EV.enterWorld, { scene, ...opts });
  }

  enterVehicle(id: string) {
    return this.call<{ ok: true; vehicle: VehicleStateMsg }>(EV.vehicleEnter, { id });
  }

  exitVehicle(p: { x: number; y: number; z: number }) {
    return this.call<{ ok: true; x: number; y: number; z: number }>(EV.vehicleExit, p);
  }

  setJetpack(on: boolean, stationId?: string) {
    return this.call<{ ok: true; on: boolean }>(EV.jetpack, { on, stationId });
  }

  buy(vendorId: string, itemId: string, qty: number) {
    return this.call<{ ok: true; total: number; sisa: number } & WalletMsg>(EV.buy, { vendorId, itemId, qty });
  }

  useItem(itemId: string) {
    return this.call<{ ok: true; itemId: string } & WalletMsg>(EV.useItem, { itemId });
  }

  give(toId: string, itemId: string, qty: number) {
    return this.call<{ ok: true; ke: string; itemId: string; qty: number } & WalletMsg>(EV.give, { toId, itemId, qty });
  }

  createOffer(kind: OfferKind, toId: string, give: ItemLine, want: ItemLine | null) {
    return this.call<{ ok: true; offer: ItemOffer } & WalletMsg>(EV.offerCreate, { kind, toId, give, want });
  }

  respondOffer(id: string, accept: boolean) {
    return this.call<{ ok: true; offer: ItemOffer } & WalletMsg>(EV.offerRespond, { id, accept });
  }

  cancelOffer(id: string) {
    return this.call<{ ok: true; offer: ItemOffer } & WalletMsg>(EV.offerCancel, { id });
  }

  peekBag(toId: string) {
    return this.call<{ ok: true; nama: string; tas: Bag }>(EV.offerPeek, { toId });
  }

  useRift(riftId: string) {
    return this.call<{ ok: true; target: { x: number; y: number; z: number; ry: number }; nama: string }>(EV.riftUse, { riftId });
  }

  sendState(s: { scene: SceneId; x: number; y: number; z: number; ry: number; anim: number; riding: boolean; mode?: number; pitch?: number; roll?: number }) {
    if (this.connected) this.socket.volatile.emit(EV.state, s);
  }

  interact(pointId: string) {
    return this.call<{ ok: true; question: PublicQuestion }>(EV.interact, { pointId });
  }

  /** `ke` = percobaan ke berapa menurut layar siswa: kiriman ulang percobaan yang sama tidak dihitung dua kali oleh server. */
  answer(token: string, answer: AnswerPayload, ke: number) {
    return this.call<{ ok: true; result: AnswerResultMsg }>(EV.answer, { token, answer, ke });
  }

  closeQuestion() {
    this.socket.emit(EV.closeQuestion);
  }

  emote(id: number) {
    this.socket.emit(EV.emote, id);
  }

  useLift(liftId: string) {
    return this.call<{ ok: true; target: { x: number; y: number; z: number } }>(EV.useLift, { liftId });
  }

  on<T = unknown>(ev: string, fn: (d: T) => void) {
    this.socket.on(ev, fn as (...a: unknown[]) => void);
  }
}
