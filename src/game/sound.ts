// All audio is synthesised: short effects and a small original loop per stop.
import type { StopId } from "./level.ts";

let audio: AudioContext | undefined;
export const sfx = { on: true };

function context() {
  audio ??= new AudioContext();
  if (audio.state === "suspended") void audio.resume();
  return audio;
}

function tone(from: number, to: number, seconds: number, volume: number, type: OscillatorType = "triangle", delay = 0) {
  const a = context();
  const t = a.currentTime + delay;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + seconds);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + seconds);
}

const play = (fn: () => void) => () => {
  if (sfx.on) fn();
};

export const sound = {
  knock: (strength: number) => {
    if (sfx.on) tone(240, 110, 0.07, Math.min(0.16, strength / 3000));
  },
  lose: play(() => tone(200, 45, 0.4, 0.18, "sawtooth")),
  win: play(() => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.28, 0.13, "triangle", i * 0.08))),
  wisp: play(() => [988, 1319].forEach((f, i) => tone(f, f, 0.18, 0.12, "square", i * 0.07))),
  flip: play(() => tone(220, 880, 0.22, 0.12, "square")),
  morph: play(() => [392, 587, 784].forEach((f, i) => tone(f, f * 1.5, 0.16, 0.12, "sine", i * 0.05))),
  smash: play(() => [150, 95, 60].forEach((f, i) => tone(f, f * 0.5, 0.16, 0.18, "square", i * 0.04))),
  blip: play(() => tone(620, 930, 0.07, 0.05, "square")),
  tick: play(() => tone(1500, 1500, 0.025, 0.04, "square")),
  slam: play(() => {
    tone(160, 45, 0.25, 0.25, "square");
    [784, 1047, 1319].forEach((f, i) => tone(f, f, 0.3, 0.1, "triangle", 0.08 + i * 0.06));
  }),
  gust: play(() => [220, 330].forEach((f, i) => tone(f, f * 2.2, 0.6, 0.06, "sawtooth", i * 0.1))),
  warp: play(() => [880, 440, 220].forEach((f, i) => tone(f, f * 0.6, 0.2, 0.12, "sine", i * 0.09))),
  bump: play(() => tone(180, 620, 0.12, 0.2, "sine")),
  key: play(() => [660, 990, 1320].forEach((f, i) => tone(f, f, 0.14, 0.11, "square", i * 0.06))),
  splash: play(() => tone(500, 120, 0.3, 0.1, "sine")),
  zip: play(() => tone(300, 900, 0.18, 0.08, "sawtooth")),
  squelch: play(() => tone(140, 70, 0.2, 0.14, "square")),
};

// Melody and bass as semitones from A; null is a rest. Eight steps to the bar.
type Tune = { beat: number; root: number; lead: (number | null)[]; bass: number[]; type: OscillatorType };
const _ = null;
const TUNES: Record<StopId, Tune> = {
  rooftop: { beat: 0.19, root: 220, type: "triangle", bass: [3, 8, 10, 3], lead: [15, _, 19, 22, _, 19, 15, _, 20, _, 24, 20, 17, _, _, _, 22, _, 26, 22, 17, _, 14, _, 19, 15, _, 10, 15, _, _, _] },
  arcade: { beat: 0.14, root: 220, type: "square", bass: [-2, -2, 3, 1], lead: [10, _, 22, 10, _, 17, 20, _, 10, _, 22, 10, 25, _, 22, _, 15, _, 27, 15, _, 22, 25, _, 13, 17, 20, 25, 22, _, _, _] },
  festival: { beat: 0.17, root: 220, type: "square", bass: [0, 0, -4, -2], lead: [12, 12, _, 15, _, 17, 12, _, 19, _, 17, 15, _, 12, _, _, 8, 8, _, 12, _, 15, 17, _, 14, _, 17, 19, _, 14, 10, _] },
  reef: { beat: 0.28, root: 220, type: "sine", bass: [-4, -6, -2, -9], lead: [20, _, 24, _, 27, _, 24, _, 18, _, 22, _, 25, _, _, _, 22, _, 26, _, 29, _, 26, _, 15, _, 19, _, 22, _, _, _] },
  onsen: { beat: 0.24, root: 220, type: "triangle", bass: [3, -2, 0, -4], lead: [15, _, 17, 19, _, _, 22, _, 19, 17, _, 15, _, _, _, _, 12, _, 15, 17, _, _, 19, _, 17, 15, _, 10, _, _, _, _] },
  hanabi: { beat: 0.15, root: 220, type: "square", bass: [3, 3, -2, 1], lead: [15, 17, _, 20, 22, _, 20, _, 17, _, 15, 17, _, _, 22, _, 20, 22, _, 27, 29, _, 27, _, 22, _, 20, 22, _, _, _, _] },
  sky: { beat: 0.22, root: 220, type: "triangle", bass: [-4, 3, 1, -2], lead: [20, _, 24, 27, _, _, 32, _, 31, _, 27, _, 24, _, _, _, 22, _, 25, 29, _, _, 34, _, 32, _, 27, _, _, _, _, _] },
  inferno: { beat: 0.13, root: 220, type: "square", bass: [-7, -7, -6, -2], lead: [5, _, 5, 6, _, 5, _, 1, 5, _, 5, 8, _, 6, 5, _, 5, _, 5, 6, _, 5, _, 1, 12, _, 11, 8, _, 6, _, _] },
  frost: { beat: 0.18, root: 220, type: "triangle", bass: [3, 8, -2, 3], lead: [19, 19, 19, _, 19, 19, 19, _, 19, 22, 15, 17, 19, _, _, _, 20, 20, 20, 20, 19, 19, 19, _, 17, 17, 19, 17, _, 22, _, _] },
  abyss: { beat: 0.34, root: 220, type: "sine", bass: [-11, -9, -13, -6], lead: [8, _, _, _, 13, _, _, 15, _, _, 8, _, _, _, _, _, 6, _, _, _, 11, _, _, 13, _, _, 4, _, _, _, _, _] },
  doom: { beat: 0.16, root: 220, type: "square", bass: [-12, -12, -11, -12], lead: [0, _, _, _, 0, _, _, _, 1, _, _, _, 0, _, 7, 6, 0, _, _, _, 0, _, _, _, 1, _, 3, _, 1, _, 0, _] },
  rift: { beat: 0.2, root: 220, type: "sine", bass: [-4, -9, -2, -7], lead: [20, _, _, 24, _, _, 27, _, 19, _, _, 22, _, _, 26, _, 17, _, _, 22, _, _, 26, _, 20, _, 19, _, 17, _, _, _] },
};

let timer: number | undefined;

export const music = {
  stop() {
    window.clearInterval(timer);
    timer = undefined;
  },
  start(stop: StopId) {
    music.stop();
    const tune = TUNES[stop];
    const a = context();
    const hz = (semi: number) => tune.root * 2 ** (semi / 12);
    let step = 0;
    let next = a.currentTime + 0.05;
    timer = window.setInterval(() => {
      // Schedule a little ahead so timing does not wobble with the frame rate.
      if (next < a.currentTime) next = a.currentTime + 0.05;
      while (next < a.currentTime + 0.25) {
        const delay = next - a.currentTime;
        const note = tune.lead[step % tune.lead.length];
        if (note !== null && note !== undefined) {
          tone(hz(note), hz(note), tune.beat * 1.6, tune.type === "square" ? 0.018 : 0.04, tune.type, delay);
        }
        const bass = tune.bass[Math.floor(step / 8) % tune.bass.length]!;
        if (step % 4 === 0) tone(hz(bass) / 2, hz(bass) / 2, tune.beat * 2.5, 0.06, "triangle", delay);
        if (step % 2 === 1) tone(5200, 3000, 0.03, 0.006, "square", delay);
        next += tune.beat;
        step++;
      }
    }, 80);
  },
};

/** The ball rumbling along a wall: filtered noise that follows its speed. */
let rumble: { gain: GainNode; filter: BiquadFilterNode } | undefined;

export function roll(speed: number) {
  if (!audio || (!rumble && (!sfx.on || speed === 0))) return;
  const a = audio;
  if (!rumble) {
    const buffer = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
    const data = buffer.getChannelData(0);
    let level = 0;
    for (let i = 0; i < data.length; i++) {
      level = level * 0.96 + (Math.random() * 2 - 1) * 0.2;
      data[i] = level;
    }
    const source = a.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = a.createBiquadFilter();
    filter.type = "lowpass";
    const gain = a.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(a.destination);
    source.start();
    rumble = { gain, filter };
  }
  const t = a.currentTime;
  rumble.gain.gain.setTargetAtTime(sfx.on ? Math.min(0.22, speed / 2600) : 0, t, 0.04);
  rumble.filter.frequency.setTargetAtTime(160 + speed * 1.4, t, 0.05);
}
