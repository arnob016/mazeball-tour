"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { BALLS, type BallId } from "~/game/balls";
import { buildDaily, DAILY_FLOORS, dailyRooms } from "~/game/daily";
import { buildFloor, dailySeed, floorStop, HEARTS } from "~/game/endless";
import { ENDLESS_RULES } from "~/game/rules";
import type { Answer, Ask } from "~/game/endless.worker";
import { formatTime, type Replay } from "~/game/replay";
import { DEFAULT_TURN_SPEED, type State } from "~/game/sim";
import { music, sfx } from "~/game/sound";
import { load, save } from "~/game/storage";
import { THEMES } from "~/game/theme";
import { DISTRICTS } from "~/game/world";
import { api } from "~/trpc/react";
import { Account, useAccount } from "./Account";
import { Backdrop } from "./Backdrop";
import { BallPicker } from "./BallPicker";
import { ControlsBar, HowToPlay } from "./Controls";
import { Clock, Dialogue, SpeedPicker, Title, Spirits } from "./Hud";
import { blip, Falling, Host, PauseMenu, Sheet } from "./Juice";
import { Leaderboard } from "./Leaderboard";
import { Stage } from "./Stage";

type Phase = "intro" | "ready" | "playing" | "dead" | "cleared" | "over";
/** The run as the server knows it. Without an id it is just practice. */
type Ranked = { id: string | null; sent: Promise<void>; problem: string };

/** Endless mode, and the daily run when a board name with a date is given. */
export function Endless({ daily }: { daily?: string }) {
  const board = daily ?? "endless";
  const [seed, setSeed] = useState(() => (daily ? dailySeed(daily) : 0));
  const [phase, setPhase] = useState<Phase>("intro");
  const [floor, setFloor] = useState(0);
  const [hearts, setHearts] = useState(HEARTS);
  const [total, setTotal] = useState(0);
  const [ball, setBall] = useState<BallId>("pom");
  const [now, setNow] = useState<{ wisps: number; ball: BallId }>({ wisps: 0, ball: "pom" });
  const [paused, setPaused] = useState(false);
  const [attempt, setAttempt] = useState(1);
  const [ready, setReady] = useState<Record<string, number>>({}); // floor -> proven layout
  const [options, setOptions] = useState({ sfx: true, music: true, turnSpeed: DEFAULT_TURN_SPEED as number });
  const [name, setName] = useState("");
  const [record, setRecord] = useState({ floors: 0, ticks: 0 });
  const [shout, setShout] = useState("");
  const cleared = useRef(0);
  const run = useRef<Ranked>({ id: null, sent: Promise.resolve(), problem: "" });
  const [starting, setStarting] = useState(false);
  const [unranked, setUnranked] = useState("");
  const worker = useRef<Worker>(null);
  const asked = useRef(new Set<string>());
  const timerRef = useRef<HTMLSpanElement>(null);

  const account = useAccount();
  const utils = api.useUtils();
  const start = api.score.startRun.useMutation();
  const submit = api.score.postRun.useMutation({ onSuccess: () => utils.score.top.invalidate({ board }) });
  const resetSubmit = submit.reset;

  /** Tell the server what just happened, in order, trying each message twice. */
  const tell = useCallback((message: (runId: string) => Promise<unknown>) => {
    const now = run.current;
    const { id } = now;
    if (!id) return;
    now.sent = now.sent.then(async () => {
      if (now.problem) return;
      try {
        await message(id).catch(() => message(id));
      } catch (error) {
        now.problem = error instanceof Error ? error.message : "The server could not be reached.";
        setUnranked(now.problem);
      }
    });
  }, []);

  useEffect(() => {
    const saved = load();
    setOptions({ sfx: saved.sfx, music: saved.music, turnSpeed: saved.turnSpeed });
    setName(saved.name);
    setRecord(saved.endless);
    sfx.on = saved.sfx;
    const w = new Worker(new URL("../../game/endless.worker.ts", import.meta.url));
    w.onmessage = ({ data }: MessageEvent<Answer>) => setReady((r) => ({ ...r, [`${data.seed}:${data.floor}`]: data.attempt }));
    worker.current = w;
    const known = asked.current;
    return () => {
      w.terminate();
      known.clear();
    };
  }, []);

  // Have this floor and the next one carved and checked in advance.
  const want = useCallback(
    (n: number) => {
      const key = `${seed}:${n}`;
      if (asked.current.has(key)) return;
      asked.current.add(key);
      if (daily && n >= DAILY_FLOORS) return;
      worker.current?.postMessage({ seed, floor: n, daily: !!daily } satisfies Ask);
    },
    [seed, daily],
  );
  useEffect(() => {
    // The daily rooms are known before the run starts, so build the first now.
    if (daily && phase === "intro") return want(0);
    if (phase === "intro" || phase === "over") return;
    want(floor);
    want(floor + 1);
  }, [daily, phase, floor, want]);

  const layout = ready[`${seed}:${floor}`];
  const level = useMemo(
    () => (phase === "intro" || layout === undefined ? undefined : (daily ? buildDaily : buildFloor)(seed, floor, layout) ?? undefined),
    [seed, floor, layout, phase === "intro"], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const room = daily ? dailyRooms(seed)[floor]! : null;
  const stop = room ? room.stop : floorStop(seed, floor);
  /** A daily room's balls, in the order its shrines come. */
  const turns: BallId[] | undefined = room ? ["pom", ...room.forms] : undefined;
  /** An endless run counts floors; the daily run has five rooms. */
  const unit = daily ? "Room" : "Floor";
  // While the next floor is being carved, the last one stays on screen.
  const shown = useRef(level);
  shown.current = level ?? shown.current;

  const begin = async () => {
    if (starting) return;
    setStarting(true);
    setUnranked("");
    const now: Ranked = { id: null, sent: Promise.resolve(), problem: "" };
    try {
      const given = await start.mutateAsync({ board, turnSpeed: options.turnSpeed, rules: ENDLESS_RULES });
      now.id = given.runId;
      setSeed(given.seed);
    } catch (error) {
      // Still playable, just not for the boards.
      now.problem = error instanceof Error ? error.message : "The server could not be reached.";
      setUnranked(now.problem);
      if (!daily) setSeed(1 + Math.floor(Math.random() * 1_000_000_000));
    }
    run.current = now;
    setStarting(false);
    cleared.current = 0;
    shown.current = undefined;
    setFloor(0);
    setHearts(HEARTS);
    setTotal(0);
    setPaused(false);
    setAttempt((n) => n + 1);
    resetSubmit();
    setPhase("ready");
  };

  const finish = useCallback(
    (floors: number, ticks: number) => {
      const saved = load();
      if (!daily && (floors > saved.endless.floors || (floors === saved.endless.floors && floors > 0 && ticks < saved.endless.ticks))) {
        save({ endless: { floors, ticks } });
        setRecord({ floors, ticks });
      }
      setPhase("over");
    },
    [daily],
  );

  /** Lose a heart, and start the floor again if any are left. */
  const lose = useCallback(() => {
    tell((runId) => utils.client.score.loseHeart.mutate({ runId, floor, hearts }));
    setHearts(hearts - 1);
    setPaused(false);
    if (hearts <= 1) finish(floor, total);
    else {
      setAttempt((n) => n + 1);
      setPhase("ready");
    }
  }, [hearts, floor, total, finish, tell, utils]);

  const onEnd = useCallback(
    (state: State, replay: Replay) => {
      if (state.status === "dead") {
        setShout(DISTRICTS[stop].cheers.oops);
        setPhase("dead");
        return;
      }
      cleared.current++;
      const message = { floor, attempt: layout!, ball, replay: replay.map(([input, ticks]) => [input, ticks] as [-1 | 0 | 1, number]) };
      tell((runId) => utils.client.score.clearFloor.mutate({ runId, ...message }));
      setTotal((t) => t + state.tick);
      if (state.charm) setHearts((h) => Math.min(HEARTS, h + 1));
      setPhase("cleared");
    },
    [layout, ball, stop, floor, tell, utils],
  );

  const last = !!daily && floor === DAILY_FLOORS - 1;
  const onward = useCallback(() => {
    if (last) return finish(cleared.current, total);
    setFloor((n) => n + 1);
    setPhase("ready");
  }, [last, finish, total]);

  useEffect(() => {
    if (phase !== "dead") return;
    const timer = window.setTimeout(lose, 900);
    return () => window.clearTimeout(timer);
  }, [phase, lose]);

  useEffect(() => {
    if (options.music && phase === "playing" && !paused) music.start(stop);
    else if (!options.music || paused || phase === "over") music.stop();
  }, [options.music, phase, paused, stop]);
  useEffect(() => () => music.stop(), []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      // Starting a floor over costs a heart once the clock is running.
      if (e.code === "KeyR" && phase === "playing" && !paused) lose();
      else if (e.code === "Escape" || e.code === "KeyP") setPaused((p) => !p && phase !== "over" && phase !== "cleared");
      else if (e.code === "Enter" && phase === "cleared" && e.target === document.body) onward();
    };
    const blur = () => {
      if (phase === "playing") setPaused(true);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("blur", blur);
    };
  }, [phase, paused, lose, onward]);

  const setSpeed = (turnSpeed: number) => {
    save({ turnSpeed });
    setOptions((o) => ({ ...o, turnSpeed }));
  };
  const toggle = (key: "sfx" | "music") => {
    const value = !options[key];
    setOptions({ ...options, [key]: value });
    save({ [key]: value });
    if (key === "sfx") sfx.on = value;
  };
  const title = daily ? "Daily run" : "Endless";
  const floors = cleared.current;
  const post = async () => {
    save({ name: name.trim() });
    const now = run.current;
    await now.sent;
    if (now.id && !now.problem) submit.mutate({ runId: now.id, name });
  };

  if (phase === "intro") {
    return (
      <main className="relative flex min-h-dvh items-center justify-center overflow-x-hidden p-5">
        <Backdrop stop="rift" seed={daily ? seed % 6 : 2} />
        <div className="wipe" />
        <div className="w-full max-w-md space-y-4 text-center short:grid short:max-w-3xl short:grid-cols-2 short:items-center short:gap-x-5 short:gap-y-3 short:space-y-0 max-sm:flex max-sm:flex-col max-sm:gap-4 max-sm:space-y-0">
          <h1 className="logo -rotate-3 text-6xl sm:text-7xl short:text-5xl" style={{ color: "var(--color-sun)" }}>
            <Falling text={title} />
          </h1>
          <p className="tag short:justify-self-center short:text-xs">{daily ? `${daily.slice(6)}: the same five rooms for everyone` : "New floors every run. How high can you go?"}</p>
          <div className="panel rise space-y-3 px-5 py-4 short:col-start-2 short:row-span-3 short:row-start-1 short:space-y-2 short:py-2 max-sm:order-1">
            <p className="text-sm">
              <span className="text-xl text-alarm">{"♥".repeat(HEARTS)}</span>
              <br />You lose a heart if you fall, touch an ink blob or restart. Pick up a floor&apos;s charm to get one back.
              {record.floors && !daily ? ` Your best: ${record.floors} floors.` : ""}
            </p>
            {daily ? (
              <p className="text-sm">Every room has four spirits and four shrines. You start as Core and change ball as you go.</p>
            ) : (
              <>
                <div className="flex justify-center">
                  <BallPicker ball={ball} onPick={setBall} className="grid grid-cols-4 justify-items-center" />
                </div>
                <p className="text-sm">{BALLS[ball].name}: {BALLS[ball].trait}</p>
              </>
            )}
            <SpeedPicker speed={options.turnSpeed} onPick={setSpeed} />
            <Account />
          </div>
          <div className="flex justify-center gap-4">
            <Link className="btn" onPointerEnter={blip} href="/">Home</Link>
            <button className="btn btn-solid beat text-xl" onPointerEnter={blip} onClick={begin} disabled={starting}>{starting ? "Starting…" : "Start run"}</button>
          </div>
          <div className="panel px-4 py-3 short:col-span-2 max-sm:order-2"><Leaderboard board={board} turnSpeed={options.turnSpeed} /></div>
        </div>
      </main>
    );
  }

  return (
    <main className="relative h-dvh overflow-hidden select-none">
      <Backdrop stop={stop} seed={(seed + floor) % 100000} />
      {shown.current ? (
        <Stage
          level={shown.current}
          ball={ball}
          turnSpeed={options.turnSpeed}
          attempt={attempt}
          paused={paused || phase === "over" || !level}
          aside={phase === "cleared" || phase === "over"}
          picker
          timerRef={timerRef}
          onStart={() => setPhase("playing")}
          onEnd={onEnd}
          onProgress={(wisps, b) => {
            setNow({ wisps, ball: b });
            const all = (1 << (shown.current?.wisps.length ?? 0)) - 1;
            setShout(wisps ? (wisps === all ? DISTRICTS[stop].cheers.gate : DISTRICTS[stop].cheers.wisp) : "");
          }}
        />
      ) : null}
      {level ? null : (
        <p className="panel absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-5 py-3 font-bold" role="status">
          Carving {unit.toLowerCase()} {floor + 1}…
        </p>
      )}

      <div key={floor} className="wipe" style={{ "--accent": THEMES[stop].accent } as React.CSSProperties} />

      <Clock timerRef={timerRef} accent={THEMES[stop].accent}>
        <span className="block text-xs sm:text-sm">Run {formatTime(total)}</span>
        <span className="block text-xl leading-tight text-alarm" aria-label={`${hearts} of ${HEARTS} hearts`}>
          {Array.from({ length: HEARTS }, (_, i) => (
            <span key={`${i}${i < hearts}`} className={`inline-block ${i < hearts ? "" : "slam opacity-25"}`}>♥</span>
          ))}
        </span>
        {level ? (
          <span className="block text-xs">
            <Spirits stop={stop} total={level.wisps.length} got={now.wisps.toString(2).replaceAll("0", "").length} />
          </span>
        ) : null}
      </Clock>

      <Title accent={THEMES[stop].accent} place={`${title} · ${DISTRICTS[stop].name}`} name={daily ? `Room ${floor + 1} of ${DAILY_FLOORS}` : `Floor ${floor + 1}`} className="top-32 lg:top-4 short:left-3 short:top-36 short:translate-x-0 short:!text-left [@media(max-height:700px)]:portrait:[&>p]:hidden" />

      <nav className={`absolute right-3 top-3 flex gap-3 sm:right-6 sm:top-5 max-lg:flex-col max-lg:gap-2 max-lg:text-sm short:top-2 short:gap-1 max-sm:portrait:flex-row max-sm:portrait:gap-1.5 max-sm:portrait:text-xs max-sm:portrait:[&>.btn]:px-2.5 ${phase === "over" || phase === "cleared" ? "hidden" : ""}`}>
        <Link className="btn" href="/">Home</Link>
        <button className="btn" onClick={(e) => { e.currentTarget.blur(); setPaused((p) => !p); }}>Menu</button>
      </nav>

      {phase === "ready" || phase === "playing" || phase === "dead" ? (
        <BallPicker
          balls={turns}
          next={turns?.[turns.indexOf(phase === "ready" ? "pom" : now.ball) + 1]}
          ball={phase === "ready" ? ball : now.ball}
          onPick={(id) => {
            if (phase === "ready" && !daily) setBall(id);
          }}
          className={`absolute right-2 top-1/2 -translate-y-1/2 flex-col sm:right-6 max-sm:bottom-36 max-sm:left-1/2 max-sm:right-auto max-sm:top-auto max-sm:-translate-x-1/2 max-sm:translate-y-0 max-sm:flex-row short:bottom-2 short:right-2 short:top-auto short:grid short:translate-y-0 short:grid-cols-3 ${phase === "ready" || daily ? "" : "opacity-50"}`}
        />
      ) : null}

      {phase === "ready" && !paused && level ? (
        <Dialogue stop={stop} line={level.hint} ball={ball}>
          <HowToPlay restart="restart the floor (1 ♥)" />
        </Dialogue>
      ) : null}
      {(phase === "playing" || phase === "dead") && !paused ? <ControlsBar /> : null}
      {(phase === "playing" || phase === "dead") && shout && !paused ? (
        <Host key={shout} stop={stop} line={shout} className="pointer-events-none absolute bottom-3 left-3 max-w-80 [@media(pointer:coarse)]:portrait:bottom-12" />
      ) : null}

      {paused ? (
        <PauseMenu>
          <button className="choice" autoFocus onPointerEnter={blip} onClick={() => setPaused(false)}>Resume</button>
          <button className="choice" onPointerEnter={blip} onClick={lose}>Restart {unit.toLowerCase()} (1 ♥)</button>
          <button className="choice" onPointerEnter={blip} onClick={() => { setPaused(false); finish(floors, total); }}>End run</button>
          <Link className="choice" onPointerEnter={blip} href="/">Home</Link>
          <div className="mt-4 flex gap-4 pl-4">
            {(["sfx", "music"] as const).map((key) => (
              <button key={key} className={`tag text-sm ${options[key] ? "" : "opacity-45"}`} aria-pressed={options[key]} onClick={() => toggle(key)}>
                {{ sfx: "Sound", music: "Music" }[key]} {options[key] ? "on" : "off"}
              </button>
            ))}
          </div>
        </PauseMenu>
      ) : null}

      {phase === "cleared" ? (
        <Sheet>
          <p className="logo slam -rotate-4 text-6xl" style={{ color: "var(--color-sun)" }}>{unit} {floor + 1}!</p>
          <p className="panel rise px-4 py-3 font-display text-2xl tabular-nums">
            {formatTime(total)} <span className="text-alarm">{"♥".repeat(hearts)}</span>
          </p>
          <Host stop={stop} line={DISTRICTS[stop].cheers.okay} className="rise justify-center text-left" />
          <button className="btn btn-solid beat text-xl" onPointerEnter={blip} onClick={onward}>{last ? "See your time" : "Climb on"}<span className="max-md:hidden"> (Enter)</span></button>
          {last ? null : (
            <div>
              <button className="btn text-sm" onPointerEnter={blip} onClick={() => finish(floors, total)}>End run</button>
            </div>
          )}
        </Sheet>
      ) : null}

      {phase === "over" ? (
        <Sheet>
          <p className="logo -rotate-4 whitespace-nowrap text-5xl sm:text-6xl">
            <Falling text={daily && floors === DAILY_FLOORS ? "All clear!" : "Run over"} />
          </p>
          <div className="panel rise px-4 py-4">
            <p className="slam font-display text-6xl" style={{ animationDelay: "0.5s" }}>{floors}</p>
            <p>{daily ? `of ${DAILY_FLOORS} rooms cleared` : floors === 1 ? "floor climbed" : "floors climbed"} in {formatTime(total)}</p>
          </div>
          <div className="flex justify-center gap-4">
            <Link className="btn" onPointerEnter={blip} href="/">Home</Link>
            <button className="btn btn-solid" onPointerEnter={blip} onClick={() => setPhase("intro")}>New run</button>
          </div>
          <div className="panel space-y-3 px-4 py-3">
            {unranked ? <p className="text-alarm">This run cannot be posted: {unranked}</p> : null}
            {floors && !unranked && account.signedIn ? (
              <form
                className="flex gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void post();
                }}
              >
                <input aria-label="Name for the leaderboard" placeholder="Your name" value={name} maxLength={16} onChange={(e) => setName(e.target.value)} className="min-w-0 flex-1 border-3 border-ink bg-white px-3 select-text" />
                <button className="btn" disabled={!name.trim() || submit.isPending || submit.isSuccess}>
                  {submit.isSuccess ? "Posted" : submit.isPending ? "Posting" : "Post"}
                </button>
              </form>
            ) : null}
            <Account />
            {submit.error ? <p className="text-alarm">Not posted: {submit.error.message}</p> : null}
            <Leaderboard board={board} turnSpeed={options.turnSpeed} />
          </div>
        </Sheet>
      ) : null}
    </main>
  );
}
