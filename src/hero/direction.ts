// Directions and headings: the maths of "which way is he going, and which way
// is he looking?". Everything here is a pure function (no screen, no clock),
// so it is easy to test.
//
// SCREEN-RELATIVE CONTROLS
// ------------------------
// W always means "up the screen", whichever way the view is turned. In an
// isometric view, "up the screen" is AWAY from the camera, so when the view
// turns, the same key sends the hero along a different line of the world.
//
// So we talk about two kinds of direction:
//
//   a SCREEN HEADING : degrees clockwise from "up the screen".
//                      0 = up (away from the camera), 90 = right,
//                      180 = down (towards the camera), 270 = left.
//
//   a WORLD vector   : a direction on the ground in world x and z, which is
//                      what actually moves him.
//
// The camera's yaw (see iso/cameraRig.ts) converts between them.

import { normaliseDegrees, quantiseHeading } from '../math/angles.ts';

/** The four directions the player can hold. */
export type Direction = 'up' | 'down' | 'left' | 'right';

/** The screen heading (degrees clockwise from up) of each direction. */
export const DIRECTION_HEADING: Readonly<Record<Direction, number>> = {
  up: 0,
  right: 90,
  down: 180,
  left: 270,
};

// Each direction as a little arrow on the screen: sideways (right is +) and
// upwards (up is +). Written out as exact numbers, rather than computed with
// sin and cos, so that opposite directions cancel to exactly zero.
const DIRECTION_ARROW: Readonly<Record<Direction, { readonly right: number; readonly up: number }>> = {
  up: { right: 0, up: 1 },
  right: { right: 1, up: 0 },
  down: { right: 0, up: -1 },
  left: { right: -1, up: 0 },
};

/**
 * Work out the screen heading from the directions currently held.
 *
 * @param held    the held directions, oldest press first
 * @param angles  how many headings are allowed: 4, 8, 16, or 0 for free
 *                (the hero's "bits of direction" level from the design brief)
 * @returns       a screen heading in degrees, or null if he should stand still
 *
 * With 4 angles he moves like a chess pawn: straight up, down, left or right,
 * never diagonally. If two keys are down, the one pressed MOST RECENTLY wins,
 * and letting go of it hands control back to the other. With 8 or more angles,
 * held keys are added together, so up + right gives the diagonal.
 */
export function resolveHeading(held: readonly Direction[], angles: number): number | null {
  if (held.length === 0) return null;

  if (angles === 4) {
    const latest = held[held.length - 1];
    return latest === undefined ? null : DIRECTION_HEADING[latest];
  }

  let right = 0;
  let up = 0;
  for (const direction of held) {
    right += DIRECTION_ARROW[direction].right;
    up += DIRECTION_ARROW[direction].up;
  }
  // Opposite keys cancelled out: stand still.
  if (right === 0 && up === 0) return null;

  // atan2(sideways, upwards) gives the clockwise angle from "up". (Note the
  // order: the usual atan2(y, x) measures anticlockwise from "right".)
  const heading = normaliseDegrees((Math.atan2(right, up) * 180) / Math.PI);
  return quantiseHeading(heading, angles);
}

/**
 * Turn a screen heading into a unit vector on the ground, given where the
 * camera is.
 *
 * The camera sits at yaw Y, which puts it at ground direction (sin Y, cos Y)
 * from the middle of the world. "Up the screen" is straight away from it, and
 * "right on the screen" is a quarter turn clockwise from that. Rotating the
 * heading by the yaw gives:
 *     x =  sin(heading - yaw)
 *     z = -cos(heading - yaw)
 * (Check: yaw 0, heading 0 gives (0, -1), which is away from a camera that
 * sits on the +z side.)
 */
export function screenHeadingToWorld(
  headingDegrees: number,
  cameraYawDegrees: number,
): { readonly x: number; readonly z: number } {
  const angle = ((headingDegrees - cameraYawDegrees) * Math.PI) / 180;
  return { x: Math.sin(angle), z: -Math.cos(angle) };
}

/**
 * The rotation about the vertical axis (in degrees) to give the hero's mesh so
 * that it faces a screen heading.
 *
 * The mesh is built with its front towards local +z, and Three.js rotating a
 * mesh by `r` about y turns +z into (sin r, cos r). We want that to equal the
 * world direction from `screenHeadingToWorld`, which works out as
 *     r = 180 + yaw - heading
 *
 * Notice what this says: the HEADING is a screen angle, so it does not change
 * when the view turns; the yaw does. When the camera glides round by some
 * degrees the hero's rotation changes by exactly the same amount, so he turns
 * WITH the view and keeps facing the same way on the screen.
 */
export function facingRotationY(headingDegrees: number, cameraYawDegrees: number): number {
  return normaliseDegrees(180 + cameraYawDegrees - headingDegrees);
}

/**
 * The opposite of screenHeadingToWorld: which SCREEN heading (degrees clockwise
 * from up the screen) points along a world direction (x, z), seen from a
 * camera at `cameraYawDegrees`. The compass chevrons use it.
 *
 * From the formula above, world (x, z) = (sin a, -cos a) with a = heading - yaw,
 * so a = atan2(x, -z) and heading = a + yaw. Result is 0 to 360.
 */
export function worldDirectionToHeading(x: number, z: number, cameraYawDegrees: number): number {
  const angle = (Math.atan2(x, -z) * 180) / Math.PI;
  return normaliseDegrees(angle + cameraYawDegrees);
}
