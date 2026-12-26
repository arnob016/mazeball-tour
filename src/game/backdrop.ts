// What is behind the board: a painted scene per district, in flat cel bands.
// Each level gets its own hour, layout and landmark from its number.
import type { StopId } from "./level.ts";
import { seeded } from "./paint.ts";
import { INK } from "./theme.ts";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** Six hours per district, from the top of the sky down. */
const SKIES: Record<StopId, [string, string, string][]> = {
  hanabi: [["#131a3f", "#2a2a60", "#6a3f6e"], ["#0d1230", "#1d2150", "#4a2f66"], ["#1c1638", "#40275a", "#8a3f5a"], ["#0a1028", "#141c44", "#2c3566"], ["#22143a", "#56285a", "#b0505a"], ["#080b1e", "#10163a", "#1f2a56"]],
  sky: [["#4fa8e0", "#85c6ee", "#cfeaf8"], ["#3f8fd6", "#72b4ea", "#bfe2f6"], ["#f2a67a", "#f7c99a", "#fce9c8"], ["#5ab6e6", "#98d4f0", "#e4f4f8"], ["#7a7fc0", "#c89ab8", "#f6c9a8"], ["#2f6fb8", "#5f9ad6", "#a8cfee"]],
  inferno: [["#2a0d14", "#5e1519", "#b32d1c"], ["#1c0a12", "#4a1020", "#9c2a2a"], ["#33110f", "#7a2414", "#d2511c"], ["#200a0a", "#55120f", "#a8261a"], ["#2c0f1c", "#62182a", "#c14a2a"], ["#14060a", "#380b10", "#7c1a14"]],
  frost: [["#16264f", "#2b4474", "#5b7bab"], ["#0f1c3d", "#1f3560", "#46679a"], ["#2a2f5e", "#55538a", "#a57fa0"], ["#132a4a", "#265070", "#5a93a8"], ["#0a1330", "#16244a", "#2f4670"], ["#3a3f70", "#76699a", "#e09a94"]],
  abyss: [["#0d3b4a", "#082835", "#04161f"], ["#0c3346", "#072132", "#03101c"], ["#10414a", "#092c36", "#041a22"], ["#0a2b45", "#061b30", "#030c1a"], ["#083540", "#05222c", "#021218"], ["#06202e", "#04141f", "#01080f"]],
  doom: [["#2c2a22", "#57502a", "#a8913a"], ["#20201c", "#474226", "#8a7a30"], ["#33261c", "#6e4420", "#c2722a"], ["#1c2018", "#3b4a24", "#7d8a2c"], ["#24201e", "#4a3a30", "#8c6a44"], ["#121210", "#2a2a1c", "#545024"]],
  rooftop: [["#8fd0e8", "#b8e4ee", "#e6f4ee"], ["#5fb7e6", "#96d3ee", "#d4eef4"], ["#f4c58a", "#f9dcae", "#fdefd2"], ["#ef8b6a", "#f7b27c", "#fbd99b"], ["#b56f9a", "#e58e8c", "#f8bd8a"], ["#4a4f86", "#7b6c9e", "#d98f8f"]],
  arcade: [["#151a38", "#232a52", "#3a3f6e"], ["#1b1430", "#33234a", "#5a3560"], ["#0f2336", "#163a50", "#22586a"], ["#241329", "#4a1f3d", "#7a2f4e"], ["#101c2c", "#1c2f4a", "#35507a"], ["#0b0f20", "#141a34", "#232c50"]],
  festival: [["#3a3f78", "#7a5a8a", "#f29b6b"], ["#2c2f62", "#5a467c", "#c8677a"], ["#20244c", "#383468", "#7a4a76"], ["#161a3a", "#272a56", "#4d3a6a"], ["#101330", "#1c2048", "#33305c"], ["#0b0d24", "#141838", "#2a2450"]],
  reef: [["#7fd6da", "#4fb6c8", "#2a86a8"], ["#5cc4d4", "#3598b8", "#1f6c94"], ["#3fa6c2", "#27769c", "#17527a"], ["#2b84a8", "#1b5c84", "#113c62"], ["#1d5f8a", "#123f68", "#0b284a"], ["#12395e", "#0c2745", "#061730"]],
  onsen: [["#cfe6f2", "#e3f1f7", "#f7fbfc"], ["#9ecbe8", "#c6e0f0", "#eef7fa"], ["#f2c7c0", "#f8ddd2", "#fdf1e8"], ["#e7a48c", "#f2c4a0", "#fae0c2"], ["#8f8ab8", "#b9a8c6", "#e8cfd0"], ["#3c4a74", "#5f6c96", "#9aa4c0"]],
  rift: [["#131a3c", "#1b2752", "#2a3b6c"], ["#0f2236", "#17374e", "#235668"], ["#1a1434", "#2e2250", "#4a3268"], ["#22142a", "#402038", "#6a3040"], ["#0c1a24", "#123040", "#1d505a"], ["#05070f", "#0b1022", "#161e3a"]],
};

function cloud(c: C, x: number, y: number, s: number, color: string, shade: string) {
  const puffs = [[0, 0, 1], [-1.1, 0.25, 0.7], [1.15, 0.3, 0.75], [0.45, -0.45, 0.72], [-0.5, -0.3, 0.6]];
  for (const [fill, dy] of [[shade, 0.16], [color, 0]] as const) {
    c.fillStyle = fill;
    c.beginPath();
    for (const [px, py, r] of puffs) {
      c.moveTo(x + px! * s + r! * s, y + (py! + dy) * s);
      c.arc(x + px! * s, y + (py! + dy) * s, r! * s, 0, TAU);
    }
    c.fill();
  }
}

/** A jagged or rolling band from a height down to the bottom. */
function ridge(c: C, w: number, h: number, base: number, rough: number, color: string, r: () => number, smooth: boolean) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, h);
  let x = 0;
  let y = base;
  c.lineTo(0, y);
  while (x < w) {
    const nx = x + w * (0.08 + r() * 0.12);
    const ny = base + (r() - 0.5) * rough;
    if (smooth) c.quadraticCurveTo((x + nx) / 2, Math.min(y, ny) - rough * 0.35, nx, ny);
    else {
      c.lineTo((x + nx) / 2, Math.min(y, ny) - rough * (0.4 + r() * 0.5));
      c.lineTo(nx, ny);
    }
    x = nx;
    y = ny;
  }
  c.lineTo(w, h);
  c.fill();
}

function sky(c: C, w: number, h: number, bands: [string, string, string]) {
  c.fillStyle = bands[0];
  c.fillRect(0, 0, w, h);
  for (let i = 1; i < 3; i++) {
    c.fillStyle = bands[i]!;
    c.beginPath();
    c.moveTo(0, h * (0.2 + i * 0.22));
    c.bezierCurveTo(w * 0.3, h * (0.12 + i * 0.22), w * 0.65, h * (0.34 + i * 0.22), w, h * (0.18 + i * 0.22));
    c.lineTo(w, h);
    c.lineTo(0, h);
    c.fill();
  }
}

function windows(c: C, x: number, y: number, width: number, height: number, lit: string, r: () => number) {
  c.fillStyle = lit;
  for (let wy = y + 10; wy < y + height - 10; wy += 22)
    for (let wx = x + 8; wx < x + width - 12; wx += 18) if (r() < 0.4) c.fillRect(wx, wy, 8, 11);
}

function pinwheel(c: C, x: number, y: number, size: number, turn: number, color: string) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  for (let i = 0; i < 4; i++) {
    c.rotate(TAU / 4);
    c.fillStyle = i % 2 ? color : "#fdf6e6";
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(size, -size * 0.1);
    c.quadraticCurveTo(size * 0.7, size * 0.65, 0, 0);
    c.fill();
    c.stroke();
  }
  c.restore();
}

function disc2(c: C, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

function stillNew(c: C, stop: StopId, hour: number, w: number, h: number, unit: number, r: () => number) {
  if (stop === "inferno") {
    // Volcanoes with lava running down, and black rock in front.
    for (const [cx, top, wide] of [[0.14, 0.42, 0.3], [0.84, 0.34, 0.36]] as const) {
      const x = w * (cx + (hour % 3) * 0.03);
      c.fillStyle = "#2a1014";
      c.beginPath();
      c.moveTo(x - w * wide, h);
      c.lineTo(x - w * 0.045, h * top);
      c.lineTo(x + w * 0.045, h * top);
      c.lineTo(x + w * wide, h);
      c.fill();
      for (const [color, size] of [["#ff5a1f", 16], ["#ffd23f", 5]] as const) {
        c.strokeStyle = color;
        c.lineWidth = size * unit + 1;
        c.lineCap = "round";
        for (const lean of [-0.6, 0.1, 0.7]) {
          c.beginPath();
          c.moveTo(x + lean * w * 0.03, h * top);
          c.bezierCurveTo(x + lean * w * 0.09, h * (top + 0.16), x + lean * w * 0.02, h * (top + 0.3), x + lean * w * 0.16, h);
          c.stroke();
        }
      }
    }
    ridge(c, w, h, h * 0.86, h * 0.14, "#16080b", r, false);
    c.fillStyle = "#ff5a1f";
    c.fillRect(0, h * 0.955, w, h);
    c.fillStyle = "#ffd23f";
    for (let i = 0; i < 40; i++) c.fillRect(r() * w, h * (0.96 + r() * 0.035), 14 + r() * 40, 4);
  } else if (stop === "frost") {
    for (let i = 0; i < 90; i++) disc2(c, r() * w, r() * h * 0.6, 1 + r() * 1.6, "#ffffff");
    const mx = w * (0.1 + (hour % 4) * 0.26);
    disc2(c, mx, h * 0.17, 66 * unit + 12, "#fdf6d8");
    disc2(c, mx - 18 * unit, h * 0.155, 14 * unit + 2, "#ece3bc");
    ridge(c, w, h, h * 0.74, h * 0.16, "#8fb0cc", r, true);
    ridge(c, w, h, h * 0.86, h * 0.1, "#eaf4fa", r, true);
    // Firs strung with lights.
    for (let i = 0; i < 14; i++) {
      const x = r() * w;
      const base = h * (0.86 + r() * 0.12);
      const s = (34 + r() * 46) * unit + 12;
      c.fillStyle = "#1f5c46";
      c.strokeStyle = INK;
      c.lineWidth = 2;
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.moveTo(x - s * (0.8 - k * 0.18), base - k * s * 0.5);
        c.lineTo(x, base - s * 0.9 - k * s * 0.5);
        c.lineTo(x + s * (0.8 - k * 0.18), base - k * s * 0.5);
        c.closePath();
        c.fill();
        c.stroke();
      }
      for (let k = 0; k < 6; k++) disc2(c, x + (r() - 0.5) * s, base - r() * s * 1.5 - 4, 2.5 + 2 * unit, ["#e4361f", "#ffd23f", "#59c7ee"][k % 3]!);
      disc2(c, x, base - s * 1.9, 4 + 3 * unit, "#ffd23f");
    }
  } else if (stop === "abyss") {
    // Shafts from very far above, and the ribs of a sunken ship.
    c.fillStyle = "rgba(120,240,220,0.08)";
    for (let i = 0; i < 5; i++) {
      const x = r() * w;
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + 50 * unit + 10, 0);
      c.lineTo(x - w * 0.1, h);
      c.lineTo(x - w * 0.22, h);
      c.fill();
    }
    ridge(c, w, h, h * 0.8, h * 0.2, "#06212a", r, true);
    c.strokeStyle = "#0b3038";
    c.lineWidth = 16 * unit + 3;
    c.lineCap = "round";
    const sx = w * (hour % 2 ? 0.14 : 0.86);
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(sx + (i - 3) * 40 * unit, h);
      c.quadraticCurveTo(sx + (i - 3) * 64 * unit, h * 0.7, sx + (i - 2) * 26 * unit, h * 0.64);
      c.stroke();
    }
    ridge(c, w, h, h * 0.92, h * 0.1, "#020d12", r, false);
  } else if (stop === "hanabi") {
    // Stars, a river town, and the drying racks of the workshop.
    for (let i = 0; i < 70; i++) disc2(c, r() * w, r() * h * 0.55, 0.8 + r() * 1.4, "#fdf6d8");
    ridge(c, w, h, h * 0.76, h * 0.14, "#1b1a3a", r, true);
    for (let x = -30; x < w; ) {
      const bw = 70 + r() * 110 * unit;
      const top = h * (0.8 + r() * 0.08);
      c.fillStyle = "#0e0d22";
      c.beginPath();
      c.moveTo(x - 14, top);
      c.lineTo(x + bw / 2, top - 30 * unit - 14);
      c.lineTo(x + bw + 14, top);
      c.fill();
      c.fillRect(x, top, bw, h);
      windows(c, x, top + 8, bw, h - top, "#ffc25a", r);
      x += bw + 20 + r() * 40;
    }
    // Strings of paper lanterns.
    for (const y of [0.09, 0.15]) {
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, h * y);
      c.quadraticCurveTo(w / 2, h * (y + 0.07), w, h * y);
      c.stroke();
      for (let k = 1; k < 9; k++) {
        const t = k / 9;
        disc2(c, w * t, h * (y + 0.14 * t * (1 - t)) + 10 * unit + 6, 9 * unit + 4, k % 2 ? "#ff8a3d" : "#e4361f");
      }
    }
  } else if (stop === "sky") {
    for (let i = 0; i < 7; i++) cloud(c, r() * w, h * (0.08 + r() * 0.5), (30 + r() * 60) * unit + 8, "#ffffff", "rgba(90,140,200,0.4)");
    ridge(c, w, h, h * 0.8, h * 0.16, "#8fc0a8", r, true);
    ridge(c, w, h, h * 0.9, h * 0.1, "#5f9f78", r, true);
    // Windmills on the ridge.
    for (const x of [0.1, 0.9]) {
      const px = w * (x + (hour % 3) * 0.02);
      const s = 40 * unit + 14;
      c.fillStyle = "#fdf6e6";
      c.beginPath();
      c.moveTo(px - s * 0.5, h);
      c.lineTo(px - s * 0.28, h * 0.74);
      c.lineTo(px + s * 0.28, h * 0.74);
      c.lineTo(px + s * 0.5, h);
      c.fill();
    }
  } else {
    // A cracked moon over a town that is coming apart.
    const mx = w * (0.82 - (hour % 3) * 0.3);
    disc2(c, mx, h * 0.2, 100 * unit + 18, "#e8dfa8");
    c.strokeStyle = "#57502a";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(mx - 10, h * 0.2 - 110 * unit);
    c.lineTo(mx + 18 * unit, h * 0.2 - 30 * unit);
    c.lineTo(mx - 24 * unit, h * 0.2 + 20 * unit);
    c.lineTo(mx + 8 * unit, h * 0.2 + 100 * unit);
    c.stroke();
    for (let x = -30; x < w; ) {
      const bw = 46 + r() * 90 * unit;
      const top = h * (0.62 + r() * 0.2);
      c.save();
      c.translate(x + bw / 2, h);
      c.rotate((r() - 0.5) * 0.16);
      c.fillStyle = "#171612";
      c.beginPath();
      c.moveTo(-bw / 2, 0);
      c.lineTo(-bw / 2, top - h);
      c.lineTo(-bw / 6, top - h + r() * 30);
      c.lineTo(bw / 8, top - h - r() * 26);
      c.lineTo(bw / 2, top - h + r() * 40);
      c.lineTo(bw / 2, 0);
      c.fill();
      c.restore();
      x += bw + r() * 20;
    }
  }
}

function movingNew(c: C, stop: StopId, hour: number, w: number, h: number, t: number, unit: number, r: () => number) {
  const wrap = (v: number, max: number) => ((v % max) + max) % max;
  if (stop === "inferno") {
    for (let i = 0; i < 70; i++) {
      const x = wrap(r() * w + Math.sin(t * 1.4 + i) * 22, w);
      const y = h - wrap(r() * h + t * (40 + r() * 90), h);
      disc2(c, x, y, 1.5 + r() * 3.5, i % 3 ? "#ff8a2a" : "#ffd23f");
    }
    // Rocks thrown from the right-hand volcano.
    for (let i = 0; i < 3; i++) {
      const k = (t / 2.8 + i / 3) % 1;
      const x = w * (0.84 + (hour % 3) * 0.03) + (i - 1) * k * w * 0.16;
      const y = h * 0.34 - Math.sin(k * Math.PI) * h * 0.24 + k * k * h * 0.3;
      disc2(c, x, y, 12 * unit + 4, INK);
      disc2(c, x, y, 8 * unit + 2, "#ff6a1f");
    }
  } else if (stop === "frost") {
    const sway = Math.sin(t * 0.7) * 90 + t * 30;
    for (let i = 0; i < 230; i++) {
      const depth = 0.4 + r();
      const x = wrap(r() * w + sway * depth, w);
      const y = wrap(r() * h + t * (34 + r() * 40) * depth, h);
      disc2(c, x, y, depth * 2.6, "#ffffff");
    }
    // A sleigh crossing the sky.
    const x = wrap(t * 70 + hour * 260, w + 700) - 300;
    const y = h * 0.13 + Math.sin(t * 1.1) * 14;
    const s = unit + 0.35;
    c.fillStyle = INK;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.ellipse(x + (70 + i * 42) * s, y - 8 * s + Math.sin(t * 6 + i) * 3, 15 * s, 7 * s, -0.2, 0, TAU);
      c.fill();
      c.fillRect(x + (78 + i * 42) * s, y - 24 * s, 4 * s, 14 * s);
    }
    c.beginPath();
    c.roundRect(x - 26 * s, y - 14 * s, 56 * s, 22 * s, 9 * s);
    c.fill();
    disc2(c, x - 4 * s, y - 22 * s, 11 * s, "#e4361f");
    disc2(c, x + 162 * s, y - 14 * s, 4 * s, "#e4361f");
  } else if (stop === "abyss") {
    c.strokeStyle = "#0f6a5a";
    c.lineWidth = 9 * unit + 3;
    c.lineCap = "round";
    for (let i = 0; i < 16; i++) {
      const x = r() * w;
      const tall = h * (0.08 + r() * 0.2);
      c.beginPath();
      c.moveTo(x, h);
      c.bezierCurveTo(x + Math.sin(t + i) * 30, h - tall * 0.35, x - Math.sin(t + i) * 30, h - tall * 0.7, x + Math.sin(t * 0.8 + i) * 34, h - tall);
      c.stroke();
    }
    for (let i = 0; i < 60; i++) {
      c.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.9 + i));
      disc2(c, wrap(r() * w + Math.sin(t * 0.4 + i) * 40, w), wrap(r() * h - t * 9, h), 1.5 + r() * 2.5, i % 2 ? "#7ef0c8" : "#59c7ee");
    }
    c.globalAlpha = 1;
    // An angler the size of a house drifts past.
    const x = wrap(t * 22 + hour * 300, w + 600) - 300;
    const y = h * 0.3 + Math.sin(t * 0.5) * 30;
    const s = unit * 1.3 + 0.3;
    c.fillStyle = "#03141b";
    c.beginPath();
    c.ellipse(x, y, 100 * s, 62 * s, 0, 0, TAU);
    c.moveTo(x - 88 * s, y);
    c.lineTo(x - 160 * s, y - 46 * s);
    c.lineTo(x - 160 * s, y + 46 * s);
    c.fill();
    c.strokeStyle = "#03141b";
    c.lineWidth = 6 * s;
    c.beginPath();
    c.moveTo(x + 40 * s, y - 56 * s);
    c.quadraticCurveTo(x + 110 * s, y - 130 * s, x + 140 * s, y - 60 * s);
    c.stroke();
    disc2(c, x + 140 * s, y - 56 * s, 11 * s, "#ffe27a");
    disc2(c, x + 50 * s, y - 14 * s, 13 * s, "#ffe27a");
    disc2(c, x + 54 * s, y - 14 * s, 5 * s, INK);
  } else if (stop === "hanabi") {
    // Test shots going up over the river.
    for (let i = 0; i < 4; i++) {
      const life = t / 3.2 + i / 4;
      const q = seeded(Math.floor(life) * 17 + i * 5 + hour);
      const k = life % 1;
      const x = w * (i % 2 ? 0.62 + q() * 0.34 : 0.04 + q() * 0.34);
      const top = h * (0.12 + q() * 0.3);
      const colour = ["#ff6a3d", "#ffd23f", "#7ee8f5", "#ff9ac0"][Math.floor(q() * 4)]!;
      if (k < 0.3) {
        disc2(c, x, h * 0.8 - (h * 0.8 - top) * (k / 0.3), 4, colour);
        continue;
      }
      const open = (k - 0.3) / 0.7;
      c.globalAlpha = 1 - open;
      const reach = (60 + 130 * unit) * Math.sqrt(open);
      for (let n = 0; n < 22; n++) {
        const a = (n / 22) * TAU;
        disc2(c, x + Math.cos(a) * reach, top + Math.sin(a) * reach + open * open * 40, 4.5 * (1 - open) + 1, colour);
        disc2(c, x + Math.cos(a) * reach * 0.55, top + Math.sin(a) * reach * 0.55, 3 * (1 - open) + 0.5, "#fff7d6");
      }
      c.globalAlpha = 1;
    }
  } else if (stop === "sky") {
    for (let i = 0; i < 4; i++) {
      const x = wrap(r() * w + t * (8 + i * 5), w + 320) - 160;
      cloud(c, x, h * (0.16 + r() * 0.5), (18 + r() * 30) * unit + 6, "#ffffff", "rgba(90,140,200,0.35)");
    }
    // Kites on long strings, and the windmill sails going round.
    for (let i = 0; i < 4; i++) {
      const x = w * (i % 2 ? 0.74 + r() * 0.2 : 0.06 + r() * 0.2) + Math.sin(t * 0.8 + i * 2) * 26;
      const y = h * (0.12 + r() * 0.34) + Math.sin(t * 1.3 + i) * 16;
      const s = 26 * unit + 12;
      c.strokeStyle = INK;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(x, y + s * 1.3);
      c.quadraticCurveTo(x + 40, y + h * 0.3, w / 2 + (x - w / 2) * 0.7, h);
      c.stroke();
      c.fillStyle = ["#e8552f", "#ffd23f", "#e8457a", "#fdf6e6"][i]!;
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(x, y - s);
      c.lineTo(x + s * 0.8, y);
      c.lineTo(x, y + s * 1.3);
      c.lineTo(x - s * 0.8, y);
      c.closePath();
      c.fill();
      c.stroke();
    }
    for (const x of [0.1, 0.9]) pinwheel(c, w * (x + (hour % 3) * 0.02), h * 0.74, 44 * unit + 18, t * 1.6, "#e8552f");
  } else {
    for (let i = 0; i < 80; i++) {
      const x = wrap(r() * w - t * (16 + r() * 30), w);
      const y = wrap(r() * h + t * (18 + r() * 34), h);
      c.fillStyle = i % 5 ? "#b9b29c" : "#e4702a";
      c.fillRect(x, y, 4, 4);
    }
    // Lightning, now and then.
    const beat = Math.floor(t / 3.7);
    if (t / 3.7 - beat < 0.06) {
      const q = seeded(beat * 31 + hour);
      let x = q() * w;
      c.strokeStyle = "#f4ffb0";
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(x, 0);
      for (let y = 0; y < h * 0.6; y += h * 0.09) c.lineTo((x += (q() - 0.5) * 90), y);
      c.stroke();
    }
    // Clock hands racing round in the sky.
    const cx = w * (hour % 2 ? 0.1 : 0.9);
    const cy = h * 0.55;
    disc2(c, cx, cy, 52 * unit + 14, "#e8dfa8");
    c.strokeStyle = INK;
    c.lineWidth = 5;
    for (const [speed, size] of [[3, 40], [0.4, 26]] as const) {
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(cx + Math.cos(t * speed) * (size * unit + 10), cy + Math.sin(t * speed) * (size * unit + 10));
      c.stroke();
    }
  }
}

const NEW: StopId[] = ["inferno", "frost", "abyss", "doom", "hanabi", "sky"];

/** The part that does not move. */
function still(c: C, stop: StopId, hour: number, w: number, h: number, r: () => number) {
  sky(c, w, h, SKIES[stop][hour]!);
  const unit = Math.min(w, h) / 900;
  if (NEW.includes(stop)) stillNew(c, stop, hour, w, h, unit, r);
  else if (stop === "rooftop") {
    for (let i = 0; i < 6; i++) cloud(c, r() * w, h * (0.06 + r() * 0.3), (26 + r() * 46) * unit, "#fdfbf4", "rgba(120,150,190,0.45)");
    const town = hour > 3 ? "#3d3a66" : "#8fa9bd";
    for (let x = -20; x < w; x += 46 + r() * 60) {
      const bw = 44 + r() * 60;
      const bh = h * (0.08 + r() * 0.17);
      c.fillStyle = town;
      c.fillRect(x, h * 0.86 - bh, bw, bh + h);
      if (hour > 2) windows(c, x, h * 0.86 - bh, bw, bh, "#ffe28a", r);
    }
    // The clock tower moves along the skyline from level to level.
    const tx = w * (0.08 + hour * 0.16);
    c.fillStyle = hour > 3 ? "#56507e" : "#d9775a";
    c.fillRect(tx, h * 0.5, 74 * unit, h);
    c.fillStyle = "#fdf6e6";
    c.beginPath();
    c.arc(tx + 37 * unit, h * 0.56, 24 * unit, 0, TAU);
    c.fill();
    c.fillStyle = INK;
    c.fillRect(tx + 36 * unit, h * 0.56 - 18 * unit, 3, 19 * unit);
    c.strokeStyle = hour > 3 ? "#1f2130" : "#59636b";
    c.lineWidth = 3;
    for (let x = 0; x < w; x += 26) {
      c.beginPath();
      c.moveTo(x, h * 0.86);
      c.lineTo(x + 40, h);
      c.moveTo(x + 40, h * 0.86);
      c.lineTo(x, h);
      c.stroke();
    }
    c.fillStyle = INK;
    c.fillRect(0, h * 0.855, w, 7);
  } else if (stop === "arcade") {
    for (const [base, color] of [[0.55, "#1c2142"], [0.72, "#12152c"]] as const) {
      for (let x = -30; x < w; ) {
        const bw = (90 + r() * 120) * unit + 30;
        const top = h * (base - r() * 0.3);
        c.fillStyle = color;
        c.fillRect(x, top, bw - 6, h - top);
        windows(c, x, top, bw - 6, h - top, ["#ffd45a", "#43e0d0", "#e8457a"][hour % 3]!, r);
        x += bw;
      }
    }
    const words = ["RAMEN", "GAME", "TOKEN", "KARAOKE", "24H", "PRIZE", "BOOKS", "PUDDING"];
    for (let i = 0; i < 5; i++) {
      const word = words[(i + hour * 2) % words.length]!;
      const x = i % 2 ? w * (0.02 + r() * 0.12) : w * (0.8 + r() * 0.1);
      const y = h * (0.16 + i * 0.13);
      const color = ["#e8457a", "#43e0d0", "#ffd45a"][i % 3]!;
      c.font = `900 ${Math.round(30 * unit + 8)}px "Arial Black", sans-serif`;
      const wide = c.measureText(word).width + 24;
      c.fillStyle = "#0b0d1c";
      c.fillRect(x, y, wide, 50 * unit + 8);
      c.strokeStyle = color;
      c.lineWidth = 4;
      c.strokeRect(x, y, wide, 50 * unit + 8);
      c.fillStyle = color;
      c.textBaseline = "middle";
      c.fillText(word, x + 12, y + 25 * unit + 5);
    }
    c.fillStyle = "#2a2f52";
    c.fillRect(0, h * 0.9, w, h);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = ["rgba(232,69,122,0.5)", "rgba(67,224,208,0.5)"][i % 2]!;
      c.fillRect(r() * w, h * (0.91 + r() * 0.08), 30 + r() * 80, 4);
    }
  } else if (stop === "festival") {
    c.fillStyle = "#fbeec0";
    c.beginPath();
    c.arc(w * (0.12 + hour * 0.15), h * (0.3 - hour * 0.035), 52 * unit, 0, TAU);
    c.fill();
    ridge(c, w, h, h * 0.66, h * 0.16, "#4a3a6a", r, true);
    ridge(c, w, h, h * 0.78, h * 0.1, "#2e2a50", r, true);
    const gate = (x: number, y: number, s: number) => {
      c.fillStyle = "#e4361f";
      c.fillRect(x - 60 * s, y, 12 * s, 130 * s);
      c.fillRect(x + 48 * s, y, 12 * s, 130 * s);
      c.fillRect(x - 70 * s, y + 24 * s, 140 * s, 10 * s);
      c.fillStyle = "#20162c";
      c.fillRect(x - 84 * s, y - 14 * s, 168 * s, 15 * s);
    };
    gate(w * (hour % 2 ? 0.87 : 0.11), h * 0.68, unit * 1.2);
    for (let i = 0; i < 3; i++) gate(w * (hour % 2 ? 0.1 + i * 0.05 : 0.9 - i * 0.05), h * (0.8 + i * 0.02), unit * (0.45 - i * 0.08));
    for (const [y, sag] of [[0.06, 0.09], [0.14, 0.07]] as const) {
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, h * y);
      c.quadraticCurveTo(w / 2, h * (y + sag * 2), w, h * y);
      c.stroke();
      for (let i = 1; i < 14; i++) {
        const t = i / 14;
        const px = w * t;
        const py = h * (y + sag * 4 * t * (1 - t)) + 12;
        c.fillStyle = ["#ff7a3d", "#ffd97a", "#ff5a6a"][(i + hour) % 3]!;
        c.beginPath();
        c.ellipse(px, py, 11 * unit + 3, 14 * unit + 4, 0, 0, TAU);
        c.fill();
        c.lineWidth = 2;
        c.stroke();
      }
    }
  } else if (stop === "reef") {
    c.fillStyle = "rgba(220,255,250,0.14)";
    for (let i = 0; i < 6; i++) {
      const x = r() * w;
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + 50 + r() * 70, 0);
      c.lineTo(x - 80 + r() * 60, h);
      c.lineTo(x - 210, h);
      c.fill();
    }
    ridge(c, w, h, h * 0.86, h * 0.1, "rgba(14,48,78,0.6)", r, true);
    ridge(c, w, h, h * 0.93, h * 0.07, "#14405e", r, true);
    for (let i = 0; i < 22; i++) {
      const x = i % 2 ? r() * w * 0.22 : w * (0.78 + r() * 0.22);
      const tall = h * (0.06 + r() * 0.18);
      c.strokeStyle = ["#2f8f6a", "#ff7f7f", "#3fae86", "#ffb03a"][(i + hour) % 4]!;
      c.lineWidth = 9 * unit + 3;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(x, h);
      c.bezierCurveTo(x - 30, h - tall * 0.35, x + 30, h - tall * 0.65, x + (r() - 0.5) * 30, h - tall);
      c.stroke();
    }
    // Tank frames: you are looking in from the corridor.
    c.fillStyle = "#0a1f33";
    c.fillRect(0, 0, w, 18);
    for (const x of [0, w - 18]) c.fillRect(x, 0, 18, h);
  } else if (stop === "onsen") {
    const peak = (x: number, top: number, half: number, color: string) => {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(x - half, h);
      c.lineTo(x, top);
      c.lineTo(x + half, h);
      c.fill();
      c.fillStyle = "#fdfdfd";
      const cap = (h - top) * 0.22;
      const spread = (half * cap) / (h - top);
      c.beginPath();
      c.moveTo(x - spread, top + cap);
      c.lineTo(x, top);
      c.lineTo(x + spread, top + cap);
      c.lineTo(x + spread * 0.4, top + cap * 0.72);
      c.lineTo(x, top + cap * 1.12);
      c.lineTo(x - spread * 0.45, top + cap * 0.74);
      c.fill();
    };
    peak(w * (0.2 + hour * 0.1), h * 0.2, w * 0.36, "#8ba3bd");
    peak(w * (0.85 - hour * 0.07), h * 0.34, w * 0.3, "#6f89a6");
    ridge(c, w, h, h * 0.8, h * 0.08, "#dfeaf2", r, true);
    for (let i = 0; i < 26; i++) {
      const x = i % 2 ? r() * w * 0.24 : w * (0.76 + r() * 0.24);
      const y = h * (0.78 + r() * 0.2);
      const s = (20 + r() * 30) * unit + 6;
      for (let k = 0; k < 3; k++) {
        c.fillStyle = k === 2 ? "#f4f8fb" : "#3f6e63";
        c.beginPath();
        c.moveTo(x - s * (1 - k * 0.22), y - k * s * 0.6);
        c.lineTo(x, y - s * 1.2 - k * s * 0.55);
        c.lineTo(x + s * (1 - k * 0.22), y - k * s * 0.6);
        c.fill();
      }
    }
    // The bathhouse.
    const bx = w * (hour % 2 ? 0.06 : 0.82);
    c.fillStyle = "#8a5a44";
    c.fillRect(bx, h * 0.76, 130 * unit, h);
    c.fillStyle = "#3a2c36";
    c.beginPath();
    c.moveTo(bx - 24 * unit, h * 0.765);
    c.lineTo(bx + 65 * unit, h * 0.7);
    c.lineTo(bx + 154 * unit, h * 0.765);
    c.fill();
    c.fillStyle = "#ffd97a";
    for (let i = 0; i < 3; i++) c.fillRect(bx + (14 + i * 38) * unit, h * 0.8, 24 * unit, 30 * unit);
  } else {
    for (let i = 0; i < 260; i++) {
      c.fillStyle = ["#ffffff", "#9fd8ff", "#ffd9a0"][i % 3]!;
      const s = r() < 0.06 ? 4 : 1.6;
      c.fillRect(r() * w, r() * h, s, s);
    }
    const px = w * (hour % 2 ? 0.86 : 0.13);
    const py = h * (0.2 + (hour % 3) * 0.08);
    const pr = (70 + hour * 8) * unit;
    c.fillStyle = ["#e07a5a", "#59b8c8", "#d8a84a", "#7d93c8", "#6fc49a", "#c8d0e8"][hour]!;
    c.beginPath();
    c.arc(px, py, pr, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(10,10,40,0.3)";
    c.beginPath();
    c.arc(px, py, pr, -0.5, 2.3);
    c.fill();
    c.strokeStyle = "#f3e6cc";
    c.lineWidth = 7 * unit + 2;
    c.beginPath();
    c.ellipse(px, py, pr * 1.8, pr * 0.42, -0.35, 0, TAU);
    c.stroke();
    // Pieces of the town, pulled loose.
    for (let i = 0; i < 6; i++) {
      const x = i % 2 ? r() * w * 0.2 : w * (0.8 + r() * 0.2);
      const y = h * (0.35 + r() * 0.55);
      const s = (30 + r() * 46) * unit + 10;
      c.fillStyle = "#3a3f62";
      c.beginPath();
      c.moveTo(x - s, y);
      c.lineTo(x + s, y);
      c.lineTo(x + s * 0.2, y + s);
      c.fill();
      c.fillStyle = "#8b6f7a";
      c.fillRect(x - s * 0.4, y - s * 0.6, s * 0.7, s * 0.6);
      c.fillStyle = "#c4483a";
      c.beginPath();
      c.moveTo(x - s * 0.55, y - s * 0.6);
      c.lineTo(x - s * 0.05, y - s);
      c.lineTo(x + s * 0.45, y - s * 0.6);
      c.fill();
    }
  }
}

/** What drifts, falls, swims or bursts. t is in seconds. */
function moving(c: C, stop: StopId, hour: number, w: number, h: number, t: number, r: () => number) {
  const unit = Math.min(w, h) / 900;
  const wrap = (v: number, max: number) => ((v % max) + max) % max;
  if (NEW.includes(stop)) movingNew(c, stop, hour, w, h, t, unit, r);
  else if (stop === "rooftop") {
    // Petals, and a paper plane making the rounds.
    c.fillStyle = "#f6a9b8";
    for (let i = 0; i < 34; i++) {
      const x = wrap(r() * w + t * (24 + r() * 30), w);
      const y = wrap(r() * h + t * (30 + r() * 26), h);
      c.beginPath();
      c.ellipse(x, y, 7 * unit + 2, 4 * unit + 1, t * 2 + i, 0, TAU);
      c.fill();
    }
    const px = wrap(t * 60 + hour * 200, w + 200) - 100;
    const py = h * 0.18 + Math.sin(t * 1.3) * 30;
    c.fillStyle = "#fdfbf4";
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(px + 34, py);
    c.lineTo(px - 20, py - 14);
    c.lineTo(px - 6, py);
    c.lineTo(px - 20, py + 9);
    c.closePath();
    c.fill();
    c.stroke();
    pinwheel(c, w * 0.93, h * 0.74, 46 * unit + 10, t * 2.4, "#d9593f");
  } else if (stop === "arcade") {
    c.strokeStyle = "rgba(180,220,255,0.4)";
    c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i < 90; i++) {
      const x = wrap(r() * w - t * 120, w);
      const y = wrap(r() * h + t * (520 + r() * 260), h);
      c.moveTo(x, y);
      c.lineTo(x - 5, y + 22);
    }
    c.stroke();
  } else if (stop === "festival") {
    for (let i = 0; i < 5; i++) {
      const cycle = t / 2.6 + i * 0.37 + r();
      const k = cycle % 1;
      const seed = seeded(Math.floor(cycle) * 97 + i * 13 + hour);
      const x = seed() < 0.5 ? w * (0.04 + seed() * 0.22) : w * (0.74 + seed() * 0.22);
      const y = h * (0.12 + seed() * 0.34);
      const color = ["#ff7ac0", "#7ee8f5", "#ffe45a", "#9cf56a", "#ff9a2b"][Math.floor(seed() * 5)]!;
      const spread = (1 - (1 - k) * (1 - k)) * (90 * unit + 40);
      c.fillStyle = color;
      for (let j = 0; j < 22; j++) {
        const a = (j / 22) * TAU;
        const d = j % 2 ? spread : spread * 0.62;
        c.beginPath();
        c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d + k * k * 40, (1 - k) * 6, 0, TAU);
        c.fill();
      }
    }
  } else if (stop === "reef") {
    for (let i = 0; i < 16; i++) {
      const dir = i % 2 ? 1 : -1;
      const x = wrap(r() * w + dir * t * (26 + r() * 40), w + 160) - 80;
      const y = h * (0.1 + r() * 0.75) + Math.sin(t + i) * 8;
      const s = (12 + r() * 22) * unit + 5;
      c.fillStyle = ["#ffb03a", "#ff7f7f", "#fdf6e6", "#7ee8c8"][(i + hour) % 4]!;
      c.beginPath();
      c.ellipse(x, y, s * 1.5, s * 0.75, 0, 0, TAU);
      c.moveTo(x - dir * s * 1.2, y);
      c.lineTo(x - dir * s * 2.3, y - s * 0.75);
      c.lineTo(x - dir * s * 2.3, y + s * 0.75);
      c.fill();
      c.fillStyle = INK;
      c.beginPath();
      c.arc(x + dir * s * 0.75, y - s * 0.15, s * 0.14, 0, TAU);
      c.fill();
    }
    c.strokeStyle = "rgba(230,255,255,0.7)";
    c.lineWidth = 2;
    for (let i = 0; i < 40; i++) {
      const x = r() * w + Math.sin(t * 1.5 + i) * 7;
      const y = h - wrap(r() * h + t * (30 + r() * 40), h);
      c.beginPath();
      c.arc(x, y, 2 + r() * 7, 0, TAU);
      c.stroke();
    }
  } else if (stop === "onsen") {
    c.fillStyle = "#ffffff";
    for (let i = 0; i < 120; i++) {
      const x = wrap(r() * w + Math.sin(t * 0.7 + i) * 26, w);
      const y = wrap(r() * h + t * (22 + r() * 40), h);
      c.beginPath();
      c.arc(x, y, 1.5 + r() * 3.5, 0, TAU);
      c.fill();
    }
    const bx = w * (hour % 2 ? 0.06 : 0.82) + 65 * unit;
    for (let i = 0; i < 4; i++) {
      const k = (t / 4 + i / 4) % 1;
      c.globalAlpha = 0.7 * (1 - k);
      cloud(c, bx + Math.sin(k * 5) * 20, h * 0.7 - k * h * 0.2, (10 + k * 26) * unit + 3, "#ffffff", "#d5dfe8");
    }
    c.globalAlpha = 1;
  } else {
    for (let i = 0; i < 30; i++) {
      c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.7);
      const x = r() * w;
      const y = r() * h;
      c.fillStyle = "#ffffff";
      c.fillRect(x - 6, y - 1, 12, 2);
      c.fillRect(x - 1, y - 6, 2, 12);
    }
    c.globalAlpha = 1;
    const k = (t / 5 + hour * 0.2) % 1;
    c.strokeStyle = "#ffd9a0";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(w * (1.1 - k * 1.3), h * (k * 0.5 - 0.05));
    c.lineTo(w * (1.1 - k * 1.3) + 90, h * (k * 0.5 - 0.05) - 34);
    c.stroke();
    pinwheel(c, w * (hour % 2 ? 0.1 : 0.9), h * 0.8, 70 * unit + 14, t * 3, "#59e3ff");
  }
}

/** Keeps the still part cached and redraws only what moves. */
export class Painter {
  private base = document.createElement("canvas");
  private key = "";

  draw(canvas: HTMLCanvasElement, stop: StopId, seed: number, seconds: number) {
    const w = Math.max(2, canvas.clientWidth);
    const h = Math.max(2, canvas.clientHeight);
    const hour = seed % 6;
    const key = `${stop}:${seed}:${w}x${h}`;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (key !== this.key) {
      this.key = key;
      this.base.width = w;
      this.base.height = h;
      still(this.base.getContext("2d")!, stop, hour, w, h, seeded(seed + 11));
    }
    const c = canvas.getContext("2d")!;
    c.drawImage(this.base, 0, 0);
    moving(c, stop, hour, w, h, seconds, seeded(seed + 29));
  }
}
