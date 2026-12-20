# M4: The wrapping world

**Goal:** turn the single 24 x 24 chunk into a big world that wraps round like
Pac-Man, with a camera that follows the hero and only the nearby chunks drawn.

**Done when:** walking far enough returns him to where he started. Checked by
unit tests, and by a headless-browser run that crosses both seams and walks a
whole lap.

Try it: `npm run dev` and walk. The default world is 8 x 8 chunks (192 x 192
tiles), which takes about a minute to cross. Add `?world=5` for the smallest
world (120 tiles, about 40 seconds round).

## What is new

| File | What it does |
| ---- | ------------ |
| `src/math/noise.ts` | Noise can now be *periodic*: repeat exactly every N grid squares |
| `src/world/world.ts` | `World`: the whole torus of heights in one array; wraps any tile number |
| `src/world/terrain.ts` | `TileSource`: the one question the hero asks ("what level is tile c, r?") |
| `src/world/chunkManager.ts` | Keeps a 5 x 5 window of chunk *meshes* built round the hero |
| `src/iso/cameraRig.ts` | `follow`, `snapFocus`, `shiftFocus`: the camera tracks the hero |
| `src/hero/hero.ts` | Wraps his position at the seam and reports how far it moved him |
| `src/hero/spawn.ts` | The flood fill now wraps too |
| `src/world/stage.ts` | The floor and grid follow the hero; no terrain built here any more |

## Idea 1: a torus, and noise that joins up

Walk off the right edge, arrive on the left; off the bottom, arrive at the
top. Glue the edges of a flat map like that and you get a **torus** (a
doughnut). The terrain has to join up across the glue line, or there would be a
cliff-sized seam you cross at the wrap.

Value noise (M2) starts from random numbers on a grid of whole-number points. To
make it **periodic**, treat grid point `period` as the *same* point as grid
point 0, by wrapping the grid coordinates with `%` before hashing them. Do that
in x and y and the pattern repeats exactly, so the right edge continues into the
left edge.

Fractal noise adds octaves, each twice as detailed. An octave twice as detailed
repeats twice as often, so give it twice the period and it covers exactly the
same distance. Every octave then fits the world, and the sum does too.

The world's width in tiles is divided into a *whole number* of noise squares
(width / 7, rounded: 27 squares for 192 tiles), and the tiles are stretched very
slightly to fit (7.1 tiles per square instead of 7).

A test checks that the join is no rougher than any ordinary pair of neighbours.

## Idea 2: the whole world's data, but only nearby meshes

Heights are cheap: one byte per tile, so 192 x 192 is 37 KB, generated in
a fraction of a second at start-up and kept in one array (`World`). Drawing is
the expensive part: 147,000 blocks would swamp a phone. So the **meshes** are
built only for a window of chunks round the hero.

`ChunkManager` keeps a 5 x 5 window (the hero's chunk plus two each way, at
least 48 tiles in every direction, more than any screen shows). Every frame it
works out which chunk he is in. When he crosses a chunk boundary, the far row
of chunks is deleted and a new row is built ahead of him. Walking inside a chunk
costs nothing. Crossing costs a few milliseconds.

**Deleting needs care.** Removing a mesh from the scene does *not* free its
memory on the graphics card; `dispose()` does. Forgetting is a classic slow
leak, so `disposeTree` frees every geometry and material of a removed chunk.

## Idea 3: unwrapped chunk numbers

The hero's coordinates always stay inside the world (0 up to its width). But
the chunk to the *left* of chunk 0 is the *last* chunk of the world, and the
window must show it there. So the manager numbers loaded chunks by where they
sit in space (chunk -1 really is left of chunk 0), and asks the world for the
**data** with the number wrapped: `chunkMap(-1, 0)` is the world's last column
of chunks. Two copies of the same chunk are never visible at once because the
window (5) is not larger than the smallest world (5).

## Idea 4: the seam crossing

When he walks off the right edge, `Hero` subtracts the world width from his `x`,
and records it in `wrapShift`. In that same frame:

- the camera focus is shifted by the same amount (`shiftFocus`),
- every loaded chunk is slid by the same amount and renumbered
  (`ChunkManager.shift`), and nothing is rebuilt.

Everything moved by the same amount, so on screen nothing moves at all. The
browser check measures this: the largest frame-to-frame jump of the hero's
position on screen while crossing a seam is 5.6 pixels (normal walking), and the
camera never lags more than half a tile behind him.

Keeping his coordinates small, rather than letting `x` grow without bound,
matters because the graphics card uses 32-bit floats: far from the origin they
can only describe positions in big steps, and things would visibly shake.

## Idea 5: camera follow

`rig.follow(dt, x, y, z)` eases the camera's focus point towards him with the
same `1 - exp(-rate * dt)` smoothing as the view turns, so it glides after him.
Height follows far more slowly than position, so climbing a hill does not bob
the screen. Because he is always near the middle of the screen now, we no
longer have to fit a whole chunk in view, so `FIT_SIZE` dropped from 26 to 16
and he is much bigger.

## Idea 6: an endless floor

The floor and glowing grid were one fixed square. Now they are 128 x 128 and
slide along under the hero in *whole tiles* (`Math.round`), so the grid lines
always stay on tile edges and never appear to slide. The terrain covers it all
within the loaded window; the floor is what you would see beyond.

## Follow-up: desktop zoom, pixel budget, and the keys

Testing on a desktop showed it too zoomed in and slow.

- **Zoom.** `FIT_SIZE` made the shorter side of the window show 16 units, so a
  tall desktop window made each unit 56 pixels wide against 24 on a phone.
  Now a unit is never more than 32 CSS pixels (`MAX_PIXELS_PER_UNIT`), so a big
  window shows more world (up to 40 units), and a phone is unchanged.
- **Slowness.** The likely cost is pixels: the graphics card paints every pixel
  of a sharp (high-DPI) screen, which can be 4 to 9 times as many as CSS pixels
  suggest, and blocks overlap, so many are painted more than once. A headless
  software renderer took 3 times as long per frame at 2880 x 1600 pixels as at
  1440 x 800, in line with this. Zooming out also draws more blocks, so the
  pixel budget matters more now. The fix is `pixelRatioFor`: it caps the ratio
  at 2 and the total at about 2.2 million pixels (roughly a 1080p screen), so a
  big sharp window is drawn slightly softer instead of slowly. Add `?fps` to
  the address to show a frames-per-second readout and check on your own device.
- **Keys.** E (the A button) now swings the view round to the right and Q (the
  B button) to the left. The code names are the opposite of what you see: when
  the camera swings right, the world appears to rotate anticlockwise.

## Tests

116 unit tests in all. New: `world.test.ts` (periodic noise, wrapping tiles,
seamless join, chunk maps), `chunkManager.test.ts` (the window, what is built
and kept, shifting) and wrap tests in `hero.test.ts` (off one edge and on at the
other, `wrapShift` reported once, a whole lap, walls across the seam).

## Experiments

1. `?world=5`, then walk right until you come back round. Try `?fps` too.
2. In `chunkManager.ts`, set `LOAD_RADIUS` to 1 and zoom out (`FIT_SIZE` 40 in
   `main.ts`) to see the edge of the loaded world appear and disappear.
3. In `world.ts`, change `DEFAULT_WORLD_CHUNKS` (the design brief guessed 32).
4. In the console (`?debug`): `iso.hero.x = 380` then walk right.
5. Compare the same seed with `?world=5` and `?world=16`: different worlds,
   because the noise is stretched to fit the world's size.

## Known limits

- Every nearby chunk is fully built. The design brief's "unexplored space is a
  bare wireframe grid" and inflating chunks by collecting things is M6.
- The whole world is generated at start-up. At 64 chunks per side that is
  1,536 x 1,536 tiles and takes a noticeable moment.
- Sparkle patterns repeat per chunk shape (positions are seeded by tile number
  within a chunk), which is fine for glints but would show if used for
  something bigger.
- Worlds from earlier milestones (M2 and M3) do not look the same any more: the
  terrain is now stretched to fit a torus.

## What comes next

M5 adds the light "toy-box day" theme and a way to switch themes.
