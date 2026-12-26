"use client";

import { useEffect } from "react";

import { BALL_IDS, BALLS, type BallId } from "~/game/balls";
import { Portrait } from "./Portrait";

/** Choose a ball. Number keys 1 to 8 do the same. */
export function BallPicker({ ball, onPick, balls = BALL_IDS, next, className = "" }: { ball: BallId; onPick: (ball: BallId) => void; balls?: BallId[]; next?: BallId; className?: string }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
      const id = BALL_IDS[Number(e.key) - 1];
      if (id && balls.includes(id)) onPick(id);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onPick, balls]);

  return (
    <div className={`panel flex gap-1 p-1.5 max-[430px]:gap-0 max-[430px]:p-1 ${className}`} role="radiogroup" aria-label="Which ball rolls">
      {balls.map((id) => (
        <button
          key={id}
          role="radio"
          aria-checked={id === ball}
          aria-label={`${BALLS[id].name}. ${BALLS[id].trait}`}
          title={`${BALL_IDS.indexOf(id) + 1}. ${BALLS[id].name}: ${BALLS[id].trait}`}
          className={`relative rounded-xl p-1.5 max-[430px]:p-1 transition-colors duration-150 ${id === ball ? "bg-ink/10 ring-2 ring-ink ring-inset" : "hover:bg-ink/5"}`}
          onClick={(e) => {
            e.currentTarget.blur();
            onPick(id);
          }}
        >
          <Portrait ball={id} className={`size-8 sm:size-10 short:size-7 ${balls.length > 6 ? "max-[430px]:size-7" : ""}`} />
          {id === next ? <span className="absolute -left-1 -top-2 -rotate-6 border-2 border-ink bg-sun px-1 text-[0.6rem] font-bold leading-tight">next</span> : null}
        </button>
      ))}
    </div>
  );
}
