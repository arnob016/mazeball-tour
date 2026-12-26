// Works out every daily room ahead of time and writes src/game/daily.json, so no
// player waits for one to be proven. Run it again after any change to physics,
// mazes, the generator or daily.ts.
import { writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";

import { DAILY_FLOORS } from "../src/game/daily.ts";
import { dailyId, dailySeed } from "../src/game/endless.ts";

const FIRST = Date.UTC(2026, 11, 26);
const DAYS = 737; // to the end of 2028

if (isMainThread) {
  const jobs = Array.from({ length: DAYS }, (_, day) => dailySeed(dailyId(FIRST + day * 86_400_000)));
  const table: Record<string, number[]> = {};
  const unproven: string[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.max(1, availableParallelism() - 2) }, () => {
      const worker = new Worker(new URL(import.meta.url), { workerData: true });
      return new Promise<void>((done, fail) => {
        const give = () => (next < jobs.length ? worker.postMessage(jobs[next++]) : void worker.terminate().then(() => done()));
        worker.on("error", fail);
        worker.on("message", ({ seed, rooms }: { seed: number; rooms: { attempt: number; proven: boolean }[] }) => {
          table[seed] = rooms.map((room) => room.attempt);
          rooms.forEach((room, floor) => room.proven || unproven.push(`seed ${seed}, room ${floor + 1}`));
          const count = Object.keys(table).length;
          if (count % 50 === 0) console.log(`${count} of ${DAYS} days`);
          give();
        });
        give();
      });
    }),
  );
  writeFileSync(new URL("../src/game/daily.json", import.meta.url), JSON.stringify(table) + "\n");
  console.log(`${DAYS} days written, ${unproven.length} rooms unproven`);
  for (const room of unproven) console.log(room);
} else if (workerData) {
  const { proveAttempt } = await import("../src/game/pick.ts");
  parentPort!.on("message", (seed: number) => {
    parentPort!.postMessage({ seed, rooms: Array.from({ length: DAILY_FLOORS }, (_, floor) => proveAttempt(seed, floor, true)) });
  });
}
