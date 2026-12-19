# M1: Isometric stage

**Goal:** swap M0's perspective camera for an orthographic, isometric one, and
let the player turn the view in smooth, snapped 90 degree steps with **A**
(clockwise) and **B** (anticlockwise).

**Done when:** pressing A and B turns the view in smooth 90 degree steps, on a
keyboard and on a phone. Checked by automated browser tests as well as by eye.

> **Note:** this page describes the project as it was at M1. M2 later replaced
> the test blocks (centre cube and pillars) with terrain, so `stage.ts` no
> longer has them; see [`02-seeded-terrain.md`](02-seeded-terrain.md).
> Experiments 6 and 8 below only apply to the M1 version of the stage (look at
> the M1 commit in the git history to try them).

Try it: `npm run dev`, then press the **E** key (pad A) and the **Q** key (pad B) (at M1 these were
**A** and **D**; M3 moved them to free WASD for walking), or tap the round
buttons on a touch screen.

## What changed from M0

```
M0:  spinning cube  +  perspective camera  +  everything in main.ts
M1:  still stage    +  isometric camera    +  small files with one job each
```

| File                      | Job                                                        |
| ------------------------- | ---------------------------------------------------------- |
| `src/main.ts`             | Creates the pieces and connects them (the "wiring")        |
| `src/theme.ts`            | Colours in one place, ready for day/night themes in M5     |
| `src/math/angles.ts`      | Angle maths: wrapping, shortest turn, snapping, easing     |
| `src/math/smoothing.ts`   | Easing for ordinary numbers                                |
| `src/iso/cameraRig.ts`    | The isometric camera and its snapped turning               |
| `src/input/input.ts`      | Keyboard keys to the four pad buttons                      |
| `src/input/touchButtons.ts` | On-screen A and B buttons for touch screens              |
| `src/world/blocks.ts`     | The "box with a glowing outline" building block            |
| `src/world/stage.ts`      | The floor, centre cube, pillars and lights                 |
| `src/**/*.test.ts`        | Unit tests (run with `npm test`)                           |

Splitting code into small files is not tidiness for its own sake. Pure maths
in its own file can be tested in milliseconds without a browser, and when the
camera misbehaves you know which file to open.

## Ideas in this milestone

### 1. Perspective versus orthographic

A **perspective** camera works like an eye: far things look smaller and
parallel lines appear to meet in the distance. An **orthographic** camera does
not shrink anything with distance, so parallel lines stay parallel and a cube
looks the same size wherever it is. That flat, measurable look is the heart of
isometric games.

In Three.js the two classes are `PerspectiveCamera` (M0) and
`OrthographicCamera` (now). Instead of a field of view, the orthographic one is
told directly how many world units to show: `left`, `right`, `top`, `bottom`.

### 2. The isometric angle

A true isometric view puts the camera on the diagonal `(1, 1, 1)` looking at
the origin. The height of that diagonal above the ground is

```
pitch = atan(1 / sqrt(2)) = about 35.264 degrees
```

At that angle the three visible faces of a cube (top, left, right) are equally
foreshortened. Many games use 30 degrees (or a 2:1 pixel ratio) as an easier
approximation; we use the true value because the maths is free.

### 3. The camera turns; the world stands still

When you turn the view, nothing in the world moves. The camera swings round it
like a person walking round a table model. The angle of that swing is the
**yaw** (a turn about the vertical axis). The camera's position is worked out
from two angles with **spherical coordinates**:

```
x = distance * cos(pitch) * sin(yaw)
y = distance * sin(pitch)
z = distance * cos(pitch) * cos(yaw)
```

Yaw starts at 45 degrees, which puts the camera on the `(1, 1, 1)` diagonal.

### 4. Snapped angles: the first "bit level"

The design brief says the hero's directions grow from 4 to 8 to 16 to free as
they level up. The camera follows the same rule from day one: yaw may only rest
on certain **snap points**.

| Angles | Step      | Snap points (yaw, degrees)             |
| ------ | --------- | -------------------------------------- |
| 4      | 90        | 45, 135, 225, 315                      |
| 8      | 45        | 45, 90, 135 ... 360                    |
| 16     | 22.5      | 22.5 apart, always including 45        |
| 0      | free      | anything (M1 turns in 15 degree steps) |

Every pressed turn picks the next snap point as the **target yaw**. The
**current yaw** is what is drawn, and it glides towards the target.

### 5. Easing and frame-rate independence

Each frame the current yaw moves a fraction of the remaining distance. Fast at
first, slowing to a stop: an **ease-out**. The fraction is

```
1 - exp(-rate * dt)
```

where `dt` is the seconds since the last frame. Using `dt` means a 144 Hz
screen and a slow phone take the same real time to finish a turn. (If you used
a fixed fraction per frame, faster screens would turn faster.) `smoothing.ts`
has the plain-number version, `angles.ts` the angle version.

### 6. The wrap-around trap

Angles repeat every 360 degrees. Going from 350 to 10 degrees is a 20 degree
turn forwards, not 340 backwards. `shortestAngleDelta` folds any difference
into the range -180 to 180 so the camera always takes the short way.

JavaScript's `%` operator also surprises people coming from maths: `-90 % 360`
is `-90`, not `270`. `normaliseDegrees` fixes that.

### 7. Input as actions

Game code never asks "was the A key pressed?"; it asks "was A pressed?". One table in
`input.ts` maps keys to the four pad buttons, and touch buttons trigger the
same actions. Later a mouse or gamepad can do the same without touching the
game. The table uses `event.code` (the physical key position) rather than
`event.key` (the character typed), so the layout works on any keyboard.

| Pad button | Key        | Job in M1                   |
| ---------- | ---------- | --------------------------- |
| A          | A          | Turn view clockwise         |
| B          | D          | Turn view anticlockwise     |
| Select     | Shift      | Nothing yet (themes, M5)    |
| Start      | Enter      | Nothing yet (pause)         |

### 8. Fitting any window shape

An orthographic camera has no field of view, so on its own it would show a
different amount of the world on every screen. `resize` instead says "a square
of 20 world units must always be visible" and widens the other direction to
suit the window. Wide screens show more to the sides; tall phones show more
above and below.

### 9. Unit tests

`npm test` runs small checks with Node's built-in test runner, no extra
library. The same `npm test` runs in the deploy workflow, so a broken change
fails before it can go live. Look at `src/math/angles.test.ts`: each test is a
sentence that says what must be true.

One test has a comment about a classic trap: `37.3` came back as
`37.30000000000001`. Computers store decimals in binary, so compare decimals
with "close enough", not "exactly equal".

## Try this

Each experiment is a small edit you can undo. Save the file and the browser
reloads.

1. **Change the turn speed.** In `cameraRig.ts` change `TURN_RATE` from `9` to
   `2`, then `30`. Which feels right for a three-year-old?
2. **Allow more angles.** Visit `http://localhost:5173/?angles=8`, then
   `?angles=16`, then `?angles=0` and press A repeatedly.
3. **Break the isometric look.** Change `ISO_PITCH_DEGREES` to `60` (or `20`).
   The stage is flatter or more top-down.
4. **Zoom without changing the look.** Open `?debug` and in the console run
   `iso.rig.camera.zoom = 2` then `iso.rig.camera.updateProjectionMatrix()`.
   Everything doubles in size and nothing changes shape: that is what
   orthographic means. (To see the opposite, look at the perspective camera in
   M0's `src/main.ts`, in the git history.)
5. **Drive it from the console.** Open `http://localhost:5173/?debug`, then in
   the browser's developer console type `iso.rig.turnClockwise()` or
   `iso.input.trigger('B')`. Try `iso.project(0, 0, 0)` to see where the
   centre of the world appears, in pixels.
6. **Add a pillar (M1 stage only).** In `stage.ts` extend `PILLAR_HEIGHTS`, `corners` and the
   theme's `pillars` colours. Which corner is now the tallest after turning?
7. **Break the short-way rule.** In `approachAngle` replace `shortestAngleDelta`
   with a plain `target - current`, then run `npm test`. Which tests fail?
8. **Add a rim of floor (M1 stage only).** Change `STAGE_SIZE` to 16. What else has to change so
   the whole stage stays on screen? (Hint: `FIT_SIZE` in `main.ts`.)

## What we checked

- Typecheck, unit tests and production build all pass.
- A headless browser confirmed: the glide passes through intermediate angles
  and arrives exactly on 135; the world rotates **clockwise** for A; four
  presses return to the start; held keys and Ctrl+Z are ignored; the stage
  fits wide and tall windows; `?angles=8` steps 45 degrees; the touch buttons
  show only on touch screens and work.
- Not checked: real phones and different browsers; the live deployment.

## What comes next

M2: **seeded terrain.** The flat floor becomes a chunk of procedurally
generated blocks, using a seeded random number generator so the same seed
always makes the same world.
