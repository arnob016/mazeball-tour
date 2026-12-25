// Which floors can be played. Every district's first two are open; each one
// after that opens when the floor before it has been cleared.
import { findEntry, levelsIn } from "./levels.ts";

export const OPEN_FLOORS = 2;

/** `best` holds a time for every cleared floor. */
export function unlocked(levelId: string, best: Record<string, number>) {
  const entry = findEntry(levelId);
  if (!entry) return false;
  const floors = levelsIn(entry.level.stop);
  const at = floors.indexOf(entry);
  return at < OPEN_FLOORS || levelId in best || floors[at - 1]!.level.id in best;
}
