// Hand-painted surfaces in flat colour, drawn at load time; no image files.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import type { StopId } from "./level.ts";
import { INK, THEMES } from "./theme.ts";

export function canvasTexture(width: number, height: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d")!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

export function seeded(seed: number) {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

const TAU = Math.PI * 2;

/** The top of the board, 1024 square over the whole circle. */
export function topTexture(stop: StopId, seed: number) {
  const t = THEMES[stop];
  const r = seeded(seed);
  return canvasTexture(1024, 1024, (c) => {
    c.fillStyle = t.top;
    c.fillRect(0, 0, 1024, 1024);
    c.fillStyle = c.strokeStyle = t.mark;
    c.lineWidth = 4;
    const line = (ax: number, ay: number, bx: number, by: number) => {
      c.beginPath();
      c.moveTo(ax, ay);
      c.lineTo(bx, by);
      c.stroke();
    };
    const circle = (x: number, y: number, radius: number, fill = false) => {
      c.beginPath();
      c.arc(x, y, radius, 0, TAU);
      if (fill) c.fill();
      else c.stroke();
    };
    if (stop === "rooftop") {
      // Concrete slabs and the painted court of a school roof.
      for (let i = 0; i <= 1024; i += 128) {
        line(i, 0, i, 1024);
        line(0, i, 1024, i);
      }
      for (let i = 0; i < 26; i++) c.fillRect(Math.floor(r() * 8) * 128 + 4, Math.floor(r() * 8) * 128 + 4, 120, 120);
      c.strokeStyle = "rgba(253,246,230,0.8)";
      c.lineWidth = 9;
      circle(512, 512, 170);
      circle(512, 512, 380);
      line(132, 512, 892, 512);
    } else if (stop === "arcade") {
      // Wet paving and neon reflections.
      for (let y = 0; y < 1024; y += 64)
        for (let x = (y / 64) % 2 ? -64 : 0; x < 1024; x += 128) if (r() < 0.45) c.fillRect(x + 3, y + 3, 122, 58);
      for (let i = 0; i < 26; i++) {
        c.fillStyle = ["rgba(67,224,208,0.4)", "rgba(232,69,122,0.4)", "rgba(255,212,90,0.35)"][i % 3]!;
        const x = r() * 1024;
        const y = r() * 1024;
        for (let k = 0; k < 4; k++) c.fillRect(x + k * 3, y + k * 16, 70 - k * 14, 6);
      }
    } else if (stop === "festival") {
      // Wave scales, as on festival cloth.
      c.strokeStyle = t.mark;
      c.lineWidth = 6;
      for (let y = 0, row = 0; y < 1100; y += 44, row++)
        for (let x = row % 2 ? 44 : 0; x < 1100; x += 88)
          for (const radius of [44, 30, 16]) {
            c.beginPath();
            c.arc(x, y, radius, Math.PI, TAU);
            c.stroke();
          }
      c.fillStyle = "rgba(255,217,122,0.85)";
      for (let i = 0; i < 40; i++) circle(r() * 1024, r() * 1024, 3 + r() * 6, true);
    } else if (stop === "reef") {
      // Round mosaic tiles and caustic light.
      for (let y = 0, row = 0; y < 1060; y += 52, row++)
        for (let x = row % 2 ? 30 : 0; x < 1060; x += 60) circle(x, y, 22 + r() * 6, true);
      c.strokeStyle = "rgba(255,255,255,0.3)";
      c.lineWidth = 7;
      c.lineCap = "round";
      for (let i = 0; i < 60; i++) {
        const x = r() * 1024;
        const y = r() * 1024;
        c.beginPath();
        c.moveTo(x, y);
        c.bezierCurveTo(x + 30, y - 30, x + 50, y + 30, x + 90, y + r() * 20);
        c.stroke();
      }
    } else if (stop === "onsen") {
      // Snow drifts and stepping stones.
      for (let i = 0; i < 70; i++) {
        c.beginPath();
        c.ellipse(r() * 1024, r() * 1024, 30 + r() * 90, 14 + r() * 30, r() - 0.5, 0, TAU);
        c.fill();
      }
      c.fillStyle = "#9fb0ba";
      for (let i = 0; i < 30; i++) circle(r() * 1024, r() * 1024, 8 + r() * 16, true);
    } else if (stop === "inferno") {
      // Cracked red rock with the fire showing through.
      for (let i = 0; i < 60; i++) {
        const x = r() * 1024;
        const y = r() * 1024;
        c.beginPath();
        for (let k = 0; k < 6; k++) c.lineTo(x + Math.cos(k * 1.05) * (30 + r() * 46), y + Math.sin(k * 1.05) * (30 + r() * 46));
        c.fill();
      }
      c.lineJoin = c.lineCap = "round";
      for (const [color, wide] of [["#3a0d12", 20], ["#ff6a1f", 10], ["#ffd23f", 3]] as const) {
        const q = seeded(seed + 5);
        c.strokeStyle = color;
        c.lineWidth = wide;
        for (let i = 0; i < 16; i++) {
          let x = q() * 1024;
          let y = q() * 1024;
          c.beginPath();
          c.moveTo(x, y);
          for (let k = 0; k < 5; k++) c.lineTo((x += (q() - 0.5) * 150), (y += (q() - 0.5) * 150));
          c.stroke();
        }
      }
    } else if (stop === "frost") {
      // Fresh snow, footprints and dropped candy.
      for (let i = 0; i < 60; i++) {
        c.beginPath();
        c.ellipse(r() * 1024, r() * 1024, 30 + r() * 80, 16 + r() * 30, r() - 0.5, 0, TAU);
        c.fill();
      }
      c.fillStyle = "#9dbccf";
      for (let i = 0; i < 12; i++) {
        let x = r() * 1024;
        let y = r() * 1024;
        const a = r() * TAU;
        for (let k = 0; k < 7; k++) circle((x += Math.cos(a) * 34), (y += Math.sin(a) * 34 + (k % 2 ? 9 : -9)), 8, true);
      }
      for (let i = 0; i < 70; i++) {
        c.fillStyle = i % 2 ? "#e4361f" : "#2f7a52";
        c.fillRect(r() * 1024, r() * 1024, 7, 7);
      }
    } else if (stop === "abyss") {
      // Black water, ripple rings and things that glow.
      c.lineWidth = 5;
      for (let i = 0; i < 26; i++) {
        const x = r() * 1024;
        const y = r() * 1024;
        for (let k = 1; k < 4; k++) circle(x, y, k * (12 + (i % 4) * 5));
      }
      for (let i = 0; i < 130; i++) {
        c.fillStyle = ["#7ef0c8", "#59c7ee", "#d8fff0"][i % 3]!;
        circle(r() * 1024, r() * 1024, 2 + r() * 4, true);
      }
    } else if (stop === "doom") {
      // Broken paving and the face of the town clock.
      c.lineWidth = 12;
      circle(512, 512, 400);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        line(512 + Math.cos(a) * 330, 512 + Math.sin(a) * 330, 512 + Math.cos(a) * 390, 512 + Math.sin(a) * 390);
      }
      line(512, 512, 512, 190);
      line(512, 512, 450, 240);
      c.strokeStyle = "#211f1c";
      c.lineWidth = 5;
      for (let i = 0; i < 40; i++) {
        let x = r() * 1024;
        let y = r() * 1024;
        c.beginPath();
        c.moveTo(x, y);
        for (let k = 0; k < 4; k++) c.lineTo((x += (r() - 0.5) * 90), (y += r() * 60));
        c.stroke();
      }
    } else if (stop === "hanabi") {
      // Straw mats, and scraps of coloured paper left from the work.
      c.lineWidth = 9;
      for (let y = 0, row = 0; y < 1024; y += 128, row++)
        for (let x = row % 2 ? -128 : 0; x < 1024; x += 256) c.strokeRect(x, y, 256, 128);
      c.lineWidth = 2;
      for (let y = 10; y < 1024; y += 14) line(0, y, 1024, y);
      for (let i = 0; i < 110; i++) {
        c.fillStyle = ["#e4361f", "#3b4a86", "#fdf6e6", "#e8457a"][i % 4]!;
        c.fillRect(r() * 1024, r() * 1024, 8 + r() * 9, 5);
      }
    } else if (stop === "sky") {
      // Painted deck: cloud puffs and curls of wind.
      for (let i = 0; i < 22; i++) {
        const x = r() * 1024;
        const y = r() * 1024;
        for (const [dx, dy, rad] of [[0, 0, 34], [34, 8, 24], [-32, 10, 22]] as const) circle(x + dx, y + dy, rad, true);
      }
      c.strokeStyle = "rgba(255,255,255,0.8)";
      c.lineWidth = 7;
      c.lineCap = "round";
      for (let i = 0; i < 40; i++) {
        const x = r() * 1024;
        const y = r() * 1024;
        c.beginPath();
        c.moveTo(x - 60, y);
        c.lineTo(x, y);
        c.arc(x, y - 16, 16, Math.PI / 2, -Math.PI * 0.8, true);
        c.stroke();
      }
    } else {
      // Star chart and psychic circuitry.
      for (let radius = 90; radius < 520; radius += 86) circle(512, 512, radius);
      for (let i = 0; i < 16; i++) line(512, 512, 512 + Math.cos((i / 16) * TAU) * 520, 512 + Math.sin((i / 16) * TAU) * 520);
      c.fillStyle = "#cfe8ff";
      for (let i = 0; i < 240; i++) c.fillRect(r() * 1024, r() * 1024, 3, 3);
      c.strokeStyle = "rgba(89,227,255,0.55)";
      for (let i = 0; i < 22; i++) {
        const x = r() * 1024;
        const y = r() * 1024;
        line(x, y, x + 40, y);
        line(x + 40, y, x + 66, y + 26);
        circle(x + 72, y + 32, 8);
      }
    }
    emblem(c, stop);
  });
}

/** One big painted mark in the middle, different in every district. It stays
 * faint: walls and hazards have to read over it. */
function emblem(c: CanvasRenderingContext2D, stop: StopId) {
  c.save();
  c.translate(512, 512);
  c.lineCap = c.lineJoin = "round";
  c.lineWidth = 26;
  const paint = (color: string, alpha: number) => {
    c.fillStyle = c.strokeStyle = color;
    c.globalAlpha = alpha;
  };
  const dot = (x: number, y: number, r: number, fill = true) => {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    if (fill) c.fill();
    else c.stroke();
  };
  const shape = (points: number[], fill = true) => {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i]!, points[i + 1]!);
    c.closePath();
    if (fill) c.fill();
    else c.stroke();
  };
  const star = (tips: number, outer: number, inner: number) =>
    shape(Array.from({ length: tips * 2 }, (_, i) => {
      const a = (i / (tips * 2)) * TAU - Math.PI / 2;
      const d = i % 2 ? inner : outer;
      return [Math.cos(a) * d, Math.sin(a) * d];
    }).flat());

  if (stop === "hanabi") {
    // One great burst.
    paint("#e4361f", 0.3);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      const far = i % 2 ? 200 : 270;
      c.beginPath();
      c.moveTo(Math.cos(a) * 70, Math.sin(a) * 70);
      c.lineTo(Math.cos(a) * far, Math.sin(a) * far);
      c.stroke();
      dot(Math.cos(a) * (far + 34), Math.sin(a) * (far + 34), 15);
    }
  } else if (stop === "sky") {
    // A big kite and its tail.
    paint("#e8552f", 0.3);
    shape([0, -250, 170, -40, 0, 190, -170, -40]);
    paint("#fdf6e6", 0.6);
    shape([0, -250, 170, -40, 0, -40]);
    shape([0, -40, -170, -40, 0, 190]);
    paint("#e8552f", 0.3);
    c.beginPath();
    c.moveTo(0, 190);
    c.bezierCurveTo(90, 250, -90, 280, 30, 350);
    c.stroke();
  } else if (stop === "rooftop") {
    paint("#fdf6e6", 0.55);
    star(5, 150, 66);
  } else if (stop === "arcade") {
    // A giant pixel heart.
    paint("#e8457a", 0.5);
    ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"].forEach((row, y) =>
      [...row].forEach((on, x) => on === "1" && c.fillRect(x * 58 - 203, y * 58 - 174, 52, 52)),
    );
  } else if (stop === "festival") {
    paint("#ffd97a", 0.34);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - Math.PI / 2;
      dot(Math.cos(a) * 150, Math.sin(a) * 150, 100);
    }
    paint("#671c34", 0.9);
    dot(0, 0, 62);
  } else if (stop === "reef") {
    paint("#fff3df", 0.55);
    c.lineWidth = 46;
    c.beginPath();
    for (let t = 0; t <= 1; t += 0.01) c.lineTo(Math.cos(t * 15) * (16 + t * 270), Math.sin(t * 15) * (16 + t * 270));
    c.stroke();
  } else if (stop === "onsen") {
    // The sign of a hot bath.
    paint("#7fa8c4", 0.4);
    c.lineWidth = 38;
    c.beginPath();
    c.ellipse(0, 90, 220, 120, 0, -0.25, Math.PI + 0.25);
    c.stroke();
    for (const x of [-100, 0, 100]) {
      c.beginPath();
      c.moveTo(x, 90);
      c.bezierCurveTo(x - 60, 0, x + 60, -80, x, -190);
      c.stroke();
    }
  } else if (stop === "inferno") {
    // A horned mask.
    paint("#ffb03a", 0.2);
    shape([-190, -250, -60, -130, 60, -130, 190, -250, 170, -40, 210, 60, 90, 210, -90, 210, -210, 60, -170, -40]);
    paint("#2a1216", 0.45);
    shape([-130, -40, -30, 10, -110, 40]);
    shape([130, -40, 30, 10, 110, 40]);
    shape([-110, 100, -55, 150, 0, 105, 55, 150, 110, 100, 60, 185, -60, 185]);
  } else if (stop === "frost") {
    paint("#59a8cc", 0.34);
    for (let i = 0; i < 6; i++) {
      c.save();
      c.rotate((i / 6) * TAU);
      c.fillRect(-13, -300, 26, 300);
      for (const y of [-140, -225]) shape([-70, y - 55, 0, y, 70, y - 55, 70, y - 26, 0, y + 30, -70, y - 26]);
      c.restore();
    }
  } else if (stop === "abyss") {
    // Something large looking up.
    paint("#7ef0c8", 0.14);
    c.beginPath();
    c.moveTo(-320, 0);
    c.quadraticCurveTo(0, -260, 320, 0);
    c.quadraticCurveTo(0, 260, -320, 0);
    c.fill();
    paint("#ffd23f", 0.26);
    dot(0, 0, 118);
    paint("#061a24", 0.6);
    c.beginPath();
    c.ellipse(0, 0, 34, 108, 0, 0, TAU);
    c.fill();
  } else if (stop === "doom") {
    // The clock face has split.
    paint("#c9e03a", 0.24);
    shape([-40, -420, 70, -170, -30, -40, 90, 90, -20, 210, 40, 420, -5, 420, -70, 215, 25, 95, -95, -40, 15, -175, -85, -420]);
  } else {
    paint("#59e3ff", 0.16);
    shape([0, -290, 251, 145, -251, 145], false);
    shape([0, 290, -251, -145, 251, -145], false);
    paint("#ffb14a", 0.35);
    dot(0, 0, 66);
  }
  c.restore();
}

/** Patterns laid over a stretch of floor. */
export function zoneTexture(kind: string) {
  return canvasTexture(128, 128, (c) => {
    const fill = (color: string) => {
      c.fillStyle = color;
      c.fillRect(0, 0, 128, 128);
    };
    c.lineCap = c.lineJoin = "round";
    if (kind === "boost" || kind === "fan") {
      if (kind === "boost") fill("rgba(255,205,60,0.55)");
      c.strokeStyle = kind === "boost" ? "#fff7d6" : "rgba(235,250,255,0.85)";
      c.lineWidth = kind === "boost" ? 16 : 6;
      for (const x of kind === "boost" ? [24, 88] : [20]) {
        c.beginPath();
        if (kind === "boost") {
          c.moveTo(x, 24);
          c.lineTo(x + 28, 64);
          c.lineTo(x, 104);
        } else {
          c.moveTo(x, 36);
          c.lineTo(x + 70, 36);
          c.moveTo(x + 24, 88);
          c.lineTo(x + 100, 88);
        }
        c.stroke();
      }
    } else if (kind === "water") {
      fill("rgba(80,200,255,0.55)");
      c.strokeStyle = "rgba(255,255,255,0.75)";
      c.lineWidth = 6;
      for (const y of [30, 94]) {
        c.beginPath();
        c.moveTo(0, y);
        c.bezierCurveTo(32, y - 18, 32, y + 18, 64, y);
        c.bezierCurveTo(96, y - 18, 96, y + 18, 128, y);
        c.stroke();
      }
    } else if (kind === "magnet") {
      c.fillStyle = "rgba(90,110,190,0.3)";
      c.beginPath();
      c.arc(64, 64, 63, 0, TAU);
      c.fill();
      c.strokeStyle = "rgba(58,74,138,0.55)";
      c.lineWidth = 3;
      c.setLineDash([9, 9]);
      for (const radius of [40, 61]) {
        c.beginPath();
        c.arc(64, 64, radius, 0, TAU);
        c.stroke();
      }
    } else if (kind === "ice") {
      fill("rgba(210,244,255,0.82)");
      c.strokeStyle = "#ffffff";
      c.lineWidth = 7;
      for (const [x, y] of [[20, 70], [70, 40], [84, 110]]) {
        c.beginPath();
        c.moveTo(x!, y!);
        c.lineTo(x! + 26, y! - 26);
        c.stroke();
      }
    } else {
      fill("rgba(120,104,48,0.92)");
      c.fillStyle = "#a59a4c";
      for (const [x, y, radius] of [[30, 30, 18], [90, 60, 24], [40, 100, 14], [106, 112, 10]]) {
        c.beginPath();
        c.arc(x!, y!, radius!, 0, TAU);
        c.fill();
      }
    }
  });
}

export const swirlTexture = (color: string) =>
  canvasTexture(128, 128, (c) => {
    c.fillStyle = INK;
    c.fillRect(0, 0, 128, 128);
    c.strokeStyle = color;
    c.lineWidth = 12;
    c.lineCap = "round";
    for (const turn of [0, Math.PI]) {
      c.beginPath();
      for (let t = 0; t <= 1; t += 0.05) {
        const a = turn + t * 4.2;
        c.lineTo(64 + Math.cos(a) * t * 54, 64 + Math.sin(a) * t * 54);
      }
      c.stroke();
    }
  });

export const stripeTexture = (a = "#f7e9c8", b = "#e4361f") =>
  canvasTexture(128, 128, (c) => {
    c.fillStyle = a;
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = b;
    for (let x = -128; x < 256; x += 48) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + 24, 0);
      c.lineTo(x + 104, 128);
      c.lineTo(x + 80, 128);
      c.fill();
    }
  });

/** Broken plaster: what iron can get through. */
export const crackTexture = () =>
  canvasTexture(128, 64, (c) => {
    c.fillStyle = "#c9925f";
    c.fillRect(0, 0, 128, 64);
    c.strokeStyle = INK;
    c.lineWidth = 6;
    c.lineJoin = "round";
    for (const path of [[20, 0, 34, 24, 22, 36, 40, 64], [34, 24, 58, 30, 66, 52], [96, 0, 82, 20, 98, 38, 88, 64], [82, 20, 62, 8]]) {
      c.beginPath();
      for (let i = 0; i < path.length; i += 2) c.lineTo(path[i]!, path[i + 1]!);
      c.stroke();
    }
  });

/** A paper screen on a wooden lattice. */
export const paperTexture = () =>
  canvasTexture(128, 64, (c) => {
    c.fillStyle = "#fbf4e2";
    c.fillRect(0, 0, 128, 64);
    c.strokeStyle = "#8b5e44";
    c.lineWidth = 7;
    c.strokeRect(0, 0, 128, 64);
    c.lineWidth = 3;
    for (let x = 32; x < 128; x += 32) c.fillRect(x - 2, 0, 4, 64);
    c.fillStyle = "#8b5e44";
    for (let x = 32; x < 128; x += 32) c.fillRect(x - 2, 0, 4, 64);
    c.fillRect(0, 30, 128, 4);
  });
