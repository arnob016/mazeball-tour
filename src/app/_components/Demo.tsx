"use client";

// The real game playing itself: stored winning runs, one floor after another.
import { useEffect, useRef, useState } from "react";

import demo from "~/game/demo.json";
import type { StopId } from "~/game/level";
import { findEntry } from "~/game/levels";
import type { Replay } from "~/game/replay";
import { Scene3D } from "~/game/scene";
import { createState, HZ, mazeAngle, step, type Input } from "~/game/sim";
import { seedOf } from "~/game/thumbnail";

export function Demo({ className = "", onFloor }: { className?: string; onFloor: (stop: StopId) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [shown, setShown] = useState(false);
  const tell = useRef(onFloor);
  tell.current = onFloor;

  useEffect(() => {
    const canvas = ref.current!;
    const scene = new Scene3D(canvas);
    scene.margin = 84; // nothing beside this canvas, so fit the scenery in
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let visible = true;
    const watch = new IntersectionObserver(([entry]) => (visible = entry!.isIntersecting));
    watch.observe(canvas);
    const resize = () => scene.resize(canvas.clientWidth, canvas.clientHeight, Math.min(2, window.devicePixelRatio));
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    let which = -1;
    let frame = 0;
    let last = performance.now();
    let owed = 0;
    let wait = 0;
    let play: ReturnType<typeof load>;
    let before = { x: 0, y: 0, angle: 0 };

    function load(i: number) {
      const run = demo[i % demo.length]!;
      const { level, ball } = findEntry(run.id)!;
      scene.setLevel(level, seedOf(level.id));
      resize();
      tell.current(level.stop);
      const state = createState(level, ball);
      before = { x: state.x, y: state.y, angle: 0 };
      return { level, state, inputs: (run.replay as Replay).flatMap(([input, ticks]) => Array<Input>(ticks).fill(input)) };
    }

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (!visible) return;
      if (!play || wait > 1.4) {
        play = load(++which);
        owed = wait = 0;
        setShown(true);
      }
      const { level, state, inputs } = play;
      if (!calm) owed += dt;
      for (; owed >= 1 / HZ; owed -= 1 / HZ) {
        if (state.status !== "playing" || state.tick >= inputs.length) break;
        before = { x: state.x, y: state.y, angle: mazeAngle(state) };
        step(level, state, inputs[state.tick]!);
      }
      const over = state.status !== "playing" || state.tick >= inputs.length;
      if (over && !calm) {
        wait += dt;
        if (wait > 1) setShown(false); // fade out before the next floor
      }
      const t = over ? 1 : Math.min(1, owed * HZ);
      scene.render({
        angle: before.angle + (mazeAngle(state) - before.angle) * t,
        x: before.x + (state.x - before.x) * t,
        y: before.y + (state.y - before.y) * t,
        state,
        ghost: null,
        now,
        ended: wait,
      });
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      observer.disconnect();
      scene.dispose();
      // Once the canvas has really left the page, give its 3D context back:
      // a browser keeps only so many and drops the oldest, the map's pictures.
      // (Dev mode runs effects twice on one canvas, which must keep it.)
      setTimeout(() => canvas.isConnected || scene.release());
    };
  }, []);

  return (
    <div className={className}>
      <canvas ref={ref} aria-label="A floor being solved" role="img" className={`aspect-square w-full transition-opacity duration-300 ${shown ? "opacity-100" : "opacity-0"}`} />
    </div>
  );
}
