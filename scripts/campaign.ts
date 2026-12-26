// Finds a seed for each floor that the solver can finish, and writes
// the seeds, the par times and the winning runs the tests replay.
// Run `npm run campaign`.
import { writeFileSync } from "node:fs";
import { BALL_IDS, type BallId } from "../src/game/balls.ts";
import { generate } from "../src/game/generate.ts";
import { DISTRICT_BALL, PLANS, recipeFor } from "../src/game/plans.ts";
import { simulate } from "../src/game/replay.ts";
import { createState, step } from "../src/game/sim.ts";
import { solve } from "../src/game/solver.ts";
import type { Level, StopId } from "../src/game/level.ts";
import { DISTRICTS, STOP_IDS } from "../src/game/world.ts";

// Fixed numbers, so adding or reordering districts never re-carves old floors.
const SEEDS: Record<StopId, number> = { rooftop: 1, arcade: 2, festival: 3, reef: 4, onsen: 5, rift: 6, inferno: 7, frost: 8, abyss: 9, doom: 10, hanabi: 11, sky: 12 };

const campaign: unknown[] = [];
const solutions: Record<string, unknown> = {};
let failed = 0;
const only = process.argv[2];

/** How many of a hundred goes of random turning end in a loss. */
function danger(level: Level, ball: BallId) {
  let seed = 5;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  let lost = 0;
  for (let go = 0; go < 100; go++) {
    const state = createState(level, ball);
    while (state.status === "playing" && state.tick < 1800) {
      const input = (Math.floor(random() * 3) - 1) as -1 | 0 | 1;
      const ticks = 20 + Math.floor(random() * 100);
      for (let t = 0; t < ticks && state.status === "playing"; t++) step(level, state, input);
    }
    if (state.status === "dead") lost++;
  }
  return lost;
}

// The two floors that open a later world teach something that can hurt. Of many
// layouts, keep one where it does get you now and then, but not often: a floor
// where it never can teaches nothing. Older floors are left as they are.
const GENTLE: StopId[] = ["hanabi", "sky"];
const RISK = 20;

STOP_IDS.forEach((stop) => {
  PLANS[stop].forEach((_, i) => {
    const name = DISTRICTS[stop].levels[i]!;
    const id = name.toLowerCase().replace(/[^a-z]+/g, "-");
    if (only && !id.includes(only) && stop !== only) return;
    const recipe = recipeFor(stop, i);
    const ball = DISTRICT_BALL[stop];
    // A floor with a shrine is entered as Pom; otherwise as the district's friend.
    const enter = recipe.shrine ? "pom" : ball;
    const started = Date.now();
    let tries = 0;
    const seedOfTry = (attempt: number) => 7919 * SEEDS[stop] + 104729 * (i + 1) + attempt * 31;
    const attempts = Array.from({ length: 60 }, (_, attempt) => attempt);
    if (GENTLE.includes(stop) && i < 2) {
      const risk = attempts.map((attempt) => {
        const level = generate(recipe, seedOfTry(attempt), id, name, "");
        return level ? danger(level, enter) : 101;
      });
      attempts.sort((a, b) => Math.abs(risk[a]! - RISK) - Math.abs(risk[b]! - RISK) || a - b);
    }
    for (const attempt of attempts) {
      const seed = seedOfTry(attempt);
      const level = generate(recipe, seed, id, name, DISTRICTS[stop].lines[i]!);
      if (!level) continue;
      tries++;
      // Nothing may happen to a ball that is only waiting.
      const unsafe = BALL_IDS.some((ball) => {
        const state = createState(level, ball);
        for (let t = 0; t < 360; t++) step(level, state, 0);
        return state.status !== "playing";
      });
      if (unsafe) continue;
      const replay = solve(level, { ball: enter });
      if (!replay) continue;
      const end = simulate(level, replay, enter);
      if (end.status !== "won") throw new Error(`${id}: the solver's run does not replay`);
      let charm = null;
      if (level.charm) {
        const holder = level.charm.ball ?? enter;
        const from = level.shrine ? enter : holder;
        charm = solve(level, { ball: from, charm: true });
        if (!charm) continue;
      }
      campaign.push({ id, stop, index: i, seed, ball: enter, par: end.tick });
      solutions[id] = { ticks: end.tick, replay, charm };
      console.log(id.padEnd(18), `seed ${attempt} (${tries} solved) par ${(end.tick / 120).toFixed(2)}s`, `${((Date.now() - started) / 1000).toFixed(1)}s`);
      return;
    }
    console.log(id.padEnd(18), `NOT BUILT (${tries} generated)`, `${((Date.now() - started) / 1000).toFixed(1)}s`);
    failed++;
  });
});

if (!only) {
  writeFileSync(new URL("../src/game/campaign.json", import.meta.url), JSON.stringify(campaign) + "\n");
  writeFileSync(new URL("./solutions.json", import.meta.url), JSON.stringify(solutions));
  // A few winning runs for the floor that plays itself on the home page.
  const demo = ["spitfire", "hall-monitors", "snowman-alley", "jelly-drift", "yagura-ring"].map((id) => ({
    id,
    replay: (solutions[id] as { replay: unknown }).replay,
  }));
  writeFileSync(new URL("../src/game/demo.json", import.meta.url), JSON.stringify(demo) + "\n");
}
process.exit(failed ? 1 : 0);
