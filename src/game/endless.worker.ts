// Carves endless floors off the main thread and only hands over ones the
// solver can finish.
import { pickAttempt } from "./pick.ts";

export type Ask = { seed: number; floor: number; daily: boolean };
export type Answer = Ask & { attempt: number };

const scope = self as unknown as { onmessage: (e: MessageEvent<Ask>) => void; postMessage: (a: Answer) => void };

scope.onmessage = ({ data }) => scope.postMessage({ ...data, attempt: pickAttempt(data.seed, data.floor, data.daily) });
