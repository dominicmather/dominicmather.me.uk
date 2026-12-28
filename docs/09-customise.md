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

X (key or blue button): use the machine when standing next to it. (There used to
be a small hint pill at the top of the screen; it was removed because the green
chevron and the lit X button already say it.)

## Finding the machine: the green chevron (level 8) and the X button (level 9)

At level 8 a green chevron appears on the level circle pointing to the machine.
It blinks like a metal detector: slowly (2 s per blink) from 30 or more tiles
away, faster as he walks closer (down to 0.2 s), and stays lit once he is in
reach. `beaconPeriod(distance)` in `src/world/machine.ts` is a straight-line
blend between those limits. The X button is hidden until level 9 (when the
machine works) and no longer blinks: it just lights while he is in reach.
The X key still works at any level (at level 8 it makes the machine wobble).

## The compass chevrons (levels 7 and 8)

Three little chevrons orbit the round day / night (Select) button in the top
right corner, which is shown on every device (a computer user can click it as
well as press Shift). They are drawn in one SVG laid over it
(`src/compass.ts`). Each is a ^ shape drawn at the top and turned by a *screen
heading* (degrees clockwise from up the screen, the same numbers the walking
code uses).

- **Red, nearest the button (level 7):** "north", the world diagonal (-1, -1). The
  terrain squares follow the world's x and z axes and the starting camera (yaw 45)
  looks along their diagonal, so plain -z would point up-right at the start;
  this diagonal points straight up the screen there, i.e. diagonally across the
  squares, the way he walks when you press up. Its heading is
  `worldDirectionToHeading(-1, -1, cameraYaw)`, so it always points the same
  way in the world and swings round the button as the view turns.
- **Blue, in the middle (level 7):** `hero.facing`, already a screen
  heading, so it shows which way he faces on the screen.
- **Green, outermost (level 8):** the heading of the machine's direction (the
  nearest copy across the world's seam), also via `worldDirectionToHeading`.
  It blinks (see above).

The chevrons are thin (about 3px lines) with 7 unit legs, and the outermost,
green one reaches 0.89 of a button's width from the button's centre. To keep it
on screen, every control uses one margin from the screen edge, the CSS variable
`--edge` (about 0.39 of a circle plus 1px, never under 14px). The level circle,
walking pad, day / night button, right pad, sound button and compass all use
it, so the layout stays aligned and left-right symmetric; the level circle's
centre is level with the day / night button's centre. `--circle` is sized so
the two pads and both margins still fit on a narrow phone.

`npm run check:layout` (`scripts/check-layout.mjs`, needs Playwright; see the
file header) opens the built game at eight phone sizes, portrait and
landscape, and fails if any control or chevron leaves the screen, any two
controls overlap, or the things that should line up do not.

`worldDirectionToHeading` is the inverse of `screenHeadingToWorld`: if a world
direction is (sin a, -cos a) with a = heading - yaw, then a = atan2(x, -z) and
heading = a + yaw.

Which controls exist at which level is in `src/features.ts` (jump 2, turning 3,
compass 7, machine chevron 8, X button 9); hidden buttons keep their place in
the pad (`visibility: hidden`).
