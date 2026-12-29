/** Isi wilayah baru: desa nelayan, gunung api, mercusuar, kapal bajak laut, kapal karam, kuil tenggelam, karang, ikan, jamur pantul, tali luncur, rak alat selam, dan mutiara. */
import * as THREE from 'three';
import { bagian, bahan, bola, gumpal, helai, kapsul, kotak, kotakHalus, satukan, tabung, waktu, warna } from './alat.js';
import { DESA, GUNUNG, JAMUR, KAPAL, KARAM, KARANG, KUIL, LAGUNA, LUNCUR, MERCUSUAR, MUTIARA, RAK_SELAM, RUMAH, TIANG_KUIL, tinggiTanah, titikLuncur } from './pulau.js';

const o = new THREE.Object3D();
const { sin, cos, PI, hypot } = Math;
/** Letakkan geometri gabungan di (x,y,z) dengan arah dan kemiringan. */
const taruh = (g, x, y, z, arah = 0, rx = 0, rz = 0) => {
  o.position.set(x, y, z);
  o.rotation.set(rx, arah, rz, 'YXZ');
  o.scale.setScalar(1);
  o.updateMatrix();
  const h = g.clone().applyMatrix4(o.matrix);
  o.rotation.order = 'XYZ';
  return h;
};

function rumah(jenis) {
  const [dinding, atap] = [[0xf3dfb4, 0xc2553a], [0xa9dbe0, 0xd98a2e], [0xf6c6b0, 0x3f8f8a]][jenis];
  const b = [
    bagian(kotakHalus(4.6, 0.22, 4.6, 0.05), 0xa87646, { p: [0, 0.75, 0] }),
    bagian(kotakHalus(3.8, 2.3, 3, 0.07), dinding, { p: [0, 1.98, -0.5] }),
    bagian(kotakHalus(1, 1.7, 0.1, 0.03), 0x7a5230, { p: [0, 1.7, 1.03] }),
    bagian(bola(0.06, 6, 5), 0xf0bb3f, { p: [0.34, 1.7, 1.1] }),
    bagian(kotak(1.3, 0.16, 0.5), 0xb98754, { p: [0, 0.5, 2.5] }),
    bagian(kotak(1.3, 0.16, 0.5), 0xb98754, { p: [0, 0.22, 2.95] }),
  ];
  for (const x of [-2, 2]) for (const z of [-2, 2]) b.push(bagian(tabung(0.13, 0.15, 2, 7), 0x7a5230, { p: [x, -0.1, z] }));
  for (const s of [-1, 1]) {
    b.push(bagian(kotakHalus(3.05, 0.18, 4.6, 0.05), atap, { p: [s * 1.25, 3.72, -0.3], r: [0, 0, -s * 0.62] }));
    b.push(bagian(kotakHalus(0.8, 0.75, 0.1, 0.03), 0x8fdcf5, { p: [s * 1.25, 2.15, 1.03] }), bagian(kotak(0.94, 0.1, 0.16), 0xffffff, { p: [s * 1.25, 1.75, 1.06] }), bagian(kotak(0.05, 0.75, 0.13), 0xffffff, { p: [s * 1.25, 2.15, 1.04] }));
    b.push(bagian(tabung(0.05, 0.05, 0.8, 6), 0xe9d7a8, { p: [s * 2.1, 1.25, 2.1] }), bagian(kotak(1.3, 0.07, 0.07), 0xe9d7a8, { p: [s * 1.5, 1.6, 2.1] }));
    // pot bunga di teras
    b.push(bagian(tabung(0.18, 0.13, 0.26, 8), 0xc2703a, { p: [s * 1.6, 1, 1.5] }), bagian(gumpal(0.24, 1, 0.4, s), s > 0 ? 0xff6f91 : 0xffc93c, { p: [s * 1.6, 1.28, 1.5] }));
  }
  // segitiga di bawah atap
  for (const z of [0.98, -1.98]) b.push(bagian(new THREE.CylinderGeometry(0.01, 2.15, 1.35, 4, 1).rotateY(PI / 4), dinding, { p: [0, 3.7, z], s: [1.15, 1, 0.03] }));
  return satukan(b);
}

function desa(d) {
  const b = RUMAH.map((r) => taruh(rumah(r.jenis), r.x, tinggiTanah(r.x, r.z), r.z, r.arah));
  const { x, y, z } = DESA;
  // sumur di alun-alun
  b.push(bagian(tabung(1.05, 1.15, 0.9, 14), 0xa9a08a, { p: [x, y + 0.45, z - 6] }), bagian(tabung(0.82, 0.82, 0.04, 14), 0x2f9fc0, { p: [x, y + 0.9, z - 6] }), bagian(new THREE.ConeGeometry(1.5, 0.8, 4).rotateY(PI / 4), 0xc2553a, { p: [x, y + 2.7, z - 6] }));
  for (const s of [-1, 1]) b.push(bagian(tabung(0.08, 0.08, 1.7, 6), 0x7a5230, { p: [x + s * 0.95, y + 1.6, z - 6] }));
  // jemuran ikan, jala, dan lampion
  for (const [px, pz, a] of [[-11, 6, 0.4], [11, 9, -0.7]]) {
    const g = [];
    for (const s of [-1, 1]) g.push(bagian(tabung(0.06, 0.08, 2, 6), 0x7a5230, { p: [s * 1.7, 1, 0] }));
    g.push(bagian(tabung(0.03, 0.03, 3.4, 5), 0xe9cf93, { p: [0, 1.9, 0], r: [0, 0, PI / 2] }));
    for (let i = 0; i < 6; i++) g.push(bagian(bola(0.13, 8, 6), [0x5fa8d8, 0xe08a5a, 0xc7d3da][i % 3], { p: [-1.3 + i * 0.52, 1.6, 0], s: [0.5, 1.7, 0.9] }));
    b.push(taruh(satukan(g), x + px, tinggiTanah(x + px, z + pz), z + pz, a));
  }
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + 0.2;
    const [px, pz] = [x + cos(a) * 15, z + sin(a) * 15];
    const h = tinggiTanah(px, pz);
    b.push(bagian(tabung(0.05, 0.07, 2.4, 6), 0x7a5230, { p: [px, h + 1.2, pz] }), bagian(bola(0.26, 10, 8), [0xff8a5c, 0xffd23f, 0x7fe0c2, 0xff9fbd][i % 4], { p: [px, h + 2.5, pz], s: [1, 1.15, 1] }));
  }
  d.jaring(satukan(b), bahan({ side: THREE.DoubleSide, musim: 'salju' }));
}

function gunung(d) {
  const y = tinggiTanah(GUNUNG.x, GUNUNG.z) + 1.9;
  const lava = new THREE.Mesh(
    new THREE.CircleGeometry(6.4, 28).rotateX(-PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { uWaktu: waktu },
      vertexShader: 'varying vec2 q; void main(){ q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 q; uniform float uWaktu; void main(){ vec2 p = q * .9; float T = uWaktu * .35;
        for (int i = 0; i < 3; i++) p += .7 * vec2(sin(p.y * 1.4 + T), cos(p.x * 1.3 - T));
        float a = pow(abs(sin(p.x) * cos(p.y)), .6); gl_FragColor = vec4(mix(vec3(1., .78, .22), vec3(.78, .13, .03), a), 1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  lava.position.set(GUNUNG.x, y, GUNUNG.z);
  d.scene.add(lava);
  const n = d.tingkat === 'rendah' ? 5 : 9;
  const asap = Array.from({ length: n }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: d.kilau, color: 0xe9e4e0, transparent: true, depthWrite: false }));
    d.scene.add(s);
    return { s, f: i / n };
  });
  d.animasi.push((t) => {
    for (const { s, f } of asap) {
      const k = (t * 0.06 + f) % 1;
      s.position.set(GUNUNG.x + k * 14 + sin(f * 40) * 2, y + 2 + k * 32, GUNUNG.z + cos(f * 30) * 2 - k * 6);
      s.scale.setScalar(7 + k * 24);
      s.material.opacity = 0.75 * Math.min(1, k * 6) * (1 - k);
    }
  });
}

function mercusuar(d) {
  const { x, y, z } = MERCUSUAR;
  const b = [bagian(tabung(3.1, 3.4, 1, 18), 0xa9a08a, { p: [0, 0.4, 0] })];
  for (let i = 0; i < 6; i++) b.push(bagian(tabung(2.25 - (i + 1) * 0.17, 2.25 - i * 0.17, 2.6, 18), i % 2 ? 0xfdf6e3 : 0xe0463a, { p: [0, 2.2 + i * 2.6, 0] }));
  b.push(bagian(tabung(2, 1.8, 0.3, 18), 0x33404a, { p: [0, 16.6, 0] }), bagian(tabung(0.95, 0.95, 1.9, 12), 0xffe9a0, { p: [0, 17.7, 0] }), bagian(new THREE.ConeGeometry(1.6, 1.4, 16), 0xe0463a, { p: [0, 19.3, 0] }), bagian(kotakHalus(1.1, 1.9, 0.2, 0.05), 0x7a5230, { p: [0, 1.8, -2.25] }));
  for (let i = 0; i < 14; i++) b.push(bagian(tabung(0.04, 0.04, 0.9, 5), 0x33404a, { p: [cos(i * 0.449) * 1.85, 17.1, sin(i * 0.449) * 1.85] }));
  d.jaring(taruh(satukan(b), x, y, z + 2), bahan({ musim: 'salju' }));
  const sinar = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 4.5, 36, 14, 1, true).rotateX(-PI / 2).translate(0, 0, 18), new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  sinar.position.set(x, y + 17.7, z + 2);
  d.scene.add(sinar);
  d.animasi.push((t) => (sinar.rotation.y = t * 0.6));
}

/** Kapal kayu besar; dipakai untuk kapal bajak laut di pantai dan kapal karam di dasar laguna. */
function kapal(tua) {
  const kayu = tua ? [0x5f6f5a, 0x4c5b4d] : [0x9b6a3b, 0x7f5733];
  const lambung = new THREE.CylinderGeometry(2.3, 1.1, 13, 14, 8, true, 0, PI);
  const p = lambung.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / 6.5;
    const k = Math.sqrt(Math.max(0.03, 1 - t * t * 0.95));
    p.setXYZ(i, p.getX(i) * k - t * t * 0.9, p.getY(i), p.getZ(i) * k);
  }
  lambung.rotateZ(-PI / 2).rotateY(-PI / 2).computeVertexNormals();
  const b = [bagian(lambung, (_x, y) => warna(Math.floor(y * 2.6) % 2 ? kayu[0] : kayu[1]), { p: [0, 2.2, 0] })];
  for (let i = 0; i < 9; i++) if (!tua || i % 4 !== 2) b.push(bagian(kotak(3.7 - Math.abs(i - 4) * 0.36, 0.12, 1.05), kayu[i % 2], { p: [0, 1.75, -4.6 + i * 1.15] }));
  b.push(bagian(kotakHalus(3, 1.6, 2.2, 0.08), kayu[0], { p: [0, 2.6, -4.6] }), bagian(kotak(3.3, 0.16, 2.5), kayu[1], { p: [0, 3.45, -4.6] }));
  for (const s of [-0.8, 0.8]) b.push(bagian(kotak(0.6, 0.5, 0.08), tua ? 0x20414a : 0xffe08a, { p: [s, 2.8, -5.72] }));
  b.push(bagian(tabung(0.14, 0.2, tua ? 3.4 : 8, 8), kayu[1], { p: [0, tua ? 3.2 : 5.6, 0.6], r: [0, 0, tua ? 0.25 : 0] }), bagian(tabung(0.08, 0.12, 3, 7), kayu[1], { p: [0, 3, 6.8], r: [1.15, 0, 0] }));
  if (tua) for (let i = 0; i < 12; i++) b.push(bagian(gumpal(0.35, 1, 0.5, i), [0xff8a7a, 0x7fd18a, 0xf2b84b][i % 3], { p: [((i * 7) % 5) * 0.8 - 1.6, 1.7 + (i % 3) * 0.3, -5 + i * 0.9], s: [1, 0.7, 1] }));
  else {
    b.push(bagian(tabung(0.08, 0.08, 4.4, 6), kayu[1], { p: [0, 8.2, 0.6], r: [0, 0, PI / 2] }));
    const layar = new THREE.PlaneGeometry(4, 3.6, 8, 6);
    const q = layar.attributes.position;
    for (let i = 0; i < q.count; i++) q.setZ(i, 0.8 * cos((q.getX(i) / 4) * PI) * cos(((q.getY(i) + 0.4) / 4) * PI));
    layar.computeVertexNormals();
    b.push(bagian(layar, (px, py) => warna(Math.floor(px + 20) % 2 ? 0xfff3d8 : 0xe0564a), { p: [0, 6.3, 0.75] }));
    b.push(bagian(kotak(0.02, 0.7, 1.1), 0x24303a, { p: [0, 9.3, 0.05] }), bagian(bola(0.17, 8, 6), 0xffffff, { p: [0.02, 9.32, 0.05], s: [0.2, 1, 1] }));
  }
  return satukan(b);
}

function reruntuhan(d) {
  const mat = bahan({ side: THREE.DoubleSide, roughness: 0.9 });
  d.jaring(taruh(kapal(false), KAPAL.x, tinggiTanah(KAPAL.x, KAPAL.z) - 0.7, KAPAL.z, KAPAL.arah, -0.04, 0.13), mat);
  // peti emas di sekitar kapal
  const b = [];
  for (const [dx, dz, a] of [[5, 2, 0.4], [6.4, -2, 1.7]]) {
    const [px, pz] = [KAPAL.x + dx, KAPAL.z + dz];
    const g = satukan([bagian(kotakHalus(1.1, 0.55, 0.7, 0.05), 0xa8672f, { p: [0, 0.28, 0] }), bagian(gumpal(0.42, 1, 0.5), 0xffd23f, { p: [0, 0.55, 0], s: [1.1, 0.5, 0.7] }), ...[-0.4, 0.4].map((x) => bagian(kotak(0.08, 0.58, 0.73), 0xf0bb3f, { p: [x, 0.28, 0] }))]);
    b.push(taruh(g, px, tinggiTanah(px, pz), pz, a));
  }
  b.push(taruh(kapal(true), KARAM.x, KARAM.y - 0.7, KARAM.z, KARAM.arah, 0.1, -0.3));
  // kuil tenggelam: tiang melingkar dan lantai bundar
  const batu = (x, y, z) => warna(0x7fa69a).lerp(warna(0xc3cfae), (sin(x * 3 + y * 2) + cos(z * 3)) * 0.2 + 0.4);
  b.push(bagian(tabung(5.2, 5.8, 0.4, 20), batu, { p: [KUIL.x, KUIL.y + 0.05, KUIL.z] }));
  for (const t of TIANG_KUIL) {
    b.push(bagian(tabung(0.42, 0.5, t.h, 10), batu, { p: [t.x, KUIL.y + t.h / 2, t.z] }), bagian(kotak(1.2, 0.3, 1.2), batu, { p: [t.x, KUIL.y + 0.1, t.z] }));
    if (t.h > 3) b.push(bagian(kotak(1.15, 0.28, 1.15), batu, { p: [t.x, KUIL.y + t.h, t.z] }));
  }
  d.jaring(satukan(b), mat);
}

function alatMain(d) {
  // rak alat selam dengan bendera merah-putih penyelam
  const b = RAK_SELAM.map((p) => {
    const g = [bagian(kotak(1.7, 0.1, 0.6), 0xa87646, { p: [0, 0.35, 0] }), bagian(kotak(1.7, 0.09, 0.09), 0x7a5230, { p: [0, 1.35, -0.2] })];
    for (const s of [-1, 1]) g.push(bagian(tabung(0.06, 0.07, 1.5, 6), 0x7a5230, { p: [s * 0.8, 0.75, -0.2] }));
    for (const x of [-0.5, 0, 0.5]) g.push(bagian(kapsul(0.13, 0.6, 4, 10), 0xffc531, { p: [x, 0.85, 0] }), bagian(tabung(0.06, 0.06, 0.12, 6), 0x55636b, { p: [x, 1.35, 0] }));
    g.push(bagian(tabung(0.04, 0.04, 3, 6), 0xe9e2cf, { p: [0.95, 1.5, -0.2] }), bagian(kotak(0.9, 0.55, 0.03), 0xe0392b, { p: [1.42, 2.7, -0.2] }), bagian(kotak(0.16, 0.7, 0.045), 0xffffff, { p: [1.42, 2.7, -0.2], r: [0, 0, 1] }));
    return taruh(satukan(g), p.x, tinggiTanah(p.x, p.z), p.z, p.z > 170 ? PI : 0);
  });
  // menara dan tali luncur
  const arah = Math.atan2(LUNCUR.ke.x - LUNCUR.dari.x, LUNCUR.ke.z - LUNCUR.dari.z);
  for (const p of Object.values(LUNCUR)) {
    const g = [];
    for (const s of [-1, 1]) g.push(bagian(tabung(0.13, 0.17, 4.2, 8), 0x7a5230, { p: [s * 1.3, 1.9, 0] }));
    g.push(bagian(tabung(0.1, 0.1, 2.9, 8), 0x7a5230, { p: [0, 3.5, 0], r: [0, 0, PI / 2] }), bagian(kotakHalus(1.5, 0.5, 0.1, 0.03), 0xffc531, { p: [0, 4.05, 0] }));
    b.push(taruh(satukan(g), p.x, p.y, p.z, arah));
  }
  const tali = new THREE.CatmullRomCurve3(
    Array.from({ length: 14 }, (_, i) => {
      const p = titikLuncur(i / 13);
      return new THREE.Vector3(p.x, p.y, p.z);
    }),
  );
  b.push(bagian(new THREE.TubeGeometry(tali, 40, 0.045, 5), 0x4a4038));
  d.jaring(satukan(b), bahan({ side: THREE.DoubleSide }));

  // jamur pantul: mengempis lalu membal ketika diinjak
  const g = satukan([
    bagian(tabung(0.26, 0.36, 0.62, 10), 0xfff1d6, { p: [0, -0.35, 0] }),
    bagian(bola(1, 18, 9), (_x, y) => warna(y < -0.02 ? 0xffe2c0 : 0xf0503f), { s: [1.05, 0.5, 1.05], p: [0, -0.42, 0] }),
    ...Array.from({ length: 7 }, (_, i) => bagian(bola(0.16, 8, 5), 0xffffff, { p: [cos(i * 1.05) * (i ? 0.62 : 0), i ? -0.06 : 0.05, sin(i * 1.05) * (i ? 0.62 : 0)], s: [1, 0.4, 1] })),
  ]);
  const m = new THREE.InstancedMesh(g, bahan({ roughness: 0.5 }), JAMUR.length);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  d.scene.add(m);
  d.animasi.push((t, dt) => {
    JAMUR.forEach((j, i) => {
      j.pantul = Math.max(0, (j.pantul ?? 0) - dt * 1.4);
      const k = 1 + sin(j.pantul * 18) * j.pantul * 0.35 + sin(t * 2 + i) * 0.02;
      o.position.set(j.x, j.y, j.z);
      o.rotation.set(0, i, 0);
      o.scale.set(j.s * (2 - k), j.s * k, j.s * (2 - k));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
}

function bawahLaut(d) {
  const f = d.k.tumbuh;
  const mat = bahan({ roughness: 0.6 });
  const bentuk = [
    // karang otak, karang cabang, karang kipas, karang tabung
    satukan([bagian(gumpal(0.8, 2, 0.4, 2), 0xf29bb4, { s: [1, 0.7, 1], p: [0, 0.3, 0] }), bagian(gumpal(0.45, 1, 0.4, 5), 0xf7b7a3, { p: [0.8, 0.15, 0.3], s: [1, 0.7, 1] })]),
    satukan(Array.from({ length: 9 }, (_, i) => bagian(tabung(0.05, 0.13, 1.1 + (i % 3) * 0.35, 6).translate(0, 0.55, 0), (_x, y) => warna(0xff7a4d).lerp(warna(0xffe08a), Math.min(1, y / 1.5)), { r: [sin(i * 0.7) * 0.6, 0, cos(i * 0.7) * 0.6] }))),
    satukan(Array.from({ length: 7 }, (_, i) => bagian(helai(1.5, 0.3, -0.5, 4, 0.1), (_x, y) => warna(0x9b5de0).lerp(warna(0xf0a6ff), Math.min(1, y)), { r: [0, 0.3 * sin(i), 0.35 + i * 0.33] }))),
    satukan([0, 1, 2, 3, 4].map((i) => bagian(new THREE.CylinderGeometry(0.17, 0.12, 0.7 + (i % 3) * 0.3, 8, 1, true).translate(0, 0.4, 0), (_x, y) => warna(0x2fb7c4).lerp(warna(0xd6fff0), Math.min(1, y)), { p: [cos(i * 1.26) * 0.25, 0, sin(i * 1.26) * 0.25], r: [sin(i) * 0.2, 0, cos(i) * 0.2] }))),
  ];
  const karangMat = bahan({ roughness: 0.6, side: THREE.DoubleSide });
  const ambil = KARANG.karang.slice(0, Math.ceil(KARANG.karang.length * Math.max(0.55, f)));
  bentuk.forEach((g, k) => d.kawanan(g, karangMat, ambil.filter((t) => t.j === k), { bayang: false, jauh: 60 }));
  const daun = satukan(Array.from({ length: 5 }, (_, i) => bagian(new THREE.PlaneGeometry(0.16, 2.6, 1, 7).translate(0, 1.3, 0), (_x, y) => warna(0x1f7a52).lerp(warna(0x8fd96a), Math.min(1, y / 2.6)), { p: [cos(i * 1.26) * 0.25, 0, sin(i * 1.26) * 0.25], r: [0, i * 1.1, 0] })));
  d.kawanan(daun, bahan({ angin: 0.13, side: THREE.DoubleSide }), KARANG.ganggang.slice(0, Math.ceil(KARANG.ganggang.length * Math.max(0.5, f))), { bayang: false, jauh: 60 });

  // kawanan ikan
  const ikan = satukan([bagian(bola(0.2, 10, 8), 0xffffff, { s: [0.45, 0.85, 1.35] }), bagian(new THREE.ConeGeometry(0.17, 0.26, 4), 0xd8d8d8, { p: [0, 0, -0.36], r: [PI / 2, 0, 0], s: [0.25, 1, 1] }), ...[-1, 1].map((s) => bagian(bola(0.032, 6, 5), 0x14212b, { p: [s * 0.08, 0.04, 0.17] })), bagian(kotak(0.02, 0.12, 0.2), 0xe6e6e6, { p: [0, 0.19, -0.03] })]);
  const per = d.tingkat === 'rendah' ? 9 : 14;
  const W = [0xff8c2e, 0xffd93b, 0x4fb2ff, 0xff6fa8, 0x7ce07a, 0xb58cff, 0xff8c2e, 0xffd93b, 0x4fb2ff];
  const gerombol = [[14, 146], [KARAM.x + 3, KARAM.z + 5], [KUIL.x, KUIL.z + 3], [66, 146], [-46, 150], [20, 176], [2, 134], [150, 152], [84, 168]].map(([x, z], i) => ({ x, z, y: tinggiTanah(x, z), r: 3.2 + (i % 3) * 1.6, v: (i % 2 ? 1 : -1) * (0.34 + (i % 4) * 0.07) }));
  const m = new THREE.InstancedMesh(ikan, mat, gerombol.length * per);
  m.frustumCulled = false;
  const w = new THREE.Color();
  for (let i = 0; i < m.count; i++) m.setColorAt(i, w.set(W[Math.floor(i / per)]).multiplyScalar(0.85 + (i % 4) * 0.08));
  d.scene.add(m);
  // penyu dan pari besar
  const sirip = (x, z, s) => bagian(helai(1, 0.24, 0.35, 4, 0.1), 0x5fae6a, { p: [x, 0, z], r: [0, x > 0 ? 0.35 * s : PI - 0.35 * s, 0] });
  const penyu = satukan([bagian(gumpal(0.75, 2, 0.12, 3), (x, y, z) => warna(sin(x * 7) * cos(z * 7) > 0 ? 0x5a7f3c : 0x7da64c), { s: [0.95, 0.42, 1.15] }), bagian(bola(0.26, 10, 8), 0x7fc47c, { p: [0, 0.05, 1.1], s: [0.85, 0.8, 1.15] }), ...[-1, 1].map((s) => bagian(bola(0.05, 6, 5), 0x14212b, { p: [s * 0.18, 0.12, 1.24] })), sirip(0.5, 0.5, -1), sirip(-0.5, 0.5, -1), sirip(0.4, -0.7, 1), sirip(-0.4, -0.7, 1)]);
  const kura = [[LAGUNA.x, LAGUNA.z, 24, 0.09, -3], [-18, 152, 15, -0.12, -3.6]].map(([x, z, r, v, y], i) => {
    const k = new THREE.Mesh(penyu, karangMat);
    d.scene.add(k);
    return { k, x, z, r, v, y, i };
  });
  // lumba-lumba melompat di laguna, terlihat dari dermaga dan perahu
  const lumba = satukan([bagian(kapsul(0.42, 1.5, 6, 12), (_x, y) => warna(y < -0.12 ? 0xe8f3f7 : 0x5b8fb5), { r: [PI / 2, 0, 0], s: [0.85, 0.95, 1] }), bagian(new THREE.ConeGeometry(0.2, 0.6, 10), 0x5b8fb5, { p: [0, -0.06, 1.4], r: [PI / 2, 0, 0] }), bagian(new THREE.ConeGeometry(0.26, 0.6, 4), 0x4a7ba0, { p: [0, 0.58, -0.1], r: [-0.5, 0, 0], s: [0.25, 1, 1] }), bagian(new THREE.ConeGeometry(0.55, 0.6, 4), 0x4a7ba0, { p: [0, 0, -1.4], r: [PI / 2, 0, 0], s: [1, 1, 0.2] }), ...[-1, 1].map((s) => bagian(bola(0.05, 6, 5), 0x14212b, { p: [s * 0.34, 0.08, 0.85] }))]);
  const lompat = [0, 1, 2].map((i) => {
    const k = new THREE.Mesh(lumba, mat);
    k.castShadow = true;
    d.scene.add(k);
    return { k, i };
  });
  d.animasi.push((t) => {
    const kam = d.kamera.position;
    const bawah = kam.y < 0;
    m.visible = bawah;
    if (bawah) {
      let i = 0;
      for (const [n, g] of gerombol.entries())
        for (let j = 0; j < per; j++, i++) {
          const a = t * g.v + j * 0.45 + sin(t * 0.5 + j) * 0.15;
          const r = g.r + sin(j * 5.1) * 1.3;
          o.position.set(g.x + cos(a) * r, Math.min(-0.7, g.y + 1.6 + ((j * 7) % 5) * 0.45 + sin(t + j) * 0.2), g.z + sin(a) * r);
          o.rotation.set(0, -a + (g.v > 0 ? 0 : PI) + sin(t * 9 + j * 2) * 0.16, 0);
          // mengecil kalau tepat di depan kamera supaya tidak menutupi layar
          o.scale.setScalar((1 + ((j + n) % 4) * 0.25) * Math.min(1, Math.max(0, o.position.distanceTo(kam) - 2) / 2.5));
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
        }
      m.instanceMatrix.needsUpdate = true;
    }
    for (const { k, x, z, r, v, y, i } of kura) {
      const a = t * v + i * 2;
      k.visible = bawah || hypot(kam.x - x, kam.z - z) < 90;
      k.position.set(x + cos(a) * r, y + sin(t * 0.4 + i) * 0.5, z + sin(a) * r);
      k.rotation.set(0, -a + (v > 0 ? 0 : PI), sin(t * 1.6) * 0.1);
    }
    for (const { k, i } of lompat) {
      const a = t * 0.13 + i * 0.09;
      const f = (t * 0.42 + i * 0.13) % 2; // separuh waktu di udara, separuh di dalam air
      const h = f < 1 ? sin(f * PI) * 2.6 - 0.7 : -1.6;
      const r = 30 + i * 2.2;
      k.position.set(LAGUNA.x - 4 + cos(a) * r * 1.35, h, LAGUNA.z - 4 + sin(a) * r);
      k.rotation.order = 'YXZ';
      k.rotation.set(f < 1 ? -cos(f * PI) * 0.85 : 0.1, Math.atan2(-sin(a) * 1.35, cos(a)), 0);
    }
  });
}

/** Camar berputar di atas pantai. */
function camar(d) {
  const g = satukan([bagian(kapsul(0.1, 0.4, 3, 7), 0xffffff, { r: [PI / 2, 0, 0] }), ...[-1, 1].map((s) => bagian(kotak(0.95, 0.03, 0.26), (x) => warna(Math.abs(x) > 0.8 ? 0x55636b : 0xf4f8fa), { p: [s * 0.5, 0.05, 0], r: [0, 0, s * 0.25] })), bagian(new THREE.ConeGeometry(0.04, 0.14, 5), 0xffa62b, { p: [0, 0, 0.36], r: [PI / 2, 0, 0] })]);
  const n = 12;
  const m = new THREE.InstancedMesh(g, bahan(), n);
  m.frustumCulled = false;
  d.scene.add(m);
  const pusat = [[8, 108], [146, 122], [-92, 206], [100, 214]];
  d.animasi.push((t) => {
    for (let i = 0; i < n; i++) {
      const [x, z] = pusat[i % 4];
      const a = t * (0.22 + (i % 3) * 0.04) + i * 1.7;
      const r = 12 + (i % 5) * 4;
      o.position.set(x + cos(a) * r, 13 + (i % 4) * 2.5 + sin(t * 0.7 + i) * 1.2, z + sin(a) * r);
      o.rotation.set(0, -a, 0.35);
      o.scale.set(1.3, 1.3 + sin(t * 7 + i) * 1.1, 1.3);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
}

/** Mutiara yang belum diambil; d.mutiara = Set nomor yang sudah ditemukan. */
function mutiara(d) {
  d.mutiara = new Set();
  const m = new THREE.InstancedMesh(bola(0.3, 14, 10), new THREE.MeshStandardMaterial({ color: 0xfff4fb, emissive: 0xff9fe0, emissiveIntensity: 0.55, roughness: 0.12, metalness: 0.3 }), MUTIARA.length);
  m.frustumCulled = false;
  d.scene.add(m);
  const kilau = MUTIARA.map((p) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: d.kilau, color: 0xffb3ea, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 }));
    s.position.set(p.x, p.y, p.z);
    d.scene.add(s);
    return s;
  });
  d.animasi.push((t) => {
    MUTIARA.forEach((p, i) => {
      const ada = !d.mutiara.has(i);
      kilau[i].visible = ada;
      kilau[i].scale.setScalar(1.7 + sin(t * 3 + i) * 0.3);
      o.position.set(p.x, p.y + sin(t * 1.8 + i) * 0.12, p.z);
      o.rotation.set(0, 0, 0);
      o.scale.setScalar(ada ? 1 : 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
}

export function tambahWilayah(d) {
  desa(d);
  gunung(d);
  mercusuar(d);
  reruntuhan(d);
  alatMain(d);
  bawahLaut(d);
  camar(d);
  mutiara(d);
}
