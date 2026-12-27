/**
 * Pratinjau tampilan dunia untuk pengembangan (vite dev → /pratinjau.html). Tidak ikut hasil build.
 * tests/visual/dunia.mjs memakainya untuk memotret tiap dunia dari beberapa sudut & jam.
 */
import * as THREE from 'three';
import { JETSKI_COLORS, type SceneId, type VehicleKind } from '@eduverse/shared';
import { AvatarMesh, PAK_FAHMI } from './engine/avatar.js';
import { buildVehicle, setVehicleTheme } from './world/living/meshes.js';
import { Engine } from './engine/engine.js';
import { Stage } from './world/stage.js';
import type { QualitySetting } from './engine/quality.js';

const q = new URLSearchParams(location.search);
const engine = new Engine(document.getElementById('scene') as HTMLCanvasElement);
engine.setQuality((q.get('q') ?? 'tinggi') as QualitySetting);
let stage: Stage | null = null;
let t = 0;

/** Gambar satu sudut: pindah dunia bila perlu, jalankan animasi `detik`, lalu render. */
(window as unknown as Record<string, unknown>).potret = (o: { scene: SceneId; dari: number[]; ke: number[]; jam?: number; bawah?: boolean; detik?: number }) => {
  if (stage?.scene !== o.scene) {
    stage?.dispose();
    stage = new Stage(engine, o.scene);
  }
  const st = stage as Stage & { setHour?: (h: number | null) => void; setUnderwater?: (u: boolean) => void };
  st.setHour?.(o.jam ?? 0.3);
  st.setUnderwater?.(!!o.bawah);
  engine.camera.position.set(o.dari[0]!, o.dari[1]!, o.dari[2]!);
  engine.camera.lookAt(o.ke[0]!, o.ke[1]!, o.ke[2]!);
  const n = Math.ceil((o.detik ?? 3) * 20);
  for (let i = 0; i < n; i++) {
    t += 0.05;
    engine.followSun(o.dari[0]!, 0, o.dari[2]!);
    st.update(0.05, t, o.dari[0]!, o.dari[2]!, Date.now());
    if (i === 0) st.view?.update(o.dari[0]!, o.dari[2]!, t, true);
  }
  engine.renderer.render(engine.scene, engine.camera);
  return { panggilan: engine.renderer.info.render.calls, segitiga: engine.renderer.info.render.triangles };
};
(window as unknown as Record<string, unknown>).siap = true;

(window as unknown as Record<string, unknown>).beban = () => {
  const o: Record<string, number> = {};
  engine.scene.traverseVisible((x) => {
    const m = x as THREE.InstancedMesh;
    if (!m.isMesh) return;
    const g = m.geometry;
    const n = ((g.index?.count ?? g.getAttribute('position').count) / 3) * (m.isInstancedMesh ? m.count : 1);
    const k = `${m.isInstancedMesh ? 'instans ' : ''}${(m.material as THREE.Material).type}${m.castShadow ? '*' : ''} seg${Math.round((g.index?.count ?? g.getAttribute('position').count) / 3)}`;
    o[m.isInstancedMesh ? k : k.split(' seg')[0]!] = (o[m.isInstancedMesh ? k : k.split(' seg')[0]!] ?? 0) + n;
  });
  return Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 16);
};

/** Pajangan karakter & kendaraan dari dekat (untuk memeriksa bentuk dan bahan). */
(window as unknown as Record<string, unknown>).pajang = (o: { apa: 'karakter' | 'kendaraan'; dunia?: SceneId; mulai?: number }) => {
  if (stage?.scene !== 'lobi') {
    stage?.dispose();
    stage = new Stage(engine, 'lobi');
  }
  const g = new THREE.Group();
  if (o.apa === 'karakter') {
    const ids = [PAK_FAHMI, 14, 15, 16, 17, 9, 10, 0, 1, 2, 3, 5, 12, 11].slice(o.mulai ?? 0, (o.mulai ?? 0) + 7);
    ids.forEach((id, i) => {
      const a = new AvatarMesh({ karakter: id, kulit: i % 4 });
      a.update(0.1, 0, 0);
      a.root.position.set((i - 3) * 1.25, 0, 0);
      a.root.rotation.y = 0.25;
      g.add(a.root);
    });
    engine.camera.position.set(0, 1.6, 23.6);
    engine.camera.lookAt(0, 1.05, 18);
  } else {
    setVehicleTheme(o.dunia ?? 'kota');
    const list: [VehicleKind, number][] = o.dunia === 'laut' ? [['perahu', 0xe74c3c], ['perahu', JETSKI_COLORS[0]!], ['kapalselam', 0xffc93c]] : o.dunia ? [['mobil', 0xffc93c], ['motor', 0x8b5cf6], ['sepeda', 0x3ba7ff]] : [['mobil', 0x3ba7ff], ['motor', 0xe74c3c], ['sepeda', 0x2fbf71]];
    list.forEach(([k, c], i) => {
      const m = buildVehicle(k, c);
      m.group.position.set([-3.4, 0.2, 3.4][i]!, o.dunia === 'laut' ? 0.5 : 0, 0);
      m.group.rotation.y = 0.75;
      const a = new AvatarMesh({ karakter: [14, 16, 15][i]!, kulit: 1 });
      a.update(0.1, 5, 0);
      a.root.position.copy(m.seat).setY(m.seat.y - (m.straddle ? 0.5 : 0.43));
      m.group.add(a.root);
      g.add(m.group);
    });
    engine.camera.position.set(0, 2.9, 25.2);
    engine.camera.lookAt(0, 1, 18);
  }
  g.position.set(0, 0.02, 18);
  engine.scene.add(g);
  for (let i = 0; i < 4; i++) stage.update(0.05, (t += 0.05), 0, 18, Date.now());
  stage.view?.update(0, 18, t, true);
  engine.followSun(0, 0, 18);
  engine.renderer.render(engine.scene, engine.camera);
  g.removeFromParent();
};
