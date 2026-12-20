// The isometric camera, and the logic that turns it in snapped steps.
//
// WHAT "ISOMETRIC" MEANS HERE
// ---------------------------
// Two choices make a camera look isometric:
//
//  1. It is ORTHOGRAPHIC: objects do not shrink with distance. Parallel lines
//     stay parallel, so a cube's edges never converge. (M0 used a perspective
//     camera, where far things look smaller, like your eye.)
//
//  2. It looks down at a fixed angle ("pitch"). For a true isometric view the
//     camera sits on the diagonal (1, 1, 1) looking at the origin. The angle
//     that gives is atan(1 / sqrt(2)), about 35.264 degrees above the
//     horizon, and it makes the three visible face directions look equally
//     foreshortened.
//
// WHAT TURNS
// ----------
// The WORLD never moves. The camera orbits round it, like a person walking in
// a circle round a table model. The orbit angle is called "yaw" (a turn about
// the vertical axis). Yaw is only ever allowed to settle at certain snap
// points, set by the "angles" level (4, 8 or 16; see the design brief), and
// glides smoothly between them.

import { MathUtils, OrthographicCamera, Vector3 } from 'three';

import { approachAngle, quantiseHeading, stepSizeDegrees } from '../math/angles.ts';
import { approach } from '../math/smoothing.ts';

/** Pitch above the horizon for a true isometric look. About 35.264 degrees. */
export const ISO_PITCH_DEGREES = MathUtils.radToDeg(Math.atan(1 / Math.SQRT2));

/**
 * The yaw that puts the camera on the (1, 1, 1) diagonal. All snap points are
 * measured from here, so that the starting view is the classic isometric one.
 * 45 is a multiple of the step size for 4, 8 and 16 angles, so it is always a
 * valid snap point whichever level is active.
 */
export const BASE_YAW_DEGREES = 45;

/** How eagerly the camera glides to its target yaw (see approachAngle). */
const TURN_RATE = 9;

/** How eagerly the camera follows the hero across the ground, and up and down hills. */
const FOLLOW_RATE = 7;
const FOLLOW_HEIGHT_RATE = 1.5;

/** In "free" mode (0 angles) each button press turns by this many degrees. */
const FREE_TURN_STEP_DEGREES = 15;

/** How far back the camera sits. With an orthographic camera this does not
 *  change the size of anything; it only has to be far enough that nothing is
 *  behind the camera. */
const CAMERA_DISTANCE = 40;

export class IsoCameraRig {
  /** The Three.js camera that main.ts hands to the renderer. */
  readonly camera: OrthographicCamera;

  /** What the camera looks at. Later this follows the hero. */
  readonly focus = new Vector3(0, 0, 0);

  /**
   * How many angles are allowed: 4, 8 or 16, or 0 for "free".
   * This is the "bits of direction" level from the design brief.
   */
  private angles: number;

  /** The yaw we are heading for, in degrees. Always a snap point. */
  private targetYaw = BASE_YAW_DEGREES;

  /** The yaw actually shown this frame, in degrees. Glides towards targetYaw. */
  private currentYaw = BASE_YAW_DEGREES;

  /** Side of the square that must always be visible; see resize(). */
  private fitSize: number;

  /**
   * @param angles   4, 8, 16, or 0 for free.
   * @param fitSize  Side length, in world units, of the square area that must
   *                 always be fully visible, whatever the window shape.
   */
  constructor(angles: number, fitSize: number) {
    this.angles = angles;
    this.fitSize = fitSize;
    // The frustum numbers here are placeholders; resize() sets the real ones.
    // near/far are the nearest and furthest distances that get drawn.
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, CAMERA_DISTANCE * 3);
    this.placeCamera();
  }

  /**
   * Ease the camera's focus towards a target, so the view follows the hero.
   *
   * Easing (the same `1 - exp(-rate * dt)` shape as the turning) makes the
   * camera glide after him rather than being bolted on: starts and stops look
   * smooth, and a hop up a step does not jerk the whole picture. Height
   * follows far more lazily than the ground position, so climbing a hill does
   * not bob the screen.
   */
  follow(dt: number, x: number, y: number, z: number): void {
    this.focus.x = approach(this.focus.x, x, FOLLOW_RATE, dt);
    this.focus.z = approach(this.focus.z, z, FOLLOW_RATE, dt);
    this.focus.y = approach(this.focus.y, y, FOLLOW_HEIGHT_RATE, dt);
    this.placeCamera();
  }

  /** Jump the focus straight to a point (used once, at start-up). */
  snapFocus(x: number, y: number, z: number): void {
    this.focus.set(x, y, z);
    this.placeCamera();
  }

  /**
   * Move the focus by a fixed amount. When the hero wraps round the world his
   * coordinates jump by a whole world's width, and everything that remembers a
   * position must jump by the same amount so that nothing visibly moves.
   */
  shiftFocus(dx: number, dz: number): void {
    this.focus.x += dx;
    this.focus.z += dz;
    this.placeCamera();
  }

  /** The A button: turn the view clockwise by one step. */
  turnClockwise(): void {
    this.turn(1);
  }

  /** The B button: turn the view anticlockwise by one step. */
  turnAnticlockwise(): void {
    this.turn(-1);
  }

  /**
   * Change how many angles are allowed, snapping the target to the nearest
   * allowed one. (Used when the hero levels up, or drops back down.)
   */
  setAngles(angles: number): void {
    this.angles = angles;
    // Snap points are BASE_YAW + k * step, so snap the offset from BASE_YAW.
    this.targetYaw =
      BASE_YAW_DEGREES + quantiseHeading(this.targetYaw - BASE_YAW_DEGREES, angles);
  }

  /** The yaw (degrees) the camera is gliding towards. Handy for tests. */
  get targetYawDegrees(): number {
    return this.targetYaw;
  }

  /** The yaw (degrees) shown right now. */
  get currentYawDegrees(): number {
    return this.currentYaw;
  }

  /** True while the camera is still gliding. */
  get isTurning(): boolean {
    return this.currentYaw !== this.targetYaw;
  }

  /**
   * Fit the view to the window.
   *
   * An orthographic camera has no field of view; instead we say directly how
   * many world units are visible across and up. We make sure a square of
   * `fitSize` units always fits ("contain"): on a wide window the height
   * limits us, on a tall phone screen the width does. Extra space shows more
   * of the surroundings rather than stretching anything.
   *
   * @param aspect   window width divided by height
   * @param fitSize  optionally a new side length; main.ts changes it with the
   *                 window size so a big desktop screen shows more world
   */
  resize(aspect: number, fitSize: number = this.fitSize): void {
    this.fitSize = fitSize;
    const half = this.fitSize / 2;
    const halfWidth = aspect >= 1 ? half * aspect : half;
    const halfHeight = aspect >= 1 ? half : half / aspect;

    this.camera.left = -halfWidth;
    this.camera.right = halfWidth;
    this.camera.top = halfHeight;
    this.camera.bottom = -halfHeight;

    // As in M0: after changing settings, rebuild the camera's internal matrix.
    this.camera.updateProjectionMatrix();
  }

  /** Advance the glide. `dt` is the seconds since the previous frame. */
  update(dt: number): void {
    if (this.currentYaw === this.targetYaw) return;
    this.currentYaw = approachAngle(this.currentYaw, this.targetYaw, TURN_RATE, dt);
    this.placeCamera();
  }

  private turn(direction: 1 | -1): void {
    const step =
      this.angles > 0 ? stepSizeDegrees(this.angles) : FREE_TURN_STEP_DEGREES;
    this.targetYaw = (((this.targetYaw + direction * step) % 360) + 360) % 360;
  }

  /**
   * Put the camera on a sphere around the focus point.
   *
   * Spherical coordinates: with pitch P and yaw Y the offset from the focus is
   *     x = distance * cos(P) * sin(Y)
   *     y = distance * sin(P)
   *     z = distance * cos(P) * cos(Y)
   * At yaw 0 the camera is straight out along +z; as yaw grows it swings
   * towards +x. Then it is told to look back at the focus.
   *
   * Which way is "clockwise"? The camera orbits one way, so the WORLD appears
   * to rotate the other way relative to the screen. Growing yaw makes the
   * world appear to turn clockwise, which is what the A button should do.
   */
  private placeCamera(): void {
    const pitch = MathUtils.degToRad(ISO_PITCH_DEGREES);
    const yaw = MathUtils.degToRad(this.currentYaw);
    this.camera.position.set(
      this.focus.x + CAMERA_DISTANCE * Math.cos(pitch) * Math.sin(yaw),
      this.focus.y + CAMERA_DISTANCE * Math.sin(pitch),
      this.focus.z + CAMERA_DISTANCE * Math.cos(pitch) * Math.cos(yaw),
    );
    this.camera.lookAt(this.focus);
  }
}
