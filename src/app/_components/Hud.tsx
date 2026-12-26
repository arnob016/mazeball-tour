"use client";

import { BALLS, type BallId } from "~/game/balls";
import { TURN_SPEEDS } from "~/game/sim";
import type { StopId } from "~/game/level";
import { SPIRITS, spiritPath } from "~/game/spirits";
import { INK, THEMES } from "~/game/theme";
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

/** Time, tries, spirits: the corner card. */
export function Clock({ timerRef, accent, children }: { timerRef: React.RefObject<HTMLSpanElement | null>; accent: string; children: React.ReactNode }) {
  return (
    <div className="panel pointer-events-none absolute left-3 top-3 -rotate-2 px-3 py-1 sm:left-6 sm:top-5 sm:px-5" style={{ "--accent": accent } as React.CSSProperties}>
      <span ref={timerRef} className="block font-display text-xl tabular-nums sm:text-4xl short:text-2xl">0:00.000</span>
      {children}
    </div>
  );
}

export function Spirits({ stop, total, got }: { stop: StopId; total: number; got: number }) {
  const kind = SPIRITS[stop];
  return (
    <span className="flex items-center gap-1" aria-label={`${got} of ${total} spirits`}>
      {Array.from({ length: total }, (_, i) => (
        <svg key={i} viewBox="-1.35 -1.35 2.7 2.7" className={`size-4 ${i < got ? "beat" : ""}`} aria-hidden>
          <path d={spiritPath(kind.outline)} fill={i < got ? kind.color : "none"} stroke={INK} strokeWidth={0.24} strokeLinejoin="round" />
          {i < got ? kind.marks.map((mark, n) => <path key={n} d={spiritPath(mark.points)} fill={mark.color} />) : null}
        </svg>
      ))}
      <span className="ml-1">{got < total ? "spirits" : "go to the gate"}</span>
    </span>
  );
}

/** The host talks before the run, with a word on the ball you have chosen. */
export function Dialogue({ stop, line, ball, children }: { stop: StopId; line: string; ball: BallId; children?: React.ReactNode }) {
  return (
    <div className="pointer-events-none absolute bottom-3 left-1/2 w-[min(36rem,94vw)] -translate-x-1/2 xl:left-5 xl:w-[clamp(17rem,calc(50vw-50dvh),23rem)] xl:translate-x-0 short:left-3 short:w-[min(15rem,30vw)] short:translate-x-0">
      {children}
      <Host stop={stop} line={line} />
      <p className="tag mt-2 ml-2 text-xs max-sm:hidden short:hidden">
        {BALLS[ball].name}: {BALLS[ball].trait}
      </p>
    </div>
  );
}
