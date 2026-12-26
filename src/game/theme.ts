import type { StopId } from "./level.ts";

export const INK = "#1f2130";

export type Theme = {
  top: string; // floor colour and its pattern
  mark: string;
  wall: string;
  cap: string; // the coping along the top of the walls
  side: string; // the flank of the floating slab
  trim: string;
  accent: string; // interface colour for this district
};

export const THEMES: Record<StopId, Theme> = {
  rooftop: { top: "#a9c9bd", mark: "#8fb3a8", wall: "#f3e6cc", cap: "#d9775a", side: "#7d6f73", trim: "#fdf6e6", accent: "#d9593f" },
  arcade: { top: "#343a5c", mark: "#424a73", wall: "#59629a", cap: "#43e0d0", side: "#1d2038", trim: "#e8457a", accent: "#e8457a" },
  festival: { top: "#7d2440", mark: "#671c34", wall: "#f0d9a8", cap: "#3a3f66", side: "#4a2a33", trim: "#ffd97a", accent: "#e8552f" },
  reef: { top: "#63c4c0", mark: "#52adb0", wall: "#f2d9b4", cap: "#ff9d8a", side: "#1f6c86", trim: "#fff3df", accent: "#1f8fa3" },
  onsen: { top: "#eef4f7", mark: "#cfdfe9", wall: "#8b5e44", cap: "#f8fbfd", side: "#5c4a44", trim: "#dff3fb", accent: "#3f7fb5" },
  hanabi: { top: "#d9c48f", mark: "#c7af75", wall: "#6e3b30", cap: "#e4361f", side: "#3a2620", trim: "#fff3d0", accent: "#c23a22" },
  sky: { top: "#bfe0f2", mark: "#a6cfe8", wall: "#fdf6e6", cap: "#e8552f", side: "#4f749c", trim: "#ffd97a", accent: "#2f74b5" },
  inferno: { top: "#4c161c", mark: "#360c12", wall: "#4a3338", cap: "#ff7a2f", side: "#2a1216", trim: "#ffb03a", accent: "#d92f1c" },
  frost: { top: "#dfeef5", mark: "#bcd6e6", wall: "#2f7a52", cap: "#fdfdfd", side: "#8a2f36", trim: "#e4361f", accent: "#25774c" },
  abyss: { top: "#123f4a", mark: "#1c5d63", wall: "#2f727a", cap: "#7ef0c8", side: "#061a24", trim: "#4fd6c0", accent: "#107a74" },
  doom: { top: "#56514a", mark: "#3b3732", wall: "#8d8576", cap: "#c9e03a", side: "#1c1a17", trim: "#e4702a", accent: "#7d8a10" },
  rift: { top: "#27304f", mark: "#35426b", wall: "#8fa3c8", cap: "#59e3ff", side: "#141a30", trim: "#ffb14a", accent: "#e07a1f" },
};
