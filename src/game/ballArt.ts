// The eight balls, plain: a colour, one marking and a shine.
import { BALLS, type BallId } from "./balls.ts";
import { INK } from "./theme.ts";

const TAU = Math.PI * 2;

/** Seen through: drawn with a lighter body. */
export const SEE_THROUGH: Partial<Record<BallId, number>> = { yurei: 0.85, awa: 0.6 };

/** Iron, Ghost and Bubble are grey or pale, and vanished into some floors. A
 * wide band in a contrasting colour means half of them always stands out. */
export const BANDED: Partial<Record<BallId, true>> = { goro: true, yurei: true, awa: true, kabu: true };

/** The colour of each ball's marking. */
export const MARK: Record<BallId, string> = {
  pom: "#ffe3c2", goro: "#eef2f8", yurei: "#5a6fe0", awa: "#1f6fd0", mame: "#d6f3b8", pyon: "#ffe0ec", kabu: "#ffd23f", mochi: "#fdf6e6",
};

/** A flat picture of a ball, radius r, centred on (0, 0). */
export function drawBall(c: CanvasRenderingContext2D, r: number, id: BallId) {
  const { body } = BALLS[id];
  c.save();
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.globalAlpha = SEE_THROUGH[id] ?? 1;
  c.fillStyle = body;
  c.fill();
  c.globalAlpha = 1;
  c.save();
  c.clip();
  c.strokeStyle = c.fillStyle = MARK[id];
  c.lineWidth = r * (id === "pyon" ? 0.1 : 0.2);
  if (BANDED[id]) c.fillRect(-r, -r * 0.3, r * 2, r * 0.6);
  if (id === "goro") {
    c.fillStyle = BALLS.goro.body; // rivets punched out of the band
    for (const [x, y] of [[-0.45, 0.25], [0, 0.42], [0.45, 0.25]] as const) {
      c.beginPath();
      c.arc(x * r, y * r, r * 0.09, 0, TAU);
      c.fill();
    }
  } else if (id === "mochi") {
    // Dusted with flour.
    for (const [x, y, s] of [[-0.5, 0.15, 0.13], [0.05, 0.42, 0.16], [0.5, 0.05, 0.11], [0.18, -0.2, 0.09], [-0.2, 0.62, 0.09]] as const) {
      c.beginPath();
      c.arc(x * r, y * r, s * r, 0, TAU);
      c.fill();
    }
  } else if (id === "kabu") {
    c.fillRect(-r * 0.14, -r, r * 0.28, r * 0.75); // the crest
  } else if (!BANDED[id]) {
    for (const y of id === "pyon" ? [0.15, 0.45] : [0.25]) {
      c.beginPath();
      c.ellipse(0, (y - 0.45) * r, r * 1.15, r * 0.62, 0, 0.1, Math.PI - 0.1);
      c.stroke();
    }
  }
  c.fillStyle = "rgba(40,20,60,0.18)"; // one hard shadow
  c.beginPath();
  c.rect(-r, -r, r * 2, r * 2);
  c.arc(-r * 0.2, -r * 0.24, r * 1.04, 0, TAU, true);
  c.fill("evenodd");
  c.restore();
  c.strokeStyle = INK;
  c.lineWidth = r * 0.07;
  if (id === "yurei") c.setLineDash([r * 0.3, r * 0.2]);
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.stroke();
  drawShine(c, r);
  c.restore();
}

export function drawShine(c: CanvasRenderingContext2D, r: number) {
  c.fillStyle = "rgba(255,255,255,0.92)";
  c.beginPath();
  c.ellipse(-r * 0.4, -r * 0.44, r * 0.24, r * 0.14, -0.75, 0, TAU);
  c.fill();
}
