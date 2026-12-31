/** Simpanan di HP (IndexedDB): muat soal bergambar dan tetap ada saat HP dimatikan. Kalau browser melarangnya, dipakai memori saja. */
let db;
const memori = new Map();
export let tetap = true;
const buka = () => (db ??= new Promise((ya) => {
  let r;
  const gagal = () => ((tetap = false), ya(null));
  try {
    r = indexedDB.open('eduplay-refleksi', 1);
  } catch {
    return gagal();
  }
  r.onupgradeneeded = () => r.result.createObjectStore('isi');
  r.onsuccess = () => {
    r.result.onversionchange = () => r.result.close();
    ya(r.result);
  };
  r.onerror = r.onblocked = gagal;
}));
const jalankan = async (cara, fn) => {
  const d = await buka();
  if (!d) return undefined;
  return new Promise((ya, tidak) => {
    const t = d.transaction('isi', cara);
    const q = fn(t.objectStore('isi'));
    t.oncomplete = () => ya(q.result);
    t.onerror = t.onabort = () => tidak(t.error ?? new Error('Simpanan gagal'));
  });
};
export async function ambil(kunci) {
  if (memori.has(kunci)) return memori.get(kunci);
  return (await jalankan('readonly', (s) => s.get(kunci))) ?? null;
}
/** true = benar-benar tersimpan di HP. */
export async function taruh(kunci, nilai) {
  try {
    if (await buka()) {
      await jalankan('readwrite', (s) => s.put(nilai, kunci));
      memori.delete(kunci);
      return true;
    }
  } catch {
    /* penyimpanan penuh: tetap jalan dari memori */
  }
  memori.set(kunci, nilai);
  return false;
}
export async function hapus(kunci) {
  memori.delete(kunci);
  await jalankan('readwrite', (s) => s.delete(kunci)).catch(() => {});
}
