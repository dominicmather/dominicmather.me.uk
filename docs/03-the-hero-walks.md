# M3: The hero walks

**Goal:** add a hero (a small tetrahedron) who walks over the M2 terrain with
WASD or the arrow keys, turns to face the way he is going, climbs small steps,
and never falls through the world.

**Done when:** he walks around the terrain without falling through. Checked by
unit tests and by a scripted headless-browser walk (64 simulated seconds, no
escape from the chunk, no NaN, always resting on the ground).

Try it: `npm run dev`. **W A S D** or the arrow keys walk. **E** and **Q** turn
the view (they were **A** and **D** until M3, which needed those letters for
walking). On a phone, an arrow pad appears bottom-left beside the round A and
B buttons. Add `?angles=8` to the address to walk diagonally too.

## The two rules you asked for

1. **Controls are screen-relative.** **W** always means "up the screen", **S**
   "down the screen", whichever way the view is turned.
2. **He turns with the view.** In an isometric view "up the screen" is *away*
   from the camera, so **W** shows his back and **S** shows his face. When you
   turn the view while he stands still, he is not moved, but he is turned
   (relative to the world) so that he keeps showing the same side to you.

## What is new

| File | What it does |
| ---- | ------------ |
| `src/hero/direction.ts` | Pure maths: held keys to a screen heading, heading to a world vector, heading to a mesh rotation |
| `src/hero/hero.ts` | The hero's state and one `update(dt, held, yaw)` per frame: move, slide, climb, fall |
| `src/hero/heroMesh.ts` | The drawn tetrahedron, eyes, shadow and walking hop |
| `src/input/input.ts` | Now also tracks which directions are *held* |
| `src/input/touchButtons.ts` | Adds the on-screen arrow pad |
| `src/world/terrain.ts` | Adds `groundUnder`: how high is the ground at this spot? |

## Idea 1: screen headings and world vectors

A **screen heading** is an angle clockwise from "up the screen": 0 up, 90 right,
180 down, 270 left. The camera has a yaw (how far round the world it stands). A
world direction is found by subtracting the yaw:

```
x =  sin(heading - yaw)
z = -cos(heading - yaw)
```

At the starting yaw of 45 degrees, "up" (heading 0) gives
`x = sin(-45) = -0.71`, `z = -cos(-45) = -0.71`: along a world diagonal, which
*looks* straight up the screen. Turn the view 90 degrees and the same key gives
a different world line, which is exactly what screen-relative means.

## Idea 2: facing

His front is the mesh's local +z direction. Rotating a mesh by `r` about the
vertical axis sends +z to `(sin r, cos r)`. We want the front to point at the
world vector above, but looking toward the camera is heading 180, so the
rotation works out to `r = 180 + yaw - heading`. The hero stores his facing as a
*screen* heading, not a world one: that is what makes him turn with the view for
free. Each frame the facing eases towards the wanted heading by the shortest
way round (`1 - exp(-rate * dt)`, the same easing as the camera).

## Idea 3: held keys, not events

Turning the view is an *event* (one press, one turn). Walking is *state*: is the
key down right now? `Input` keeps a set of held directions per source
(keyboard, touch) plus the order they were pressed. Two rules keep it honest:

- **keyup is always honoured**, even with modifiers down, so a key never sticks.
- **blur releases everything**: if the window loses focus mid-walk, the keyup
  never arrives, so we clear the lot.

With 4 angles he moves like a chess pawn: the **latest** held direction wins, and
letting go hands control back to the older key. With 8 or more angles, held keys
are added up (W + D is up-right) and the sum is rounded to the nearest allowed
angle; opposite keys cancel.

## Idea 4: delta time

Distance = speed x time. Each frame moves him `HERO_SPEED * dt`, so he covers the
same ground per second on a 30 Hz phone or a 144 Hz monitor.

## Idea 5: the ground, steps and sliding

The ground under him is the **highest** tile under the four corners of his
footprint (`groundUnder`), so he never clips a block. Before any move we compare
the ground at the new spot with the ground here:

- **rise <= 0.75 (six levels; since M7 this is `JUMPABLE_RISE`, reached by jumping)**: fine, he walks up it.
- **rise > 0.75**: a wall; the move is refused.
- **any drop**: allowed, and he falls (his height eases down quickly).

Moving along x and z *separately* gives **sliding**: walk diagonally into a wall
and you glide along it instead of stopping dead, which feels much kinder to a
small player. His visible height eases towards the ground, but is never allowed
to sink more than 0.2 below it, so a big climb looks like a hop, not a wade.

**Can he get trapped?** A one-off analysis script found every tile reachable from the centre across 20 seeds at the M3 values (6 levels). With 24 levels of 0.125 each, small limits left a few pits. Later work on water and peaks raised the limit to 0.75; see `03b-special-terrain.md`.

## Idea 6: building a tetrahedron

A regular tetrahedron with edge `a` has a base circumradius of `a / sqrt(3)` and
height `a * sqrt(2/3)`. We build it from four triangles in a non-indexed
geometry (each face has its own vertices), which gives flat shading, so every
face is one solid colour and the cyan edge lines match the terrain. The eyes sit
on the front face using **barycentric coordinates**: a point `P = u*A + v*B +
w*C` with `u + v + w = 1` is always inside the triangle ABC, so no fiddly angles
are needed. A soft round shadow disc on the ground helps you see where he is.

## Touch controls

The arrow pad shows only on touch screens (`@media (pointer: coarse)`). Buttons
use *pointer capture*, so sliding a thumb off a button still ends with a release
and he cannot get stuck walking.

## Tests

84 unit tests in all (`npm test`). New: `direction.test.ts` (headings, world
vectors, facing), `hero.test.ts` (walking, facing, steps, walls, sliding, chunk
edge, falling) and `input.test.ts` (held state, press order, blur).

## Experiments

1. In `hero.ts`, set `JUMPABLE_RISE` (was `MAX_STEP_UP`) to 0.125 and see which walls appear.
2. Change `HERO_SPEED` and notice nothing else needs to change (delta time).
3. Swap the key table in `input.ts` to put turning back on A and D.
4. Open `?angles=8` and `?angles=0` and compare how he walks diagonally.
5. Try `?debug` and `iso.advance(1)` in the console to simulate a second.

## Known limits

- The camera does **not** follow him yet; he can walk to the chunk's edge and
  stop. Following and wrapping come with M4.
- At the default zoom he is small. Zoom will be tuned once the camera follows.
- Collision is tile-based (blocks), not for arbitrary shapes.

## What comes next

M4 makes the world wrap: many chunks, a camera that follows him, and walking
off one edge to appear on the opposite side.

## Follow-up: one source for the height step

M3 moved `HEIGHT_STEP` into `terrain.ts`, but a separate edit to the old copy in `terrainMesh.ts` (0.125) was merged alongside it. The terrain was drawn with 0.125 while the hero followed 0.5, so he floated high above the land. Now only `terrain.ts` defines it. Lesson: a number two files both need should live in exactly one.
