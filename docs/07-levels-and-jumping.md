# M7: Levels and jumping

**Goal:** bits become a level that changes how he moves, looks and turns the
view. A jump replaces the old fixed step-up limit. Friendly setbacks can take
bits (and so a level) away, gently.

**Done when:** levels change smoothly and never fail. Checked in a headless
browser: 40, 110 and 220 bits reach levels 2, 3 and 4 and each turns the view in
smaller steps (90, 45, 22.5 degrees, then free); the body morphs; the
Y key and Y button jump about 0.97 and land exactly; a glitch costs a third of the
purse once; repeated setbacks never take him below level 1 or below 0 bits;
reload restores bits, level and used-up glitches.

## Levels (`src/levels.ts`)

| Level | Bits to reach | Directions and view angles | Body | Corners |
| ----- | ------------- | -------------------------- | ---- | ------- |
| 1 | 0 | 4 | tetrahedron | 4 |
| 2 | 40 | 8 | cube | 8 |
| 3 | 110 | 16 | tesseract (cube in a cube) | 16 |
| 4 | 220 | free | sphere | no limit |

More levels (the rest of the body evolution) come in later milestones.

**Hysteresis.** Dropping out of a level needs fewer bits (14, 44, 105) than
reaching it. Without that gap a setback that leaves him just under a
threshold would flick him between two bodies. This is what a thermostat does
(on at 18, off at 20). He can never drop below level 1.

With keys only, free movement still has 8 walking headings, but because the
camera turns in finer steps, the headings in the WORLD get finer too.

## Jumping (`src/hero/hero.ts`)

The fixed step limit (he could simply walk up 0.75) is gone:

- `AUTO_STEP` 0.25 (2 levels): the stairs he can walk up.
- Jump: speed `JUMP_SPEED` 5.2, gravity `GRAVITY` 14, so he rises
  `v squared / 2g` = about 0.97 (nearly 8 levels), hanging in the air for about
  0.74 s. Press Y, or the Y button on a touch screen.
- `JUMPABLE_RISE` 0.75: the rise the WORLD promises is climbable. Spawn finding
  and collectible placement use it, so every shape stays reachable (the number
  is unchanged from M3 to M6, so saves keep working).
- While airborne the step rule measures from his FEET, so a jump lets him land
  on a ledge; he still cannot jump into water or onto a peak.
- Walking off a ledge more than 0.3 high is a fall under gravity.
- A jump pressed 0.12 s before landing still counts (a "jump buffer").

The height formula `y += v*dt - g*dt*dt/2` is exact for constant gravity, so a
jump is the same height at 30 or 144 frames a second. The simpler
`vy -= g*dt; y += vy*dt` loses a few per cent of height at low frame rates; a
unit test caught that.

## Morphing and bursts

`heroMesh.ts` builds all four bodies once and shows one. On a level change the
old body shrinks, then the new one springs up with an overshoot
(`easeOutBack`). `src/fx/celebration.ts` is a small particle system: a fixed
pool of 96 dots, each with position, velocity and life, moved with plain
physics and drawn as round fading `Points`. A level up fires coloured
confetti; a drop fires a few soft blue dots drifting down and in. Never red.

## Friendly setbacks (`src/world/glitches.ts`)

Glitches are flickering blocks, placed by hashing tiles just like collectibles
(about 2 per chunk, never within 14 tiles of the start). Touching one costs a
third of the purse (at least 6, never more than he holds), then it pops and is
gone for good. Jump over them! The HUD dims softly rather than flashing red.

## HUD and saving

The top-left HUD shows one circle: the level number in large type with the bits (◆) below it in smaller type. A ring round the circle fills clockwise (an SVG circle drawn with `stroke-dasharray` and `stroke-dashoffset`); a full turn completes the level. The
save gains `level` and `glitches` (both optional on load, so M6 saves still
work); level is saved because with hysteresis the same bits can mean two levels.

## The touch pad

The right-hand buttons copy the walking pad's plus shape, laid out like a
classic console pad: Y (yellow, jump) on top, X (blue, no job yet) left, A (red,
turns the view anticlockwise) right and B (green, clockwise) below, each with a
small curved arrow drawn as SVG. All ten round
controls (the eight pad buttons, Select and the grey disc of the level circle; the yellow ring sits outside it) share one size, `--circle`, which shrinks on narrow phones so the two
pads never touch (44 pixels at 320 wide).

## Experiments to try

1. Change `JUMP_SPEED` to 7 and see what he can climb.
2. Make `LEVEL_UP_BITS` tiny (`[0, 0, 2, 4, 6]`) to see every body at once.
3. Add `?angles=4` to force 4 directions whatever the level.
4. Set `GLITCH_DENSITY` to `0.05` for a glitchy world.
