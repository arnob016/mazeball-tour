// What a level is made of. Positions are board units, y down, centre (0, 0).
import type { BallId } from "./balls.ts";

export type StopId = "rooftop" | "arcade" | "festival" | "reef" | "onsen" | "rift" | "inferno" | "frost" | "abyss" | "doom" | "hanabi" | "sky";
export type Point = { x: number; y: number };
export type Segment = { ax: number; ay: number; bx: number; by: number };

export type WallKind =
  | "solid"
  | "cracked" // iron smashes it
  | "paper" // ghost drifts through
  | "grate" // bean squeezes through
  | "hurdle" // rubber hops it
  | "pit" // a gap: only a bubble floats over
  | "red" // gone once the lantern switch is lit
  | "blue" // appears once the lantern switch is lit
  | "compass" // open only while down points along its arrow
  | "oneway" // lets you through along its arrow
  | "locked"; // opens once you have the key

export type Wall = Segment & {
  kind: WallKind;
  /** Arrow for compass and one-way walls. */
  nx: number;
  ny: number;
  /** The middle of the whole doorway. */
  mx: number;
  my: number;
  /** Cracked walls: the bit set when smashed. */
  bit: number;
};

export type ZoneKind = "boost" | "fan" | "water" | "ice" | "mud" | "magnet";
export type Zone = Point & { kind: ZoneKind; r: number; dx: number; dy: number; period: number; on: number; offset: number };
export type Gloom = Point & { r: number; bx: number; by: number; period: number; offset: number };

/** Lava that wells up and crusts over on a clock. */
export type Lava = Point & { r: number; period: number; on: number; offset: number };
/** Something that throws a shot down one line, over and over. */
export type Shooter = Point & {
  dx: number;
  dy: number;
  /** How far a shot gets before it meets a wall. */
  range: number;
  speed: number;
  period: number;
  offset: number;
  /** Fire kills; a snowball only knocks you along. */
  kind: "fire" | "snow";
  /** Drawn big: the keeper of the floor. */
  guardian: boolean;
};
/** A ray that sweeps round, right through walls. Speed in radians a second. */
export type Beam = Point & { length: number; speed: number; offset: number };

/**
 * A small crate that drops onto a circle's outer wall after a while, to help
 * anyone stuck going round: the ball catches on it and can be carried up. It
 * never shuts a way; there is room to roll past.
 */
export type Crate = Point & {
  /** Unit vector out from the middle; the crate sits square to it. */
  ux: number;
  uy: number;
  /** The tick it is due. It waits for the ball to get out from under. */
  at: number;
  sides: Wall[];
};

export type Level = {
  id: string;
  name: string;
  stop: StopId;
  hint: string;
  seed: number;
  round: boolean;
  /** Floor outline loops; the first is the outer edge, any others are holes. */
  outline: Point[][];
  /** Farthest floor from the centre. */
  reach: number;
  walls: Wall[];
  /** Grid corners where decoration can stand on the walls. */
  posts: Point[];
  start: Point;
  goal: Point;
  wisps: Point[];
  charm: (Point & { ball: BallId | null }) | null;
  shrine: (Point & { ball: BallId }) | null;
  switchAt: Point | null;
  glooms: Gloom[];
  crumbles: Point[];
  bumpers: Point[];
  zones: Zone[];
  lava: Lava[];
  shooters: Shooter[];
  /** Whirlpools: turning works backwards for a while. */
  whirls: Point[];
  beams: Beam[];
  /** Drifts after the ball, through walls. */
  hunter: (Point & { speed: number }) | null;
  /** A blizzard shoving sideways across the screen, one way then the other. */
  gust: { period: number; on: number; force: number } | null;
  /** The lights cut out now and then. Looks only. */
  dark: { period: number; off: number } | null;
  crates: Crate[];
  /** Round bombs that roll as the board turns. A hard knock sets one off. */
  bombs: Point[];
  /** Spiky balloons that drift the other way: up, as the board turns. */
  balloons: Point[];
  /** Opens every locked door on the floor. */
  keyAt: Point | null;
  /** A daily room has several shrines, and the order to visit things in. */
  shrines?: (Point & { ball: BallId })[];
  route?: Point[];
};

export const shrinesOf = (level: Level) => level.shrines ?? (level.shrine ? [level.shrine] : []);

export const CRATE_HALF = 16;
export const BOMB_RADIUS = 13;
export const BALLOON_RADIUS = 15;
/** How far a bomb going off reaches. */
export const BLAST_RADIUS = 74;
export const BUMPER_RADIUS = 14;
export const WALL_RADIUS = 7;
export const CRUMBLE_RADIUS = 36;
export const SHOT_RADIUS = 11;
export const WHIRL_RADIUS = 28;
export const HUNTER_RADIUS = 17;
