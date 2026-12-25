"use client";

import { BALLS, type BallId } from "~/game/balls";
import { TURN_SPEEDS } from "~/game/sim";
import type { StopId } from "~/game/level";
import { THEMES } from "~/game/theme";
import { Falling, Host } from "./Juice";

export const SPEED_NAMES = ["Stroll", "Jog", "Run", "Dash", "Zoom"];

export function SpeedPicker({ speed, onPick }: { speed: number; onPick: (speed: number) => void }) {
  return (
    <div role="radiogroup" aria-label="Turn speed" className="text-left">
      <p className="text-sm">Turn speed: {SPEED_NAMES[TURN_SPEEDS.indexOf(speed as 180)]}</p>
      <div className="mt-1 flex items-end gap-1">
        {TURN_SPEEDS.map((s, i) => (
          <button
            key={s}
            role="radio"
            aria-checked={s === speed}
            aria-label={`${SPEED_NAMES[i]}, ${s} degrees a second`}
            className={`flex-1 -skew-x-12 border-2 border-ink transition-transform hover:-translate-y-1 ${s <= speed ? "bg-sun" : "bg-paper"}`}
            style={{ height: 14 + i * 5 }}
            onClick={() => onPick(s)}
          />
        ))}
      </div>
    </div>
  );
}

export function Title({ accent, place, name, className }: { accent: string; place: string; name: string; className: string }) {
  return (
    <div className={`pointer-events-none absolute left-1/2 w-max -translate-x-1/2 text-center ${className}`}>
      <p key={place} className="slide tag text-xs" style={{ background: accent }}>{place}</p>
      <h1 className="logo text-3xl sm:text-4xl short:text-xl">
        <Falling key={name} text={name} />
      </h1>
    </div>
  );
}

/** Time, tries, wisps: the corner card. */
export function Clock({ timerRef, accent, children }: { timerRef: React.RefObject<HTMLSpanElement | null>; accent: string; children: React.ReactNode }) {
  return (
    <div className="panel pointer-events-none absolute left-3 top-3 -rotate-2 px-4 py-1 sm:left-6 sm:top-5 sm:px-5" style={{ "--accent": accent } as React.CSSProperties}>
      <span ref={timerRef} className="block font-display text-2xl tabular-nums sm:text-4xl short:text-2xl">0:00.000</span>
      {children}
    </div>
  );
}

export function Wisps({ total, got }: { total: number; got: number }) {
  return (
    <span className="flex items-center gap-1" aria-label={`${got} of ${total} wisps`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`inline-block size-3 rotate-45 rounded-full rounded-tl-none border-2 border-ink ${i < got ? "beat bg-[#7ef0ff]" : "bg-transparent"}`} />
      ))}
      <span className="ml-1">{got < total ? "wisps" : "go to the gate"}</span>
    </span>
  );
}

/** The host talks before the run, with a word on the ball you have chosen. */
export function Dialogue({ stop, line, ball }: { stop: StopId; line: string; ball: BallId }) {
  return (
    <div className="pointer-events-none absolute bottom-3 left-1/2 w-[min(36rem,94vw)] -translate-x-1/2 xl:left-5 xl:w-[23rem] xl:translate-x-0 short:left-3 short:w-80 short:translate-x-0">
      <Host stop={stop} line={line} />
      <p className="tag mt-2 ml-2 text-xs short:hidden">
        {BALLS[ball].name}: {BALLS[ball].trait}
      </p>
    </div>
  );
}
