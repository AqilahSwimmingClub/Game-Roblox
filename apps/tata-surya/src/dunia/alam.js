/** Alam tiap planet: tanah bertekstur, batu, langit, benda langit, partikel, dan pantulan cahaya. */
import * as THREE from 'three';
import { derau } from '../../../ekspedisi/src/dunia/derau.js';
import { teksturKilau } from '../../../ekspedisi/src/dunia/alat.js';
import { PETAK, jaringTanah, lebar, ruas, tinggi } from './tempat.js';

const { sin, cos, PI, sqrt } = Math;
export const jam = { value: 0 };
let kilauBersama;
export const kilau = () => {
  if (!kilauBersama) {
    kilauBersama = teksturKilau();
    kilauBersama.userData.tetap = true;
  }
  return kilauBersama;
};

/** Bahan tanah: gambar yang sama dibaca pada dua ukuran, sehingga ulangannya tidak terlihat. */
export function bahanTanah({ warna, normal, kasar = 0.9, logam = 0, kuat = 1, ukuran = 9, pantul = 0.35 }) {
  const m = new THREE.MeshStandardMaterial({ map: warna, normalMap: normal, normalScale: new THREE.Vector2(kuat, kuat), vertexColors: true, roughness: kasar, metalness: logam, envMapIntensity: pantul });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <map_fragment>', 'vec4 dekat = texture2D(map, vMapUv); vec4 jauhW = texture2D(map, vMapUv * .163 + .37); diffuseColor.rgb *= mix(dekat.rgb, jauhW.rgb, .5) * 1.04;')
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy = (mapN.xy + (texture2D(normalMap, vNormalMapUv * .163 + .37).xy * 2. - 1.) * .85) * normalScale;'));
  };
  m.customProgramCacheKey = () => 'tanah-dua-skala';
  m.userData.ukuran = ukuran;
  return m;
}
const geo = (pos, uv, warna, idx) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(warna), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};
/** Tanah yang diinjak + pegunungan di cakrawala. warna(x, z, y, landai 0..1) → [r,g,b]. */
export function tanah(K, id, mat, warna) {
  const [RUAS, LEBAR] = [ruas(id), lebar(id)];
  const t = jaringTanah(id);
  const u = mat.userData.ukuran;
  const [pos, uv, col, idx] = [[], [], [], []];
  for (let j = 0; j < RUAS; j++)
    for (let i = 0; i < RUAS; i++) {
      const [x, z, y] = [i * PETAK - LEBAR, j * PETAK - LEBAR, t[j * RUAS + i]];
      const dx = (t[j * RUAS + Math.min(RUAS - 1, i + 1)] - t[j * RUAS + Math.max(0, i - 1)]) / (2 * PETAK);
      const dz = (t[Math.min(RUAS - 1, j + 1) * RUAS + i] - t[Math.max(0, j - 1) * RUAS + i]) / (2 * PETAK);
      pos.push(x, y, z);
      uv.push(x / u, z / u);
      col.push(...warna(x, z, y, 1 / sqrt(1 + dx * dx + dz * dz)));
      if (i < RUAS - 1 && j < RUAS - 1) {
        const a = j * RUAS + i;
        idx.push(a, a + RUAS, a + 1, a + 1, a + RUAS, a + RUAS + 1);
      }
    }
  /*
   * Dipotong per petak ±75 m: yang di belakang kamera tidak digambar, dan yang jauh digambar lebih kasar (2 lalu 4 kali).
   * Normal dihitung utuh dulu agar sambungannya mulus; tepi tiap petak diberi rok ke bawah supaya beda kekasaran tidak bercelah.
   */
  const utuh = geo(pos, uv, col, idx);
  const n = Math.ceil((RUAS - 1) / Math.round((LEBAR * 2) / 75));
  const petak = [];
  for (let bj = 0; bj < RUAS - 1; bj += n)
    for (let bi = 0; bi < RUAS - 1; bi += n) {
      const [li, lj] = [Math.min(n, RUAS - 1 - bi) + 1, Math.min(n, RUAS - 1 - bj) + 1];
      const tepi = [...Array(li).keys()].flatMap((i) => [i, (lj - 1) * li + i]).concat([...Array(lj).keys()].flatMap((j) => [j * li, j * li + li - 1]));
      const rok = new Map(tepi.map((k) => [k, 0]));
      [...rok.keys()].forEach((k, i) => rok.set(k, li * lj + i));
      const g = new THREE.BufferGeometry();
      for (const [nama, a] of Object.entries(utuh.attributes)) {
        const k = a.itemSize;
        const x = new Float32Array((li * lj + rok.size) * k);
        for (let j = 0; j < lj; j++) x.set(a.array.subarray(((bj + j) * RUAS + bi) * k, ((bj + j) * RUAS + bi + li) * k), j * li * k);
        for (const [dari, ke] of rok) {
          x.copyWithin(ke * k, dari * k, (dari + 1) * k);
          if (nama === 'position') x[ke * k + 1] -= 3;
        }
        g.setAttribute(nama, new THREE.BufferAttribute(x, k));
      }
      const rapat = (l, s) => [...Array(Math.ceil((l - 1) / s)).keys()].map((i) => i * s).concat(l - 1);
      const indeks = [1, 2, 4].map((s) => {
        const [I, J] = [rapat(li, s), rapat(lj, s)];
        const ix = [];
        for (let b = 0; b < J.length - 1; b++)
          for (let a = 0; a < I.length - 1; a++) {
            const [p, q, r, w] = [J[b] * li + I[a], J[b] * li + I[a + 1], J[b + 1] * li + I[a], J[b + 1] * li + I[a + 1]];
            ix.push(p, r, q, q, r, w);
          }
        const dinding = (p, q) => ix.push(p, q, rok.get(p), q, rok.get(q), rok.get(p), p, rok.get(p), q, q, rok.get(p), rok.get(q));
        for (let a = 0; a < I.length - 1; a++) dinding(I[a], I[a + 1]), dinding((lj - 1) * li + I[a], (lj - 1) * li + I[a + 1]);
        for (let b = 0; b < J.length - 1; b++) dinding(J[b] * li, J[b + 1] * li), dinding(J[b] * li + li - 1, J[b + 1] * li + li - 1);
        return new THREE.BufferAttribute(new Uint16Array(ix), 1);
      });
      g.setIndex(indeks[0]);
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      K.scene.add(m);
      petak.push({ g, indeks, x: (bi + li / 2) * PETAK - LEBAR, z: (bj + lj / 2) * PETAK - LEBAR });
    }
  utuh.dispose();
  const dekat = 75 + K.k.rinci * 60;
  K.animasi.push(() => {
    const c = K.semesta.kamera.position;
    for (const p of petak) {
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      const ix = p.indeks[d < dekat ? 0 : d < dekat * 2.1 ? 1 : 2];
      if (p.g.index !== ix) p.g.setIndex(ix);
    }
  });
  // cakrawala: gelang kasar yang menyambung di bawah tepi jaring
  const [p2, u2, c2, i2] = [[], [], [], []];
  const A = 120;
  const R = [-10, 2, 18, 40, 70, 108, 155, 212, 282, 365, 470].map((d) => LEBAR + d);
  R.forEach((r, j) => {
    for (let i = 0; i <= A; i++) {
      const a = (i / A) * PI * 2;
      const [x, z] = [cos(a) * r, sin(a) * r];
      const y = tinggi(id, x, z) - (r < LEBAR * 1.42 ? 1.4 : 0);
      p2.push(x, y, z);
      u2.push(x / u, z / u);
      c2.push(...warna(x, z, y, 0.86));
      if (j < R.length - 1 && i < A) {
        const k = j * (A + 1) + i;
        i2.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1);
      }
    }
  });
  K.scene.add(new THREE.Mesh(geo(p2, u2, c2, i2), mat));
}
const batuan = (detail, benih, lonjong) => {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // pahatan bersudut: sebagian sisi dipangkas rata
    let f = 0.86 + (derau(v.x * 1.6 + benih * 9 + 30, v.z * 1.6 + v.y * 1.3 + 30) - 0.5) * 0.75;
    for (let k = 0; k < 5; k++) {
      const a = benih * 2.1 + k * 1.31;
      const d = v.x * cos(a) * 0.8 + v.y * sin(a * 1.7) * 0.6 + v.z * sin(a) * 0.8;
      if (d * f > 0.62) f = 0.62 / d;
    }
    p.setXYZ(i, v.x * f, v.y * f * lonjong, v.z * f);
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3));
  return g;
};
/** Semua batu: tiga bentuk × besar/kecil, digambar sekaligus; hanya yang cukup dekat untuk terlihat. */
export function batu(K, daftar, mat, warna, { lonjong = 0.8, bentukBesar } = {}) {
  const o = new THREE.Object3D();
  const w = new THREE.Color();
  for (const besar of [false, true])
    for (let j = 0; j < 3; j++) {
      const isi = daftar.filter((b, i) => b.j === j && b.s > 0.55 === besar && (besar || i % 10 < K.k.rinci * 10));
      if (!isi.length) continue;
      const kristal = besar && bentukBesar;
      const m = new THREE.InstancedMesh(kristal ? bentukBesar.geo(j) : batuan(besar && K.k.rinci > 0.5 ? 2 : 1, j + 1, lonjong), kristal ? bentukBesar.mat : mat, isi.length);
      const matriks = [];
      const rona = [];
      isi.forEach((b) => {
        o.position.set(b.x, b.y + b.s * (kristal ? -0.1 : 0.12), b.z);
        o.rotation.set(kristal ? 0 : b.b, b.a, kristal ? (b.w - 0.5) * 0.3 : b.b * 0.6);
        o.scale.setScalar(b.s * (kristal ? 1.15 : 1.25));
        o.updateMatrix();
        matriks.push(o.matrix.clone());
        rona.push(w.setRGB(...warna(b)).clone());
      });
      m.setColorAt(0, rona[0]);
      m.castShadow = besar || K.k.bayangan > 1500;
      m.receiveShadow = true;
      m.frustumCulled = false;
      const jauh = (besar ? 230 : 85) * (0.6 + K.k.rinci * 0.4);
      let [px, pz] = [1e9, 0];
      K.animasi.push(() => {
        const c = K.semesta.kamera.position;
        if (Math.hypot(c.x - px, c.z - pz) < 8) return;
        [px, pz] = [c.x, c.z];
        let n = 0;
        isi.forEach((b, i) => {
          if (Math.hypot(b.x - px, b.z - pz) > jauh * (0.7 + Math.min(1.6, b.s * 0.5))) return;
          m.setMatrixAt(n, matriks[i]);
          m.setColorAt(n++, rona[i]);
        });
        m.count = n;
        m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
      });
      K.scene.add(m);
    }
}

/** Kubah langit beratmosfer: puncak → cakrawala, dengan cahaya di sekitar matahari. */
export function langit(K, { puncak, cakrawala, bawah, halo, surya, kuatHalo = 0.8, pita = 0, awan = null }) {
  const badai = { value: 0 };
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(700, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { a: { value: new THREE.Color(puncak) }, b: { value: new THREE.Color(cakrawala) }, c: { value: new THREE.Color(bawah) }, h: { value: new THREE.Color(halo) }, s: { value: surya }, k: { value: kuatHalo }, p: { value: pita }, peta: { value: awan }, t: jam, badai },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 a, b, c, h, s; uniform float k, p, t, badai; uniform sampler2D peta;
        void main(){
          vec3 n = normalize(d);
          vec3 w = n.y > 0. ? mix(b, a, pow(clamp(n.y, 0., 1.), .55)) : mix(b, c, clamp(-n.y * 3., 0., 1.));
          if (p > 0. && n.y > -.05) {
            vec2 u = n.xz / (n.y + .22) * .16;
            float g = texture2D(peta, vec2(u.x * .35 + t * .0016, u.y)).b * .6 + texture2D(peta, u * 1.7 - t * .001).g * .4;
            w = mix(w, b * 1.12, smoothstep(.42, .78, g) * p * smoothstep(-.05, .2, n.y));
          }
          float q = max(0., dot(n, s));
          w += h * (pow(q, 7.) * .28 + pow(q, 90.) * .75 + pow(q, 1400.) * 3.) * k;
          w = mix(w, b * .82, badai * smoothstep(1.1, .1, n.y)); // badai debu menutup langit
          gl_FragColor = vec4(w, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -10;
  K.langit.add(m);
  return badai;
}
/** Matahari menyilaukan untuk langit tanpa udara. */
export function surya(K, arah, warna, ukuran = 90) {
  for (const [s, o] of [[1, 1], [3.4, 0.4], [7, 0.12]]) {
    const x = new THREE.Sprite(new THREE.SpriteMaterial({ map: kilau(), color: warna, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    x.position.copy(arah).multiplyScalar(640);
    x.scale.setScalar(ukuran * s);
    K.langit.add(x);
  }
}
/** Bola planet di langit, diterangi matahari, dengan tepi atmosfer bercahaya. */
export function bola(K, { r, jarak, arah, peta, atmosfer, miring = [0, 0, 0], putar = 0, surya: s, redup = 0.02, terang = 1.15 }) {
  const g = new THREE.Group();
  g.position.copy(arah).normalize().multiplyScalar(jarak);
  const isi = new THREE.Mesh(
    new THREE.SphereGeometry(r, 64, 40),
    new THREE.ShaderMaterial({
      fog: false,
      uniforms: { peta: { value: peta }, s: { value: s }, redup: { value: redup }, terang: { value: terang }, w: { value: new THREE.Color(atmosfer ?? 0x000000) } },
      vertexShader: 'varying vec2 u; varying vec3 n, v; void main(){ u = uv; vec4 p = modelMatrix * vec4(position, 1.); n = normalize(mat3(modelMatrix) * normal); v = normalize(cameraPosition - p.xyz); gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `varying vec2 u; varying vec3 n, v; uniform sampler2D peta; uniform vec3 s, w; uniform float redup, terang;
        void main(){
          vec3 N = normalize(n);
          float c = smoothstep(-.12, .55, dot(N, s));
          float tepi = pow(1. - max(0., dot(N, normalize(v))), 2.6);
          vec3 x = texture2D(peta, u).rgb * (redup + c * terang) + w * tepi * (c * .9 + .03);
          gl_FragColor = vec4(x, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  isi.rotation.set(...miring);
  isi.rotateY(putar);
  g.add(isi);
  if (atmosfer) {
    const a = new THREE.Mesh(
      new THREE.SphereGeometry(r * 1.05, 48, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
        uniforms: { s: { value: s }, w: { value: new THREE.Color(atmosfer) } },
        vertexShader: 'varying vec3 n, v; void main(){ vec4 p = modelMatrix * vec4(position, 1.); n = normalize(mat3(modelMatrix) * normal); v = normalize(cameraPosition - p.xyz); gl_Position = projectionMatrix * viewMatrix * p; }',
        fragmentShader: 'varying vec3 n, v; uniform vec3 s, w; void main(){ float t = pow(clamp(-dot(normalize(n), normalize(v)) * 2.6, 0., 1.), 2.); gl_FragColor = vec4(w * t * smoothstep(-.25, .5, dot(normalize(n), s)) * .9, 1.); }',
      }),
    );
    g.add(a);
  }
  K.langit.add(g);
  K.animasi.push((_, dt) => isi.rotateY(dt * 0.004));
  return { grup: g, isi };
}

/** Butiran di udara yang selalu mengelilingi pemain (debu Mars, kristal es, uap): seluruhnya dihitung kartu grafis. */
export function butiran(K, { n, warna, ukuran, angin = [0, 0, 0], kelip = 0, kotak = 44, tebal = 0.8, tinggi: t = 16 }) {
  n = Math.round(n * K.k.partikel);
  const p = new Float32Array(n * 3);
  for (let i = 0; i < p.length; i++) p[i] = Math.random();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: kelip ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false,
      uniforms: { t: jam, peta: { value: kilau() }, w: { value: new THREE.Color(warna) }, a: { value: new THREE.Vector3(...angin) }, u: { value: ukuran }, k: { value: new THREE.Vector3(kotak, t, kotak) }, kelip: { value: kelip }, tebal: { value: tebal }, h: { value: 700 } },
      vertexShader: `uniform float t, u, h, kelip; uniform vec3 a, k; varying float o;
        void main(){
          vec3 q = position * k * 2. + a * t + vec3(sin(t * .7 + position.y * 40.), sin(t * .5 + position.x * 50.), cos(t * .6 + position.z * 40.)) * .35;
          vec3 w = mod(q - cameraPosition, k * 2.) - k;
          vec4 v = viewMatrix * vec4(cameraPosition + w, 1.);
          o = smoothstep(1., .55, length(w / k)) * (kelip > 0. ? pow(abs(sin(t * (1. + position.x * 2.) + position.z * 60.)), kelip) : 1.) * smoothstep(.6, 2.5, -v.z);
          gl_PointSize = min(46., u * h * (.5 + position.x) / -v.z);
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: 'uniform sampler2D peta; uniform vec3 w; uniform float tebal; varying float o; void main(){ gl_FragColor = vec4(w, texture2D(peta, gl_PointCoord).r * o * tebal); }',
    }),
  );
  m.frustumCulled = false;
  K.scene.add(m);
}
/** Bintang jatuh sesekali. */
export function bintangJatuh(K) {
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)).setAttribute('color', new THREE.BufferAttribute(new Float32Array([1, 1, 1, 0, 0, 0]), 3));
  const m = new THREE.Line(g, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, fog: false, depthWrite: false }));
  m.frustumCulled = false;
  K.langit.add(m);
  let mulai = 3;
  let dari = new THREE.Vector3();
  let arah = new THREE.Vector3();
  K.animasi.push((t) => {
    const u = (t - mulai) / 0.9;
    m.visible = u > 0 && u < 1;
    if (u >= 1 || !dari.lengthSq()) {
      mulai = t + 3 + Math.random() * 7;
      const a = Math.random() * PI * 2;
      dari.set(cos(a) * 420, 190 + Math.random() * 230, sin(a) * 420);
      arah.set(-sin(a) * 260, -110, cos(a) * 260).multiplyScalar(Math.random() < 0.5 ? 1 : -1).setY(-110);
    }
    if (!m.visible) return;
    const p = g.attributes.position;
    p.setXYZ(0, dari.x + arah.x * u, dari.y + arah.y * u, dari.z + arah.z * u);
    const e = Math.max(0, u - 0.22);
    p.setXYZ(1, dari.x + arah.x * e, dari.y + arah.y * e, dari.z + arah.z * e);
    p.needsUpdate = true;
  });
}
/** Pantulan lingkungan untuk logam dan kaca: langit, tanah, dan matahari planet itu. */
export function pantulan(renderer, { atas, tengah, bawah, surya: s, warnaSurya, kuat = 14 }) {
  const scene = new THREE.Scene();
  const g = new THREE.SphereGeometry(10, 24, 16);
  const p = g.attributes.position;
  const c = new Float32Array(p.count * 3);
  const [A, B, C, w] = [new THREE.Color(atas), new THREE.Color(tengah), new THREE.Color(bawah), new THREE.Color()];
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 10;
    w.copy(B).lerp(y > 0 ? A : C, Math.min(1, Math.abs(y) * (y > 0 ? 1.6 : 4))).toArray(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const l = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(warnaSurya).multiplyScalar(kuat) }));
  l.position.copy(s).multiplyScalar(8);
  scene.add(l);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene, 0.03);
  pm.dispose();
  scene.traverse((o) => (o.geometry?.dispose(), o.material?.dispose()));
  return rt;
}
export const arah = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
