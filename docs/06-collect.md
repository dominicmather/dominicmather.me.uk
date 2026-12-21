# M6: Collect

**Goal:** shapes to collect, a purse that keeps them, and a save so closing
the tab does not lose anything. Later milestones spend the purse on customising
the hero at the machine.

**Done when:** collected shapes add to the purse, which is still there after a
reload. Checked in a headless browser: walking onto a shape adds its face
count to the counter, a shape cannot be taken twice, a reload restores bits,
position and taken shapes, a damaged save is ignored and `?reset` clears it.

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

About one walkable tile in 80 holds one: roughly seven per chunk. The counter
(top-left) only goes up for now. What the bits do (levels, the machine) comes
later.

## What is new

| File | What it does |
| ---- | ------------ |
| `src/world/collectibles.ts` | Where every shape is, by hashing the tile: `CollectibleField` |
| `src/world/collectibleMesh.ts` | Draws a chunk's shapes: one `InstancedMesh` per kind, spun and bobbed every frame |
| `src/world/chunkManager.ts` | Builds each chunk's shapes along with its terrain |
| `src/progress.ts` | The purse: bits and the set of taken shapes |
| `src/save.ts` | Versioned, validated `localStorage` save |
| `src/hud.ts`, `src/style.css` | The bit counter |
| `src/hero/spawn.ts` | `labelRegions` (the flood fill) is shared: spawn and collectibles use it |

## Idea 1: placing things without storing them

We never keep a list of where shapes are. `CollectibleField.at(column, row)`
asks a **hash** (a repeatable scramble, see `hashToUnit`) about that tile. If
the number is below `DENSITY` there is a shape there, and a second hash picks
the kind from the weights. Same seed, same shapes, on any device, forever.
What we *do* save is the short list of ids already taken.

Shapes are placed only in the biggest connected walkable region, found by the
same flood fill the spawn finder uses, so every shape can be reached on foot.

## Idea 2: saving

`localStorage` holds text per site. The save is one small JSON string per
world, and three habits make it safe:

1. **Version it** (`version: 1`), so a future change can recognise old saves.
2. **Validate on load.** Every field is checked (right type, in range). One bad
   field means "no save", never a crash.
3. **try / catch** every storage call; private windows and full disks throw.

The save is written when something is collected, every 5 seconds, and when the
tab is hidden or closed (the reliable moment on phones). Change the seed or
world size and you get a different save, because both are in the key.

## A feature we tried and dropped

The first M6 also made chunks "inflate" out of a bare grid round what you
collected, and "deflate" far away, to keep the amount drawn small. Play-testing
showed the edge of the inflated land was visible and the world felt smaller, so
it was removed: the whole world is always there, and the chunk loader (M4)
already keeps the amount drawn bounded. Old saves that mention inflated chunks
still load; that part is ignored. Removing a feature cleanly is worth
practising too: the `Inflation` class, its flat-floor level, its tests, and the
ChunkManager plumbing all went, and the compiler pointed at every leftover.

## Zoom

The same play-test found the hero and shapes too small, so the view is zoomed
in about a third (`FIT_SIZE` 12 and `MAX_PIXELS_PER_UNIT` 44 in `main.ts`).
The loaded chunks still reach well past the screen edge.

## Experiments to try

1. Change `DENSITY` in `collectibles.ts` to `0.05` and see a crowded world.
2. Change `RADIUS` in `collectibleMesh.ts` to make the shapes bigger or smaller.
3. Open the console with `?debug` and look at `iso.progress.bits`.
4. Corrupt the save: `localStorage.clear()`, or edit it, then reload.
