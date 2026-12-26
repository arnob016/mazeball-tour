"use client";

// The small things that make menus feel alive.
import { useEffect, useState } from "react";

import type { StopId } from "~/game/level";
import { sound } from "~/game/sound";
import { THEMES } from "~/game/theme";
import { DISTRICTS } from "~/game/world";
import { Portrait } from "./Portrait";

/** A blip on reaching for something. Browsers allow it only after a first tap. */
export const blip = () => {
  if (navigator.userActivation?.hasBeenActive) sound.blip();
};

/** A number that races up to its value, clicking as it goes. */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(value);
    let frame = 0;
    let last = 0;
    const from = performance.now();
    const step = (now: number) => {
      // The first frame can be stamped a hair before the effect ran.
      const t = Math.min(1, Math.max(0, (now - from) / 750));
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (now - last > 55 && t < 1) {
        last = now;
        sound.tick();
      }
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{format(shown)}</>;
}

/** Letters that fall into place one after another. */
export function Falling({ text, delay = 0 }: { text: string; delay?: number }) {
  return (
    <span aria-label={text}>
      {[...text].map((letter, i) => (
        <span key={i} aria-hidden className="drop" style={{ animationDelay: `${delay + i * 55}ms` }}>
          {letter === " " ? "\u00a0" : letter}
        </span>
      ))}
    </span>
  );
}

/** A district host saying something, with a hop. */
export function Host({ stop, line, className = "", big = false }: { stop: StopId; line: string; className?: string; big?: boolean }) {
  return (
    <div className={`flex items-end gap-3 ${className}`} style={{ "--accent": THEMES[stop].accent } as React.CSSProperties}>
      <div key={line} className="hop panel shrink-0 bg-cream! p-1">
        <Portrait host={stop} className={big ? "size-20 sm:size-24 short:size-12" : "size-14 sm:size-20 short:size-12"} />
      </div>
      <div key={`${stop}${line}`} className="slide panel relative min-w-0 px-4 pb-2.5 pt-4">
        <span className="tag absolute -top-3 left-3 text-xs" style={{ background: THEMES[stop].accent }}>
          {DISTRICTS[stop].host.name}
        </span>
        <p className="leading-snug max-sm:text-sm short:text-xs">{line}</p>
      </div>
    </div>
  );
}

/** The menu that slides over a paused game. */
export function PauseMenu({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 bg-ink/45" role="dialog" aria-label="Paused">
      <div className="slide absolute inset-y-0 left-0 w-[min(26rem,100%)] bg-ink pr-3 [clip-path:polygon(0_0,100%_0,calc(100%-3rem)_100%,0_100%)]">
        <div className="halftone flex h-full flex-col justify-center gap-2 overflow-y-auto bg-paper py-6 pl-5 pr-14 [clip-path:polygon(0_0,100%_0,calc(100%-3rem)_100%,0_100%)]">
          <p className="logo mb-3 -rotate-3 text-5xl short:mb-0 short:text-3xl">Paused</p>
          {children}
        </div>
      </div>
    </div>
  );
}

/** The score side of the screen; the floor stays in view beside it. */
export function Sheet({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 flex justify-end overflow-y-auto max-md:justify-center max-md:bg-ink/80 short:justify-center short:bg-ink/80">
      <div className="my-auto w-full max-w-md space-y-4 p-5 pr-8 text-center md:mr-6 short:space-y-2 short:p-2">{children}</div>
    </div>
  );
}
