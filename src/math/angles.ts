// Angle helpers.
//
// All angles in this file are in DEGREES, because they are easier for a human
// to think about ("turn 90 degrees"). Three.js wants RADIANS, so the camera
// code converts at the last moment using `MathUtils.degToRad`.
//
// These are "pure functions": give them the same inputs and they always give
// the same output, and they touch nothing else (no screen, no clock). That
// makes them very easy to test, which is why they live apart from the
// graphics code. See angles.test.ts.

/**
 * Wrap any angle into the range [0, 360).
 *
 * JavaScript's `%` operator keeps the sign of the left-hand side, so
 * `-90 % 360` is `-90`, not `270`. (PHP's `%` behaves the same way.)
 * Adding 360 and taking `%` a second time fixes negative numbers.
 */
export function normaliseDegrees(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

/**
 * The shortest signed turn needed to get from angle `from` to angle `to`.
 * The result is in the range (-180, 180]:
 *   positive = turn one way, negative = turn the other way.
 *
 * Why this matters: going from 350 degrees to 10 degrees is a 20 degree
 * turn forwards, NOT a 340 degree turn backwards. Without this, the camera
 * would spin the long way round whenever it crossed the 0/360 boundary.
 */
export function shortestAngleDelta(from: number, to: number): number {
  let delta = normaliseDegrees(to - from); // now in [0, 360)
  if (delta > 180) delta -= 360; // fold the long way round into a negative turn
  return delta;
}

/**
 * How many degrees apart the snap points are, for a given number of allowed
 * angles. 4 angles -> 90, 8 -> 45, 16 -> 22.5.
 *
 * `0` means "free": any angle at all is allowed, so there is no step size.
 */
export function stepSizeDegrees(angles: number): number {
  return angles > 0 ? 360 / angles : 0;
}

/**
 * Snap a heading to the nearest allowed angle.
 *
 * `angles` is 4, 8 or 16 (the game's levels), or 0 for "free", in which case
 * the heading is only wrapped into [0, 360) and otherwise left alone.
 */
export function quantiseHeading(degrees: number, angles: number): number {
  const step = stepSizeDegrees(angles);
  if (step === 0) return normaliseDegrees(degrees);
  return normaliseDegrees(Math.round(degrees / step) * step);
}

/**
 * Move `current` towards `target` along the shortest path, easing out.
 *
 * Each call covers a fraction of the remaining distance, so the motion starts
 * fast and slows to a stop (an "ease-out"). `rate` is how eager it is, and
 * `dt` is the time since the last frame in seconds.
 *
 * Using `1 - exp(-rate * dt)` rather than a fixed fraction makes the result
 * independent of frame rate: a 144 Hz monitor and a 30 fps phone both take
 * the same wall-clock time to arrive.
 *
 * Once within `snapWithin` degrees it jumps to the target exactly, so the
 * camera comes to a complete rest instead of creeping forever.
 */
export function approachAngle(
  current: number,
  target: number,
  rate: number,
  dt: number,
  snapWithin = 0.01,
): number {
  const delta = shortestAngleDelta(current, target);
  if (Math.abs(delta) <= snapWithin) return normaliseDegrees(target);
  const fraction = 1 - Math.exp(-rate * dt);
  return normaliseDegrees(current + delta * fraction);
}
