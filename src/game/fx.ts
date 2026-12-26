// Manga effects on a flat layer above the 3D board. Positions are 0..1.
import type { StopId } from "./level.ts";
import { INK } from "./theme.ts";

type Effect =
  | { kind: "oval"; x: number; y: number; angle: number; speed: number; size: number; colors: [string, string] }
  | { kind: "lines" }
  | { kind: "word"; x: number; y: number; text: string; color: string; tilt: number }
  | { kind: "puff"; x: number; y: number }
  | { kind: "ring"; x: number; y: number; color: string };

const BURST = ["#f688d8", "#7ee8f5", "#f9e75a", "#9cf56a", "#bc8cf5", "#ff9a2b"];
const LIFE = { oval: 0.8, lines: 0.5, word: 0.65, puff: 0.45, ring: 0.4 };

export class Effects {
  private list: (Effect & { age: number })[] = [];
  calm = false; // reduced motion: words only

  private add(effect: Effect) {
    if (this.calm && effect.kind !== "word") return;
    this.list.push({ ...effect, age: 0 });
  }

  clear() {
    this.list = [];
  }

  word(x: number, y: number, text: string, color: string) {
    // Above the ball, or under it near the top where the floor's title is; and
    // never two on top of each other.
    const at = { x: Math.min(0.85, Math.max(0.15, x)), y: Math.min(0.88, y < 0.34 ? y + 0.11 : y - 0.09) };
    this.list = this.list.filter((e) => e.kind !== "word" || Math.abs(e.x - at.x) > 0.3 || Math.abs(e.y - at.y) > 0.12);
    this.add({ kind: "word", ...at, text, color, tilt: (Math.random() - 0.5) * 0.25 });
  }

  puff = (x: number, y: number) => this.add({ kind: "puff", x, y });
  ring = (x: number, y: number, color: string) => this.add({ kind: "ring", x, y, color });
  lines = () => this.add({ kind: "lines" });

  burst(x: number, y: number) {
    for (let i = 0; i < 30; i++) {
      const colors = [BURST[i % 6]!, BURST[(i + 2) % 6]!] as [string, string];
      this.add({ kind: "oval", x, y, angle: (i / 30) * Math.PI * 2 + Math.random() * 0.3, speed: 0.35 + Math.random() * 0.45, size: 0.025 + Math.random() * 0.03, colors });
    }
    this.lines();
  }

  /** Positions are fractions of the canvas; sizes follow its shorter side. */
  draw(c: CanvasRenderingContext2D, width: number, height: number, dt: number) {
    const size = Math.min(width, height);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, width, height);
    this.list = this.list.filter((e) => (e.age += dt) < LIFE[e.kind]);
    for (const e of this.list) {
      const t = e.age / LIFE[e.kind];
      c.save();
      if (e.kind === "oval") {
        const d = e.speed * (1 - (1 - t) * (1 - t)) + 0.05;
        const k = (1 - t * t) * size * e.size;
        c.translate(e.x * width + Math.cos(e.angle) * d * size, e.y * height + Math.sin(e.angle) * d * size);
        c.rotate(e.angle);
        c.fillStyle = e.colors[0];
        c.beginPath();
        c.ellipse(0, 0, k * 1.8, k * 0.6, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = e.colors[1];
        c.beginPath();
        c.ellipse(k * 0.4, 0, k * 1.1, k * 0.32, 0, 0, Math.PI * 2);
        c.fill();
      } else if (e.kind === "lines") {
        c.translate(width / 2, height / 2);
        c.fillStyle = INK;
        for (let i = 0; i < 46; i++) {
          const a = (i / 46) * Math.PI * 2 + (i % 3) * 0.04;
          const inner = size * (0.56 + ((i * 7) % 5) * 0.022 + t * 0.06);
          const outer = Math.max(width, height) * (0.6 + ((i * 3) % 4) * 0.03);
          c.beginPath();
          c.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
          c.lineTo(Math.cos(a - 0.012) * outer, Math.sin(a - 0.012) * outer);
          c.lineTo(Math.cos(a + 0.012) * outer, Math.sin(a + 0.012) * outer);
          c.fill();
        }
      } else if (e.kind === "word") {
        const pop = t < 0.15 ? 0.6 + t * 2.7 : 1;
        c.translate(e.x * width, (e.y - t * 0.03) * height);
        c.rotate(e.tilt);
        c.scale(pop, pop);
        c.font = `900 ${Math.round(size * 0.058)}px "Arial Black", sans-serif`;
        c.textAlign = "center";
        c.lineJoin = "round";
        c.strokeStyle = INK;
        c.lineWidth = size * 0.022;
        c.strokeText(e.text, 0, 0);
        c.strokeStyle = "#fdfcfb";
        c.lineWidth = size * 0.01;
        c.strokeText(e.text, 0, 0);
        c.fillStyle = e.color;
        c.fillText(e.text, 0, 0);
      } else if (e.kind === "puff") {
        c.fillStyle = "#fdfcfb";
        c.strokeStyle = INK;
        c.lineWidth = size * 0.004;
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05;
          const d = size * (0.015 + t * 0.06);
          c.beginPath();
          c.arc(e.x * width + Math.cos(a) * d, e.y * height + Math.sin(a) * d, size * 0.022 * (1 - t), 0, Math.PI * 2);
          c.fill();
          c.stroke();
        }
      } else {
        c.strokeStyle = e.color;
        c.lineWidth = size * 0.012 * (1 - t);
        c.beginPath();
        c.arc(e.x * width, e.y * height, size * (0.02 + t * 0.1), 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    }
  }
}

const wrap = (v: number) => v - Math.floor(v);

/**
 * What blows across the floor itself. `wind` is the blizzard, -1 to 1.
 * Positions come from the clock alone, so there is nothing to keep.
 */
export function weather(c: CanvasRenderingContext2D, width: number, height: number, stop: StopId, seconds: number, wind: number) {
  const size = Math.min(width, height);
  const look = { inferno: ["#ffb03a", 30, -0.09], frost: ["#ffffff", 70, 0.11], abyss: ["#d8fff0", 24, -0.05], doom: ["#b9b29c", 34, 0.07] }[stop as "doom"] as
    | [string, number, number]
    | undefined;
  if (!look) return;
  const [color, count, fall] = look;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = c.strokeStyle = color;
  c.globalAlpha = 0.85;
  for (let i = 0; i < count; i++) {
    const a = wrap(i * 0.618034);
    const b = wrap(i * 0.754877);
    const x = wrap(a + Math.sin(seconds * 0.7 + i) * 0.02 + wind * seconds * (0.55 + b * 0.3)) * width;
    const y = wrap(b + seconds * fall * (0.6 + a)) * height;
    const r = size * (0.002 + wrap(i * 0.56984) * 0.004);
    if (wind) {
      // Streaks, so the direction reads at a glance.
      c.lineWidth = r;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - wind * size * 0.07, y - size * 0.006);
      c.stroke();
    } else {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      if (stop === "abyss") {
        c.lineWidth = size * 0.0016;
        c.stroke();
      } else c.fill();
    }
  }
  c.restore();
}

/** Which side a finger is holding: an arrow at that edge. -1 left, 1 right. */
export function held(c: CanvasRenderingContext2D, width: number, height: number, side: number) {
  const size = Math.min(width, height);
  const x = side < 0 ? size * 0.07 : width - size * 0.07;
  const y = height * 0.62;
  const s = size * 0.05;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.lineJoin = "round";
  c.strokeStyle = INK;
  c.fillStyle = "#ffd23f";
  c.lineWidth = size * 0.012;
  c.beginPath();
  c.moveTo(x + side * s, y);
  c.lineTo(x - side * s * 0.6, y - s);
  c.lineTo(x - side * s * 0.6, y + s);
  c.closePath();
  c.stroke();
  c.fill();
  c.restore();
}

/** The lights are out: only a ring of floor round the ball, in hard steps. */
export function blackout(c: CanvasRenderingContext2D, width: number, height: number, x: number, y: number, amount: number) {
  const size = Math.min(width, height);
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  for (const [radius, alpha] of [[0.13, 0.55], [0.18, 0.93]] as const) {
    c.globalAlpha = alpha * amount;
    c.fillStyle = "#0b0a12";
    c.beginPath();
    c.rect(0, 0, width, height);
    c.arc(x * width, y * height, size * radius, 0, Math.PI * 2, true);
    c.fill("evenodd");
  }
  c.restore();
}

/** A standing notice along the bottom of the floor, such as backwards controls. */
export function notice(c: CanvasRenderingContext2D, width: number, height: number, text: string, color: string) {
  const size = Math.min(width, height);
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.font = `900 ${Math.round(size * 0.042)}px "Arial Black", sans-serif`;
  c.textAlign = "center";
  c.lineJoin = "round";
  c.strokeStyle = INK;
  c.lineWidth = size * 0.014;
  c.strokeText(text, width / 2, height * 0.93);
  c.fillStyle = color;
  c.fillText(text, width / 2, height * 0.93);
  c.restore();
}
