// Which carving of an endless floor gets played: the first one the solver can
// finish. The browser's worker and the server must agree, so it lives here.
import { buildFloor, MAX_ATTEMPTS } from "./endless.ts";
import { solve } from "./solver.ts";

export function pickAttempt(seed: number, floor: number) {
  let fallback = -1;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const level = buildFloor(seed, floor, attempt);
    if (!level) continue;
    if (fallback < 0) fallback = attempt;
    if (solve(level, { ball: "pom", width: 400, maxSeconds: 45 })) return attempt;
    if (attempt > 6) break;
  }
  // The maze itself is always connected; better an unproven floor than none.
  return Math.max(0, fallback);
}
