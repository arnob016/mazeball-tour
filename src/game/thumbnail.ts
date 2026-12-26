// Still pictures of floors. One hidden renderer draws them all, since browsers
// cap the number of 3D contexts.
import type { BallId } from "./balls.ts";
import type { Level } from "./level.ts";
import { Scene3D } from "./scene.ts";
import { createState } from "./sim.ts";

const cache = new Map<string, string>();
let scene: Scene3D | undefined;
let canvas: HTMLCanvasElement;

export function thumbnail(level: Level, ball: BallId, size = 640) {
  let url = cache.get(level.id);
  if (!url) {
    if (!scene) {
      canvas = document.createElement("canvas");
      scene = new Scene3D(canvas);
      scene.lively = false;
      scene.margin = 84;
      scene.resize(size, size);
    }
    scene.setLevel(level, seedOf(level.id));
    const state = createState(level, ball);
    scene.render({ angle: 0, x: state.x, y: state.y, state, ghost: null, now: 0, ended: 0 });
    url = canvas.toDataURL();
    cache.set(level.id, url);
  }
  return url;
}

/** Each level keeps its own scenery and sky. */
export function seedOf(id: string) {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 1000003;
  return h;
}
