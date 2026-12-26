"use client";

// The playing field: the 3D floor, the physics loop, turning input and the
// comic effects. The screens around it decide what winning and losing mean.
import { useEffect, useRef, type RefObject } from "react";

import { BALLS, type BallId } from "~/game/balls";
import { blackout, Effects, held as heldArrow, notice, weather } from "~/game/fx";
import type { Level } from "~/game/level";
import { formatTime, MAX_TICKS, record, type Replay } from "~/game/replay";
import { Scene3D } from "~/game/scene";
import { createState, DT, gustAt, HZ, mazeAngle, step, type Input, type State } from "~/game/sim";
import { roll, sfx, sound } from "~/game/sound";
import { SPIRITS } from "~/game/spirits";
import type { Run } from "~/game/storage";
import { seedOf } from "~/game/thumbnail";

const LEFT_KEYS = ["ArrowLeft", "KeyA"];
const RIGHT_KEYS = ["ArrowRight", "KeyD"];
const OUCH = { gloom: "EEK!", fall: "AAAH...", time: "TIME!", lava: "SIZZLE!", fire: "SCORCH!", beam: "ZAP!", hunter: "CAUGHT!", bomb: "KABOOM!", balloon: "POP!" };

const count = (bits: number) => {
  let n = 0;
  for (; bits; bits &= bits - 1) n++;
  return n;
};

type Props = {
  level: Level;
  ball: BallId;
  turnSpeed: number;
  /** Change it to put the ball back at the start. */
  attempt: number;
  paused: boolean;
  /** Make room for the score column: the floor slides to the left. */
  aside?: boolean;
  /** A ball picker is showing: on a phone the floor keeps clear of it. */
  picker?: boolean;
  ghost?: Run;
  timerRef: RefObject<HTMLSpanElement | null>;
  onStart: () => void;
  onEnd: (state: State, replay: Replay) => void;
  onProgress: (wisps: number, ball: BallId) => void;
};

export function Stage(props: Props) {
  const { level, ball, turnSpeed, attempt, paused, ghost } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const keys = useRef(new Set<string>());
  const touches = useRef(new Map<number, Input>());
  const effects = useRef(new Effects());
  // The loop outlives many renders, so it reads the latest props from here.
  const live = useRef(props);
  live.current = props;
  const game = useRef<{ level: Level; state: State; replay: Replay; ghost: { state: State; inputs: Input[] } | null; ended: number } | null>(null);

  useEffect(() => {
    game.current = {
      level,
      state: createState(level, ball, turnSpeed),
      replay: [],
      // The ghost only makes sense at the speed you are turning at now.
      ghost:
        ghost?.turnSpeed === turnSpeed
          ? { state: createState(level, ghost.ball, turnSpeed), inputs: ghost.replay.flatMap(([input, ticks]) => Array<Input>(ticks).fill(input)) }
          : null,
      ended: 0,
    };
    effects.current.clear();
    live.current.onProgress(0, ball);
    // The ghost is read once per attempt, not swapped in half way.
  }, [level, ball, turnSpeed, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!paused) return;
    keys.current.clear();
    touches.current.clear();
  }, [paused]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (!LEFT_KEYS.includes(e.code) && !RIGHT_KEYS.includes(e.code)) return;
      e.preventDefault();
      if (!e.repeat && !live.current.paused) keys.current.add(e.code);
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    const blur = () => {
      keys.current.clear();
      touches.current.clear();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const fxCanvas = fxRef.current!;
    const fx = fxCanvas.getContext("2d")!;
    // One renderer for the life of the canvas; floors are swapped inside it.
    const scene = new Scene3D(canvas);
    let built: Level | null = null;
    effects.current.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const resize = () => {
      const ratio = Math.min(2, window.devicePixelRatio);
      scene.resize(canvas.clientWidth, canvas.clientHeight, ratio);
      fxCanvas.width = canvas.clientWidth * ratio;
      fxCanvas.height = canvas.clientHeight * ratio;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    let frame = 0;
    let last = performance.now();
    let owed = 0;
    let lastKnock = 0;
    let seen: State | null = null;
    let blew = 0; // the gust as last heard
    let flipped = false;
    let had = { wisps: 0, charm: false, lit: false, zone: null as State["zone"], keyed: false };
    // Where things were one tick ago, to draw smoothly between physics ticks.
    let before = { x: 0, y: 0, angle: 0 };
    // After a retry the floor swings back upright instead of jumping there.
    let shownAngle = 0;
    let swing = 0;
    let swingLevel: Level | null = null;

    const calm = effects.current.calm;
    const buzz = (pattern: number | number[]) => {
      if (!calm && sfx.on && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(pattern);
    };
    const shake = (force: number) => {
      if (calm) return;
      const k = Math.min(11, force);
      canvas.animate(
        [{ translate: "0 0" }, { translate: `${k}px ${-k * 0.6}px` }, { translate: `${-k * 0.7}px ${k * 0.5}px` }, { translate: `${k * 0.3}px 0` }, { translate: "0 0" }],
        { duration: 240 },
      );
    };

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const run = game.current;
      if (!run) return;
      const { level } = run;
      if (level !== built) {
        built = level;
        scene.setLevel(level, seedOf(level.id));
      }
      const { paused, onStart, onEnd, onProgress, timerRef } = live.current;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (!paused) owed += dt;

      const held = [...keys.current];
      const sides = [...touches.current.values()];
      const left = held.some((k) => LEFT_KEYS.includes(k)) || sides.includes(-1);
      const right = held.some((k) => RIGHT_KEYS.includes(k)) || sides.includes(1);
      const input: Input = left === right ? 0 : left ? -1 : 1;

      if (seen !== run.state) {
        seen = run.state;
        swing = !calm && swingLevel === level ? Math.atan2(Math.sin(shownAngle), Math.cos(shownAngle)) : 0;
        swingLevel = level;
        had = { wisps: 0, charm: false, lit: false, zone: null, keyed: false };
        before = { x: seen.x, y: seen.y, angle: 0 };
        owed = 0;
        blew = 0;
        flipped = false;
      }

      const { state } = run;
      let contact = false;
      for (; owed >= 1 / HZ; owed -= 1 / HZ) {
        // The clock and the physics wait for the first turn.
        if (paused || state.status !== "playing" || (state.tick === 0 && input === 0)) continue;
        if (state.tick === 0) onStart();
        before = { x: state.x, y: state.y, angle: mazeAngle(state) };
        record(run.replay, input);
        step(level, state, input);
        contact ||= state.impact > 0;
        if (state.tick >= MAX_TICKS) {
          state.status = "dead";
          state.cause = "time";
        }
        const shade = run.ghost;
        if (shade && shade.state.tick < shade.inputs.length) step(level, shade.state, shade.inputs[shade.state.tick]!);

        const at = () => scene.project(state.x, state.y, mazeAngle(state));
        const say = (text: string, color: string) => effects.current.word(at().x, at().y, text, color);
        const ring = (color: string) => effects.current.ring(at().x, at().y, color);
        if (state.impact > 60 && now - lastKnock > 110) {
          sound.knock(state.impact);
          // Only a real slam shakes: the ball lands hard every couple of seconds.
          if (state.impact > 560) {
            shake((state.impact - 400) / 60);
            buzz(12);
          }
          if (state.impact > 760 && state.bumped < 0) say("BONK", "#ffd23f");
          lastKnock = now;
        }
        if (state.bumped >= 0) {
          sound.bump();
          say("BOING!", "#ff9ac0");
          ring("#ffffff");
        }
        if (state.smash) {
          sound.smash();
          shake(8);
          buzz(25);
          say("CRASH!", "#ffb14a");
          effects.current.puff(at().x, at().y);
        }
        if (level.crates.some((c) => state.tick === c.at - 2 * HZ)) effects.current.word(0.5, 0.2, "CRATE DROP!", "#ffd23f");
        if (state.dropped >= 0) {
          const crate = level.crates[state.dropped]!;
          const to = scene.project(crate.x, crate.y, mazeAngle(state));
          sound.knock(500);
          shake(4);
          effects.current.puff(to.x, to.y);
          effects.current.word(to.x, to.y, "THUD!", "#ffb14a");
        }
        if (state.blast >= 0) {
          const to = scene.project(state.foes[state.blast * 4]!, state.foes[state.blast * 4 + 1]!, mazeAngle(state));
          const bomb = state.blast < level.bombs.length;
          if (bomb) {
            sound.smash();
            shake(9);
            buzz(30);
          } else sound.bump();
          effects.current.puff(to.x, to.y);
          effects.current.word(to.x, to.y, bomb ? "BOOM!" : "POP!", bomb ? "#ffb14a" : "#ff9ac0");
        }
        if (state.keyed && !had.keyed) {
          had.keyed = true;
          sound.key();
          say("UNLOCKED!", "#ffd23f");
          ring("#ffd23f");
        }
        if (state.morphed) {
          sound.morph();
          say(`${BALLS[state.ball].name.toUpperCase()}!`, BALLS[state.ball].body);
          effects.current.burst(at().x, at().y);
          onProgress(state.wisps, state.ball);
        }
        if (state.wisps !== had.wisps) {
          had.wisps = state.wisps;
          onProgress(state.wisps, state.ball);
          sound.wisp();
          const open = count(state.wisps) === level.wisps.length;
          say(open ? "GATE OPEN!" : "SPIRIT!", SPIRITS[level.stop].color);
          ring(SPIRITS[level.stop].color);
        }
        if (state.charm && !had.charm) {
          had.charm = true;
          sound.key();
          say("LUCKY!", "#ffd23f");
          ring("#ffd23f");
        }
        if (state.lit !== had.lit) {
          had.lit = state.lit;
          sound.flip();
          say("CLICK!", "#ff8a5a");
        }
        if (state.zone !== had.zone) {
          had.zone = state.zone;
          if (state.zone === "water") {
            sound.splash();
            say("SPLOOSH", "#7ee8f5");
          } else if (state.zone === "boost") {
            sound.zip();
            say("ZOOM!", "#ffd23f");
          } else if (state.zone === "mud") {
            sound.squelch();
            say("SPLAT", "#c4d860");
          } else if (state.zone === "ice") say("SLIDE~", "#dff6ff");
          else if (state.zone === "magnet" && !BALLS[state.ball].drifts && !BALLS[state.ball].floats) say("YOINK!", "#b9c6ff");
        }

        const time = state.tick * DT;
        // A word of warning before the blizzard, and again as it hits.
        const coming = Math.sign(gustAt(level, time + 0.9));
        const blowing = Math.sign(gustAt(level, time));
        const gusting = blowing || coming * 2;
        if (gusting !== blew) {
          blew = gusting;
          if (blowing) sound.gust();
          if (gusting) effects.current.word(0.5, 0.2, blowing ? (blowing > 0 ? "WHOOSH >>>" : "<<< WHOOSH") : coming > 0 ? "GUST >>>" : "<<< GUST", "#dff6ff");
        }
        if (state.flipped > 0 !== flipped) {
          flipped = state.flipped > 0;
          sound.warp();
          say(flipped ? "REVERSED!" : "NORMAL", "#7ef0c8");
        }

        const status = state.status as State["status"];
        if (status === "dead") {
          sound.lose();
          run.ended = now;
          shake(7);
          buzz([30, 40, 30]);
          effects.current.puff(at().x, at().y);
          say(OUCH[state.cause ?? "time"], "#ff5a3d");
          onEnd(state, run.replay);
        }
        if (status === "won") {
          sound.win();
          run.ended = now;
          effects.current.burst(at().x, at().y);
          onEnd(state, run.replay);
        }
      }

      const playing = state.status === "playing" && state.tick > 0 && !paused;
      if (!playing) roll(0);
      else if (contact) roll(Math.hypot(state.vx, state.vy));
      else if (now - lastKnock > 60 && dt > 0) roll(0);

      const t = playing ? Math.min(1, owed * HZ) : 1;
      const angle = mazeAngle(state);
      shownAngle = before.angle + (angle - before.angle) * t;
      swing *= Math.exp(-dt / 0.07);
      scene.render({
        angle: shownAngle + swing,
        x: before.x + (state.x - before.x) * t,
        y: before.y + (state.y - before.y) * t,
        state,
        ghost: run.ghost && run.ghost.state.tick > 0 ? run.ghost.state : null,
        now,
        ended: (now - run.ended) / 1000,
      });
      effects.current.draw(fx, fxCanvas.width, fxCanvas.height, dt);
      if (touches.current.size && input !== 0) heldArrow(fx, fxCanvas.width, fxCanvas.height, input);
      // Weather and the dark go under the comic words drawn above.
      fx.globalCompositeOperation = "destination-over";
      const time = state.tick * DT;
      if (state.flipped) notice(fx, fxCanvas.width, fxCanvas.height, `CONTROLS REVERSED ${Math.ceil(state.flipped * DT)}`, "#7ef0c8");
      if (level.dark && state.status === "playing") {
        const { period, off } = level.dark;
        const phase = time % period;
        // Two quick flickers, then out.
        const flicker = phase > period - off - 0.45 && phase < period - off && Math.floor(phase * 12) % 2 === 0;
        if (phase >= period - off || flicker) {
          const at = scene.project(state.x, state.y, angle);
          blackout(fx, fxCanvas.width, fxCanvas.height, at.x, at.y, flicker ? 0.6 : 1);
        }
      }
      if (!calm) weather(fx, fxCanvas.width, fxCanvas.height, level.stop, now / 1000, Math.sign(gustAt(level, time)));
      fx.globalCompositeOperation = "source-over";
      if (timerRef.current) timerRef.current.textContent = formatTime(state.tick);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      scene.dispose();
      // Once the canvas has really left the page, give its 3D context back:
      // a browser keeps only so many and drops the oldest, the map's pictures.
      // (Dev mode runs effects twice on one canvas, which must keep it.)
      setTimeout(() => canvas.isConnected || scene.release());
      roll(0);
    };
  }, []);

  const press = (e: React.PointerEvent) => {
    if (paused) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    touches.current.set(e.pointerId, e.clientX < window.innerWidth / 2 ? -1 : 1);
  };
  const lift = (e: React.PointerEvent) => touches.current.delete(e.pointerId);

  // The floor keeps clear of the title, and of the talk box on narrower screens.
  const field = `absolute inset-x-0 top-0 bottom-0 max-sm:portrait:top-28 ${props.picker ? "max-sm:portrait:bottom-52" : "max-sm:portrait:bottom-32"} sm:top-20 max-xl:sm:landscape:bottom-32 max-xl:sm:portrait:bottom-32 short:top-0 short:bottom-0 transition-[translate] duration-500 ${props.aside ? "md:-translate-x-[15%]" : ""}`;

  return (
    <>
      <div className="absolute inset-0 touch-none" onPointerDown={press} onPointerUp={lift} onPointerCancel={lift} onContextMenu={(e) => e.preventDefault()}>
        <div className={field}>
          <canvas ref={canvasRef} role="img" aria-label={`Maze floor for ${level.name}`} className="size-full" />
        </div>
      </div>
      <div className={`pointer-events-none ${field}`}>
        <canvas ref={fxRef} className="size-full" aria-hidden />
      </div>
    </>
  );
}
