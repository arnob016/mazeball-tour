"use client";

import { useEffect, useRef } from "react";

import { drawBall } from "~/game/ballArt";
import type { BallId } from "~/game/balls";
import { drawHost } from "~/game/characters";
import type { StopId } from "~/game/level";

type Props = { className?: string } & ({ host: StopId } | { ball: BallId });

/** A ball, or one of the district hosts. */
export function Portrait(props: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const host = "host" in props ? props.host : undefined;
  const ball = "ball" in props ? props.ball : undefined;
  useEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 240, 240);
    c.translate(120, host ? 122 : 120);
    if (host) drawHost(c, host);
    else drawBall(c, 100, ball!);
  }, [host, ball]);
  return <canvas ref={ref} width={240} height={240} className={props.className} aria-hidden />;
}
