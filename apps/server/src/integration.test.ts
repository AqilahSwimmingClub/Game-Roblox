/**
 * Uji integrasi end-to-end server: PostgreSQL sungguhan + Socket.IO sungguhan.
 * Jalankan dengan DATABASE_URL yang menunjuk ke database KOSONG khusus uji, mis.:
 *   DATABASE_URL=postgres://eduverse:eduverse@localhost:5432/eduverse_test npm test -w @eduverse/server
 * Tanpa DATABASE_URL uji ini dilewati (bukan dianggap lulus).
 */
import fs from 'node:fs';
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { io as ioc, type Socket } from 'socket.io-client';
import ExcelJS from 'exceljs';

const DB = process.env.DATABASE_URL;
const run = DB && /test/.test(DB) ? describe : describe.skip;

type Ack = { ok: boolean; error?: string; [k: string]: unknown };

run('server EDUVERSE (Postgres + Socket.IO)', () => {
  let base = '';
  let cookie = '';
  let close: () => Promise<void>;
  let pool: import('pg').Pool;
  const sockets: Socket[] = [];

  const api = async (path: string, init: RequestInit = {}) => {
    const res = await fetch(base + '/api' + path, {
      ...init,
      headers: { 'content-type': 'application/json', cookie, ...(init.headers ?? {}) },
    });
    const sc = res.headers.get('set-cookie');
    if (sc) cookie = sc.split(';')[0]!;
    const ct = res.headers.get('content-type') ?? '';
    return { status: res.status, body: ct.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer()) } as { status: number; body: any };
  };

  const emit = (s: Socket, ev: string, data?: unknown) => new Promise<Ack>((r) => s.emit(ev, data, r));
  const waitFor = <T = any>(s: Socket, ev: string, pred: (d: T) => boolean = () => true, ms = 8000) =>
    new Promise<T>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(`timeout menunggu ${ev}`)), ms);
      const h = (d: T) => {
        if (pred(d)) {
          clearTimeout(t);
          s.off(ev, h);
          resolve(d);
        }
      };
      s.on(ev, h);
    });

  beforeAll(async () => {
    const pg = await import('pg');
    pool = new pg.default.Pool({ connectionString: DB });
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    const { migrate } = await import('./db/migrate.js');
    await migrate();
    const { createApp } = await import('./app.js');
    const h = await createApp();
    await new Promise<void>((r) => h.server.listen(0, r));
    base = `http://127.0.0.1:${(h.server.address() as AddressInfo).port}`;
    close = async () => {
      await h.close();
      h.server.close();
    };
  });

  afterAll(async () => {
    for (const s of sockets) s.disconnect();
    await close?.();
    await pool?.end();
    const { pool: appPool } = await import('./db/pool.js');
    await appPool.end();
  });

  let sessionId = '';
  let code = '';

  it('guru mendaftar, login wajib untuk API', async () => {
    expect((await api('/sessions')).status).toBe(401);
    const r = await api('/auth/register', { method: 'POST', body: JSON.stringify({ email: 'guru@sekolah.sch.id', name: 'Bu Rina', password: 'rahasia123' }) });
    expect(r.status).toBe(200);
    // guru kedua tanpa kode pendaftaran ditolak
    const saved = cookie;
    const r2 = await api('/auth/register', { method: 'POST', body: JSON.stringify({ email: 'lain@x.id', name: 'Lain', password: 'rahasia123' }) });
    expect(r2.status).toBe(403);
    cookie = '';
    expect((await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'guru@sekolah.sch.id', password: 'salah-sandi' }) })).status).toBe(401);
    expect((await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'guru@sekolah.sch.id', password: 'rahasia123' }) })).status).toBe(200);
    expect(cookie.startsWith('edu_token=')).toBe(true);
    expect(saved).not.toBe('');
  });

  it('bank soal: impor, CRUD, pencarian, duplikat', async () => {
    expect((await api('/questions/sample', { method: 'POST' })).status).toBe(404); // aplikasi tidak lagi membawa soal contoh
    const uji = JSON.parse(fs.readFileSync(new URL('../../../tests/fixtures/soal-uji.json', import.meta.url), 'utf8')) as { prompt: string }[];
    const isi = { method: 'POST', body: JSON.stringify({ filename: 'uji', questions: uji.map((q) => ({ ...q, prompt: `Uji: ${q.prompt}` })), duplicateMode: 'lewati' }) };
    expect((await api('/questions/import/commit', isi)).body.inserted).toBe(44);
    expect((await api('/questions/import/commit', isi)).body.inserted).toBe(0); // tidak duplikat
    const list = await api('/questions?search=pecahan&pageSize=5');
    expect(list.body.total).toBeGreaterThan(0);
    expect(list.body.items.length).toBeLessThanOrEqual(5);
    const bad = await api('/questions', { method: 'POST', body: JSON.stringify({ subject: 'Matematika', grade: 5, type: 'pg', prompt: 'x', options: ['a', 'a'], key: { type: 'pg', index: 3 }, points: 100 }) });
    expect(bad.status).toBe(400);
    expect(bad.body.errors).toContain('Ada opsi kembar');
    const ok = await api('/questions', {
      method: 'POST',
      body: JSON.stringify({ subject: 'Matematika', grade: 5, type: 'isian', prompt: 'Hasil 9 × 9 = …', key: { type: 'isian', accepted: ['81'] }, points: 100 }),
    });
    expect(ok.status).toBe(200);
    const del = await api('/questions/delete', { method: 'POST', body: JSON.stringify({ ids: [ok.body.id] }) });
    expect(del.body.deleted).toBe(1);
  });

  it('impor Excel & Word: template → pratinjau → validasi → simpan', async () => {
    const tpl = await api('/questions/template.xlsx');
    expect(tpl.status).toBe(200);
    // ubah template: tambah satu baris rusak
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(tpl.body);
    wb.worksheets[0]!.addRow([5, 'C', 'Matematika', 'x', '', 'PG', 'Soal rusak', 'a', 'b', '', '', '', 'Z', '', 'mudah', 100, 'semua']);
    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    const fd = new FormData();
    fd.append('file', new Blob([buf]), 'soal.xlsx');
    const prev = await fetch(base + '/api/questions/import/preview', { method: 'POST', body: fd, headers: { cookie } }).then((r) => r.json());
    expect(prev.total).toBe(5);
    expect(prev.valid).toBe(4);
    expect(prev.duplicates).toBe(0);
    const commit = await api('/questions/import/commit', {
      method: 'POST',
      body: JSON.stringify({ filename: prev.filename, questions: prev.rows.filter((r: any) => !r.errors.length).map((r: any) => r.question), skipDuplicates: true }),
    });
    expect(commit.body.inserted).toBe(4);
    const again = await api('/questions/import/commit', {
      method: 'POST',
      body: JSON.stringify({ filename: prev.filename, questions: prev.rows.filter((r: any) => !r.errors.length).map((r: any) => r.question), duplicateMode: 'lewati' }),
    });
    expect(again.body.inserted).toBe(0);
    expect(again.body.skipped).toBe(4);

    const dtpl = await api('/questions/template.docx');
    expect(dtpl.status).toBe(200);
    const fd2 = new FormData();
    fd2.append('file', new Blob([dtpl.body]), 'soal.docx');
    const p2 = await fetch(base + '/api/questions/import/preview', { method: 'POST', body: fd2, headers: { cookie } }).then((r) => r.json());
    expect(p2.total).toBe(3);
    expect(p2.valid).toBe(3);
    expect(p2.rows.map((r: any) => r.question.type)).toEqual(['pg', 'bs', 'jodoh']);

    const fake = new FormData();
    fake.append('file', new Blob([Buffer.from('bukan zip')]), 'x.xlsx');
    expect((await fetch(base + '/api/questions/import/preview', { method: 'POST', body: fake, headers: { cookie } })).status).toBe(400);
  });

  it('waktu ujian boleh sesingkat 1 menit; di luar batas dijelaskan', async () => {
    const buat = (durationMinutes: number) => api('/sessions', { method: 'POST', body: JSON.stringify({ title: 'Uji singkat', className: '5A', settings: { durationMinutes, subjects: ['Matematika'] } }) });
    const r = await buat(1);
    expect(r.status).toBe(200);
    await api(`/sessions/${r.body.id}`, { method: 'DELETE' });
    for (const n of [0, 121]) expect((await buat(n)).body.error).toBe('Waktu ujian harus 1 sampai 120 menit.');
  });

  it('soal yang dipakai ujian yang belum selesai tidak bisa dihapus', async () => {
    const buat = (prompt: string) => api('/questions', { method: 'POST', body: JSON.stringify({ subject: 'Uji Kunci', grade: 5, topic: 'Dipakai', type: 'pg', prompt, options: ['1', '2', '3', '4'], key: { type: 'pg', index: 1 }, points: 10 }) }).then((r) => r.body.id as string);
    const ids = [await buat('Berapa 1 + 1?'), await buat('Berapa 4 : 2?')];
    const paket = (await api('/questions/paket')).body.items.find((x: { subject: string }) => x.subject === 'Uji Kunci');
    const u = await api('/sessions', { method: 'POST', body: JSON.stringify({ title: 'Balap Uji', className: '5A', settings: { durationMinutes: 10, game: 'racing', mode: 'individu', cup: 'nature', questionMode: 'misi' }, questionIds: ids }) });
    expect(u.status).toBe(200);
    const satu = await api('/questions/delete', { method: 'POST', body: JSON.stringify({ ids: [ids[0]] }) });
    expect(satu.status).toBe(409);
    expect(satu.body.error).toContain('Balap Uji');
    expect((await api('/questions/paket/hapus', { method: 'POST', body: JSON.stringify(paket) })).status).toBe(409);
    expect((await api(`/sessions/${u.body.id}`, { method: 'DELETE' })).status).toBe(200);
    expect((await api('/questions/delete', { method: 'POST', body: JSON.stringify({ ids }) })).body.deleted).toBe(2);
  });

  it('Djawas City Explorer: benar 100% bobot, salah 50%, Uang Kota terpisah, dan tetap tepat setelah kunci diperbarui', async () => {
    const buat = (n: number, points: number) => api('/questions', { method: 'POST', body: JSON.stringify({ subject: 'Uji Kota', grade: 5, topic: 'Bobot', type: 'pg', prompt: `Uji kota nomor ${n}`, options: ['1', '2', '3', '4'], key: { type: 'pg', index: 1 }, points }) }).then((r) => r.body.id as string);
    const ids = [await buat(1, 5), await buat(2, 15), await buat(3, 5)];
    const u = await api('/sessions', { method: 'POST', body: JSON.stringify({ title: 'Kota Uji', className: '5A', settings: { durationMinutes: 10, game: 'city', mode: 'kelompok', zona: 'hutan', bebas: false, secondChance: true }, questionIds: ids }) });
    expect(u.status).toBe(200);
    const id = u.body.id as string;
    const isi = (await api(`/sessions/${id}/ekspedisi`)).body;
    const ruang = isi.ujian ?? isi;
    expect([ruang.mode, ruang.ulang, ruang.zona, ruang.bebas]).toEqual(['individu', false, 'hutan', false]);
    const j = (p1: string) => ({ p1, t1: 2000 });
    const kirim = (siswa: unknown[]) => api(`/sessions/${id}/ekspedisi`, { method: 'POST', body: JSON.stringify({ status: 'selesai', mulai: 1000, siswa }) });
    expect(
      (
        await kirim([
          { absen: 1, nama: 'Ani', balap: { bonus: 4321, ke: 2 }, jawab: { [ids[0]!]: j('A'), [ids[1]!]: j('B') } },
          { absen: 2, nama: 'Beni', balap: { bonus: 9000, ke: 1 }, jawab: { [ids[0]!]: j('A'), [ids[1]!]: j('C'), [ids[2]!]: j('D') } },
        ])
      ).status,
    ).toBe(200);
    const hasil = async () => (await api(`/sessions/${id}/hasil`)).body;
    const ringkas = (h: any) => h.baris.map((b: any) => [b.nama, b.nilai, b.benar, b.dijawab, b.poin, b.balap?.poin, b.balap?.ke]).sort();
    let h = await hasil();
    // Ani: (2,5 + 15) / 25 = 70; Beni: semuanya salah = 50
    expect(ringkas(h)).toEqual([['Ani', 70, 1, 2, 17.5, 4321, 2], ['Beni', 50, 0, 3, 12.5, 9000, 1]]);
    expect(h.lembar[h.baris.find((b: any) => b.nama === 'Beni').id].map((x: any) => x.ket)).toEqual(['salah', 'salah', 'salah']);
    expect((await api(`/sessions/${id}/sinkron`, { method: 'POST' })).status).toBe(200);
    h = await hasil();
    expect(ringkas(h)).toEqual([['Ani', 70, 1, 2, 17.5, 4321, 2], ['Beni', 50, 0, 3, 12.5, 9000, 1]]);
    expect((await api(`/sessions/${id}`, { method: 'DELETE' })).status).toBe(200);
    await api('/questions/delete', { method: 'POST', body: JSON.stringify({ ids }) });
  });

  it('Tugas Refleksi: soal diambil dengan kode kartu, hanya jawaban pertama yang dinilai, dan tidak mengganggu ujian', async () => {
    const post = (jalur: string, isi: unknown) => api(jalur, { method: 'POST', body: JSON.stringify(isi) });
    const buat = (n: number, points: number) => post('/questions', { subject: 'Uji Refleksi', grade: 5, topic: 'PR', type: 'pg', prompt: `Uji PR nomor ${n}`, options: ['1', '2', '3', '4'], key: { type: 'pg', index: 1 }, points, explanation: `Bahasan ${n}` }).then((r) => r.body.id as string);
    const ids = [await buat(1, 10), await buat(2, 30), await buat(3, 10)];
    const isian = (await post('/questions', { subject: 'Uji Refleksi', grade: 5, topic: 'PR', type: 'isian', prompt: 'Isian PR', options: [], key: { type: 'isian', accepted: ['x'] }, points: 10 })).body.id as string;
    await post('/siswa/impor', { baris: [{ nama: 'Rara Refleksi', kelas: '6R', absen: 1 }, { nama: 'Doni Refleksi', kelas: '6R', absen: 2 }] });
    const murid = (await api('/siswa')).body.items.filter((x: any) => x.nama.endsWith('Refleksi'));
    const [rara, doni] = ['Rara', 'Doni'].map((n) => murid.find((x: any) => x.nama.startsWith(n)));
    const set = (o = {}) => ({ durationMinutes: 10, game: 'refleksi', mode: 'kelompok', secondChance: true, tenggat: new Date(Date.now() + 86_400_000).toISOString(), ...o });
    expect((await post('/sessions', { title: 'PR tanpa kelas', className: '6R', settings: set(), questionIds: ids })).status).toBe(400);
    const pr = await post('/sessions', { title: 'PR Uji', kelas: ['6R'], className: '6R', settings: set(), questionIds: [...ids, isian] });
    expect([pr.status, pr.body.questionCount, pr.body.dilewati]).toEqual([200, 3, 1]);
    const id = pr.body.id as string;
    expect((await api(`/public/masuk/${rara.code}`)).body.game).toBe('refleksi');
    // begitu guru membuka ujian untuk kelas yang sama, kode kartu masuk ke ujian itu
    const ujian = await post('/sessions', { title: 'Ujian Uji', kelas: ['6R'], className: '6R', settings: { durationMinutes: 10, game: 'racing', cup: 'nature', mode: 'individu' }, questionIds: ids });
    expect(ujian.status).toBe(200);
    expect((await api(`/public/masuk/${rara.code}`)).body.game).toBe('racing');
    expect((await api(`/sessions/${ujian.body.id}`, { method: 'DELETE' })).status).toBe(200);
    // sesi EDUVERSE maupun halaman game lain menolak kode tugas
    expect((await post(`/sessions/${id}/start`, {})).status).toBe(409);
    expect((await api(`/sessions/${id}`, { method: 'PATCH', body: JSON.stringify({ settings: { durationMinutes: 5 } }) })).status).toBe(409);
    expect((await api(`/sessions/${id}/ekspedisi`)).status).toBe(409);

    expect((await post('/public/refleksi/ambil', { kode: 'ZZZZZZ' })).status).toBe(404);
    expect((await post('/public/refleksi/ambil', { kode: pr.body.code })).body.judul).toBe('PR Uji');
    const ambil = (await post('/public/refleksi/ambil', { kode: rara.code.toLowerCase() })).body;
    expect(ambil.siswa).toMatchObject({ nama: 'Rara Refleksi', absen: 1 });
    expect(ambil.tugas).toHaveLength(1);
    expect(ambil.tugas[0].soal.map((q: any) => [q.id, q.explanation])).toEqual(ids.map((x, i) => [x, `Bahasan ${i + 1}`]));
    expect(ambil.tugas[0].terkirim).toBeNull();

    const kirim = (kode: string, isi: object) => post('/public/refleksi/kirim', { kode, tugas: id, ...isi });
    const [q1, q2, q3] = ids as [string, string, string];
    expect((await kirim(rara.code, { jawab: { [q1]: { p: 'B', t: 5 }, [q2]: { p: 'A', t: 6 } }, belajar: 'Pecahan', belum: 'Desimal', ms: 60_000, skor: { lari: 900 } })).body).toMatchObject({ nilai: 20, benar: 1, dijawab: 2, total: 3, telat: false });
    // dikirim lagi: yang sudah tersimpan tidak berubah, yang baru ditambahkan, catatan kosong tidak menghapus yang lama
    expect((await kirim(rara.code, { jawab: { [q1]: { p: 'C' }, [q2]: { p: 'B' }, [q3]: { p: 'B' }, [isian]: { p: 'A' } }, belajar: '', belum: 'Persen', ms: 50_000, skor: { lari: 300, labirin: 70 } })).body).toMatchObject({ nilai: 40, benar: 2, dijawab: 3 });
    expect((await kirim(rara.code, { jawab: { [q3]: { p: 'Z' } }, skor: { curang: 1 } })).status).toBe(400);
    const lagi = (await post('/public/refleksi/ambil', { kode: rara.code })).body.tugas[0].terkirim;
    expect([lagi.nilai, lagi.belajar, lagi.belum, lagi.skor, lagi.jawab[q2].p]).toEqual([40, 'Pecahan', 'Persen', { lari: 900, labirin: 70 }, 'A']);
    // dua HP mengirim bersamaan: tidak ada jawaban atau catatan yang saling menimpa
    await Promise.all([kirim(doni.code, { jawab: { [q1]: { p: 'B' } }, belajar: 'A' }), kirim(doni.code, { jawab: { [q1]: { p: 'A' }, [q2]: { p: 'B' } }, belajar: 'A' }), kirim(rara.code, { jawab: {}, belajar: 'Pecahan senilai' })]);
    const h = (await api(`/sessions/${id}/hasil`)).body;
    const baris = (n: string) => h.baris.find((b: any) => b.nama.startsWith(n));
    expect([baris('Rara').dijawab, baris('Rara').nilai, baris('Rara').refleksi.belajar]).toEqual([3, 40, 'Pecahan senilai']);
    expect([baris('Doni').dijawab, baris('Doni').refleksi.belajar]).toEqual([2, 'A']);
    expect([60, 80]).toContain(baris('Doni').nilai);

    // lewat batas tetap diterima dengan tanda; ditutup = tidak diterima; dibuka lagi = diterima
    await post('/siswa', { className: '6R', siswa: [{ nama: 'Susul Refleksi', absen: 3 }] });
    const susul = (await api('/siswa')).body.items.find((x: any) => x.nama === 'Susul Refleksi');
    expect((await post(`/sessions/${id}/refleksi`, { tenggat: new Date(Date.now() - 1000).toISOString() })).status).toBe(200);
    expect((await api(`/sessions/${id}`, { method: 'DELETE' })).status).toBe(409);
    expect((await post(`/sessions/${id}/refleksi`, { tutup: true })).status).toBe(200);
    expect((await kirim(susul.code, { jawab: { [q1]: { p: 'B' } } })).status).toBe(409);
    expect((await post('/public/refleksi/ambil', { kode: susul.code })).body.tugas).toEqual([]);
    await post(`/sessions/${id}/refleksi`, { tutup: false });
    expect((await kirim(susul.code, { jawab: { [q1]: { p: 'B' } } })).body).toMatchObject({ nilai: 20, telat: true });
    expect((await kirim(rara.code, { jawab: {} })).body.telat).toBe(false);
    await post(`/sessions/${id}/refleksi`, { tutup: true });
    expect((await api('/arsip')).body.ujian.some((u: any) => u.id === id)).toBe(false);
    for (const f of ['export.xlsx', 'export.pdf']) expect((await api(`/sessions/${id}/${f}`)).status).toBe(200);
    expect((await api(`/sessions/${id}`, { method: 'DELETE' })).status).toBe(200);
    await post('/siswa/hapus', { ids: [rara.id, doni.id, susul.id] });
    await post('/questions/delete', { ids: [...ids, isian] });
  });

  it('membuat sesi dengan kode kelas & link', async () => {
    const r = await api('/sessions', { method: 'POST', body: JSON.stringify({ title: 'Petualangan Kota', className: '5A', settings: { durationMinutes: 10, subjects: ['Matematika'] } }) });
    expect(r.status).toBe(200);
    sessionId = r.body.id;
    code = r.body.code;
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(r.body.link).toContain(`?kode=${code}`);
    const pub = await api(`/public/session/${code}`);
    expect(pub.body.title).toBe('Petualangan Kota');
  });

  it('dua siswa: identitas unik, multiplayer, soal & skor divalidasi server, podium', async () => {
    const mk = () => {
      const s = ioc(base + '/play', { transports: ['websocket'], forceNew: true });
      sockets.push(s);
      return s;
    };
    const a = mk();
    const b = mk();
    const ja = await emit(a, 'join', { code });
    expect(ja.ok).toBe(true);
    expect((await emit(b, 'join', { code: 'ZZZZZZ' })).ok).toBe(false);
    await emit(b, 'join', { code });
    const ca = await emit(a, 'identity:claim', { absen: 7, nama: 'Raka' });
    expect(ca.ok).toBe(true);
    const dup = await emit(b, 'identity:claim', { absen: 7, nama: 'Palsu' });
    expect(dup.ok).toBe(false);
    expect(await emit(b, 'identity:claim', { absen: 12, nama: 'raka' })).toMatchObject({ ok: false }); // nama kembar
    const cb = await emit(b, 'identity:claim', { absen: 12, nama: 'Sinta' });
    expect(cb.ok).toBe(true);
    // Persetujuan guru wajib (bawaan): belum disetujui → tidak boleh masuk lobi
    expect(ca.me.approved).toBe(false);
    expect((await emit(a, 'world:enter', { scene: 'lobi' })).ok).toBe(false);
    const approvedA = waitFor<any>(a, 'identity:approved', (d) => d.approved === true);
    for (const n of [7, 12]) expect((await api(`/sessions/${sessionId}/roster/${n}/approve`, { method: 'POST' })).status).toBe(200);
    await approvedA;
    await emit(a, 'avatar:set', { karakter: 4, kulit: 1 });

    // Dashboard guru (namespace /teacher) wajib cookie
    const bad = ioc(base + '/teacher', { transports: ['websocket'], forceNew: true });
    sockets.push(bad);
    await new Promise<void>((r) => bad.on('connect_error', () => r()));
    const t = ioc(base + '/teacher', { transports: ['websocket'], forceNew: true, extraHeaders: { cookie } });
    sockets.push(t);
    const watch = await emit(t, 'watch', { sessionId });
    expect(watch.ok).toBe(true);

    // Belum dimulai: masuk dunia ditolak; lobi boleh
    expect((await emit(a, 'world:enter', { scene: 'kota' })).ok).toBe(false);
    const la = await emit(a, 'world:enter', { scene: 'lobi' });
    const lb = await emit(b, 'world:enter', { scene: 'lobi' });
    expect(la.ok && lb.ok).toBe(true);
    // B melihat A di lobi (interest management)
    const snap = await waitFor<any>(b, 'players:snapshot', (d) => d.list.some((p: any) => p.nama === 'Raka'));
    expect(snap.list[0].avatar.karakter).toBe(4);

    expect((await api(`/sessions/${sessionId}/start`, { method: 'POST' })).status).toBe(200);
    await waitFor<any>(a, 'session:state', (d) => d.status === 'berjalan', 8000);

    const ea = (await emit(a, 'world:enter', { scene: 'kota' })) as any;
    const eb = (await emit(b, 'world:enter', { scene: 'kota' })) as any;
    expect(ea.ok && eb.ok).toBe(true);
    expect(ea.points.length).toBeGreaterThan(40);

    // anti-cheat: lompatan 300 m ditolak & dikoreksi
    const tp = waitFor<any>(a, 'teleport');
    a.emit('player:state', { scene: 'kota', x: ea.spawn.x + 300, y: 0.2, z: ea.spawn.z, ry: 0, anim: 2, riding: false });
    expect((await tp).reason).toBe('koreksi');

    // berjalan wajar menuju titik soal terdekat (di permukaan tanah)
    const walk = async (s: Socket, from: any, pts: any[]) => {
      const target = pts.filter((p) => p.y < 2).sort((p, q) => Math.hypot(p.x - from.x, p.z - from.z) - Math.hypot(q.x - from.x, q.z - from.z))[0];
      let x = from.x;
      let z = from.z;
      while (Math.hypot(target.x - x, target.z - z) > 2) {
        const d = Math.hypot(target.x - x, target.z - z);
        const step = Math.min(3.5, d - 1.5);
        x += ((target.x - x) / d) * step;
        z += ((target.z - z) / d) * step;
        s.emit('player:state', { scene: 'kota', x, y: target.y, z, ry: 0, anim: 2, riding: false });
        await new Promise((r) => setTimeout(r, 260));
      }
      return target;
    };
    await new Promise((r) => setTimeout(r, 400)); // klien sungguhan menyelaraskan posisi setelah 'teleport'
    const [pa, pb] = await Promise.all([walk(a, ea.spawn, ea.points), walk(b, eb.spawn, eb.points)]);

    // titik jauh ditolak
    const far = ea.points.find((p: any) => Math.hypot(p.x - pa.x, p.z - pa.z) > 50);
    expect((await emit(a, 'point:interact', { pointId: far.id })).ok).toBe(false);

    const qa = (await emit(a, 'point:interact', { pointId: pa.id })) as any;
    expect(qa.error ?? 'ok').toBe('ok');
    expect(JSON.stringify(qa.question)).not.toContain('"key"'); // kunci tidak pernah dikirim
    // jawab benar berdasarkan kunci di DB (simulasi siswa yang tahu jawabannya)
    const row = (await pool.query('SELECT * FROM questions WHERE prompt = $1 LIMIT 1', [qa.question.prompt])).rows[0];
    const correctAnswer = (q: any, pub: any) => {
      const k = q.answer_key;
      if (k.type === 'pg') return { index: pub.options.indexOf(q.options[k.index]) };
      if (k.type === 'bs') return { value: k.value };
      if (k.type === 'isian') return { text: k.accepted[0] };
      return { pairs: k.pairs.map((orig: number) => pub.right.indexOf(q.right_items[orig])) };
    };
    const feed = waitFor<any>(t, 'teacher:answer');
    const ra = (await emit(a, 'answer:submit', { token: qa.question.token, answer: correctAnswer(row, qa.question) })) as any;
    expect(ra.ok).toBe(true);
    expect(ra.result.correct).toBe(true);
    expect(ra.result.totalScore).toBeGreaterThanOrEqual(qa.question.points);
    expect((await feed).nama).toBe('Raka');
    // titik yang sama tidak bisa dijawab ulang
    expect((await emit(a, 'point:interact', { pointId: pa.id })).ok).toBe(false);

    // B menjawab salah dua kali → kesempatan kedua, lalu kunci ditampilkan, 0 poin
    const qb = (await emit(b, 'point:interact', { pointId: pb.id })) as any;
    expect(qb.ok).toBe(true);
    const rowB = (await pool.query('SELECT * FROM questions WHERE prompt = $1 LIMIT 1', [qb.question.prompt])).rows[0];
    const wrong = (q: any, pub: any) => {
      const c = correctAnswer(q, pub) as any;
      if ('index' in c) return { index: (c.index + 1) % pub.options.length };
      if ('value' in c) return { value: !c.value };
      if ('text' in c) return { text: 'jawaban-salah' };
      return { pairs: c.pairs.map((_: number, i: number) => c.pairs[(i + 1) % c.pairs.length]) };
    };
    const w1 = (await emit(b, 'answer:submit', { token: qb.question.token, answer: wrong(rowB, qb.question) })) as any;
    expect(w1.result.correct).toBe(false);
    expect(w1.result.canRetry).toBe(true);
    const w2 = (await emit(b, 'answer:submit', { token: qb.question.token, answer: wrong(rowB, qb.question) })) as any;
    expect(w2.result.canRetry).toBe(false);
    expect(w2.result.correctAnswer).toBeTruthy();
    expect(w2.result.totalScore).toBe(0);
    // token basi ditolak
    expect((await emit(b, 'answer:submit', { token: qb.question.token, answer: wrong(rowB, qb.question) })).ok).toBe(false);

    // leaderboard pusat
    const lb2 = await waitFor<any[]>(a, 'leaderboard', (d) => d.length === 2 && d[0].poin > 0);
    expect(lb2[0].nama).toBe('Raka');

    // dashboard menampilkan data nyata
    const live = await waitFor<any>(t, 'teacher:live', (d) => d.students.some((s: any) => s.nama === 'Raka' && s.poin > 0));
    expect(live.online).toBe(2);
    expect(live.scenes.kota).toBe(2);

    // reconnect dengan token klaim memulihkan identitas & skor
    a.disconnect();
    const a2 = mk();
    const rj = (await emit(a2, 'join', { code, claimToken: ca.token })) as any;
    expect(rj.me.absen).toBe(7);
    expect(rj.me.poin).toBe(ra.result.totalScore);

    // jeda / lanjut / akhiri / podium
    expect((await api(`/sessions/${sessionId}/pause`, { method: 'POST' })).status).toBe(200);
    expect((await emit(b, 'point:interact', { pointId: eb.points[0].id })).ok).toBe(false);
    expect((await api(`/sessions/${sessionId}/resume`, { method: 'POST' })).status).toBe(200);
    const endedB = waitFor<any>(b, 'game:ended');
    expect((await api(`/sessions/${sessionId}/end`, { method: 'POST' })).status).toBe(200);
    const fin = await endedB;
    expect(fin.rank).toBe(2);
    expect(fin.top3[0].nama).toBe('Raka');
    const pod = waitFor<any>(b, 'podium:show');
    expect((await api(`/sessions/${sessionId}/podium`, { method: 'POST' })).status).toBe(200);
    expect((await pod).top3.map((x: any) => x.nama)).toEqual(['Raka', 'Sinta']);
    // setelah selesai tidak bisa klaim identitas baru
    const c = mk();
    await emit(c, 'join', { code });
    expect((await emit(c, 'identity:claim', { absen: 3, nama: 'Telat' })).ok).toBe(false);
  }, 120_000);

  it('rekap, ekspor Excel/PDF, riwayat', async () => {
    const res = await api(`/sessions/${sessionId}/results`);
    expect(res.body.rows[0]).toMatchObject({ rank: 1, nama: 'Raka', benar: 1 });
    expect(res.body.answerCount).toBe(3);
    const x = await api(`/sessions/${sessionId}/export.xlsx`);
    expect(x.status).toBe(200);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(x.body);
    expect(wb.getWorksheet('Rekap Nilai')!.getRow(5).getCell(3).value).toBe('Raka');
    const p = await api(`/sessions/${sessionId}/export.pdf`);
    expect(p.body.subarray(0, 4).toString()).toBe('%PDF');
    const hist = await api('/sessions');
    expect(hist.body.items[0]).toMatchObject({ code, status: 'selesai', students: 2, answers: 3 });
  });

  it('database tersendat saat menjawab dan mengakhiri: tidak ada jawaban atau hasil yang hilang, tidak ada yang dobel', async () => {
    const buat = (prompt: string) => api('/questions', { method: 'POST', body: JSON.stringify({ subject: 'Uji DB', grade: 5, topic: 'Putus', type: 'isian', prompt, options: [], key: { type: 'isian', accepted: ['5'] }, points: 10 }) }).then((r) => r.body.id as string);
    const questionIds = [await buat('2 + 3 = …')];
    const u = (await api('/sessions', { method: 'POST', body: JSON.stringify({ title: 'DB Putus', className: '5A', settings: { durationMinutes: 10, worlds: ['kota'], questionMode: 'misi', requireApproval: false }, questionIds }) })).body;
    const s = ioc(`${base}/play`, { transports: ['websocket'], forceNew: true });
    sockets.push(s);
    await emit(s, 'join', { code: u.code });
    expect((await emit(s, 'identity:claim', { absen: 4, nama: 'Tono' })).ok).toBe(true);
    await api(`/sessions/${u.id}/start`, { method: 'POST' });
    await waitFor<any>(s, 'session:state', (d) => d.status === 'berjalan');
    const w = (await emit(s, 'world:enter', { scene: 'kota' })) as any;
    const pt = w.points[0];
    const pos = { ...w.spawn };
    while (Math.hypot(pt.x - pos.x, pt.z - pos.z) > 1.5 || Math.abs(pt.y - pos.y) > 2) {
      const k = Math.min(1, 2 / (Math.hypot(pt.x - pos.x, pt.z - pos.z) || 1));
      pos.x += (pt.x - pos.x) * k;
      pos.z += (pt.z - pos.z) * k;
      pos.y += Math.max(-1.5, Math.min(1.5, pt.y - pos.y));
      s.emit('player:state', { scene: 'kota', ...pos, ry: 0, anim: 1, riding: false });
      await new Promise((r) => setTimeout(r, 100));
    }
    const q = (await emit(s, 'point:interact', { pointId: pt.id })) as any;
    expect(q.ok).toBe(true);

    const { pool: db } = await import('./db/pool.js');
    const asli = db.query.bind(db) as any;
    const sisa: [RegExp, number][] = [[/INSERT INTO answers/, 2], [/status = 'selesai'/, 1]];
    const mata = vi.spyOn(db, 'query').mockImplementation(((t: any, ...a: any[]) => {
      const r = sisa.find(([re, n]) => n > 0 && re.test(String(t)));
      if (!r) return asli(t, ...a);
      r[1]--;
      return Promise.reject(Object.assign(new Error('koneksi putus'), { code: 'ECONNRESET' }));
    }) as any);
    try {
      const kirim = (text: string, ke: number) => emit(s, 'answer:submit', { token: q.question.token, ke, answer: { type: 'isian', text } }) as Promise<any>;
      // salah sekali, dan kiriman yang sama diulang: tetap satu percobaan
      const salah = await Promise.all([kirim('7', 1), kirim('7', 1)]);
      expect(salah.map((r) => r.result?.canRetry)).toEqual([true, true]);
      const benar = await Promise.all([kirim('5', 2), kirim('5', 2)]);
      expect(benar.map((r) => r.result?.totalScore)).toEqual([5, 5]);
      const usai = waitFor<any>(s, 'game:ended');
      expect((await api(`/sessions/${u.id}/end`, { method: 'POST' })).status).toBe(200);
      expect((await usai).nilai).toBe(50);
      expect(sisa.map(([, n]) => n)).toEqual([0, 0]);
    } finally {
      mata.mockRestore();
    }
    const catatan = await pool.query('SELECT attempt, correct, points FROM answers WHERE session_id = $1 ORDER BY attempt', [u.id]);
    expect(catatan.rows).toEqual([{ attempt: 1, correct: false, points: 0 }, { attempt: 2, correct: true, points: 5 }]);
    expect((await pool.query('SELECT s.status, r.score FROM sessions s JOIN session_roster r ON r.session_id = s.id WHERE s.id = $1', [u.id])).rows).toEqual([{ status: 'selesai', score: 5 }]);
  }, 60_000);
});
