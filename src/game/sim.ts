// The whole game rules.
//
// Everything is in the board's own axes: walls never move, and turning the
// board only changes which way is down. Deterministic at 120 Hz, so a recorded
// run replays the same in the browser and on the server.
import { BALLS, type BallId, type BallType } from "./balls.ts";
import {
  BALLOON_RADIUS,
  BLAST_RADIUS,
  BOMB_RADIUS,
  BUMPER_RADIUS,
  CRATE_HALF,
  CRUMBLE_RADIUS,
  HUNTER_RADIUS,
  SHOT_RADIUS,
  WALL_RADIUS,
  WHIRL_RADIUS,
  shrinesOf,
  type Beam,
  type Crate,
  type Level,
  type Segment,
  type Shooter,
  type Wall,
  type Zone,
  type ZoneKind,
} from "./level.ts";
import { PI, dcos, dsin, len } from "./math.ts";

export const HZ = 120;
export const DT = 1 / HZ;
/** Turn speeds the player can choose, in degrees per second. */
export const TURN_SPEEDS = [120, 150, 180, 210, 240] as const;
export const DEFAULT_TURN_SPEED = 180;
export const GRAVITY = 705;
export const ROLLING = 5 / 7; // a ball rolling on a wall speeds up this much slower
export const ROLL_RESISTANCE = 38;
const MAX_SPEED = 1100;
const BOOST_PUSH = 1100;
const BOOST_TOP = 600;
const FAN_PUSH = 1100;
const PICKUP = 18;
const GOAL_RADIUS = 36;
const PIT_RADIUS = 12;
const COMPASS_CONE = 0.55;
const SMASH_SPEED = 130;
const SHOVE = 380; // speed a snowball leaves you with
export const BEAM_WIDTH = 6;
const MAGNET_PULL = 520;
/** A bomb or balloon hitting a wall faster than this goes off. */
const FUSE_SPEED = 470;
/** A clinging ball holds on while gravity pulls it off by less than this. */
const GRIP = 0.72;
/** How long a whirlpool keeps turning backwards, in ticks. */
export const WHIRL_TICKS = 6 * 120;

export type Input = -1 | 0 | 1;
export type Status = "playing" | "won" | "dead";
export type Cause = "gloom" | "fall" | "time" | "lava" | "fire" | "beam" | "hunter" | "bomb" | "balloon";

export type State = {
  tick: number;
  turns: number; // net ticks of rotation
  speed: number; // turn speed, radians per second
  x: number;
  y: number;
  vx: number;
  vy: number;
  ball: BallId;
  wisps: number; // one bit per wisp gathered
  charm: boolean;
  lit: boolean; // the lantern switch
  onSwitch: boolean;
  smashed: number; // one bit per cracked wall broken
  crumbled: number; // one bit per floor tile fallen
  standing: number; // the tile underfoot, or -1
  flipped: number; // ticks left of backwards turning
  onWhirl: boolean;
  hx: number; // where the hunter is
  hy: number;
  crates: number; // one bit per crate landed
  /** x, y, vx, vy of every bomb, then of every balloon. */
  foes: number[];
  gone: number; // one bit per bomb or balloon that has gone off
  keyed: boolean; // the key is in hand
  status: Status;
  cause: Cause | null;
  // Set for one tick, for sound and effects.
  impact: number;
  bumped: number;
  smash: boolean;
  morphed: boolean;
  dropped: number; // the crate that landed, or -1
  blast: number; // the bomb or balloon that just went off, or -1
  zone: ZoneKind | null;
};

/** How far the board has turned, clockwise on screen, in radians. */
export const mazeAngle = (s: { turns: number; speed: number }) => s.turns * s.speed * DT;

export function createState(level: Level, ball: BallId = "pom", turnSpeed: number = DEFAULT_TURN_SPEED): State {
  const state: State = {
    tick: 0,
    turns: 0,
    speed: (turnSpeed * PI) / 180,
    x: level.start.x,
    y: level.start.y,
    vx: 0,
    vy: 0,
    ball,
    wisps: 0,
    charm: false,
    lit: false,
    onSwitch: false,
    smashed: 0,
    crumbled: 0,
    standing: -1,
    flipped: 0,
    onWhirl: false,
    hx: level.hunter?.x ?? 0,
    hy: level.hunter?.y ?? 0,
    crates: 0,
    foes: [...level.bombs, ...level.balloons].flatMap((p) => [p.x, p.y, 0, 0]),
    gone: 0,
    keyed: false,
    status: "playing",
    cause: null,
    impact: 0,
    bumped: -1,
    smash: false,
    morphed: false,
    dropped: -1,
    blast: -1,
    zone: null,
  };
  // Start already resting on the floor, not dropping onto it.
  for (let i = 0; i < HZ; i++) {
    fall(level, state, 0);
    for (let k = 0; k * 4 < state.foes.length; k++) drift(level, state, k, 0);
  }
  state.vx = state.vy = state.impact = 0;
  for (let k = 0; k * 4 < state.foes.length; k++) state.foes[k * 4 + 2] = state.foes[k * 4 + 3] = 0;
  return state;
}

export const cloneState = (s: State): State => (s.foes.length ? { ...s, foes: s.foes.slice() } : { ...s });

// Walls are looked up by square, so a big maze costs no more than a small one.
const BUCKET = 100;
const buckets = new WeakMap<Level, Map<number, Wall[]>>();
const bucketKey = (cx: number, cy: number) => (cx + 64) * 128 + cy + 64;

function wallsNear(level: Level, x: number, y: number): Wall[] {
  let map = buckets.get(level);
  if (!map) {
    map = new Map();
    const pad = 34;
    for (const wall of level.walls) {
      const x0 = Math.floor((Math.min(wall.ax, wall.bx) - pad) / BUCKET);
      const x1 = Math.floor((Math.max(wall.ax, wall.bx) + pad) / BUCKET);
      const y0 = Math.floor((Math.min(wall.ay, wall.by) - pad) / BUCKET);
      const y1 = Math.floor((Math.max(wall.ay, wall.by) + pad) / BUCKET);
      for (let cx = x0; cx <= x1; cx++)
        for (let cy = y0; cy <= y1; cy++) {
          const k = bucketKey(cx, cy);
          const list = map.get(k);
          if (list) list.push(wall);
          else map.set(k, [wall]);
        }
    }
    buckets.set(level, map);
  }
  return map.get(bucketKey(Math.floor(x / BUCKET), Math.floor(y / BUCKET))) ?? [];
}

/** Closest point of a segment to (px, py), and its distance. */
export function closest(s: Segment, px: number, py: number) {
  const dx = s.bx - s.ax;
  const dy = s.by - s.ay;
  const l2 = dx * dx + dy * dy;
  let t = l2 === 0 ? 0 : ((px - s.ax) * dx + (py - s.ay) * dy) / l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = s.ax + dx * t;
  const y = s.ay + dy * t;
  return { x, y, d: len(px - x, py - y) };
}

export function timedOn(z: { period: number; on: number; offset: number }, time: number) {
  const phase = (time - z.offset) % z.period;
  return time >= z.offset && phase < z.on;
}

/** The blizzard's push right now: positive is to the right of the screen. */
export function gustAt(level: Level, time: number) {
  const g = level.gust;
  if (!g) return 0;
  const phase = time % (g.period * 2);
  const half = phase % g.period;
  // Each cycle ends in the gust, so there is warning before the first one.
  if (half < g.period - g.on) return 0;
  return phase < g.period ? g.force : -g.force;
}

/** Where a shot is along its line, or null between shots. */
export function shotAt(s: Shooter, time: number) {
  if (time < s.offset) return null;
  const d = ((time - s.offset) % s.period) * s.speed;
  return d <= s.range ? { x: s.x + s.dx * d, y: s.y + s.dy * d } : null;
}

/** The far end of a sweeping beam. */
export function beamEnd(b: Beam, time: number) {
  const a = b.offset + b.speed * time;
  return { x: b.x + dcos(a) * b.length, y: b.y + dsin(a) * b.length };
}

/** Where a gloomling is: still, or pacing between two points. */
export function gloomAt(g: Level["glooms"][number], time: number) {
  if (!g.period) return g;
  const u = (time + g.offset) / g.period;
  const f = u - Math.floor(u);
  const t = f < 0.5 ? f * 2 : 2 - f * 2;
  return { x: g.x + (g.bx - g.x) * t, y: g.y + (g.by - g.y) * t };
}

export const compassOpen = (wall: { nx: number; ny: number }, angle: number, gravity = true) =>
  gravity && dsin(angle) * wall.nx + dcos(angle) * wall.ny > COMPASS_CONE;

/** Whether this wall is out of the way for this ball right now. */
function open(wall: Wall, s: State, ball: BallType, angle: number) {
  switch (wall.kind) {
    case "solid":
      return false;
    case "cracked":
      return (s.smashed & wall.bit) !== 0;
    case "paper":
      return !!ball.drifts;
    case "grate":
      return !!ball.squeezes;
    case "hurdle":
      return !!ball.hops;
    case "pit":
      return true; // nothing to bump into; falling in is checked separately
    case "red":
      return s.lit;
    case "blue":
      return !s.lit;
    case "locked":
      return s.keyed;
    case "compass":
      return compassOpen(wall, angle);
    case "oneway":
      // Shut only from the far side.
      return (s.x - wall.mx) * wall.nx + (s.y - wall.my) * wall.ny < 0;
  }
}

/** Gravity and speed for one tick, then keep the ball out of the walls. */
function fall(level: Level, s: State, angle: number) {
  const ball = BALLS[s.ball];
  const time = s.tick * DT;
  let g = GRAVITY * ball.weight;
  let drag = ball.drag;
  let rolls = ball.rolls;
  let resist = ball.rolls ? ROLL_RESISTANCE : 0;
  let px = 0;
  let py = 0;
  s.zone = null;
  for (const zone of level.zones) {
    if (len(s.x - zone.x, s.y - zone.y) >= zone.r || (zone.kind === "fan" && !timedOn(zone, time))) continue;
    s.zone = zone.kind;
    if (zone.kind === "water") {
      g *= ball.water;
      drag += 2.4;
    } else if (zone.kind === "ice") {
      if (!ball.grips) {
        rolls = false;
        resist = 0;
      }
    } else if (zone.kind === "mud") drag += ball.mud;
    else if (zone.kind === "magnet") {
      // Iron is drawn in hardest; a ghost or a bubble hardly feels it.
      const pull = MAGNET_PULL * (ball.smashes ? 1.5 : ball.drifts || ball.floats ? 0 : 1);
      const d = len(zone.x - s.x, zone.y - s.y);
      if (pull && d > 3) {
        px += ((zone.x - s.x) / d) * pull;
        py += ((zone.y - s.y) / d) * pull;
        drag += 1.6;
      }
    }
    else ({ px, py } = push(zone, s, ball, px, py));
  }
  let gx = g * dsin(angle);
  let gy = g * dcos(angle);
  const wind = gustAt(level, time);
  if (wind) {
    // Screen-right, seen from the board.
    px += dcos(angle) * wind * ball.wind;
    py -= dsin(angle) * wind * ball.wind;
  }
  s.vx += (gx + px - drag * s.vx) * DT;
  s.vy += (gy + py - drag * s.vy) * DT;
  const speed = len(s.vx, s.vy);
  if (speed > MAX_SPEED) {
    s.vx *= MAX_SPEED / speed;
    s.vy *= MAX_SPEED / speed;
  }
  s.x += s.vx * DT;
  s.y += s.vy * DT;
  collide(level, s, ball, angle, gx, gy, rolls, resist);
}

function push(zone: Zone, s: State, ball: BallType, px: number, py: number) {
  const along = s.vx * zone.dx + s.vy * zone.dy;
  const force = zone.kind === "fan" ? FAN_PUSH * ball.wind : along < BOOST_TOP ? BOOST_PUSH : 0;
  return { px: px + zone.dx * force, py: py + zone.dy * force };
}

function collide(level: Level, s: State, ball: BallType, angle: number, gx: number, gy: number, rolls: boolean, resist: number) {
  const reach = ball.radius + WALL_RADIUS;
  let nx = 0;
  let ny = 0;
  const near = wallsNear(level, s.x, s.y);
  const walls = s.crates ? near.concat(level.crates.flatMap((c, i) => (s.crates & (1 << i) ? c.sides : []))) : near;
  for (let pass = 0; pass < 2; pass++) {
    for (const wall of walls) {
      const hit = closest(wall, s.x, s.y);
      if (hit.d >= reach + (ball.clings ? 2.5 : 0) || hit.d === 0 || open(wall, s, ball, angle)) continue;
      const ux = (s.x - hit.x) / hit.d;
      const uy = (s.y - hit.y) / hit.d;
      const into = s.vx * ux + s.vy * uy;
      if (wall.kind === "cracked" && ball.smashes && -into > SMASH_SPEED) {
        s.smashed |= wall.bit;
        s.smash = true;
        s.vx *= 0.7;
        s.vy *= 0.7;
        continue;
      }
      // Stuck on: gravity pulling away from the wall is not enough to part them.
      const away = gx * ux + gy * uy;
      const held = ball.clings && into >= 0 && into < 90 && away < GRIP * len(gx, gy);
      if (hit.d >= reach && !held) continue;
      if (held) {
        s.vx -= ux * into;
        s.vy -= uy * into;
      }
      s.x += ux * (reach - hit.d);
      s.y += uy * (reach - hit.d);
      if (gx * ux + gy * uy < 0) [nx, ny] = [ux, uy];
      if (into >= 0) continue;
      const bounce = -into > ball.bounceAt ? ball.bounce : 0;
      s.vx -= ux * into * (1 + bounce);
      s.vy -= uy * into * (1 + bounce);
      s.impact = Math.max(s.impact, -into);
    }
  }
  if (!rolls || (nx === 0 && ny === 0)) return;
  // Rolling: part of the pull goes into spin, and the wall resists a little.
  const tx = -ny;
  const ty = nx;
  const pull = (gx * tx + gy * ty) * (1 - ROLLING) * DT;
  s.vx -= tx * pull;
  s.vy -= ty * pull;
  const vt = s.vx * tx + s.vy * ty;
  const cut = Math.sign(vt) * Math.min(Math.abs(vt), resist * DT);
  s.vx -= tx * cut;
  s.vy -= ty * cut;
}

// How bombs and balloons fall: a bomb lags a little behind the ball, and a
// balloon goes the other way.
const BOMB: BallType = { ...BALLS.pom, radius: BOMB_RADIUS, weight: 0.8, drag: 0.5, bounce: 0.3, bounceAt: 120 };
const BALLOON: BallType = { ...BALLS.pom, radius: BALLOON_RADIUS, weight: -0.4, drag: 1.4, bounce: 0.5, bounceAt: 60, rolls: false };

// One borrowed body for the wall code, filled in again for each bomb or balloon:
// copying the whole state every tick made these floors slow to search.
const body = {} as State;

/** Move one bomb or balloon by one tick. Returns how hard it hit a wall. */
function drift(level: Level, s: State, k: number, angle: number) {
  if (s.gone & (1 << k)) return 0;
  const kind = k < level.bombs.length ? BOMB : BALLOON;
  const at = k * 4;
  body.x = s.foes[at]!;
  body.y = s.foes[at + 1]!;
  body.vx = s.foes[at + 2]!;
  body.vy = s.foes[at + 3]!;
  body.impact = 0;
  body.smashed = s.smashed;
  body.lit = s.lit;
  body.keyed = s.keyed;
  body.crates = s.crates;
  const gx = GRAVITY * kind.weight * dsin(angle);
  const gy = GRAVITY * kind.weight * dcos(angle);
  body.vx += (gx - kind.drag * body.vx) * DT;
  body.vy += (gy - kind.drag * body.vy) * DT;
  body.x += body.vx * DT;
  body.y += body.vy * DT;
  collide(level, body, kind, angle, gx, gy, kind.rolls, kind.rolls ? ROLL_RESISTANCE : 0);
  s.foes[at] = body.x;
  s.foes[at + 1] = body.y;
  s.foes[at + 2] = body.vx;
  s.foes[at + 3] = body.vy;
  return body.impact;
}

/** One goes off: cracked walls near it break, and a soft ball near it is lost. */
function burst(level: Level, s: State, k: number) {
  const x = s.foes[k * 4]!;
  const y = s.foes[k * 4 + 1]!;
  s.gone |= 1 << k;
  s.blast = k;
  if (k >= level.bombs.length) return; // a balloon only pops
  for (const wall of wallsNear(level, x, y)) {
    if (wall.kind === "cracked" && !(s.smashed & wall.bit) && closest(wall, x, y).d < BLAST_RADIUS) {
      s.smashed |= wall.bit;
      s.smash = true;
    }
  }
  if (!BALLS[s.ball].tough && len(s.x - x, s.y - y) < BLAST_RADIUS) die(s, "bomb");
}

/** Bombs and balloons: they move, bump each other, and meet the ball. */
function foes(level: Level, s: State, angle: number) {
  const count = s.foes.length / 4;
  const ball = BALLS[s.ball];
  for (let k = 0; k < count; k++) {
    if (drift(level, s, k, angle) > FUSE_SPEED) burst(level, s, k);
  }
  for (let k = 0; k < count; k++) {
    if (s.gone & (1 << k)) continue;
    const bomb = k < level.bombs.length;
    const radius = bomb ? BOMB_RADIUS : BALLOON_RADIUS;
    for (let j = k + 1; j < count; j++) {
      if (s.gone & (1 << j)) continue;
      const dx = s.foes[j * 4]! - s.foes[k * 4]!;
      const dy = s.foes[j * 4 + 1]! - s.foes[k * 4 + 1]!;
      const d = len(dx, dy);
      const reach = radius + (j < level.bombs.length ? BOMB_RADIUS : BALLOON_RADIUS);
      if (d >= reach || d === 0) continue;
      const half = (reach - d) / 2 / d;
      s.foes[k * 4]! -= dx * half;
      s.foes[k * 4 + 1]! -= dy * half;
      s.foes[j * 4]! += dx * half;
      s.foes[j * 4 + 1]! += dy * half;
    }
    const dx = s.foes[k * 4]! - s.x;
    const dy = s.foes[k * 4 + 1]! - s.y;
    const d = len(dx, dy);
    const touch = ball.radius * 0.7 + radius * 0.9;
    if (ball.tough) {
      // Armour: a balloon pops on it and a bomb is shoved along.
      const reach = ball.radius + radius;
      if (d >= reach || d === 0) continue;
      if (!bomb) burst(level, s, k);
      else {
        const nx = dx / d;
        const ny = dy / d;
        s.foes[k * 4] = s.x + nx * reach;
        s.foes[k * 4 + 1] = s.y + ny * reach;
        const push = (s.vx - s.foes[k * 4 + 2]!) * nx + (s.vy - s.foes[k * 4 + 3]!) * ny;
        if (push > 0) {
          s.foes[k * 4 + 2]! += nx * push * 1.2;
          s.foes[k * 4 + 3]! += ny * push * 1.2;
        }
      }
    } else if (d < touch) die(s, bomb ? "bomb" : "balloon");
  }
}

const die = (s: State, cause: Cause) => {
  s.status = "dead";
  s.cause = cause;
};

/** Whether a ball of this size at (x, y) is out from under a crate. */
function clearOf(c: Crate, x: number, y: number, radius: number) {
  const u = Math.abs((x - c.x) * c.ux + (y - c.y) * c.uy) - CRATE_HALF;
  const v = Math.abs((y - c.y) * c.ux - (x - c.x) * c.uy) - CRATE_HALF;
  return len(Math.max(0, u), Math.max(0, v)) > radius + 3;
}

/** Advance one tick (1/120 s). Changes the state in place. */
export function step(level: Level, s: State, input: Input): void {
  if (s.status !== "playing") return;
  s.tick++;
  s.turns += s.flipped ? -input : input;
  if (s.flipped) s.flipped--;
  s.impact = 0;
  s.bumped = -1;
  s.smash = false;
  s.morphed = false;
  s.dropped = -1;
  s.blast = -1;
  level.crates.forEach((c, i) => {
    if (s.tick < c.at || s.crates & (1 << i) || !clearOf(c, s.x, s.y, BALLS[s.ball].radius)) return;
    s.crates |= 1 << i;
    s.dropped = i;
  });
  fall(level, s, mazeAngle(s));
  const ball = BALLS[s.ball];
  const time = s.tick * DT;

  level.bumpers.forEach((b, i) => {
    const d = len(s.x - b.x, s.y - b.y);
    const reach = BUMPER_RADIUS + ball.radius;
    if (d >= reach || d === 0) return;
    const nx = (s.x - b.x) / d;
    const ny = (s.y - b.y) / d;
    s.x = b.x + nx * reach;
    s.y = b.y + ny * reach;
    const out = s.vx * nx + s.vy * ny;
    if (out >= ball.kick) return;
    s.vx += nx * (ball.kick - out);
    s.vy += ny * (ball.kick - out);
    s.bumped = i;
  });

  for (const gloom of level.glooms) {
    const at = gloomAt(gloom, time);
    if (len(s.x - at.x, s.y - at.y) < gloom.r + ball.radius * 0.6) return die(s, "gloom");
  }
  for (const pool of level.lava) {
    if (timedOn(pool, time) && len(s.x - pool.x, s.y - pool.y) < pool.r) return die(s, "lava");
  }
  for (const shooter of level.shooters) {
    const shot = shotAt(shooter, time);
    if (!shot || len(s.x - shot.x, s.y - shot.y) >= SHOT_RADIUS + ball.radius * 0.8) continue;
    if (shooter.kind === "fire") return die(s, "fire");
    const along = s.vx * shooter.dx + s.vy * shooter.dy;
    if (along < SHOVE) {
      s.vx += shooter.dx * (SHOVE - along);
      s.vy += shooter.dy * (SHOVE - along);
      s.impact = Math.max(s.impact, SHOVE - along);
    }
  }
  for (const beam of level.beams) {
    const end = beamEnd(beam, time);
    if (closest({ ax: beam.x, ay: beam.y, bx: end.x, by: end.y }, s.x, s.y).d < BEAM_WIDTH + ball.radius * 0.7) return die(s, "beam");
  }
  if (level.hunter) {
    const dx = s.x - s.hx;
    const dy = s.y - s.hy;
    const d = len(dx, dy);
    if (d < HUNTER_RADIUS + ball.radius * 0.6) return die(s, "hunter");
    s.hx += (dx / d) * level.hunter.speed * DT;
    s.hy += (dy / d) * level.hunter.speed * DT;
  }
  if (s.foes.length) {
    foes(level, s, mazeAngle(s));
    if (s.status !== "playing") return;
  }
  if (!ball.floats) {
    for (const wall of wallsNear(level, s.x, s.y)) {
      if (wall.kind === "pit" && closest(wall, s.x, s.y).d < PIT_RADIUS) return die(s, "fall");
    }
    let under = -1;
    for (let i = 0; i < level.crumbles.length; i++) {
      const tile = level.crumbles[i]!;
      if (len(s.x - tile.x, s.y - tile.y) < CRUMBLE_RADIUS) under = i;
    }
    if (under >= 0 && under !== s.standing && s.crumbled & (1 << under)) return die(s, "fall");
    if (s.standing >= 0 && under !== s.standing) s.crumbled |= 1 << s.standing;
    s.standing = under;
  }

  const near = (p: { x: number; y: number }, r: number) => len(s.x - p.x, s.y - p.y) < r;
  level.wisps.forEach((w, i) => {
    if (near(w, ball.radius + PICKUP)) s.wisps |= 1 << i;
  });
  if (level.charm && near(level.charm, ball.radius + PICKUP)) s.charm = true;
  for (const shrine of shrinesOf(level)) {
    if (s.ball !== shrine.ball && near(shrine, 30)) {
      s.ball = shrine.ball;
      s.morphed = true;
    }
  }
  const whirled = level.whirls.some((w) => near(w, WHIRL_RADIUS));
  if (whirled && !s.onWhirl) s.flipped = WHIRL_TICKS;
  s.onWhirl = whirled;
  if (level.switchAt) {
    const on = near(level.switchAt, 34);
    if (on && !s.onSwitch) s.lit = !s.lit;
    s.onSwitch = on;
  }
  if (level.keyAt && near(level.keyAt, ball.radius + PICKUP)) s.keyed = true;
  if (s.wisps === (1 << level.wisps.length) - 1 && near(level.goal, GOAL_RADIUS)) s.status = "won";
}
