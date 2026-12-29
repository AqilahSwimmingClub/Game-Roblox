/** Yang bergerak di tiap planet: robot berkeliling, kapal melintas, kincir, dan drone. Hiasan saja; tidak menghalangi. */
import * as THREE from 'three';
import { bagian, kotakHalus, satukan, tabung } from '../../../ekspedisi/src/dunia/alat.js';
import { BAHAN } from './bahan.js';
import { PRA } from './bangunan.js';
import { BANTALAN, BILAH, ROBOT } from './landmark.js';
import { jam } from './alam.js';
import { BANGUNAN, HAMPA, LOKASI, PLATFORM, gerakkan, tempat, tinggi } from './tempat.js';

const { sin, cos, PI, hypot, atan2 } = Math;
const o = new THREE.Object3D();
/** Satu benda (beberapa bahan) digambar `n` kali; taruh(i) mengisi letaknya. */
function rombongan(K, isi, n) {
  const m = Object.entries(isi).map(([b, l]) => {
    const x = new THREE.InstancedMesh(satukan(l), BAHAN[b], n);
    x.frustumCulled = false;
    x.castShadow = b === 'cat';
    K.scene.add(x);
    return x;
  });
  const taruh = (i) => {
    o.updateMatrix();
    for (const x of m) x.setMatrixAt(i, o.matrix), (x.instanceMatrix.needsUpdate = true);
  };
  taruh.jumlah = (j) => m.forEach((x) => (x.count = j));
  return taruh;
}
export function hidupkan(K) {
  const { id } = K;
  // ---- robot: berjalan bolak-balik di sekitar tempat bernama dan basecamp
  const pusat = [{ x: 0, z: -2, r: 24 }, ...LOKASI[id].filter((_, i) => i !== 2 || id !== 'saturnus')];
  const robot = pusat.flatMap((p, i) => [0, 1].map((k) => {
    const a = i * 2 + k * PI;
    const [x, z] = [p.x + cos(a) * p.r * 0.72, p.z + sin(a) * p.r * 0.72];
    return { p, x, z, arah: a, y: Math.max(-6, tinggi(id, x, z)) };
  }));
  const taruhRobot = rombongan(K, ROBOT(), robot.length);
  K.animasi.push((t, dt) => {
    const kam = K.semesta.kamera.position;
    let n = 0;
    if (!K.tenang) robot.forEach((b, i) => { // hanya yang dekat; saat podium tidak ada
      if (hypot(kam.x - b.x, kam.z - b.z) < 85) {
        const diam = sin(t * 0.35 + i * 2) > 0.72;
        if (!diam) {
          const lolos = gerakkan(id, b, sin(b.arah) * 1.7 * dt, cos(b.arah) * 1.7 * dt, 0.5);
          if (!lolos || hypot(b.x - b.p.x, b.z - b.p.z) > b.p.r * 0.86) b.ke = atan2(b.p.x - b.x, b.p.z - b.z) + sin(i * 5 + t) * 0.9;
          if (b.ke !== undefined) {
            const d = atan2(sin(b.ke - b.arah), cos(b.ke - b.arah));
            b.arah += Math.max(-2.4 * dt, Math.min(2.4 * dt, d));
            if (Math.abs(d) < 0.05) b.ke = undefined;
          }
        }
        const y = tinggi(id, b.x, b.z);
        b.y = y > HAMPA ? y : b.y;
      } else return;
      o.position.set(b.x, b.y, b.z);
      o.rotation.set(0, b.arah, sin(t * 6 + i) * 0.03);
      o.scale.setScalar(1);
      taruhRobot(n++);
    });
    taruhRobot.jumlah(n);
  });
  // ---- bantalan loncat
  const bantal = tempat(id).bantal.filter((b) => !b.uap);
  const taruhBantal = rombongan(K, BANTALAN(), bantal.length);
  bantal.forEach((b, i) => {
    o.position.set(b.x, b.y, b.z);
    o.rotation.set(0, i, 0);
    o.scale.setScalar(1);
    taruhBantal(i);
  });
  // ---- suar tempat yang belum ditemukan: tiang cahaya tipis yang terlihat dari jauh
  const lokasi = tempat(id).lokasi;
  const suar = lokasi.map((l) => {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 90, 14, 1, true).translate(0, 45, 0),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { t: jam },
        vertexShader: 'varying float h; void main(){ h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'varying float h; uniform float t; void main(){ gl_FragColor = vec4(mix(vec3(.1, .42, .95), vec3(.6, .9, 1.), .5 + .5 * sin(h * 70. - t * 3.)), pow(1. - h, 1.4) * .3); \n#include <colorspace_fragment>\n }',
      }),
    );
    m.position.set(l.x, l.y, l.z);
    K.scene.add(m);
    return m;
  });
  K.animasi.push(() => {
    const temu = K.semesta.temu?.[id];
    suar.forEach((m, i) => (m.visible = !K.tenang && !temu?.has(i)));
  });
  // ---- kapal melintas di langit
  const jalur = [[190, 46, 0.055, 0], [130, 62, -0.075, 2], [235, 80, 0.045, 4]];
  const taruhKapal = rombongan(K, PRA.kapal(), jalur.length);
  K.animasi.push((t) =>
    jalur.forEach(([r, y, v, f], i) => {
      const a = t * v + f;
      o.position.set(cos(a) * r, y + sin(t * 0.3 + f) * 4, sin(a) * r * 0.85);
      o.rotation.set(0, -a + (v > 0 ? 0 : PI), 0);
      o.rotation.order = 'YXZ';
      o.rotation.z = v > 0 ? 0.25 : -0.25;
      o.scale.setScalar(1.3);
      taruhKapal(i);
      o.rotation.order = 'XYZ';
    }),
  );
  // ---- kincir di Jupiter
  const kincir = BANGUNAN[id].filter((b) => b.j === 'kincir');
  if (kincir.length) {
    const taruh = rombongan(K, { cat: BILAH() }, kincir.length);
    K.animasi.push((t) =>
      kincir.forEach((b, i) => {
        const a = Math.atan2(-b.x, 3 - b.z);
        o.position.set(b.x + sin(a) * 1.5, tinggi(id, b.x, b.z) + 13.2, b.z + cos(a) * 1.5);
        o.rotation.set(0, a, t * 1.9 + i, 'YXZ');
        o.scale.setScalar(1);
        taruh(i);
        o.rotation.order = 'XYZ';
      }),
    );
  }
  // ---- drone pembawa kotak: antarplatform di Jupiter, antartempat di planet lain
  const titik = id === 'jupiter' ? PLATFORM.slice(1, 16) : [{ x: 0, z: -8 }, ...LOKASI[id]];
  const n = 5;
  const taruhDrone = rombongan(K, {
    cat: [bagian(kotakHalus(1.1, 0.4, 1.5, 0.14), 0xeef1f4, { p: [0, 0.7, 0] }), bagian(kotakHalus(0.8, 0.8, 0.8, 0.08), 0xe8a33a, { p: [0, 0, 0] })],
    logam: [-1, 1].flatMap((a) => [-1, 1].map((b) => bagian(tabung(0.55, 0.55, 0.12, 18), 0x59636e, { p: [a * 1.05, 0.85, b * 1.05] }))),
    pijar: [-1, 1].flatMap((a) => [-1, 1].map((b) => bagian(tabung(0.42, 0.42, 0.03, 16), 0x58dcff, { p: [a * 1.05, 0.78, b * 1.05] }))),
  }, n);
  K.animasi.push((t) => {
    for (let i = 0; i < n; i++) {
      const u = t * 0.05 + i * 1.7;
      const [a, b] = [titik[Math.floor(u) % titik.length], titik[(Math.floor(u) + 1) % titik.length]];
      const f = u % 1;
      o.position.set(a.x + (b.x - a.x) * f, 0, a.z + (b.z - a.z) * f);
      const y = Math.max(0, tinggi(id, o.position.x, o.position.z));
      o.position.y = (K[`drone${i}`] = (K[`drone${i}`] ?? y) + (y - (K[`drone${i}`] ?? y)) * 0.02) + 13 + sin(t * 2 + i) * 0.4;
      o.rotation.set(0.12, atan2(b.x - a.x, b.z - a.z), 0);
      o.scale.setScalar(1);
      taruhDrone(i);
    }
  });
}
