// The campaign. `npm run campaign` finds the seeds; the floors are carved from
// them again here, identically in the browser and on the server.
import type { BallId } from "./balls.ts";
import campaign from "./campaign.json" with { type: "json" };
import { generate } from "./generate.ts";
import type { Level, StopId } from "./level.ts";
import { recipeFor } from "./plans.ts";
import { DISTRICTS, STOP_IDS } from "./world.ts";

export { STOP_IDS };

export type Entry = { level: Level; ball: BallId; par: number };

export const CAMPAIGN: Entry[] = (campaign as { id: string; stop: string; index: number; seed: number; ball: string; par: number }[]).map((e) => {
  const stop = e.stop as StopId;
  const level = generate(recipeFor(stop, e.index), e.seed, e.id, DISTRICTS[stop].levels[e.index]!, DISTRICTS[stop].lines[e.index]!);
  if (!level) throw new Error(`${e.id} no longer builds; run "npm run campaign"`);
  return { level, ball: e.ball as BallId, par: e.par };
});

export const levelsIn = (stop: StopId) => CAMPAIGN.filter((e) => e.level.stop === stop);
export const findEntry = (id: string) => CAMPAIGN.find((e) => e.level.id === id);
