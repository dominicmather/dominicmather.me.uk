# M3 follow-up: water, peaks, difficult ground and sparkles

**Goal:** make the lowest and highest terrain levels feel different from the
rest, both in how they play and how they look.

| Level (of 24) | What it is | Rule | Look |
| ------------- | ---------- | ---- | ---- |
| 0 (lowest)    | Water      | Off limits | Small white ripples drifting one way |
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
   `JUMPABLE_RISE` (was `MAX_STEP_UP`) to 0.75 (six levels) left none. (Measured with the scratch
   script that flood-fills forwards from the start and backwards to it.)

## Water ripples and snow glints (`src/world/sparkles.ts`)

The two special levels get two different effects, both drawn by a small GPU
program (a *shader*) so that hundreds of them cost almost nothing.

### Snow: twinkling glints

Each glint is a **point**: one position the GPU draws as a small camera-facing
square. The shader turns each square into a soft four-pointed star and makes it
flash. The brightness is `pow(max(sin(t), 0), 6)`: the sine wave with its
negative half cut off and the rest sharpened, giving a short bright flash and a
long dark gap. Each point has its own random *phase*, so they do not flash in
step. Snow glints also drift slowly down through a band above the tile.

### Water: ripples

A glint is a dot facing the screen, but a ripple lies *flat on the water*. So
each ripple is a small flat square (a **quad**: four corners, two triangles)
lying just above the surface, and the shader draws a thin pointed **chevron**
(a "^" shape) inside it. The chevron is the line `x = 0.5 - 0.9 * |y|`: it
points forward at `y = 0` and its arms sweep back and out, fading towards
their ends, which is what makes the tip look pointed. The camera looks down at
an angle, so the chevrons appear squashed and flat on the water, as ripples
should.

Every ripple, each frame of its seven-second life:

- **drifts** about one tile along the world's ripple direction,
- **grows** a little as it spreads,
- **fades** in and out (`sin` squared over its life), then starts again.

Each has a random timing offset, so they are never at the same stage. The
**direction is the same for every ripple in the world** and is chosen from the
seed (`rippleDirectionForSeed`), so one world's ripples always run the same
way and another seed's go another way.

All of it is *additive blending* (the colour is added to what is behind it, so
it glows) with depth testing on (blocks in front still hide ripples behind
them) and depth writing off (ripples never hide anything). Positions and
timings come from the same hash function as the terrain, not `Math.random`, so
a given seed always ripples in the same places.

A shader gotcha worth knowing: GLSL reserves words like `half` that look
harmless. The first version failed in the browser with "Illegal use of
reserved word", which no unit test could catch because tests do not run
shaders. The browser check now includes watching for shader errors.

## Experiments

1. In `terrain.ts`, set `DIFFICULT_SPEED_FACTOR` to 0.25 and wade through the mud.
2. In `sparkles.ts`, change `RIPPLE_SECONDS` (slower or faster ripples),
   `RIPPLES_PER_TILE`, or `GLINT_SIZE` and the `6.0` power in the snow shader.
3. Change the chevron's `0.9` slope in the ripple fragment shader for wider or
   narrower points.
4. Try `?seed=volcano` or `?seed=zebra` to see very different amounts of water
   and snow.

## Known limits

- Snow glints are subtle against the pale peak tops; they read best at the edges.
- Water is still a solid dark-blue block with ripples on it. Ripples drifting
  off the edge of a lake are hidden by the taller land beside it.
