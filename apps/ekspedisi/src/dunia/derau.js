/** Derau halus tanpa benih: sama persis di semua HP. Dipakai semua dunia. */
const { sin, min, max, floor } = Math;
export const halus = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const campur = (a, b, t) => a + (b - a) * t;
export const acakTitik = (i, j) => {
  const s = sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - floor(s);
};
export function derau(x, z) {
  const i = floor(x);
  const j = floor(z);
  const u = x - i;
  const v = z - j;
  const a = u * u * (3 - 2 * u);
  const b = v * v * (3 - 2 * v);
  return campur(campur(acakTitik(i, j), acakTitik(i + 1, j), a), campur(acakTitik(i, j + 1), acakTitik(i + 1, j + 1), a), b);
}
