# M2: Seeded terrain

**Goal:** replace M1's test blocks with real terrain: one 16 by 16 chunk of
blocky hills, valleys and plateaus, generated from a **seed**.

**Done when:** the same seed always builds the same terrain. This is checked
three ways: unit tests on the data, a "golden" fingerprint test, and a browser
test that loads the page twice and compares the two pictures pixel for pixel.

Try it: `npm run dev`, then add a seed to the address:
`http://localhost:5173/?seed=volcano`, `?seed=zebra`, `?seed=anything you like`.
With no seed you get the default world, `dominic`.

## What changed from M1

| File                        | Job                                                           |
| --------------------------- | ------------------------------------------------------------- |
| `src/math/seed.ts`          | Turn a word into a number (`hashSeed`)                        |
| `src/math/noise.ts`         | Seeded, smooth randomness: value noise and fractal noise      |
| `src/world/terrain.ts`      | The terrain DATA: a grid of whole-number heights              |
| `src/world/terrainMesh.ts`  | Draw that data as 256 instanced blocks plus glowing outlines  |
| `src/world/stage.ts`        | Now builds terrain, a ground sheet and a grid (test blocks gone) |
| `src/theme.ts`              | `blocks` replaced by a colour per height level                |
| `src/main.ts`               | Reads `?seed=`, generates the terrain, hands it to the stage  |

The key design decision is the split between **data** (`terrain.ts`, no
graphics at all) and **drawing** (`terrainMesh.ts`). The world is a grid of
numbers; the blocks are just one way to look at it. That is what lets us test
the world without a browser, and later save it, share it, or draw it as a
wireframe.

## Ideas in this milestone

### 1. Why not `Math.random()`?

`Math.random()` gives a different answer every call and cannot be seeded in
JavaScript. Terrain needs numbers that are

1. **repeatable**: same seed, same place, same answer, every time; and
2. **smooth**: neighbouring places get similar answers, so you get hills
   rather than a field of random spikes.

Noise functions give both.

### 2. Seeds and hashing

People like seeds to be words (`volcano`); maths needs a number. `hashSeed`
scrambles any text into a 32-bit number using **FNV-1a**, a classic hash:
start from a fixed number, and for each character XOR it in and multiply by a
big prime. Same text, same number, always; but "cat" and "cut" end up nowhere
near each other.

Two JavaScript details are worth knowing, and both are explained in the code:

- `Math.imul` multiplies as 32-bit integers. A plain `*` on large numbers
  silently loses precision because JavaScript numbers are 64-bit floats.
- `>>> 0` turns the result into an unsigned number (no negatives).

### 3. Value noise

Imagine a grid of whole-number points, each given a fixed random value from a
**hash of its coordinates and the seed**. For a position between grid points,
blend the four surrounding corner values, easing the blend with
`smoothstep` (`t * t * (3 - 2 * t)`) so the hills are round rather than
creased along the grid lines.

The crucial property: the answer for a point depends only on
`(seed, x, y)`. Nothing is remembered between calls, so any part of the world
can be generated on its own, in any order.

### 4. Fractal noise (octaves)

One layer of noise gives gentle, uniform lumps. Real terrain has big
mountains with smaller hills on them with smaller bumps on those. **Fractal
noise** adds several layers together, each **twice as detailed and half as
strong** as the last. Each layer is called an **octave** (as in music, each
doubles the frequency). We use three.

### 5. From noise to blocks

`generateHeightMap` samples fractal noise at the middle of each tile, stretches
the result away from the middle (raw noise clusters around 0.5 and would give
mostly one height), and slices it into six whole-number **levels**. The tile's
height in world units is `(level + 1) * 0.5`, so even the lowest ground is a
visible slab.

### 6. Chunks are just windows on one world

`generateHeightMap(seed, size, originX, originZ)` takes an **origin**. Ask for
a block starting at world tile (8, 0) and the tiles you get are exactly the
ones a bigger block would have had there. A unit test proves it. This is the
foundation for M4: many chunks, each built independently, that join up with
no seams because they are all views of the same infinite noise.

### 7. Instancing: 256 blocks, 4 draw calls

A **draw call** is one instruction to the graphics card ("draw this"). They
are expensive, so games try to use few. One mesh per tile would be 256 calls.
An `InstancedMesh` says "draw this box shape 256 times, with these
positions, heights and colours" in a single call. The browser check reads
Three.js's own counter and sees 4 draw calls in total for the whole scene.

Each instance has a 4x4 **matrix** describing where it goes and how it is
scaled (one wide, `height` tall, one deep) and its own **colour**, picked from
the theme's palette by level. The box geometry is shifted up by half a unit so
its bottom face is at height 0; scaling it taller then grows it upwards.

The outlines are a second object, a single `LineSegments` holding all 8
visible edges of every tile (four round the top, four down the sides) in one
buffer.

### 8. Golden tests

`terrain.test.ts` ends with a **golden** (or "snapshot") test: it pins the
exact first two rows of the default world. If you change the noise, the hash
or the terrain settings, it fails, because **the default world has changed**.
That is fine if you meant it (update the numbers), and a bug if you did not.
It matters because later every saved game and shared seed depends on
"the same seed means the same world".

### 9. Testing a drawing without a person looking at it

The browser check loads the page twice with the same seed and compares the two
screenshots byte for byte; they match. A different seed gives a different
picture. It also confirms the whole chunk stays on screen at all four turn
angles in wide, tall and phone-shaped windows. (This works because nothing in
the scene moves yet, so every frame is identical. Once the hero walks around
we will compare data rather than pixels.)

## Try this

Save a file and the browser reloads. Each experiment is a small edit you can
undo.

1. **Meet other worlds.** Try `?seed=a`, `?seed=b`, `?seed=hello`,
   `?seed=Hello` (capital H). Is a one-letter change a small or a big change?
2. **Change the hill size.** In `terrain.ts` change `TILES_PER_BUMP` from `7`
   to `3`, then `15`. What do very busy and very smooth worlds feel like to walk
   around in?
3. **Change the detail.** Set `OCTAVES` to `1`, then `6`. What does each
   layer add?
4. **Change the contrast.** Set `CONTRAST` to `1` (the default noise squeezes
   into the middle levels), then `4`. Count how many levels are used.
5. **More or fewer heights.** Change `LEVELS` to `3` or `12`. (Update the theme
   palette to match: which colour does a level with no colour fall back to?)
6. **Recolour.** Edit the six colours in `theme.ts`. Try making the lowest
   level bright and the highest dark. Does height still read clearly?
7. **Peek at the data.** Open `?debug&seed=volcano` and in the console type
   `iso.terrain.levels`. It is a plain list of 256 numbers. Try
   `iso.renderer.info.render.calls`.
8. **Break repeatability on purpose.** In `fractalNoise2` replace
   `valueNoise2(seed + octave, ...)` with a version that adds
   `Math.random()`. Reload twice; run `npm test`. Which tests fail, and why?
9. **See why octaves need different seeds.** Change `seed + octave` to just
   `seed`. The layers now line up and you get a bigger copy of the same lump.
10. **Skip the instancing.** Rewrite `buildTerrainMesh` to make 256 separate
    `Mesh` objects and compare `iso.renderer.info.render.calls`.

## What we checked

- Typecheck, 39 unit tests and the production build pass.
- A headless browser confirmed: the default seed gives the golden first row;
  loading twice gives identical terrain data and a pixel-identical picture; a
  different seed gives different terrain and a different picture; an empty
  `?seed=` falls back to the default; the whole chunk is visible at all four
  turn angles in four window shapes; the scene uses 4 draw calls; no console
  errors.
- Not checked: real phones, other browsers, performance on slow devices, the
  live deployment.

## Limits we know about (and are fine with for now)

- **Value noise has a faint grid look.** Its features can line up with the
  grid in a slightly boxy way. Smoother alternatives are Perlin and simplex
  noise. For blocky terrain the difference is hard to see, and value noise is
  the easiest to understand and to make seamless.
- **The edges do not wrap yet.** The chunk simply ends. M4 makes noise repeat
  so walking off one side arrives at the other.
- **No water, trees or props.** Just ground. Gameplay objects come with the
  hero (M3) and collectibles (M6).

## What comes next

M3: **the tetrahedron walks.** A hero shape on the terrain, driven by the
arrow keys and W, A, S, D, and standing on the right height as it moves. Note
that A and D are already the view-turn keys, which the PR for the key change
flagged: that choice needs settling first.
