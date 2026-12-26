// The district hosts, drawn flat with one hard shadow and an ink line.
import type { StopId } from "./level.ts";
import { INK } from "./theme.ts";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

function shape(c: C, fill: string, path: () => void) {
  c.fillStyle = fill;
  c.beginPath();
  path();
  c.closePath();
  c.fill();
  c.stroke();
}
const oval = (c: C, fill: string, x: number, y: number, rx: number, ry: number, turn = 0) =>
  shape(c, fill, () => c.ellipse(x, y, rx, ry, turn, 0, TAU));
const poly = (c: C, fill: string, ...points: number[]) =>
  shape(c, fill, () => {
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i]!, points[i + 1]!);
  });

function eyes(c: C, x: number, y: number, r: number, iris: string) {
  for (const side of [-1, 1]) {
    oval(c, "#fdfcfb", side * x, y, r, r * 1.25);
    c.fillStyle = iris;
    c.beginPath();
    c.ellipse(side * x, y + r * 0.15, r * 0.68, r * 0.9, 0, 0, TAU);
    c.fill();
    c.fillStyle = INK;
    c.beginPath();
    c.arc(side * x, y + r * 0.25, r * 0.36, 0, TAU);
    c.fill();
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(side * x - r * 0.25, y - r * 0.3, r * 0.24, 0, TAU);
    c.fill();
  }
}

/** Draws a host centred on (0, 0), about 200 units across. */
export function drawHost(c: C, stop: StopId) {
  c.lineJoin = c.lineCap = "round";
  c.strokeStyle = INK;
  c.lineWidth = 5;
  const smile = (y: number, w = 14) => {
    c.beginPath();
    c.moveTo(-w, y);
    c.quadraticCurveTo(-w / 2, y + w * 0.7, 0, y);
    c.quadraticCurveTo(w / 2, y + w * 0.7, w, y);
    c.stroke();
  };
  if (stop === "rooftop") {
    // A tabby class representative, glasses and armband.
    poly(c, "#f0a24a", -78, -20, -70, -96, -20, -62);
    poly(c, "#f0a24a", 78, -20, 70, -96, 20, -62);
    oval(c, "#f0a24a", 0, 4, 82, 70);
    oval(c, "#fdf1de", 0, 36, 48, 32);
    poly(c, "#b8662a", -16, -64, 0, -34, 16, -64);
    eyes(c, 30, -6, 15, "#3f9d6b");
    c.lineWidth = 4;
    for (const side of [-1, 1]) {
      c.beginPath();
      c.arc(side * 30, -6, 25, 0, TAU);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(-5, -10);
    c.lineTo(5, -10);
    c.stroke();
    smile(30);
    poly(c, "#d9593f", -40, 70, 40, 70, 30, 92, -30, 92);
  } else if (stop === "arcade") {
    // A boxy attendant robot with a claw on top.
    c.beginPath();
    c.moveTo(0, -62);
    c.lineTo(0, -92);
    c.stroke();
    poly(c, "#ffd45a", -22, -90, 0, -102, 22, -90, 12, -80, 0, -90, -12, -80);
    shape(c, "#8f98b8", () => c.roundRect(-80, -64, 160, 128, 26));
    shape(c, "#1d2038", () => c.roundRect(-60, -44, 120, 72, 16));
    c.fillStyle = "#43e0d0";
    for (const x of [-30, 30]) c.fillRect(x - 10, -30, 20, 30);
    c.strokeStyle = "#43e0d0";
    smile(10, 12);
    c.strokeStyle = INK;
    oval(c, "#e8457a", -88, 0, 12, 22);
    oval(c, "#e8457a", 88, 0, 12, 22);
    for (const x of [-30, 0, 30]) oval(c, "#ffd45a", x, 46, 8, 8);
  } else if (stop === "festival") {
    // A shrine fox.
    poly(c, "#f7f3ea", -80, -10, -66, -100, -18, -54);
    poly(c, "#f7f3ea", 80, -10, 66, -100, 18, -54);
    poly(c, "#e4361f", -62, -34, -60, -76, -36, -54);
    poly(c, "#e4361f", 62, -34, 60, -76, 36, -54);
    poly(c, "#f7f3ea", -84, -8, -40, -58, 40, -58, 84, -8, 30, 56, 0, 76, -30, 56);
    eyes(c, 32, -4, 13, "#e8a21f");
    c.fillStyle = "#e4361f";
    for (const side of [-1, 1]) poly(c, "#e4361f", side * 46, 16, side * 72, 8, side * 52, 30);
    poly(c, INK, -10, 42, 10, 42, 0, 54);
    poly(c, "#e4361f", 0, -50, -9, -34, 0, -22, 9, -34);
    oval(c, "#ffd23f", 0, 90, 14, 14);
  } else if (stop === "reef") {
    // A night keeper jellyfish with a cap.
    c.lineWidth = 9;
    c.strokeStyle = "#ff9d8a";
    for (const x of [-50, -18, 18, 50]) {
      c.beginPath();
      c.moveTo(x, 20);
      c.bezierCurveTo(x - 20, 50, x + 22, 66, x - 4, 98);
      c.stroke();
    }
    c.lineWidth = 5;
    c.strokeStyle = INK;
    shape(c, "#ffc0ae", () => {
      c.moveTo(-82, 30);
      c.bezierCurveTo(-90, -92, 90, -92, 82, 30);
      for (let x = 82; x > -82; x -= 41) c.quadraticCurveTo(x - 20, 48, x - 41, 30);
    });
    eyes(c, 28, -8, 13, "#2b6c86");
    smile(18, 10);
    shape(c, "#2b4a6c", () => c.ellipse(0, -60, 46, 18, 0, Math.PI, TAU));
    poly(c, "#2b4a6c", -54, -58, 54, -58, 44, -50, -44, -50);
  } else if (stop === "onsen") {
    // An old snow monkey with a towel on her head.
    oval(c, "#a9825f", -76, -2, 22, 26);
    oval(c, "#a9825f", 76, -2, 22, 26);
    oval(c, "#a9825f", 0, 6, 76, 76);
    oval(c, "#f4c2a8", 0, 20, 52, 52);
    c.lineWidth = 6;
    for (const side of [-1, 1]) {
      c.beginPath();
      c.arc(side * 24, 6, 13, Math.PI * 1.1, Math.PI * 1.9);
      c.stroke();
      c.strokeStyle = "#f4f8fb";
      c.beginPath();
      c.moveTo(side * 10, -14);
      c.quadraticCurveTo(side * 30, -26, side * 46, -10);
      c.stroke();
      c.strokeStyle = INK;
    }
    smile(46, 16);
    shape(c, "#f4f8fb", () => c.roundRect(-48, -92, 96, 34, 12));
    c.fillStyle = "#3f7fb5";
    c.fillRect(-46, -80, 92, 8);
  } else if (stop === "inferno") {
    // The furnace foreman, an oni with a headband.
    poly(c, "#ffd97a", -52, -48, -46, -102, -18, -62);
    poly(c, "#ffd97a", 52, -48, 46, -102, 18, -62);
    for (const side of [-1, 1]) oval(c, "#2a1216", side * 70, -10, 26, 40, side * 0.5);
    oval(c, "#e4503a", 0, 8, 76, 72);
    eyes(c, 28, -2, 14, "#ffb03a");
    c.lineWidth = 9;
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(side * 8, -18);
      c.lineTo(side * 52, -34);
      c.stroke();
    }
    c.lineWidth = 5;
    shape(c, "#3a0d12", () => {
      c.moveTo(-40, 34);
      c.quadraticCurveTo(0, 82, 40, 34);
    });
    poly(c, "#fdfcfb", -30, 37, -16, 37, -24, 56);
    poly(c, "#fdfcfb", 30, 37, 16, 37, 24, 56);
    shape(c, "#f4f8fb", () => c.roundRect(-60, -56, 120, 18, 8));
    oval(c, "#d92f1c", 0, -47, 8, 8);
  } else if (stop === "frost") {
    // A reindeer courier with a bell.
    c.strokeStyle = "#6b4a36";
    c.lineWidth = 11;
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(side * 30, -46);
      c.lineTo(side * 52, -96);
      c.moveTo(side * 42, -72);
      c.lineTo(side * 74, -82);
      c.moveTo(side * 37, -60);
      c.lineTo(side * 18, -88);
      c.stroke();
    }
    c.strokeStyle = INK;
    c.lineWidth = 5;
    oval(c, "#b9855a", -70, -18, 30, 14, -0.5);
    oval(c, "#b9855a", 70, -18, 30, 14, 0.5);
    oval(c, "#b9855a", 0, 4, 66, 68);
    oval(c, "#f3e0c4", 0, 40, 40, 30);
    eyes(c, 27, -8, 13, "#3a2a20");
    oval(c, "#e4361f", 0, 30, 17, 14);
    smile(52, 11);
    shape(c, "#25774c", () => c.roundRect(-50, 74, 100, 20, 8));
    oval(c, "#ffd23f", 0, 92, 13, 13);
  } else if (stop === "abyss") {
    // A small anglerfish with a lamp.
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(-6, -52);
    c.quadraticCurveTo(20, -108, 62, -78);
    c.stroke();
    c.lineWidth = 5;
    oval(c, "#ffe27a", 66, -70, 17, 17);
    poly(c, "#1f8a8f", -70, 10, -98, -30, -96, 50);
    oval(c, "#2aa5a0", 0, 8, 78, 66);
    eyes(c, 30, -12, 17, "#7a5a10");
    shape(c, "#0b2a33", () => {
      c.moveTo(-50, 28);
      c.quadraticCurveTo(0, 74, 50, 28);
      c.quadraticCurveTo(0, 44, -50, 28);
    });
    for (const x of [-30, -10, 10, 30]) poly(c, "#fdfcfb", x - 7, 35, x + 7, 35, x, 48);
  } else if (stop === "doom") {
    // A crow who keeps the time.
    poly(c, "#2f2c3a", -30, -56, -12, -100, 0, -62, 22, -96, 30, -52);
    oval(c, "#2f2c3a", 0, 8, 74, 70);
    eyes(c, 28, -10, 16, "#c9e03a");
    poly(c, "#e4a02a", -24, 14, 24, 14, 0, 56);
    c.beginPath();
    c.moveTo(-20, 24);
    c.lineTo(20, 24);
    c.stroke();
    c.strokeStyle = "#e4a02a";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(28, -10, 25, 0, TAU);
    c.moveTo(48, 6);
    c.quadraticCurveTo(70, 50, 40, 82);
    c.stroke();
    c.strokeStyle = INK;
    c.lineWidth = 5;
    oval(c, "#e8dfa8", 36, 84, 18, 18);
    c.beginPath();
    c.moveTo(36, 72);
    c.lineTo(36, 84);
    c.lineTo(45, 88);
    c.stroke();
  } else if (stop === "hanabi") {
    // A tanuki in a twisted headband, a fresh shell under the chin.
    for (const side of [-1, 1]) {
      oval(c, "#8a6242", side * 56, -52, 24, 24);
      oval(c, "#3a2620", side * 56, -52, 10, 10);
    }
    oval(c, "#a87a52", 0, 6, 80, 70);
    for (const side of [-1, 1]) oval(c, "#3a2620", side * 34, -6, 30, 24, side * 0.4);
    oval(c, "#f3e0c4", 0, 36, 42, 28);
    eyes(c, 30, -8, 12, "#c23a22");
    oval(c, INK, 0, 24, 12, 9);
    smile(42, 14);
    shape(c, "#fdf6e6", () => c.roundRect(-70, -62, 140, 22, 9));
    c.fillStyle = "#c23a22";
    for (let x = -56; x < 60; x += 28) c.fillRect(x, -60, 12, 18);
    oval(c, "#2b2d42", 0, 84, 26, 24);
    poly(c, "#ffd23f", 16, 62, 28, 48, 30, 60, 44, 58, 32, 70);
  } else if (stop === "sky") {
    // A sparrow with a courier's satchel strap and cap.
    oval(c, "#c98a54", 0, 8, 76, 72);
    oval(c, "#fdf1de", 0, 34, 52, 42);
    for (const side of [-1, 1]) {
      oval(c, "#a8663c", side * 72, 22, 18, 36, side * -0.4);
      oval(c, "#3a2620", side * 46, 16, 11, 9);
    }
    eyes(c, 27, -8, 13, "#3a2620");
    poly(c, "#ffb03a", -18, 12, 18, 12, 0, 34);
    shape(c, "#2f74b5", () => {
      c.moveTo(-56, -38);
      c.quadraticCurveTo(0, -112, 56, -38);
    });
    shape(c, "#245a8c", () => c.roundRect(-66, -44, 132, 16, 8));
    oval(c, "#ffd23f", 0, -64, 9, 9);
    poly(c, "#e8552f", -66, 34, -46, 26, 30, 80, 12, 88);
  } else {
    // A visitor in a fishbowl helmet.
    oval(c, "rgba(190,240,255,0.35)", 0, -4, 92, 90);
    c.beginPath();
    c.moveTo(-24, -56);
    c.lineTo(-38, -80);
    c.moveTo(24, -56);
    c.lineTo(38, -80);
    c.stroke();
    oval(c, "#ffb14a", -38, -82, 9, 9);
    oval(c, "#ffb14a", 38, -82, 9, 9);
    shape(c, "#8fe8b4", () => {
      c.moveTo(0, -64);
      c.bezierCurveTo(78, -64, 66, 14, 0, 58);
      c.bezierCurveTo(-66, 14, -78, -64, 0, -64);
    });
    for (const side of [-1, 1]) {
      oval(c, INK, side * 25, -12, 16, 25, side * -0.5);
      oval(c, "#fff", side * 21, -22, 5, 7);
    }
    smile(28, 7);
    shape(c, "#8fa3c8", () => c.roundRect(-66, 70, 132, 24, 10));
  }
}
