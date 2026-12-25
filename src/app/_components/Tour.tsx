"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { BALL_IDS, BALLS } from "~/game/balls";
import type { StopId } from "~/game/level";
import { CAMPAIGN, levelsIn, STOP_IDS } from "~/game/levels";
import { rankFor } from "~/game/ranks";
import { formatTime } from "~/game/replay";
import { music, sfx, sound } from "~/game/sound";
import { load, save, type Saved } from "~/game/storage";
import { THEMES } from "~/game/theme";
import { thumbnail } from "~/game/thumbnail";
import { unlocked } from "~/game/unlock";
import { DISTRICTS } from "~/game/world";
import { Account } from "./Account";
import { Backdrop } from "./Backdrop";
import { Demo } from "./Demo";
import { blip, Falling, Host } from "./Juice";
import { Portrait } from "./Portrait";

const accentOf = (stop: StopId) => ({ "--accent": THEMES[stop].accent }) as React.CSSProperties;

export function Tour() {
  const router = useRouter();
  const [saved, setSaved] = useState<Saved>();
  const [showing, setShowing] = useState<StopId>("rooftop"); // the floor playing itself
  const [stop, setStop] = useState<StopId>("rooftop"); // the district open on the map
  const [floor, setFloor] = useState(0);
  const [pictures, setPictures] = useState<Record<string, string>>({});
  const [noise, setNoise] = useState(true);
  const [awake, setAwake] = useState(false);

  useEffect(() => {
    const data = load();
    setSaved(data);
    setNoise(data.music);
    sfx.on = data.sfx;
    const next = CAMPAIGN.find((e) => !data.best[e.level.id]);
    if (next) setStop(next.level.stop);
  }, []);

  // Browsers only let music start after a first tap or key.
  useEffect(() => {
    const wake = () => setAwake(true);
    window.addEventListener("pointerdown", wake, { once: true });
    window.addEventListener("keydown", wake, { once: true });
    return () => {
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, []);
  useEffect(() => {
    if (awake && noise) music.start("rooftop");
    return () => music.stop();
  }, [awake, noise]);

  // The floors of the open district, drawn one at a time so scrolling stays smooth.
  useEffect(() => {
    const floors = levelsIn(stop);
    let i = 0;
    let timer = 0;
    const next = () => {
      const { level, ball } = floors[i]!;
      const url = thumbnail(level, ball);
      setPictures((p) => ({ ...p, [level.id]: url }));
      if (++i < floors.length) timer = window.setTimeout(next, 40);
    };
    timer = window.setTimeout(next, 250);
    return () => window.clearTimeout(timer);
  }, [stop]);

  const cleared = CAMPAIGN.filter((e) => saved?.best[e.level.id]).length;
  const next = CAMPAIGN.find((e) => !saved?.best[e.level.id]) ?? CAMPAIGN[0]!;
  const district = DISTRICTS[stop];
  const floors = levelsIn(stop);
  const chosen = floors[floor]!;

  // The title menu works from the keyboard, like a game's.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (window.scrollY > window.innerHeight / 2) return;
      const items = [...document.querySelectorAll<HTMLElement>("[data-menu]")];
      const at = items.indexOf(document.activeElement as HTMLElement);
      if (e.code === "ArrowDown" || e.code === "ArrowUp") {
        e.preventDefault();
        items[(at + (e.code === "ArrowDown" ? 1 : at < 0 ? 0 : -1) + items.length) % items.length]?.focus();
        blip();
      } else if (e.code === "Enter" && at < 0) router.push(`/play/${next.level.id}`);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [router, next]);

  return (
    <main className="overflow-x-clip">
      <div className="wipe" />

      <header className="relative flex min-h-dvh items-center overflow-hidden" style={accentOf(showing)}>
        <div key={showing} className="absolute inset-0 animate-[fade_0.6s_ease-out]">
          <Backdrop stop={showing} seed={3} className="absolute inset-0" />
        </div>
        <button
          className="btn absolute right-5 top-5 z-10 text-sm"
          aria-pressed={noise}
          onClick={() => {
            save({ music: !noise });
            setNoise(!noise);
          }}
        >
          Music {noise ? "on" : "off"}
        </button>

        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-4 px-5 pb-10 pt-20 md:grid-cols-[1fr_1.15fr] md:py-10 short:grid-cols-2 short:py-3">
          <div>
            <h1 className="logo -rotate-4 whitespace-nowrap text-6xl sm:text-7xl lg:text-[5.4rem] short:text-5xl">
              <span className="block" style={{ color: "var(--color-sun)" }}>
                <Falling text="Mazeball" delay={350} />
              </span>
              <span className="block pl-10">
                <Falling text="Tour!" delay={800} />
              </span>
            </h1>
            <p className="tag slide mt-4 short:mt-2 short:text-xs" style={{ animationDelay: "1.1s" }}>The whole town is spinning. Turn it back!</p>
            <p className="mt-2 max-w-md text-sm font-bold text-paper [text-shadow:0_1px_0_var(--color-ink),0_0_3px_var(--color-ink)] short:hidden">
              <span className="[@media(pointer:coarse)]:hidden">Turn the floor with A and D or the arrow keys, or hold the left or right side of the screen.</span>
              <span className="hidden [@media(pointer:coarse)]:inline">Hold the left or right side of the screen to turn the floor.</span>{" "}
              Collect the spirits, then reach the gate.
            </p>

            <nav className="panel mt-3 max-w-sm space-y-0 py-2 pl-1 pr-6 short:mt-3 short:space-y-0 short:py-1">
              <Link data-menu className="choice slide" style={{ animationDelay: "0.9s" }} onPointerEnter={blip} onFocus={blip} href={`/play/${next.level.id}`} onClick={() => sound.win()}>
                {cleared ? "Continue" : "Play"}
              </Link>
              <Link data-menu className="choice slide" style={{ animationDelay: "1s" }} onPointerEnter={blip} href="/endless">Endless</Link>
              <Link data-menu className="choice slide" style={{ animationDelay: "1.1s" }} onPointerEnter={blip} href="/daily">Daily run</Link>
              <a data-menu className="choice slide" style={{ animationDelay: "1.2s" }} onPointerEnter={blip} href="#map">Town map</a>
            </nav>
            <Account className="panel mt-3 max-w-sm px-4 py-2 short:mt-2 short:py-1 short:text-xs" />
            <p className="tag mt-3 text-sm tabular-nums short:hidden">
              {cleared}/{CAMPAIGN.length} floors
              {saved?.endless.floors ? ` · endless best ${saved.endless.floors}` : ""}
              {cleared ? ` · next: ${next.level.name}` : ""}
            </p>
          </div>

          <div className="relative">
            <Demo className="bob mx-auto w-full max-w-xl short:max-w-60" onFloor={setShowing} />
            <Host key={showing} stop={showing} line={DISTRICTS[showing].tagline} className="rise mx-auto mt-2 max-w-md" />
          </div>
        </div>
      </header>

      <section id="map" className="relative overflow-hidden border-y-4 border-ink py-16" style={accentOf(stop)}>
        <div key={stop} className="absolute inset-0 animate-[fade_0.5s_ease-out]">
          <Backdrop stop={stop} seed={7} className="absolute inset-0" />
        </div>
        <div className="relative mx-auto max-w-6xl px-5">
          <h2 className="logo -rotate-2 text-5xl">Town map</h2>

          <div className="mt-6 flex gap-3 overflow-x-auto pb-4 pl-2 pt-2 md:flex-wrap md:overflow-visible" role="tablist">
            {STOP_IDS.map((id, i) => (
              <button
                key={id}
                role="tab"
                aria-selected={id === stop}
                className={`btn shrink-0 text-sm ${id === stop ? "-translate-y-1" : ""}`}
                style={id === stop ? ({ "--fill": THEMES[id].accent, color: "var(--color-paper)" } as React.CSSProperties) : undefined}
                onPointerEnter={blip}
                onClick={() => {
                  setStop(id);
                  setFloor(0);
                  sound.wisp();
                }}
              >
                {i + 1}. {DISTRICTS[id].name}
                {["inferno", "frost", "abyss", "doom"].includes(id) ? <span className="absolute -right-2 -top-3 rotate-6 border-2 border-ink bg-alarm px-1.5 text-[0.65rem] text-paper">NEW</span> : null}
              </button>
            ))}
          </div>

          <div className="mt-6 grid items-center gap-8 md:grid-cols-[1fr_1.1fr]">
            <ol key={stop} className="panel px-2 py-3">
              {floors.map(({ level, par }, i) => {
                const ticks = saved?.best[level.id];
                const rank = ticks ? rankFor(par, ticks) : undefined;
                if (saved && !unlocked(level.id, saved.best)) {
                  return (
                    <li key={level.id} className="slide" style={{ animationDelay: `${i * 60}ms` }}>
                      <div className="flex items-center gap-3 px-4 py-2 opacity-45" onPointerEnter={() => setFloor(i)}>
                        <span className="flex-1 font-display">{i + 1}. {level.name}</span>
                        <span className="text-xs">Clear floor {i} to open</span>
                      </div>
                    </li>
                  );
                }
                return (
                  <li key={level.id} className="slide" style={{ animationDelay: `${i * 60}ms` }}>
                    <Link
                      href={`/play/${level.id}`}
                      onPointerEnter={() => {
                        setFloor(i);
                        blip();
                      }}
                      onFocus={() => setFloor(i)}
                      className="choice text-lg!"
                    >
                      <span className="flex-1">{i + 1}. {level.name}</span>
                      <span className="text-sm tabular-nums">
                        {ticks ? formatTime(ticks) : ""}
                        {saved?.charms[level.id] ? " ✦" : ""}
                      </span>
                      <span className="grid size-7 place-items-center border-2 border-ink text-sm text-paper" style={{ background: rank?.color ?? "#c9c4b2" }}>
                        {rank?.name ?? ""}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
            <div>
              <Link href={`/play/${chosen.level.id}`} className={`bob block max-md:hidden ${saved && !unlocked(chosen.level.id, saved.best) ? "pointer-events-none opacity-45 grayscale" : ""}`} tabIndex={-1} aria-hidden>
                {pictures[chosen.level.id] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={chosen.level.id} src={pictures[chosen.level.id]} alt="" className="slam mx-auto aspect-square w-full max-w-lg transition-transform duration-500 hover:rotate-12" />
                ) : (
                  <span className="block aspect-square" />
                )}
              </Link>
              <Host stop={stop} line={district.lines[floor]!} big className="mx-auto max-w-md" />
            </div>
          </div>
        </div>
      </section>

      <section className="halftone border-b-4 border-ink bg-sun py-16">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="logo -rotate-2 text-5xl">Six balls</h2>
          <p className="tag mt-6">You meet them one by one along the way</p>
          <ul className="mt-16 grid grid-cols-2 gap-x-4 gap-y-14 text-center sm:grid-cols-3 lg:grid-cols-6">
            {BALL_IDS.map((id) => (
              <li key={id}>
                <div className={`alive-${id} mx-auto size-24`}>
                  <Portrait ball={id} className="size-24" />
                </div>
                <div className="mx-auto h-1.5 w-16 rounded-full bg-ink/25" />
                <h3 className="tag mt-3 font-display">{BALLS[id].name}</h3>
                <p className="mt-2 text-sm">{BALLS[id].trait}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {[
        { href: "/endless", name: "Endless", line: "Three hearts. New mazes forever.", colour: "#e4361f" },
        { href: "/daily", name: "Daily run", line: "Same floors for everyone, today only.", colour: "#2b84a8" },
      ].map((mode) => (
        <Link key={mode.href} href={mode.href} onPointerEnter={blip} className="group halftone block border-b-4 border-ink py-10" style={{ backgroundColor: mode.colour }}>
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5">
            <span className="logo -rotate-2 text-5xl transition-transform duration-200 group-hover:scale-110 sm:text-7xl">{mode.name}</span>
            <span className="tag text-lg transition-transform duration-200 group-hover:-translate-x-3">{mode.line} ▶</span>
          </div>
        </Link>
      ))}
    </main>
  );
}
