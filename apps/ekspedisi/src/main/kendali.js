/** Joystick, tombol, geser kamera (sentuh), dan papan ketik/tetikus untuk mencoba di komputer. */
export class Kendali {
  x = 0;
  y = 0;
  sprint = false;
  naik = false; // tombol ditahan (menyelam)
  turun = false;
  geserX = 0;
  geserY = 0;
  constructor({ stik, kepala, layar, lompat }) {
    this.tombol = new Set();
    let id = null;
    const atur = (e) => {
      const r = stik.getBoundingClientRect();
      const maks = r.width * 0.36;
      let dx = e.clientX - r.left - r.width / 2;
      let dy = e.clientY - r.top - r.height / 2;
      const d = Math.hypot(dx, dy);
      if (d > maks) [dx, dy] = [(dx / d) * maks, (dy / d) * maks];
      kepala.style.transform = `translate(${dx}px, ${dy}px)`;
      const k = Math.hypot(dx, dy) / maks;
      [this.sx, this.sy] = k < 0.14 ? [0, 0] : [dx / maks, dy / maks];
    };
    const lepas = () => {
      id = null;
      this.sx = this.sy = 0;
      kepala.style.transform = '';
    };
    stik.addEventListener('pointerdown', (e) => {
      if (id !== null) return;
      id = e.pointerId;
      stik.setPointerCapture(id);
      atur(e);
      e.preventDefault();
    });
    stik.addEventListener('pointermove', (e) => e.pointerId === id && atur(e));
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) stik.addEventListener(n, (e) => e.pointerId === id && lepas());

    let kam = null;
    layar.addEventListener('pointerdown', (e) => {
      if (kam) return;
      kam = { id: e.pointerId, x: e.clientX, y: e.clientY };
      layar.setPointerCapture(e.pointerId);
    });
    layar.addEventListener('pointermove', (e) => {
      if (kam?.id !== e.pointerId) return;
      this.geserX += e.clientX - kam.x;
      this.geserY += e.clientY - kam.y;
      [kam.x, kam.y] = [e.clientX, e.clientY];
    });
    for (const n of ['pointerup', 'pointercancel']) layar.addEventListener(n, (e) => kam?.id === e.pointerId && (kam = null));

    addEventListener('keydown', (e) => {
      if (e.target.matches?.('input, select, textarea')) return;
      if (e.code === 'Space' && !e.repeat && !e.target.matches?.('button')) lompat();
      this.tombol.add(e.code);
    });
    addEventListener('keyup', (e) => this.tombol.delete(e.code));
    addEventListener('blur', () => {
      this.naik = this.turun = false;
      this.tombol.clear();
      lepas();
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
    } else [this.x, this.y] = [this.sx ?? 0, this.sy ?? 0];
    const g = [this.geserX, this.geserY];
    this.geserX = this.geserY = 0;
    return { x: this.x, y: this.y, lari: this.sprint || k('ShiftLeft', 'ShiftRight'), naik: this.naik || k('Space'), turun: this.turun || k('KeyC', 'ControlLeft'), geser: g };
  }
}
