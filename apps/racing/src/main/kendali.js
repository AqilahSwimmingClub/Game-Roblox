/** Tombol sentuh dan papan ketik. Setir satu bidang: jari boleh bergeser dari kiri ke kanan tanpa diangkat. */
const TOMBOL = { ArrowLeft: 'kiri', KeyA: 'kiri', ArrowRight: 'kanan', KeyD: 'kanan', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'rem', KeyS: 'rem', ShiftLeft: 'drift', ShiftRight: 'drift', Space: 'drift', KeyE: 'item', Enter: 'item' };
export class Kendali {
  constructor({ setir, drift, gas, rem }, saatItem) {
    this.tekan = new Set();
    this.sentuh = 0;
    this.otomatis = true;
    this.lepas = [];
    const pasang = (el, n, fn) => (el.addEventListener(n, fn), this.lepas.push(() => el.removeEventListener(n, fn)));
    const jari = new Map();
    const hitung = () => {
      this.sentuh = [...jari.values()].at(-1) ?? 0;
      setir.dataset.arah = String(this.sentuh);
    };
    const arah = (e) => {
      const r = setir.getBoundingClientRect();
      jari.set(e.pointerId, e.clientX < r.left + r.width / 2 ? -1 : 1);
      hitung();
    };
    pasang(setir, 'pointerdown', (e) => (e.preventDefault(), e.isTrusted && setir.setPointerCapture(e.pointerId), arah(e)));
    pasang(setir, 'pointermove', (e) => jari.has(e.pointerId) && arah(e));
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pasang(setir, n, (e) => (jari.delete(e.pointerId), hitung()));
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
    pasang(window, 'blur', () => (this.tekan.clear(), jari.clear(), hitung()));
    // layar terkunci atau pindah aplikasi: jangan sampai tombolnya dianggap terus ditekan
    pasang(document, 'visibilitychange', () => (this.tekan.clear(), jari.clear(), hitung()));
  }
  baca() {
    const t = this.tekan;
    return { belok: this.sentuh || (t.has('kanan') ? 1 : 0) - (t.has('kiri') ? 1 : 0), gas: this.otomatis || t.has('gas') || t.has('sGas'), drift: t.has('drift') || t.has('sDrift'), rem: t.has('rem') || t.has('sRem') };
  }
  henti() {
    this.lepas.forEach((f) => f());
  }
}
