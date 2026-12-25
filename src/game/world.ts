// Kazaguruma: a town that started spinning one afternoon and scattered its
// spirit wisps. Each district has its own host, ball and floor names.
import type { StopId } from "./level.ts";

export const STOP_IDS: StopId[] = ["rooftop", "inferno", "arcade", "frost", "festival", "abyss", "reef", "onsen", "doom", "rift"];

export type District = {
  name: string;
  tagline: string;
  host: { name: string; role: string };
  /** What the host shouts while you play. */
  cheers: { wisp: string; gate: string; oops: string; great: string; okay: string };
  /** One line from the host for each of the district's six levels. */
  lines: [string, string, string, string, string, string];
  levels: [string, string, string, string, string, string];
};

export const DISTRICTS: Record<StopId, District> = {
  rooftop: {
    name: "Homeroom Heights",
    tagline: "The school roof, ten minutes after the last bell",
    host: { name: "Tama", role: "Class representative (a cat)" },
    cheers: { wisp: "Nya! One home!", gate: "Gate's open! Run!", oops: "Kyaa! Get up, get up!", great: "Top marks! I'm writing it down!", okay: "You made it! Sit, sit." },
    lines: [
      "Hold A or D to turn the floor. Catch the wisp, then roll into the gate.",
      "The gate opens when every wisp is home. The charm is a bonus.",
      "That inky blob is a gloomling. Do not touch it.",
      "The red drums bounce you away.",
      "Some gloomlings pace. Wait, then go.",
      "Everything so far, all on one roof.",
    ],
    levels: ["First Turn", "Two Lockers", "Ink Spill", "Pinball Recess", "Hall Monitors", "Roof Exam"],
  },
  arcade: {
    name: "Neon Arcade Street",
    tagline: "Rain on the pavement, every sign still lit",
    host: { name: "Bolt", role: "Claw machine attendant" },
    cheers: { wisp: "Ding! Wisp acquired.", gate: "JACKPOT. Door is open.", oops: "Insert coin to feel better.", great: "NEW HIGH SCORE ENERGY!", okay: "Cleared. Prize: my respect." },
    lines: [
      "Roll over the shrine to become Iron, then ram the cracked wall.",
      "Fast floor gives you a run-up.",
      "The lantern switch opens red shutters and closes blue ones.",
      "Six-sided cabinet. Watch the corners.",
      "Switch, smash, sprint.",
      "The street is all yours.",
    ],
    levels: ["Crack Open", "Coin Drop", "Red Shutter", "Honeycomb Hall", "Night Shift", "High Score"],
  },
  festival: {
    name: "Lantern Festival",
    tagline: "Drums, fireworks and a great many open flames",
    host: { name: "Koko", role: "Fox of the small shrine" },
    cheers: { wisp: "Ooh, shiny one!", gate: "Drums! The gate, quickly!", oops: "Aiya, that looked painful.", great: "Fireworks for you!", okay: "Not bad, not bad." },
    lines: [
      "The shrine makes you Ghost, who drifts through paper screens.",
      "A pinwheel blows in bursts. Wait for it to rest.",
      "A ghost in a paper maze. The walls barely count.",
      "Pacing gloomlings between the stalls.",
      "Round and round the drum tower.",
      "Fireworks finale. Everything goes off at once.",
    ],
    levels: ["Paper Screens", "Pinwheel", "Haunted Stalls", "Night Parade", "Yagura Ring", "Grand Finale"],
  },
  reef: {
    name: "Glasswater Aquarium",
    tagline: "After closing, when the tanks start to drift",
    host: { name: "Mizu", role: "Night keeper (a jellyfish)" },
    cheers: { wisp: "Blub. That's one.", gate: "The gate drifts open.", oops: "Oh no. Float back up.", great: "Swum like a native.", okay: "You surfaced. Good." },
    lines: [
      "In water you float up. Tip the tank over to sink.",
      "Bubble floats right across the open gaps.",
      "Honeycomb coral. Let the water carry you.",
      "The deck is broken. Only a bubble trusts it.",
      "Old tiles hold you once.",
      "The deepest tank.",
    ],
    levels: ["Shallow Tank", "Bubble Bridge", "Coral Comb", "Broken Deck", "Old Tiles", "The Trench"],
  },
  onsen: {
    name: "Snowcap Springs",
    tagline: "Hot water, cold mountain, very slippery floors",
    host: { name: "Granny Saru", role: "Keeper of the bathhouse" },
    cheers: { wisp: "There's a good one.", gate: "Gate's open, mind the step.", oops: "My heart, dear. Again.", great: "Marvellous! Have a bun.", okay: "Well done. Go and soak." },
    lines: [
      "Ice, dear. Nothing slows you down on it.",
      "The little Bead fits between the bamboo bars.",
      "Some doors only swing one way.",
      "Bamboo everywhere. Think small.",
      "Ice into mud into doors.",
      "Reach the summit bath and the first soak is free.",
    ],
    levels: ["Frozen Path", "Bamboo Gate", "One Way In", "Grove Path", "Cold Snap", "Summit Bath"],
  },
  rift: {
    name: "The Psychic Rift",
    tagline: "Where the spinning comes from",
    host: { name: "Zed", role: "Visitor, probably lost" },
    cheers: { wisp: "Signal collected!", gate: "Portal ready. Go go go.", oops: "That is not how Earth works?", great: "Incredible. Are you one of us?", okay: "You live. Acceptable." },
    lines: [
      "A compass door opens only while down points along its arrow.",
      "Rubber hops the low fences.",
      "Six walls, four compasses.",
      "Hop the fences, mind the sludge.",
      "Almost at the source.",
      "This is what has been turning your town. Stop it.",
    ],
    levels: ["True North", "Hop To It", "Star Comb", "Sludge Field", "Event Edge", "The Source"],
  },
  inferno: {
    name: "Oni Furnace",
    tagline: "Under the town, where the ground is still angry",
    host: { name: "Gaku", role: "Furnace foreman (an oni)" },
    cheers: { wisp: "Hah! Snatched it!", gate: "Door's open! Don't cook!", oops: "BWAHA! Extra crispy!", great: "You'd make a fine demon.", okay: "Still got your eyebrows?" },
    lines: [
      "Lava wells up, then crusts over. Cross while it is dark.",
      "Two pools, two rhythms. Do not rush.",
      "The spitter throws down one line. Go after the fireball.",
      "Lava and fire together. Look before you tip.",
      "My imps pace between the pools.",
      "Meet the Furnace Heart. It spits every way it can.",
    ],
    levels: ["Hot Step", "Crust Walk", "Spitfire", "Cinder Yard", "Imp Run", "Furnace Heart"],
  },
  frost: {
    name: "Yuletide Peak",
    tagline: "Christmas Eve, and the blizzard will not stop",
    host: { name: "Pip", role: "Gift courier (a reindeer)" },
    cheers: { wisp: "Present delivered!", gate: "Sleigh door's open!", oops: "Snow in your ears!", great: "Ho ho! Nice list!", okay: "Wrapped up nicely." },
    lines: [
      "The blizzard shoves you sideways. Watch for the warning.",
      "Wind on ice. Plan where you will slide.",
      "Snowmen throw. A snowball will not hurt, but it moves you.",
      "Get behind a wall before the gust.",
      "Iron does not care about wind. Just saying.",
      "The Snow King. Let him push you where you want to go.",
    ],
    levels: ["First Flurry", "Sleigh Slide", "Snowman Alley", "Pine Maze", "Frozen Workshop", "Snow King"],
  },
  abyss: {
    name: "Midnight Trench",
    tagline: "So deep that left and right forget themselves",
    host: { name: "Lumi", role: "Lamp bearer (an anglerfish)" },
    cheers: { wisp: "Glints nicely.", gate: "The hatch opens. Swim!", oops: "Down, down you go.", great: "You see well in the dark.", okay: "Back to the light, then." },
    lines: [
      "A whirlpool turns your controls backwards for a while.",
      "Two whirlpools. Keep your head.",
      "Jellyfish drift their own way.",
      "Currents, jellyfish and whirlpools.",
      "The deep shrine. Stay calm when it flips.",
      "Something down here is following you.",
    ],
    levels: ["Undertow", "Twin Eddies", "Jelly Drift", "Black Current", "Sunken Shrine", "The Follower"],
  },
  doom: {
    name: "Last Hour",
    tagline: "The minute before the town stops for good",
    host: { name: "Corvo", role: "Clock watcher (a crow)" },
    cheers: { wisp: "One less second wasted.", gate: "The last door. Run.", oops: "Time's up. Again.", great: "You outran the hour!", okay: "Still ticking." },
    lines: [
      "The watching eye sweeps a beam through everything. Slip in behind it.",
      "When the lights die, remember the way.",
      "The Reaper is slow. It also never stops.",
      "Old stones, sweeping beams, bad light.",
      "Spitters ahead, Reaper behind.",
      "Everything at once. Beat the last hour.",
    ],
    levels: ["Sweep", "Lights Out", "Reaper", "Ruined Keep", "No Way Back", "Midnight Strikes"],
  },
};
