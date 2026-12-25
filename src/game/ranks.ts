// Clear ranks. Par is the time the solver script managed; people get slack.
const RANKS = [
  { name: "S", factor: 1.5, slack: 90, color: "#c99212" },
  { name: "A", factor: 2.5, slack: 240, color: "#d9593f" },
  { name: "B", factor: 4, slack: 480, color: "#3b7f9e" },
] as const;

export const rankTimes = (par: number) => RANKS.map((r) => ({ ...r, ticks: Math.round(par * r.factor) + r.slack }));
export const rankFor = (par: number, ticks: number) => rankTimes(par).find((r) => ticks <= r.ticks);
