/** Penjaga layar permainan: tidak redup saat main, tidak beku karena satu galat, dan pulih sendiri bila kartu grafis HP mengosongkan gambarnya. */
let kunci = null;
let jaga = false;
async function minta() {
  if (!jaga || kunci || document.visibilityState !== 'visible') return;
  try {
    kunci = await navigator.wakeLock.request('screen');
    kunci.addEventListener('release', () => (kunci = null));
  } catch {
    kunci = null; // browser lama atau baterai lemah: layar mengikuti pengaturan HP
  }
}
/** Layar tetap menyala selama permainan. */
export function layarMenyala() {
  if (jaga) return void minta();
  jaga = true;
  if (!navigator.wakeLock) return;
  document.addEventListener('visibilitychange', minta);
  addEventListener('pointerdown', minta);
  void minta();
}

/** Unduhan yang gagal karena sinyal kelas putus sebentar dicoba lagi, sampai sekitar dua menit. `kabar` dipanggil setelah gagal ketiga kalinya. */
export async function unduhUlang(fn, kabar = () => {}, kali = 40) {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= kali) throw e;
      if (i === 3) kabar();
      await new Promise((r) => setTimeout(r, Math.min(3000, 400 * i)));
    }
  }
}

/** Pesan saat dunia 3D gagal disiapkan: bedakan sinyal putus dari HP yang tidak mampu. */
export const galat3D = (e) =>
  !navigator.onLine || e?.type === 'error' || /fetch|import|network|load/i.test(e?.message ?? '')
    ? 'Sinyal terputus saat memuat permainan. Periksa internet, lalu muat ulang halaman ini.'
    : 'HP ini tidak bisa menampilkan dunia 3D. Coba buka lewat Chrome terbaru, atau pakai HP lain.';

/** Satu bingkai yang gagal tidak menghentikan permainan. Galatnya tetap dilaporkan (tiga pertama saja). */
export function tahanGalat(gambar) {
  let n = 0;
  return (...a) => {
    try {
      gambar(...a);
    } catch (e) {
      if (n++ < 3) (globalThis.reportError ?? console.error)(e);
    }
  };
}

/** HP yang kehabisan memori grafis bisa mengosongkan dunia 3D: halaman dimuat ulang dan siswa kembali ke tempatnya. Terulang dalam semenit: grafis diturunkan. */
export function pulihkanGrafis(kanvas, { nama, boleh, sebelum, ringankan }) {
  kanvas.addEventListener('webglcontextlost', () => {
    if (!boleh()) return;
    const muat = () => {
      if (document.visibilityState !== 'visible') return void document.addEventListener('visibilitychange', muat, { once: true });
      const lalu = Number(sessionStorage.getItem(`${nama}.grafisHilang`) ?? 0);
      sessionStorage.setItem(`${nama}.grafisHilang`, String(Date.now()));
      sebelum();
      if (Date.now() - lalu < 60_000) ringankan();
      location.reload();
    };
    setTimeout(muat, 300);
  });
}
