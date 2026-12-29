/** Layar HP tidak redup selama halaman permainan terbuka: HP yang tidur memutus sinyal dan bisa mengunci siswa. */
let kunci: WakeLockSentinel | null = null;
async function minta() {
  if (kunci || document.visibilityState !== 'visible') return;
  try {
    kunci = await navigator.wakeLock.request('screen');
    kunci.addEventListener('release', () => (kunci = null));
  } catch {
    kunci = null; // browser lama atau baterai lemah: layar mengikuti pengaturan HP
  }
}
export function layarMenyala() {
  if (!('wakeLock' in navigator)) return;
  document.addEventListener('visibilitychange', () => void minta());
  addEventListener('pointerdown', () => void minta());
  void minta();
}

/** HP yang kehabisan memori grafis mengosongkan dunia 3D (layar hitam): muat ulang; identitas, posisi, dan poin siswa tetap. Terulang dalam semenit: grafis diturunkan. */
export function pulihkanGrafis(kanvas: HTMLCanvasElement, ringankan: () => void) {
  kanvas.addEventListener('webglcontextlost', () => {
    const muat = () => {
      if (document.visibilityState !== 'visible') return void document.addEventListener('visibilitychange', muat, { once: true });
      const lalu = Number(sessionStorage.getItem('eduverse.grafisHilang') ?? 0);
      sessionStorage.setItem('eduverse.grafisHilang', String(Date.now()));
      if (Date.now() - lalu < 60_000) ringankan();
      location.reload();
    };
    setTimeout(muat, 300);
  });
}
