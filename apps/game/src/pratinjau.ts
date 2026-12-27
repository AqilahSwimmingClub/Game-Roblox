/**
 * Pratinjau tampilan dunia untuk pengembangan (vite dev → /pratinjau.html). Tidak ikut hasil build.
 * tests/visual/dunia.mjs memakainya untuk memotret tiap dunia dari beberapa sudut & jam.
 */
import type { SceneId } from '@eduverse/shared';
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
