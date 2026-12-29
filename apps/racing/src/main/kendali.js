/** Joystick di kiri layar untuk menyetir, tombol sentuh di kanan, dan papan ketik. */
import { Stik } from '../../../ekspedisi/src/main/stik.js';
const TOMBOL = { ArrowLeft: 'kiri', KeyA: 'kiri', ArrowRight: 'kanan', KeyD: 'kanan', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'rem', KeyS: 'rem', ShiftLeft: 'drift', ShiftRight: 'drift', Space: 'drift', KeyE: 'item', Enter: 'item' };
/** Daerah mati kecil di tengah lalu halus di awal supaya mudah lurus. */
export const setirHalus = (x) => Math.sign(x) * (Math.max(0, Math.abs(x) - 0.1) / 0.9) ** 1.25;
export class Kendali {
  constructor({ layar, stik, kepala, drift, gas, rem }, saatItem) {
    this.tekan = new Set();
    this.sentuh = 0; // setir paksa dari alat uji
    this.otomatis = true;
    this.lepas = [];
    const pasang = (el, n, fn) => (el.addEventListener(n, fn), this.lepas.push(() => el.removeEventListener(n, fn)));
    this.stik = new Stik({ layar, stik, kepala, jangkau: 44 });
    this.lepas.push(this.stik.henti);
    for (const [el, k] of [[drift, 'sDrift'], [gas, 'sGas'], [rem, 'sRem']]) {
      pasang(el, 'pointerdown', (e) => (e.preventDefault(), e.isTrusted && el.setPointerCapture(e.pointerId), this.tekan.add(k), el.classList.add('nyala')));
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pasang(el, n, () => (this.tekan.delete(k), el.classList.remove('nyala')));
    }
    pasang(window, 'keydown', (e) => {
      const k = TOMBOL[e.code];
      if (!k || e.target.closest?.('input, .tirai, button')) return;
      e.preventDefault();
      if (k === 'item') return void (e.repeat || saatItem());
      this.tekan.add(k);
    });
    pasang(window, 'keyup', (e) => this.tekan.delete(TOMBOL[e.code]));
    pasang(window, 'blur', () => this.tekan.clear());
    // layar terkunci atau pindah aplikasi: jangan sampai tombolnya dianggap terus ditekan
    pasang(document, 'visibilitychange', () => this.tekan.clear());
  }
  baca() {
    const t = this.tekan;
    return { belok: this.sentuh || setirHalus(this.stik.x) || (t.has('kanan') ? 1 : 0) - (t.has('kiri') ? 1 : 0), gas: this.otomatis || t.has('gas') || t.has('sGas'), drift: t.has('drift') || t.has('sDrift'), rem: t.has('rem') || t.has('sRem') };
  }
  henti() {
    this.lepas.forEach((f) => f());
  }
}
