// The eight balls. Each one falls and bounces differently, and each (bar Core)
// can do something the others cannot.

export type BallId = "pom" | "goro" | "yurei" | "awa" | "mame" | "pyon" | "kabu" | "mochi";

export type BallType = {
  id: BallId;
  name: string;
  trait: string;
  body: string;
  radius: number;
  weight: number; // share of gravity
  drag: number; // air drag, per second
  bounce: number;
  bounceAt: number; // slower hits than this do not bounce
  kick: number; // speed off a bumper
  wind: number; // how hard a fan shoves
  water: number; // gravity in water; below zero floats up
  mud: number; // drag in mud
  rolls: boolean; // rolls on walls; otherwise it hovers
  grips: boolean; // does not slide on ice
  smashes?: boolean; // cracked walls
  drifts?: boolean; // paper screens
  squeezes?: boolean; // bamboo grates
  floats?: boolean; // over gaps and crumbling floor
  hops?: boolean; // low fences
  tough?: boolean; // blasts, bombs and balloons cannot hurt it
  clings?: boolean; // stays on a wall until pulled nearly straight off
};

export const BALLS: Record<BallId, BallType> = {
  pom: {
    id: "pom", name: "Core", trait: "The standard ball.", body: "#f0602f",
    radius: 16, weight: 1, drag: 0, bounce: 0.22, bounceAt: 110, kick: 430, wind: 1, water: -0.35, mud: 7, rolls: true, grips: false,
  },
  goro: {
    id: "goro", name: "Iron", trait: "Heavy. Breaks cracked walls, ignores wind.", body: "#5d6b82",
    radius: 17, weight: 1.25, drag: 0, bounce: 0.04, bounceAt: 140, kick: 230, wind: 0, water: 0.75, mud: 7, rolls: true, grips: true, smashes: true,
  },
  yurei: {
    id: "yurei", name: "Ghost", trait: "Falls slowly. Passes through screens.", body: "#e9f1ff",
    radius: 16, weight: 0.65, drag: 0.6, bounce: 0.08, bounceAt: 110, kick: 400, wind: 1.2, water: 0.2, mud: 5, rolls: false, grips: false, drifts: true,
  },
  awa: {
    id: "awa", name: "Bubble", trait: "Light. Floats over gaps.", body: "#8fd8f0",
    radius: 19, weight: 0.5, drag: 1.3, bounce: 0.45, bounceAt: 60, kick: 520, wind: 1.8, water: -1, mud: 3, rolls: true, grips: false, floats: true,
  },
  mame: {
    id: "mame", name: "Bead", trait: "Tiny. Fits between bars.", body: "#6cbf4f",
    radius: 9, weight: 1, drag: 0, bounce: 0.3, bounceAt: 90, kick: 520, wind: 1.5, water: -0.35, mud: 9, rolls: true, grips: false, squeezes: true,
  },
  pyon: {
    id: "pyon", name: "Rubber", trait: "Bouncy. Hops low fences.", body: "#f48ab0",
    radius: 16, weight: 1, drag: 0, bounce: 0.72, bounceAt: 45, kick: 660, wind: 1, water: -0.35, mud: 0, rolls: true, grips: false, hops: true,
  },
  kabu: {
    id: "kabu", name: "Helmet", trait: "Armoured. Shoves bombs, pops balloons.", body: "#3b4a86",
    radius: 16, weight: 1.1, drag: 0, bounce: 0.12, bounceAt: 130, kick: 330, wind: 0.5, water: 0.4, mud: 7, rolls: true, grips: false, tough: true,
  },
  mochi: {
    id: "mochi", name: "Mochi", trait: "Sticky. Clings to walls, even overhead.", body: "#1f8f86",
    radius: 15, weight: 1, drag: 0.35, bounce: 0, bounceAt: 110, kick: 380, wind: 0.6, water: -0.2, mud: 5, rolls: true, grips: true, clings: true,
  },
};

export const BALL_IDS = Object.keys(BALLS) as BallId[];
