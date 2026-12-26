// A search that plays a level with the real rules. Proves a level can be
// finished, for the campaign script and for each endless floor before you
// reach it.
import { BALLS, type BallId } from "./balls.ts";
import { WALL_RADIUS, type Level, type Point } from "./level.ts";
import { record, type Replay } from "./replay.ts";
import { cloneState, createState, DT, mazeAngle, step, closest, type Input, type State } from "./sim.ts";

const CELL = 10;

/** Walking distance from anywhere to a target, for this ball and switch. */
function fields(level: Level) {
  const half = Math.ceil(level.reach / CELL) + 2;
  const size = half * 2;
  const index = (x: number, y: number) => (Math.floor(y / CELL) + half) * size + Math.floor(x / CELL) + half;
  const blocked = new Map<string, Uint8Array>();
  const cache = new Map<string, Float64Array>();

  const obstacles = (id: BallId, lit: boolean, landed: number, keyed: boolean) => {
    const k = `${id}${lit}${landed}${keyed}`;
    let grid = blocked.get(k);
    if (grid) return grid;
    grid = new Uint8Array(size * size);
    const ball = BALLS[id];
    const passes = { paper: ball.drifts, grate: ball.squeezes, hurdle: ball.hops, pit: ball.floats, cracked: ball.smashes, red: lit, blue: !lit, compass: true, oneway: true, solid: false, locked: keyed };
    const reach = Math.min(ball.radius, 14) + WALL_RADIUS - 3;
    const crates = level.crates.flatMap((c, i) => (landed & (1 << i) ? c.sides : []));
    for (const wall of [...level.walls, ...crates]) {
      if (passes[wall.kind]) continue;
      for (let y = Math.min(wall.ay, wall.by) - reach; y <= Math.max(wall.ay, wall.by) + reach + CELL; y += CELL)
        for (let x = Math.min(wall.ax, wall.bx) - reach; x <= Math.max(wall.ax, wall.bx) + reach + CELL; x += CELL) {
          const i = index(x, y);
          const cx = ((i % size) - half + 0.5) * CELL;
          const cy = (Math.floor(i / size) - half + 0.5) * CELL;
          if (closest(wall, cx, cy).d < reach) grid[i] = 1;
        }
    }
    blocked.set(k, grid);
    return grid;
  };

  return (target: Point, id: BallId, lit: boolean, landed = 0, keyed = true) => {
    const k = `${target.x},${target.y},${id},${lit},${landed},${keyed}`;
    let dist = cache.get(k);
    if (!dist) {
      const grid = obstacles(id, lit, landed, keyed);
      dist = new Float64Array(size * size).fill(Infinity);
      const queue = [index(target.x, target.y)];
      dist[queue[0]!] = 0;
      for (let head = 0; head < queue.length; head++) {
        const at = queue[head]!;
        for (const n of [at - 1, at + 1, at - size, at + size]) {
          if (dist[n] === Infinity && !grid[n]) {
            dist[n] = dist[at]! + CELL;
            queue.push(n);
          }
        }
      }
      cache.set(k, dist);
    }
    const found = dist;
    return (x: number, y: number) => found[index(x, y)] ?? Infinity;
  };
}

type Goal = { at: Point; met: (s: State) => boolean };
type Node = { state: State; input: Input; parent: Node | null };

export function solve(
  level: Level,
  { ball = "pom" as BallId, charm = false, width = 700, maxSeconds = 60, hold = 12 } = {},
): Replay | null {
  const field = fields(level);
  const shrine = level.shrine;
  const lantern = level.switchAt;
  const first: Goal[] = [];
  if (charm && level.charm) first.push({ at: level.charm, met: (s) => s.charm });
  if (shrine) first.push({ at: shrine, met: (s) => s.ball === shrine.ball });
  if (lantern) first.push({ at: lantern, met: (s) => s.lit });
  const lock = level.keyAt;
  if (lock) first.push({ at: lock, met: (s) => s.keyed });

  // A daily room says its own order.
  const forms = level.shrines ?? [];
  const rank = (id: BallId) => forms.findIndex((f) => f.ball === id);
  const waypoint = (p: Point): Goal => {
    const same = (q: Point | null) => !!q && q.x === p.x && q.y === p.y;
    const form = forms.findIndex(same);
    if (form >= 0) return { at: p, met: (s) => rank(s.ball) >= form };
    if (same(level.keyAt)) return { at: p, met: (s) => s.keyed };
    if (same(level.switchAt)) return { at: p, met: (s) => s.lit };
    const wisp = level.wisps.findIndex(same);
    if (wisp >= 0) return { at: p, met: (s) => (s.wisps & (1 << wisp)) !== 0 };
    return { at: p, met: (s) => s.status === "won" };
  };
  // The order to gather wisps in: the shortest tour that ends at the way out.
  const after = shrine?.ball ?? ball;
  const lit = !!lantern;
  const from = first.at(-1)?.at ?? level.start;
  const between = (a: Point, b: Point) => field(b, after, lit)(a.x, a.y);
  let best: number[] = level.wisps.map((_, i) => i);
  let shortest = Infinity;
  const order = (left: number[], done: number[], here: Point, cost: number) => {
    if (cost >= shortest) return;
    if (!left.length) {
      const total = cost + between(here, level.goal);
      if (total < shortest) [shortest, best] = [total, done];
      return;
    }
    for (const i of left) order(left.filter((j) => j !== i), [...done, i], level.wisps[i]!, cost + between(here, level.wisps[i]!));
  };
  if (!level.route) order(best, [], from, 0);

  const goals: Goal[] = level.route?.map(waypoint) ?? [
    ...first,
    ...best.map((i) => ({ at: level.wisps[i]!, met: (s: State) => (s.wisps & (1 << i)) !== 0 })),
    { at: level.goal, met: (s) => s.status === "won" },
  ];
  // Distance still to walk after reaching each goal.
  const rest = new Array<number>(goals.length).fill(0);
  for (let i = goals.length - 2; i >= 0; i--) {
    // In a daily room each stretch is walked by the ball of the last shrine.
    const taken = level.route ? forms.filter((f) => goals.slice(0, i + 1).some((g) => g.at.x === f.x && g.at.y === f.y)).at(-1)?.ball : undefined;
    const d = level.route ? field(goals[i + 1]!.at, taken ?? ball, true)(goals[i]!.at.x, goals[i]!.at.y) : between(goals[i]!.at, goals[i + 1]!.at);
    rest[i] = rest[i + 1]! + (Number.isFinite(d) ? d : 400);
  }
  const score = (s: State) => {
    let stage = 0;
    while (stage < goals.length - 1 && goals[stage]!.met(s)) stage++;
    const d = field(goals[stage]!.at, s.ball, s.lit, s.crates, s.keyed)(s.x, s.y);
    return (Number.isFinite(d) ? d : 3000) + rest[stage]! + (goals.length - stage) * 60;
  };

  const periods = [
    ...level.glooms.map((g) => g.period),
    ...level.zones.map((z) => z.period),
    ...level.lava.map((l) => l.period),
    ...level.shooters.map((s) => s.period),
    ...level.beams.map((b) => 6.283 / Math.abs(b.speed)),
    level.gust ? level.gust.period * 2 : 0,
  ].filter(Boolean);
  const period = periods.length ? Math.max(...periods) : 0;
  const compass = level.walls.some((w) => w.kind === "compass");
  const key = (s: State) =>
    [
      Math.round(s.x / 14), Math.round(s.y / 14), Math.round(s.vx / 80), Math.round(s.vy / 80),
      Math.round((mazeAngle(s) % 6.283) / (compass ? 0.3 : 0.2)), s.ball, s.wisps, s.lit, s.smashed, s.crumbled, s.charm, s.crates,
      period ? Math.floor(((s.tick * DT) % period) / 0.3) : 0,
      s.flipped > 0, s.keyed, s.gone,
      s.foes.map((v, i) => (i % 4 < 2 ? Math.round(v / 40) : 0)).join(),
      level.hunter ? `${Math.round(s.hx / 40)},${Math.round(s.hy / 40)}` : "",
    ].join();

  let beam: Node[] = [{ state: createState(level, ball), input: 0, parent: null }];
  const seen = new Set<string>();
  for (let depth = 0; depth < (maxSeconds * 120) / hold; depth++) {
    const next: { node: Node; score: number }[] = [];
    for (const node of beam) {
      for (const input of [-1, 0, 1] as const) {
        const state = cloneState(node.state);
        for (let i = 0; i < hold && state.status === "playing"; i++) step(level, state, input);
        const child = { state, input, parent: node };
        if (state.status === "won" && (!charm || state.charm)) {
          const inputs: Input[] = [];
          for (let at: Node = child; at.parent; at = at.parent) inputs.push(at.input);
          const replay: Replay = [];
          for (const i of inputs.reverse()) record(replay, i, hold);
          return replay;
        }
        if (state.status !== "playing") continue;
        const k = key(state);
        if (seen.has(k)) continue;
        seen.add(k);
        next.push({ node: child, score: score(state) });
      }
    }
    if (!next.length) return null;
    // Keep the closest, but spread across the maze so dead ends don't take over.
    next.sort((a, b) => a.score - b.score);
    const perPlace = new Map<string, number>();
    beam = [];
    for (const { node } of next) {
      const s = node.state;
      const place = `${Math.round(s.x / 55)},${Math.round(s.y / 55)},${s.ball},${s.wisps},${s.lit},${s.smashed},${s.keyed},${s.gone}`;
      const count = perPlace.get(place) ?? 0;
      if (count >= width / 25) continue;
      perPlace.set(place, count + 1);
      beam.push(node);
      if (beam.length >= width) break;
    }
  }
  return null;
}

