"use client";

import { useEffect, useRef } from "react";

import { Painter } from "~/game/backdrop";
import type { StopId } from "~/game/level";

/** A painted, moving scene that fills its parent. */
export function Backdrop({ stop, seed, className = "fixed inset-0 -z-10" }: { stop: StopId; seed: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const painter = new Painter();
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let seen = true;
    let last = -1000;
    const watch = new IntersectionObserver(([entry]) => (seen = entry!.isIntersecting));
    watch.observe(canvas);
    const loop = (now: number) => {
      // 30 frames a second is plenty for snow and fish.
      if (seen && now - last > (calm ? 1e9 : 32)) {
        last = now;
        painter.draw(canvas, stop, seed, now / 1000);
      }
      frame = requestAnimationFrame(loop);
    };
    painter.draw(canvas, stop, seed, 0);
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, [stop, seed]);
  return <canvas ref={ref} className={`${className} size-full`} aria-hidden />;
}
