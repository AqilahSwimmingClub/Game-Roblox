/** Layar 9–13: Pop-up Soal, Hasil Jawaban, Hasil Akhir, Podium, hitung mundur, peta besar. */
import { formatWaktu, KOTA, KOTA_WORLD_HALF, worldZones, worldLayout, WORLD_ENV, type WorldId, type AnswerPayload, type AnswerResultMsg, type FinalResultMsg, type PublicQuestion, plainText } from '@eduverse/shared';
import { h, btn, ui } from './dom.js';
import { star } from './hud.js';
import { rich, richInline } from './rich.js';
import { sfx } from '../world/audio.js';
import { drawLandmarks, LANDMARK_LEGEND } from '../world/living/landmarks.js';

const LETTER = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const SAFE_IMG = /^data:image\/(png|jpeg|webp);base64,/;

/**
 * Pop-up soal. `submit` mengirim jawaban ke server dan mengembalikan hasil validasi server.
 * Klien tidak pernah tahu kunci jawaban sebelum server menilai.
 */
export function showQuestion(q: PublicQuestion, submit: (a: AnswerPayload) => Promise<AnswerResultMsg | string>, onClose: (finished: boolean) => void) {
  let answer: AnswerPayload | null = null;
  let finished = false;
  const layer = h('div', { class: 'screen gelap', style: 'z-index:22' });
  const close = () => {
    layer.remove();
    onClose(finished);
  };
  const body = h('div', { class: 'isi' });
  const footer = h('div', { class: 'col', style: 'padding:0 18px' });
  const msg = h('div', { class: 'error center' });
  const jawab = btn('JAWAB', 'hijau besar', () => void send(), { disabled: true });
  const optBtns: HTMLButtonElement[] = [];

  const katBtns: HTMLButtonElement[][] = [];
  const optionBody = (i: number) => {
    const img = q.optionImages?.[i];
    return h('span', { class: 'isi-opsi' }, img && SAFE_IMG.test(img) ? h('img', { src: img, alt: `Gambar pilihan ${LETTER[i]}` }) : null, q.options[i] ? richInline(q.options[i]!) : null);
  };

  const render = () => {
    body.replaceChildren();
    if (q.stimulus) body.append(h('div', { class: 'bacaan' }, rich(q.stimulus)));
    body.append(h('div', { class: 'teks' }, rich(q.prompt)));
    // gambar soal dari guru (data URL yang sudah diperiksa server)
    if (q.image && SAFE_IMG.test(q.image)) body.appendChild(h('img', { class: 'soal-gambar', src: q.image, alt: 'Gambar soal', style: 'display:block;max-width:100%;max-height:min(34vh,260px);margin:8px auto;border-radius:12px;object-fit:contain' }));
    if (q.type === 'kategori') {
      // Setiap pernyataan dinilai Benar atau Salah
      const values: number[] = q.options.map(() => -1);
      const grid = h('div', { class: 'kategori' });
      q.options.forEach((o, i) => {
        const pair = q.right.map((label, v) => {
          const b = h('button', { type: 'button', 'aria-label': `${label}: ${plainText(o)}`, 'aria-pressed': 'false' }, label) as HTMLButtonElement;
          b.onclick = () => {
            if (finished) return;
            sfx.click();
            values[i] = v;
            pair.forEach((x, k) => {
              x.classList.toggle('pilih', k === v);
              x.classList.remove('salah');
              x.setAttribute('aria-pressed', String(k === v));
            });
            answer = { type: 'kategori', values: [...values] };
            jawab.disabled = values.some((x) => x < 0);
          };
          return b;
        });
        katBtns.push(pair);
        grid.append(h('div', { class: 'baris' }, h('div', { class: 'pernyataan' }, optionBody(i)), h('div', { class: 'label' }, ...pair)));
      });
      body.appendChild(grid);
    } else if (q.type === 'pg' || q.type === 'bs' || q.type === 'pgk') {
      if (q.type === 'pgk') body.append(h('div', { class: 'petunjuk' }, 'Jawaban benar bisa lebih dari satu. Pilih semuanya!'));
      const opts = q.type === 'bs' ? ['Benar', 'Salah'] : q.options;
      const grid = h('div', { class: 'opsi' });
      opts.forEach((o, i) => {
        const b = h('button', { type: 'button' }, h('b', null, q.type === 'bs' ? (i === 0 ? 'B' : 'S') : LETTER[i]!), q.type === 'bs' ? h('span', null, o) : optionBody(i)) as HTMLButtonElement;
        b.onclick = () => {
          if (b.disabled) return;
          sfx.click();
          if (q.type === 'pgk') {
            b.classList.toggle('pilih');
            const indices = optBtns.flatMap((x, k) => (x.classList.contains('pilih') ? [k] : []));
            answer = { type: 'pgk', indices };
            jawab.disabled = !indices.length;
            return;
          }
          answer = q.type === 'bs' ? { type: 'bs', value: i === 0 } : { type: 'pg', index: i };
          optBtns.forEach((x, k) => x.classList.toggle('pilih', k === i));
          jawab.disabled = false;
        };
        optBtns.push(b);
        grid.appendChild(b);
      });
      body.appendChild(grid);
    } else if (q.type === 'isian') {
      const inp = h('input', { class: 'field', placeholder: 'Ketik jawabanmu…', maxlength: 40, autocomplete: 'off' }) as HTMLInputElement;
      inp.addEventListener('input', () => {
        answer = { type: 'isian', text: inp.value };
        jawab.disabled = inp.value.trim().length === 0;
      });
      inp.addEventListener('keydown', (e) => e.key === 'Enter' && !jawab.disabled && void send());
      body.appendChild(inp);
      setTimeout(() => inp.focus(), 60);
    } else {
      // Menjodohkan: setiap baris kiri memilih pasangan dari kolom kanan
      const pairs: number[] = q.options.map(() => -1);
      const grid = h('div', { class: 'jodoh' });
      q.options.forEach((left, i) => {
        const sel = h('select', { class: 'field', 'aria-label': `Pasangan untuk ${left}` }, h('option', { value: '-1' }, 'Pilih pasangan…'), ...q.right.map((r, k) => h('option', { value: String(k) }, plainText(r)))) as HTMLSelectElement;
        sel.onchange = () => {
          pairs[i] = Number(sel.value);
          answer = { type: 'jodoh', pairs: [...pairs] };
          jawab.disabled = pairs.some((p) => p < 0);
        };
        grid.append(h('div', { class: 'kiri' }, richInline(left)), sel);
      });
      body.appendChild(grid);
    }
  };

  const send = async () => {
    if (!answer) return;
    jawab.disabled = true;
    msg.textContent = '';
    const r = await submit(answer);
    if (typeof r === 'string') {
      msg.textContent = r;
      jawab.disabled = false;
      return;
    }
    showResult(r);
  };

  const showResult = (r: AnswerResultMsg) => {
    if (q.type === 'pgk' && r.chosen.type === 'pgk') {
      const key = r.correct ? r.chosen.indices : r.correctAnswer?.type === 'pgk' ? r.correctAnswer.indices : null;
      if (key)
        optBtns.forEach((b, i) => {
          const picked = b.classList.contains('pilih');
          b.classList.remove('pilih');
          if (key.includes(i)) b.classList.add('benar');
          else if (picked) b.classList.add('salah');
        });
    }
    if (q.type === 'kategori' && r.chosen.type === 'kategori') {
      const mine = r.chosen.values;
      const key = r.correct ? mine : r.correctAnswer?.type === 'kategori' ? r.correctAnswer.values : null;
      if (key)
        katBtns.forEach((pair, i) => {
          pair.forEach((b) => b.classList.remove('pilih'));
          if (mine[i] !== key[i]) pair[mine[i]!]?.classList.add('salah');
          pair[key[i]!]?.classList.add('benar');
        });
    }
    if (q.type === 'pg' || q.type === 'bs') {
      const chosen = r.chosen.type === 'pg' ? r.chosen.index : r.chosen.type === 'bs' ? (r.chosen.value ? 0 : 1) : -1;
      optBtns.forEach((b) => b.classList.remove('pilih'));
      if (chosen >= 0) optBtns[chosen]?.classList.add(r.correct ? 'benar' : 'salah');
      if (r.correctAnswer) {
        const k = r.correctAnswer.type === 'pg' ? r.correctAnswer.index : r.correctAnswer.type === 'bs' ? (r.correctAnswer.value ? 0 : 1) : -1;
        if (k >= 0) optBtns[k]?.classList.add('benar');
      }
    }
    if (r.canRetry) {
      sfx.retry();
      msg.textContent = q.type === 'pgk' ? 'Hampir! Pilihanmu belum tepat semua. Coba lagi, poinnya setengah.' : q.type === 'kategori' ? 'Hampir! Masih ada yang belum tepat. Coba lagi, poinnya setengah.' : 'Hampir! Coba lagi, poinnya setengah.';
      if (q.type === 'pgk' || q.type === 'kategori') {
        // pilihan lama tetap terlihat agar mudah diperbaiki; tombol aktif lagi begitu ada yang diubah
        answer = null;
        return;
      }
      optBtns.forEach((b, i) => {
        const chosen = r.chosen.type === 'pg' ? r.chosen.index : r.chosen.type === 'bs' ? (r.chosen.value ? 0 : 1) : -1;
        if (i === chosen) b.disabled = true;
        else b.classList.remove('salah');
      });
      answer = null;
      return;
    }
    finished = true;
    [...optBtns, ...katBtns.flat()].forEach((b) => (b.disabled = true));
    footer.replaceChildren();
    if (r.correct) {
      sfx.mission();
      confetti(layer);
      const d = r.breakdown;
      const parts = d ? [`Dasar +${d.dasar}`, d.cepat ? `Cepat +${d.cepat}` : '', d.tersembunyi ? `Lokasi tersembunyi +${d.tersembunyi}` : '', d.beruntun ? `Beruntun ${r.streak} +${d.beruntun}` : '', d.kejutan ? 'Soal Kejutan ×2' : ''].filter(Boolean) : [];
      footer.append(
        h('div', { class: 'stempel benar misi-selesai' }, h('i', { 'aria-hidden': 'true' }, '★'), h('span', null, 'MISI SELESAI!'), h('b', null, `+${d?.total ?? 0}`)),
        parts.length > 1 || r.breakdown?.dasar !== d?.total ? h('div', { class: 'muted center', style: 'font-weight:900' }, parts.join(' · ')) : '',
      );
      if (r.streak >= 3 && r.streak % 3 === 0) footer.append(h('div', { class: 'chip', style: 'background:#FF8A3D;color:#fff;align-self:center' }, `Beruntun ${r.streak} jawaban benar!`));
    } else {
      sfx.retry();
      let kunci = '';
      if (r.correctAnswer?.type === 'isian') kunci = ` Jawaban yang benar: ${r.correctAnswer.text}.`;
      if (r.correctAnswer?.type === 'jodoh') kunci = ' Pasangan yang benar: ' + q.options.map((l, i) => `${l} → ${q.right[(r.correctAnswer as { pairs: number[] }).pairs[i]!] ?? '?'}`).join('; ') + '.';
      footer.append(h('div', { class: 'stempel salah pop' }, r.sebagian ? `Benar sebagian, +${r.sebagian}` : 'Hampir!'), h('div', { class: 'center', style: 'font-weight:800' }, `Tidak apa-apa, misi ini selesai ${r.sebagian ? 'dengan sebagian poin' : 'tanpa poin'}. Jawaban yang benar ditandai hijau.${kunci}`));
    }
    if (r.explanation) footer.append(h('div', { class: 'panel tipis', style: 'padding:10px 14px;font-weight:700' }, rich(r.explanation)));
    footer.append(btn('LANJUT JELAJAH', 'biru besar', close));
  };

  footer.append(msg, jawab);
  const head = h(
    'header',
    { style: q.surprise ? 'background:#8B5CF6' : '' },
    h('div', { class: 'grow' }, h('div', { style: 'font-family:Fredoka;font-size:20px' }, `Misi · ${q.location}`), h('div', { style: 'font-weight:800;font-size:15px' }, `${q.subject} · ${q.typeLabel}${q.attempt === 2 ? ' · Kesempatan kedua' : ''}`)),
    h('span', { class: 'poin-chip' }, `+${q.points}`),
    btn('X', 'putih kecil', close, { 'aria-label': 'Tutup soal', style: 'width:48px;padding:0' }),
  );
  render();
  layer.appendChild(h('div', { class: 'panel soal col pop', style: 'gap:14px' }, head, body, footer));
  ui.add(layer);
  sfx.open();
  return { close: () => layer.remove() };
}

/** Kertas warna-warni di atas pop-up soal (murni CSS, hilang sendiri). */
function confetti(layer: HTMLElement) {
  const warna = ['#3BA7FF', '#FFC93C', '#2FBF71', '#FF8A3D', '#8B5CF6', '#E86FA8'];
  const el = h('div', { class: 'kertas-warna', 'aria-hidden': 'true' });
  for (let i = 0; i < 36; i++) el.append(h('i', { style: `left:${Math.random() * 100}%;background:${warna[i % 6]};animation-delay:${(Math.random() * 0.5).toFixed(2)}s;--geser:${Math.round(Math.random() * 160 - 80)}px` }));
  layer.append(el);
  setTimeout(() => el.remove(), 3200);
}

/** Layar 12 — Hasil Akhir. */
export function showFinal(r: FinalResultMsg, onPodium: () => void) {
  // dikirim ulang saat guru menampilkan atau menyembunyikan nilai: langsung ganti isinya
  const lama = document.getElementById('hasil-akhir');
  lama?.remove();
  const layer = h('div', { id: 'hasil-akhir', class: 'screen gelap', style: 'z-index:26' });
  const big = h('div', { class: 'countdown', style: 'font-size:min(14vw,90px)' }, 'Waktu Habis!');
  layer.appendChild(big);
  ui.add(layer);
  setTimeout(() => {
    layer.replaceChildren(
      h(
        'div',
        { class: 'panel card lebar col pop' },
        h('h2', { class: 'center', style: 'font-size:30px' }, 'Hasil Petualanganmu'),
        h(
          'div',
          { class: 'tiles' },
          typeof r.nilai === 'number' ? h('div', { class: 'tile', style: 'background:#E3D7FF' }, h('div', { class: 'v' }, String(r.nilai).replace('.', ',')), h('div', { class: 'k' }, 'Nilai')) : null,
          h('div', { class: 'tile', style: 'background:#FFC93C' }, h('div', { class: 'v' }, String(r.poin)), h('div', { class: 'k' }, 'Total poin')),
          h('div', { class: 'tile', style: 'background:#BFEBD1' }, h('div', { class: 'v' }, `${r.benar}/${r.dijawab}`), h('div', { class: 'k' }, 'Benar / dijawab')),
          h('div', { class: 'tile', style: 'background:#CFE6FF' }, h('div', { class: 'v' }, r.rank ? `#${r.rank}` : '—'), h('div', { class: 'k' }, `dari ${r.total} siswa`)),
        ),
        h('p', { class: 'center', style: 'font-weight:900;margin:0' }, `Misi selesai: ${r.dijawab}${r.target ? ` dari ${r.target}` : ''}${r.waktuMs ? ` · Waktu: ${formatWaktu(r.waktuMs)}` : ''}`),
        h('div', { class: 'row wrap', style: 'justify-content:center' }, ...(r.lencana.length ? r.lencana : ['Berani Mencoba']).map((l) => h('span', { class: 'lencana' }, `Lencana: ${l}`))),
        r.nilai === null ? h('p', { class: 'center', style: 'font-weight:900;margin:0' }, 'Nilaimu akan diberitahukan gurumu.') : null,
        h('p', { class: 'center muted', style: 'font-weight:800;margin:0' }, r.saran),
        h('p', { class: 'center', style: 'font-weight:900;margin:0' }, 'Tunggu gurumu membuka Podium Juara…'),
        btn('Tutup', 'putih', () => (layer.remove(), onPodium())),
      ),
    );
  }, lama ? 0 : 1800);
  return { close: () => layer.remove() };
}

export function countdown(n: number) {
  const prev = document.getElementById('countdown');
  prev?.remove();
  sfx.countdown(n <= 0);
  const el = h('div', { id: 'countdown', class: 'screen transparan', style: 'z-index:30' }, h('div', { class: 'countdown' }, n > 0 ? String(n) : 'MULAI!'));
  ui.add(el);
  setTimeout(() => el.remove(), n > 0 ? 950 : 1200);
}

/** Peta besar Dunia Kota dengan label zona, posisi pemain, dan titik soal. */
export function showMap(px: number, pz: number, points: { x: number; z: number; done: boolean; surprise: boolean }[], world: WorldId = 'kota') {
  const landscape = window.innerWidth > window.innerHeight;
  // landscape: peta di kiri, keterangan di kanan → peta bisa hampir setinggi layar
  const S = landscape ? Math.min(window.innerHeight - 36, window.innerWidth - 260) : Math.min(window.innerWidth - 32, window.innerHeight - 220);
  const cv = h('canvas', { width: 900, height: 900, style: `width:${S}px;height:${S}px;border-radius:20px;background:${world === 'kota' ? '#9ed98f' : WORLD_ENV[world].mapBg}` }) as HTMLCanvasElement;
  const c = cv.getContext('2d')!;
  // Pemain atau misi di luar pagar kota (Bandara / Kawasan Gedung Tinggi) → cakupan peta diperbesar.
  const HALF = world !== 'kota' ? WORLD_ENV[world].mapHalf : [{ x: px, z: pz }, ...points.filter((p) => !p.done)].some((p) => Math.abs(p.x) > KOTA.half || Math.abs(p.z) > KOTA.half) ? KOTA_WORLD_HALF : KOTA.half;
  const k = 900 / (HALF * 2);
  const t = (v: number) => (v + HALF) * k;
  for (const z of worldZones(world)) {
    c.fillStyle = '#' + z.color.toString(16).padStart(6, '0') + '55';
    for (const r of z.rects) c.fillRect(t(r.x - r.hx), t(r.z - r.hz), r.hx * 2 * k, r.hz * 2 * k);
  }
  c.fillStyle = '#3fb4e8';
  if (world !== 'laut') for (const w of worldLayout(world).water) c.fillRect(t(w.x0), t(w.z0), (w.x1 - w.x0) * k, (w.z1 - w.z0) * k);
  c.fillStyle = '#5d6678';
  const road = (x: number, z: number, w: number, d: number) => c.fillRect(t(x - w / 2), t(z - d / 2), Math.max(3, w * k), Math.max(3, d * k));
  if (world === 'kota') {
  road(0, -KOTA.ring, KOTA.ring * 2, 12);
  road(0, KOTA.ring, KOTA.ring * 2, 12);
  road(-KOTA.ring, 0, 12, KOTA.ring * 2);
  road(KOTA.ring, 0, 12, KOTA.ring * 2);
  road(0, 0, HALF * 2 === KOTA.half * 2 ? KOTA.half * 2 : 1400, 12);
  road(0, 0, 12, KOTA.half * 2);
  road(0, KOTA.southZ, KOTA.half * 2, 9);
  road(-KOTA.sideX, 0, 9, KOTA.half * 2);
  road(KOTA.sideX, 0, 9, KOTA.half * 2);
  }
  drawLandmarks(c, t, t, HALF > KOTA.half ? 7 : 9, { labels: false, world });
  c.font = '800 20px Nunito, sans-serif';
  c.textAlign = 'center';
  c.fillStyle = '#1E2A4A';
  for (const z of worldZones(world)) c.fillText(z.nama, t(z.label.x), t(z.label.z));
  // bintang misi paling atas (di bawah penanda pemain) agar tidak tertutup ikon warga & parkir
  for (const p of points) {
    if (p.done) continue;
    c.fillStyle = p.surprise ? '#8B5CF6' : '#FFC93C';
    c.strokeStyle = '#1E2A4A';
    c.lineWidth = 3;
    c.beginPath();
    star(c, t(p.x), t(p.z), 15, 0);
    c.fill();
    c.stroke();
  }
  c.fillStyle = '#3BA7FF';
  c.strokeStyle = '#fff';
  c.lineWidth = 4;
  c.beginPath();
  c.arc(t(px), t(pz), 11, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  const close = () => {
    layer.remove();
    document.body.classList.remove('mv-dialog');
  };
  const legend = h('div', { class: 'row wrap', style: `justify-content:center;gap:6px;${landscape ? 'flex-direction:column;align-items:stretch;width:220px' : ''}` }, h('span', { class: 'chip' }, 'Bintang kuning: misi'), h('span', { class: 'chip' }, 'Biru: kamu'), ...LANDMARK_LEGEND.map(([col, nama]) => h('span', { class: 'chip' }, h('i', { style: `display:inline-block;width:12px;height:12px;border-radius:4px;background:${col}` }), nama)), btn('Tutup Peta', 'putih', close));
  const layer = h('div', { class: 'screen gelap', style: `z-index:23;flex-direction:${landscape ? 'row' : 'column'};gap:12px` }, cv, legend);
  document.body.classList.add('mv-dialog');
  ui.add(layer);
}

export function blocker(title: string, text: string, action?: { label: string; fn: () => void }, id = 'blocker') {
  document.getElementById(id)?.remove();
  const el = h('div', { id, class: 'screen gelap', style: 'z-index:40' }, h('div', { class: 'panel card col center pop', style: 'align-items:center' }, h('h2', null, title), h('p', { style: 'font-weight:800' }, text), action ? btn(action.label, 'hijau', action.fn) : null));
  ui.add(el);
  return { close: () => el.remove() };
}
