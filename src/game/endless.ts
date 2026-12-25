// Endless mode: floor after floor, carved from a run seed. The browser and the
// server build the same floor from the same numbers.
import { generate, type Recipe } from "./generate.ts";
import type { Level, StopId } from "./level.ts";
import { rng, type Shape } from "./maze.ts";
import { DISTRICT_BALL } from "./plans.ts";
import { STOP_IDS } from "./world.ts";

export const HEARTS = 3;
export const MAX_ATTEMPTS = 40;
export const FLOORS_PER_DISTRICT = 2;

const DAY = 86_400_000;
export const dailyId = (now = Date.now()) => `daily-${new Date(now).toISOString().slice(0, 10)}`;
/** The run seed everyone shares on one date. */
export function dailySeed(id: string) {
  const day = Date.parse(`${id.slice(6)}T00:00:00Z`) / DAY;
  return Number.isInteger(day) ? day * 7919 : NaN;
}

const mix = (a: number, b: number) => ((a % 1000003) * 9176 + b * 613 + 11) % 2147483000;

export function floorStop(seed: number, floor: number): StopId {
  // Two easy floors on the roof, then the worlds in an order of the run's own.
  if (floor < 2) return "rooftop";
  const order: StopId[] = rng(mix(seed, 9001)).shuffle(STOP_IDS.filter((s) => s !== "rooftop"));
  order.push("rooftop");
  return order[Math.floor((floor - 2) / FLOORS_PER_DISTRICT) % order.length]!;
}

type Feature = "gloom" | "patrol" | "bumpers" | "boost" | "fan" | "water" | "ice" | "mud" | "crumble" | "compass" | "oneway" | "lantern";

/** What each district likes to throw in. */
const FEATURES: Record<StopId, Feature[]> = {
  rooftop: ["gloom", "bumpers", "patrol", "boost"],
  arcade: ["boost", "lantern", "bumpers", "gloom"],
  festival: ["fan", "patrol", "gloom", "lantern"],
  reef: ["water", "crumble", "gloom", "patrol"],
  onsen: ["ice", "mud", "oneway", "gloom"],
  rift: ["compass", "bumpers", "patrol", "crumble", "oneway", "lantern"],
  inferno: ["patrol", "gloom", "bumpers"],
  frost: ["ice", "gloom", "patrol"],
  abyss: ["water", "patrol", "fan"],
  doom: ["crumble", "gloom", "patrol"],
};

/** The thing a world is about, always there when you visit it. */
function signature(recipe: Recipe, floor: number, amount: number, r: ReturnType<typeof rng>) {
  const many = Math.min(3, amount);
  const boss = floor > 6 && r.random() < 0.3;
  if (recipe.stop === "inferno") {
    recipe.lava = many;
    if (floor >= 3) recipe.fire = Math.min(2, amount);
    if (boss) recipe.guardian = "fire";
  } else if (recipe.stop === "frost") {
    recipe.gust = true;
    recipe.snow = Math.min(2, amount);
    if (boss) recipe.guardian = "snow";
  } else if (recipe.stop === "abyss") {
    recipe.whirl = many;
    if (boss) recipe.hunter = Math.min(34, 20 + floor);
  } else if (recipe.stop === "doom") {
    const kind = r.int(3);
    if (kind === 0) recipe.hunter = Math.min(34, 20 + floor);
    if (kind === 1) recipe.beam = Math.min(2, amount);
    if (kind === 2) recipe.dark = true;
    if (floor > 9) recipe.dark = true;
  }
}

const SHAPES: Shape[] = ["square", "tall", "diamond", "cross", "isle", "hex", "ring"];

/** Floors grow with depth: bigger mazes, more spirits, more in the way. */
export function floorRecipe(seed: number, floor: number): Recipe {
  const r = rng(mix(seed, floor));
  const stop = floorStop(seed, floor);
  // The first three floors are small easy circles.
  const size = floor < 1 ? 0 : floor < 3 ? 1 : floor < 5 ? 2 : floor < 10 ? 3 : 4;
  const recipe: Recipe = {
    stop,
    shape: floor < 3 ? "ring" : r.pick(SHAPES),
    size,
    braid: floor < 3 ? 0.35 : 0.12 + r.random() * 0.16,
    wisps: Math.min(4, 1 + Math.floor((floor + 1) / 3)),
    charm: floor % 3 === 2 ? "any" : undefined,
  };
  const features = r.shuffle([...FEATURES[stop]]).slice(0, Math.min(3, Math.floor((floor + 1) / 3)));
  const amount = Math.min(4, 1 + Math.floor(floor / 5));
  for (const feature of features) {
    if (feature === "lantern") recipe.lantern = true;
    else if (feature === "crumble") recipe.crumble = amount + 1;
    else if (feature === "oneway") recipe.oneway = Math.min(2, amount);
    else recipe[feature] = amount;
  }
  signature(recipe, floor, amount, r);
  // Now and then a wall that needs this district's friend.
  const friend = DISTRICT_BALL[stop];
  if (floor >= 2 && friend !== "pom" && r.random() < 0.55) {
    recipe.shrine = friend;
    recipe.shortcut = friend;
  }
  return recipe;
}

/** What the host says: only about things that are really on this floor. */
function hint(recipe: Recipe, floor: number) {
  const about: [unknown, string][] = [
    [recipe.guardian, "A big one! Watch which way it throws next."],
    [recipe.hunter, "Something is coming for you. Keep moving."],
    [recipe.lava, "The lava flares up, then cools. Cross while it's dark."],
    [recipe.fire, "Cross just after a fireball passes."],
    [recipe.gust, "Blizzard! The wind will push you sideways."],
    [recipe.snow, "Snowballs won't hurt you, but they will push you."],
    [recipe.whirl, "Whirlpools reverse your controls for a while."],
    [recipe.beam, "Move in just behind the sweeping beam."],
    [recipe.dark, "The lights go out now and then. Remember the way."],
    [recipe.shrine, "The shrine changes your ball. You will need it."],
    [recipe.lantern, "The lantern switch opens the red shutters and closes the blue."],
    [recipe.compass, "A compass door opens only when its arrow points down."],
    [recipe.crumble, "Cracked tiles only hold you once."],
    [recipe.oneway, "Some doors only open one way."],
    [recipe.patrol, "Watch the blobs move, then go."],
    [recipe.gloom, "Stay clear of the ink blobs."],
    [recipe.fan, "Watch out for the big pinwheels."],
    [recipe.water, "In water you float. Turn the floor over to sink."],
    [recipe.ice, "It's icy, so you won't slow down easily."],
    [recipe.mud, "Mud will slow you right down."],
    [recipe.boost, "The arrows give you a burst of speed."],
    [recipe.bumpers, "The red drums will bounce you back."],
  ];
  const here = about.filter(([on]) => on).map(([, line]) => line);
  return here[floor % here.length] ?? "Gather every spirit, then find the gate.";
}

export function buildFloor(seed: number, floor: number, attempt: number): Level | null {
  const recipe = floorRecipe(seed, floor);
  return generate(
    recipe,
    mix(mix(seed, floor), attempt + 1),
    `floor-${seed}-${floor}-${attempt}`,
    `Floor ${floor + 1}`,
    hint(recipe, floor),
  );
}
