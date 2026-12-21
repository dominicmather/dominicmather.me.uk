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
//
// (Levels 5 and up, the rest of his body evolution, arrive in later milestones.)
//
// HYSTERESIS. The bits needed to GO UP a level are a little higher than the
// bits below which he DROPS a level. A setback that leaves him just under a
// threshold therefore does not flick him between two levels: he has to fall
// well below it to drop. "Hysteresis" is the engineering word for this
// (a thermostat that switches the heating on at 18 degrees but off at 20 does
// the same job). He can never drop below level 1: there is always a floor.
//
// Pure numbers, no graphics, so it is easy to test.

export const MAX_LEVEL = 4;

/** Bits needed to reach each level (index = level). Level 1 needs none. */
export const LEVEL_UP_BITS: readonly number[] = [0, 0, 20, 60, 140];

/** Bits below which he drops OUT of each level (index = level). Always lower than the way up. */
export const LEVEL_DROP_BITS: readonly number[] = [0, 0, 14, 44, 105];

/** The view angles and walking headings allowed at each level (0 means free). */
const ANGLES_FOR_LEVEL: readonly number[] = [4, 4, 8, 16, 0];

export function anglesForLevel(level: number): number {
  return ANGLES_FOR_LEVEL[clampLevel(level)] as number;
}

export function clampLevel(level: number): number {
  return Math.min(MAX_LEVEL, Math.max(1, Math.round(level)));
}

/**
 * The level he should be at, given his bits and the level he is at now.
 * Rises while the bits reach the next level's threshold; falls while they are
 * below this level's drop line.
 */
export function levelAfterBits(bits: number, level: number): number {
  let current = clampLevel(level);
  while (current < MAX_LEVEL && bits >= (LEVEL_UP_BITS[current + 1] as number)) current++;
  while (current > 1 && bits < (LEVEL_DROP_BITS[current] as number)) current--;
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
