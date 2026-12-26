# Mazeball Tour: art style and world

**The look in one line:** an anime comedy town of floating toy mazes, cel-shaded
with ink outlines, with a painted sky behind every floor.

Influences are the two anime the user named (Super Psychic Policeman Chojo,
Even the Student Council Has Its Holes!): manner of drawing only, no characters,
logos or compositions. Screenshots in `reference/` are copyrighted: never publish them.

History: a flat manga build looked "weird" and AI-made to the user; a plain wood
build copied Turning Circle too closely; a first anime build still played like it
(carved channels on a disc, its hazards). The game must stay its own: no round
wooden board, carved channels, wall spikes, flame jets, weighted arms, gravity
chevrons, swirl portals, side turn-speed slider or unlockable ball skins.

## Floors (`maze.ts`, `scene.ts`, `toon.ts`, `paint.ts`, `props.ts`)

- A floating slab in the maze's own shape (square, tall, diamond, cross, ragged,
  honeycomb, ring) with raised walls, seen from 23 degrees below straight on.
- Stepped toon light from the top left, ink outlines, flat painted patterns.
- Each district has its own floor pattern, wall colours, post tops and scenery
  kit. Scenery hangs on little islands off the edge, never on the floor.
- Every wall kind must read at a glance from above: cracked plaster, cream
  lattice screen, bamboo bars, low striped fence, black gap with yellow edges,
  red and blue shutters, yellow compass door with arrow, swinging flap.
- The ball is always drawn on top, so a wall never hides it. It is drawn a
  little bigger than it collides. No ring or halo round it: tried on
  2026-12-26, the user found it a weird outline.
- Each district's maze is its own object (`shell.ts`): a collar round the
  edge, things hanging off it, trim along the wall tops, a faint emblem in the
  middle of the floor (`paint.ts`), two tiers and a hard shadow underneath.
  Trim stays within the wall's own width, so what you see is what you hit.

| District | Collar | Wall trim |
|---|---|---|
| Homeroom Heights | brick parapet, coping stones | painted dashes |
| Oni Furnace | black spikes, lava seam | rocks |
| Neon Arcade Street | chasing bulbs | lit strips |
| Yuletide Peak | snow, icicles, fairy lights | candy-cane stripes |
| Lantern Festival | red lacquer, lanterns | roof tiles |
| Midnight Trench | brass porthole, bolts | glowing beads |
| Glasswater Aquarium | sand, shells, coral | coral knobs |
| Snowcap Springs | plank deck, stones | snow lumps |
| Last Hour | clock notches, loose stones | cracks |
| The Psychic Rift | hovering crystals | amber studs |

## The eight balls (`balls.ts`, `ballArt.ts`)

Plain balls, no faces, ears or moods (the user found those bad). Told apart by
colour and one marking: Core (orange, cream band), Iron (slate, rivets), Ghost
(pale, see-through, dashed outline), Bubble (clear), Bead (small green, band),
Rubber (pink, two bands), Helmet (navy, gold band and crest), Mochi (teal,
dusted with white spots). All wear one hard shadow and one shine. Iron, Ghost,
Bubble and Helmet wear a wide contrasting band so half of them always stands out.

## Districts

Order in the game: rooftop, Hanabi Works, Oni Furnace, Kite Hill, arcade,
Yuletide Peak, festival, Midnight Trench, aquarium, springs, Last Hour, rift.

| District | Host | Look | Ball and fittings |
|---|---|---|---|
| Homeroom Heights | Tama, cat | school roof, petals | Core: wisps, gloomlings, drums |
| Neon Arcade Street | Bolt, robot | rain, signs | Iron: cracks, fast floor, lantern switch |
| Lantern Festival | Koko, fox | lanterns, fireworks | Ghost: screens, pinwheel fans |
| Glasswater Aquarium | Mizu, jellyfish | fish, light shafts | Bubble: gaps, water, old tiles |
| Snowcap Springs | Granny Saru, monkey | snow, bathhouse | Bead: bamboo, ice, mud, flaps |
| The Psychic Rift | Zed, alien | stars, planet | Rubber: fences, compass doors |
| Oni Furnace | Gaku, oni | red rock, volcanoes, embers | timed lava, fireball spitters, blue oni keeper |
| Yuletide Peak | Pip, reindeer | snow, firs with lights, sleigh | blizzard gusts, ice, snowmen |
| Midnight Trench | Lumi, anglerfish | black water, kelp, giant angler | whirlpools that reverse turning, jellyfish, follower |
| Last Hour | Corvo, crow | cracked moon, ruins, lightning | sweeping beams, blackouts, the Reaper |
| Hanabi Works | Pon, tanuki | night, fireworks, straw mats, red lacquer and shells | bombs that roll with the turning, scrap magnets, Helmet |
| Kite Hill | Piyo, sparrow | day sky, kites, windmills, bunting | spiked balloons that float the other way, locked doors and keys, Mochi |

Bombs and balloons are drawn a quarter bigger than they collide, to be seen on
a phone.

Every new world must look different at a glance and play differently; a
repaint of the same maze is what the user called boring. Dangers need to
contrast with their floor (the oni keeper is blue for that reason).

The sky (`backdrop.ts`) varies per floor: six hours per district plus a layout
from the floor's seed. There are no human characters.

## Interface

Menus are drawn like the floors. A calm cream-and-pill version was tried and
rejected: it did not match the game and felt lifeless.

- Parts (`globals.css`): `panel` (ink border, stepped shadow in the district's
  colour), `btn` (slanted slab that lifts), `choice` (big menu line that slides
  out), `tag` (slanted ink label), `logo` (stroked lettering), halftone dots.
- Fonts: Dela Gothic One for headings and numbers, M PLUS Rounded 1c for text.
- Something should always answer the player: hosts cheer and groan
  (`world.ts` `cheers`), titles fall in letter by letter, an ink blade wipes
  between floors, the floor drops in and bobs, hard hits shake and squash,
  wisps leap when caught, gloomlings watch you, the gate bursts open.
- Score screen (`Results.tsx`): the time races up, the rank is stamped, the host
  reacts, the floor slides aside so it stays in view.
- Home (`Tour.tsx`): a title screen over the demo floor's painted sky, a game
  menu that works with arrow keys, then the town map, the six balls each moving
  the way it falls, and two loud bands for endless and daily.
- `prefers-reduced-motion` turns the movement and shake off.

No purple accents in the interface, no glows, no gradient buttons or text.
