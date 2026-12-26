// Which carving of an endless floor or daily room gets played: the first one the
// solver can finish. The browser's worker and the server must agree, so it
// lives here. Daily rooms are worked out ahead (`npm run daily`), since they are
// long and slow to prove.
import { buildDaily } from "./daily.ts";
import table from "./daily.json" with { type: "json" };
import { buildFloor, MAX_ATTEMPTS } from "./endless.ts";
import { solve } from "./solver.ts";

export function pickAttempt(seed: number, floor: number, daily = false) {
  const known = daily ? (table as Record<string, number[]>)[seed]?.[floor] : undefined;
  return known ?? proveAttempt(seed, floor, daily).attempt;
}

export function proveAttempt(seed: number, floor: number, daily = false) {
  const build = daily ? buildDaily : buildFloor;
  // A daily room is long, so it gets longer to be proven.
  const effort = daily ? { width: 500, maxSeconds: 150 } : { width: 400, maxSeconds: 45 };
  let fallback = -1;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const level = build(seed, floor, attempt);
    if (!level) continue;
    if (fallback < 0) fallback = attempt;
    if (solve(level, { ball: "pom", ...effort })) return { attempt, proven: true };
    if (attempt > 6) break;
  }
  // The maze itself is always connected; better an unproven floor than none.
  return { attempt: Math.max(0, fallback), proven: false };
}
