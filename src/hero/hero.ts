// The hero's STATE and rules: where he is, which way he faces, how he moves.
//
// Like terrain.ts, this file knows nothing about Three.js or the screen. It is
// plain numbers, so it can be tested directly. heroMesh.ts turns this state
// into something you can see.

import { approachAngle } from '../math/angles.ts';
import { approach } from '../math/smoothing.ts';
import {
  footprintTouchesForbidden,
  groundUnder,
  levelAtWorld,
  speedFactorForLevel,
  type TileSource,
} from '../world/terrain.ts';
import { findSpawn } from './spawn.ts';
import { type Direction, resolveHeading, screenHeadingToWorld } from './direction.ts';

/**
 * Half the width of his footprint, in world units. He is treated as a square
 * 0.8 wide (a bit narrower than a tile) when checking what he is standing on.
 */
export const HERO_HALF_SIZE = 0.4;

/** Walking speed in world units (tiles) per second. */
export const HERO_SPEED = 3.2;

/**
 * The tallest rise he climbs just by WALKING (a stair, not a wall). Two levels.
 * Anything taller needs a jump.
 */
export const AUTO_STEP = 0.25;

/**
 * The tallest rise the WORLD promises he can climb by jumping. It is what the
 * spawn finder and the collectible placement use to decide which land is
 * "connected", so every shape can be reached. A jump actually carries him a
 * little higher than this (see JUMP_APEX), which is the safety margin.
 *
 * (M3 to M6 had a fixed step-up limit of 0.75 here instead. The number is the
 * same, so existing saves and worlds keep working; the mechanism is now a jump.)
 */
export const JUMPABLE_RISE = 0.75;

/** Upward speed (world units a second) at the start of a jump. */
export const JUMP_SPEED = 5.2;

/** Downward pull (units a second, every second). Tuned for a quick, friendly hop. */
export const GRAVITY = 14;

/** How high a jump reaches: v squared over 2g, about 0.97 (nearly 8 levels). */
export const JUMP_APEX = (JUMP_SPEED * JUMP_SPEED) / (2 * GRAVITY);

/** A jump pressed this many seconds BEFORE landing still counts (it feels responsive). */
const JUMP_BUFFER = 0.12;

/** Walking off an edge higher than this starts a fall instead of an eased step down. */
const FALL_START = 0.3;

/** How eagerly he turns to face a new heading (see approachAngle). */
const TURN_RATE = 16;

/** How eagerly his height follows the ground: up a step, or down a drop. */
const HEIGHT_RATE = 18;

/** The most his feet may sit below the ground while the height catches up. */
const MAX_SINK = 0.2;

/** How quickly the walking bob fades in and out. */
const BOB_BLEND_RATE = 12;

/** Radians per second that the walking hop cycle advances. */
const HOP_RATE = 7;

export class Hero {
  /**
   * Position on the ground, in world units. In the wrapping world these are
   * always inside the world (0 up to its size); walking off one edge puts him
   * back at the other (see `wrapShift`).
   */
  x: number;
  z: number;

  /** Height of his feet. Eases towards `ground` rather than jumping. */
  y: number;

  /** The height of the ground he is standing on right now (no easing). */
  ground: number;

  /** Upward speed right now (negative while falling). */
  vy = 0;

  /** True from the moment he leaves the ground until he lands. */
  airborne = false;

  /**
   * Which way he faces, as a SCREEN heading: degrees clockwise from up the
   * screen, so 0 faces away from the camera and 180 faces the camera. It is a
   * screen angle on purpose: when the view turns, he keeps facing the same way
   * on the screen. See direction.ts.
   */
  facing = 180;

  /** 0 when standing still, 1 when walking; fades smoothly. Drives the bob. */
  walkBlend = 0;

  /** Advances while walking; the mesh turns it into a hopping motion. */
  walkPhase = 0;

  /**
   * How far the last update() moved him because he wrapped round the world
   * (a whole world's width, or 0). The camera and chunks use it to follow
   * him across the seam without a visible jump.
   */
  readonly wrapShift = { x: 0, z: 0 };

  private readonly map: TileSource;
  private angles: number;
  private jumpBuffered = 0;

  /**
   * @param map     the terrain he walks on (a wrapping World, or a bounded map)
   * @param angles  how many headings he can walk in: 4, 8, 16 or 0 for free
   * @param startX  where he starts, in world units. Leave out startX and
   *                startZ to start on the walkable tile nearest the middle,
   *                in the biggest connected area (see spawn.ts)
   */
  constructor(map: TileSource, angles: number, startX?: number, startZ?: number) {
    this.map = map;
    this.angles = angles;
    const spawn = startX === undefined || startZ === undefined ? findSpawn(map, JUMPABLE_RISE, map.origin + map.size / 2 + 0.5, map.origin + map.size / 2 + 0.5) : null;
    this.x = startX ?? spawn?.x ?? map.origin + map.size / 2 + 0.5;
    this.z = startZ ?? spawn?.z ?? map.origin + map.size / 2 + 0.5;
    this.ground = groundUnder(map, this.x, this.z, HERO_HALF_SIZE);
    this.y = this.ground;
  }

  /** Change how many headings he can walk in (when he levels up or drops back). */
  setAngles(angles: number): void {
    this.angles = angles;
  }

  /** The jump button: remembered for a moment, so pressing just before landing works. */
  jump(): void {
    this.jumpBuffered = JUMP_BUFFER;
  }

  /**
   * Advance one frame.
   *
   * @param dt                seconds since the previous frame
   * @param held              directions held right now, oldest press first
   * @param cameraYawDegrees  where the camera is, which decides what "up the
   *                          screen" means on the ground
   */
  update(dt: number, held: readonly Direction[], cameraYawDegrees: number): void {
    const heading = resolveHeading(held, this.angles);
    this.wrapShift.x = 0;
    this.wrapShift.z = 0;

    if (heading !== null) {
      this.facing = approachAngle(this.facing, heading, TURN_RATE, dt);

      // Distance = speed x time, so he covers the same ground per second on
      // any screen. (The same idea as the camera easing in M1.) On difficult
      // ground (mud, deep snow) the speed is halved; the hop is slowed by the
      // same amount so he visibly plods rather than glides.
      const factor = speedFactorForLevel(levelAtWorld(this.map, this.x, this.z));
      const direction = screenHeadingToWorld(heading, cameraYawDegrees);
      this.tryMove(direction.x * HERO_SPEED * factor * dt, direction.z * HERO_SPEED * factor * dt);
      this.walkPhase += HOP_RATE * factor * dt;
    }

    this.walkBlend = approach(this.walkBlend, heading === null ? 0 : 1, BOB_BLEND_RATE, dt);

    // Jumping. A jump pressed while standing (or just before landing) launches him.
    this.jumpBuffered = Math.max(0, this.jumpBuffered - dt);
    if (this.jumpBuffered > 0 && !this.airborne) {
      this.airborne = true;
      this.vy = JUMP_SPEED;
      this.jumpBuffered = 0;
    }

    this.ground = groundUnder(this.map, this.x, this.z, HERO_HALF_SIZE);

    if (!this.airborne && this.y - this.ground > FALL_START) {
      this.airborne = true; // walked off a ledge: fall
      this.vy = 0;
    }

    if (this.airborne) {
      // Plain physics, with the exact formula for a constant pull (height gains
      // v*t - g*t*t/2), so a jump is the same height at any frame rate.
      this.y += this.vy * dt - 0.5 * GRAVITY * dt * dt;
      this.vy -= GRAVITY * dt;
      if (this.y <= this.ground) {
        // Landed (or the ground rose to meet him as he moved onto a ledge).
        this.y = this.ground;
        if (this.vy < 0) {
          this.vy = 0;
          this.airborne = false;
        }
      }
    } else {
      // Follow the ground. Easing the height makes a small step up or down a
      // quick hop instead of an instant teleport; snapping when very close
      // makes sure he comes to rest exactly on the surface. On a climb the
      // easing can lag a whole step behind, which would bury his feet in the
      // block, so he never sinks more than a little.
      this.y = approach(this.y, this.ground, HEIGHT_RATE, dt);
      this.y = Math.max(this.y, this.ground - MAX_SINK);
      if (Math.abs(this.y - this.ground) < 0.002) this.y = this.ground;
    }
  }

  /**
   * Try to move by (dx, dz). If a cliff is in the way, try each direction on
   * its own, so he SLIDES along a wall instead of sticking to it. (Walk
   * diagonally into a wall and you keep moving along it, as in most games.)
   */
  private tryMove(dx: number, dz: number): void {
    if (this.tryStep(dx, dz)) return;
    if (dx !== 0 && this.tryStep(dx, 0)) return;
    if (dz !== 0) this.tryStep(0, dz);
  }

  /** Move by (dx, dz) if that is allowed. Returns whether it happened. */
  private tryStep(dx: number, dz: number): boolean {
    let nextX = this.x + dx;
    let nextZ = this.z + dz;
    const { origin, size } = this.map;
    if (!this.map.wraps) {
      // A bounded map has walls: he may not go closer to the edge than his
      // own half-width.
      nextX = Math.min(Math.max(nextX, origin + HERO_HALF_SIZE), origin + size - HERO_HALF_SIZE);
      nextZ = Math.min(Math.max(nextZ, origin + HERO_HALF_SIZE), origin + size - HERO_HALF_SIZE);
      if (nextX === this.x && nextZ === this.z) return false;
    }
    // (In a wrapping world there is no edge. The terrain lookups below wrap
    // their coordinates themselves, so he can be checked even half a step
    // beyond the seam; the wrap of his own position happens after the move.)

    // Water and snow-capped peaks are off limits: he may not overlap one.
    if (footprintTouchesForbidden(this.map, nextX, nextZ, HERO_HALF_SIZE)) return false;

    // Step-up rule: the ground at the new spot may be at most AUTO_STEP above
    // his FEET. On the ground that is a stair; in the air his feet are higher,
    // so a jump lets him land on a ledge. (The tiny extra absorbs floating
    // point error.) He measures from the ground, not his easing height, when
    // standing, so a quick run up a staircase is not held back by the easing.
    const rise = groundUnder(this.map, nextX, nextZ, HERO_HALF_SIZE) - (this.airborne ? this.y : this.ground);
    if (rise > AUTO_STEP + 1e-9) return false;

    this.x = nextX;
    this.z = nextZ;
    if (this.map.wraps) this.wrapPosition();
    return true;
  }

  /**
   * In the wrapping world: if he has walked off one edge, put him back in at
   * the other, and note how far that moved him in `wrapShift`.
   */
  private wrapPosition(): void {
    const { origin, size } = this.map;
    const shiftX = -Math.floor((this.x - origin) / size) * size;
    const shiftZ = -Math.floor((this.z - origin) / size) * size;
    if (shiftX !== 0) {
      this.x += shiftX;
      this.wrapShift.x += shiftX;
    }
    if (shiftZ !== 0) {
      this.z += shiftZ;
      this.wrapShift.z += shiftZ;
    }
  }
}
