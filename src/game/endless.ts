// Endless mode: floor after floor, carved from a run seed. The browser and the
// server build the same floor from the same numbers.
import type { BallId } from "./balls.ts";
import { generate, type Recipe } from "./generate.ts";
import type { Level, StopId } from "./level.ts";
import { rng, type Shape } from "./maze.ts";
import { DISTRICT_BALL } from "./plans.ts";
import { STOP_IDS } from "./world.ts";

export const HEARTS = 3;
export const MAX_ATTEMPTS = 40;

const DAY = 86_400_000;
export const dailyId = (now = Date.now()) => `daily-${new Date(now).toISOString().slice(0, 10)}`;
/** The run seed everyone shares on one date. */
export function dailySeed(id: string) {
  const day = Date.parse(`${id.slice(6)}T00:00:00Z`) / DAY;
  return Number.isInteger(day) ? day * 7919 : NaN;
}

const mix = (a: number, b: number) => ((a % 1000003) * 9176 + b * 613 + 11) % 2147483000;

export function floorStop(seed: number, floor: number): StopId {
  // One easy floor on the roof, then the worlds in an order of the run's own,
  // each for as long as the run likes: one to three floors.
  if (floor < 1) return "rooftop";
  const order: StopId[] = rng(mix(seed, 9001)).shuffle(STOP_IDS.filter((s) => s !== "rooftop"));
  order.push("rooftop");
  const stay = rng(mix(seed, 9002));
  let end = 1;
  for (let i = 0; ; i++) {
    end += 1 + stay.int(3);
    if (floor < end) return order[i % order.length]!;
  }
}

/** Balls with no wall of their own, offered by a shrine in their world. */
const SHRINE_ONLY: Partial<Record<StopId, BallId>> = { hanabi: "kabu", sky: "mochi" };

type Feature = "gloom" | "patrol" | "bumpers" | "boost" | "fan" | "water" | "ice" | "mud" | "crumble" | "compass" | "oneway" | "lantern";

/** What each district likes to throw in. */
const FEATURES: Record<StopId, Feature[]> = {
  rooftop: ["gloom", "bumpers", "patrol", "boost"],
  arcade: ["boost", "lantern", "bumpers", "gloom"],
  festival: ["fan", "patrol", "gloom", "lantern"],
  reef: ["water", "crumble", "gloom", "patrol"],
  onsen: ["ice", "mud", "oneway", "gloom"],
  rift: ["compass", "bumpers", "patrol", "crumble", "oneway", "lantern"],
  hanabi: ["gloom", "bumpers", "boost", "patrol"],
  sky: ["fan", "patrol", "bumpers", "crumble"],
  inferno: ["patrol", "gloom", "bumpers"],
  frost: ["ice", "gloom", "patrol"],
  abyss: ["water", "patrol", "fan"],
  doom: ["crumble", "gloom", "patrol"],
};

/** The thing a world is about, always there when you visit it. */
function signature(recipe: Recipe, floor: number, amount: number, r: ReturnType<typeof rng>) {
  const many = Math.min(3, amount);
  const boss = floor > 6 && r.random() < 0.3;
  if (recipe.stop === "hanabi") {
    recipe.bombs = many;
    if (floor >= 4) recipe.magnet = Math.min(2, amount);
  } else if (recipe.stop === "sky") {
    recipe.balloons = many;
    if (floor >= 4) recipe.lock = true;
  } else if (recipe.stop === "inferno") {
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
    // No chaser or laser while a run is young: these floors only go dark.
    const kind = floor < 5 ? 2 : r.int(3);
    if (kind === 0) recipe.hunter = Math.min(34, 20 + floor);
    if (kind === 1) recipe.beam = Math.min(2, amount);
    if (kind === 2) recipe.dark = true;
    if (floor > 9) recipe.dark = true;
  }
}

const SHAPES: Shape[] = ["square", "tall", "diamond", "cross", "isle", "hex", "ring", "frame", "pyramid", "hourglass", "twin", "tri", "star"];

type Loan = NonNullable<Recipe["loan"]>;

/** Dangers that can turn up in a world they do not belong to. */
const LOANS: Record<Loan, (recipe: Recipe, floor: number, amount: number) => void> = {
  bombs: (recipe, _, amount) => (recipe.bombs = Math.min(2, amount)),
  balloons: (recipe, _, amount) => (recipe.balloons = Math.min(2, amount)),
  magnet: (recipe, _, amount) => (recipe.magnet = Math.min(2, amount)),
  lava: (recipe) => (recipe.lava = 2),
  fire: (recipe) => (recipe.fire = 1),
  snow: (recipe) => (recipe.snow = 1),
  gust: (recipe) => (recipe.gust = true),
  whirl: (recipe) => (recipe.whirl = 1),
  beam: (recipe) => (recipe.beam = 1),
  hunter: (recipe, floor) => (recipe.hunter = Math.min(34, 20 + floor)),
  dark: (recipe) => (recipe.dark = true),
};

/** The things that each take a place of their own in the maze. */
const CROWD = ["gloom", "patrol", "bumpers", "boost", "fan", "water", "ice", "mud", "crumble", "lava", "bombs", "balloons"] as const;

/** Floors grow with depth: bigger mazes, more spirits, more in the way. */
export function floorRecipe(seed: number, floor: number): Recipe {
  const r = rng(mix(seed, floor));
  const stop = floorStop(seed, floor);
  // The first floor is a small easy circle. After it, depth sets the usual size,
  // with now and then a smaller or a bigger one.
  const usual = floor < 1 ? 0 : floor < 3 ? 1 : floor < 5 ? 2 : floor < 10 ? 3 : 4;
  const roll = r.random();
  const surprise = floor < 1 ? 0 : roll < 0.15 ? -1 : roll > 0.85 ? 1 : 0;
  const size = Math.max(0, Math.min(floor < 3 ? 2 : 4, usual + surprise));
  const recipe: Recipe = {
    stop,
    shape: floor < 1 ? "ring" : r.pick(SHAPES),
    size,
    braid: floor < 1 ? 0.35 : 0.12 + r.random() * 0.16,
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
  // The second floor shows a new world without anything that can end the run.
  if (floor < 2) for (const key of ["bombs", "balloons", "lava"] as const) delete recipe[key];
  // Deep in a run, half the floors borrow a danger from another world.
  if (floor >= 8 && r.random() < 0.5) {
    const loan = r.pick((Object.keys(LOANS) as Loan[]).filter((key) => !recipe[key]));
    LOANS[loan](recipe, floor, amount);
    recipe.loan = loan;
  }
  // Now and then a wall that needs this district's friend.
  const friend = DISTRICT_BALL[stop];
  if (floor >= 2 && friend !== "pom" && r.random() < 0.55) {
    recipe.shrine = friend;
    recipe.shortcut = friend;
  }
  const extra = SHRINE_ONLY[stop];
  if (floor >= 2 && extra && r.random() < 0.55) recipe.shrine = extra;
  return recipe;
}

/** What the host says: only about things that are really on this floor. */
function hint(recipe: Recipe, floor: number) {
  const about: [keyof Recipe, string][] = [
    ["guardian", "A big one! Watch which way it throws next."],
    ["hunter", "Something is coming for you. Keep moving."],
    ["bombs", "Bombs roll when you turn. Keep out of their way!"],
    ["balloons", "Those balloons float up, the opposite way to you."],
    ["lock", "Find the key to open the locked door."],
    ["magnet", "Magnets pull you in. Swing wide, or use them."],
    ["lava", "The lava flares up, then cools. Cross while it's dark."],
    ["fire", "Cross just after a fireball passes."],
    ["gust", "Blizzard! The wind will push you sideways."],
    ["snow", "Snowballs won't hurt you, but they will push you."],
    ["whirl", "Whirlpools reverse your controls for a while."],
    ["beam", "Move in just behind the sweeping beam."],
    ["dark", "The lights go out now and then. Remember the way."],
    ["shrine", "The shrine changes your ball. You will need it."],
    ["lantern", "The lantern switch opens the red shutters and closes the blue."],
    ["compass", "A compass door opens only when its arrow points down."],
    ["crumble", "Cracked tiles only hold you once."],
    ["oneway", "Some doors only open one way."],
    ["patrol", "Watch the blobs move, then go."],
    ["gloom", "Stay clear of the ink blobs."],
    ["fan", "Watch out for the big pinwheels."],
    ["water", "In water you float. Turn the floor over to sink."],
    ["ice", "It's icy, so you won't slow down easily."],
    ["mud", "Mud will slow you right down."],
    ["boost", "The arrows give you a burst of speed."],
    ["bumpers", "The red drums will bounce you back."],
  ];
  // A borrowed danger is a surprise, so the host speaks of that one.
  if (recipe.loan) {
    const warning = about.find(([key]) => key === recipe.loan);
    if (warning) return warning[1];
  }
  const here = about.filter(([key]) => recipe[key]).map(([, line]) => line);
  return here[floor % here.length] ?? "Gather every spirit, then find the gate.";
}

export function buildFloor(seed: number, floor: number, attempt: number): Level | null {
  const recipe = floorRecipe(seed, floor);
  // Some mazes have no room for everything. Later tries take a bigger one and
  // ask for fewer of the things that take up room, so every floor gets built.
  const ease = Math.floor(attempt / 10);
  if (ease) {
    recipe.size = Math.min(4, recipe.size + ease);
    for (const key of CROWD) if (recipe[key]) recipe[key] = Math.max(1, recipe[key] - ease);
  }
  return generate(
    recipe,
    mix(mix(seed, floor), attempt + 1),
    `floor-${seed}-${floor}-${attempt}`,
    `Floor ${floor + 1}`,
    hint(recipe, floor),
  );
}
