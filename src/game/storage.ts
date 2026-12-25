import type { BallId } from "./balls.ts";
import type { Replay } from "./replay.ts";

const KEY = "mazeball-tour-6"; // floors changed: older times do not compare

/** A stored best run, for the ghost. */
export type Run = { replay: Replay; ball: BallId; turnSpeed: number };

export type Saved = {
  best: Record<string, number>;
  runs: Record<string, Run>;
  charms: Record<string, true>;
  name: string;
  sfx: boolean;
  music: boolean;
  ghost: boolean;
  turnSpeed: number;
  endless: { floors: number; ticks: number };
};

/**
 * What makes a leaderboard name yours. Kept apart from the save, which is reset
 * when floors change.
 */
export function playerSecret() {
  let secret = localStorage.getItem("mazeball-player");
  if (!secret) {
    secret = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem("mazeball-player", secret);
  }
  return secret;
}

export function load(): Saved {
  const empty: Saved = { best: {}, runs: {}, charms: {}, name: "", sfx: true, music: true, ghost: true, turnSpeed: 180, endless: { floors: 0, ticks: 0 } };
  try {
    return { ...empty, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Saved>) };
  } catch {
    return empty;
  }
}

export function save(change: Partial<Saved>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...load(), ...change }));
  } catch {
    // Private browsing can refuse storage; the game still plays.
  }
}
