// LEVELS: how far the hero has grown.
//
// The bit counter (his purse of collected bits) decides his level. Each level
// changes how finely he can walk and how finely the camera turns, and what
// shape his body is (see the design brief):
//
//   level 1   4 directions and view angles    tetrahedron  (4 corners)
//   level 2   8                               cube         (8 corners)
//   level 3   16                              tesseract    (16 corners: a cube in a cube)
//   level 4   free                            sphere
//   level 5   free                            octahedron   (8 faces)
//   level 6   free                            dodecahedron (12 faces)
//   level 7   free                            icosahedron  (20 faces)
//   level 8   free                            sphere again
//   level 9   free                            octahedron head spinning on a dodecahedron body
//   level 10  free                            the full figure: icosahedron body, legs, shoulders, hands, head
//   level 11  free                            free play: the same figure, and nothing left to climb
//
// (The machine that spends bits on colours and shapes arrives in M9.)
//
// HYSTERESIS. The bits needed to GO UP a level are a little higher than the
// bits below which he DROPS a level. A setback that leaves him just under a
// threshold therefore does not flick him between two levels: he has to fall
// well below it to drop. "Hysteresis" is the engineering word for this
// (a thermostat that switches the heating on at 18 degrees but off at 20 does
// the same job). He can never drop below level 1: there is always a floor.
//
// THE LEVEL 8 FLOOR. Once he has been to level 9 or higher, the floor rises:
// from then on a setback that costs him level 9, 10 or 11 sets him down at
// level 8 (not one level at a time), and never lower. He keeps what he has
// earned. The highest level he has ever reached is remembered (and saved) so
// the floor survives a reload.
//
// Pure numbers, no graphics, so it is easy to test.

export const MAX_LEVEL = 11;

/** The first level that raises the floor: having been here, he never drops below FLOOR_LEVEL again. */
export const MASTERY_LEVEL = 9;

/** The level a setback sets him down at once he has reached MASTERY_LEVEL. */
export const FLOOR_LEVEL = 8;

/** Bits needed to reach each level (index = level). Level 1 needs none. */
export const LEVEL_UP_BITS: readonly number[] = [0, 0, 40, 110, 220, 340, 480, 640, 830, 1050, 1300, 1600];

/** Bits below which he drops OUT of each level (index = level). Always lower than the way up. */
export const LEVEL_DROP_BITS: readonly number[] = [0, 0, 28, 85, 175, 270, 400, 550, 710, 880, 1100, 1350];

/** The view angles and walking headings allowed at each level (0 means free). */
const ANGLES_FOR_LEVEL: readonly number[] = [4, 4, 8, 16, 0, 0, 0, 0, 0, 0, 0, 0];

export function anglesForLevel(level: number): number {
  return ANGLES_FOR_LEVEL[clampLevel(level)] as number;
}

export function clampLevel(level: number): number {
  return Math.min(MAX_LEVEL, Math.max(1, Math.round(level)));
}

/** The lowest level he can fall to, given the highest level he has ever reached. */
export function floorForHighest(highest: number): number {
  return highest >= MASTERY_LEVEL ? FLOOR_LEVEL : 1;
}

/**
 * The level he should be at, given his bits, the level he is at now, and the
 * highest level he has ever reached (default: none yet).
 *
 * Rises while the bits reach the next level's threshold. Falls when the bits
 * are below this level's drop line: one level at a time up to level 8, but
 * from level 9 or above straight down to level 8. Never below the floor.
 */
export function levelAfterBits(bits: number, level: number, highest = 1): number {
  let current = clampLevel(level);
  const floor = floorForHighest(Math.max(highest, current));
  while (current < MAX_LEVEL && bits >= (LEVEL_UP_BITS[current + 1] as number)) current++;
  if (current >= MASTERY_LEVEL && bits < (LEVEL_DROP_BITS[current] as number)) current = FLOOR_LEVEL;
  while (current > floor && bits < (LEVEL_DROP_BITS[current] as number)) current--;
  return current;
}

/** The level for a given purse with no history (a fresh start or old save). */
export function levelForBits(bits: number): number {
  return levelAfterBits(bits, 1);
}

/** How far through the current level he is, 0 to 1 (1 at the top level), for the meter. */
export function meterFraction(bits: number, level: number): number {
  if (level >= MAX_LEVEL) return 1;
  const from = LEVEL_UP_BITS[level] as number;
  const to = LEVEL_UP_BITS[level + 1] as number;
  return Math.min(1, Math.max(0, (bits - from) / (to - from)));
}
