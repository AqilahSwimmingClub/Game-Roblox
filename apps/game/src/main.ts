/**
 * EDUVERSE — game siswa (Chrome HP, tablet, komputer).
 * Alur: Splash → Welcome → Masuk Sesi → Pilih Identitas → (Menunggu Guru) → Pilih Avatar → Lobi 3D
 *       → Pilih Dunia → Ruang Tunggu → hitung mundur → Dunia Kota → Hasil Akhir → Podium.
 */
import { layarMenyala, pulihkanGrafis } from './layar.js';
import { saveQualitySetting } from './engine/quality.js';
import './ui/styles.css';
import * as THREE from 'three';
import { GAME_NAMA, gameOffline, gameTablet, JETPACK, EV, LIMITS, WORLDS, WORLD_ENV, OXYGEN_SECONDS, isWorldId, zoneIn, SHOP, CATALOG, buildKota, buildLobby, DEFAULT_AVATAR, type MisiSisa, type ItemOffer, type WalletMsg, type VehicleStateMsg, type Vendor, type ActivePoint, type AvatarConfig, type FinalResultMsg, type LeaderboardRow, type PodiumEntry, type PodiumShowMsg, type RosterEntry, type SceneId, type SessionPublicState, type WorldId } from '@eduverse/shared';
import { Engine } from './engine/engine.js';
import { Input } from './engine/input.js';
import { FollowCamera } from './engine/camera.js';
import { Stage, type Prompt } from './world/stage.js';
import { music, sfx } from './world/audio.js';
import { LocalPlayer } from './world/localPlayer.js';
import { RemotePlayers } from './world/remotePlayers.js';
import { Effects } from './world/effects.js';
import { NetClient, type Me } from './net/client.js';
import { h, ui, notify } from './ui/dom.js';
import { splash, welcome, masukSesi, pastikanAku, pilihIdentitas, menungguGuru } from './ui/intro.js';
import { pilihAvatar } from './ui/avatarScreen.js';
import { Hud, WaitingRoom } from './ui/hud.js';
import { journal, showDiscovery, showJournal } from './world/discoveries.js';
import { showQuestion, showFinal, countdown, showMap, blocker } from './ui/play.js';
import { PodiumShow, type PodiumMsg } from './world/podiumShow.js';
import { Mobility, type MobilityHost, type MobilityPrompt } from './world/living/mobility.js';
import { WalletStore } from './world/living/inventory.js';
import { OfferStore, type OfferApi } from './world/living/offers.js';
import { IkutKegiatan } from './world/ikut.js';

// ───────────────────────── inisialisasi ─────────────────────────
const canvas = document.getElementById('scene') as HTMLCanvasElement;
let engine: Engine;
try {
  engine = new Engine(canvas);
} catch (e) {
  console.error(e);
  blocker('Perangkat belum didukung', 'Browser ini tidak mendukung WebGL. Buka Djawas EduPlay dengan Google Chrome versi terbaru.');
  throw e;
}
pulihkanGrafis(canvas, () => saveQualitySetting('rendah'));
const input = new Input(canvas);
document.body.appendChild(input.controls);
if (input.touch) document.body.classList.add('touch');
const cam = new FollowCamera(engine.camera);
const effects = new Effects(engine.scene);
const remote = new RemotePlayers(engine.scene);
remote.onTeleport = (x, y, z) => effects.sparkle(new THREE.Vector3(x, y + 1.2, z));
const net = new NetClient();
const params = new URLSearchParams(location.search);
const debug = params.has('debug');

let stage: Stage | null = null;
let player: LocalPlayer | null = null;
let me: Me | null = null;
let avatarCfg: AvatarConfig = { ...DEFAULT_AVATAR };
let session: SessionPublicState | null = null;
let roster: RosterEntry[] = [];
let lastScore = { poin: 0, rank: null as number | null, total: 0, dijawab: 0 };
let pendingWorld: WorldId | null = null;
let waiting: WaitingRoom | null = null;
let questionOpen = false;
let riding = false;
let busy = false;
/**
 * Kunci kontrol pemain per alasan (soal, dialog kendaraan, ganti avatar, pindah dunia).
 * Kontrol aktif hanya bila TIDAK ada kunci; setiap pengunci melepas kuncinya sendiri (try/finally),
 * sehingga satu jalur gagal/batal tidak bisa meninggalkan joystick terkunci.
 */
const inputLocks = new Set<string>();
function lockInput(reason: string, on: boolean) {
  if (on) inputLocks.add(reason);
  else inputLocks.delete(reason);
  input.setEnabled(inputLocks.size === 0);
}
let prompt: Prompt | MobilityPrompt | null = null;
let mobility: Mobility | null = null;
let ended = false;
let orbit = true;

const applyQuality = () => {
  stage?.applyQuality();
  remote.maxVisible = engine.profile.maxRemotePlayers;
  effects.scale = engine.profile.particles;
};
engine.onQuality(applyQuality);
applyQuality();

// ───────────────────────── HUD ─────────────────────────
const hud = new Hud({
  action: () => input.fireAction(),
  jump: (d) => input.pressJump(d),
  dive: (d) => (input.dive = d),
  runToggle: (on) => input.setRunToggle(on),
  emote: (id) => {
    net.emote(id);
    if (player) {
      player.avatar.emote = id;
      setTimeout(() => player && (player.avatar.emote = -1), 3000);
    }
  },
  masuk: () => void enterWorldFlow(startWorld()),
  quality: (q) => {
    engine.setQuality(q);
    notify(`Kualitas grafis: ${q}`, 'info');
  },
  currentQuality: () => engine.quality,
  recover: () => {
    if (mobility?.driving) return void mobility.act({ kind: 'turun', id: mobility.driving.id, label: '' }).then(() => player?.recover());
    player?.recover();
    riding = false;
  },
  keAwal: () => void goScene(startWorld(), { awal: true }),
  avatar: () => void changeAvatar(),
  jurnal: () => showJournal(stage && isWorldId(stage.scene) ? stage.scene : null),
});
hud.onMapOpen = () => {
  if (!player || !stage?.points) return;
  showMap(player.body.x, player.body.z, pointList(), isWorldId(stage.scene) ? stage.scene : 'kota');
};

function pointList() {
  return (stage?.points?.list() ?? []).map((e) => ({ x: e.p.x, z: e.p.z, done: e.done, surprise: e.p.surprise }));
}

/** Tempat semua siswa memulai: Dunia Kota (atau dunia pertama yang dibuka guru). Dunia lain dimasuki lewat lubang dimensi. */
function startWorld(): WorldId {
  const ws = session?.worlds ?? ['kota'];
  return ws.includes('kota') ? 'kota' : (ws[0] ?? 'kota');
}
let sisaMisi: MisiSisa | undefined;
function setSisa(sisa: MisiSisa | undefined) {
  sisaMisi = sisa;
  hud.setSisa(sisa);
  stage?.living?.rifts.setSisa(sisa);
}

// ───────────────────────── adegan ─────────────────────────
function loadStage(scene: SceneId) {
  if (me) journal.load(`${me.absen}-${me.nama}`);
  podiumShow?.dispose();
  podiumShow = null;
  stage?.dispose();
  remote.clear();
  effects.clear();
  stage = new Stage(engine, scene);
  stage.living?.rifts.setSisa(sisaMisi);
  mobility?.setCity(stage.living, stage.living ? stage.collision : null);
  if (stage.discoveries)
    stage.discoveries.onFound = (d, at) => {
      if (!isWorldId(scene)) return;
      showDiscovery(scene, d);
      effects.sparkle(at);
      effects.confetti(at, 90);
    };
  if (session) stage.setEnabledWorlds(session.worlds);
  applyQuality();
  if (!isWorldId(scene)) {
    engine.scene.background = new THREE.Color(0x9fd8ff);
    (engine.scene.fog as THREE.FogExp2 | null)?.color.setHex(0xcfe8ff);
  }
  oxygen = OXYGEN_SECONDS;
  music.setTheme(scene === 'lobi' ? 'lobi' : scene === 'podium' ? 'podium' : scene);
  music.setUnderwater(false);
  music.setOxygenLow(false);
}

/** Sapaan & tips saat masuk tiap dunia. */
const WELCOME: Record<WorldId, string> = {
  kota: 'Selamat datang di Dunia Kota! Cari bintang misi, atau masuk Lubang Dimensi ke Hutan, Laut, dan Luar Angkasa.',
  hutan: 'Selamat datang di Dunia Hutan! Jelajahi rimba, desa rumah pohon, danau, dan gua kristal.',
  laut: 'Selamat datang di Dunia Laut! Tahan tombol SELAM untuk menyelam — perhatikan oksigenmu. Naik perahu atau kapal selam di dermaga.',
  angkasa: 'Selamat datang di Luar Angkasa! Gravitasi rendah: lompatanmu jauh lebih tinggi. Naiki batu melayang menuju Observatorium.',
};
let oxygen = OXYGEN_SECONDS;

async function goScene(scene: SceneId, opts: { via?: string; awal?: boolean } = {}): Promise<boolean> {
  if (busy) return false;
  busy = true;
  riding = false;
  ikutKegiatan.batal(player);
  lockInput('pindah', true);
  try {
    const r = await net.enter(scene, opts);
    if (!r.ok) {
      notify(r.error, 'peringatan');
      return false;
    }
    autopilot = null;
    loadStage(scene);
    if (!player) {
      player = new LocalPlayer(engine.scene, avatarCfg, label());
      mobility = new Mobility(engine.scene, input, cam, player, mobilityHost, input.touch);
      hud.walletSlot.appendChild(mobility.walletBtn); // dompet/tas di baris info HUD (tidak menumpuk elemen lain)
      mobility.setCity(stage!.living, stage!.living ? stage!.collision : null);
    }
    if (r.vehicles && stage!.living) stage!.living.parked.setStates(r.vehicles);
    if (mobility) mobility.hasJetpack = !!r.jetpack;
    wallet.set(r.dompet);
    offerStore.apply(r.offers);
    player.frozen = false;
    player.teleport(r.spawn.x, r.spawn.y, r.spawn.z, r.spawn.ry ?? 0);
    if (r.spawn.ry !== undefined) cam.yaw = r.spawn.ry + Math.PI;
    stage!.view?.update(r.spawn.x, r.spawn.z, engine.clock.t, true);
    if (r.points) stage!.setPoints(r.points, r.done);
    setSisa(r.sisa);
    cam.snap();
    orbit = false;
    hud.setMode(scene === 'lobi' ? 'lobi' : scene === 'podium' ? 'none' : 'dunia');
    if (isWorldId(scene)) notify(WELCOME[scene], 'misi');
    // adegan baru: dialog/kunci sisa adegan lama tidak boleh terbawa
    mobility?.resetTransient();
    lockInput('mobilitas', false);
    if (!questionOpen) lockInput('soal', false);
    return true;
  } finally {
    busy = false;
    lockInput('pindah', false);
  }
}

function label() {
  return me ? `${me.nama} · ${String(me.absen).padStart(2, '0')}` : 'Pemain';
}

// ───────────────────────── interaksi ─────────────────────────
input.onAction(() => void doAction());

async function doAction() {
  if (!player || !stage || questionOpen || busy) return;
  if (prompt && mobility && isMobilityPrompt(prompt)) return void mobility.act(prompt);
  if (riding) {
    riding = false;
    const b = stage.bus!;
    player.teleport(b.x + Math.cos(b.heading) * 3, 0.3, b.z - Math.sin(b.heading) * 3, player.ry);
    notify('Kamu turun dari bus.', 'info');
    return;
  }
  const p = prompt;
  if (!p) return;
  if (p.kind === 'portal' && p.world) return void enterWorldFlow(p.world);
  if (p.kind === 'soal') return void openQuestion(p.id);
  if (p.kind === 'kegiatan' && p.ikut) return ikutKegiatan.mulai(stage, player, p.id, p.ikut, p.ke);
  if (p.kind === 'lift') {
    const r = await net.useLift(p.id);
    if (!r.ok) return notify(r.error, 'kunci');
    player.teleport(r.target.x, r.target.y, r.target.z);
    stage.view?.update(r.target.x, r.target.z, engine.clock.t, true);
    cam.snap();
    if (p.id.startsWith('L_') && !p.id.includes('TUN')) notify('Kamu menemukan Terowongan Bawah Tanah! Ada soal bonus tersembunyi.', 'misi');
    return;
  }
  if (p.kind === 'rak') {
    stage.openRak(engine.clock.t);
    notify('Rak bergeser! Ada bilik rahasia di baliknya.', 'misi');
    return;
  }
  if (p.kind === 'bus') {
    riding = true;
    notify('Kamu naik Bus Kota. Tekan Aksi (E) untuk turun.', 'info');
  }
}

function isMobilityPrompt(p: Prompt | MobilityPrompt): p is MobilityPrompt {
  return p.kind === 'kendaraan' || p.kind === 'turun' || p.kind === 'jetpack' || p.kind === 'pedagang';
}

const ikutKegiatan = new IkutKegiatan({
  emote: (id) => net.emote(id),
  notify: (teks, jenis) => notify(teks, jenis),
  rayakan: () => {
    if (!player) return;
    effects.sparkle(new THREE.Vector3(player.body.x, player.body.y + 2, player.body.z));
    effects.confetti(new THREE.Vector3(player.body.x, player.body.y + 3, player.body.z), 40);
  },
});
const wallet = new WalletStore();
/** Hadiah & tukar barang: semua keputusan di server; klien hanya menampilkan & mengirim jawaban. */
const offerApi: OfferApi = {
  // jarak sedikit lebih kecil dari batas server (6 m) karena posisi pemain lain diinterpolasi
  friends: () => (player ? remote.near(player.body.x, player.body.z, SHOP.jarakBeri - 0.5) : []),
  create: async (kind, toId, give, want) => {
    const r = await net.createOffer(kind, toId, give, want);
    if (r.ok) {
      wallet.set(r);
      offerStore.apply([r.offer]);
    }
    return r;
  },
  respond: async (id, accept) => {
    const r = await net.respondOffer(id, accept);
    if (r.ok) wallet.set(r);
    return r;
  },
  cancel: async (id) => {
    const r = await net.cancelOffer(id);
    if (r.ok) wallet.set(r);
    return r;
  },
  peek: (toId) => net.peekBag(toId),
  allowGifts: () => session?.allowGifts !== false,
  allowTrades: () => session?.allowTrades !== false,
};
const offerStore = new OfferStore(offerApi);
/** Mode kelas: semua perubahan kendaraan/jetpack/portal/jual beli divalidasi server. */
const mobilityHost: MobilityHost = {
  wallet,
  buy: async (vendorId, itemId, qty) => {
    const r = await net.buy(vendorId, itemId, qty);
    if (r.ok) wallet.set(r);
    return r;
  },
  useItem: async (itemId) => {
    const r = await net.useItem(itemId);
    if (r.ok) wallet.set(r);
    return r;
  },
  offers: { store: offerStore, api: offerApi },
  enterVehicle: (id) => net.enterVehicle(id),
  exitVehicle: (p) => net.exitVehicle(p),
  setJetpack: (on, st) => net.setJetpack(on, st),
  useRift: (id) => net.useRift(id),
  startMission: (v: Vendor) => void openQuestion(v.id),
  missionDone: (id) => !!stage?.living?.vendors.done.has(id),
  hasMission: (id) => stage?.living?.vendors.missions?.has(id) ?? true,
  enterWorld: (w, via) => goScene(w, { via }),
  portalTertutup: (w) => (session?.worlds.includes(w) ? null : `${WORLDS.find((x) => x.id === w)?.nama ?? 'Dunia ini'} belum dibuka gurumu.`),
  notify: (t, k) => notify(t, k ?? 'info'),
  setBusy: (b) => lockInput('mobilitas', b),
};

async function openQuestion(pointId: string) {
  if (!player) return;
  questionOpen = true;
  lockInput('soal', true);
  let r: Awaited<ReturnType<typeof net.interact>>;
  try {
    r = await net.interact(pointId);
  } catch {
    r = { ok: false, error: 'Soal belum bisa dibuka. Coba lagi.' };
  }
  if (!r.ok) {
    questionOpen = false;
    lockInput('soal', false);
    notify(r.error, 'peringatan');
    return;
  }
  let ke = r.question.attempt;
  showQuestion(
    r.question,
    async (a) => {
      const res = await net.answer(r.question.token, a, ke);
      if (!res.ok) return res.error;
      if (res.result.canRetry) ke = 2;
      if (!res.result.canRetry) {
        stage?.points?.markDone(pointId);
        if (pointId.startsWith('V')) stage?.living?.vendors.done.add(pointId);
        lastScore.dijawab++;
        hud.setProgress(lastScore.dijawab, session?.progressTarget ?? null);
        if (res.result.correct && player) effects.sparkle(new THREE.Vector3(player.body.x, player.body.y + 2, player.body.z));
        hud.setScore(res.result.totalScore, lastScore.rank, lastScore.total);
      }
      return res.result;
    },
    (finished) => {
      if (!finished) net.closeQuestion();
      questionOpen = false;
      lockInput('soal', false);
      const target = session?.misi ? session.progressTarget : null;
      if (finished && target && lastScore.dijawab >= target) {
        sfx.victory();
        notify(`Hebat! Semua ${target} misi selesai. Tunggu gurumu membuka podium, ya!`, 'sukses');
        if (player) effects.confetti(new THREE.Vector3(player.body.x, player.body.y + 4, player.body.z));
      }
    },
  );
}

/** Masuk dunia: langsung bila permainan berjalan; bila belum → Ruang Tunggu. */
async function enterWorldFlow(w: WorldId) {
  const info = WORLDS.find((x) => x.id === w)!;
  if (!info.tersedia) return notify(`${info.nama} segera hadir.`, 'info');
  if (session && !session.worlds.includes(w)) return notify('Dunia ini akan dibuka gurumu.', 'kunci');
  if (session && (session.status === 'berjalan' || session.status === 'jeda')) {
    await goScene(w);
    return;
  }
  if (session?.status === 'selesai') return notify('Permainan sudah selesai.', 'info');
  pendingWorld = w;
  waiting?.close();
  waiting = new WaitingRoom(
    info.nama,
    (v) => net.setReady(v),
    () => {
      waiting?.close();
      waiting = null;
      pendingWorld = null;
      net.setReady(false);
    },
  );
  waiting.setRoster(roster);
  waiting.show();
}

async function changeAvatar() {
  lockInput('avatar', true);
  hud.setMode('none');
  try {
    avatarCfg = await pilihAvatar(avatarCfg, label(), async (cfg) => {
      const result = await net.setAvatar(cfg);
      if (!result.ok) throw new Error('error' in result ? result.error : 'Gagal menyimpan karakter. Coba lagi.');
    });
    player?.setAvatar(avatarCfg);
  } finally {
    hud.setMode(stage?.scene === 'lobi' ? 'lobi' : 'dunia');
    lockInput('avatar', false);
  }
}

/** Permainan sudah berjalan tetapi siswa masih di Ruang Tunggu (HP-nya tidur atau putus saat hitungan mundur): susulkan ke dunia. */
async function susulkan() {
  if (!waiting || (session?.status !== 'berjalan' && session?.status !== 'jeda')) return;
  const w = pendingWorld ?? startWorld();
  waiting.close();
  waiting = null;
  pendingWorld = null;
  if (!(await goScene(w))) void enterWorldFlow(w);
}

// ───────────────────────── event server ─────────────────────────
net.on<SessionPublicState>(EV.session, (s) => {
  const prev = session?.status;
  session = s;
  stage?.setEnabledWorlds(s.worlds);
  hud.setProgress(lastScore.dijawab, s.progressTarget);
  if (prev && prev !== s.status) {
    if (s.status === 'jeda') notify('Permainan dijeda guru.', 'peringatan');
    if (prev === 'jeda' && s.status === 'berjalan') notify('Permainan dilanjutkan!', 'sukses');
    // guru membuka lagi permainan yang sudah diakhiri: masuk ulang dengan identitas yang sama
    if (prev === 'selesai' && s.status === 'berjalan') blocker('Permainan dibuka lagi!', 'Gurumu memberi waktu tambahan. Lanjutkan misimu.', { label: 'Lanjutkan', fn: () => location.assign(`/?kode=${net.code}`) });
  }
});
net.on<RosterEntry[]>(EV.roster, (r) => {
  roster = r;
  waiting?.setRoster(r);
});
net.on<{ t: number; list: never[]; gone: string[] }>(EV.players, (m) => remote.apply(m));
net.on<{ world: WorldId; points: ActivePoint[] }>(EV.points, (m) => {
  if (stage?.scene === m.world) stage.setPoints(m.points);
});
net.on<{ poin: number; benar: number; dijawab: number; rank: number | null; total: number; sisa?: MisiSisa }>(EV.score, (s) => {
  lastScore = { poin: s.poin, rank: s.rank, total: s.total, dijawab: s.dijawab };
  setSisa(s.sisa);
  hud.setScore(s.poin, s.rank, s.total);
  hud.setProgress(s.dijawab, session?.progressTarget ?? null);
});
net.on<LeaderboardRow[]>(EV.leaderboard, (rows) => hud.setLeaderboard(rows));
net.on<{ text: string; kind?: string }>(EV.notify, (m) => notify(m.text, m.kind ?? 'info'));
net.on<VehicleStateMsg[]>(EV.vehicles, (list) => stage?.living?.parked.setStates(list));
net.on<WalletMsg>(EV.wallet, (w) => wallet.set(w));
net.on<ItemOffer[]>(EV.offers, (list) => offerStore.apply(list));
net.on<{ dari: string; itemId: string; qty: number }>(EV.gift, (g) => {
  const it = CATALOG[g.itemId];
  if (!it) return;
  giftsReceived++;
  wallet.addGift({ dari: g.dari, itemId: g.itemId, qty: g.qty });
  // teks pemberitahuan sudah ditampilkan alur TERIMA/TOLAK; di sini cukup tanda yang bertahan (lencana 🎁 + riwayat) & kilau
  if (player) effects.sparkle(new THREE.Vector3(player.body.x, player.body.y + 2, player.body.z));
});
let giftsReceived = 0;
net.on<{ x: number; y: number; z: number; reason: string; mode?: string }>(EV.teleport, (m) => {
  riding = false;
  if (mobility?.driving && m.mode !== 'jalan' && m.reason === 'koreksi') {
    // koreksi kecil dari server saat berkendara: geser kendaraan ke posisi sah terakhir
    Object.assign(mobility.driving.body, { x: m.x, y: m.y, z: m.z, speed: 0 });
    return;
  }
  if (mobility?.active && m.mode === 'jalan') mobility.forceWalk();
  player?.teleport(m.x, m.y, m.z);
  if (m.reason === 'pulih') notify('Hup! Kamu kembali ke tempat aman.', 'info');
});
net.on<{ n: number }>(EV.countdown, (m) => {
  countdown(m.n);
  if (m.n <= 0 && !pendingWorld && stage?.scene === 'lobi') pendingWorld = startWorld();
  if (m.n <= 0 && pendingWorld) {
    const w = pendingWorld;
    pendingWorld = null;
    waiting?.close();
    waiting = null;
    setTimeout(() => void goScene(w), 400);
  }
});
net.on<FinalResultMsg>(EV.ended, (r) => {
  ended = true;
  if (player) player.frozen = true;
  riding = false;
  document.querySelectorAll('.soal').forEach((n) => n.closest('.screen')?.remove());
  questionOpen = false;
  lockInput('soal', false);
  showFinal(r, () => {});
});
net.on<PodiumShowMsg>(EV.podium, (m) => void runPodium(m));
net.on<{ approved: boolean }>(EV.identityApproved, (m) => {
  if (me) me.approved = m.approved;
});
net.on<{ reason: string; retry?: boolean }>(EV.kicked, (m) => {
  net.forgetClaim(net.code);
  document.querySelectorAll('.screen').forEach((n) => n.id !== 'blocker' && n.remove());
  blocker(m.retry ? 'Belum disetujui guru' : 'Sesi berakhir untuk perangkat ini', m.reason, { label: m.retry ? 'Coba Lagi' : 'Muat Ulang', fn: () => location.reload() });
});

/**
 * Acara Podium Juara 3D. Server mengirim id + jam mulai (startAt) + juara → semua HP memutar linimasa yang sama.
 * Event yang sama datang lagi (sambung ulang / bergabung ulang) → acara yang sedang berjalan dilanjutkan, tidak diulang.
 * Server lama tanpa id/startAt → id dari isi juara, mulai saat diterima.
 */
let podiumShow: PodiumShow | null = null;
let podiumLoading: number | null = null;
let podiumThanks: HTMLElement | null = null;
function podiumMsgOf(m: Partial<PodiumShowMsg> & { top3: PodiumEntry[] }): PodiumMsg {
  const id = typeof m.id === 'number' ? m.id : [...JSON.stringify(m.top3.map((e) => [e.rank, e.absen, e.poin]))].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
  return { id, startAt: typeof m.startAt === 'number' ? m.startAt : net.serverNow() + 1500, top3: m.top3, total: m.total ?? m.top3.length, penonton: m.penonton ?? [], laguGuru: !!m.laguGuru };
}
async function runPodium(raw: Partial<PodiumShowMsg> & { top3: PodiumEntry[] }) {
  const msg = podiumMsgOf(raw);
  if (podiumShow?.id === msg.id || podiumLoading === msg.id) return; // acara ini sudah tampil / sedang dimuat
  podiumLoading = msg.id;
  try {
    document.querySelectorAll('.screen.gelap').forEach((n) => n.remove());
    podiumThanks?.remove();
    if (stage?.scene !== 'podium' || podiumShow) {
      // Muat panggung segar (juga untuk "Tampilkan Podium Lagi")
      if (!(await goScene('podium'))) return;
    }
    if (!stage) return;
    hud.setMode('none');
    if (player) player.frozen = true;
    music.setTheme('podium');
    music.setVariant('pembukaan');
    podiumShow = new PodiumShow(msg, {
      engine,
      stage,
      effects,
      music,
      serverNow: () => net.serverNow(),
      myAbsen: me?.absen ?? null,
      onEnd: () => {
        if (player) player.frozen = false;
        cam.snap();
        podiumThanks = ui.add(
          h('div', { class: 'panel banner-bawah pop' }, h('h3', null, 'Terima kasih sudah bermain EDUVERSE!'), h('p', { class: 'muted', style: 'font-weight:800;margin:4px 0 0' }, 'Kamu boleh menjelajahi arena podium.')),
        );
        setTimeout(() => podiumThanks?.remove(), 8000);
      },
    });
  } finally {
    podiumLoading = null;
  }
}

// Sambung ulang otomatis: bergabung lagi dengan identitas yang sama, kembali ke dunia & posisi terakhir yang
// tervalidasi server, pulihkan skor/tas/penawaran, lalu aktifkan kembali kontrol. Dicoba ulang bila gagal.
let rejoining = false;
async function rejoin(attempt = 1): Promise<void> {
  if (!net.code || !me || !net.connected) return;
  if (rejoining) return;
  rejoining = true;
  try {
    const r = await net.join(net.code);
    if (!r.ok) {
      // sesi berakhir/ditolak → beri tahu; galat sementara → coba lagi
      if (/tidak ditemukan|berakhir|selesai/i.test(r.error)) return void notify(r.error, 'peringatan');
      throw new Error(r.error);
    }
    session = r.state;
    roster = r.roster;
    if (!r.me) {
      // identitasnya dilepas guru selama HP ini putus: tanpa ini siswa bermain sendirian tanpa nilai
      blocker('Masuk lagi, ya', 'Gurumu mengatur ulang tempatmu saat sinyalmu putus. Tekan Muat Ulang, lalu masuk lagi.', { label: 'Muat Ulang', fn: () => location.reload() });
      return;
    }
    me = r.me;
    lastScore.poin = me.poin ?? lastScore.poin;
    hud.setScore(lastScore.poin, lastScore.rank, lastScore.total);
    wallet.set(me.dompet);
    if (stage && stage.scene !== 'podium') {
      // Server melepas kendaraan saat koneksi putus (kendaraan diparkir di posisi terakhir yang sah)
      mobility?.forceWalk();
      const res = await net.enter(stage.scene);
      if (res.ok && player) {
        player.teleport(res.spawn.x, res.spawn.y, res.spawn.z, player.ry);
        if (res.points) stage.setPoints(res.points, res.done);
        if (res.vehicles) stage.living?.parked.setStates(res.vehicles);
        if (mobility) mobility.hasJetpack = !!res.jetpack;
        wallet.set(res.dompet);
        offerStore.clearAll();
        offerStore.apply(res.offers);
        cam.snap();
      } else if (!res.ok && isWorldId(stage.scene)) {
        // dunia ditutup guru / permainan belum berjalan → kembali ke lobi dengan aman
        notify(res.error, 'info');
        rejoining = false;
        await goScene('lobi');
      }
    }
    terkunci(!!me.terkunci);
    void laporKeluar();
    lockInput('koneksi', false);
    input.reset();
    reconnects++;
    notify('Tersambung kembali!', 'sukses');
    void susulkan();
    if (r.podium) void runPodium(r.podium); // id sama → acara yang berjalan dilanjutkan, tidak diulang
  } catch (e) {
    // dicoba terus selama tersambung: berhenti mencoba berarti siswa bermain tanpa nilainya tercatat
    if (attempt === 5) notify(`${(e as Error).message} Kamu sedang dimasukkan kembali…`, 'peringatan');
    if (net.connected) setTimeout(() => void rejoin(attempt + 1), Math.min(5000, 600 * attempt));
  } finally {
    rejoining = false;
  }
}
let reconnects = 0;
net.onReconnect(() => void rejoin());

let offlineBanner: { close: () => void } | null = null;
let offlineTimer = 0;
net.socket.on('disconnect', (reason) => {
  lastDisconnect = reason;
  clearTimeout(offlineTimer);
  // putus singkat (< 2,5 dtk, mis. pindah menara seluler) tidak perlu dialog
  offlineTimer = window.setTimeout(() => {
    if (net.connected || !me || offlineBanner) return;
    lockInput('koneksi', true);
    offlineBanner = blocker('Koneksi terputus', 'Menyambung ulang ke server secara otomatis… Posisi, poin, dan tasmu aman.', { label: 'Muat Ulang', fn: () => location.reload() });
  }, 2500);
});
net.socket.on('connect', () => {
  clearTimeout(offlineTimer);
  offlineBanner?.close();
  offlineBanner = null;
  lockInput('koneksi', false);
});
let lastDisconnect = '';
// Kembali dari latar belakang (layar HP mati / pindah aplikasi): sambungkan segera tanpa menunggu jeda backoff
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !net.connected && me) net.socket.connect();
  pantauKeluar();
});

// ───────────────────────── kunci saat keluar dari halaman ─────────────────────────
let pergiSejak = 0;
/** Keluar yang belum diterima server (koneksi HP sering ikut putus saat aplikasinya ditinggal): dikirim setelah tersambung lagi. */
let keluarTertunda = 0;
let kunciLayar: { close: () => void } | null = null;
function pantauKeluar() {
  const main = !!me && session?.status === 'berjalan' && !!stage && isWorldId(stage.scene);
  if (document.hidden) {
    pergiSejak = main ? Date.now() : 0;
    return;
  }
  if (!pergiSejak) return;
  keluarTertunda = Math.max(keluarTertunda, Date.now() - pergiSejak, 1);
  pergiSejak = 0;
  void laporKeluar();
}
async function laporKeluar() {
  if (!keluarTertunda || !net.connected) return;
  const lama = keluarTertunda;
  const r = await net.left(lama);
  if (!r.ok) return;
  if (keluarTertunda === lama) keluarTertunda = 0;
  if (r.terkunci) terkunci(true);
  else if (r.peringatan) blocker('Jangan keluar dari permainan', 'Kamu baru saja membuka tab atau aplikasi lain. Sekali lagi, permainanmu terkunci dan hanya guru yang bisa membukanya.', { label: 'Mengerti', fn: () => document.getElementById('blocker')?.remove() });
}
function terkunci(on: boolean) {
  if (on === !!kunciLayar) return;
  lockInput('kunci', on);
  if (on) {
    document.querySelectorAll('.soal').forEach((n) => n.closest('.screen')?.remove());
    questionOpen = false;
    lockInput('soal', false);
    kunciLayar = blocker('Permainanmu terkunci', 'Kamu keluar dari halaman permainan. Angkat tanganmu dan minta gurumu menekan Buka kunci. Jawabanmu tetap aman.', undefined, 'terkunci');
  } else {
    kunciLayar?.close();
    kunciLayar = null;
    notify('Gurumu sudah membuka kuncinya. Jangan keluar lagi, ya!', 'sukses');
  }
}
net.on<{ locked: boolean }>(EV.locked, (m) => terkunci(m.locked));
window.addEventListener('online', () => {
  if (!net.connected && me) net.socket.connect();
});

// ───────────────────────── loop frame ─────────────────────────
let sendAcc = 0;
let lastPromptKey = '';
engine.onFrame((dt, t) => {
  effects.update(dt);
  podiumShow?.update(dt, t);
  if (orbit || !player || !stage) {
    // Panorama welcome: kamera berputar pelan mengelilingi lobi
    const a = t * 0.08;
    engine.camera.position.set(Math.cos(a) * 52, 26, Math.sin(a) * 52);
    engine.camera.lookAt(0, 3, 0);
    stage?.update(dt, t, 0, 0, net.serverNow());
    return;
  }
  // Kamera: putar dari geser/seret
  cam.yaw += input.camYaw;
  cam.pitch = Math.max(-0.3, Math.min(1.1, cam.pitch + input.camPitch));
  input.camYaw = 0;
  input.camPitch = 0;
  cam.distance = Math.max(cam.minDist, Math.min(cam.maxDist, cam.distance + input.zoom));
  input.zoom = 0;

  // Mode uji: tahan tombol SELAM / LOMPAT lewat input yang sama dengan pemain sungguhan
  if (debug && debugHold.dive) input.dive = true;
  // Autopilot khusus mode uji (?debug=1): berjalan biasa ke target lewat input yang sama — server tetap memvalidasi.
  if (debug && autopilot) {
    const dx = autopilot.x - player.body.x;
    const dz = autopilot.z - player.body.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 1.6) {
      autopilot = null;
      input.moveX = input.moveY = 0;
    } else {
      cam.yaw = Math.atan2(-dx, -dz);
      input.moveX = 0;
      input.moveY = 1;
      input.jump = player.body.grounded && t % 1.2 < 0.05; // lompat kecil sesekali bila tersangkut
    }
  }

  const bus = stage.bus;
  if (riding && bus) {
    const s = bus.seat();
    player.update(dt, input, cam, stage.collision, { ...s, heading: bus.heading });
    if (input.jump) {
      input.jump = false;
      void doAction();
    }
  } else if (!(mobility && mobility.update(dt, t))) player.update(dt, input, cam, stage.collision);
  player.lowGravity = isWorldId(stage.scene) && WORLD_ENV[stage.scene].lowGravity;
  hud.setCanDive(isWorldId(stage.scene) && (WORLD_ENV[stage.scene].oxygen || player.body.swimming));
  // Dunia Laut: oksigen berkurang saat kepala di bawah air (kecuali di kapal selam); habis → otomatis naik ke permukaan
  if (isWorldId(stage.scene) && WORLD_ENV[stage.scene].oxygen && !mobility?.driving) {
    const under = player.body.submerged >= 0.98;
    document.body.classList.toggle('bawah-air', under);
    stage.setUnderwater(under);
    oxygen = under ? Math.max(0, oxygen - dt) : Math.min(OXYGEN_SECONDS, oxygen + dt * 6);
    hud.setOxygen(under || oxygen < OXYGEN_SECONDS ? oxygen / OXYGEN_SECONDS : null);
    music.setUnderwater(under);
    music.setOxygenLow(under && oxygen < OXYGEN_SECONDS * 0.25);
    if (under && oxygen <= 0) {
      const w = stage.collision.waterAt(player.body.x, player.body.z);
      player.teleport(player.body.x, (w?.surface ?? 0) - 1.2, player.body.z, player.ry);
      oxygen = OXYGEN_SECONDS * 0.3;
      notify('Oksigen habis! Kamu dibawa naik ke permukaan. Ambil napas dulu ya.', 'peringatan');
    }
  } else {
    stage.setUnderwater(false);
    hud.setOxygen(null);
    document.body.classList.remove('bawah-air');
    music.setUnderwater(false);
    music.setOxygenLow(false);
  }
  // Hutan: nuansa misteri ringan di Gua Kristal
  if (stage.scene === 'hutan') music.setVariant(zoneIn('hutan', player.body.x, player.body.z)?.id === 'gua' ? 'misteri' : '');

  const b = player.body;
  if (b.y < -30) {
    player.teleport(stage.spawn.x, stage.spawn.y + 0.5, stage.spawn.z);
    notify('Hup! Kamu kembali ke tempat aman.', 'info');
  }
  // Selama acara, siswa tampil di tribun/podium; avatar yang dikendalikan disembunyikan agar tidak dobel
  const acara = !!podiumShow?.cinematic;
  player.avatar.root.visible = !acara;
  remote.root.visible = !acara;
  if (podiumShow?.cinematic) podiumShow.applyCamera(engine.camera, dt, t);
  else {
    const ct = mobility?.camTarget() ?? b;
    cam.update(dt, ct.x, ct.y, ct.z, stage.collision);
  }
  engine.followSun(b.x, b.y, b.z);
  ikutKegiatan.update(dt, player);
  stage.update(dt, t, b.x, b.z, net.serverNow(), b.y);
  if (!mobility?.driving && !riding && !busy) stage.discoveries?.update(t, b.x, b.y, b.z);
  remote.update(dt, engine.camera.position);

  // Tombol interaksi hanya muncul saat dekat objek
  prompt = questionOpen || ended || ikutKegiatan.sedang ? null : riding ? { kind: 'bus', id: 'bus', label: 'Turun Bus' } : mobility?.driving || (mobility?.prompt?.kind === 'pedagang' && stage.vendorFirst(mobility.prompt.id, b.x, b.y, b.z)) ? mobility.prompt : (stage.nearestPrompt(b.x, b.y, b.z) ?? mobility?.prompt ?? null);
  const key = prompt ? `${prompt.kind}:${prompt.id}` : '';
  if (key !== lastPromptKey) {
    lastPromptKey = key;
    hud.setAction(prompt ? (input.touch ? prompt.label : `${prompt.label} [E]`) : null);
  }

  // Kirim posisi 10×/detik (server memvalidasi kecepatan & batas peta)
  sendAcc += dt;
  if (sendAcc >= 1 / LIMITS.stateHz) {
    sendAcc = 0;
    net.sendState({ scene: stage.scene, x: round(b.x), y: round(b.y), z: round(b.z), ry: round(player.ry), anim: player.anim, riding, ...(mobility?.netExtras() ?? {}) });
  }
  hud.updateTimer(session, net.serverNow());
  hud.setEnergy((mobility?.fuel ?? JETPACK.fuelMax) / JETPACK.fuelMax);
  if (isWorldId(stage.scene)) hud.drawMinimap(b.x, b.z, cam.yaw, player.ry, pointList(), remote.positions(), stage.scene);
  if (debug) debugEl.textContent = `FPS ${engine.fps.toFixed(0)} · ${engine.level} · chunk ${JSON.stringify(stage.view?.stats())} · pemain lain ${remote.count()} · draw ${engine.renderer.info.render.calls}`;
  exposeState();
});
let autopilot: { x: number; z: number } | null = null;
const debugHold = { dive: false, jump: false };
if (debug) {
  (window as unknown as { __eduDebug: unknown }).__eduDebug = {
    goTo: (x: number, z: number) => void (autopilot = { x, z }),
    stop: () => {
      autopilot = null;
      input.moveX = input.moveY = 0;
      input.jump = false;
    },
    walking: () => autopilot !== null,
    openPoints: () => (stage?.points?.list() ?? []).filter((e) => !e.done && !e.p.hidden && !e.p.id.startsWith('V')).map((e) => ({ id: e.p.id, x: e.p.x, y: e.p.y, z: e.p.z, object: e.p.object })),
    action: () => void doAction(),
    control: (c: Record<string, boolean>) => mobility?.setControl(c),
    /** Uji keamanan (mode ?debug=1): kirim permintaan mentah — server tetap memvalidasi semuanya. */
    raw: { enterVehicle: (id: string) => net.enterVehicle(id), useRift: (id: string) => net.useRift(id), setJetpack: (on: boolean, st?: string) => net.setJetpack(on, st), buy: (v: string, i: string, q: number) => mobilityHost.buy(v, i, q), useItem: (i: string) => mobilityHost.useItem(i), give: (to: string, i: string, q: number) => offerApi.create('hadiah', to, { itemId: i, qty: q }, null), respond: (id: string, a: boolean) => offerApi.respond(id, a), cancel: (id: string) => offerApi.cancel(id) },
    friends: (r = 50) => (player ? remote.near(player.body.x, player.body.z, r) : []),
    /** Warga yang memegang misi yang belum selesai (mode Misi). */
    vendorMissions: () => (stage?.points?.list() ?? []).filter((e) => !e.done && e.p.id.startsWith('V')).map((e) => ({ id: e.p.id, x: e.p.x, y: e.p.y, z: e.p.z })),
    vendors: () => stage?.living?.layout.vendors.map((v) => ({ id: v.id, x: v.x, y: v.y, z: v.z })) ?? [],
    rifts: () => stage?.living?.layout.rifts.map((r) => ({ id: r.id, x: r.x, y: r.y, z: r.z, to: r.to })) ?? [],
    /** Uji: putuskan transport Socket.IO seperti jaringan HP yang hilang (klien menyambung ulang sendiri). */
    dropConnection: () => net.socket.io.engine?.close(),
    exitVehicle: () => (mobility?.driving ? mobility.act({ kind: 'turun', id: mobility.driving.id, label: '' }) : null),
    hold: (k: Partial<typeof debugHold>) => {
      Object.assign(debugHold, k);
      if (!debugHold.dive) input.dive = false;
      // lompat lewat jalur yang sama dengan tombol Lompat di layar (termasuk jump buffer)
      if (k.jump !== undefined) input.pressJump(k.jump);
    },
  };
}
const round = (v: number) => Math.round(v * 100) / 100;
const debugEl = h('div', { class: 'stat' });
if (debug) document.body.appendChild(debugEl);

/** Status ringkas untuk uji otomatis (Playwright) — tidak berisi data rahasia. */
function exposeState() {
  (window as unknown as { __edu: unknown }).__edu = {
    scene: stage?.scene ?? null,
    input: { ...input.debugState(), locks: [...inputLocks] },
    net: { connected: net.connected, reconnects, lastDisconnect, banner: !!offlineBanner },
    cam: { x: round(engine.camera.position.x), y: round(engine.camera.position.y), z: round(engine.camera.position.z) },
    others: remote.named(),
    music: music.state(),
    env: { lowGravity: !!player?.lowGravity, oxygen: round(oxygen), oxygenBar: hud.oxygenShown, swimming: !!player?.body.swimming, submerged: player ? round(player.body.submerged) : 0, sky: stage ? (engine.scene.background as THREE.Color | null)?.getHex() ?? null : null, langit: stage?.ambience?.scene ?? null },
    pos: player ? { x: player.body.x, y: player.body.y, z: player.body.z } : null,
    remotes: remote.count(),
    remoteChars: remote.characters(),
    myChar: avatarCfg.karakter,
    podium: stage?.podiumShown ?? [],
    podiumShow: podiumShow?.state() ?? null,
    points: stage?.points?.list().length ?? 0,
    misi: session?.misi ? { target: session.progressTarget, selesai: lastScore.dijawab, terbuka: (stage?.points?.list() ?? []).filter((e) => !e.done).length } : null,
    score: lastScore.poin,
    status: session?.status ?? null,
    prompt: prompt?.kind ?? null,
    promptId: prompt?.id ?? null,
    fps: engine.fps,
    mobility: mobility?.snapshot() ?? null,
    traffic: stage?.living?.traffic.snapshot() ?? null,
    warga: stage?.living?.warga.snapshot() ?? null,
    kegiatan: { sedang: ikutKegiatan.sedang, selesai: [...ikutKegiatan.selesai] },
    sisa: sisaMisi ?? null,
    myId: net.socket.id ?? null,
    remoteModes: remote.modes(),
    giftsReceived,
    offers: { pending: [...offerStore.pending.values()].map((o) => ({ id: o.id, kind: o.kind, dari: o.dari.nama, ke: o.ke.nama, give: o.give, want: o.want, status: o.status })), ...offerStore.stats },
    vehicles: stage?.living?.parked.all().map((v) => ({ id: v.id, driver: v.driver ? 'ya' : null, x: Math.round(v.x), z: Math.round(v.z) })) ?? [],
  };
}

// ───────────────────────── alur pembuka ─────────────────────────
async function boot() {
  engine.start();
  layarMenyala();
  await splash(async (progress) => {
    progress(0.2);
    await new Promise((r) => setTimeout(r, 30));
    buildLobby();
    progress(0.4);
    await new Promise((r) => setTimeout(r, 30));
    loadStage('lobi');
    progress(0.7);
    await new Promise((r) => setTimeout(r, 30));
    buildKota(); // siapkan data Dunia Kota (sekali, deterministik)
    progress(1);
  });
  await welcome();

  // Masuk sesi
  let joined: Awaited<ReturnType<NetClient['join']>> | null = null;
  let typed = '';
  await masukSesi(params.get('kode') ?? '', async (code) => {
    const r = await net.join(code);
    if (!r.ok && (gameTablet(r.game) || gameOffline(r.game))) {
      window.location.href = `/${r.game}/?kode=${code}`;
      return `Membuka ${GAME_NAMA[r.game]}…`;
    }
    if (!r.ok) return r.error;
    typed = code;
    joined = r;
    return null;
  });
  const j = joined as unknown as Extract<Awaited<ReturnType<NetClient['join']>>, { ok: true }>;
  session = j.state;
  roster = j.roster;
  me = j.me;
  // kode pribadi tetap di alamat: memuat ulang / membuka lagi besok langsung ke permainan kelas yang sedang dibuka
  history.replaceState(null, '', `?kode=${j.code ? typed : net.code}`);

  // Identitas (sekali per sesi; perangkat yang sama otomatis dikenali lewat token)
  let isNew = false;
  if (j.baru && me) {
    isNew = true;
    await pastikanAku(me);
  }
  if (!me) {
    isNew = true;
    await pilihIdentitas(roster, j.preset, async (absen, nama) => {
      const r = await net.claim(absen, nama);
      if (!r.ok) return r.error;
      me = r.me;
      return null;
    });
  }
  if (!me) return;
  if (!me.approved) {
    const w = menungguGuru();
    await new Promise<void>((resolve) => {
      const iv = setInterval(() => {
        if (me?.approved) {
          clearInterval(iv);
          resolve();
        }
      }, 300);
    });
    w.close();
  }
  avatarCfg = me.avatar ?? avatarCfg;
  wallet.set(me.dompet);
  offerStore.myAbsen = me.absen;
  hud.setProfile(me.nama, me.absen);
  lastScore = { poin: me.poin ?? 0, rank: null, total: 0, dijawab: me.dijawab ?? 0 };
  hud.setScore(lastScore.poin, null, 0);
  if (isNew) avatarCfg = await pilihAvatar(avatarCfg, label(), async (cfg) => {
    const result = await net.setAvatar(cfg);
    if (!result.ok) throw new Error('error' in result ? result.error : 'Gagal menyimpan karakter. Coba lagi.');
  });
  ui.clearScreens();

  // Kembali ke dunia terakhir bila permainan sedang berjalan, jika tidak ke lobi
  const last = me.lastScene;
  const running = session.status === 'berjalan' || session.status === 'jeda';
  if (running) {
    if (me.terkunci) terkunci(true);
    if (last && last !== 'lobi' && last !== 'podium' && (await goScene(last))) return;
    if (await goScene(startWorld())) return;
  }
  await goScene('lobi');
  if (session.status === 'selesai' && j.podium) void runPodium(j.podium);
  else if (session.status === 'selesai') notify('Permainan sesi ini sudah selesai. Tunggu podium dari gurumu.', 'info');
  // Tanpa memilih dunia: ruang tunggu langsung tampil, dan begitu guru menekan Mulai semua siswa masuk bersama
  else void enterWorldFlow(startWorld());
}

void boot();

// Setelah semua logika frame membaca masukan: lepaskan "latch" ketukan Lompat (harus didaftarkan SETELAH loop utama)
engine.onFrame(() => input.endFrame());
