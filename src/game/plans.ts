// The 72 campaign floors: what each one is made of. The seed that carves each
// is found by `npm run campaign`, which keeps only floors the solver finishes.
import type { BallId } from "./balls.ts";
import type { Recipe } from "./generate.ts";
import type { StopId } from "./level.ts";
import type { Shape } from "./maze.ts";

type Plan = [Shape, number, Omit<Recipe, "shape" | "size" | "stop" | "braid"> & { braid?: number }];

// Every district opens on a small circle that teaches one new thing, then
// builds on it floor by floor.
export const PLANS: Record<StopId, Plan[]> = {
  // Turning, wisps, charms, gloomlings, drums.
  rooftop: [
    ["ring", 0, { wisps: 1, braid: 0.4 }],
    ["ring", 0, { wisps: 2, charm: "any" }],
    ["ring", 1, { wisps: 2, braid: 0.35, gloom: 1, charm: "any" }],
    ["ring", 1, { wisps: 2, braid: 0.3, gloom: 1, bumpers: 2, charm: "any" }],
    ["square", 2, { wisps: 2, gloom: 2, patrol: 1, charm: "any" }],
    ["cross", 2, { wisps: 3, gloom: 2, patrol: 1, bumpers: 2, charm: "any" }],
  ],
  // Iron, cracked walls, fast floor, the lantern switch.
  arcade: [
    ["ring", 0, { wisps: 1, shrine: "goro", braid: 0.3 }],
    ["ring", 1, { wisps: 2, shrine: "goro", boost: 1, charm: "goro" }],
    ["diamond", 2, { wisps: 2, lantern: true, charm: "any" }],
    ["hex", 2, { wisps: 3, lantern: true, shortcut: "goro", bumpers: 2, charm: "goro" }],
    ["square", 3, { wisps: 3, shrine: "goro", lantern: true, boost: 3, gloom: 2, charm: "any" }],
    ["tall", 3, { wisps: 3, shrine: "goro", lantern: true, boost: 2, patrol: 2, bumpers: 2, charm: "goro" }],
  ],
  // Ghost, paper screens, fans.
  festival: [
    ["ring", 0, { wisps: 1, shrine: "yurei", braid: 0.3 }],
    ["ring", 1, { wisps: 2, fan: 1, charm: "any" }],
    ["square", 2, { wisps: 3, shrine: "yurei", shortcut: "yurei", fan: 2, charm: "yurei" }],
    ["isle", 3, { wisps: 3, patrol: 3, fan: 2, charm: "any" }],
    ["ring", 2, { wisps: 3, shrine: "yurei", gloom: 3, fan: 2, charm: "yurei" }],
    ["cross", 3, { wisps: 3, shrine: "yurei", lantern: true, patrol: 2, fan: 3, gloom: 2, charm: "any" }],
  ],
  // Water, Bubble, gaps, crumbling tiles.
  reef: [
    ["ring", 0, { wisps: 1, water: 2, braid: 0.4 }],
    ["ring", 1, { wisps: 2, shrine: "awa", water: 1, charm: "any" }],
    ["hex", 2, { wisps: 3, water: 4, gloom: 2, charm: "any" }],
    ["square", 3, { wisps: 3, shrine: "awa", shortcut: "awa", water: 3, gloom: 2, charm: "awa" }],
    ["tall", 3, { wisps: 3, crumble: 4, water: 3, patrol: 2, charm: "any" }],
    ["hex", 3, { wisps: 3, shrine: "awa", crumble: 4, water: 4, gloom: 3, charm: "awa" }],
  ],
  // Ice, Bead, bamboo, one-way flaps, mud.
  onsen: [
    ["ring", 0, { wisps: 1, ice: 2, braid: 0.4 }],
    ["ring", 1, { wisps: 2, shrine: "mame", charm: "any" }],
    ["cross", 2, { wisps: 3, oneway: 2, mud: 2, ice: 2, braid: 0.3, charm: "any" }],
    ["isle", 3, { wisps: 3, shrine: "mame", shortcut: "mame", ice: 3, gloom: 2, charm: "mame" }],
    ["ring", 2, { wisps: 3, oneway: 2, ice: 3, mud: 3, patrol: 2, braid: 0.3, charm: "any" }],
    ["square", 4, { wisps: 3, shrine: "mame", ice: 4, mud: 3, gloom: 3, oneway: 1, charm: "mame" }],
  ],
  // Compass doors, Rubber, fences, then everything.
  rift: [
    ["ring", 0, { wisps: 1, compass: 1, braid: 0.3 }],
    ["ring", 1, { wisps: 2, shrine: "pyon", bumpers: 1, charm: "any" }],
    ["hex", 3, { wisps: 3, compass: 4, gloom: 2, shortcut: "pyon", charm: "pyon" }],
    ["isle", 3, { wisps: 3, shrine: "pyon", compass: 2, mud: 3, patrol: 2, charm: "pyon" }],
    ["ring", 3, { wisps: 3, lantern: true, compass: 3, oneway: 2, crumble: 4, gloom: 3, charm: "any" }],
    ["square", 4, { wisps: 4, shrine: "pyon", lantern: true, compass: 3, bumpers: 3, patrol: 2, gloom: 3, boost: 2, charm: "pyon" }],
  ],
  // Bombs that roll as the floor turns, scrap magnets, the Helmet.
  hanabi: [
    ["ring", 1, { wisps: 1, bombs: 1, braid: 0.5 }],
    ["ring", 1, { wisps: 2, bombs: 2, braid: 0.35, charm: "any" }],
    ["frame", 2, { wisps: 2, shrine: "kabu", bombs: 3, braid: 0.25, charm: "any" }],
    ["tri", 2, { wisps: 3, magnet: 3, bombs: 1, braid: 0.25, charm: "any" }],
    ["twin", 3, { wisps: 3, shrine: "kabu", bombs: 3, magnet: 1, shortcut: "goro", braid: 0.25, charm: "any" }],
    ["star", 3, { wisps: 3, shrine: "kabu", bombs: 4, magnet: 2, lantern: true, braid: 0.3, charm: "any" }],
  ],
  // Balloons that drift the other way, locked doors, Mochi.
  sky: [
    ["ring", 0, { wisps: 1, balloons: 1, braid: 0.4 }],
    ["ring", 1, { wisps: 2, lock: true, braid: 0.3, charm: "any" }],
    ["pyramid", 2, { wisps: 2, shrine: "mochi", balloons: 2, charm: "any" }],
    ["hourglass", 2, { wisps: 3, lock: true, balloons: 2, braid: 0.25, charm: "any" }],
    ["tri", 3, { wisps: 3, shrine: "mochi", lock: true, balloons: 3, braid: 0.25, charm: "any" }],
    ["frame", 3, { wisps: 3, shrine: "mochi", lock: true, balloons: 3, compass: 2, braid: 0.25, charm: "any" }],
  ],
  // Lava on a clock, fireball spitters, a keeper that spits every way.
  inferno: [
    ["ring", 0, { wisps: 1, lava: 1, braid: 0.4 }],
    ["ring", 1, { wisps: 2, lava: 2, braid: 0.3, charm: "any" }],
    ["ring", 1, { wisps: 2, fire: 1, braid: 0.4, charm: "any" }],
    ["square", 2, { wisps: 2, lava: 2, fire: 2, braid: 0.25, charm: "any" }],
    ["cross", 2, { wisps: 3, lava: 3, fire: 2, patrol: 1, braid: 0.25, charm: "any" }],
    ["ring", 2, { wisps: 3, guardian: "fire", lava: 2, patrol: 1, braid: 0.3, charm: "any" }],
  ],
  // Blizzard gusts, ice, snowmen.
  frost: [
    ["ring", 0, { wisps: 1, gust: true, braid: 0.4 }],
    ["ring", 1, { wisps: 2, gust: true, ice: 2, charm: "any" }],
    ["ring", 1, { wisps: 2, snow: 2, ice: 1, braid: 0.4, charm: "any" }],
    ["isle", 2, { wisps: 2, snow: 2, gust: true, gloom: 2, charm: "any" }],
    ["hex", 2, { wisps: 3, snow: 2, ice: 3, patrol: 1, shortcut: "goro", charm: "goro" }],
    ["ring", 2, { wisps: 3, guardian: "snow", gust: true, ice: 3, braid: 0.3, charm: "any" }],
  ],
  // Whirlpools that reverse the turning, jellyfish, and something following.
  abyss: [
    ["ring", 0, { wisps: 1, whirl: 1, braid: 0.4 }],
    ["ring", 1, { wisps: 2, whirl: 2, water: 1, charm: "any" }],
    ["square", 2, { wisps: 2, patrol: 3, water: 2, charm: "any" }],
    ["diamond", 2, { wisps: 3, whirl: 2, patrol: 2, fan: 2, charm: "any" }],
    ["isle", 3, { wisps: 3, shrine: "yurei", whirl: 3, patrol: 2, water: 3, charm: "any" }],
    ["ring", 2, { wisps: 3, hunter: 26, whirl: 2, water: 2, braid: 0.35, charm: "any" }],
  ],
  // Sweeping beams, blackouts, crumbling stone, the Reaper.
  doom: [
    ["ring", 0, { wisps: 1, beam: 1, braid: 0.4 }],
    ["ring", 1, { wisps: 2, dark: true, gloom: 1, charm: "any" }],
    ["ring", 1, { wisps: 2, hunter: 24, braid: 0.35, charm: "any" }],
    ["tall", 2, { wisps: 2, beam: 2, crumble: 3, dark: true, charm: "any" }],
    ["cross", 3, { wisps: 3, hunter: 30, fire: 2, crumble: 3, charm: "any" }],
    ["ring", 3, { wisps: 3, hunter: 28, beam: 2, dark: true, crumble: 3, braid: 0.3, charm: "any" }],
  ],
};

/** The ball each district is about, and its players start with. */
export const DISTRICT_BALL = {
  rooftop: "pom",
  hanabi: "pom",
  sky: "pom",
  inferno: "pom",
  arcade: "goro",
  frost: "pom",
  festival: "yurei",
  abyss: "yurei",
  reef: "awa",
  onsen: "mame",
  doom: "mame",
  rift: "pyon",
} as const;

/** The balls met by the time you reach a district. */
export const KNOWN_BALLS: Record<StopId, BallId[]> = {
  rooftop: ["pom"],
  hanabi: ["pom", "kabu"],
  sky: ["pom", "mochi"],
  inferno: ["pom"],
  arcade: ["pom", "goro"],
  frost: ["pom", "goro"],
  festival: ["pom", "goro", "yurei"],
  abyss: ["pom", "goro", "yurei"],
  reef: ["pom", "goro", "yurei", "awa"],
  onsen: ["pom", "goro", "yurei", "awa", "mame"],
  doom: ["pom", "goro", "yurei", "awa", "mame"],
  rift: ["pom", "goro", "yurei", "awa", "mame", "pyon"],
};

export function recipeFor(stop: StopId, index: number): Recipe {
  const [shape, size, rest] = PLANS[stop][index]!;
  return { stop, shape, size, braid: 0.18, ...rest };
}
