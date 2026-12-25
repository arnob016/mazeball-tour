"use client";

import { BALLS, type BallId } from "~/game/balls";
import { formatTime } from "~/game/replay";
import { TURN_SPEEDS } from "~/game/sim";
import { api } from "~/trpc/react";
import { SPEED_NAMES } from "./Hud";

/** A level's fastest times, or the deepest endless runs. */
export function Leaderboard({ board, turnSpeed }: { board: string; turnSpeed: number }) {
  const top = api.score.top.useQuery({ board, turnSpeed });
  const runs = !!top.data?.some((row) => row.floors > 0);
  return (
    <section className="text-left text-sm">
      <h2 className="tag text-xs">{board === "endless" || board.startsWith("daily-") ? "Deepest runs" : "Fastest runs"} at {SPEED_NAMES[TURN_SPEEDS.indexOf(turnSpeed as 180)]} speed</h2>
      {top.isLoading ? <p className="opacity-70">Loading times…</p> : null}
      {top.isError ? <p className="text-alarm">Could not load times.</p> : null}
      {top.data?.length === 0 ? <p className="opacity-70">No runs posted yet.</p> : null}
      <ol>
        {top.data?.slice(0, 5).map((row, i) => (
          <li key={row.name} className="flex gap-2 border-b-2 border-dashed border-ink/20 py-1 tabular-nums">
            <span className="w-5 opacity-70">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate">{row.name}</span>
            {runs ? <strong>{row.floors} {row.floors === 1 ? "floor" : "floors"}</strong> : <span className="opacity-70">{BALLS[row.ball as BallId]?.name}</span>}
            <span>{formatTime(row.ticks)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
