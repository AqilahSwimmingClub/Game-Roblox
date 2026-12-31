/**
 * Tampilan ala film untuk game offline: papan dan jendela yang menyala menyebar cahayanya, sorot cahaya menembus udara,
 * jalan basah memantulkan dunia, lalu warnanya disetel seperti film.
 * Tingkat 2 = lengkap dengan pantulan cermin; 1 = pantulan dari gambar bingkai sebelumnya (hampir gratis); 0 = digambar langsung ke layar.
 */
import * as THREE from 'three';
import { DERAU, jam } from '../../../racing/src/dunia/bahan.js';

const V = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const lulus = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: `varying vec2 u; ${frag}`, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
const segitiga = new THREE.BufferGeometry();
segitiga.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
segitiga.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));

/** Setelan bawaan; tiap dunia menimpa sebagian. gelap/terang = warna di bagian gelap dan terang. sumber = titik cahaya di layar bila tidak mengikuti matahari. */
export const FILM = { bloom: 0.7, ambang: 1, sinar: 0.6, warnaSinar: '#ffc878', gelap: '#0a1626', terang: '#fff1da', jenuh: 1.08, kontras: 1.06, vinyet: 0.34, batang: 0, sumber: null };
const sasaran = (tipe, o = {}) => new THREE.WebGLRenderTarget(2, 2, { type: tipe, depthBuffer: false, generateMipmaps: false, ...o });

export class Sinema {
  constructor(r, tingkat) {
    this.r = r;
    const bisa = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float');
    this.tingkat = bisa ? tingkat : 0;
    const H = THREE.HalfFloatType;
    this.utama = sasaran(H, { depthBuffer: true, samples: tingkat === 2 ? 4 : 0 });
    [this.kecil, this.a, this.a2, this.b, this.b2, this.s] = Array.from({ length: 6 }, () => sasaran(H));
    this.cermin = sasaran(H, { depthBuffer: true });
    const t = (v = null) => ({ value: v });
    this.mKecil = lulus('uniform sampler2D g; uniform vec2 p; void main(){ vec3 c = texture2D(g, u + p * vec2(-1., -1.)).rgb + texture2D(g, u + p * vec2(1., -1.)).rgb + texture2D(g, u + p * vec2(-1., 1.)).rgb + texture2D(g, u + p).rgb; gl_FragColor = vec4(min(c * .25, vec3(24.)), 1.); }', { g: t(), p: t(new THREE.Vector2()) });
    this.mKabur = lulus(`uniform sampler2D g; uniform vec2 p; uniform float ambang; vec3 q(vec2 x){ vec3 c = texture2D(g, x).rgb; float l = max(c.r, max(c.g, c.b)); return ambang > 0. ? c * smoothstep(ambang * .75, ambang * 1.7, l) : c; }
      void main(){ vec3 c = q(u) * .227 + (q(u + p * 1.385) + q(u - p * 1.385)) * .316 + (q(u + p * 3.23) + q(u - p * 3.23)) * .0703; gl_FragColor = vec4(c, 1.); }`, { g: t(), p: t(new THREE.Vector2()), ambang: t(0) });
    this.mSinar = lulus(`uniform sampler2D g; uniform vec2 s; uniform float ambang; ${DERAU} void main(){ vec2 d = (s - u) / 14. * .92; vec2 x = u + d * acak(gl_FragCoord.xy); vec3 c = vec3(0.); float w = 1.;
      for (int i = 0; i < 14; i++) { vec3 q = texture2D(g, clamp(x, .002, .998)).rgb; float l = max(q.r, max(q.g, q.b)); c += min(q, vec3(6.)) * smoothstep(ambang * .6, ambang * 1.6, l) * w; w *= .93; x += d; } gl_FragColor = vec4(c / 9., 1.); }`, { g: t(), s: t(new THREE.Vector2()), ambang: t(1) });
    this.mAkhir = lulus(`uniform sampler2D g, a, b, r; uniform float bloom, sinar, pajanan, jenuh, kontras, vinyet, batang, jam, nisbah; uniform vec2 s; uniform vec3 warnaSinar, gelap, terang; ${DERAU}
      vec3 aces(vec3 v){ v = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * (v * pajanan / .6); v = (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .432951) + .238081);
        return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * v, 0., 1.); }
      void main(){
        vec3 c = texture2D(g, u).rgb + (texture2D(a, u).rgb * .55 + texture2D(b, u).rgb * .75) * bloom;
        c += texture2D(r, u).rgb * sinar * warnaSinar;
        if (batang > 0.) { vec2 d = (u - s) * vec2(nisbah, 1.); float t = atan(d.x, -d.y); float n = derau(vec2(t * 9. + jam * .05, jam * .04)) * .6 + derau(vec2(t * 23. - jam * .07, 3.)) * .4; c += warnaSinar * batang * smoothstep(.42, .85, n) * exp(-length(d) * 1.1); }
        c = aces(c);
        c = pow(c, vec3(1. / 2.2));
        float l = dot(c, vec3(.299, .587, .114));
        c = mix(vec3(l), c, jenuh);
        c = mix(c, c * c * (3. - 2. * c), (kontras - 1.) * 3.);
        c += gelap * (1. - smoothstep(0., .45, l)) * .55; c *= mix(vec3(1.), terang * 1.04, smoothstep(.35, 1., l));
        vec2 q = u - .5; c *= 1. - vinyet * smoothstep(.12, .62, dot(q, q) * 1.35);
        gl_FragColor = vec4(c + (acak(gl_FragCoord.xy + fract(jam) * 7.) - .5) / 170., 1.); }`,
    { g: t(), a: t(), b: t(), r: t(), bloom: t(0), sinar: t(0), pajanan: t(1), jenuh: t(1), kontras: t(1), vinyet: t(0), batang: t(0), jam, nisbah: t(1), s: t(new THREE.Vector2()), warnaSinar: t(new THREE.Color()), gelap: t(new THREE.Color()), terang: t(new THREE.Color()) });
    this.lembar = new THREE.Mesh(segitiga, this.mAkhir);
    this.lembar.frustumCulled = false;
    this.layar = new THREE.Scene().add(this.lembar);
    this.mata = new THREE.Camera();
    this.film = { ...FILM };
    this.cam2 = new THREE.PerspectiveCamera();
    this.basah = [];
    this.uBasah = { cermin: t(), layar: t(), lengkap: t(0), kuat: t(1), matCermin: t(new THREE.Matrix4()), jam, hujan: t(0), kabut: t(new THREE.Color()), dekat: t(1), jauh: t(2), langit: t(new THREE.Color()) };
  }
  setel(f = {}, k = 1) {
    const F = { ...FILM, ...f };
    this.film.ambang = F.ambang;
    this.film.sumber = F.sumber;
    const u = this.mAkhir.uniforms;
    for (const n of ['bloom', 'sinar', 'jenuh', 'kontras', 'vinyet', 'batang']) u[n].value += (F[n] - u[n].value) * k;
    this.w ??= new THREE.Color();
    // warna tepi film dipakai apa adanya di ruang tampilan
    for (const n of ['warnaSinar', 'gelap', 'terang']) u[n].value.lerp(this.w.set(F[n]).convertLinearToSRGB(), k);
  }
  ukur(l, t, dpr) {
    const [w, h] = [Math.max(2, Math.floor(l * dpr)), Math.max(2, Math.floor(t * dpr))];
    const s = (o, k) => o.setSize(Math.max(2, w >> k), Math.max(2, h >> k));
    if (this.tingkat) s(this.utama, 0), s(this.kecil, 2), s(this.a, 3), s(this.a2, 3), s(this.b, 4), s(this.b2, 4), s(this.s, 3);
    if (this.tingkat === 2) s(this.cermin, 1);
    this.mAkhir.uniforms.nisbah.value = w / h;
  }
  /** Lapisan basah di atas tanah: genangan memantulkan yang ada di atasnya. */
  lapisanBasah(l, p, { kuat = 1, genang = 0.5, skala = 0.35, geo = null } = {}) {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      uniforms: { ...this.uBasah, kuatku: { value: kuat }, genang: { value: genang }, skala: { value: skala } },
      vertexShader: 'varying vec3 w; varying vec2 t; uniform mat4 matCermin; varying vec4 c; void main(){ vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; t = uv; c = matCermin * q; gl_Position = projectionMatrix * viewMatrix * q; }',
      fragmentShader: `varying vec3 w; varying vec2 t; varying vec4 c; uniform sampler2D cermin, layar; uniform float lengkap, kuat, kuatku, genang, skala, jam, hujan, dekat, jauh; uniform vec3 kabut, langit; uniform mat4 projectionMatrix; ${DERAU}
        vec3 dariLayar(vec3 q){ vec4 p = projectionMatrix * viewMatrix * vec4(q, 1.); vec2 x = p.xy / max(p.w, .01) * .5 + .5; vec2 tepi = smoothstep(vec2(0.), vec2(.12), x) * smoothstep(vec2(0.), vec2(.12), 1. - x); float ada = tepi.x * tepi.y * step(0., p.w); return mix(langit, texture2D(layar, clamp(x, .01, .99)).rgb, ada); }
        void main(){
          vec3 v = w - cameraPosition; float d = length(v); v /= d;
          float n = derau(w.xz * skala) * .62 + derau(w.xz * skala * 2.7 + 5.) * .38;
          float air = smoothstep(1. - genang - .22, 1. - genang + .16, n);
          vec2 riak = (vec2(derau(w.xz * 3.1 + jam * .9), derau(w.zx * 3.1 - jam * .8)) - .5) * mix(.09, .022 + hujan * .03, air);
          if (hujan > 0.) { vec2 i = floor(w.xz * 1.7); vec2 f = fract(w.xz * 1.7) - .5; float a = acak(i); float s = fract(jam * 1.3 + a); float r = length(f - (vec2(a, acak(i + 7.)) - .5) * .5); riak += normalize(f + .001) * sin((r - s * .45) * 46.) * smoothstep(.07, 0., abs(r - s * .45)) * (1. - s) * .02 * hujan; }
          float f = pow(1. - clamp(-v.y, 0., 1.), 3.4);
          vec3 p;
          if (lengkap > .5) { vec2 x = c.xy / c.w + riak * vec2(.22, .6); vec2 s = vec2(.0012, mix(.02, .004, air)); s *= .7 + .6 * acak(gl_FragCoord.xy); p = texture2D(cermin, x).rgb * .28 + (texture2D(cermin, x + s).rgb + texture2D(cermin, x - s).rgb) * .22 + (texture2D(cermin, x + s * 2.4).rgb + texture2D(cermin, x - s * 2.4).rgb) * .14; }
          else { vec3 r = normalize(vec3(v.x + riak.x * .6, -v.y, v.z + riak.y * .6)); p = dariLayar(w + r * 7.) * .45 + dariLayar(w + r * 22.) * .55; }
          float k = kuat * kuatku * smoothstep(0., .1, t.x) * smoothstep(0., .1, 1. - t.x) * (1. - smoothstep(dekat, jauh, d) * .85);
          float b = mix(.14 + .4 * f, .34 + .66 * f, air) * k;
          gl_FragColor = vec4(min(p, vec3(5.)) * b, clamp(mix(.3, .62, air) * k, 0., 1.));
        }`,
    });
    const o = new THREE.Mesh(geo ?? new THREE.PlaneGeometry(l, p).rotateX(-Math.PI / 2), m);
    o.renderOrder = 0.5;
    if (!geo) o.position.y = 0.035;
    o.visible = this.tingkat > 0;
    this.basah.push(o);
    return o;
  }
  #cermin(scene, kamera, sembunyi) {
    const [c, r] = [this.cam2, this.r];
    const [p, t, u] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    p.setFromMatrixPosition(kamera.matrixWorld);
    kamera.getWorldDirection(t);
    u.set(0, 1, 0).applyQuaternion(kamera.quaternion);
    c.position.set(p.x, -p.y, p.z);
    c.up.set(-u.x, u.y, -u.z).normalize();
    c.lookAt(p.x + t.x, -(p.y + t.y), p.z + t.z);
    c.far = kamera.far;
    c.updateMatrixWorld();
    c.projectionMatrix.copy(kamera.projectionMatrix);
    // yang di bawah permukaan tanah dipotong dari pantulan
    const bid = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.05).applyMatrix4(c.matrixWorldInverse);
    const k = new THREE.Vector4(bid.normal.x, bid.normal.y, bid.normal.z, bid.constant);
    const e = c.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(k.x) + e[8]) / e[0], (Math.sign(k.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    k.multiplyScalar(2 / k.dot(q));
    (e[2] = k.x), (e[6] = k.y), (e[10] = k.z + 1), (e[14] = k.w);
    this.uBasah.matCermin.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const tampak = sembunyi.map((o) => o.visible);
    sembunyi.forEach((o) => (o.visible = false));
    const b = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this.cermin);
    r.render(scene, c);
    r.shadowMap.autoUpdate = b;
    sembunyi.forEach((o, i) => (o.visible = tampak[i]));
  }
  #lewat(m, ke) {
    this.lembar.material = m;
    this.r.setRenderTarget(ke);
    this.r.render(this.layar, this.mata);
  }
  gambar(scene, kamera, arah, sembunyi = []) {
    const r = this.r;
    const pakaiBasah = this.basah.some((o) => o.parent && o.userData.nyala !== false) && this.uBasah.kuat.value > 0.02;
    for (const o of this.basah) o.visible = this.tingkat > 0 && pakaiBasah && o.userData.nyala !== false;
    if (!this.tingkat) return r.setRenderTarget(null), r.render(scene, kamera);
    const B = this.uBasah;
    if (scene.fog) B.kabut.value.copy(scene.fog.color), (B.dekat.value = scene.fog.near), (B.jauh.value = scene.fog.far), B.langit.value.copy(scene.fog.color).multiplyScalar(0.7);
    B.lengkap.value = this.tingkat === 2 ? 1 : 0;
    B.layar.value = this.kecil.texture;
    B.cermin.value = this.cermin.texture;
    kamera.updateMatrixWorld();
    if (this.tingkat === 2 && pakaiBasah) this.#cermin(scene, kamera, [...this.basah, ...sembunyi]);
    r.setRenderTarget(this.utama);
    r.render(scene, kamera);
    const [K, S, A] = [this.mKabur.uniforms, this.mSinar.uniforms, this.mAkhir.uniforms];
    this.mKecil.uniforms.g.value = this.utama.texture;
    this.mKecil.uniforms.p.value.set(1 / this.utama.width, 1 / this.utama.height);
    this.#lewat(this.mKecil, this.kecil);
    const kabur = (dari, ke, antara, ambang) => {
      K.g.value = dari.texture;
      K.ambang.value = ambang;
      K.p.value.set(1 / ke.width, 0);
      this.#lewat(this.mKabur, antara);
      K.g.value = antara.texture;
      K.ambang.value = 0;
      K.p.value.set(0, 1 / ke.height);
      this.#lewat(this.mKabur, ke);
    };
    kabur(this.kecil, this.a, this.a2, this.film.ambang);
    kabur(this.a, this.b, this.b2, 0);
    // letak sumber cahaya di layar; di belakang kamera sorotnya padam
    const v = (this.v ??= new THREE.Vector3()).copy(arah).multiplyScalar(500).add(kamera.position).project(kamera);
    const depan = v.z < 1 ? 1 : 0;
    if (this.film.sumber) A.s.value.set(...this.film.sumber);
    else A.s.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
    S.s.value.copy(A.s.value);
    S.g.value = this.kecil.texture;
    S.ambang.value = this.film.ambang;
    const kuat = A.sinar.value;
    if (this.film.sumber || !depan) A.sinar.value = 0;
    if (A.sinar.value > 0.01) this.#lewat(this.mSinar, this.s);
    Object.assign(A.g, { value: this.utama.texture });
    A.a.value = this.a.texture;
    A.b.value = this.b.texture;
    A.r.value = this.s.texture;
    A.pajanan.value = r.toneMappingExposure;
    this.#lewat(this.mAkhir, null);
    A.sinar.value = kuat;
  }
  buang() {
    for (const o of [this.utama, this.kecil, this.a, this.a2, this.b, this.b2, this.s, this.cermin]) o.dispose();
    for (const m of [this.mKecil, this.mKabur, this.mSinar, this.mAkhir, ...this.basah.map((o) => o.material)]) m.dispose();
    this.r.setRenderTarget(null);
  }
}

/** Cahaya yang terlihat di udara dan jatuh di tanah: kerucut lampu, lingkaran terang, halo. Satu bahan, bisa digabung per potong dunia. */
export const mCahaya = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
  uniforms: { jauh: { value: 110 } },
  vertexShader: 'attribute vec4 cahaya; varying vec4 c; varying float f; varying float h; void main(){ vec4 q = modelViewMatrix * vec4(position, 1.); vec3 n = normalMatrix * normal; h = length(normal) < .5 ? 1. : pow(abs(dot(normalize(n), normalize(q.xyz))), 1.6); c = cahaya; f = -q.z; gl_Position = projectionMatrix * q; }',
  fragmentShader: `varying vec4 c; varying float f; varying float h; uniform float jauh; void main(){ gl_FragColor = vec4(c.rgb * c.a * c.a * h * (1. - smoothstep(jauh * .45, jauh, f)), 1.);
    #include <colorspace_fragment>
  }`,
});
mCahaya.userData.tetap = true;
const beriCahaya = (g, warna, kuat, pudar) => {
  const w = new THREE.Color(warna).multiplyScalar(kuat);
  const p = g.attributes.position;
  const a = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) a.set([w.r, w.g, w.b, pudar(p.getX(i), p.getY(i), p.getZ(i))], i * 4);
  g.setAttribute('cahaya', new THREE.BufferAttribute(a, 4));
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
};
const taruhG = (g, x, y, z) => g.translate(x, y, z);
/** Kerucut cahaya dari titik (x, y, z) sampai tanah. */
export const kerucut = (x, y, z, r, warna, kuat = 0.5) => taruhG(beriCahaya(new THREE.CylinderGeometry(0.12, r, y, 14, 3, true), warna, kuat, (_x, q) => Math.max(0, 0.1 + 0.9 * (q / y + 0.5))), x, y / 2, z);
/** Lingkaran terang di tanah. */
export const terangTanah = (x, z, r, warna, kuat = 0.6, y = 0.05) => {
  const g = new THREE.CircleGeometry(r, 20).rotateX(-Math.PI / 2);
  g.attributes.normal.array.fill(0);
  return taruhG(beriCahaya(g, warna, kuat, (a, _b, c) => Math.max(0, 1 - Math.hypot(a, c) / r)), x, y, z);
};

/** Atlas papan nama toko yang menyala; tiap papan satu warna. */
const PAPAN = [['BAKSO', '#ff5a3c'], ['ES TEH', '#43e0ff'], ['TOKO BUKU', '#ffc93c'], ['ROTI', '#ff9a3c'], ['MIE AYAM', '#ff4f7a'], ['APOTEK', '#46f08a'], ['BUAH', '#a6f03c'], ['SUSU', '#8fb8ff'], ['BENGKEL', '#ff7a2f'], ['MAINAN', '#d07bff'], ['SATE', '#ff4438'], ['PUSTAKA', '#3cf0c8']];
export const N_PAPAN = PAPAN.length;
let atlas;
const buatAtlas = () => {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 768;
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  PAPAN.forEach(([t, w], i) => {
    const [x, y] = [(i % 4) * 256, Math.floor(i / 4) * 256];
    // atas: papan mendatar 256×80; bawah: papan tegak (diputar) 256×80 dengan huruf bersusun
    for (const [dy, tegak] of [[0, false], [88, true]]) {
      g.fillStyle = '#0b0d16';
      g.fillRect(x, y + dy, 256, 80);
      g.strokeStyle = w;
      g.lineWidth = 6;
      g.strokeRect(x + 7, y + dy + 7, 242, 66);
      g.fillStyle = w;
      if (!tegak) {
        g.font = `900 ${t.length > 7 ? 38 : 46}px "Arial Black", Inter, sans-serif`;
        g.fillText(t, x + 128, y + dy + 43, 216);
      } else {
        const s = t.replace(' ', '');
        const l = Math.min(34, 214 / s.length);
        g.font = `900 ${Math.min(40, l * 1.25)}px "Arial Black", Inter, sans-serif`;
        [...s].forEach((k, n) => {
          g.save();
          g.translate(x + 128 + (n - (s.length - 1) / 2) * l, y + dy + 40);
          g.rotate(-Math.PI / 2);
          g.fillText(k, 0, 2);
          g.restore();
        });
      }
    }
    // kotak warna polos untuk garis lampu
    g.fillStyle = w;
    g.fillRect(x, y + 176, 256, 80);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
let mNeon;
export const bahanNeon = () => (mNeon ??= Object.assign(new THREE.MeshBasicMaterial({ map: (atlas ??= buatAtlas()), color: new THREE.Color(2.3, 2.3, 2.3) }), { userData: { tetap: true } }));
/** Papan menyala: jenis 'datar' | 'tegak' | 'garis', menghadap +z sebelum diputar a. */
export function papanNeon(i, jenis, x, y, z, a, l, t) {
  const n = i % N_PAPAN;
  const g = new THREE.BoxGeometry(l, t, 0.14);
  const uv = g.attributes.uv;
  const y0 = Math.floor(n / 4) * 256 + { datar: 0, tegak: 88, garis: 190 }[jenis];
  const h = jenis === 'garis' ? 50 : 80;
  for (let k = 0; k < uv.count; k++) {
    let [p, q] = [uv.getX(k), uv.getY(k)];
    const sisi = Math.floor(k / 4);
    if (sisi < 4) (p = 0.5), (q = 0.5); // tepi papan gelap
    if (jenis === 'tegak' && sisi >= 4) [p, q] = [1 - q, p];
    if (jenis === 'garis') (p = 0.2 + p * 0.6), (q = 0.2 + q * 0.6);
    uv.setXY(k, ((n % 4) * 256 + 3 + p * 250) / 1024, 1 - (y0 + (1 - q) * h) / 768);
  }
  return g.toNonIndexed().rotateY(a).translate(x, y, z);
}

/** Hujan, salju, kunang-kunang, atau debu bercahaya di sekeliling kamera; satu kali gambar. */
const CUACA = {
  hujan: { n: 520, kotak: [22, 13, 34], besar: [0.012, 0.55], jatuh: 17, melayang: 0.1, warna: '#9fc4ff', kuat: 0.34, kedip: 0 },
  salju: { n: 420, kotak: [30, 14, 40], besar: [0.055, 0.055], jatuh: 1.5, melayang: 1, warna: '#ffffff', kuat: 0.8, kedip: 0 },
  kunang: { n: 90, kotak: [34, 5, 44], besar: [0.07, 0.07], jatuh: -0.05, melayang: 1.4, warna: '#ffe07a', kuat: 3.6, kedip: 1 },
  debu: { n: 160, kotak: [30, 9, 40], besar: [0.03, 0.03], jatuh: 0.12, melayang: 0.8, warna: '#ffd9a0', kuat: 1.3, kedip: 0.6 },
};
export class Cuaca {
  constructor(scene, ringan) {
    const g = new THREE.InstancedBufferGeometry();
    const p = new THREE.PlaneGeometry(1, 1);
    g.index = p.index;
    g.setAttribute('position', p.attributes.position);
    const a = new Float32Array(520 * 4).map((_, i) => (Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1).map(Math.abs);
    g.setAttribute('acak', new THREE.InstancedBufferAttribute(a, 4));
    this.ringan = ringan;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { jam, pusat: { value: new THREE.Vector3() }, kotak: { value: new THREE.Vector3(1, 1, 1) }, besar: { value: new THREE.Vector2() }, jatuh: { value: 0 }, melayang: { value: 0 }, warna: { value: new THREE.Color() }, kuat: { value: 0 }, kedip: { value: 0 } },
      vertexShader: `attribute vec4 acak; uniform float jam, jatuh, melayang, kedip; uniform vec3 pusat, kotak; uniform vec2 besar; varying vec2 q; varying float t;
        void main(){ vec3 p = acak.xyz * kotak; p.y -= jam * jatuh * (.8 + acak.w * .4); p.x += sin(jam * (.5 + acak.w) + acak.x * 40.) * melayang; p.z += cos(jam * (.4 + acak.x) + acak.w * 40.) * melayang;
          vec3 o = pusat - kotak * .5; p = mod(p - o, kotak) + o; t = mix(1., .5 + .5 * sin(jam * (1.4 + acak.w * 3.) + acak.y * 50.), kedip) * smoothstep(.4, 2.5, distance(p, cameraPosition));
          vec4 m = viewMatrix * vec4(p, 1.); q = position.xy * 2.; vec2 g = besar * (.7 + acak.w * .7); m.xy += position.xy * g; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `varying vec2 q; varying float t; uniform vec3 warna; uniform float kuat; void main(){ gl_FragColor = vec4(warna * kuat * t * smoothstep(1., .1, length(q)), 1.);
        #include <colorspace_fragment>
      }`,
    }));
    this.m.frustumCulled = false;
    this.m.renderOrder = 8;
    scene.add(this.m);
    this.jenis(null);
  }
  jenis(n) {
    if (n === this.kini) return;
    this.kini = n;
    const c = CUACA[n];
    this.m.visible = !!c;
    if (!c) return;
    const u = this.m.material.uniforms;
    this.m.geometry.instanceCount = this.ringan ? c.n >> 1 : c.n;
    u.kotak.value.set(...c.kotak);
    u.besar.value.set(...c.besar);
    u.warna.value.set(c.warna);
    for (const k of ['jatuh', 'melayang', 'kuat', 'kedip']) u[k].value = c[k];
  }
}
