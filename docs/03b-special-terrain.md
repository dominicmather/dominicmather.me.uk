# M3 follow-up: water, peaks, difficult ground and sparkles

**Goal:** make the lowest and highest terrain levels feel different from the
rest, both in how they play and how they look.

| Level (of 24) | What it is | Rule | Look |
| ------------- | ---------- | ---- | ---- |
| 0 (lowest)    | Water      | Off limits | Cool blue-white glints |
| 1             | Mud by the water | Half speed | (normal) |
| 2 to 21       | Ordinary land | Full speed | (normal) |
| 22            | Deep snow  | Half speed | (normal) |
| 23 (highest)  | Snow-capped peak | Off limits | White glints that drift down |

All of this is written in terms of `LEVELS` in `src/world/terrain.ts`
(`WATER_LEVEL`, `PEAK_LEVEL`, `isForbiddenLevel`, `speedFactorForLevel`), so
it stays correct if the number of levels changes.

## Keeping him out of water and off peaks

Before each move, `Hero.tryStep` asks `footprintTouchesForbidden`: does any
corner of his 0.8-wide footprint overlap a forbidden tile? If so the move is
refused. Because moves are tried along x and z separately (see M3, sliding),
he glides along the shore instead of sticking to it. His footprint is a
little narrower than a tile, so he can squeeze down a one-tile-wide path,
but with only 0.2 to spare.

## Half speed on difficult ground

Each frame the speed is `HERO_SPEED * speedFactorForLevel(level)`, where the
level is the tile under his centre. His hop animation is slowed by the same
factor, so he plods instead of gliding.

## Never trapping him

Forbidding two levels can cut the land into separate pieces, and a drop he
can make but a climb he cannot is a pit. Two protections:

1. **Where he starts** (`src/hero/spawn.ts`). A *flood fill* (start at one
   tile, spread to every connected walkable neighbour, repeat for the unvisited
   ones) labels each connected region. He starts on the tile nearest the middle
   *within the largest region*, so a small island ringed by water is never his
   home.
2. **How high he can climb.** In 20 test worlds at the old limit of 0.5 there
   were still a few pits he could fall into but not climb out of. Raising
   `MAX_STEP_UP` to 0.75 (six levels) left none. (Measured with the scratch
   script that flood-fills forwards from the start and backwards to it.)

## Sparkles (`src/world/sparkles.ts`)

Each glint is a **point**: one position the GPU draws as a small camera-facing
square. We use three ideas:

- **Points, not meshes.** Hundreds of glints still cost just two draw calls
  (one for water, one for snow).
- **A shader.** A tiny GPU program turns each square into a soft four-pointed
  star and makes it flash. The brightness is `pow(max(sin(t), 0), 6)`: the
  sine wave with its negative half cut off and the rest sharpened, giving a
  short bright flash and a long dark gap. Each point has its own random
  *phase*, so they do not flash in step.
- **Additive blending.** The glint's colour is *added* to what is behind, so
  it glows. Depth testing stays on, so blocks in front still hide glints
  behind them, but depth writing is off, so glints never hide anything.

Water glints hover at random heights just above the surface. Snow glints start
low and slowly drift down through a band above the tile, then reappear at the
top, like drifting flakes. Positions come from the same hash function as the
terrain (not `Math.random`), so a given seed always twinkles in the same places.
Colours are in the theme (`sparkle.water`, `sparkle.snow`).

## Experiments

1. In `terrain.ts`, set `DIFFICULT_SPEED_FACTOR` to 0.25 and wade through the mud.
2. In `sparkles.ts`, change `GLINT_SIZE`, or the `6.0` power in the vertex
   shader (smaller = longer, softer glows).
3. Change `WATER_PER_TILE` to 12 for a shimmering lake.
4. Try `?seed=volcano` or `?seed=zebra` to see very different amounts of water
   and snow.

## Known limits

- Snow glints are subtle against the pale peak tops; they read best at the edges.
- Water is still a solid dark-blue block with glints on it; a wave animation
  is a possible later addition.
