# M6: Collect and inflate

**Goal:** shapes to collect, a bit counter, and a world that grows where you
play and fades back where you have been. Plus a save, so closing the tab does
not lose anything.

**Done when:** collecting grows the world and old areas fade back. Checked in a
headless browser: walking onto a shape adds its face count to the counter,
the chunks round it rise out of the floor, a budget of solid chunks is never
exceeded (the furthest ones sink away), the hero's surroundings never sink, a
shape cannot be taken twice, and a reload restores bits, position, taken
shapes and risen chunks. A damaged save is ignored and `?reset` clears it.

Try it: `npm run dev`, walk onto a spinning shape. `?reset` starts again.

## The shapes

Each is one of the five Platonic solids, worth as many **bits** as it has faces:

| Shape | Faces = bits | How common |
| ----- | ------------ | ---------- |
| Tetrahedron | 4 | 40 in 110 |
| Cube | 6 | 28 |
| Octahedron | 8 | 18 |
| Dodecahedron | 12 | 10 |
| Icosahedron | 20 | 4 (the big prize) |

About one walkable tile in 80 holds one: roughly seven per chunk.

There is no way to lose bits. The counter (top-left) only goes up. What the
bits *do* (levels, direction bits, health) is M7.

## What is new

| File | What it does |
| ---- | ------------ |
| `src/world/collectibles.ts` | Where every shape is, by hashing the tile: `CollectibleField` |
| `src/world/collectibleMesh.ts` | Draws a chunk's shapes: one `InstancedMesh` per kind, spun and bobbed every frame |
| `src/world/inflation.ts` | Which chunks are solid, the grow/sink animation, the budget |
| `src/world/chunkManager.ts` | Builds meshes only for chunks that have risen, and scales them up out of the floor |
| `src/progress.ts` | Bits and the set of taken shapes |
| `src/save.ts` | Versioned, validated `localStorage` save |
| `src/hud.ts`, `src/style.css` | The bit counter |
| `src/hero/spawn.ts` | `labelRegions` (the flood fill) is now shared: spawn and collectibles use it |

## Idea 1: placing things without storing them

We never keep a list of where shapes are. `CollectibleField.at(column, row)`
asks a **hash** (a repeatable scramble, see `hashToUnit`) about that tile. If
the number is below `DENSITY` there is a shape there, and a second hash picks
the kind from the weights. Same seed, same shapes, on any device, forever.
What we *do* save is the short list of ids already taken.

Shapes are placed only in the biggest connected walkable region, found by the
same flood fill the spawn finder uses, so every shape can be reached on foot.

## Idea 2: flat tiles are a real kind of ground

`Inflation` wraps the `World` and is itself a `TileSource`. Ask it for a
tile's level and it answers with the real level if the chunk is solid, or
`FLAT_LEVEL` (-1, whose height is exactly 0) if not. So the hero, who only talks
to a `TileSource`, just walks on whatever is there: bare floor in the
un-inflated parts. Nothing in `hero.ts` had to learn about inflation.

## Idea 3: rules switch instantly, pictures take a second

Every chunk has a `solid` flag (what the rules see) and an animation number
`t` (0 flat, 1 full height, eased with a smoothstep). Inflating sets `solid`
at the start and `t` climbs over 1.2 s; deflating clears `solid` at once and `t`
falls over 1.0 s. The picture is just the terrain group scaled in height
(`scale.y = amount`), so it rises out of the always-present grid with no extra
geometry.

Two safety rules keep a child out of trouble:

- A chunk is never inflated while the hero is standing in it (it could put
  him in a lake); it waits until he steps out.
- The budget (`MAX_INFLATED`, 14 of 64 chunks) deflates the furthest chunks
  first, never the 3 x 3 round the hero and never one still growing.

## Idea 4: a performance budget

A phone cannot draw an unlimited world. Rather than hope, we set a number, 14
solid chunks, and enforce it. Meshes exist only for chunks that have risen
(`ChunkManager` drops a chunk once it has finished sinking). Test it:
`?fps`, collect lots, and watch the draw-call count stay small.

## Idea 5: saving

`localStorage` holds text per site. The save is one small JSON string per
world, and three habits make it safe:

1. **Version it** (`version: 1`), so a future change can recognise old saves.
2. **Validate on load.** Every field is checked (right type, in range). One bad
   field means "no save", never a crash.
3. **try / catch** every storage call; private windows and full disks throw.

The save is written when something is collected, every 5 seconds, and when the
tab is hidden or closed (the reliable moment on phones). Change the seed or
world size and you get a different save, because both are in the key.

## Experiments to try

1. Change `DENSITY` in `collectibles.ts` to `0.05` and see a crowded world.
2. Set `MAX_INFLATED` to 9 and watch old areas sink as soon as you move on.
3. Make `INFLATE_SECONDS` 4 for a slow, dramatic rise.
4. Open the console with `?debug` and try `iso.inflation.inflateAround(0, 0)`.
5. Corrupt the save: `localStorage.clear()`, or edit it, then reload.
