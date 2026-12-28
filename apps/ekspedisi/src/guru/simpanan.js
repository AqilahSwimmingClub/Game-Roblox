/** Paket soal guru disimpan di browser tablet (IndexedDB, cukup besar untuk soal bergambar). */
const buka = () =>
  new Promise((ok, gagal) => {
    const r = indexedDB.open('ekspedisi', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('paket', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => gagal(new Error('Browser ini tidak bisa menyimpan paket soal (mode samaran?).'));
  });
const jalankan = async (mode, f) => {
  const db = await buka();
  try {
    return await new Promise((ok, gagal) => {
      const t = db.transaction('paket', mode);
      const r = f(t.objectStore('paket'));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => gagal(new Error('Penyimpanan tablet penuh. Hapus paket lama dulu.'));
    });
  } finally {
    db.close();
  }
};
export const daftarPaket = async () => (await jalankan('readonly', (s) => s.getAll())).sort((a, b) => b.diubah - a.diubah);
export const simpanPaket = (p) => jalankan('readwrite', (s) => s.put({ ...p, diubah: Date.now() }));
export const hapusPaket = (id) => jalankan('readwrite', (s) => s.delete(id));
