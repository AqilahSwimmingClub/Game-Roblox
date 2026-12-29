import { setirHalus } from '../../../racing/src/main/kendali.js';
import { GeserKamera, Stik } from '../../../ekspedisi/src/main/stik.js';

/** Joystick di kiri layar, geser kanan layar untuk melihat sekeliling, tombol kanan, dan papan ketik. */
const TOMBOL = { ArrowLeft: 'kiri', KeyA: 'kiri', ArrowRight: 'kanan', KeyD: 'kanan', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'rem', KeyS: 'rem', ShiftLeft: 'drift', ShiftRight: 'drift', KeyN: 'nitro', KeyE: 'nitro', Space: 'naik', KeyC: 'turun', KeyQ: 'item', KeyR: 'reset', KeyV: 'ganti', KeyM: 'peta', KeyF: 'keluar' };
const SEKALI = new Set(['item', 'reset', 'ganti', 'peta', 'keluar']);
export class Kendali {
  /** tombol = { gas, rem, drift, nitro, naik, turun } elemen yang ditahan; aksi(nama) untuk tombol sekali tekan. */
  constructor({ layar, peta, stik, kepala }, tombol, aksi) {
    this.tekan = new Set();
    this.otomatis = false;
    this.kaki = false; // berjalan: tongkatnya ke segala arah, tombol besar menjadi jetpack
    this.lepas = [];
    const pasang = (el, n, fn) => (el.addEventListener(n, fn), this.lepas.push(() => el.removeEventListener(n, fn)));
    this.stik = new Stik({ layar, peta, stik, kepala, kamera: true });
    this.geser = new GeserKamera(layar, this.stik);
    this.lepas.push(this.stik.henti, this.geser.henti);
    for (const [k, el] of Object.entries(tombol)) {
      pasang(el, 'pointerdown', (e) => (e.preventDefault(), e.isTrusted && el.setPointerCapture(e.pointerId), this.tekan.add(`s-${k}`), el.classList.add('nyala')));
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pasang(el, n, () => (this.tekan.delete(`s-${k}`), el.classList.remove('nyala')));
    }
    pasang(window, 'keydown', (e) => {
      const k = TOMBOL[e.code];
      if (!k || e.target.closest?.('input, .tirai')) return;
      e.preventDefault();
      if (SEKALI.has(k)) return void (e.repeat || aksi(k));
      this.tekan.add(k);
    });
    pasang(window, 'keyup', (e) => this.tekan.delete(TOMBOL[e.code]));
    const bersih = () => {
      this.tekan.clear();
      this.stik.lepas();
      for (const el of Object.values(tombol)) el.classList.remove('nyala');
    };
    pasang(window, 'blur', bersih);
    // layar terkunci atau pindah aplikasi: jangan sampai tombolnya dianggap terus ditekan
    pasang(document, 'visibilitychange', bersih);
    this.bersih = bersih;
  }
  baca() {
    const ada = (k) => this.tekan.has(k) || this.tekan.has(`s-${k}`);
    const rem = ada('rem');
    const geser = this.geser.ambil();
    if (this.kaki) {
      const T = (k) => (this.tekan.has(k) ? 1 : 0);
      return { geser, jx: this.stik.x || T('kanan') - T('kiri'), jy: -this.stik.y || T('gas') - T('rem'), belok: 0, gas: 0, rem: false, drift: ada('drift'), nitro: this.tekan.has('s-gas') || ada('nitro'), naik: (ada('naik') ? 1 : 0) - (ada('turun') ? 1 : 0) };
    }
    return { geser, belok: setirHalus(this.stik.x) || (ada('kanan') ? 1 : 0) - (ada('kiri') ? 1 : 0), gas: ada('gas') || (this.otomatis && !rem) ? 1 : 0, rem, drift: ada('drift'), nitro: ada('nitro'), naik: (ada('naik') ? 1 : 0) - (ada('turun') ? 1 : 0) };
  }
  henti() {
    this.lepas.forEach((f) => f());
  }
}
