"use client";

// The score screen: the time races up, the rank is stamped, the host reacts.
import { useEffect } from "react";

import type { StopId } from "~/game/level";
import { rankFor, rankTimes } from "~/game/ranks";
import { formatTime } from "~/game/replay";
import { sound } from "~/game/sound";
import { THEMES } from "~/game/theme";
import { DISTRICTS } from "~/game/world";
import { CountUp, Host, Sheet } from "./Juice";

type Props = {
  stop: StopId;
  level: string;
  par: number;
  hasCharm: boolean;
  result: { ticks: number; charm: boolean; newBest: boolean };
  children: React.ReactNode;
};

export function Results({ stop, level, par, hasCharm, result, children }: Props) {
  const rank = rankFor(par, result.ticks);
  const accent = THEMES[stop].accent;
  const { cheers } = DISTRICTS[stop];
  useEffect(() => {
    const timer = window.setTimeout(() => sound.slam(), 850);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <Sheet>
      <p className="logo -rotate-4 text-6xl sm:text-7xl short:text-4xl" style={{ color: "var(--color-sun)" }}>
        {[..."CLEAR!"].map((letter, i) => (
          <span key={i} className="drop" style={{ animationDelay: `${i * 60}ms` }}>{letter}</span>
        ))}
      </p>

      <div className="panel rise relative px-5 pb-4 pt-5 short:pb-2 short:pt-3" style={{ animationDelay: "0.15s", "--accent": accent } as React.CSSProperties}>
        <span className="tag absolute -top-3 left-4 text-xs" style={{ background: accent }}>{level}</span>
        <p className="font-display text-5xl tabular-nums max-[400px]:text-4xl short:text-3xl">
          <CountUp value={result.ticks} format={formatTime} />
        </p>
        {result.newBest ? <p className="slam tag mt-1 text-sm" style={{ animationDelay: "1.1s", background: "var(--color-alarm)" }}>New best!</p> : null}

        <div className="mt-3 flex items-center justify-center gap-5 max-[400px]:gap-3 short:mt-1">
          <div className="slam grid size-28 shrink-0 place-items-center max-[400px]:size-20 short:size-20 rounded-full border-4 border-ink" style={{ animationDelay: "0.85s", background: rank?.color ?? "#8b8f9c" }}>
            <span className="logo text-6xl short:text-4xl" aria-label={`Rank ${rank?.name ?? "C"}`}>{rank?.name ?? "C"}</span>
          </div>
          <ul className="space-y-1 text-left text-sm tabular-nums max-[400px]:text-xs">
            {rankTimes(par).map((r, i) => (
              <li key={r.name} className="slide flex items-center gap-2" style={{ animationDelay: `${0.4 + i * 0.12}s`, opacity: result.ticks <= r.ticks ? 1 : 0.4 }}>
                <span className="grid size-5 place-items-center border-2 border-ink font-display text-xs text-paper" style={{ background: r.color }}>{r.name}</span>
                under {formatTime(r.ticks)}
              </li>
            ))}
            {hasCharm ? (
              <li className="slide" style={{ animationDelay: "0.8s", opacity: result.charm ? 1 : 0.55 }}>
                {result.charm ? "Charm found!" : "A charm is still hidden"}
              </li>
            ) : null}
          </ul>
        </div>
      </div>

      <Host stop={stop} line={rank?.name === "S" ? cheers.great : cheers.okay} className="rise justify-center text-left short:hidden!" />
      {children}
    </Sheet>
  );
}
