// Smoothing for ordinary (non-angle) numbers.
//
// For angles use `approachAngle` in angles.ts instead, because angles wrap
// around at 360 and need the shortest-path treatment.

/**
 * Move `current` towards `target`, easing out, independent of frame rate.
 *
 * - `rate`: how eager the movement is (bigger = faster). Roughly, the
 *   distance remaining falls to 37% (1/e) every `1 / rate` seconds.
 * - `dt`: seconds since the previous frame.
 *
 * Why not just `current += (target - current) * 0.1` each frame? Because that
 * moves further per second on a fast screen than a slow one. Scaling by
 * `1 - exp(-rate * dt)` removes that difference.
 */
export function approach(
  current: number,
  target: number,
  rate: number,
  dt: number,
): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}
