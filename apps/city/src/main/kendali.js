/** Joystick kiri, tombol kanan, dan papan ketik. */
const TOMBOL = { ArrowLeft: 'kiri', KeyA: 'kiri', ArrowRight: 'kanan', KeyD: 'kanan', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'rem', KeyS: 'rem', ShiftLeft: 'drift', ShiftRight: 'drift', KeyN: 'nitro', KeyE: 'nitro', Space: 'naik', KeyC: 'turun', KeyQ: 'item', KeyR: 'reset', KeyV: 'ganti', KeyM: 'peta', KeyF: 'keluar' };
const SEKALI = new Set(['item', 'reset', 'ganti', 'peta', 'keluar']);
export class Kendali {
  /** tombol = { gas, rem, drift, nitro, naik, turun } elemen yang ditahan; aksi(nama) untuk tombol sekali tekan. */
  constructor({ setir, tuas }, tombol, aksi) {
    this.tekan = new Set();
    this.setir = 0;
    this.maju = 0;
    this.otomatis = false;
    this.kaki = false; // berjalan: tongkatnya ke segala arah, tombol besar menjadi jetpack
    this.lepas = [];
    const pasang = (el, n, fn) => (el.addEventListener(n, fn), this.lepas.push(() => el.removeEventListener(n, fn)));
    let jari = null;
    const geser = (e) => {
      const r = setir.getBoundingClientRect();
      const j = r.width * 0.36;
      const [x, y] = [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2];
      const d = Math.hypot(x, y) || 1;
      const s = Math.min(1, j / d);
      tuas.style.transform = `translate(${x * s}px, ${y * s}px)`;
      this.kiriKanan = Math.max(-1, Math.min(1, x / j));
      this.maju = Math.max(-1, Math.min(1, -y / j));
      const mentah = Math.max(-1, Math.min(1, x / j));
      // daerah mati kecil di tengah, lalu halus di awal supaya mudah lurus
      const b = Math.max(0, Math.abs(mentah) - 0.1) / 0.9;
      this.setir = Math.sign(mentah) * b ** 1.35;
    };
    const lepas = () => {
      jari = null;
      this.setir = this.maju = this.kiriKanan = 0;
      tuas.style.transform = '';
    };
    pasang(setir, 'pointerdown', (e) => (e.preventDefault(), (jari = e.pointerId), e.isTrusted && setir.setPointerCapture(e.pointerId), geser(e)));
    pasang(setir, 'pointermove', (e) => e.pointerId === jari && geser(e));
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pasang(setir, n, (e) => e.pointerId === jari && lepas());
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
      lepas();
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
    if (this.kaki) {
      const T = (k) => (this.tekan.has(k) ? 1 : 0);
      return { jx: this.kiriKanan || T('kanan') - T('kiri'), jy: this.maju || T('gas') - T('rem'), belok: 0, gas: 0, rem: false, drift: ada('drift'), nitro: this.tekan.has('s-gas') || ada('nitro'), naik: ada('naik') ? 1 : 0 };
    }
    return { belok: this.setir || (ada('kanan') ? 1 : 0) - (ada('kiri') ? 1 : 0), gas: ada('gas') || (this.otomatis && !rem) ? 1 : 0, rem, drift: ada('drift'), nitro: ada('nitro'), naik: (ada('naik') ? 1 : 0) - (ada('turun') ? 1 : 0) };
  }
  henti() {
    this.lepas.forEach((f) => f());
  }
}
