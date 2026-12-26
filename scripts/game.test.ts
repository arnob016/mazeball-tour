import { levelsIn } from "../src/game/levels.ts";
import { unlocked } from "../src/game/unlock.ts";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { BALL_IDS, BALLS, type BallId } from "../src/game/balls.ts";
import { buildDaily, DAILY_FLOORS, dailyRooms } from "../src/game/daily.ts";
import table from "../src/game/daily.json" with { type: "json" };
import { proveAttempt } from "../src/game/pick.ts";
import { buildFloor, dailyId, dailySeed, floorRecipe, floorStop } from "../src/game/endless.ts";
import { BARRIER } from "../src/game/generate.ts";
import type { Level, WallKind } from "../src/game/level.ts";
import { CAMPAIGN } from "../src/game/levels.ts";
import { dcos, dsin } from "../src/game/math.ts";
import { nameKey, nameProblem } from "../src/game/names.ts";
import { record, simulate, type Replay } from "../src/game/replay.ts";
import { ENDLESS_RULES, RULES } from "../src/game/rules.ts";
import { recipeFor } from "../src/game/plans.ts";
import { createState, DT, GRAVITY, HZ, mazeAngle, step } from "../src/game/sim.ts";
import { solve } from "../src/game/solver.ts";

const solutions = JSON.parse(
  readFileSync(new URL("./solutions.json", import.meta.url), "utf8"),
) as Record<string, { ticks: number; replay: Replay; charm: Replay | null }>;

test("own sine and cosine match the real ones", () => {
  for (let x = -20; x < 20; x += 0.013) {
    assert.ok(Math.abs(dsin(x) - Math.sin(x)) < 1e-6);
    assert.ok(Math.abs(dcos(x) - Math.cos(x)) < 1e-6);
  }
});

test("replays are run-length encoded", () => {
  const replay: Replay = [];
  record(replay, 1);
  record(replay, 1);
  record(replay, 0);
  assert.deepEqual(replay, [[1, 2], [0, 1]]);
});

test("every floor has a stored run that still wins in the same time", () => {
  assert.equal(CAMPAIGN.length, 72);
  for (const { level, ball } of CAMPAIGN) {
    const solution = solutions[level.id];
    assert.ok(solution, `${level.id}: run "npm run campaign"`);
    const state = simulate(level, solution.replay, ball);
    assert.equal(state.status, "won", level.id);
    assert.equal(state.tick, solution.ticks, level.id);
  }
});

test("doing nothing never wins or loses, whoever you are", () => {
  for (const { level } of CAMPAIGN) {
    for (const ball of BALL_IDS) {
      const state = createState(level, ball);
      for (let i = 0; i < 360; i++) step(level, state, 0);
      assert.equal(state.status, "playing", `${level.id} as ${ball}`);
    }
  }
});

/** An open box with one wall of a chosen kind across the floor. */
function room(kind: WallKind): Level {
  const wall = (ax: number, ay: number, bx: number, by: number, k: WallKind = "solid") => ({
    ax, ay, bx, by, kind: k, nx: 1, ny: 0, mx: (ax + bx) / 2, my: (ay + by) / 2, bit: k === "cracked" ? 1 : 0,
  });
  return {
    id: "room", name: "Room", stop: "rooftop", hint: "", seed: 1, round: false,
    outline: [[{ x: -300, y: -100 }, { x: 300, y: -100 }, { x: 300, y: 100 }, { x: -300, y: 100 }]],
    reach: 320,
    walls: [wall(-300, 100, 300, 100), wall(-300, -100, -300, 100), wall(300, -100, 300, 100), wall(0, -100, 0, 100, kind)],
    posts: [], start: { x: -150, y: 70 }, goal: { x: 250, y: 70 }, wisps: [], charm: null, shrine: null,
    switchAt: null, glooms: [], crumbles: [], bumpers: [], zones: [],
    lava: [], shooters: [], whirls: [], beams: [], hunter: null, gust: null, dark: null, crates: [], bombs: [], balloons: [], keyAt: null,
  };
}

/** Tip the room to the right and see whether this ball gets across. */
function crosses(kind: WallKind, ball: BallId) {
  const level = room(kind);
  const state = createState(level, ball);
  // A quarter turn anticlockwise points down toward the room's right side.
  for (let i = 0; i < HZ / 2; i++) step(level, state, 1);
  for (let i = 0; i < HZ * 6 && state.status === "playing"; i++) step(level, state, 0);
  return state.status !== "dead" && state.x > 20;
}

test("each kind of wall lets through only its own friend", () => {
  for (const [friend, kind] of Object.entries(BARRIER) as [BallId, WallKind][]) {
    for (const ball of BALL_IDS) {
      assert.equal(crosses(kind, ball), ball === friend, `${ball} at a ${kind} wall`);
    }
  }
});

test("friends fall differently", () => {
  const speed = (ball: BallId) => {
    const level = room("solid");
    const state = createState(level, ball);
    state.x = -150;
    state.y = -50;
    state.vx = state.vy = 0;
    for (let i = 0; i < 24; i++) step(level, state, 0);
    return state.vy;
  };
  assert.ok(speed("goro") > speed("pom"));
  assert.ok(speed("pom") > speed("yurei"));
  assert.ok(speed("yurei") > speed("awa"));
  assert.ok(Math.abs(speed("pom") - GRAVITY * 24 * DT) < 1e-3);
  assert.equal(Object.keys(BALLS).length, 8);
});

test("turning the floor only changes which way is down", () => {
  const level = room("solid");
  const state = createState(level);
  state.x = -150;
  state.y = 0;
  state.vx = state.vy = 0;
  step(level, state, 1);
  const a = mazeAngle(state);
  assert.ok(Math.abs(a - Math.PI / HZ) < 1e-9); // 180 degrees a second
  assert.ok(Math.abs(state.vx - GRAVITY * DT * Math.sin(a)) < 1e-6);
  assert.ok(Math.abs(state.vy - GRAVITY * DT * Math.cos(a)) < 1e-6);
});

test("every charm has a route to it", () => {
  for (const { level, ball } of CAMPAIGN) {
    const replay = solutions[level.id]!.charm;
    if (!level.charm) continue;
    assert.ok(replay, level.id);
    const holder = level.shrine ? ball : (level.charm.ball ?? ball);
    const state = simulate(level, replay, holder);
    assert.equal(state.status, "won", level.id);
    assert.ok(state.charm, level.id);
  }
});

test("the campaign uses every mechanic", () => {
  const kinds = new Set(CAMPAIGN.flatMap((e) => e.level.walls.map((w) => w.kind)));
  assert.equal(kinds.size, 11, [...kinds].join());
  const zones = new Set(CAMPAIGN.flatMap((e) => e.level.zones.map((z) => z.kind)));
  assert.equal(zones.size, 6, [...zones].join());
  for (const key of ["glooms", "crumbles", "bumpers"] as const) assert.ok(CAMPAIGN.some((e) => e.level[key].length), key);
  assert.ok(CAMPAIGN.some((e) => e.level.switchAt));
});

test("endless floors are the same every time, and grow", () => {
  const seed = dailySeed(dailyId(Date.UTC(2026, 11, 25)));
  assert.equal(seed, dailySeed("daily-2026-12-25"));
  assert.deepEqual(buildFloor(seed, 7, 0), buildFloor(seed, 7, 0));
  assert.ok(floorRecipe(seed, 0).size < floorRecipe(seed, 15).size);
});

test("an endless run opens gently, then takes its own course", () => {
  const lengths = new Set<number>();
  let loans = 0;
  for (let seed = 1; seed <= 50; seed++) {
    assert.deepEqual([floorStop(seed, 0), floorRecipe(seed, 0).shape, floorRecipe(seed, 0).size], ["rooftop", "ring", 0]);
    for (let floor = 1, from = 1; floor < 30; floor++) {
      if (floorStop(seed, floor) !== floorStop(seed, from)) {
        lengths.add(floor - from);
        from = floor;
      }
      const { loan, beam, hunter, bombs, balloons, lava, fire, gloom, patrol, crumble, guardian } = floorRecipe(seed, floor);
      assert.ok(floor >= 2 || ![bombs, balloons, lava, fire, gloom, patrol, crumble, guardian, beam, hunter].some(Boolean), `seed ${seed}, floor ${floor + 1}`);
      assert.ok(floor >= 5 || (!beam && !hunter), `seed ${seed}, floor ${floor + 1}`);
      assert.ok(!loan || floor >= 8);
      if (loan) loans++;
    }
  }
  assert.deepEqual([...lengths].sort(), [1, 2, 3]);
  assert.ok(loans > 0);
});

test("the daily run is five rooms that use everything", () => {
  for (let day = 0; day < 20; day++) {
    const rooms = dailyRooms(dailySeed(dailyId(Date.UTC(2027, 0, 1 + day))));
    assert.equal(rooms.length, DAILY_FLOORS);
    assert.equal(new Set(rooms.map((room) => room.stop)).size, DAILY_FLOORS);
    assert.equal(new Set(rooms.flatMap((room) => room.mechanisms.flatMap((m) => Object.keys(m)))).size, 25);
    assert.equal(new Set(rooms.flatMap((room) => room.forms)).size, 7);
    for (const room of rooms) assert.equal(new Set(room.forms).size, 4);
  }
});

test("a daily room has four shrines and four spirits, and can be finished", () => {
  const seed = dailySeed("daily-2027-01-01");
  for (let floor = 0; floor < DAILY_FLOORS; floor++) {
    let found = false;
    for (let attempt = 0; attempt < 8 && !found; attempt++) {
      const level = buildDaily(seed, floor, attempt);
      if (!level || !solve(level, { ball: "pom", width: 500, maxSeconds: 150 })) continue;
      found = true;
      assert.deepEqual([level.wisps.length, level.shrines?.length], [4, 4]);
    }
    assert.ok(found, `room ${floor + 1}`);
  }
});

test("a crowded floor still gets built", () => {
  // Deep or small floors that had no room for everything on the first tries.
  for (const [seed, floor] of [[104732, 28], [63358, 6], [134629, 6], [8587781, 24]] as const)
    assert.ok(Array.from({ length: 40 }, (_, attempt) => attempt).some((a) => buildFloor(seed, floor, a)), `seed ${seed}, floor ${floor + 1}`);
});

test("the daily rooms worked out ahead are still right", () => {
  const rooms = table as Record<string, number[]>;
  assert.equal(Object.keys(rooms).length, 737);
  // A change to mazes or physics shows up here: run "npm run daily".
  for (const date of ["2027-03-09", "2028-11-20"]) {
    const seed = dailySeed(`daily-${date}`);
    for (let floor = 0; floor < DAILY_FLOORS; floor++)
      assert.deepEqual(proveAttempt(seed, floor, true), { attempt: rooms[seed]![floor], proven: true }, `${date}, room ${floor + 1}`);
  }
});

test("endless floors can be built and finished", () => {
  for (const [seed, floor] of [[1, 0], [99, 3], [1234, 8], [777, 14]] as const) {
    let found = false;
    for (let attempt = 0; attempt < 12 && !found; attempt++) {
      const level = buildFloor(seed, floor, attempt);
      found = !!level && !!solve(level, { ball: "pom" });
    }
    assert.ok(found, `seed ${seed}, floor ${floor + 1}`);
  }
});

/** A ball resting in the open room, with one hazard added. */
function resting(extra: Partial<Level>) {
  const level = { ...room("solid"), ...extra };
  return { level, state: createState(level) };
}
const run = (level: Level, state: ReturnType<typeof createState>, ticks: number, input: -1 | 0 | 1 = 0) => {
  for (let i = 0; i < ticks && state.status === "playing"; i++) step(level, state, input);
};

test("lava only burns while it is up", () => {
  const { level, state } = resting({ lava: [{ x: -150, y: 77, r: 40, period: 4, on: 1, offset: 2 }] });
  run(level, state, HZ);
  assert.equal(state.status, "playing");
  run(level, state, HZ * 2);
  assert.equal(state.cause, "lava");
});

test("fire kills and snow only shoves", () => {
  const line = { x: -280, y: 77, dx: 1, dy: 0, range: 250, speed: 200, period: 3, offset: 0.5, guardian: false };
  const fire = resting({ shooters: [{ ...line, kind: "fire" }] });
  run(fire.level, fire.state, HZ * 2);
  assert.equal(fire.state.cause, "fire");
  const snow = resting({ shooters: [{ ...line, kind: "snow" }] });
  const from = snow.state.x;
  run(snow.level, snow.state, HZ * 2);
  assert.equal(snow.state.status, "playing");
  assert.ok(snow.state.x > from + 60);
});

test("a whirlpool turns the controls backwards, for a while", () => {
  const { level, state } = resting({ whirls: [{ x: -150, y: 77 }] });
  run(level, state, 1);
  assert.ok(state.flipped > 0);
  const turns = state.turns;
  step(level, state, 1);
  assert.equal(state.turns, turns - 1);
  state.x = 100;
  run(level, state, HZ * 7);
  assert.equal(state.flipped, 0);
});

test("a beam and a hunter both catch a ball that waits", () => {
  const beam = resting({ beams: [{ x: -150, y: 0, length: 100, speed: 1, offset: 0 }] });
  run(beam.level, beam.state, HZ * 7);
  assert.equal(beam.state.cause, "beam");
  const hunted = resting({ hunter: { x: 200, y: -50, speed: 60 } });
  run(hunted.level, hunted.state, HZ * 10);
  assert.equal(hunted.state.cause, "hunter");
});

test("the blizzard shoves a light ball but not Iron", () => {
  const moved = (ball: BallId) => {
    const level = { ...room("solid"), gust: { period: 2, on: 1, force: 430 } };
    const state = createState(level, ball);
    const from = state.x;
    run(level, state, Math.round(HZ * 1.8));
    return state.x - from;
  };
  assert.ok(moved("pom") > 30);
  assert.ok(Math.abs(moved("goro")) < 1);
});

// Words and newer fields a floor does not use are left out, so that adding a
// new kind of thing does not look like a change to the floors without it.
const NEWER = new Set(["bombs", "balloons", "keyAt"]);
const played = (key: string, value: unknown) =>
  key === "hint" || (NEWER.has(key) && (value === null || (Array.isArray(value) && !value.length))) ? undefined : value;
const fingerprint = (stops: (stop: string) => boolean) => {
  const hash = createHash("sha1");
  for (const { level, ball } of CAMPAIGN.filter((e) => stops(e.level.stop))) {
    const end = simulate(level, solutions[level.id]!.replay, ball);
    hash.update(JSON.stringify([level, end.x, end.y, end.tick], played));
  }
  return hash.digest("hex").slice(0, 12);
};
const CHANGED = "Old scores no longer compare: raise the version in src/game/rules.ts, then update the values here.";

test("changing how the campaign plays means raising the rules version", () => {
  const later = (stop: string) => stop === "hanabi" || stop === "sky";
  assert.deepEqual([RULES, fingerprint((s) => !later(s)), fingerprint(later)], [2, "3e263b4ce090", "2b411678f68d"], CHANGED);
});

test("changing endless floors means raising the endless version", () => {
  const hash = createHash("sha1");
  for (let floor = 0; floor < 30; floor++) hash.update(JSON.stringify(buildFloor(12345, floor, 0), played));
  for (let floor = 0; floor < DAILY_FLOORS; floor++) hash.update(JSON.stringify(buildDaily(12345, floor, 0), played));
  assert.deepEqual([ENDLESS_RULES, hash.digest("hex").slice(0, 12)], [3, "164e9c1be566"], CHANGED);
});

test("a bomb rolls as the floor turns, and catches a soft ball", () => {
  const { level, state } = resting({ bombs: [{ x: 150, y: 80 }] });
  const from = state.foes[0]!;
  run(level, state, HZ / 4, -1);
  run(level, state, HZ / 4, 1);
  assert.notEqual(Math.round(state.foes[0]!), Math.round(from));
  Object.assign(state, { x: state.foes[0]!, y: state.foes[1]!, status: "playing" });
  step(level, state, 0);
  assert.equal(state.cause, "bomb");
});

test("a hard drop sets a bomb off, and it breaks cracked walls", () => {
  const level = { ...room("cracked"), bombs: [{ x: 40, y: 80 }] };
  const state = createState(level, "kabu");
  Object.assign(state.foes, [40, -70, 0, 560]);
  run(level, state, HZ);
  assert.equal(state.gone, 1);
  assert.equal(state.smashed, 1);
  assert.equal(state.status, "playing");
});

test("the Helmet shoves bombs and pops balloons", () => {
  for (const kind of ["bombs", "balloons"] as const) {
    const level = { ...room("solid"), [kind]: [{ x: 100, y: 0 }] };
    const state = createState(level, "kabu");
    Object.assign(state, { x: state.foes[0]!, y: state.foes[1]!, vx: 0, vy: 0 });
    step(level, state, 0);
    assert.equal(state.status, "playing", kind);
    if (kind === "balloons") assert.equal(state.gone, 1);
    else assert.ok(Math.hypot(state.foes[0]! - state.x, state.foes[1]! - state.y) > 28);
  }
});

test("a balloon drifts the opposite way to the ball", () => {
  const { level, state } = resting({ balloons: [{ x: 150, y: 0 }] });
  state.y = 0;
  state.vx = state.vy = 0;
  Object.assign(state.foes, [150, 0, 0, 0]);
  run(level, state, HZ / 4);
  assert.ok(state.y > 0 && state.foes[1]! < 0);
});

test("Mochi holds on to a wall that would drop any other ball", () => {
  const hangs = (ball: BallId) => {
    const level = room("solid");
    const state = createState(level, ball);
    // Turn until the floor it rests on is well past upright.
    run(level, state, Math.round(HZ * 0.7), 1);
    run(level, state, HZ);
    return state.y > 55;
  };
  assert.ok(hangs("mochi"));
  assert.ok(!hangs("pom"));
});

test("a locked door needs the key", () => {
  for (const keyed of [false, true]) {
    const level = { ...room("locked"), keyAt: keyed ? { x: -150, y: 77 } : null };
    const state = createState(level);
    run(level, state, HZ / 2, 1);
    run(level, state, HZ * 6);
    assert.equal(state.x > 20, keyed);
  }
});

test("every new floor holds what its plan asks for", () => {
  for (const stop of ["hanabi", "sky"] as const) {
    levelsIn(stop).forEach(({ level }, i) => {
      const plan = recipeFor(stop, i);
      assert.equal(level.bombs.length, plan.bombs ?? 0, level.id);
      assert.equal(level.balloons.length, plan.balloons ?? 0, level.id);
      assert.equal(!!level.keyAt, !!plan.lock, level.id);
      assert.equal(level.shrine?.ball, plan.shrine, level.id);
    });
  }
});

test("crates never shut a floor off", () => {
  const floors = CAMPAIGN.filter((e) => e.level.crates.length);
  assert.ok(floors.length > 10);
  for (const { level, ball } of floors) {
    assert.ok(level.round, level.id);
    // Down from the first tick, the hardest case: still finishable.
    const early = { ...level, crates: level.crates.map((c) => ({ ...c, at: 0 })) };
    assert.ok(solve(early, { ball }), level.id);
  }
});

test("a crate waits for the ball to get out from under it", () => {
  const level = CAMPAIGN.find((e) => e.level.crates.length)!.level;
  const crate = level.crates[0]!;
  const state = createState(level);
  state.tick = crate.at;
  Object.assign(state, { x: crate.x, y: crate.y, vx: 0, vy: 0 });
  step(level, state, 0);
  assert.equal(state.crates & 1, 0);
  Object.assign(state, { x: level.start.x, y: level.start.y, vx: 0, vy: 0 });
  step(level, state, 0);
  assert.equal(state.crates & 1, 1);
});

test("names on a public board are checked", () => {
  for (const good of ["Arnob", "cat_lover 9", "Scunthorpe", "Ashitaka", "Yoshito", "Cassie", "Titan", "Dickens"]) assert.equal(nameProblem(good), null, good);
  for (const bad of ["", "   ", "a".repeat(17), "Zoë", "<b>", "fuck", "F u C k", "sh1t", "fuuuck", "ass", "Admin", "4dm1n"]) assert.ok(nameProblem(bad), bad);
  assert.equal(nameKey("B o_b"), nameKey("bob"));
});

test("a district opens its first two floors, then one at a time", () => {
  const floors = levelsIn("arcade").map((e) => e.level.id);
  const open = (best: Record<string, number>) => floors.map((id) => unlocked(id, best));
  assert.deepEqual(open({}), [true, true, false, false, false, false]);
  assert.deepEqual(open({ [floors[1]!]: 1 }), [true, true, true, false, false, false]);
  assert.deepEqual(open({ [floors[4]!]: 1 }), [true, true, false, false, true, true]);
});
