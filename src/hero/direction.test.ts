import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  DIRECTION_HEADING,
  facingRotationY,
  resolveHeading,
  screenHeadingToWorld,
  worldDirectionToHeading,
} from './direction.ts';

const rad = (degrees: number): number => (degrees * Math.PI) / 180;

/** Compare numbers that should be equal apart from floating point noise. */
function near(actual: number, expected: number, message?: string): void {
  assert.ok(Math.abs(actual - expected) < 1e-9, message ?? `${actual} is not near ${expected}`);
}

test('screen headings: up 0, right 90, down 180, left 270', () => {
  assert.deepEqual(DIRECTION_HEADING, { up: 0, right: 90, down: 180, left: 270 });
});

test('screenHeadingToWorld with the camera at yaw 0 (camera on the +z side)', () => {
  const up = screenHeadingToWorld(0, 0);
  near(up.x, 0);
  near(up.z, -1); // away from the camera
  const right = screenHeadingToWorld(90, 0);
  near(right.x, 1);
  near(right.z, 0);
  const down = screenHeadingToWorld(180, 0);
  near(down.x, 0);
  near(down.z, 1); // towards the camera
  const left = screenHeadingToWorld(270, 0);
  near(left.x, -1);
  near(left.z, 0);
});

test('at the starting view (yaw 45) up the screen is the diagonal away from the camera', () => {
  const up = screenHeadingToWorld(0, 45);
  near(up.x, -Math.SQRT1_2);
  near(up.z, -Math.SQRT1_2);
});

test('up the screen is always away from the camera, whatever the yaw', () => {
  for (let yaw = 0; yaw < 360; yaw += 15) {
    const up = screenHeadingToWorld(0, yaw);
    const down = screenHeadingToWorld(180, yaw);
    const towardsCamera = { x: Math.sin(rad(yaw)), z: Math.cos(rad(yaw)) };
    near(up.x * towardsCamera.x + up.z * towardsCamera.z, -1, `up at yaw ${yaw}`);
    near(down.x * towardsCamera.x + down.z * towardsCamera.z, 1, `down at yaw ${yaw}`);
  }
});

test('walking vectors always have length 1', () => {
  for (let heading = 0; heading < 360; heading += 22.5) {
    const v = screenHeadingToWorld(heading, 135);
    near(Math.hypot(v.x, v.z), 1);
  }
});

test('the hero faces the camera when heading down, and faces away when heading up', () => {
  // The mesh's front points along (sin r, cos r) after rotating by r about y.
  for (let yaw = 0; yaw < 360; yaw += 15) {
    const towardsCamera = { x: Math.sin(rad(yaw)), z: Math.cos(rad(yaw)) };

    const r180 = rad(facingRotationY(180, yaw)); // heading down: S key
    near(Math.sin(r180), towardsCamera.x, `x at yaw ${yaw}`);
    near(Math.cos(r180), towardsCamera.z, `z at yaw ${yaw}`);

    const r0 = rad(facingRotationY(0, yaw)); // heading up: W key
    near(Math.sin(r0), -towardsCamera.x, `x at yaw ${yaw}`);
    near(Math.cos(r0), -towardsCamera.z, `z at yaw ${yaw}`);
  }
});

test('the facing direction matches the walking direction', () => {
  for (const heading of [0, 90, 180, 270, 45]) {
    for (const yaw of [45, 135, 225, 315]) {
      const r = rad(facingRotationY(heading, yaw));
      const walk = screenHeadingToWorld(heading, yaw);
      near(Math.sin(r), walk.x);
      near(Math.cos(r), walk.z);
    }
  }
});

test('he turns WITH the view: turning the camera by N degrees turns him by N degrees', () => {
  const before = facingRotationY(180, 45);
  const after = facingRotationY(180, 135); // camera turned 90 degrees
  near((after - before + 360) % 360, 90);
});

test('resolveHeading: nothing held means stand still', () => {
  assert.equal(resolveHeading([], 4), null);
  assert.equal(resolveHeading([], 8), null);
});

test('resolveHeading with 4 angles: straight lines only, latest press wins', () => {
  assert.equal(resolveHeading(['up'], 4), 0);
  assert.equal(resolveHeading(['left'], 4), 270);
  assert.equal(resolveHeading(['up', 'right'], 4), 90); // right pressed last
  assert.equal(resolveHeading(['right', 'up'], 4), 0); // up pressed last
  assert.equal(resolveHeading(['up', 'down'], 4), 180);
});

test('resolveHeading with 8 angles: held keys add, so diagonals appear', () => {
  assert.equal(resolveHeading(['up', 'right'], 8), 45);
  assert.equal(resolveHeading(['down', 'right'], 8), 135);
  assert.equal(resolveHeading(['down', 'left'], 8), 225);
  assert.equal(resolveHeading(['up', 'left'], 8), 315);
  assert.equal(resolveHeading(['up'], 8), 0);
});

test('resolveHeading with 8 angles: opposite keys cancel to standing still', () => {
  assert.equal(resolveHeading(['up', 'down'], 8), null);
  assert.equal(resolveHeading(['left', 'right'], 16), null);
  assert.equal(resolveHeading(['up', 'down', 'left'], 8), 270); // only left is left over
});

test('resolveHeading in free mode gives the exact, unsnapped heading', () => {
  assert.equal(resolveHeading(['up', 'right'], 0), 45);
  assert.equal(resolveHeading(['right'], 0), 90);
});

test('worldDirectionToHeading undoes screenHeadingToWorld for any view angle', () => {
  for (const yaw of [0, 45, 90, 135, 200, 315]) {
    for (const heading of [0, 30, 90, 180, 270, 359]) {
      const world = screenHeadingToWorld(heading, yaw);
      near(worldDirectionToHeading(world.x, world.z, yaw), heading, `yaw ${yaw}, heading ${heading}`);
    }
  }
});

test('north (-z) is straight up the screen at yaw 0 and swings round as the view turns', () => {
  near(worldDirectionToHeading(0, -1, 0), 0);
  near(worldDirectionToHeading(0, -1, 90), 90);
  near(worldDirectionToHeading(0, -1, 270), 270);
});

test('the compass north, the world diagonal (-1, -1), is straight up at the starting view (yaw 45)', () => {
  near(worldDirectionToHeading(-1, -1, 45), 0);
  near(worldDirectionToHeading(-1, -1, 135), 90); // turn the view a quarter and it swings to the right
});
