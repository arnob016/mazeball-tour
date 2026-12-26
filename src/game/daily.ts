// The daily run: five long rooms, the same for everyone on a date. Between
// them they use every mechanism in the game, and each room has four spirits
// and four shrines.
import type { BallId } from "./balls.ts";
import { generate, type Recipe } from "./generate.ts";
import type { Level, StopId } from "./level.ts";
import { rng, type Shape } from "./maze.ts";
import { STOP_IDS } from "./world.ts";

export const DAILY_FLOORS = 5;

const FORMS: BallId[] = ["goro", "yurei", "awa", "mame", "pyon", "kabu", "mochi"];
const SHAPES: Shape[] = ["square", "tall", "diamond", "cross", "isle", "hex", "frame", "pyramid", "hourglass", "twin", "tri", "star"];

/** Everything the game can put on a floor, and how much of it a room gets. */
const MECHANISMS: Partial<Recipe>[] = [
  { gloom: 2 }, { patrol: 2 }, { compass: 1 }, { oneway: 1 }, { lantern: true }, { crumble: 3 }, { bumpers: 2 },
  { boost: 2 }, { fan: 1 }, { water: 2 }, { ice: 2 }, { mud: 2 }, { lava: 2 }, { fire: 1 }, { snow: 1 },
  { guardian: "fire" }, { whirl: 1 }, { beam: 1 }, { hunter: 22 }, { gust: true }, { dark: true },
  { bombs: 2 }, { balloons: 2 }, { magnet: 1 }, { lock: true },
];

const mix = (a: number, b: number) => ((a % 1000003) * 9176 + b * 613 + 11) % 2147483000;

/** What a date decides: each room's world, mechanisms and shrines. */
export function dailyRooms(seed: number) {
  const r = rng(mix(seed, 77));
  const worlds: StopId[] = r.shuffle(STOP_IDS.filter((s) => s !== "rooftop")).slice(0, DAILY_FLOORS);
  const deal = r.shuffle([...MECHANISMS]);
  const used = new Map<BallId, number>();
  return worlds.map((stop, floor) => {
    // The least used balls first, so all of them turn up.
    const forms = r.shuffle([...FORMS]).sort((a, b) => (used.get(a) ?? 0) - (used.get(b) ?? 0)).slice(0, 4);
    for (const id of forms) used.set(id, (used.get(id) ?? 0) + 1);
    return { stop, forms: r.shuffle(forms), mechanisms: deal.filter((_, i) => i % DAILY_FLOORS === floor) };
  });
}

export function buildDaily(seed: number, floor: number, attempt: number): Level | null {
  const room = dailyRooms(seed)[floor];
  if (!room) return null;
  const r = rng(mix(mix(seed, floor), attempt + 1));
  const recipe: Recipe = Object.assign(
    // The first room is a circle, so the crates come too.
    { stop: room.stop, shape: floor ? r.pick(SHAPES) : ("ring" as const), size: 4, braid: 0.08, wisps: 4, charm: "any" as const, forms: room.forms },
    ...room.mechanisms,
  );
  return generate(recipe, mix(mix(seed, floor), attempt + 1), `daily-${seed}-${floor}-${attempt}`, `Room ${floor + 1}`, "Four shrines, four spirits. The arrow marks your next shrine.");
}
