/**
 * Pantau seperti di aplikasi CBT: kode masuk, kunci saat keluar, lalu pantauan siswa (centang → tindakan).
 * Khusus game: papan skor, sebaran siswa per dunia, umpan jawaban, serta hadiah dan tukar barang di lipatan bawah.
 * Data real-time datang dari namespace Socket.IO /teacher (cookie guru), bukan simulasi.
 */
import { pilihLagu, tampilkanPodium } from '../lagu.js';
import { io, type Socket } from 'socket.io-client';
import QRCode from 'qrcode';
import { gameOffline, gameTablet, formatWaktu, plainText, EV, WORLD_ENV, worldZones, isWorldId, WORLDS, type WorldId, CHARACTERS, CATALOG, OFFER_STATUS_LABEL, type OfferStatus, type SessionPublicState, type AvatarConfig } from '@eduverse/shared';
import { h, api, btn, toast, onLeave, fmtDate, modal, formDialog, field, input, getToken } from '../lib.js';
import { SERVER_URL } from '../server.js';
import { bukaLagi, linkPantau, namaKelas } from './ujian.js';

export interface LiveStudent {
  absen: number;
  nama: string;
  kelas?: string | null;
  claimed: boolean;
  approved: boolean;
  online: boolean;
  ready: boolean;
  scene: string | null;
  zone: string | null;
  zoneName: string | null;
  mode?: string | null;
  saldo?: number;
  barang?: number;
  x: number | null;
  z: number | null;
  poin: number;
  benar: number;
  dijawab: number;
  waktuMs?: number | null;
  rank: number | null;
  /** Terkunci karena keluar dari halaman; `keluar` = berapa kali pindah aplikasi. */
  terkunci?: boolean;
  keluar?: number;
  avatar: AvatarConfig | null;
}
export interface LiveData {
  state: SessionPublicState;
  students: LiveStudent[];
  scenes: Record<string, number>;
  zones: Record<string, number>;
  online: number;
  connections: number;
  podiumShown: boolean;
}
interface FeedItem {
  at: number;
  absen: number;
  nama: string;
  subject: string | null;
  topic: string | null;
  prompt: string;
  correct: boolean;
  points: number;
  attempt: number;
  zone: string | null;
}
interface SessionDetail {
  id: string;
  code: string;
  title: string;
  className: string;
  settings: { kodeKelas?: string | null; kunciKeluar?: boolean; game?: string; durationMinutes?: number };
  link: string;
  live: LiveData;
}
interface Results {
  rows: { rank: number; absen: number; nama: string; poin: number; benar: number; dijawab: number; ketepatan: number; waktuMs: number | null }[];
  answerCount: number;
  perSubject: Record<string, { benar: number; total: number }>;
  recent: { created_at: string; absen: number; nickname: string; subject: string | null; prompt: string; correct: boolean; points: number; attempt: number }[];
}

const nn = (...xs: (Node | null)[]) => xs.filter((x): x is Node => x !== null);
/** Lencana karakter pilihan siswa (warna + nama karakter). */
function charBadge(a: AvatarConfig | null | undefined) {
  const c = a ? CHARACTERS[a.karakter] : undefined;
  if (!c) return h('span', { class: 'muted' }, '—');
  return h('span', { class: 'chip', style: `background:${c.warna}22;border:2px solid ${c.warna};color:#1E2A4A` }, h('span', { class: 'dot', style: `background:${c.warna}` }), c.nama);
}
const STATUS: Record<string, string> = { menunggu: 'Menunggu siswa', hitung: 'Hitung mundur', berjalan: 'Permainan berjalan', jeda: 'Dijeda', selesai: 'Selesai' };
const SCENE: Record<string, string> = { lobi: 'Lobi', kota: 'Dunia Kota', hutan: 'Dunia Hutan', laut: 'Dunia Laut', angkasa: 'Luar Angkasa', podium: 'Podium' };

export async function liveView(id: string): Promise<HTMLElement> {
  const d = await api<SessionDetail>(`/sessions/${id}`);
  if (gameTablet(d.settings.game) || gameOffline(d.settings.game)) location.replace(linkPantau(id, d.settings.game));
  // Tautan siswa harus menuju host game yang sedang diuji, bukan PUBLIC_URL backend
  // yang bisa tertinggal di domain produksi lama.
  const studentUrl = new URL('/', window.location.origin);
  // Kelas dengan kode pribadi: cukup alamat game, siswa mengetik kode di kartunya
  const kodePribadi = !!d.settings.kodeKelas;
  if (!kodePribadi) studentUrl.searchParams.set('kode', d.code);
  // Pertahankan tautan berbagi Vercel pada preview terlindungi jika tersedia.
  const share = new URLSearchParams(window.location.search).get('_vercel_share');
  if (share) studentUrl.searchParams.set('_vercel_share', share);
  const studentLink = studentUrl.toString();
  let live = d.live;
  let offset = live.state.serverNow - Date.now();
  const feed: FeedItem[] = [];

  // ---------- kepala: kode + tautan + QR ----------
  const qr = h('canvas', { style: 'width:150px;height:150px;border-radius:12px;background:#fff' }) as HTMLCanvasElement;
  void QRCode.toCanvas(qr, studentLink, { width: 150, margin: 1, color: { dark: '#1E2A4A', light: '#FFFFFF' } }).catch(() => undefined);
  const statusEl = h('span', { class: 'status' });
  const timerEl = h('div', { class: 'kode', style: 'font-size:clamp(32px,5vw,48px);letter-spacing:.04em' }, '--:--');
  const countsEl = h('div', { class: 'row' });
  const controls = h('div', { class: 'row' });

  const act = (path: string, body?: unknown) => async () => {
    const r = await api<{ live: LiveData }>(`/sessions/${id}/${path}`, { method: 'POST', json: body ?? {} });
    apply(r.live);
  };
  const confirmAct = (q: string, fn: () => Promise<void>) => async () => {
    if (!confirm(q)) return;
    await fn();
  };

  const studentsBody = h('tbody');
  const gameBody = h('tbody');
  const lbEl = h('div', { class: 'col', style: 'gap:6px' });
  const feedEl = h('div', { class: 'feed' });
  const heat = h('canvas', { class: 'heat', width: 600, height: 600 }) as HTMLCanvasElement;
  const zoneList = h('div', { class: 'col', style: 'gap:4px' });
  // Peta sebaran per dunia (guru memilih tab dunia)
  let heatWorld: WorldId = 'kota';
  const heatTitle = h('h2', { style: 'margin:0' }, 'Sebaran Siswa — Dunia Kota');
  const heatTabs = h('div', { class: 'row wrap', style: 'gap:6px' });
  const renderHeatTabs = () =>
    heatTabs.replaceChildren(
      ...live.state.worlds.filter(isWorldId).map((w) => {
        const n = live.students.filter((st) => st.online && st.scene === w).length;
        return h('button', { type: 'button', class: `btn kecil ${w === heatWorld ? 'biru' : 'putih'}`, 'data-heat-world': w, onclick: () => ((heatWorld = w), renderHeatTabs(), renderHeat()) }, `${WORLDS.find((x) => x.id === w)?.nama ?? w} (${n})`);
      }),
    );
  const resultsEl = h('div', { class: 'col' });

  const tambahWaktu = () => {
    const menit = input('menit', { type: 'number', min: '1', max: '60', value: '5', inputmode: 'numeric' });
    formDialog('Tambah waktu', [h('p', null, 'Waktu permainan berlaku untuk semua siswa di ujian ini.'), field('Tambahan (menit)', menit)], 'Simpan', async () => act('extend', { minutes: Number(menit.value) || 5 })());
  };
  function renderControls() {
    const st = live.state.status;
    const jalan = st === 'berjalan' || st === 'jeda';
    controls.replaceChildren(...nn(
      h('a', { class: 'btn', href: `#/sesi/${id}/hasil` }, 'Hasil'),
      h('a', { class: 'btn', href: `#/sesi/${id}/papan` }, 'Papan Peringkat'),
      st === 'menunggu' || st === 'selesai' ? btn('Hapus ujian', 'merah', confirmAct('Hapus ujian ini? Semua jawaban dan nilai siswanya dihapus permanen, termasuk dari Arsip Nilai. Unduh Excel dulu bila masih diperlukan. Paket soal tetap ada.', async () => {
        await api(`/sessions/${id}`, { method: 'DELETE' });
        location.hash = '#/';
      })) : null,
      jalan ? btn('Tambah waktu', '', tambahWaktu) : null,
      st === 'berjalan' ? btn('Jeda', '', act('pause')) : null,
      st === 'jeda' ? btn('Lanjutkan', 'utama', act('resume')) : null,
      jalan || st === 'hitung' ? btn('Akhiri permainan', 'merah', confirmAct('Akhiri permainan sekarang? Jawaban yang sudah masuk tetap dinilai.', act('end'))) : null,
      st === 'menunggu' ? btn('Mulai permainan', 'utama', act('start')) : null,
      st === 'selesai' ? btn('Buka lagi', '', () => bukaLagi(id, async () => apply((await api<SessionDetail>(`/sessions/${id}`)).live))) : null,
      st === 'selesai' ? btn('Lagu Juara', '', pilihLagu) : null,
      st === 'selesai' ? btn(live.podiumShown ? 'Tampilkan Podium Lagi' : 'Tampilkan Podium 3D', 'utama', async () => apply(await tampilkanPodium<LiveData>(id, Math.min(3, live.students.filter((s) => s.claimed).length)))) : null,
    ));
  }

  // ---------- kunci saat keluar ----------
  let kunci = !!d.settings.kunciKeluar;
  const kunciEl = h('div', { class: 'aturan-kunci' });
  const renderKunci = () =>
    kunciEl.replaceChildren(
      h('p', null, h('strong', null, `Kunci saat keluar: ${kunci ? 'aktif' : 'mati'}.`), kunci ? ' Siswa yang membuka tab atau aplikasi lain terkunci sampai Anda membukanya.' : ' Siswa yang keluar bisa langsung melanjutkan permainannya.'),
      btn(kunci ? 'Matikan' : 'Aktifkan', 'kecil', async () => {
        await api(`/sessions/${id}`, { method: 'PATCH', json: { settings: { kunciKeluar: !kunci } } });
        kunci = !kunci;
        toast(`Kunci saat keluar ${kunci ? 'diaktifkan' : 'dimatikan'}.`);
        renderKunci();
      }),
    );
  renderKunci();

  const belumEl = h('p', { class: 'samar', style: 'margin:0' }, 'Siswa belum dapat mulai. Tekan Mulai permainan bila semua sudah siap.');
  function renderHeader() {
    belumEl.hidden = live.state.status !== 'menunggu';
    statusEl.className = `status ${live.state.status}`;
    statusEl.textContent = STATUS[live.state.status] ?? live.state.status;
    const waitingList = live.students.filter((s) => s.claimed && !s.approved);
    const waiting = waitingList.length;
    countsEl.replaceChildren(...nn(
      h('span', { class: 'chip hijau' }, `${live.online} siswa online`),
      waiting ? h('span', { class: 'chip oranye' }, `${waiting} menunggu persetujuan`) : null,
      waiting
        ? btn(`Setujui Semua (${waiting})`, 'utama kecil', async () => {
            for (const s of waitingList) await api(`/sessions/${id}/roster/${s.absen}/approve`, { method: 'POST' });
            toast(`${waiting} siswa disetujui`);
          })
        : null,
      ...Object.entries(live.scenes).map(([k, n]) => h('span', { class: 'chip abu' }, `${SCENE[k] ?? k}: ${n}`)),
    ));
  }

  function tick() {
    const st = live.state;
    let ms: number | null = null;
    if (st.status === 'berjalan' && st.endsAt) ms = st.endsAt - (Date.now() + offset);
    else if (st.status === 'jeda') ms = st.remainingMs;
    if (ms === null) timerEl.textContent = st.status === 'selesai' ? 'Selesai' : '--:--';
    else {
      const s = Math.max(0, Math.ceil(ms / 1000));
      timerEl.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
      studentsBody.querySelectorAll('.sisa').forEach((e) => (e.textContent = timerEl.textContent));
    }
  }

  // ---------- pantauan siswa ----------
  const terpilih = new Set<number>();
  const semua = h('input', { type: 'checkbox', 'aria-label': 'Pilih semua siswa' });
  semua.addEventListener('change', () => {
    terpilih.clear();
    if (semua.checked) for (const s of live.students) terpilih.add(s.absen);
    renderStudents();
  });
  const ringkas = h('p');
  const tuntas = (s: LiveStudent) => (live.state.progressTarget ? s.dijawab >= live.state.progressTarget : false);
  function keadaan(s: LiveStudent): [string, string] {
    if (s.terkunci) return ['kunci', 'Terkunci'];
    if (!s.claimed) return ['', 'Belum masuk'];
    if (!s.approved) return ['awas', 'Perlu disetujui'];
    if (live.state.status === 'selesai' || tuntas(s)) return ['selesai', 'Selesai'];
    if (!s.online) return ['awas', 'Terputus'];
    return live.state.status === 'menunggu' ? ['', 'Sudah masuk'] : ['mengerjakan', 'Mengerjakan'];
  }
  const aksiSiswa = async (absen: number[], a: string) => {
    for (const n of absen) await api(`/sessions/${id}/roster/${n}/${a}`, { method: 'POST' });
  };
  const massal = (a: string, label: string, cocok: (s: LiveStudent) => boolean, tanya?: (n: string) => string, cls = '') =>
    btn(label, `kecil ${cls}`, async () => {
      if (!terpilih.size) return toast('Centang siswa terlebih dahulu.', true);
      const kena = live.students.filter((s) => terpilih.has(s.absen) && cocok(s));
      if (!kena.length) return toast('Tidak ada siswa yang sesuai untuk tindakan ini.', true);
      if (tanya && !confirm(tanya(kena.length === 1 ? kena[0]!.nama : `${kena.length} siswa`))) return;
      await aksiSiswa(kena.map((s) => s.absen), a);
      terpilih.clear();
      semua.checked = false;
      toast(`Berhasil untuk ${kena.length} siswa.`);
      renderStudents();
    });
  const tombolMassal = h(
    'div',
    { class: 'aksi' },
    massal('unlock', 'Buka kunci', (s) => !!s.terkunci),
    massal('approve', 'Setujui', (s) => s.claimed && !s.approved),
    massal('reset', 'Reset login', (s) => s.claimed),
    massal('restart', 'Ulang dari awal', (s) => s.dijawab > 0, (n) => `Hapus permanen semua jawaban dan nilai ${n} di ujian ini, lalu mulai dari awal?`, 'merah'),
    massal('kick', 'Keluarkan', () => true, (n) => `Keluarkan ${n} dari ujian ini?`, 'merah'),
  );

  function renderStudents() {
    const n = (t: string) => live.students.filter((s) => keadaan(s)[1] === t).length;
    const nk = n('Terkunci');
    ringkas.textContent = `${n('Mengerjakan')} mengerjakan, ${n('Selesai')} selesai, ${n('Belum masuk') + n('Sudah masuk') + n('Perlu disetujui')} belum mulai${nk ? `, ${nk} terkunci` : ''}`;
    const target = live.state.progressTarget;
    const sisa = timerEl.textContent ?? '';
    const fokus = (document.activeElement as HTMLElement | null)?.dataset?.pilih;
    studentsBody.replaceChildren(
      ...(live.students.length
        ? live.students.map((s) => {
            const [cls, teks] = keadaan(s);
            const cek = h('input', { type: 'checkbox', checked: terpilih.has(s.absen), 'data-pilih': String(s.absen), 'aria-label': `Pilih ${s.nama}` });
            cek.addEventListener('change', () => (cek.checked ? terpilih.add(s.absen) : terpilih.delete(s.absen)));
            const satu = (a: string, label: string, cls2: string) => btn(label, `kecil ${cls2}`, () => aksiSiswa([s.absen], a), { 'aria-label': `${label} ${s.nama}` });
            const td = (label: string, ...isi: (Node | string | null)[]) => h('td', { 'data-label': label }, ...isi);
            return h(
              'tr',
              { 'data-siswa': String(s.absen) },
              td('', cek),
              td('Nama', h('strong', null, s.nama), h('span', { class: 'samar' }, ` (${s.absen})`)),
              td('Kelas', s.kelas ?? d.className),
              td(
                'Status',
                h('span', { class: `cap ${cls}` }, teks),
                s.terkunci ? satu('unlock', 'Buka kunci', 'utama') : null,
                s.claimed && !s.approved ? satu('approve', 'Setujui', 'utama') : null,
                s.claimed && !s.approved ? satu('reject', 'Tolak', '') : null,
              ),
              td('Terjawab', target ? h('span', { class: 'persen' }, h('progress', { max: target, value: Math.min(s.dijawab, target) }), `${s.dijawab}/${target}`) : String(s.dijawab)),
              td('Sisa waktu', keadaan(s)[1] === 'Mengerjakan' ? h('span', { class: 'sisa' }, sisa) : ''),
              td('Pindah aplikasi', s.keluar ? h('span', { class: 'cap awas' }, `${s.keluar} kali`) : ''),
            );
          })
        : [h('tr', null, h('td', { colspan: 7, class: 'muted' }, 'Belum ada siswa. Bagikan kode atau alamat di atas.'))]),
    );
    if (fokus) studentsBody.querySelector<HTMLElement>(`[data-pilih="${fokus}"]`)?.focus();
    gameBody.replaceChildren(
      ...live.students
        .filter((s) => s.claimed)
        .map((s) =>
          h(
            'tr',
            null,
            h('td', { style: 'font-weight:700' }, s.nama),
            h('td', null, s.online ? `${SCENE[s.scene ?? ''] ?? '—'}${s.zoneName ? ' · ' + s.zoneName : ''}${s.mode && s.mode !== 'Berjalan' ? ' · ' + s.mode : ''}` : '—'),
            h('td', null, charBadge(s.avatar)),
            h('td', null, `${s.poin} poin, ${s.benar} benar`),
            h('td', { title: 'Uang virtual tidak memengaruhi nilai' }, s.saldo === undefined ? '—' : `Rp${s.saldo.toLocaleString('id-ID')} · ${s.barang ?? 0} barang`),
          ),
        ),
    );
  }

  function renderLeaderboard() {
    const rows = live.students.filter((s) => s.rank !== null).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)).slice(0, 10);
    const medal = ['#FFC93C', '#C9D3E3', '#E7A36B'];
    lbEl.replaceChildren(
      ...(rows.length
        ? rows.map((s) =>
            h(
              'div',
              { class: 'row', style: 'padding:8px 10px;border-radius:12px;background:#F5F8FD;flex-wrap:nowrap' },
              h('div', { style: `width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-family:var(--judul);font-weight:700;font-weight:700;background:${medal[(s.rank ?? 9) - 1] ?? '#E4EAF4'}` }, String(s.rank)),
              h('div', { class: 'grow', style: 'font-weight:700' }, `${s.nama} `, h('span', { class: 'muted' }, `(${s.absen})`)),
              h('div', { style: 'font-family:var(--judul);font-weight:700;font-size:20px' }, String(s.poin)),
            ),
          )
        : [h('p', { class: 'muted' }, 'Papan skor muncul setelah ada jawaban.')]),
    );
  }

  /** Peta panas Kota: zona berwarna + titik posisi tiap siswa (posisi dari server, diperbarui ±2,5×/detik). */
  function renderHeat() {
    const ctx = heat.getContext('2d');
    if (!ctx) return;
    const W = heat.width;
    // Dunia Kota mencakup kota + Bandara (timur) + Kawasan Gedung Tinggi (barat)
    const HALF = WORLD_ENV[heatWorld].half;
    heatTitle.textContent = `Sebaran Siswa — ${WORLDS.find((x) => x.id === heatWorld)?.nama ?? heatWorld}`;
    const zones = worldZones(heatWorld);
    const sc = W / (HALF * 2);
    const px = (x: number) => (x + HALF) * sc;
    const pz = (z: number) => (z + HALF) * sc;
    ctx.fillStyle = heatWorld === 'kota' ? '#9ED98F' : WORLD_ENV[heatWorld].mapBg;
    ctx.fillRect(0, 0, W, W);
    for (const zn of zones) {
      const n = live.zones[zn.id] ?? 0;
      ctx.fillStyle = `#${zn.color.toString(16).padStart(6, '0')}${n ? 'AA' : '44'}`;
      for (const r of zn.rects) ctx.fillRect(px(r.x - r.hx), pz(r.z - r.hz), r.hx * 2 * sc, r.hz * 2 * sc);
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 13px Nunito, sans-serif';
    ctx.textAlign = 'center';
    for (const zn of zones) {
      const n = live.zones[zn.id] ?? 0;
      if (n) ctx.fillText(`${n}`, px(zn.label.x), pz(zn.label.z) - 8);
    }
    for (const s of live.students) {
      if (!s.online || s.scene !== heatWorld || s.x === null || s.z === null) continue;
      ctx.beginPath();
      ctx.arc(px(s.x), pz(s.z), 6, 0, Math.PI * 2);
      ctx.fillStyle = '#1E2A4A';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    zoneList.replaceChildren(
      ...zones.map((zn) =>
        h('div', { class: 'row', style: 'gap:8px' }, h('span', { class: 'dot', style: `background:#${zn.color.toString(16).padStart(6, '0')}` }), h('span', { class: 'grow' }, zn.nama), h('b', null, String(live.zones[zn.id] ?? 0))),
      ),
    );
  }

  function renderFeed() {
    feedEl.replaceChildren(
      ...(feed.length
        ? feed.map((f) =>
            h(
              'div',
              { style: `border-left:5px solid ${f.correct ? '#2FBF71' : '#FF8A3D'}` },
              h('b', null, `${f.nama} (${f.absen})`),
              ` ${f.correct ? `benar +${f.points}` : 'belum tepat'}${f.attempt > 1 ? ' · kesempatan kedua' : ''} · `,
              h('span', { class: 'muted' }, `${f.subject ?? ''}${f.zone ? ' · ' + f.zone : ''} — ${f.prompt.slice(0, 80)}`),
            ),
          )
        : [h('div', { class: 'muted' }, 'Jawaban siswa akan muncul di sini secara langsung.')]),
    );
  }

  async function renderResults() {
    if (live.state.status !== 'selesai') {
      resultsEl.replaceChildren();
      return;
    }
    const r = await api<Results>(`/sessions/${id}/results`);
    resultsEl.replaceChildren(...nn(
      h('h2', null, 'Hasil Akhir'),
      h(
        'div',
        { class: 'row', style: 'align-items:flex-end;gap:12px' },
        ...[2, 1, 3]
          .map((rk) => ({ rk, s: live.students.find((x) => x.rank === rk) }))
          .filter((x) => x.s)
          .map(({ rk, s }) =>
            h(
              'div',
              { class: 'card col', style: `align-items:center;min-width:160px;padding:12px;background:${rk === 1 ? '#FFF6D6' : rk === 2 ? '#F1F4F9' : '#FBEBDD'}` },
              h('div', { style: 'font-family:var(--judul);font-weight:700;font-size:28px' }, `Juara ${rk}`),
              h('div', { style: 'font-weight:700;font-size:18px' }, `${s!.nama} (${s!.absen})`),
              charBadge(s!.avatar),
              h('div', { style: 'font-family:var(--judul);font-weight:700;font-size:22px' }, `${s!.poin} poin`),
              h('div', { class: 'muted' }, `Waktu ${formatWaktu(s!.waktuMs)}`),
            ),
          ),
      ),
      h('div', { class: 'row' }, h('span', { class: 'chip biru' }, `${r.answerCount} jawaban tercatat`), ...Object.entries(r.perSubject).map(([k, v]) => h('span', { class: 'chip ungu' }, `${k}: ${v.benar}/${v.total} benar`))),
      h(
        'div',
        { class: 'tablewrap' },
        h(
          'table',
          null,
          h('thead', null, h('tr', null, ...['Peringkat', 'Absen', 'Nama', 'Total nilai', 'Benar', 'Misi selesai', 'Ketepatan', 'Waktu'].map((t) => h('th', null, t)))),
          h('tbody', null, ...r.rows.map((x) => h('tr', null, h('td', null, `#${x.rank}`), h('td', null, String(x.absen)), h('td', { style: 'font-weight:700' }, x.nama), h('td', null, String(x.poin)), h('td', null, String(x.benar)), h('td', null, String(x.dijawab)), h('td', null, `${x.ketepatan}%`), h('td', null, formatWaktu(x.waktuMs))))),
        ),
      ),
      r.recent.length
        ? h('details', null, h('summary', { style: 'font-weight:800;cursor:pointer' }, 'Jawaban terakhir (50)'), h('div', { class: 'feed', style: 'margin-top:8px' }, ...r.recent.map((a) => h('div', null, `${fmtDate(a.created_at)} · ${a.nickname} (${a.absen}) · ${a.subject ?? ''} · ${a.correct ? 'benar +' + a.points : 'belum tepat'} — ${plainText(a.prompt).slice(0, 90)}`))))
        : null,
    ));
  }

  // ---------- interaksi siswa: hadiah & tukar barang (ON/OFF kapan saja) + riwayat ----------
  const switchEl = (key: 'allowGifts' | 'allowTrades', label: string, desc: string) => {
    const i = h('input', { type: 'checkbox', role: 'switch', 'data-setting': key }) as HTMLInputElement;
    i.onchange = async () => {
      i.disabled = true;
      try {
        await api(`/sessions/${id}`, { method: 'PATCH', json: { settings: { [key]: i.checked } } });
        live = { ...live, state: { ...live.state, [key]: i.checked } };
        toast(`${label}: ${i.checked ? 'AKTIF' : 'NONAKTIF'}`);
        void loadHistory();
      } catch (e) {
        i.checked = !i.checked;
        toast((e as Error).message, true);
      } finally {
        i.disabled = false;
      }
    };
    return { el: h('label', { class: 'check', style: 'align-items:flex-start' }, i, h('span', null, h('b', null, label), h('div', { class: 'muted', style: 'font-size:13px' }, desc))), i };
  };
  const giftSw = switchEl('allowGifts', 'Izinkan siswa memberi barang', 'Penerima harus menekan TERIMA. Bila dimatikan, permintaan yang menunggu dibatalkan dan barang kembali ke pemberi.');
  const tradeSw = switchEl('allowTrades', 'Izinkan siswa tukar barang', 'Kedua siswa harus setuju. Uang virtual tidak pernah bisa dipindahkan antarsiswa.');
  const histEl = h('div', { class: 'tablewrap', style: 'max-height:340px;overflow:auto' });
  function renderInteraksi() {
    if (document.activeElement !== giftSw.i) giftSw.i.checked = live.state.allowGifts !== false;
    if (document.activeElement !== tradeSw.i) tradeSw.i.checked = live.state.allowTrades !== false;
  }
  interface OfferRow {
    kind: string;
    status: OfferStatus;
    dari: string;
    dari_absen: number;
    ke: string;
    ke_absen: number;
    give_item: string;
    give_qty: number;
    want_item: string | null;
    want_qty: number | null;
    reason: string | null;
    created_at: string;
  }
  const itemTxt = (id: string | null, q: number | null) => (id ? `${CATALOG[id]?.ikon ?? ''} ${CATALOG[id]?.nama ?? id} ×${q ?? 1}` : '');
  async function loadHistory() {
    try {
      const r = await api<{ offers: OfferRow[] }>(`/sessions/${id}/offers`);
      histEl.replaceChildren(
        r.offers.length
          ? h(
              'table',
              { class: 'riwayat-hadiah' },
              h('thead', null, h('tr', null, ...['Waktu', 'Jenis', 'Pemberi', 'Penerima', 'Barang', 'Status'].map((t) => h('th', null, t)))),
              h(
                'tbody',
                null,
                ...r.offers.map((o) =>
                  h(
                    'tr',
                    null,
                    h('td', null, new Date(o.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })),
                    h('td', null, o.kind === 'tukar' ? '🔁 Tukar' : '🎁 Hadiah'),
                    h('td', null, `${o.dari} (${o.dari_absen})`),
                    h('td', null, `${o.ke} (${o.ke_absen})`),
                    h('td', null, itemTxt(o.give_item, o.give_qty) + (o.want_item ? ` ⇄ ${itemTxt(o.want_item, o.want_qty)}` : '')),
                    h('td', null, h('span', { class: `chip ${o.status === 'diterima' ? 'hijau' : o.status === 'menunggu' ? 'abu' : 'oranye'}` }, OFFER_STATUS_LABEL[o.status] ?? o.status), o.reason ? h('div', { class: 'muted', style: 'font-size:12px' }, o.reason) : null),
                  ),
                ),
              ),
            )
          : h('p', { class: 'muted' }, 'Belum ada hadiah atau tukar barang di sesi ini.'),
      );
    } catch {
      /* dicoba lagi pada siklus berikutnya */
    }
  }
  void loadHistory();
  const histTimer = setInterval(() => void loadHistory(), 5000);
  onLeave(() => clearInterval(histTimer));

  let lastStatus = live.state.status;
  function apply(next: LiveData) {
    live = next;
    offset = live.state.serverNow - Date.now();
    renderHeader();
    renderControls();
    renderStudents();
    renderLeaderboard();
    if (!live.state.worlds.includes(heatWorld) && isWorldId(live.state.worlds[0])) heatWorld = live.state.worlds[0];
    renderHeatTabs();
    renderHeat();
    renderInteraksi();
    tick();
    if (live.state.status !== lastStatus || (live.state.status === 'selesai' && !resultsEl.childElementCount)) void renderResults().catch(() => undefined);
    lastStatus = live.state.status;
  }

  // ---------- socket real-time ----------
  // Server bisa di domain lain → token dikirim lewat auth handshake (bukan cookie lintas situs)
  const socket: Socket = io(`${SERVER_URL}/teacher`, { transports: ['websocket', 'polling'], auth: (cb) => cb({ token: getToken() }) });
  const connEl = h('span', { class: 'chip abu' }, 'Menghubungkan…');
  const watch = () =>
    socket.emit('watch', { sessionId: id }, (r: { ok: boolean; live?: LiveData; error?: string }) => {
      if (r.ok && r.live) apply(r.live);
      else toast(r.error ?? 'Gagal memantau sesi', true);
    });
  socket.on('connect', () => {
    connEl.className = 'chip hijau';
    connEl.textContent = 'Terhubung langsung';
    watch();
  });
  socket.on('disconnect', () => {
    connEl.className = 'chip oranye';
    connEl.textContent = 'Terputus — menyambung ulang…';
  });
  socket.on('connect_error', () => {
    connEl.className = 'chip oranye';
    connEl.textContent = 'Gagal terhubung — mencoba lagi…';
  });
  socket.on(EV.live, (l: LiveData) => apply(l));
  socket.on(EV.session, (st: SessionPublicState) => apply({ ...live, state: st }));
  socket.on(EV.answerFeed, (f: FeedItem) => {
    feed.unshift(f);
    if (feed.length > 60) feed.length = 60;
    renderFeed();
  });
  socket.on(EV.podium, () => toast('Podium 3D sedang ditampilkan di layar siswa'));
  const timer = setInterval(tick, 500);
  onLeave(() => {
    clearInterval(timer);
    socket.disconnect();
  });

  const showQr = () => {
    const big = h('canvas') as HTMLCanvasElement;
    void QRCode.toCanvas(big, studentLink, { width: 480, margin: 2 });
    const m = modal(h('div', { class: 'card col', style: 'align-items:center;text-align:center' }, h('h2', null, kodePribadi ? 'Buka lalu ketik kode di kartumu' : `Kode kelas: ${d.code}`), big, h('div', { style: 'font-weight:800;word-break:break-all' }, studentLink), btn('Tutup', 'putih', () => m.close())));
  };

  const worlds = live.state.worlds.map((w) => WORLDS.find((x) => x.id === w)?.nama ?? w).join(', ');
  apply(live);
  renderFeed();
  const linkInput = h('input', { class: 'in', readonly: true, value: studentLink, style: 'max-width:440px', onfocus: (e: Event) => (e.target as HTMLInputElement).select() }) as HTMLInputElement;
  const copyStudentLink = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API tidak tersedia');
      await navigator.clipboard.writeText(studentLink);
      toast('Tautan siswa berhasil disalin');
    } catch {
      // Fallback untuk sebagian browser HP/tablet yang menolak Clipboard API.
      linkInput.focus();
      linkInput.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch { /* tidak didukung */ }
      if (copied) toast('Tautan siswa berhasil disalin');
      else toast('Tidak bisa menyalin otomatis. Tekan lama tautan lalu pilih Salin.', true);
    }
  };

  const lipat = (judul: string, ...isi: (Node | null)[]) => h('details', { class: 'card' }, h('summary', null, judul), h('div', { class: 'col', style: 'margin-top:.8rem' }, ...isi));
  return h(
    'main',
    { class: 'pantau' },
    h('div', { class: 'judul' }, h('div', null, h('h1', null, d.title), h('p', null, [live.state.progressTarget ? `${live.state.progressTarget} soal` : '', d.settings.durationMinutes ? `${d.settings.durationMinutes} menit` : ''].filter(Boolean).join(', '), `. ${namaKelas(d.className)}. ${worlds}.`)), controls),
    h(
      'section',
      { class: 'card col' },
      h('div', { class: 'row' }, statusEl, connEl, countsEl),
      h(
        'div',
        { class: 'row', style: 'align-items:center;gap:1.5rem 2.2rem' },
        kodePribadi
          ? h('div', { 'data-kode-pribadi': '' }, h('div', { class: 'samar' }, 'Cara masuk'), h('div', { style: 'font:700 1.4rem var(--judul)' }, 'Kode pribadi di kartu siswa'), h('a', { href: '#/peserta' }, 'Lihat kode siswa'))
          : h('div', null, h('div', { class: 'samar' }, 'Kode kelas'), h('div', { class: 'kode' }, d.code)),
        h('div', null, h('div', { class: 'samar' }, 'Sisa waktu'), timerEl),
        h('div', { class: 'col grow', style: 'min-width:15rem;gap:.5rem' }, linkInput, h('div', { class: 'aksi' }, btn('Salin tautan', 'kecil', copyStudentLink), btn('Perbesar QR', 'kecil', showQr))),
        qr,
      ),
      belumEl,
      kunciEl,
    ),
    resultsEl,
    h(
      'section',
      { class: 'card col' },
      h('div', { class: 'judul' }, h('h2', null, 'Pantauan siswa'), ringkas),
      tombolMassal,
      h('p', { class: 'samar', style: 'margin:0' }, 'Centang siswa terlebih dahulu. Reset login dipakai bila siswa berganti HP atau tablet, sekaligus membuka kuncinya.'),
      h('div', { class: 'tablewrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, h('th', null, semua), ...['Nama', 'Kelas', 'Status', 'Terjawab', 'Sisa waktu', 'Pindah aplikasi'].map((t) => h('th', null, t)))), studentsBody)),
    ),
    lipat('Papan skor langsung', lbEl),
    lipat('Sebaran dan karakter siswa', heatTitle, heatTabs, h('div', { class: 'row', style: 'align-items:flex-start' }, h('div', { style: 'flex:1 1 18rem;min-width:0;max-width:34rem' }, heat), h('div', { style: 'flex:1 1 14rem;min-width:0;font-size:14px' }, zoneList)), h('div', { class: 'tablewrap' }, h('table', null, h('thead', null, h('tr', null, ...['Nama', 'Lokasi', 'Karakter', 'Poin', 'Uang dan tas'].map((t) => h('th', null, t)))), gameBody))),
    lipat('Umpan jawaban langsung', feedEl),
    lipat('Hadiah dan tukar barang', h('div', { class: 'row wrap', style: 'gap:18px' }, giftSw.el, tradeSw.el), h('h3', { style: 'margin:6px 0 0' }, 'Riwayat'), histEl),
  );
}
