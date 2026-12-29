/** Joystick (kiri layar), geser kamera (kanan layar), tombol, dan papan ketik/tetikus untuk mencoba di komputer. */
import { Stik } from './stik.js';
export class Kendali {
  x = 0;
  y = 0;
  sprint = false;
  naik = false; // tombol ditahan (menyelam)
  turun = false;
  geserX = 0;
  geserY = 0;
  constructor({ stik, kepala, layar, peta, lompat }) {
    this.tombol = new Set();
    this.stik = new Stik({ layar, peta, stik, kepala, kamera: true });

    let kam = null;
    layar.addEventListener('pointerdown', (e) => {
      if (kam || e.pointerId === this.stik.jari) return;
      kam = { id: e.pointerId, x: e.clientX, y: e.clientY };
      layar.setPointerCapture(e.pointerId);
    });
    layar.addEventListener('pointermove', (e) => {
      if (kam?.id !== e.pointerId) return;
      this.geserX += e.clientX - kam.x;
      this.geserY += e.clientY - kam.y;
      [kam.x, kam.y] = [e.clientX, e.clientY];
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) layar.addEventListener(n, (e) => kam?.id === e.pointerId && (kam = null));

    addEventListener('keydown', (e) => {
      if (e.target.matches?.('input, select, textarea')) return;
      if (e.code === 'Space' && !e.repeat && !e.target.matches?.('button')) lompat();
      this.tombol.add(e.code);
    });
    addEventListener('keyup', (e) => this.tombol.delete(e.code));
    addEventListener('blur', () => {
      this.naik = this.turun = false;
      this.tombol.clear();
    });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  baca() {
    const k = (...n) => n.some((c) => this.tombol.has(c));
    const x = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0);
    const y = (k('KeyS', 'ArrowDown') ? 1 : 0) - (k('KeyW', 'ArrowUp') ? 1 : 0);
    if (x || y) {
      const d = Math.hypot(x, y);
      [this.x, this.y] = [x / d, y / d];
    } else [this.x, this.y] = [this.stik.x, this.stik.y];
    const g = [this.geserX, this.geserY];
    this.geserX = this.geserY = 0;
    return { x: this.x, y: this.y, lari: this.sprint || k('ShiftLeft', 'ShiftRight'), naik: this.naik || k('Space'), turun: this.turun || k('KeyC', 'ControlLeft'), geser: g };
  }
}
