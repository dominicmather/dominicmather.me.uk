# M9: Customise

**Goal:** a machine stands in the world. From level 9 he can spend bits there
to dress his body parts in colours and gradients, and from level 10 to change
their shapes.

**Done when:** (checked in a headless browser) the machine is hidden before
level 8, appears at level 8 and only wobbles when X is pressed, opens a panel
at level 9, buying a colour or gradient takes its price from the purse and
wears it, level 10 adds a row of shapes, the choices survive a reload, and
there are no console errors.

## The rules (`src/customise.ts`)

- Level 8: the machine appears and shows what it wants. It does not work yet.
- Level 9: solid colours (30 bits) and gradients (60 bits) for head and body.
- Level 10: the same for shoulders, hands and legs too, plus shapes (90 bits).
- Level 11: free play, everything open.
- One purse. He may never spend more than **half** of what he has, and never
  so much that he would **fall below his current level's drop line** (the
  `LEVEL_DROP_BITS` from M7). `spendLimit(bits, level)` is that sum, so
  shopping can never cost him a level.
- Things are bought once and are then free to reuse on any part. The theme
  colour (the circular-arrow swatch) is always free.
- Looks are kept when he drops back to level 8 (he is a plain sphere there)
  and come back as he regrows. Levels 1 to 8 always use the theme colour.

Prices are a first guess to tune in play.

## How it is built

**Per-part materials.** `heroMesh.ts` used to share one material between every
piece of the body. Now each part (`head`, `body`, `shoulders`, `hands`,
`legs`) owns a material so it can be painted separately.

**Gradients are vertex colours.** A gradient is not a texture: each corner
(vertex) of a shape stores its own colour, and the graphics card blends between
corners. `paintGradient(geometry, top, bottom)` writes a `color` attribute where
colour depends on the vertex's height, then the material is told
`vertexColors = true`. A solid colour just sets `material.color`.

**Swapping shapes without changing size.** `shapeGeometry(shape, height)` builds
the requested polyhedron, centres it and scales it uniformly so it is exactly
the part's fixed height. Polyhedra are stood on a face so they sit on the
ground. Spheres hide their edge lines because the lines would be a mess.

**Eyes follow the head.** After the head's shape changes the eyes must sit on
its new front surface. `frontSurface` casts a ray at the mesh and converts the
hit point through the frame's `matrixWorld`, which also works once the hero is
in the scene and moving.

**The machine is solid without new walking code.** `MachineBlockedMap` wraps
the world as a `TileSource`. Once the machine is there it reports its tile as a
peak level, and the hero already knows he cannot walk into a peak. Only the
hero uses the wrapped map; drawing and collectibles use the real one. It is
switched on only when he is not standing on that tile, so he is never trapped.

**Where it stands.** `findMachineSite` searches rings of tiles outwards from the
start (5 to 30 tiles away) for the first flat, dry tile in the biggest
walkable region with nothing else on it. No randomness, so it is the same for
everyone with the same seed.

**The panel pauses the game.** While open, walking and jumping are ignored and
the camera is offset (`setViewOffset`) so he stays visible above the panel. A,
B, Start, Escape and the big tick close it.

## Controls

X (key or blue button): use the machine when standing next to it. A small pill
at the top shows when he is near (X and a diamond when it works, X and L9 when
it is not ready yet).

## The X button as a beacon (tweak)

On a touch screen the X button is hidden until level 9, when the machine works.
Then it blinks like a metal detector: slowly (2 s per blink) from 30 or more
tiles away, faster as he walks closer (down to 0.2 s), and stays lit once he is
within reach and can press it. `beaconPeriod(distance)` in `src/world/machine.ts`
is a straight-line blend between those limits and is unit tested; `updateBeacon`
in `main.ts` counts blinks with a phase that advances by `dt / period` each
frame, so the speed changes smoothly with no jumps. The X key still works at
any level (at level 8 it makes the machine wobble).
