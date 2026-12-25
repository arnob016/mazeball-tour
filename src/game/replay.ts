import type { BallId } from "./balls.ts";
import type { Level } from "./level.ts";
import { createState, step, HZ, type Input, type State } from "./sim.ts";

/** Run-length encoded inputs: [input, ticks]. */
export type Replay = [Input, number][];

export const MAX_TICKS = HZ * 300;
export const MAX_RUNS = 4000;

export function record(replay: Replay, input: Input, ticks = 1) {
  const last = replay[replay.length - 1];
  if (last?.[0] === input) last[1] += ticks;
  else replay.push([input, ticks]);
}

/** Play a replay from the start. The result, not the client, says if it won. */
export function simulate(level: Level, replay: Replay, ball?: BallId, turnSpeed?: number): State {
  const state = createState(level, ball, turnSpeed);
  for (const [input, ticks] of replay) {
    for (let i = 0; i < ticks; i++) {
      if (state.status !== "playing" || state.tick >= MAX_TICKS) return state;
      step(level, state, input);
    }
  }
  return state;
}

export function formatTime(ticks: number) {
  const ms = Math.round((ticks * 1000) / HZ);
  const m = Math.floor(ms / 60000);
  const s = ((ms % 60000) / 1000).toFixed(3).padStart(6, "0");
  return `${m}:${s}`;
}
