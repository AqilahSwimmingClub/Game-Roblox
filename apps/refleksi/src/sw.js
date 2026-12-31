/** Semua berkas game disimpan saat dipasang; sesudah itu halaman ini terbuka tanpa internet. Data siswa tidak pernah lewat sini. */
const VERSI = '__VERSI__';
const BERKAS = ['__BERKAS__'];
const NAMA = `refleksi-${VERSI}`;
const DASAR = '/refleksi/';

self.addEventListener('install', (e) =>
  e.waitUntil(
    (async () => {
      const c = await caches.open(NAMA);
      for (let i = 0; i < BERKAS.length; i += 6)
        await Promise.all(
          BERKAS.slice(i, i + 6).map(async (f) => {
            // sinyal putus-sambung: berkas yang sudah tersimpan tidak diunduh lagi
            if (await c.match(DASAR + f)) return;
            const r = await fetch(DASAR + f, { cache: 'no-cache' });
            // server menjawab halaman depan untuk berkas yang tidak ada (mis. sedang ganti versi): jangan disimpan sebagai berkas itu
            if (!r.ok || (f && r.headers.get('content-type')?.includes('text/html'))) throw new Error(`${f}: ${r.status}`);
            await c.put(DASAR + f, r);
          }),
        );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      // versi sebelumnya dibiarkan satu: halaman yang masih terbuka mungkin belum memuat semua gamenya
      const lama = (await caches.keys()).filter((n) => n.startsWith('refleksi-') && n !== NAMA);
      await Promise.all(lama.slice(0, -1).map((n) => caches.delete(n)));
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(DASAR)) return;
  const halaman = e.request.mode === 'navigate';
  e.respondWith((async () => (await (await caches.open(NAMA)).match(halaman ? DASAR : u.pathname)) ?? (await caches.match(u.pathname)) ?? fetch(e.request))());
});
