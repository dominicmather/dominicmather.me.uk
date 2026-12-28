# M8: Body evolution

**Goal:** the hero grows through all eleven levels, with a new body at each, and
the day and night modes that follow the clock unlock at level 5.

**Done when:** each form appears at its level and morphs smoothly into the next.
Checked in a headless browser: bits climb through levels 2 to 11; exactly one
body is visible at a time; setbacks from level 9 or above set him down at level
8 and never lower, even with an empty purse; that floor survives a reload; Select
cycles night, day, follow, oppose once level 5 has been reached; follow and
oppose give the right look at noon and at 22:00; no console errors.

## The levels

| Level | Body | Notes |
| ----- | ---- | ----- |
| 1 to 4 | tetrahedron, cube, tesseract, sphere | from M7 |
| 5 | octahedron | 8 triangle faces |
| 6 | dodecahedron | 12 pentagon faces; unlocks follow and oppose |
| 7 | icosahedron | 20 triangle faces |
| 8 | sphere | the machine appears in M9 |
| 9 | octahedron head spinning on a dodecahedron body | |
| 10 | icosahedron body, legs of two cubes, octahedron shoulders, cube hands, sphere head | arms and legs swing as he walks |
| 11 | the same figure | free play; nothing left to climb |

Bits needed to reach each level (`LEVEL_UP_BITS` in `src/levels.ts`): 40, 110,
220, 340, 480, 640, 830, 1050, 1300, 1600 for levels 2 to 11 (spread out later in the follow-up tweak so levels 2 to 4 are not reached too quickly). These are a first
guess to tune in play. About 2,500 bits sit in the whole world, so level 11 is a
long game, not a quick one.

## Idea 1: stand a solid on a face

Three.js builds an octahedron with a corner pointing up, but a toy sits on a flat
face. `restOnFace` takes the first triangle of the solid, works out which way it
points (the *normal*, from a cross product of two edges) and turns the whole
shape so that direction points straight down. The turn is a **quaternion**, a
compact way to store a rotation, built with `setFromUnitVectors(from, to)`: "the
turn that takes this direction to that one". Then it lifts the shape so its
lowest point touches the ground.

## Idea 2: eyes by firing a ray

On the tetrahedron the eyes were placed by hand using barycentric coordinates.
That does not scale to three more solids. Instead `frontSurface` fires a ray
backwards (towards -z) from in front of the shape at the height and sideways offset
wanted, with a **Raycaster**. The first hit gives the exact point on the surface
and the face's normal, so an eye sits flat on any shape. The same trick is how a
game works out what you clicked on.

## Idea 3: parts hung from pivots (a scene graph)

The level 10 figure's arms and legs are not moved by hand each frame. Each limb is
a `Group` positioned at the shoulder or hip, with its blocks hanging below it.
Rotating that one group swings the whole limb, because **children move with their
parent**. `sync` only sets `rotation.x` on four pivots from the walk cycle
(legs against arms, left against right). The level 9 head works the same way: a
`Group` around the head that turns a little every frame.

Eyes on the spinner stay on its body: eyes on a spinning head would be facing
away half the time.

## Idea 4: the level 8 floor

Until he has reached level 9, setbacks step him down one level at a time, as in M7.
Once he has been to level 9 or higher, `levelAfterBits` takes the highest level
ever reached into account: a setback from 9, 10 or 11 sets him straight down at
level 8, and he never falls below it. `Progress.highest` remembers it and it is
saved (`highest` in the save file; saves without it still load, treated as "the
level he is at").

## Idea 5: modes and themes

A **mode** is what the player picked; a **theme** is the look it gives right now
(`src/themeMode.ts`). `night` and `day` always give themselves. `follow` gives day
between 07:00 and 19:00 by the device's clock and night otherwise; `oppose` is the
reverse. main.ts looks again every 20 seconds so the look changes by itself at the
turn of the day. The modes unlock from the HIGHEST level reached, so a setback never
takes them away. On a touch screen yellow marks inside the Select button
show the clock mode: curved arrows left and right for follow, straight arrows left and
right of the half-and-half icon for oppose (`makeModeMarks` in `touchButtons.ts`).

Try it: `?theme=follow` or `?theme=oppose` starts in that mode, and `?hour=22`
pretends the clock says 22:xx (`?debug` is only needed for the browser console).

## Where things are

| File | What it does |
| ---- | ------------ |
| `src/levels.ts` | 11 levels, thresholds, the level 8 floor |
| `src/hero/heroMesh.ts` | the new bodies, limbs and spinning head |
| `src/themeMode.ts` | modes, the clock rule, unlocking |
| `src/themeStore.ts` | remembers the chosen mode |
| `src/progress.ts`, `src/save.ts` | the highest level reached, saved |
