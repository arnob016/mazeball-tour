"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { BallId } from "~/game/balls";
import { CAMPAIGN, findEntry, levelsIn } from "~/game/levels";
import { KNOWN_BALLS } from "~/game/plans";
import { RULES } from "~/game/rules";
import { formatTime, type Replay } from "~/game/replay";
import { DEFAULT_TURN_SPEED, type State } from "~/game/sim";
import { music, sfx } from "~/game/sound";
import { load, save, type Run } from "~/game/storage";
import { THEMES } from "~/game/theme";
import { unlocked } from "~/game/unlock";
import { seedOf } from "~/game/thumbnail";
import { DISTRICTS } from "~/game/world";
import { api } from "~/trpc/react";
import { Account, useAccount } from "./Account";
import { Backdrop } from "./Backdrop";
import { BallPicker } from "./BallPicker";
import { ControlsBar, HowToPlay } from "./Controls";
import { Clock, Dialogue, SpeedPicker, Title, Spirits } from "./Hud";
import { blip, Host, PauseMenu } from "./Juice";
import { Leaderboard } from "./Leaderboard";
import { Results } from "./Results";
import { Stage } from "./Stage";

type Phase = "ready" | "playing" | "won" | "dead";

export function Game({ levelId }: { levelId: string }) {
  const entry = findEntry(levelId)!;
  const { level, par } = entry;
  const next = CAMPAIGN[CAMPAIGN.indexOf(entry) + 1];
  const stop = level.stop;
  const district = DISTRICTS[stop];
  const number = levelsIn(stop).indexOf(entry) + 1;
  const timerRef = useRef<HTMLSpanElement>(null);
  // Balls turn up one district at a time; the first roof has only the one.
  const known = KNOWN_BALLS[stop];

  const [phase, setPhase] = useState<Phase>("ready");
  const [ball, setBall] = useState<BallId>(entry.ball);
  const [now, setNow] = useState<{ wisps: number; ball: BallId }>({ wisps: 0, ball: entry.ball });
  const [paused, setPaused] = useState(false);
  const [attempt, setAttempt] = useState(1);
  const [started, setStarted] = useState(false);
  const [shout, setShout] = useState("");
  const [best, setBest] = useState<number>();
  const [locked, setLocked] = useState(false);
  const [ghost, setGhost] = useState<Run>();
  const [result, setResult] = useState<{ ticks: number; charm: boolean; newBest: boolean; replay: Replay; ball: BallId; turnSpeed: number }>();
  const [options, setOptions] = useState({ sfx: true, music: true, ghost: true, turnSpeed: DEFAULT_TURN_SPEED as number });
  const [name, setName] = useState("");

  const account = useAccount();
  const utils = api.useUtils();
  const submit = api.score.submit.useMutation({ onSuccess: () => utils.score.top.invalidate({ board: levelId }) });
  const resetSubmit = submit.reset;

  useEffect(() => {
    const saved = load();
    setLocked(!unlocked(levelId, saved.best));
    setBest(saved.best[levelId]);
    setGhost(saved.ghost ? saved.runs[levelId] : undefined);
    setName(saved.name);
    setOptions({ sfx: saved.sfx, music: saved.music, ghost: saved.ghost, turnSpeed: saved.turnSpeed });
    sfx.on = saved.sfx;
  }, [levelId]);

  const retry = useCallback(() => {
    const saved = load();
    setGhost(saved.ghost ? saved.runs[levelId] : undefined);
    if (started) setAttempt((n) => n + 1);
    else setAttempt((n) => n);
    setStarted(false);
    setPaused(false);
    setShout("");
    resetSubmit();
    setPhase("ready");
  }, [levelId, started, resetSubmit]);

  const pick = useCallback(
    (id: BallId) => {
      setBall(id);
      retry();
    },
    [retry],
  );

  // Browsers only allow sound after a key or tap, so music starts with the run.
  useEffect(() => {
    if (options.music && phase === "playing" && !paused) music.start(stop);
    else if (!options.music || paused || phase === "won") music.stop();
  }, [options.music, phase, paused, stop]);
  useEffect(() => () => music.stop(), []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.code === "KeyR" || (e.code === "Space" && !(e.target instanceof HTMLButtonElement))) {
        e.preventDefault();
        retry();
      } else if (e.code === "Escape" || e.code === "KeyP") setPaused((p) => !p && phase !== "won");
      else if (e.code === "Enter" && phase === "won" && next && e.target === document.body) {
        window.location.assign(`/play/${next.level.id}`);
      }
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
  }, [retry, phase, next]);

  // A lost ball goes back to the start on its own.
  useEffect(() => {
    if (phase !== "dead") return;
    const timer = window.setTimeout(retry, 900);
    return () => window.clearTimeout(timer);
  }, [phase, retry]);

  const onEnd = useCallback(
    (state: State, replay: Replay) => {
      if (state.status === "dead") {
        setShout(DISTRICTS[stop].cheers.oops);
        setPhase("dead");
        return;
      }
      const saved = load();
      const previous = saved.best[levelId];
      const newBest = previous === undefined || state.tick < previous;
      const startBall = ball;
      const copy: Replay = replay.map(([input, ticks]) => [input, ticks]);
      save({
        best: newBest ? { ...saved.best, [levelId]: state.tick } : saved.best,
        runs: newBest ? { ...saved.runs, [levelId]: { replay: copy, ball: startBall, turnSpeed: saved.turnSpeed } } : saved.runs,
        charms: state.charm ? { ...saved.charms, [levelId]: true } : saved.charms,
      });
      setBest(newBest ? state.tick : previous);
      setResult({ ticks: state.tick, charm: state.charm, newBest, replay: copy, ball: startBall, turnSpeed: options.turnSpeed });
      setPhase("won");
    },
    [levelId, ball, stop, options.turnSpeed],
  );

  const toggle = (key: "sfx" | "music" | "ghost") => {
    const value = !options[key];
    setOptions({ ...options, [key]: value });
    save({ [key]: value });
    if (key === "sfx") sfx.on = value;
  };
  const setSpeed = (turnSpeed: number) => {
    if (turnSpeed === options.turnSpeed) return;
    save({ turnSpeed });
    setOptions((o) => ({ ...o, turnSpeed }));
    retry(); // a run is timed at one speed from start to finish
  };

  if (locked) {
    const before = levelsIn(stop)[number - 2]!.level;
    return (
      <main className="relative flex h-dvh items-center justify-center p-5">
        <Backdrop stop={stop} seed={seedOf(levelId)} />
        <div className="panel max-w-sm space-y-3 px-5 py-4 text-center" style={{ "--accent": THEMES[stop].accent } as React.CSSProperties}>
          <p className="logo text-4xl" style={{ color: "var(--color-sun)" }}>Locked</p>
          <p>Clear floor {number - 1}, {before.name}, to open {level.name}.</p>
          <div className="flex justify-center gap-4">
            <Link className="btn" href="/">Home</Link>
            <Link className="btn btn-solid whitespace-nowrap" href={`/play/${before.id}`}>Play floor {number - 1}</Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="relative h-dvh overflow-hidden select-none">
      <Backdrop stop={stop} seed={seedOf(levelId)} />
      <Stage
        level={level}
        ball={ball}
        turnSpeed={options.turnSpeed}
        attempt={attempt}
        paused={paused}
        aside={phase === "won"}
        picker={known.length > 1}
        ghost={ghost}
        timerRef={timerRef}
        onStart={() => {
          setStarted(true);
          setPhase("playing");
        }}
        onEnd={onEnd}
        onProgress={(wisps, b) => {
          setNow({ wisps, ball: b });
          if (wisps) setShout(wisps === (1 << level.wisps.length) - 1 ? district.cheers.gate : district.cheers.wisp);
        }}
      />

      <div key={levelId} className="wipe" style={{ "--accent": THEMES[stop].accent } as React.CSSProperties} />

      <Clock timerRef={timerRef} accent={THEMES[stop].accent}>
        <span className="block text-xs sm:text-sm">
          Try {attempt}
          {best ? (
            <span className="max-sm:block">
              <span className="max-sm:hidden"> · </span>Best {formatTime(best)}
            </span>
          ) : null}
        </span>
        <span className="block text-xs">
          <Spirits stop={stop} total={level.wisps.length} got={now.wisps.toString(2).replaceAll("0", "").length} />
        </span>
      </Clock>

      <Title accent={THEMES[stop].accent} place={`${district.name} ${number}/6`} name={level.name} className="top-28 lg:top-4 short:left-3 short:top-36 short:translate-x-0 short:!text-left [@media(max-height:700px)]:portrait:[&>p]:hidden" />

      <nav className={`absolute right-3 top-3 flex gap-3 sm:right-6 sm:top-5 max-lg:flex-col max-lg:gap-2 max-lg:text-sm short:top-2 short:gap-1 max-sm:portrait:flex-row max-sm:portrait:gap-1.5 max-sm:portrait:text-xs max-sm:portrait:[&>.btn]:px-2.5 ${phase === "won" ? "hidden" : ""}`}>
        <Link className="btn" href="/">Home</Link>
        <button className="btn" onClick={(e) => { e.currentTarget.blur(); retry(); }}>Retry</button>
        <button className="btn" onClick={(e) => { e.currentTarget.blur(); setPaused((p) => !p); }}>Menu</button>
      </nav>

      {phase !== "won" && known.length > 1 ? (
        <BallPicker
          ball={ball}
          balls={known}
          onPick={pick}
          className="absolute right-2 top-1/2 -translate-y-1/2 flex-col sm:right-6 max-sm:bottom-36 max-sm:left-1/2 max-sm:right-auto max-sm:top-auto max-sm:-translate-x-1/2 max-sm:translate-y-0 max-sm:flex-row short:bottom-2 short:right-2 short:top-auto short:grid short:translate-y-0 short:grid-cols-3"
        />
      ) : null}

      {phase === "ready" && !paused ? (
        <Dialogue stop={stop} line={level.hint} ball={ball}>
          <HowToPlay />
        </Dialogue>
      ) : null}
      {(phase === "playing" || phase === "dead") && !paused ? <ControlsBar /> : null}
      {(phase === "playing" || phase === "dead") && shout && !paused ? (
        <Host key={shout} stop={stop} line={shout} className="pointer-events-none absolute bottom-3 left-3 max-w-80 [@media(pointer:coarse)]:portrait:bottom-12" />
      ) : null}

      {paused ? (
        <PauseMenu>
          <button className="choice" autoFocus onPointerEnter={blip} onClick={() => setPaused(false)}>Resume</button>
          <button className="choice" onPointerEnter={blip} onClick={retry}>Retry</button>
          <Link className="choice" onPointerEnter={blip} href="/">Home</Link>
          <Link className="choice" onPointerEnter={blip} href="/#map">Town map</Link>
          <div className="mt-3 max-w-64 pl-4">
            <SpeedPicker speed={options.turnSpeed} onPick={setSpeed} />
            <div className="mt-4 flex flex-wrap gap-4">
              {(["sfx", "music", "ghost"] as const).map((key) => (
                <button key={key} className={`tag text-sm ${options[key] ? "" : "opacity-45"}`} aria-pressed={options[key]} onClick={() => toggle(key)}>
                  {{ sfx: "Sound", music: "Music", ghost: "Ghost" }[key]} {options[key] ? "on" : "off"}
                </button>
              ))}
            </div>
          </div>
        </PauseMenu>
      ) : null}

      {phase === "won" && result ? <Results stop={stop} level={level.name} par={par} result={result} hasCharm={!!level.charm}>
        <div className="rise flex justify-center gap-4 max-sm:gap-3 max-sm:text-sm [&>*]:whitespace-nowrap max-sm:[&>.btn]:px-4" style={{ animationDelay: "1.3s" }}>
          <Link className="btn" onPointerEnter={blip} href="/">Home</Link>
          <button className="btn" onPointerEnter={blip} onClick={retry}>Again<span className="max-md:hidden short:hidden"> (R)</span></button>
          {next ? (
            <Link className="btn btn-solid" onPointerEnter={blip} href={`/play/${next.level.id}`}>Next floor<span className="max-md:hidden short:hidden"> (Enter)</span></Link>
          ) : (
            <Link className="btn btn-solid" onPointerEnter={blip} href="/#map">Town map</Link>
          )}
        </div>
        <div className="rise panel space-y-3 px-4 py-3" style={{ animationDelay: "1.45s", "--accent": THEMES[stop].accent } as React.CSSProperties}>
          {account.signedIn ? (
            <form
              className="flex gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                save({ name: name.trim() });
                submit.mutate({ levelId, name, rules: RULES, replay: result.replay, ball: result.ball, turnSpeed: result.turnSpeed });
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
          <Leaderboard board={levelId} turnSpeed={result.turnSpeed} />
        </div>
      </Results> : null}
    </main>
  );
}
