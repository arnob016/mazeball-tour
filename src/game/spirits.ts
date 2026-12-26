// The spirits to gather. Each district's has its own shape and colour. One
// outline serves the 3D floor and the counter in the corner.
import type { StopId } from "./level.ts";

/** A point in a shape about two units across, y upwards. */
export type Dot = [number, number];

export type Spirit = {
  color: string;
  outline: Dot[];
  /** Flat details painted on the front. */
  marks: { color: string; points: Dot[] }[];
  /** Height of the eyes, and how far each is from the middle. */
  eyes: Dot;
};

const TAU = Math.PI * 2;
/** A closed curve given as a radius for each angle (0 is straight up). */
const round = (radius: (a: number) => number, n = 60): Dot[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU;
    return [Math.sin(a) * radius(a), Math.cos(a) * radius(a)];
  });
const oval = (x: number, y: number, w: number, h: number, n = 24): Dot[] => round(() => 1, n).map(([a, b]) => [x + a * w, y + b * h]);
const box = (x: number, y: number, w: number, h: number): Dot[] => [[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]];
/** The right half, mirrored to the left. */
const mirrored = (right: Dot[]): Dot[] => [...right, ...right.map(([x, y]): Dot => [-x, y]).reverse()];

export const SPIRITS: Record<StopId, Spirit> = {
  // A cherry blossom on the school roof.
  rooftop: {
    color: "#ff8fb3",
    outline: round((a) => 0.62 + 0.45 * Math.abs(Math.sin(a * 2.5)) ** 0.55),
    marks: [{ color: "#ffe27a", points: oval(0, -0.05, 0.42, 0.36) }],
    eyes: [0.17, 0.02],
  },
  // A sparkler's burst.
  hanabi: {
    color: "#ff5a3d",
    outline: round((a) => 0.55 + 0.6 * Math.abs(Math.cos(a * 4)) ** 3, 96),
    marks: [{ color: "#ffe27a", points: oval(0, 0, 0.46, 0.46) }],
    eyes: [0.17, 0.03],
  },
  // A little paper kite.
  sky: {
    color: "#ffd23f",
    outline: mirrored([[0, 1.15], [0.85, 0.15], [0, -1.05]]),
    marks: [{ color: "#e8552f", points: [[0, 1.15], [0.85, 0.15], [0, 0.15]] }, { color: "#e8552f", points: [[0, 0.15], [-0.85, 0.15], [0, -1.05]] }],
    eyes: [0.2, -0.05],
  },
  // A blue furnace flame with horns, easy to tell from the deadly orange ones.
  inferno: {
    color: "#5fd8ff",
    outline: mirrored([[0, 0.55], [0.55, 1.1], [0.55, 0.45], [0.85, -0.05], [0.8, -0.55], [0.45, -0.9], [0, -1]]),
    marks: [{ color: "#e8fbff", points: mirrored([[0, 0.25], [0.45, -0.3], [0.36, -0.68], [0, -0.82]]) }],
    eyes: [0.2, -0.3],
  },
  // A little creature out of an old arcade cabinet.
  arcade: {
    color: "#ffe14a",
    outline: mirrored([
      [0, 0.6], [0.3, 0.6], [0.3, 0.9], [0.6, 0.9], [0.6, 0.6], [0.8, 0.6], [0.8, 0.3], [1.05, 0.3],
      [1.05, -0.5], [0.8, -0.5], [0.8, -0.2], [0.65, -0.2], [0.65, -0.8], [0.25, -0.8], [0.25, -0.5], [0, -0.5],
    ]),
    marks: [],
    eyes: [0.34, 0.12],
  },
  // A wrapped present, still to be delivered.
  frost: {
    color: "#2fa35a",
    outline: mirrored([[0, 0.55], [0.3, 1], [0.65, 0.95], [0.5, 0.6], [0.9, 0.6], [0.9, -0.9], [0, -0.9]]),
    marks: [
      { color: "#e4361f", points: box(0, -0.16, 0.13, 0.72) },
      { color: "#e4361f", points: box(0, -0.45, 0.88, 0.12) },
    ],
    eyes: [0.42, 0.14],
  },
  // A paper lantern.
  festival: {
    color: "#ffc53d",
    outline: mirrored([[0, 1.1], [0.42, 1.1], [0.42, 0.85], [0.8, 0.6], [0.95, 0], [0.8, -0.6], [0.42, -0.85], [0.42, -1.1], [0, -1.1]]),
    marks: [
      { color: "#8a2f36", points: box(0, 0.98, 0.42, 0.12) },
      { color: "#8a2f36", points: box(0, -0.98, 0.42, 0.12) },
      { color: "#e4361f", points: box(0, -0.45, 0.78, 0.08) },
    ],
    eyes: [0.3, 0.1],
  },
  // A starfish from the sea floor.
  abyss: {
    color: "#ff9ec4",
    outline: round((a) => 0.5 + 0.68 * ((1 + Math.cos(a * 5)) / 2) ** 1.4),
    marks: [{ color: "#ffe0ec", points: oval(0, -0.34, 0.14, 0.1) }],
    eyes: [0.2, 0],
  },
  // An aquarium fish.
  reef: {
    color: "#ff8a3d",
    outline: [
      ...round(() => 1, 40).map(([x, y]): Dot => [x * 0.85 + 0.2, y * 0.72]).filter(([x]) => x > -0.45),
      [-0.55, -0.16], [-1.15, -0.62], [-0.98, 0], [-1.15, 0.62], [-0.55, 0.16],
    ],
    marks: [{ color: "#fff3df", points: box(-0.15, 0, 0.12, 0.6) }],
    eyes: [0.24, 0.12],
  },
  // A yuzu bobbing in the hot spring.
  onsen: {
    color: "#ffb81f",
    outline: round((a) => 0.92 + 0.16 * Math.max(0, Math.cos(a)) ** 12),
    marks: [{ color: "#4f9a3a", points: [[0.04, 0.82], [0.34, 1.08], [0.72, 0.98], [0.42, 0.72]] }],
    eyes: [0.28, 0.05],
  },
  // An hourglass, holding on to the last of the time.
  doom: {
    color: "#f2f0e6",
    outline: mirrored([[0, 1.1], [0.8, 1.1], [0.8, 0.85], [0.66, 0.85], [0.6, 0.5], [0.24, 0], [0.6, -0.5], [0.66, -0.85], [0.8, -0.85], [0.8, -1.1], [0, -1.1]]),
    marks: [{ color: "#e4702a", points: [[-0.46, -0.84], [0.46, -0.84], [0.3, -0.5], [0, -0.28], [-0.3, -0.5]] }],
    eyes: [0.2, 0.46],
  },
  // A small saucer, very lost.
  rift: {
    color: "#8df05a",
    outline: mirrored([[0, 0.85], [0.36, 0.74], [0.55, 0.35], [0.95, 0.15], [1.18, -0.15], [0.9, -0.42], [0.42, -0.55], [0, -0.58]]),
    marks: [{ color: "#e8fbff", points: mirrored([[0, 0.68], [0.3, 0.55], [0.38, 0.26], [0, 0.24]]) }],
    eyes: [0.3, -0.12],
  },
};

/** The outline, or a mark, as an SVG path (where y points down). */
export const spiritPath = (points: Dot[]) => `M${points.map(([x, y]) => `${x.toFixed(2)} ${(-y).toFixed(2)}`).join("L")}Z`;
