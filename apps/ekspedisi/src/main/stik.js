/**
 * Joystick bersama semua game, sama seperti EDUVERSE: 45% kiri layar adalah area joystick. Lingkarannya muncul tepat di tempat jempol
 * menyentuh, mengikuti arah geserannya, dan hilang saat dilepas. Sebelum dipakai pertama kali ia tampil samar di pojok sebagai contoh.
 */
const BATAS = 0.45;
export class Stik {
  /** Arah −1..1; y positif = ke bawah layar. */
  x = 0;
  y = 0;
  jari = null;
  /** layar = kanvas permainan; peta = peta kecil di area jempol: digeser = joystick, diketuk = tetap membuka peta; stik dan kepala = elemen gambarnya; kamera = tetikus di luar lingkaran dipakai untuk memutar pandangan. */
  constructor({ layar, peta, stik, kepala, kamera = false, jangkau = 52 }) {
    Object.assign(this, { stik, kepala });
    const buang = [];
    this.henti = () => buang.forEach((f) => f());
    const pasang = (el, n, fn) => (el.addEventListener(n, fn), buang.push(() => el.removeEventListener(n, fn)));
    let [x0, y0] = [0, 0];
    const pasangSemua = (n, fn) => [layar, peta].forEach((el) => el && pasang(el, n, fn));
    pasangSemua('pointerdown', (e) => {
      if (e.isPrimary && this.jari !== null) this.lepas(); // sentuhan lama yang tidak sempat dilaporkan selesai
      if (this.jari !== null || e.clientX > innerWidth * BATAS || !this.#boleh(e, kamera)) return;
      e.preventDefault();
      this.jari = e.pointerId;
      [x0, y0] = [e.clientX, e.clientY];
      const induk = stik.offsetParent?.getBoundingClientRect() ?? { left: 0, top: 0 };
      stik.style.left = `${x0 - induk.left - stik.offsetWidth / 2}px`;
      stik.style.top = `${y0 - induk.top - stik.offsetHeight / 2}px`;
      stik.style.bottom = 'auto';
      stik.classList.add('aktif', 'pernah');
      if (e.isTrusted) e.currentTarget.setPointerCapture(e.pointerId);
    });
    pasangSemua('pointermove', (e) => {
      if (e.pointerId !== this.jari) return;
      const [dx, dy] = [e.clientX - x0, e.clientY - y0];
      const s = Math.min(1, jangkau / (Math.hypot(dx, dy) || 1)) / jangkau;
      const [x, y] = [dx * s, dy * s];
      kepala.style.transform = `translate(${x * jangkau}px, ${y * jangkau}px)`;
      [this.x, this.y] = Math.hypot(x, y) < 0.14 ? [0, 0] : [x, y];
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pasangSemua(n, (e) => e.pointerId === this.jari && this.lepas());
    // layar diputar atau aplikasi ditinggalkan: jangan sampai arahnya tersangkut
    const lepas = () => this.lepas();
    pasang(window, 'blur', lepas);
    pasang(window, 'orientationchange', lepas);
    pasang(document, 'visibilitychange', lepas);
  }
  #boleh(e, kamera) {
    if (e.pointerType !== 'mouse') return true;
    if (e.currentTarget.classList.contains('peta') || e.currentTarget.classList.contains('minimap')) return false;
    if (e.button) return false;
    if (!kamera) return true;
    const r = this.stik.getBoundingClientRect();
    return Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) < r.width / 2;
  }
  lepas() {
    this.jari = null;
    this.x = this.y = 0;
    this.kepala.style.transform = '';
    this.stik.classList.remove('aktif');
    this.stik.style.left = this.stik.style.top = this.stik.style.bottom = '';
  }
}
