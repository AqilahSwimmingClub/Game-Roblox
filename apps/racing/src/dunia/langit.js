/** Langit tiap arena (gradasi, matahari, awan, bintang, benda langit) dan pantulannya untuk semua permukaan mengilap. */
import * as THREE from 'three';
import { DERAU, jam } from './bahan.js';

const URL_TEK = { bumi: new URL('../../../tata-surya/public/tekstur/bumi.webp', import.meta.url).href, jupiter: new URL('../../../tata-surya/public/tekstur/jupiter.webp', import.meta.url).href, saturnus: new URL('../../../tata-surya/public/tekstur/saturnus.webp', import.meta.url).href, cincin: new URL('../../../tata-surya/public/tekstur/cincin.webp', import.meta.url).href };
const pemuat = new THREE.TextureLoader();
async function gambar(n) {
  const t = await pemuat.loadAsync(URL_TEK[n]);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function kubah(a) {
  const l = a.langit;
  const c = (x) => ({ value: new THREE.Color(x) });
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { atas: c(l.atas), tengah: c(l.tengah), bawah: c(l.bawah), cahaya: c(l.cahaya), awanW: c(l.warnaAwan), awan: { value: l.awan }, bintang: { value: l.bintang ?? 0 }, bulan: { value: l.bulan ? 1 : 0 }, surya: { value: new THREE.Vector3(...l.surya).normalize() }, malam: { value: a.malam ? 1 : 0 }, jam },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 atas, tengah, bawah, cahaya, awanW, surya; uniform float awan, bintang, bulan, malam, jam; ${DERAU}
      void main() {
        vec3 a = normalize(d); float y = max(a.y, 0.);
        vec3 w = mix(bawah, tengah, smoothstep(0., .22, y)); w = mix(w, atas, smoothstep(.16, .78, y));
        float s = max(dot(a, surya), 0.);
        w += cahaya * (pow(s, 900.) * 9. + pow(s, 60.) * .35 + pow(s, 6.) * .16) * (1. - malam * .82);
        if (bulan > .5) { float m = smoothstep(.9988, .9992, s); w = mix(w, vec3(1., .95, .82) * 1.5, m) + cahaya * pow(s, 90.) * .3; }
        if (bintang > 0.) { vec2 u = vec2(atan(a.x, a.z) * 46., a.y * 62.); vec2 i = floor(u); float r = acak(i); vec2 p = vec2(acak(i + 3.), acak(i + 9.)) * .7 + .15;
          float t = smoothstep(.13, 0., length(fract(u) - p)) * step(.86, r) * (.5 + .5 * sin(jam * (1. + r * 2.) + r * 40.)) ; w += vec3(.85, .92, 1.) * t * bintang * smoothstep(.02, .25, a.y); }
        if (awan > 0. && a.y > .015) { vec2 u = a.xz / (a.y + .16) * 1.35 + jam * .006;
          float n = derau(u) * .5 + derau(u * 2.1 + 4.) * .28 + derau(u * 4.3 + 9.) * .15 + derau(u * 8.7) * .07;
          float k = smoothstep(1. - awan * .82, 1.12 - awan * .5, n + .18) * smoothstep(.015, .16, a.y);
          vec3 aw = awanW * (.72 + .38 * smoothstep(.35, .8, n)) + cahaya * pow(s, 8.) * .3; w = mix(w, aw, k * .92); }
        gl_FragColor = vec4(w, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 20), m);
  o.renderOrder = -10;
  o.frustumCulled = false;
  return o;
}

/** Benda langit raksasa di Cosmic Cup. */
export async function bendaLangit(a, surya) {
  const g = new THREE.Group();
  const jenis = a.langit.benda;
  if (!jenis) return g;
  const planet = (map, r, pos, pijar = 0.05) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), new THREE.ShaderMaterial({
      fog: false, uniforms: { map: { value: map }, s: { value: surya }, p: { value: pijar } },
      vertexShader: 'varying vec2 u; varying vec3 n; varying vec3 v; void main(){ u = uv; n = normalize(mat3(modelMatrix) * normal); vec4 q = modelMatrix * vec4(position, 1.); v = normalize(cameraPosition - q.xyz); gl_Position = projectionMatrix * viewMatrix * q; }',
      fragmentShader: `varying vec2 u; varying vec3 n; varying vec3 v; uniform sampler2D map; uniform vec3 s; uniform float p; void main(){ float t = smoothstep(-.15, .7, dot(n, s)); float tepi = pow(1. - max(dot(n, v), 0.), 3.); vec3 w = texture2D(map, u).rgb * (t * 1.35 + p) + vec3(.35, .55, 1.) * tepi * t * .7; gl_FragColor = vec4(w, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }));
    m.position.set(...pos);
    g.add(m);
    return m;
  };
  if (jenis === 'bumi') planet(await gambar('bumi'), 150, [-420, 390, -820], 0.02).rotation.set(0.3, 1.2, 0.35);
  if (jenis === 'jupiter') planet(await gambar('jupiter'), 330, [700, 330, 780], 0.12).rotation.z = 0.2;
  if (jenis === 'saturnus') {
    const [t, c] = await Promise.all([gambar('saturnus'), gambar('cincin')]);
    const p = planet(t, 210, [-560, 330, -760], 0.08);
    p.rotation.set(0.42, 0, 0.3);
    const cincin = new THREE.RingGeometry(262, 510, 128, 1);
    const q = cincin.attributes.position;
    for (let i = 0; i < q.count; i++) cincin.attributes.uv.setXY(i, (Math.hypot(q.getX(i), q.getY(i)) - 262) / 248, 0.5);
    const r = new THREE.Mesh(cincin, new THREE.MeshBasicMaterial({ map: c, transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: false }));
    r.rotation.x = Math.PI / 2;
    p.add(r);
  }
  if (jenis === 'inti') {
    // inti energi raksasa: bola berpendar dengan cincin-cincin berputar
    const inti = new THREE.Mesh(new THREE.IcosahedronGeometry(70, 5), new THREE.ShaderMaterial({
      fog: false, uniforms: { jam },
      vertexShader: 'varying vec3 n; varying vec3 v; varying vec3 p; void main(){ p = position; n = normalize(mat3(modelMatrix) * normal); vec4 q = modelMatrix * vec4(position, 1.); v = normalize(cameraPosition - q.xyz); gl_Position = projectionMatrix * viewMatrix * q; }',
      fragmentShader: `varying vec3 n; varying vec3 v; varying vec3 p; uniform float jam; ${DERAU} void main(){ float d = derau(p.xy * .09 + jam * .5) * .6 + derau(p.yz * .17 - jam * .7) * .4; float t = pow(1. - max(dot(n, v), 0.), 1.6); gl_FragColor = vec4(mix(vec3(.25, .85, 1.4), vec3(1.5, .3, 1.3), d) * (.55 + d * 1.1) + vec3(.4, .9, 1.4) * t * 1.6, 1.); }`,
    }));
    inti.position.set(20, 150, 10);
    g.add(inti);
    const ring = [0, 1, 2].map((i) => {
      const r = new THREE.Mesh(new THREE.TorusGeometry(104 + i * 22, 1.6, 8, 96), new THREE.MeshBasicMaterial({ color: ['#25f0ff', '#ff4fd8', '#ffd23c'][i], fog: false, toneMapped: false }));
      r.position.copy(inti.position);
      g.add(r);
      return r;
    });
    g.userData.gerak = (t) => ring.forEach((r, i) => r.rotation.set(t * (0.12 + i * 0.05) + i, t * 0.09 * (i % 2 ? -1 : 1), i));
  }
  return g;
}

/** Peta pantulan dari langit arena ini; di kota malam ditambah papan neon supaya aspal basah ikut berwarna. */
export function pantulan(renderer, a) {
  const s = new THREE.Scene();
  const k = kubah({ ...a, langit: { ...a.langit, bintang: 0 } });
  k.scale.setScalar(0.05);
  s.add(k);
  const l = a.langit;
  const tanah = new THREE.Mesh(new THREE.CircleGeometry(80, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(a.hemi[1]).multiplyScalar(a.malam ? 0.25 : 0.55) }));
  tanah.position.y = -5;
  s.add(tanah);
  const w = a.pantulNeon ? ['#ff2f9a', '#20d8ff', '#ffd23c', '#7a3cff', '#ff5a2a', '#2affb0'] : a.pagar === 'neon' ? [a.jalan.tepi[0], a.jalan.tepi[1]] : a.pagar === 'lampion' ? ['#ffb04a', '#ff5a2a'] : [];
  for (let i = 0; i < (w.length ? 18 : 0); i++) {
    const t = (i / 18) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.BoxGeometry(5, 3 + (i % 4) * 3, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(w[i % w.length]).multiplyScalar(a.pantulNeon ? 3.2 : 1.6) }));
    p.position.set(Math.cos(t) * 34, 4 + (i % 5) * 4, Math.sin(t) * 34);
    p.lookAt(0, p.position.y, 0);
    s.add(p);
  }
  const m = new THREE.PMREMGenerator(renderer);
  const lama = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  const t = m.fromScene(s, 0.02, 0.1, 200);
  renderer.toneMapping = lama;
  m.dispose();
  s.traverse((o) => (o.geometry?.dispose(), o.material?.dispose()));
  return { target: t, l };
}
