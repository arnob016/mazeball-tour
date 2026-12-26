// What makes each district's maze its own object: the collar round the edge,
// what hangs off it, the trim on the walls, and the depth underneath. Purely
// drawing; the walls you hit are exactly the ones in the level.
import * as THREE from "three";
import { WALL_RADIUS, type Level, type Segment, type StopId } from "./level.ts";
import { seeded } from "./paint.ts";
import { INK, THEMES } from "./theme.ts";
import { batch, disc, flat, ink, toon } from "./toon.ts";

const RIM = 18; // width of the collar

/** A spot along a line: where, which way is out, and how many came before. */
type Spot = { x: number; y: number; nx: number; ny: number; a: number; i: number };

/** Evenly spaced spots along a chain of segments, in scene axes (y up). */
function walk(segments: Segment[], step: number, out: 1 | -1 = 1) {
  const spots: Spot[] = [];
  let carry = step / 2;
  for (const s of segments) {
    const dx = s.bx - s.ax;
    const dy = s.ay - s.by;
    const long = Math.hypot(dx, dy);
    if (!long) continue;
    for (; carry < long; carry += step) {
      const t = carry / long;
      spots.push({ x: s.ax + dx * t, y: -s.ay + dy * t, nx: (out * dy) / long, ny: (-out * dx) / long, a: Math.atan2(dy, dx), i: spots.length });
    }
    carry -= long;
  }
  return spots;
}

type Place = (spot: Spot) => { at: [number, number, number]; turn?: number; scale?: number | [number, number, number] } | null;

/** Many copies of one shape in one draw, with an ink shell round each. */
function scatter(group: THREE.Group, spots: Spot[], geometry: THREE.BufferGeometry, material: THREE.Material, place: Place, line = 1.6) {
  const placed = spots.map(place).filter((p) => p !== null);
  const made: THREE.InstancedMesh[] = [];
  if (!placed.length) return made;
  geometry.computeBoundingBox();
  const size = geometry.boundingBox!.getSize(new THREE.Vector3());
  const centre = geometry.boundingBox!.getCenter(new THREE.Vector3());
  const shell = geometry.clone().translate(-centre.x, -centre.y, -centre.z);
  shell.scale(1 + (line * 2) / Math.max(1, size.x), 1 + (line * 2) / Math.max(1, size.y), 1 + (line * 2) / Math.max(1, size.z));
  shell.translate(centre.x, centre.y, centre.z);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 0, 1);
  for (const [shape, skin] of line ? ([[geometry, material], [shell, ink]] as const) : ([[geometry, material]] as const)) {
    const mesh = new THREE.InstancedMesh(shape, skin, placed.length);
    placed.forEach((p, i) => {
      const s = p.scale ?? 1;
      const scale = typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
      mesh.setMatrixAt(i, m.compose(new THREE.Vector3(...p.at), q.setFromAxisAngle(up, p.turn ?? 0), scale));
    });
    mesh.castShadow = skin !== ink;
    group.add(mesh);
    made.push(mesh);
  }
  return made;
}

const ball = (r: number) => new THREE.SphereGeometry(r, 10, 8);
const block = (w: number, d: number, h: number) => new THREE.BoxGeometry(w, d, h);
/** A cone lying flat, its point along +x. */
const spike = (r: number, long: number, sides = 6) => new THREE.ConeGeometry(r, long, sides).rotateZ(-Math.PI / 2).translate(long / 2, 0, 0);
const gem = (r: number, tall = 1.5) => new THREE.OctahedronGeometry(r).scale(1, 1, tall);

/** `off` units outward from the edge, at height z. */
const beside = (s: Spot, off: number, z: number): [number, number, number] => [s.x + s.nx * off, s.y + s.ny * off, z];
const outward = (s: Spot) => Math.atan2(s.ny, s.nx);

type Kit = {
  collar: string;
  /** A thin bright seam along the collar. */
  seam?: string;
  rim: (group: THREE.Group, edge: (step: number) => Spot[], r: () => number) => ((now: number) => void) | void;
  wall: (group: THREE.Group, along: (step: number) => Spot[], top: number) => ((now: number) => void) | void;
};

/** Spheres in a few colours that take turns to shine. */
function lights(group: THREE.Group, spots: Spot[], colours: string[], radius: number, place: Place) {
  const sets = colours.map((colour, k) => {
    const material = flat(colour);
    scatter(group, spots.filter((s) => s.i % colours.length === k), ball(radius), material, place);
    return { material, colour: new THREE.Color(colour) };
  });
  return (now: number) => {
    const lit = Math.floor(now / 420) % sets.length;
    sets.forEach((set, k) => set.material.color.copy(set.colour).multiplyScalar(k === lit ? 1 : 0.62));
  };
}

const KITS: Record<StopId, Kit> = {
  // A firework shed: red lacquer, stacked shells, rolled paper tubes.
  hanabi: {
    collar: "#8a2f24",
    seam: "#ffd23f",
    rim: (g, edge) => {
      const spots = edge(58);
      const shells = spots.filter((s) => s.i % 2 === 0);
      scatter(g, shells, ball(13), toon("#2b2d42"), (s) => ({ at: beside(s, RIM + 2, -3) }), 2);
      scatter(g, shells, ball(5), flat("#ffd23f"), (s) => ({ at: beside(s, RIM + 2, 10) }), 1.4);
      const tubes = spots.filter((s) => s.i % 2 === 1);
      for (const [z, colour] of [[-6, "#e4361f"], [8, "#fff3d0"]] as const)
        scatter(g, tubes, disc(8, 14, 10), toon(colour), (s) => ({ at: beside(s, RIM, z) }), 1.8);
    },
    wall: (g, along, top) => {
      scatter(g, along(21), disc(4.5, 5, 8), toon("#ffd23f"), (s) => ({ at: [s.x, s.y, top + 2] }), 1.2);
    },
  },
  // A hill deck hung with bunting that stirs in the wind.
  sky: {
    collar: "#fdf6e6",
    seam: "#e8552f",
    rim: (g, edge) => {
      const spots = edge(34);
      const flags = ["#e8552f", "#ffd23f", "#2f74b5"].map((colour, k) => {
        const set = new THREE.Group();
        scatter(set, spots.filter((s) => s.i % 3 === k), spike(10, 22, 3), toon(colour), (s) => ({ at: beside(s, RIM - 2, -5), turn: outward(s), scale: [1, 1, 0.3] }), 2);
        g.add(set);
        return set;
      });
      scatter(g, edge(102), ball(12).scale(1.2, 1.2, 0.8), toon("#ffffff"), (s) => ({ at: beside(s, RIM + 2, -18) }), 2);
      return (now: number) => flags.forEach((set, k) => (set.position.z = Math.sin(now / 420 + k * 2.1) * 4));
    },
    wall: (g, along, top) => {
      scatter(g, along(22), block(10, 3, 4), toon("#e8552f"), (s) => ({ at: [s.x, s.y, top + 1], turn: s.a }), 1.2);
    },
  },
  // A school roof: brick parapet with coping stones.
  rooftop: {
    collar: "#b9674f",
    rim: (g, edge) => {
      scatter(g, edge(30), block(3, RIM, 2), flat("#f3e6cc"), (s) => ({ at: beside(s, RIM / 2, -5), turn: s.a }), 0);
      scatter(g, edge(92), block(13, 13, 12), toon("#f3e6cc"), (s) => ({ at: beside(s, RIM / 2 + 3, -2), turn: s.a }));
    },
    wall: (g, along, top) => {
      scatter(g, along(26), block(12, 7, 3), toon("#fdf6e6"), (s) => ({ at: [s.x, s.y, top + 1], turn: s.a }), 1);
    },
  },
  // An arcade cabinet's marquee: chasing bulbs.
  arcade: {
    collar: "#15182c",
    seam: "#e8457a",
    rim: (g, edge) => lights(g, edge(30), ["#ffd45a", "#e8457a", "#43e0d0"], 6, (s) => ({ at: beside(s, RIM / 2 + 2, -1) })),
    wall: (g, along, top) => {
      scatter(g, along(24), block(9, 4, 2), flat("#ffd45a"), (s) => ({ at: [s.x, s.y, top + 1], turn: s.a }), 0);
    },
  },
  // Festival stage: red lacquer, paper lanterns, tiled wall roofs.
  festival: {
    collar: "#b8321f",
    seam: "#ffd97a",
    rim: (g, edge) => {
      const spots = edge(62);
      scatter(g, spots, ball(12).scale(1, 1, 1.2), toon("#ff8a3d"), (s) => ({ at: beside(s, RIM + 4, 4) }), 2);
      for (const z of [-11, 19]) scatter(g, spots, disc(3.6, 4, 10), toon("#2e3350"), (s) => ({ at: beside(s, RIM + 4, z) }));
      scatter(g, spots, disc(12.4, 2, 12), flat("#ffd97a"), (s) => ({ at: beside(s, RIM + 4, 4) }), 0);
    },
    wall: (g, along, top) => {
      scatter(g, along(15), new THREE.CylinderGeometry(4, 4, WALL_RADIUS * 2 + 4, 8), toon("#2e3350"), (s) => ({ at: [s.x, s.y, top], turn: s.a }), 1.2);
    },
  },
  // A tank's sandy lip with shells and coral.
  reef: {
    collar: "#f2d9b4",
    rim: (g, edge, r) => {
      const spots = edge(36);
      scatter(g, spots.filter((s) => s.i % 3 === 0), new THREE.SphereGeometry(12, 9, 6).scale(1, 1.2, 0.45), toon("#ff9d8a"), (s) => ({ at: beside(s, RIM / 2 + 3, -3), turn: outward(s) }));
      scatter(g, spots.filter((s) => s.i % 3 === 1), gem(8, 0.5), toon("#ffb03a"), (s) => ({ at: beside(s, RIM / 2, -3), turn: r() * 3 }));
      for (const [dx, h, colour] of [[-7, 24, "#ff7f7f"], [0, 34, "#e8607a"], [7, 18, "#ff9d8a"]] as const)
        scatter(g, spots.filter((s) => s.i % 6 === 2), disc(4, h, 7, 2), toon(colour), (s) => ({ at: [s.x + s.nx * RIM + Math.cos(s.a) * dx, s.y + s.ny * RIM + Math.sin(s.a) * dx, h / 2 - 8] }));
    },
    wall: (g, along, top) => {
      scatter(g, along(28), ball(5), toon("#ff7f7f"), (s) => ({ at: [s.x, s.y, top + 1], scale: s.i % 2 ? 1 : 0.65 }), 1.2);
    },
  },
  // A bathhouse deck: planks, stones and settled snow.
  onsen: {
    collar: "#8b5e44",
    rim: (g, edge, r) => {
      scatter(g, edge(16), block(2.5, RIM, 2), flat("#5c3d2c"), (s) => ({ at: beside(s, RIM / 2, -5), turn: s.a }), 0);
      scatter(g, edge(74), new THREE.DodecahedronGeometry(12), toon("#8a8f94"), (s) => ({ at: beside(s, RIM, -5), turn: r() * 3, scale: 0.8 + r() * 0.4 }));
      scatter(g, edge(74), ball(9).scale(1, 1, 0.6), toon("#ffffff"), (s) => ({ at: beside(s, RIM, 5) }));
    },
    wall: (g, along, top) => {
      scatter(g, along(17), ball(7).scale(1.3, 0.9, 0.6), toon("#ffffff"), (s) => ({ at: [s.x, s.y, top], turn: s.a, scale: s.i % 3 ? 0.85 : 1.1 }), 0);
    },
  },
  // Broken black rock over a lava seam.
  inferno: {
    collar: "#2a1216",
    seam: "#ff7a2f",
    rim: (g, edge, r) => {
      scatter(g, edge(27), spike(9, 30, 5), toon("#4a3338"), (s) => ({ at: beside(s, RIM - 6, -10), turn: outward(s) + (r() - 0.5) * 0.9, scale: [0.6 + r() * 0.7, 1, 1] }), 2);
      const drips = edge(54);
      scatter(g, drips, ball(5.5), flat("#ffd23f"), (s) => ({ at: beside(s, RIM - 3, -3), scale: 0.7 + r() * 0.6 }), 2);
    },
    wall: (g, along, top) => {
      scatter(g, along(30), new THREE.DodecahedronGeometry(6), toon("#2a1216"), (s) => ({ at: [s.x, s.y, top + 1], turn: s.i * 1.3, scale: s.i % 2 ? 1 : 0.7 }));
    },
  },
  // Snow ledge, icicles, fairy lights and candy-cane walls.
  frost: {
    collar: "#fdfdfd",
    rim: (g, edge, r) => {
      scatter(g, edge(20), spike(5, 26), toon("#bfe8ff"), (s) => ({ at: beside(s, RIM - 2, -14), turn: outward(s), scale: [0.45 + r() * 0.75, 1, 1] }));
      return lights(g, edge(34), ["#e4361f", "#ffd23f", "#2f9fe0"], 5.5, (s) => ({ at: beside(s, RIM / 2, -1) }));
    },
    wall: (g, along, top) => {
      scatter(g, along(17), block(6, WALL_RADIUS * 2 + 4, 2), flat("#e4361f"), (s) => ({ at: [s.x, s.y, top + 0.8], turn: s.a - 0.6 }), 0);
    },
  },
  // A brass porthole frame.
  abyss: {
    collar: "#a9823a",
    seam: "#5c4420",
    rim: (g, edge) => {
      scatter(g, edge(24), ball(3.6), toon("#ffe08a"), (s) => ({ at: beside(s, 5, -4) }), 1.4);
      const bolts = edge(96);
      scatter(g, bolts, disc(13, 14, 6), toon("#c8a04e"), (s) => ({ at: beside(s, RIM - 1, -6), turn: s.a }), 2.2);
      scatter(g, bolts, disc(5, 6, 10), toon("#5c4420"), (s) => ({ at: beside(s, RIM - 1, 4) }));
    },
    wall: (g, along, top) => {
      const material = flat("#d8fff0");
      scatter(g, along(23), ball(3.6), material, (s) => ({ at: [s.x, s.y, top + 1] }), 1.2);
      const bright = new THREE.Color("#d8fff0");
      return (now: number) => material.color.copy(bright).multiplyScalar(0.75 + 0.25 * Math.sin(now / 500));
    },
  },
  // The town clock coming apart: notches, and stones that have broken off.
  doom: {
    collar: "#6d665a",
    rim: (g, edge, r) => {
      scatter(g, edge(72), block(20, 8, 10), toon("#c9e03a"), (s) => ({ at: beside(s, RIM / 2, -3), turn: outward(s) }), 2);
      const loose = new THREE.Group();
      scatter(loose, edge(47), new THREE.DodecahedronGeometry(10), toon("#8d8576"), (s) => (r() < 0.7 ? { at: beside(s, RIM + 4 + r() * 14, -30 + r() * 24), turn: r() * 6, scale: 0.35 + r() * 0.8 } : null), 2);
      g.add(loose);
      return (now: number) => (loose.position.z = Math.sin(now / 900) * 7);
    },
    wall: (g, along, top) => {
      scatter(g, along(33), block(2.4, WALL_RADIUS * 2 + 1, 1.6), flat(INK), (s) => ({ at: [s.x, s.y, top + 0.6], turn: s.a + (s.i % 2 ? 0.7 : -0.5) }), 0);
    },
  },
  // A star-port: crystals that hang in the air round the edge.
  rift: {
    collar: "#1b2240",
    seam: "#59e3ff",
    rim: (g, edge) => {
      const spots = edge(56);
      const sets = [["#59e3ff", 0], ["#ffb14a", 1]].map(([colour, k]) => {
        const set = new THREE.Group();
        scatter(set, spots.filter((s) => s.i % 2 === k), gem(8, 1.9), toon(colour as string), (s) => ({ at: beside(s, RIM + 9, 2), turn: s.a }), 2);
        g.add(set);
        return set;
      });
      return (now: number) => sets.forEach((set, k) => (set.position.z = Math.sin(now / 650 + k * Math.PI) * 8));
    },
    wall: (g, along, top) => {
      scatter(g, along(27), gem(5.5, 0.8), toon("#ffb14a"), (s) => ({ at: [s.x, s.y, top + 2], turn: s.a }), 1.2);
    },
  },
};

const shapeOf = (level: Level, scale: number) => {
  // Holes grow as the outside shrinks, so a ring stays a ring.
  const points = (loop: { x: number; y: number }[], k: number) => loop.map((p) => new THREE.Vector2(p.x * k, -p.y * k));
  const shape = new THREE.Shape(points(level.outline[0]!, scale));
  for (const hole of level.outline.slice(1)) shape.holes.push(new THREE.Path(points(hole, 2 - scale)));
  return shape;
};

/** Everything round and under the floor, and on top of its walls. */
export function buildShell(level: Level, seed: number, depth: number, wallTop: number) {
  const group = new THREE.Group();
  const kit = KITS[level.stop];
  const theme = THEMES[level.stop];
  const r = seeded(seed * 13 + 3);
  const loop = level.outline[0]!;
  const edges: Segment[] = loop.map((p, i) => {
    const q = loop[(i + 1) % loop.length]!;
    return { ax: p.x, ay: p.y, bx: q.x, by: q.y };
  });
  // Which side of the edge is outside depends on which way the loop runs.
  const turning = edges.reduce((sum, s) => sum + (s.ax * -s.by - s.bx * -s.ay), 0);
  const out = turning > 0 ? 1 : -1;
  const edge = (step: number) => walk(edges, step, out);
  const offset = (by: number) =>
    edges.map((s) => {
      const long = Math.hypot(s.bx - s.ax, s.by - s.ay) || 1;
      const nx = (out * (s.ay - s.by)) / long;
      const ny = (-out * (s.bx - s.ax)) / long;
      return { ax: s.ax + nx * by, ay: s.ay - ny * by, bx: s.bx + nx * by, by: s.by - ny * by };
    });

  batch(group, offset(RIM / 2), toon(kit.collar), RIM, 16, -22, 2.4);
  if (kit.seam) batch(group, offset(RIM * 0.72), flat(kit.seam), 4, 1.5, -6, 0);
  const moves = [kit.rim(group, edge, r)];

  const solid = level.walls.filter((w) => w.kind === "solid");
  moves.push(kit.wall(group, (step) => walk(solid, step), wallTop));

  // Two narrower tiers below the slab, so it reads as a thick floating thing.
  const side = new THREE.Color(theme.side);
  for (const [scale, top, tall, shade] of [[0.955, -depth, 34, 0.72], [0.89, -depth - 34, 30, 0.5]] as const) {
    const shape = shapeOf(level, scale);
    const tier = new THREE.ExtrudeGeometry(shape, { depth: tall, bevelEnabled: false });
    tier.translate(0, 0, top - tall);
    group.add(new THREE.Mesh(tier, toon(side.clone().multiplyScalar(shade))));
    const lip = edges.map((s) => ({ ax: s.ax * scale, ay: s.ay * scale, bx: s.bx * scale, by: s.by * scale }));
    batch(group, lip, flat(INK), 5, 5, top - tall - 2, 0);
  }

  // A hard shadow far below. It stays down and to the right as the floor turns.
  const shade = new THREE.Mesh(
    new THREE.ShapeGeometry(shapeOf(level, 0.97)),
    new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.22, depthWrite: false }),
  );
  group.add(shade);

  return {
    group,
    move(now: number, angle: number) {
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      shade.position.set(30 * c + 62 * s, 30 * s - 62 * c, -depth - 120);
      for (const move of moves) move?.(now);
    },
  };
}
