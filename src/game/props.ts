// Scenery for each district, on islands off the edge. Purely decoration.
import * as THREE from "three";
import type { Level } from "./level.ts";
import { seeded } from "./paint.ts";
import { THEMES } from "./theme.ts";
import { disc, flat, inked, toon } from "./toon.ts";

type Prop = { radius: number; make: (r: () => number) => THREE.Object3D };

function group(...parts: [THREE.Object3D, number, number, number][]) {
  const g = new THREE.Group();
  for (const [object, x, y, z] of parts) {
    object.position.set(x, y, z);
    g.add(object);
  }
  return g;
}
const box = (w: number, h: number, d: number, color: string) => inked(new THREE.BoxGeometry(w, h, d), toon(color));
const post = (radius: number, height: number, color: string, top = radius, sides = 16) => inked(disc(radius, height, sides, top), toon(color));
const ball = (radius: number, color: string) => inked(new THREE.IcosahedronGeometry(radius, 1), toon(color));
const rock = (radius: number, color: string) => inked(new THREE.DodecahedronGeometry(radius), toon(color));
const glow = (radius: number, color: string) => new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8), flat(color));

/** A round tree: trunk and three puffs. */
const tree = (leaf: string): Prop => ({
  radius: 34,
  make: () => group([post(7, 30, "#8b5e44"), 0, 0, 15], [ball(22, leaf), 0, 0, 44], [ball(15, leaf), -18, 6, 36], [ball(14, leaf), 17, -8, 34]),
});
const pine = (leaf: string, cap: string): Prop => ({
  radius: 26,
  make: () => group([post(5, 16, "#6b4a36"), 0, 0, 8], [post(24, 26, leaf, 8), 0, 0, 28], [post(17, 24, leaf, 4), 0, 0, 46], [post(9, 14, cap, 1), 0, 0, 62]),
});

const KITS: Record<Level["stop"], Prop[]> = {
  // Mortar tubes, shells, crates of stock and a drying lantern.
  hanabi: [
    { radius: 26, make: () => group([post(13, 40, "#6e3b30"), -8, 0, 20], [post(14, 6, "#ffd23f"), -8, 0, 42], [post(9, 28, "#6e3b30"), 14, -6, 14], [post(10, 5, "#ffd23f"), 14, -6, 30]) },
    { radius: 26, make: () => group([ball(18, "#2b2d42"), -4, 0, 18], [ball(12, "#2b2d42"), 16, -8, 12], [post(4, 9, "#cbd3e1"), -4, 0, 37], [glow(4, "#ffd23f"), -2, -3, 45]) },
    { radius: 28, make: () => group([box(38, 32, 28, "#e4361f"), 0, 0, 14], [box(40, 8, 30, "#fff3d0"), 0, 0, 14], [box(22, 22, 16, "#3b4a86"), 6, 4, 36]) },
    { radius: 20, make: () => group([post(3, 44, "#6b4a36"), 0, 0, 22], [ball(14, "#ff8a3d"), 0, 0, 52], [post(8, 4, "#2e3350"), 0, 0, 66]) },
    pine("#2f5a4a", "#3f7a54"),
  ],
  // Windmills, a post box, a cloud and spare kites.
  sky: [
    { radius: 28, make: () => group([post(12, 42, "#fdf6e6", 7), 0, 0, 21], [post(11, 12, "#e8552f", 1), 0, 0, 48], [box(48, 5, 6, "#8b5e44"), 0, -11, 38], [box(6, 5, 48, "#8b5e44"), 0, -11, 38]) },
    { radius: 22, make: () => group([post(4, 20, "#59636b"), 0, 0, 10], [box(28, 22, 26, "#e8552f"), 0, 0, 33], [box(18, 3, 4, "#2b2d42"), 0, -12, 38]) },
    { radius: 30, make: () => group([ball(20, "#ffffff"), 0, 0, 22], [ball(14, "#ffffff"), -18, 4, 18], [ball(13, "#ffffff"), 18, -4, 18]) },
    { radius: 24, make: () => group([post(2, 34, "#6b4a36"), 0, 0, 17], [inked(new THREE.OctahedronGeometry(22).scale(1, 0.25, 1.3), toon("#ffd23f")), 0, 0, 58]) },
    tree("#8fd08a"),
  ],
  rooftop: [
    tree("#f6a9b8"),
    { radius: 30, make: () => group([post(24, 34, "#e8e1d0"), 0, 0, 36], [post(27, 14, "#7a8fa6", 4), 0, 0, 60], [box(6, 6, 20, "#6b7280"), -14, -14, 10], [box(6, 6, 20, "#6b7280"), 14, 14, 10]) },
    { radius: 28, make: () => group([box(46, 30, 22, "#cfd8dc"), 0, 0, 11], [post(10, 4, "#59636b"), 0, 0, 24]) },
    { radius: 14, make: () => group([post(12, 4, "#e4702a"), 0, 0, 2], [post(8, 24, "#f08a24", 2), 0, 0, 16]) },
    { radius: 30, make: () => group([box(50, 16, 6, "#b9855a"), 0, -4, 14], [box(50, 5, 20, "#b9855a"), 0, 9, 24], [box(5, 14, 12, "#59636b"), -20, -4, 6], [box(5, 14, 12, "#59636b"), 20, -4, 6]) },
  ],
  arcade: [
    { radius: 26, make: () => group([box(34, 28, 56, "#e8457a"), 0, 0, 28], [box(26, 4, 24, "#cffaf5"), 0, -15, 38], [box(26, 4, 8, "#ffd45a"), 0, -15, 14]) },
    { radius: 26, make: () => group([box(32, 30, 40, "#2fb3b8"), 0, 0, 20], [box(30, 12, 18, "#1d2038"), 0, -8, 48], [glow(5, "#ffd45a"), -7, -20, 32], [glow(5, "#e8457a"), 7, -20, 32]) },
    { radius: 22, make: () => group([post(3, 46, "#8f98b8"), 0, 0, 23], [box(36, 6, 22, "#ffd45a"), 0, 0, 52], [box(24, 8, 6, "#e8457a"), 0, 0, 52]) },
    { radius: 26, make: () => group([box(30, 30, 26, "#c8905a"), -6, 0, 13], [box(22, 22, 20, "#b37a47"), 10, 4, 36]) },
    { radius: 30, make: () => group([box(44, 20, 10, "#565d86"), 0, 0, 5], [box(40, 4, 26, "#43e0d0"), 0, 6, 24], [box(30, 3, 5, "#1d2038"), 0, 3, 28]) },
  ],
  festival: [
    { radius: 24, make: () => group([post(13, 8, "#b9b3a6"), 0, 0, 4], [post(6, 26, "#cbc5b8"), 0, 0, 21], [box(26, 26, 16, "#b9b3a6"), 0, 0, 42], [glow(7, "#ffd97a"), 0, -13, 42], [post(22, 14, "#8f897d", 3, 4), 0, 0, 57]) },
    { radius: 36, make: () => group([post(5, 54, "#e4361f"), -24, 0, 27], [post(5, 54, "#e4361f"), 24, 0, 27], [box(72, 10, 8, "#2e3350"), 0, 0, 58], [box(58, 7, 6, "#e4361f"), 0, 0, 44]) },
    { radius: 20, make: () => group([post(3, 40, "#5c4433"), 0, 0, 20], [ball(14, "#ff7a3d"), 0, 0, 48], [post(8, 4, "#2e3350"), 0, 0, 63]) },
    pine("#3f7a54", "#5b9a6b"),
    { radius: 30, make: () => group([box(44, 26, 18, "#8b5e44"), 0, 0, 9], [box(5, 5, 30, "#6b4a36"), -19, 9, 30], [box(5, 5, 30, "#6b4a36"), 19, 9, 30], [box(52, 34, 6, "#f3e6cc"), 0, 2, 47], [box(14, 36, 3, "#e4361f"), -9, 2, 51], [box(14, 36, 3, "#e4361f"), 17, 2, 51]) },
  ],
  reef: [
    { radius: 26, make: (r) => group([post(9, 36, "#ff7f7f", 5), 0, 0, 18], [ball(9, "#ff7f7f"), 0, 0, 40], [post(6, 24, "#ff9d8a", 3), -16, 4 * r(), 12], [ball(6, "#ff9d8a"), -16, 4 * r(), 26], [post(6, 28, "#ffb59c", 3), 15, -6, 14], [ball(6, "#ffb59c"), 15, -6, 30]) },
    { radius: 22, make: () => group([post(5, 42, "#3f9d6b", 1), -10, 0, 21], [post(5, 58, "#57b77f", 1), 4, 6, 29], [post(5, 34, "#3f9d6b", 1), 12, -8, 17]) },
    { radius: 28, make: () => group([rock(22, "#7d93a6"), 0, 0, 14], [rock(12, "#97abbb"), 20, -8, 8]) },
    { radius: 22, make: () => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, d = i % 2 ? 9 : 22; s[i ? "lineTo" : "moveTo"](Math.cos(a) * d, Math.sin(a) * d); } return group([inked(new THREE.ExtrudeGeometry(s, { depth: 6, bevelThickness: 3, bevelSize: 2, bevelSegments: 1 }), toon("#ffb03a")), 0, 0, 3]); } },
    { radius: 24, make: () => group([post(22, 12, "#f2d9b4", 8, 9), 0, 0, 6], [ball(9, "#fdfcfb"), 0, -10, 18]) },
  ],
  onsen: [
    pine("#3f6e63", "#f4f8fb"),
    { radius: 24, make: () => group([ball(20, "#fdfdfd"), 0, 0, 16], [ball(13, "#fdfdfd"), 0, 0, 43], [post(3, 14, "#f08a24", 0.5), 0, -16, 42], [post(11, 12, "#3a4252"), 0, 0, 58]) },
    { radius: 36, make: () => group([post(32, 18, "#8a8f94", 32, 9), 0, 0, 9], [post(24, 3, "#6fd0d8"), 0, 0, 19], [ball(9, "#f4f8fb"), -6, 4, 34], [ball(6, "#f4f8fb"), 10, -2, 46]) },
    { radius: 26, make: () => group([rock(20, "#8a8f94"), 0, 0, 12], [ball(13, "#f4f8fb"), 0, 0, 27]) },
    { radius: 30, make: () => group([box(38, 34, 28, "#a9825f"), 0, 0, 14], [post(33, 20, "#f4f8fb", 3, 4), 0, 0, 38], [box(12, 4, 16, "#ffd97a"), 0, -18, 10]) },
  ],
  inferno: [
    { radius: 26, make: () => group([rock(20, "#3b2a2e"), 0, 0, 14], [post(9, 34, "#3b2a2e", 1, 5), 4, 2, 40], [glow(4, "#ff7a2f"), -9, -16, 16]) },
    { radius: 30, make: () => group([post(24, 22, "#4a3338", 30, 12), 0, 0, 11], [post(25, 3, "#ff7a2f"), 0, 0, 23], [ball(8, "#ffd23f"), -7, 3, 28], [ball(5, "#ffd23f"), 9, -6, 26]) },
    { radius: 20, make: () => group([post(4, 44, "#2a1216"), 0, 0, 22], [post(11, 6, "#4a3338"), 0, 0, 46], [post(9, 22, "#ff6a1f", 1, 7), 0, 0, 60], [glow(5, "#ffd23f"), 0, -4, 54]) },
    { radius: 24, make: () => group([ball(16, "#f0e2c8"), 0, 0, 16], [post(5, 22, "#f0e2c8", 1), -16, 0, 34], [post(5, 22, "#f0e2c8", 1), 16, 0, 34], [glow(4, "#2a1216"), -6, -15, 20], [glow(4, "#2a1216"), 6, -15, 20]) },
    { radius: 30, make: () => group([post(30, 40, "#2a1216", 8, 7), 0, 0, 20], [post(9, 6, "#ff7a2f", 9, 7), 0, 0, 42], [ball(7, "#8d8588"), 4, 0, 56]) },
  ],
  frost: [
    { radius: 30, make: () => group([post(5, 12, "#6b4a36"), 0, 0, 6], [post(28, 26, "#2f7a52", 8), 0, 0, 24], [post(21, 24, "#2f7a52", 5), 0, 0, 43], [post(13, 20, "#2f7a52", 1), 0, 0, 60], [glow(6, "#ffd23f"), 0, 0, 74], [glow(4.5, "#e4361f"), -12, -20, 22], [glow(4.5, "#59c7ee"), 14, -16, 32], [glow(4.5, "#ffd23f"), -2, -17, 44]) },
    { radius: 24, make: () => group([box(30, 30, 24, "#e4361f"), 0, 0, 12], [box(7, 32, 26, "#ffd23f"), 0, 0, 12], [box(32, 7, 26, "#ffd23f"), 0, 0, 12], [ball(7, "#ffd23f"), 0, 0, 30]) },
    { radius: 24, make: () => group([ball(20, "#fdfdfd"), 0, 0, 16], [ball(13, "#fdfdfd"), 0, 0, 43], [post(3, 14, "#f08a24", 0.5), 0, -16, 42], [post(11, 12, "#8a2f36"), 0, 0, 58]) },
    { radius: 26, make: () => group([box(36, 32, 26, "#a9825f"), 0, 0, 13], [post(32, 20, "#fdfdfd", 3, 4), 0, 0, 36], [box(10, 4, 14, "#ffd97a"), 0, -17, 10], [box(8, 8, 18, "#8a2f36"), 10, 6, 46]) },
    { radius: 22, make: () => group([post(4, 40, "#fdfdfd"), 0, 0, 20], [post(4.5, 6, "#e4361f"), 0, 0, 10], [post(4.5, 6, "#e4361f"), 0, 0, 24], [inked(new THREE.TorusGeometry(10, 4, 8, 16, Math.PI).rotateX(Math.PI / 2), toon("#e4361f")), 10, 0, 40]) },
  ],
  abyss: [
    { radius: 24, make: () => group([post(5, 60, "#1f8a72", 1), -10, 0, 30], [post(5, 46, "#2aa587", 1), 6, 6, 23], [glow(5, "#7ef0c8"), -10, 0, 64], [glow(4, "#7ef0c8"), 6, 6, 50]) },
    { radius: 30, make: () => group([box(44, 28, 22, "#6b4a36"), 0, 0, 11], [box(46, 30, 8, "#8b5e44"), 0, 4, 28], [box(10, 4, 10, "#ffd23f"), 0, -15, 18], [glow(7, "#ffd23f"), 0, -4, 30]) },
    { radius: 26, make: () => group([rock(20, "#24505c"), 0, 0, 14], [ball(9, "#7ef0c8"), 14, -8, 30], [ball(6, "#59c7ee"), -12, -4, 32]) },
    { radius: 28, make: () => group([post(4, 52, "#8a8f94"), 0, 0, 26], [box(30, 6, 6, "#8a8f94"), 0, 0, 46], [inked(new THREE.TorusGeometry(18, 4, 8, 20, Math.PI).rotateX(-Math.PI / 2), toon("#8a8f94")), 0, 0, 20]) },
    { radius: 20, make: () => group([post(3, 36, "#2f727a"), 0, 0, 18], [ball(12, "#d8fff0"), 0, 0, 42], [post(14, 5, "#4fd6c0", 6), 0, 0, 50]) },
  ],
  doom: [
    { radius: 24, make: (r) => group([post(13, 30 + r() * 20, "#8d8576", 12, 8), 0, 0, 22], [box(32, 32, 7, "#6d665a"), 0, 0, 4], [rock(8, "#8d8576"), 18, -10, 8]) },
    { radius: 24, make: () => group([box(28, 8, 34, "#8d8576"), 0, 0, 17], [post(14, 8, "#8d8576").rotateX(0), 0, 0, 36], [box(16, 2, 4, "#3b3732"), 0, -5, 28]) },
    { radius: 26, make: () => group([post(6, 40, "#3b3028", 4, 6), 0, 0, 20], [box(30, 5, 5, "#3b3028"), 12, 0, 38], [box(22, 5, 5, "#3b3028"), -10, 0, 46], [box(5, 5, 20, "#3b3028"), 24, 0, 48]) },
    { radius: 28, make: () => group([inked(new THREE.TorusGeometry(20, 6, 6, 10), toon("#b9833a")), 0, 0, 10], [post(6, 14, "#8d8576"), 0, 0, 10], [box(40, 6, 5, "#b9833a"), 0, 0, 10], [box(6, 40, 5, "#b9833a"), 0, 0, 10]) },
    { radius: 20, make: () => group([post(3, 34, "#2a2723"), 0, 0, 17], [ball(10, "#c9e03a"), 0, 0, 40], [post(12, 4, "#2a2723"), 0, 0, 50]) },
  ],
  rift: [
    { radius: 24, make: (r) => { const c = ["#59e3ff", "#ffb14a", "#8fffc1"][Math.floor(r() * 3)]!; return group([post(11, 46, c, 2, 6), 0, 0, 23], [post(7, 28, c, 1, 6), 14, -6, 14], [post(6, 22, c, 1, 6), -13, 6, 11]); } },
    { radius: 28, make: () => group([rock(18, "#5b6794"), 0, 0, 34], [rock(8, "#7884b3"), 22, 8, 20]) },
    { radius: 30, make: () => group([post(26, 10, "#aebbd6", 20), 0, 0, 20], [ball(14, "#8fffc1"), 0, 0, 30], [post(3, 16, "#8fa3c8"), 0, 0, 8]) },
    { radius: 18, make: () => group([post(3, 50, "#8fa3c8"), 0, 0, 25], [glow(7, "#ffb14a"), 0, 0, 53], [post(14, 3, "#59e3ff"), 0, 0, 36]) },
    { radius: 26, make: () => group([inked(new THREE.TorusGeometry(20, 5, 8, 24), toon("#59e3ff")), 0, 0, 8], [glow(8, "#e8fbff"), 0, 0, 10]) },
  ],
};

const insideFloor = (level: Level, x: number, y: number) => {
  let inside = false;
  const loop = level.outline[0]!;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[i]!;
    const b = loop[j]!;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
};

/** Little islands of district scenery hanging off the edge of the floor. */
export function decorate(level: Level, seed: number) {
  const out = new THREE.Group();
  const r = seeded(seed * 31 + 7);
  const kit = KITS[level.stop]!;
  const edge = r() * Math.PI * 2;
  const taken: { x: number; y: number }[] = [];
  for (let k = 0; k < 9; k++) {
    const angle = edge + (k / 9) * Math.PI * 2 + r() * 0.3;
    // Walk in from outside until the floor is met.
    let d = level.reach + 10;
    while (d > 60 && !insideFloor(level, Math.cos(angle) * d, Math.sin(angle) * d)) d -= 6;
    const x = Math.cos(angle) * (d + 46);
    const y = Math.sin(angle) * (d + 46);
    // Keep within the frame, and clear of the floor and of each other.
    if (d + 62 > level.reach + 62 || taken.some((t) => Math.hypot(t.x - x, t.y - y) < 90)) continue;
    if ([0, 1, 2, 3, 4, 5, 6, 7].some((i) => insideFloor(level, x + 34 * Math.cos(i * 0.785), y + 34 * Math.sin(i * 0.785)))) continue;
    taken.push({ x, y });
    const prop = kit[Math.floor(r() * kit.length)]!;
    const island = new THREE.Group();
    const top = inked(disc(32, 14, 9), toon(THEMES[level.stop].wall), 2);
    top.position.z = -26;
    const under = inked(disc(8, 30, 9, 30), toon(THEMES[level.stop].side), 2);
    under.position.z = -48;
    const object = prop.make(r);
    object.scale.setScalar(Math.min(0.95, 28 / prop.radius));
    object.position.z = -19;
    island.add(top, under, object);
    island.position.set(x, -y, 0);
    island.rotation.z = (r() - 0.5) * 0.9;
    out.add(island);
  }
  return out;
}
