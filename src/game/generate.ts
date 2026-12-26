// Turns a recipe and a seed into a level: carves a maze, puts the ways in and
// out far apart, then places the fittings where the floor stays finishable.
// The campaign, the endless mode and the server all call this one function.
import type { BallId } from "./balls.ts";
import {
  BALLOON_RADIUS,
  BOMB_RADIUS,
  CRATE_HALF,
  SHOT_RADIUS,
  WALL_RADIUS,
  type Crate,
  type Gloom,
  type Level,
  type Point,
  type Shooter,
  type StopId,
  type Wall,
  type WallKind,
  type Zone,
  type ZoneKind,
} from "./level.ts";
import { dcos, dsin, len } from "./math.ts";
import { makeFloor, reachOf, rng, type Edge, type Shape } from "./maze.ts";
import { closest, createState, step } from "./sim.ts";

export type Recipe = {
  stop: StopId;
  shape: Shape;
  size: number;
  /** Share of spare walls knocked through, so there is more than one way. */
  braid: number;
  wisps: number;
  /** A daily room: shrines to take in turn, a spirit after each. */
  forms?: BallId[];
  /** A wall only this ball can pass stands on the way, after its shrine. */
  shrine?: BallId;
  /** Extra ways through for one ball. */
  shortcut?: BallId;
  /** A hidden charm, behind this ball's kind of wall. */
  charm?: BallId | "any";
  gloom?: number;
  patrol?: number;
  compass?: number;
  oneway?: number;
  lantern?: boolean;
  crumble?: number;
  bumpers?: number;
  boost?: number;
  fan?: number;
  water?: number;
  ice?: number;
  mud?: number;
  lava?: number;
  /** Fireball spitters and snowmen. */
  fire?: number;
  snow?: number;
  /** A big one that throws every way it can. */
  guardian?: "fire" | "snow";
  whirl?: number;
  beam?: number;
  hunter?: number; // its speed
  gust?: boolean;
  dark?: boolean;
  /** Bombs that roll with the turning, and balloons that drift against it. */
  bombs?: number;
  balloons?: number;
  magnet?: number;
  /** The danger an endless floor took from another world, for the host to name. */
  loan?: "bombs" | "balloons" | "magnet" | "lava" | "fire" | "snow" | "gust" | "whirl" | "beam" | "hunter" | "dark";
  /** A locked door on the way, and a key to find. */
  lock?: boolean;
};

export const BARRIER: Partial<Record<BallId, WallKind>> = { goro: "cracked", yurei: "paper", awa: "pit", mame: "grate", pyon: "hurdle" };

/** Every ball that could be on a floor, for the check that waiting is safe. */
const ALL_BALLS: BallId[] = ["pom", "goro", "yurei", "awa", "mame", "pyon", "kabu", "mochi"];

type Kind = WallKind | "open";

/** When the crates are due, in ticks: 15 and 30 seconds in. */
export const CRATE_TICKS = [15 * 120, 30 * 120];

export function generate(recipe: Recipe, seed: number, id: string, name: string, hint: string): Level | null {
  const r = rng(seed);
  const floor = makeFloor(recipe.shape, recipe.size, r);
  const n = floor.cells.length;
  const links: { to: number; edge: number }[][] = floor.cells.map(() => []);
  floor.edges.forEach((e, i) => {
    links[e.a]!.push({ to: e.b, edge: i });
    links[e.b]!.push({ to: e.a, edge: i });
  });
  const kinds: Kind[] = floor.edges.map(() => "solid");

  // Carve a maze: wander, knocking through, backing up when stuck.
  const seen = new Set([r.int(n)]);
  const stack = [...seen];
  while (stack.length) {
    const here = stack[stack.length - 1]!;
    const next = links[here]!.filter((l) => !seen.has(l.to));
    if (!next.length) {
      stack.pop();
      continue;
    }
    const step = r.pick(next);
    kinds[step.edge] = "open";
    seen.add(step.to);
    stack.push(step.to);
  }

  /** Cells reachable from one cell, with how far and by which doorway. */
  const spread = (from: number, pass: (kind: Kind, edge: number) => boolean) => {
    const dist = new Array<number>(n).fill(-1);
    const back = new Array<{ cell: number; edge: number } | null>(n).fill(null);
    dist[from] = 0;
    const queue = [from];
    for (let head = 0; head < queue.length; head++) {
      const here = queue[head]!;
      for (const { to, edge } of links[here]!) {
        if (dist[to] !== -1 || !pass(kinds[edge]!, edge)) continue;
        dist[to] = dist[here]! + 1;
        back[to] = { cell: here, edge };
        queue.push(to);
      }
    }
    return { dist, back };
  };
  const openOnly = (k: Kind) => k === "open";
  const farthest = (dist: number[], allow: (i: number) => boolean = () => true) =>
    dist.reduce((best, d, i) => (allow(i) && d > (dist[best] ?? -1) ? i : best), -1);

  // The start must have floor under it, so the ball waits where it is put.
  const grounded = (i: number) =>
    links[i]!.every(({ to, edge }) => kinds[edge] !== "open" || floor.cells[to]!.y < floor.cells[i]!.y + 20);
  const one = farthest(spread(r.int(n), openOnly).dist);
  const two = farthest(spread(one, openOnly).dist, grounded);
  if (two < 0) return null;
  const start = two;
  const goal = farthest(spread(start, openOnly).dist);
  const used = new Set([start, goal]);
  const degree = (i: number) => links[i]!.filter((l) => kinds[l.edge] === "open").length;

  // Wisps sit far from each other, preferably at the end of a passage.
  const wisps: number[] = [];
  for (let w = 0; w < (recipe.forms ? 0 : recipe.wisps); w++) {
    const away = [...used].map((u) => spread(u, openOnly).dist);
    let best = -1;
    let score = -1;
    for (let i = 0; i < n; i++) {
      if (used.has(i)) continue;
      const s = Math.min(...away.map((d) => d[i]!)) + (degree(i) === 1 ? 1.5 : 0) + r.random() * 0.5;
      if (s > score) [best, score] = [i, s];
    }
    if (best < 0) return null;
    wisps.push(best);
    used.add(best);
  }

  const pathEdges = (from: number, to: number) => {
    const { back } = spread(from, openOnly);
    const out: { edge: number; near: number; far: number }[] = [];
    for (let at = to; at !== from; ) {
      const b = back[at];
      if (!b) return [];
      out.unshift({ edge: b.edge, near: b.cell, far: at });
      at = b.cell;
    }
    return out;
  };

  // A daily room. The long way to the gate is cut into one stretch more than
  // there are shrines: each shrine stands in the stretch before the wall its
  // ball gets through, and each spirit in the stretch after.
  const forms: { cell: number; ball: BallId }[] = [];
  const route: number[] = [];
  let lockedAt = -1;
  let litBy = -1;
  if (recipe.forms) {
    const path = pathEdges(start, goal);
    const count = recipe.forms.length;
    if (path.length < 2 * count + 2) return null;
    const onPath = new Set([start, ...path.map((p) => p.far)]);
    const entries = [start];
    recipe.forms.forEach((id, k) => {
      const cut = path[Math.floor(((k + 1) * path.length) / (count + 1))]!;
      const gate = BARRIER[id];
      if (gate) kinds[cut.edge] = gate;
      entries.push(cut.far);
    });
    /** A free cell of one stretch: the farther from its way in, the likelier. */
    const within = (stretch: number) => {
      const { dist } = spread(entries[stretch]!, openOnly);
      const found = dist
        .map((d, i) => ({ i, score: d + (degree(i) === 1 && !onPath.has(i) ? 3 : 0) + r.random() * 2, d }))
        .filter((c) => c.d >= 1 && !used.has(c.i))
        .sort((a, b) => b.score - a.score)[0];
      if (found) used.add(found.i);
      return found?.i ?? -1;
    };
    for (let k = 0; k < count; k++) {
      const shrine = within(k);
      const wisp = within(k + 1);
      if (shrine < 0 || wisp < 0) return null;
      forms.push({ cell: shrine, ball: recipe.forms[k]! });
      wisps.push(wisp);
    }
    // A key or a lantern guards one spirit's dead end, and waits nearby.
    const guard = (kind: "locked" | "red") => {
      const open = wisps.map((cell, k) => ({ cell, k })).filter((w) => degree(w.cell) === 1 && !onPath.has(w.cell));
      if (!open.length) return null;
      const { cell, k } = r.pick(open);
      const way = links[cell]!.find((l) => kinds[l.edge] === "open")!;
      kinds[way.edge] = kind;
      const at = within(k + 1);
      return at < 0 ? null : { k, at };
    };
    const key = recipe.lock ? guard("locked") : undefined;
    const lamp = recipe.lantern ? guard("red") : undefined;
    if (key === null || lamp === null) return null;
    lockedAt = key?.at ?? -1;
    litBy = lamp?.at ?? -1;
    forms.forEach((form, k) => {
      route.push(form.cell);
      if (key?.k === k) route.push(key.at);
      if (lamp?.k === k) route.push(lamp.at);
      route.push(wisps[k]!);
    });
    route.push(goal);
  }

  // The maze is still a tree here, so one shut doorway splits it cleanly.
  let shrineCell = -1;
  const barrier = recipe.shrine ? BARRIER[recipe.shrine] : undefined;
  if (barrier) {
    const target = r.pick([...wisps, goal]);
    const path = pathEdges(start, target);
    if (path.length < 2) return null;
    const cut = path[1 + r.int(path.length - 1)]!;
    kinds[cut.edge] = barrier;
    const near = spread(start, openOnly).dist;
    const spots = near.map((d, i) => ({ d, i })).filter((c) => c.d >= 1 && !used.has(c.i));
    if (!spots.length) return null;
    shrineCell = r.pick(spots).i;
    used.add(shrineCell);
  } else if (recipe.shrine) {
    // Helmet and Mochi have no wall of their own: the shrine just stands somewhere.
    const near = spread(start, openOnly).dist;
    const spots = near.map((d, i) => ({ d, i })).filter((c) => c.d >= 1 && !used.has(c.i));
    if (!spots.length) return null;
    shrineCell = r.pick(spots).i;
    used.add(shrineCell);
  }

  let switchCell = litBy;
  if (recipe.lantern && !recipe.forms) {
    const target = r.pick([...wisps, goal]);
    const path = pathEdges(start, target).filter((p) => p.near !== start);
    // A target behind the ball wall has no open path; skip the lantern then.
    const all = path.length ? path : pathEdges(start, r.pick(wisps)).filter((p) => p.near !== start);
    if (all.length) {
      const cut = r.pick(all);
      kinds[cut.edge] = "red";
      const near = spread(start, openOnly).dist;
      const spots = near.map((d, i) => ({ d, i })).filter((c) => c.d >= 1 && !used.has(c.i));
      if (!spots.length) return null;
      switchCell = spots.sort((a, b) => b.d - a.d || a.i - b.i)[r.int(Math.min(3, spots.length))]!.i;
      used.add(switchCell);
    }
  }

  let keyCell = lockedAt;
  if (recipe.lock && !recipe.forms) {
    const path = pathEdges(start, goal).filter((p) => p.near !== start);
    if (!path.length) return null;
    const cut = path[r.int(path.length)]!;
    kinds[cut.edge] = "locked";
    const near = spread(start, openOnly).dist;
    const spots = near.map((d, i) => ({ d, i })).filter((c) => c.d >= 1 && !used.has(c.i));
    if (!spots.length) return null;
    keyCell = spots.sort((a, b) => b.d - a.d || a.i - b.i)[r.int(Math.min(3, spots.length))]!.i;
    used.add(keyCell);
  }

  // Extra doorways, but never one that walks round a shut door.
  const side = new Array<number>(n).fill(-1);
  let sides = 0;
  for (let i = 0; i < n; i++) {
    if (side[i] !== -1) continue;
    spread(i, openOnly).dist.forEach((d, j) => d >= 0 && (side[j] = sides));
    sides++;
  }
  const spare = r.shuffle(floor.edges.map((_, i) => i).filter((i) => kinds[i] === "solid"));
  let extra = Math.round(spare.length * recipe.braid);
  for (const i of spare) {
    const e = floor.edges[i]!;
    if (extra > 0 && side[e.a] === side[e.b]) {
      kinds[i] = "open";
      extra--;
    }
  }

  const free = (i: number) => !used.has(i);
  /** Is there still a way round if this doorway is shut? */
  const looped = (edge: number) => {
    const e = floor.edges[edge]!;
    return spread(e.a, (k, i) => k === "open" && i !== edge).dist[e.b]! >= 0;
  };
  const doors = () => r.shuffle(floor.edges.map((_, i) => i).filter((i) => kinds[i] === "open" && floor.edges[i]!.a !== start && floor.edges[i]!.b !== start));

  if (switchCell >= 0) {
    const loop = doors().find(looped);
    if (loop !== undefined) kinds[loop] = "blue";
  }
  if (recipe.shortcut && BARRIER[recipe.shortcut]) {
    const walls = r.shuffle(floor.edges.map((_, i) => i).filter((i) => kinds[i] === "solid"));
    for (const i of walls.slice(0, 2)) kinds[i] = BARRIER[recipe.shortcut]!;
  }

  let charm: { cell: number; ball: BallId | null } | null = null;
  if (recipe.charm) {
    const ball = recipe.charm === "any" ? null : recipe.charm;
    const ends = r.shuffle(floor.cells.map((_, i) => i).filter((i) => free(i) && degree(i) === 1));
    const cell = ends[0] ?? r.shuffle(floor.cells.map((_, i) => i).filter(free))[0];
    if (cell === undefined) return null;
    used.add(cell);
    if (ball && degree(cell) === 1) kinds[links[cell]!.find((l) => kinds[l.edge] === "open")!.edge] = BARRIER[ball]!;
    charm = { cell, ball };
  }

  for (let k = 0; k < (recipe.compass ?? 0); k++) {
    const door = doors()[0];
    if (door !== undefined) kinds[door] = "compass";
  }
  const oneways = new Map<number, number>(); // edge -> the cell you may enter from
  for (let k = 0; k < (recipe.oneway ?? 0); k++) {
    const door = doors().find(looped);
    if (door === undefined) continue;
    const near = spread(start, openOnly).dist;
    const e = floor.edges[door]!;
    kinds[door] = "oneway";
    oneways.set(door, (near[e.a]! >= 0 ? near[e.a]! : 99) <= (near[e.b]! >= 0 ? near[e.b]! : 99) ? e.a : e.b);
  }

  // Can each target be reached at all, in the order a player would go?
  let ball: BallId = "pom";
  let lit = false;
  let keyed = false;
  const pass = (k: Kind) =>
    k === "open" || k === "compass" || k === "oneway" ||
    (k === "red" ? lit : k === "blue" ? !lit : k === "locked" ? keyed : recipe.forms ? k === BARRIER[ball] : k === barrier && ball === recipe.shrine);
  let here = start;
  const visit = (cell: number) => {
    const ok = spread(here, pass).dist[cell]! >= 0;
    here = cell;
    return ok;
  };
  for (const cell of route) {
    if (!visit(cell)) return null;
    ball = forms.find((f) => f.cell === cell)?.ball ?? ball;
    if (cell === switchCell) lit = true;
    if (cell === keyCell) keyed = true;
  }
  if (recipe.forms) {
    // Walked above, in order.
  } else if (shrineCell >= 0) {
    if (!visit(shrineCell)) return null;
    ball = recipe.shrine!;
  }
  if (switchCell >= 0 && !recipe.forms) {
    if (!visit(switchCell)) return null;
    lit = true;
  }
  if (keyCell >= 0 && !recipe.forms) {
    if (!visit(keyCell)) return null;
    keyed = true;
  }
  if (!recipe.forms && ![...wisps, goal].every(visit)) return null;

  const at = (i: number): Point => ({ x: floor.cells[i]!.x, y: floor.cells[i]!.y });
  /** Toward a shut side of a cell, so something can sit against that wall. */
  const against = (i: number, inset: number): Point => {
    const shut = links[i]!.filter((l) => kinds[l.edge] === "solid").map((l) => floor.edges[l.edge]!);
    const c = floor.cells[i]!;
    const to = shut.length ? r.pick(shut) : { mx: c.x + floor.cellSize / 2, my: c.y };
    const d = len(to.mx - c.x, to.my - c.y) || 1;
    const reach = Math.max(0, Math.min(d, floor.cellSize / 2) - WALL_RADIUS - inset);
    return { x: c.x + ((to.mx - c.x) / d) * reach, y: c.y + ((to.my - c.y) / d) * reach };
  };
  const spots = r.shuffle(floor.cells.map((_, i) => i).filter(free));
  const take = () => spots.pop();
  const each = <T>(count: number | undefined, make: (cell: number) => T) => {
    const out: T[] = [];
    for (let k = 0; k < (count ?? 0); k++) {
      const cell = take();
      if (cell !== undefined) out.push(make(cell));
    }
    return out;
  };

  const glooms: Gloom[] = each(recipe.gloom, (cell) => {
    const p = against(cell, 13);
    return { ...p, r: 14, bx: p.x, by: p.y, period: 0, offset: 0 };
  });
  glooms.push(
    ...each(recipe.patrol, (cell) => {
      const way = r.pick(links[cell]!.filter((l) => kinds[l.edge] === "open"));
      const a = at(cell);
      const b = way ? at(way.to) : a;
      return { ...a, r: 14, bx: (a.x + b.x) / 2, by: (a.y + b.y) / 2, period: 2.2 + r.int(3) * 0.4, offset: r.int(20) / 10 };
    }),
  );

  const zone = (kind: ZoneKind, cell: number): Zone => {
    const a = at(cell);
    const ways = links[cell]!.filter((l) => kinds[l.edge] === "open");
    const to = ways.length ? at(r.pick(ways).to) : { x: a.x + 1, y: a.y };
    const d = len(to.x - a.x, to.y - a.y) || 1;
    const timed = kind === "fan";
    return {
      ...a, kind, r: floor.cellSize * (kind === "ice" ? 0.62 : 0.48),
      dx: (to.x - a.x) / d, dy: (to.y - a.y) / d,
      period: timed ? 3 : 0, on: timed ? 1.4 : 0, offset: timed ? r.int(15) / 10 : 0,
    };
  };
  const zones: Zone[] = (["boost", "fan", "water", "ice", "mud"] as const).flatMap((kind) => each(recipe[kind], (cell) => zone(kind, cell)));
  const bumpers = each(recipe.bumpers, (cell) => against(cell, 14));
  const crumbles = each(recipe.crumble, at).slice(0, 8);

  const walls: Wall[] = floor.border.map((s) => ({ ...s, kind: "solid", nx: 0, ny: 0, mx: 0, my: 0, bit: 0 }));
  let cracks = 0;
  floor.edges.forEach((edge: Edge, i) => {
    let kind = kinds[i]!;
    if (kind === "open") return;
    if (kind === "cracked" && cracks > 30) kind = "solid";
    let nx = 0;
    let ny = 0;
    if (kind === "compass" || kind === "oneway") {
      const from = floor.cells[kind === "oneway" ? oneways.get(i)! : edge.a]!;
      const d = len(edge.mx - from.x, edge.my - from.y) || 1;
      const px = (edge.mx - from.x) / d;
      const py = (edge.my - from.y) / d;
      // A compass door's arrow lies along the door, so it works both ways.
      const flip = r.int(2) ? 1 : -1;
      [nx, ny] = kind === "oneway" ? [px, py] : [-py * flip, px * flip];
    }
    const bit = kind === "cracked" ? 1 << cracks++ : 0;
    for (const s of edge.segments) walls.push({ ...s, kind, nx, ny, mx: edge.mx, my: edge.my, bit });
  });

  // New hazards are placed last, so floors without them carve as they always did.
  const home = at(start);
  const lava = each(recipe.lava, (cell) => ({ ...at(cell), r: floor.cellSize * 0.34, period: 3.6, on: 1.5, offset: r.int(24) / 10 }));

  /** How far something of a shot's size flies before it meets a wall. */
  const flight = (x: number, y: number, dx: number, dy: number, most: number) => {
    let d = 0;
    while (d < most) {
      const px = x + dx * (d + 4);
      const py = y + dy * (d + 4);
      if (walls.some((w) => closest(w, px, py).d < WALL_RADIUS + SHOT_RADIUS - 4)) break;
      d += 4;
    }
    return d;
  };
  /** The ways a thrower in this cell can aim, longest first, never at the start. */
  const aims = (cell: number) => {
    const a = at(cell);
    return links[cell]!
      .filter((l) => kinds[l.edge] === "open")
      .map((l) => {
        const to = at(l.to);
        const d = len(to.x - a.x, to.y - a.y) || 1;
        const dx = (to.x - a.x) / d;
        const dy = (to.y - a.y) / d;
        // Stand back against whatever is behind.
        const back = flight(a.x, a.y, -dx, -dy, floor.cellSize / 2);
        const x = a.x - dx * back;
        const y = a.y - dy * back;
        return { x, y, dx, dy, range: flight(x, y, dx, dy, 520) };
      })
      .filter((s) => s.range > 70 && closest({ ax: s.x, ay: s.y, bx: s.x + s.dx * s.range, by: s.y + s.dy * s.range }, home.x, home.y).d > 50)
      .sort((p, q) => q.range - p.range);
  };
  const shooters: Shooter[] = [];
  const throwers = (count: number | undefined, kind: Shooter["kind"]) => {
    for (let k = 0; k < (count ?? 0); k++) {
      const found = spots.findIndex((cell) => aims(cell).length);
      if (found < 0) return;
      const [cell] = spots.splice(found, 1);
      shooters.push({ ...aims(cell!)[0]!, speed: kind === "fire" ? 190 : 170, period: 2.8 + r.int(3) * 0.4, offset: 1 + r.int(20) / 10, kind, guardian: false });
    }
  };
  throwers(recipe.fire, "fire");
  throwers(recipe.snow, "snow");
  if (recipe.guardian) {
    // The keeper takes the open cell with the most ways out, and throws them in turn.
    const found = spots.map((cell) => ({ cell, ways: aims(cell) })).sort((a, b) => b.ways.length - a.ways.length || a.cell - b.cell)[0];
    if (!found?.ways.length) return null;
    spots.splice(spots.indexOf(found.cell), 1);
    const here = at(found.cell);
    found.ways.slice(0, 4).forEach((way, i, all) => {
      const d = len(here.x - way.x, here.y - way.y);
      shooters.push({ ...way, x: here.x, y: here.y, range: way.range - d, speed: 165, period: 3.6, offset: 1.2 + (i * 3.6) / all.length, kind: recipe.guardian!, guardian: true });
    });
  }
  const whirls = each(recipe.whirl, at);
  const away = (i: number) => len(floor.cells[i]!.x - home.x, floor.cells[i]!.y - home.y);
  const beams = spots
    .filter((i) => away(i) > floor.cellSize * 1.6 + 40)
    .slice(0, recipe.beam ?? 0)
    .map((i) => ({ ...at(i), length: floor.cellSize * 1.3, speed: (r.int(2) ? 1 : -1) * (0.8 + r.int(3) * 0.2), offset: r.int(60) / 10 }));
  const lair = floor.cells.map((_, i) => i).reduce((best, i) => (away(i) > away(best) ? i : best), start);
  const hunter = recipe.hunter ? { ...at(lair), speed: recipe.hunter } : null;
  if (hunter && away(lair) < 190) return null;

  // Newer things again go after the older ones, for the same reason.
  each(recipe.magnet, (cell) => zones.push({ ...at(cell), kind: "magnet", r: floor.cellSize * 0.62, dx: 0, dy: 0, period: 0, on: 0, offset: 0 }));
  // Well away from the start, the farthest places first taken at random.
  const distant = (count: number | undefined) => {
    const out: Point[] = [];
    for (let k = 0; k < (count ?? 0); k++) {
      const found = spots.findIndex((i) => away(i) > floor.cellSize * 1.6);
      if (found < 0) break;
      out.push(at(spots.splice(found, 1)[0]!));
    }
    return out;
  };
  const bombs = distant(recipe.bombs);
  const balloons = distant(recipe.balloons);
  // A small floor may have no room for them; a floor without them is not this floor.
  if (bombs.length < (recipe.bombs ?? 0) || balloons.length < (recipe.balloons ?? 0)) return null;

  // Helping crates for the round floors, where it is easy to circle without
  // end. Picked without the dice, so floors carve as they did.
  const crates: Crate[] = [];
  if (floor.round) {
    const ringOf = (p: Point) => Math.round(len(p.x, p.y) / floor.cellSize);
    const items = [at(start), at(goal), ...wisps.map(at), ...glooms, ...glooms.map((g) => ({ x: g.bx, y: g.by })), ...bumpers, ...crumbles, ...lava, ...whirls, ...bombs, ...balloons];
    if (keyCell >= 0) items.push(at(keyCell));
    if (charm) items.push(at(charm.cell));
    if (shrineCell >= 0) items.push(at(shrineCell));
    items.push(...forms.map((f) => at(f.cell)));
    if (switchCell >= 0) items.push(at(switchCell));
    const spotsAt = floor.cells.flatMap((cell, i) => {
      const ring = ringOf(cell);
      if (ring === 0) return [];
      // Against the outer wall, to one side of the cell's middle or the other.
      const mid = len(cell.x, cell.y);
      const radius = mid + floor.cellSize / 2 - WALL_RADIUS - CRATE_HALF;
      // A way inward is where a ball lifted by the crate can go.
      const inward = links[i]!.some((l) => kinds[l.edge] === "open" && len(floor.cells[l.to]!.x, floor.cells[l.to]!.y) < mid - 1);
      return [0.3, -0.3].flatMap((lean) => {
        const cos = dcos(lean);
        const sin = dsin(lean);
        const ux = (cell.x * cos - cell.y * sin) / mid;
        const uy = (cell.x * sin + cell.y * cos) / mid;
        const x = ux * radius;
        const y = uy * radius;
        // Only where there really is a wall behind it.
        const backed = walls.some((w) => w.kind === "solid" && closest(w, x + ux * (CRATE_HALF + WALL_RADIUS), y + uy * (CRATE_HALF + WALL_RADIUS)).d < 6);
        const free = !items.some((p) => len(p.x - x, p.y - y) < 60) && !shooters.some((s) => closest({ ax: s.x, ay: s.y, bx: s.x + s.dx * s.range, by: s.y + s.dy * s.range }, x, y).d < CRATE_HALF + SHOT_RADIUS);
        return backed && free ? [{ x, y, ux, uy, ring, inward }] : [];
      });
    });
    for (const due of CRATE_TICKS) {
      const score = (p: (typeof spotsAt)[number]) =>
        (p.inward ? 1e4 : 0) + (crates.some((c) => ringOf(c) === p.ring) ? 0 : 5e3) + Math.min(...[home, ...crates].map((q) => len(p.x - q.x, p.y - q.y)));
      const pick = spotsAt.filter((p) => !crates.some((c) => len(p.x - c.x, p.y - c.y) < 100)).sort((a, b) => score(b) - score(a))[0];
      if (!pick) break;
      const { x, y, ux, uy } = pick;
      // The sides sit inside the drawing by a wall's thickness, so it feels its size.
      const h = CRATE_HALF - WALL_RADIUS;
      const corner = (u: number, v: number) => ({ x: x + (ux * u - uy * v) * h, y: y + (uy * u + ux * v) * h });
      const corners = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
      const sides = corners.map((a, i): Wall => {
        const b = corners[(i + 1) % 4]!;
        return { ax: a.x, ay: a.y, bx: b.x, by: b.y, kind: "solid", nx: 0, ny: 0, mx: 0, my: 0, bit: 0 };
      });
      crates.push({ x, y, ux, uy, at: due, sides });
    }
  }

  const level: Level = {
    id, name, stop: recipe.stop, hint, seed,
    round: floor.round,
    outline: floor.outline,
    reach: reachOf(floor),
    walls,
    posts: floor.posts,
    start: at(start),
    goal: at(goal),
    wisps: wisps.map(at),
    charm: charm ? { ...at(charm.cell), ball: charm.ball } : null,
    shrine: shrineCell >= 0 ? { ...at(shrineCell), ball: recipe.shrine! } : null,
    switchAt: switchCell >= 0 ? at(switchCell) : null,
    glooms,
    crumbles,
    bumpers,
    zones,
    lava,
    shooters,
    whirls,
    beams,
    hunter,
    gust: recipe.gust ? { period: 4.5, on: 1.5, force: 430 } : null,
    dark: recipe.dark ? { period: 7, off: 2.6 } : null,
    crates,
    bombs,
    balloons,
    keyAt: keyCell >= 0 ? at(keyCell) : null,
    ...(recipe.forms ? { shrines: forms.map((f) => ({ ...at(f.cell), ball: f.ball })), route: route.map(at) } : {}),
  };

  // A floor with bombs or balloons must not hurt a ball that is only waiting.
  if (bombs.length || balloons.length) {
    for (const id of ALL_BALLS) {
      const state = createState(level, id);
      for (let t = 0; t < 360; t++) step(level, state, 0);
      if (state.status !== "playing" || state.gone) return null;
    }
  }
  return level;
}
