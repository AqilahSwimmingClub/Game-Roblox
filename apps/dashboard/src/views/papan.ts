/**
 * Papan Peringkat satu layar untuk tablet guru/proyektor: seluruh kelas (33 siswa muat tanpa menggulir di tablet mendatar),
 * urut nilai tertinggi; nilai sama → waktu tercepat. Setelah permainan diakhiri tampil podium Juara 1, 2, 3.
 * Urutannya dihitung server (rankEntries), sama persis dengan podium 3D di HP siswa dan berkas ekspor.
 */
import { pilihLagu, tampilkanPodium } from '../lagu.js';
import { io, type Socket } from 'socket.io-client';
import { CHARACTERS, EV, formatWaktu, type SessionPublicState } from '@eduverse/shared';
import { h, api, btn, toast, onLeave, getToken } from '../lib.js';
import { SERVER_URL } from '../server.js';
import type { LiveData, LiveStudent } from './live.js';

const MEDALI = ['🥇', '🥈', '🥉'];
const KET: Record<string, string> = { menunggu: 'Menunggu guru memulai', hitung: 'Bersiap…', berjalan: 'Permainan berjalan', jeda: 'Dijeda', selesai: 'Hasil akhir' };

export async function papanView(id: string): Promise<HTMLElement> {
  const d = await api<{ title: string; className: string; code: string; live: LiveData }>(`/sessions/${id}`);
  let live = d.live;
  let offset = live.state.serverNow - Date.now();
  const statusEl = h('span', { class: 'status' });
  const timerEl = h('strong', { class: 'papan-jam' });
  const ringkas = h('div', { class: 'papan-ringkas' });
  const podium = h('section', { class: 'papan-podium', 'aria-label': 'Podium juara' });
  const list = h('ol', { class: 'papan-daftar' });
  const podiumBtn = btn('🏆 Tampilkan podium di HP siswa', 'kuning', async () => {
    apply(await tampilkanPodium<LiveData>(id, Math.min(3, live.students.filter((s) => s.claimed).length)));
    toast('Podium 3D sedang ditampilkan di layar siswa');
  });
  const endBtn = btn('■ Akhiri & lihat juara', 'merah', async () => {
    if (confirm('Akhiri permainan sekarang? Skor akhir akan dikunci.')) apply((await api<{ live: LiveData }>(`/sessions/${id}/end`, { method: 'POST', json: {} })).live);
  });
  const target = () => live.state.progressTarget;
  const misi = (s: LiveStudent) => (target() ? `${s.dijawab}/${target()}` : String(s.dijawab));

  function step(s: LiveStudent) {
    const c = s.avatar ? CHARACTERS[s.avatar.karakter] : undefined;
    return h(
      'div',
      { class: `juara juara-${s.rank}`, 'data-juara': String(s.rank) },
      h('div', { class: 'medali' }, MEDALI[s.rank! - 1]!),
      h('div', { class: 'nama' }, s.nama),
      h('div', { class: 'ket' }, `Absen ${s.absen}${c ? ` · ${c.nama}` : ''}`),
      h('div', { class: 'tangga' }, h('b', null, String(s.rank)), h('span', null, `${s.poin} poin`), h('small', null, `${misi(s)} misi · ${formatWaktu(s.waktuMs)}`)),
    );
  }

  let drawn = '';
  function render() {
    const st = live.state;
    statusEl.className = `status ${st.status}`;
    statusEl.textContent = KET[st.status] ?? st.status;
    const ranked = live.students.filter((s) => s.rank !== null).sort((a, b) => a.rank! - b.rank!);
    const waiting = live.students.filter((s) => s.rank === null);
    const tuntas = target() ? ranked.filter((s) => s.dijawab >= target()!).length : 0;
    ringkas.replaceChildren(
      h('span', { class: 'chip biru' }, `${ranked.length} siswa bermain`),
      ...(target() ? [h('span', { class: 'chip ungu' }, `${target()} misi`), h('span', { class: 'chip hijau' }, tuntas && tuntas === ranked.length ? 'Semua siswa sudah tuntas!' : `${tuntas} siswa tuntas`)] : []),
    );
    podiumBtn.hidden = st.status !== 'selesai';
    endBtn.hidden = st.status !== 'berjalan' && st.status !== 'jeda';
    // digambar ulang hanya bila isinya berubah, supaya animasi & posisi gulir tidak terganggu
    const key = JSON.stringify([st.status === 'selesai', target(), ranked.map((s) => [s.absen, s.nama, s.poin, s.dijawab, s.waktuMs, s.online, s.avatar?.karakter]), waiting.map((s) => [s.absen, s.nama])]);
    if (key === drawn) return;
    drawn = key;
    const juara = st.status === 'selesai' ? ranked.slice(0, 3) : [];
    podium.hidden = !juara.length;
    podium.replaceChildren(...[2, 1, 3].flatMap((r) => juara.filter((s) => s.rank === r)).map(step));
    list.replaceChildren(
      ...ranked.map((s) =>
        h(
          'li',
          { class: s.rank! <= 3 && s.poin > 0 ? `atas-${s.rank}` : '', 'data-absen': String(s.absen) },
          h('b', { class: 'no' }, String(s.rank)),
          h('span', { class: 'siapa' }, h('strong', null, s.nama), h('small', null, `Absen ${s.absen}${s.online || st.status === 'selesai' ? '' : ' · terputus'}`)),
          h('span', { class: 'misi' }, h('span', null, `${misi(s)} misi`), h('small', null, formatWaktu(s.waktuMs))),
          h('b', { class: 'nilai' }, String(s.poin)),
        ),
      ),
      ...waiting.map((s) => h('li', { class: 'belum' }, h('b', { class: 'no' }, '–'), h('span', { class: 'siapa' }, h('strong', null, s.nama), h('small', null, `Absen ${s.absen} · belum masuk`)))),
    );
    if (!live.students.length) list.replaceChildren(h('li', { class: 'belum' }, h('span', { class: 'siapa' }, h('strong', null, 'Belum ada siswa'), h('small', null, `Siswa masuk dengan kode ${d.code}`))));
  }

  function tick() {
    const st = live.state;
    const ms = st.status === 'berjalan' && st.endsAt ? st.endsAt - (Date.now() + offset) : st.status === 'jeda' ? st.remainingMs : null;
    timerEl.textContent = ms === null ? '' : formatWaktu(Math.max(0, ms));
  }
  function apply(next: LiveData) {
    live = next;
    offset = live.state.serverNow - Date.now();
    render();
    tick();
  }

  const socket: Socket = io(`${SERVER_URL}/teacher`, { transports: ['websocket', 'polling'], auth: (cb) => cb({ token: getToken() }) });
  const conn = h('span', { class: 'chip oranye', hidden: true }, 'Terputus, menyambung ulang…');
  socket.on('connect', () => {
    conn.hidden = true;
    socket.emit('watch', { sessionId: id }, (r: { ok: boolean; live?: LiveData; error?: string }) => (r.ok && r.live ? apply(r.live) : toast(r.error ?? 'Gagal memantau sesi', true)));
  });
  socket.on('disconnect', () => (conn.hidden = false));
  socket.on('connect_error', () => (conn.hidden = false));
  socket.on(EV.live, (l: LiveData) => apply(l));
  socket.on(EV.session, (st: SessionPublicState) => apply({ ...live, state: st }));
  const timer = setInterval(tick, 500);
  onLeave(() => {
    clearInterval(timer);
    socket.disconnect();
  });

  const main: HTMLElement = h(
    'main',
    { class: 'papan' },
    h(
      'div',
      { class: 'papan-kepala' },
      h('div', { class: 'grow' }, h('h1', null, 'Papan Peringkat'), h('div', { class: 'muted' }, `${d.title} · Kelas ${d.className}`)),
      timerEl,
      statusEl,
      conn,
      h('div', { class: 'aksi' }, podiumBtn, endBtn, btn('🎵 Lagu Juara', 'kecil', pilihLagu), btn('Layar penuh', 'kecil', () => (document.fullscreenElement ? document.exitFullscreen() : main.requestFullscreen())), h('a', { class: 'btn kecil', href: `#/sesi/${id}` }, 'Kembali ke sesi')),
    ),
    ringkas,
    podium,
    list,
    h('p', { class: 'muted papan-aturan' }, 'Urutan: nilai tertinggi. Nilai sama: yang paling cepat menyelesaikan misi menang.'),
  );
  apply(live);
  return main;
}
