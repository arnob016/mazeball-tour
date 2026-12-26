// Kazaguruma: a town that started spinning one afternoon and scattered its
// spirits. Each district has its own host, ball and floor names.
import type { StopId } from "./level.ts";

export const STOP_IDS: StopId[] = ["rooftop", "hanabi", "inferno", "sky", "arcade", "frost", "festival", "abyss", "reef", "onsen", "doom", "rift"];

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
    host: { name: "Tama", role: "Class president (a cat)" },
    cheers: { wisp: "Got one!", gate: "The gate's open!", oops: "Ouch! Try again.", great: "Amazing run!", okay: "Nice work!" },
    lines: [
      "Turn the floor to roll the ball. Grab the spirit, then head into the gate.",
      "The gate opens once you have every spirit. The charm is optional.",
      "Watch out for the ink blobs. Touch one and you start over.",
      "The red drums will bounce you back.",
      "Some blobs move back and forth. Wait for a gap.",
      "Last floor on the roof. It has everything you've learned.",
    ],
    levels: ["First Turn", "Two Lockers", "Ink Spill", "Pinball Recess", "Hall Monitors", "Roof Exam"],
  },
  arcade: {
    name: "Neon Arcade Street",
    tagline: "Rain on the pavement, every sign still lit",
    host: { name: "Bolt", role: "Claw machine attendant" },
    cheers: { wisp: "Nice grab!", gate: "Gate's open. Go!", oops: "So close. Again!", great: "That's a high score run!", okay: "Floor cleared!" },
    lines: [
      "Roll onto the shrine to become Iron, then smash the cracked wall.",
      "The arrows on the floor give you a burst of speed.",
      "The lantern switch opens the red shutters and closes the blue ones.",
      "This one has six sides, so watch the corners.",
      "Hit the switch, break through, then head for the gate.",
      "Last floor on the street. Good luck!",
    ],
    levels: ["Crack Open", "Coin Drop", "Red Shutter", "Honeycomb Hall", "Night Shift", "High Score"],
  },
  festival: {
    name: "Lantern Festival",
    tagline: "Drums, fireworks and paper lanterns",
    host: { name: "Koko", role: "Fox of the small shrine" },
    cheers: { wisp: "Ooh, shiny!", gate: "Quick, the gate!", oops: "Ouch! Try again.", great: "That was brilliant!", okay: "Not bad at all." },
    lines: [
      "The shrine turns you into Ghost, who can pass through paper screens.",
      "The pinwheel blows in bursts. Go when it stops.",
      "As Ghost, you can take a shortcut through the paper.",
      "Blobs are pacing between the stalls. Time your moves.",
      "Go round the ring, and watch out for the pinwheels.",
      "The festival finale. Take it one step at a time.",
    ],
    levels: ["Paper Screens", "Pinwheel", "Haunted Stalls", "Night Parade", "Yagura Ring", "Grand Finale"],
  },
  reef: {
    name: "Glasswater Aquarium",
    tagline: "The aquarium, after closing time",
    host: { name: "Mizu", role: "Night keeper (a jellyfish)" },
    cheers: { wisp: "That's one.", gate: "The gate is open.", oops: "Try again.", great: "Beautifully done.", okay: "Well done." },
    lines: [
      "In water the ball floats up. Turn the floor over to sink.",
      "The shrine turns you into Bubble, which floats over gaps.",
      "There's water all over this one. Let it carry you.",
      "The floor is broken here, but Bubble can float across.",
      "Cracked tiles only hold you once.",
      "The last tank, and the deepest. Take your time.",
    ],
    levels: ["Shallow Tank", "Bubble Bridge", "Coral Comb", "Broken Deck", "Old Tiles", "The Trench"],
  },
  onsen: {
    name: "Snowcap Springs",
    tagline: "Hot water, cold mountain, very slippery floors",
    host: { name: "Granny Saru", role: "Keeper of the bathhouse" },
    cheers: { wisp: "Got one, dear.", gate: "The gate's open. Mind your step.", oops: "Oh dear. Once more.", great: "Wonderful! Have a bun.", okay: "Well done, dear." },
    lines: [
      "This floor is icy, so you won't slow down easily.",
      "The shrine makes you Bead, small enough to slip through bamboo.",
      "Some doors only open one way.",
      "Lots of bamboo here. Being small helps.",
      "Ice to slide on, mud to stop you, and one-way doors.",
      "The summit bath is just past here. Nearly there, dear.",
    ],
    levels: ["Frozen Path", "Bamboo Gate", "One Way In", "Grove Path", "Cold Snap", "Summit Bath"],
  },
  rift: {
    name: "The Psychic Rift",
    tagline: "Where the spinning comes from",
    host: { name: "Zed", role: "A lost visitor" },
    cheers: { wisp: "Got one!", gate: "The portal is open.", oops: "Not quite. Try again.", great: "Incredible!", okay: "You made it." },
    lines: [
      "A compass door opens only when its arrow points down.",
      "The shrine makes you Rubber, who can bounce over low fences.",
      "Lots of compass doors. Check where each arrow points.",
      "Hop the fences and try not to get stuck in the mud.",
      "We're nearly at the source. Stay sharp.",
      "This is what has been spinning your town. Let's stop it.",
    ],
    levels: ["True North", "Hop To It", "Star Comb", "Sludge Field", "Event Edge", "The Source"],
  },
  hanabi: {
    name: "Hanabi Works",
    tagline: "The firework shed, the night before the big show",
    host: { name: "Pon", role: "Firework maker (a tanuki)" },
    cheers: { wisp: "Got a spark!", gate: "Gate's open. Scoot!", oops: "Kaboom! Again.", great: "What a bang-up run!", okay: "Still in one piece!" },
    lines: [
      "Bombs roll when you turn the floor. Keep out of their way!",
      "Two of them now. A long hard drop sets a bomb off.",
      "The shrine gives you the Helmet. Bombs just bounce off it.",
      "Those scrap magnets pull you in. Swing wide, or use them.",
      "Cracked walls give way if a bomb goes off beside them.",
      "The whole stock is loose. Mind your head!",
    ],
    levels: ["First Fuse", "Short Wick", "Powder Room", "Scrap Magnet", "Twin Kilns", "Big Bang"],
  },
  sky: {
    name: "Kite Hill",
    tagline: "High above town, where the wind keeps the post",
    host: { name: "Piyo", role: "Courier (a sparrow)" },
    cheers: { wisp: "Caught one!", gate: "The gate's open!", oops: "Pop! Try again.", great: "You flew through that!", okay: "Delivered." },
    lines: [
      "Spiky balloons float up, not down. Turn and they swim the other way.",
      "A locked door! Find the key first.",
      "The shrine makes you Mochi, who sticks to walls, even overhead.",
      "Narrow in the middle. Time it with the balloons.",
      "Triangle rooms. Corners catch everything.",
      "The top of the hill. Key, shrine, and watch the sky.",
    ],
    levels: ["Updraft", "Spare Key", "Sticky Steps", "Hourglass", "Paper Prism", "Sky Frame"],
  },
  inferno: {
    name: "Oni Furnace",
    tagline: "Deep under the town, where the lava flows",
    host: { name: "Gaku", role: "Furnace foreman (an oni)" },
    cheers: { wisp: "Got it!", gate: "Gate's open. Move!", oops: "Too hot! Again.", great: "Now that's skill!", okay: "Nice. You made it." },
    lines: [
      "The lava flares up, then cools. Cross while it's dark.",
      "The two pools run on different timers. Be patient.",
      "The spitter fires in a straight line. Cross just after a fireball.",
      "Lava and fireballs together. Look before you turn.",
      "Blobs are walking between the lava pools.",
      "The big furnace spits fire all around. Wait for your gap.",
    ],
    levels: ["Hot Step", "Crust Walk", "Spitfire", "Cinder Yard", "Imp Run", "Furnace Heart"],
  },
  frost: {
    name: "Yuletide Peak",
    tagline: "Christmas Eve, and the blizzard will not stop",
    host: { name: "Pip", role: "Gift courier (a reindeer)" },
    cheers: { wisp: "Got one!", gate: "The door's open!", oops: "Brr! Try again.", great: "That was fantastic!", okay: "Nicely done." },
    lines: [
      "The wind pushes you sideways. Watch for the warning.",
      "Wind and ice together. You'll slide further than you think.",
      "Snowballs won't hurt you, but they will push you.",
      "Get behind a wall before the wind hits.",
      "Iron is too heavy for the wind to move.",
      "The Snow King throws snowballs. Use the push to your advantage.",
    ],
    levels: ["First Flurry", "Sleigh Slide", "Snowman Alley", "Pine Maze", "Frozen Workshop", "Snow King"],
  },
  abyss: {
    name: "Midnight Trench",
    tagline: "The deep sea, where no sunlight reaches",
    host: { name: "Lumi", role: "Lamp bearer (an anglerfish)" },
    cheers: { wisp: "Found one.", gate: "The hatch is open.", oops: "Oh no. Try again.", great: "Wonderful!", okay: "Well done." },
    lines: [
      "A whirlpool reverses your controls for a few seconds.",
      "Two whirlpools here. If left turns right, stay calm.",
      "The jellyfish drift back and forth. Wait for a gap.",
      "Whirlpools, jellyfish and currents. Go slowly.",
      "Your controls may flip on the way to the shrine. Stay calm.",
      "Something is following you. Don't stop moving.",
    ],
    levels: ["Undertow", "Twin Eddies", "Jelly Drift", "Black Current", "Sunken Shrine", "The Follower"],
  },
  doom: {
    name: "Last Hour",
    tagline: "One minute before the town stops for good",
    host: { name: "Corvo", role: "Clock watcher (a crow)" },
    cheers: { wisp: "Got one. Keep going.", gate: "The last door. Run!", oops: "Time's up. Again.", great: "You beat the clock!", okay: "Made it in time." },
    lines: [
      "The eye's beam goes through walls. Move in just behind it.",
      "The lights go out now and then. Remember where you are.",
      "The Reaper is slow, but it never stops.",
      "Crumbling tiles, sweeping beams and poor light. Careful.",
      "Fireballs ahead and the Reaper behind. Keep moving.",
      "Everything at once. You've got this.",
    ],
    levels: ["Sweep", "Lights Out", "Reaper", "Ruined Keep", "No Way Back", "Midnight Strikes"],
  },
};
