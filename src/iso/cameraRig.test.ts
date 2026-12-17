// Tests for the camera rig's turning logic. Three.js camera maths runs fine in
// Node (no screen needed), so we can test it without a browser.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BASE_YAW_DEGREES, IsoCameraRig } from './cameraRig.ts';

/** Run the glide for up to `seconds` of simulated time at 60 frames/second. */
function settle(rig: IsoCameraRig, seconds = 5): void {
  for (let i = 0; i < seconds * 60; i++) rig.update(1 / 60);
}

test('starts on the classic isometric diagonal', () => {
  const rig = new IsoCameraRig(4, 20);
  assert.equal(rig.targetYawDegrees, BASE_YAW_DEGREES);
  const { x, y, z } = rig.camera.position;
  assert.ok(x > 0 && y > 0 && z > 0, 'camera should be up and to the front-right');
  assert.ok(Math.abs(x - z) < 1e-9, 'x and z equal on the (1,1,1) diagonal');
});

test('with 4 angles, four clockwise turns return to the start', () => {
  const rig = new IsoCameraRig(4, 20);
  const seen: number[] = [];
  for (let i = 0; i < 4; i++) {
    rig.turnClockwise();
    seen.push(rig.targetYawDegrees);
  }
  assert.deepEqual(seen, [135, 225, 315, 45]);
});

test('with 8 angles, steps are 45 degrees; with 16, 22.5', () => {
  const eight = new IsoCameraRig(8, 20);
  eight.turnClockwise();
  assert.equal(eight.targetYawDegrees, 90);

  const sixteen = new IsoCameraRig(16, 20);
  sixteen.turnClockwise();
  assert.equal(sixteen.targetYawDegrees, 67.5);
});

test('anticlockwise reverses clockwise', () => {
  const rig = new IsoCameraRig(4, 20);
  rig.turnClockwise();
  rig.turnAnticlockwise();
  assert.equal(rig.targetYawDegrees, BASE_YAW_DEGREES);
});

test('the glide arrives exactly on the target and stops', () => {
  const rig = new IsoCameraRig(4, 20);
  rig.turnClockwise();
  assert.ok(rig.isTurning);
  settle(rig);
  assert.equal(rig.currentYawDegrees, 135);
  assert.ok(!rig.isTurning);
});

test('turning across the 0/360 seam takes the short way', () => {
  const rig = new IsoCameraRig(4, 20);
  // 45 -> anticlockwise -> 315 (crossing zero). The short way is 90 degrees
  // DOWN through 0; the long way would be 270 degrees up through 180.
  rig.turnAnticlockwise();
  rig.update(1 / 60);
  const yaw = rig.currentYawDegrees;
  assert.ok(yaw < 45 && yaw > 0, `expected to move down from 45, got ${yaw}`);
});

test('setAngles snaps the target to the nearest allowed angle', () => {
  const rig = new IsoCameraRig(16, 20);
  rig.turnClockwise(); // 67.5, valid for 16 but not for 4
  rig.setAngles(4);
  assert.ok(
    rig.targetYawDegrees === 45 || rig.targetYawDegrees === 135,
    `got ${rig.targetYawDegrees}`,
  );
});

test('free mode turns in small steps', () => {
  const rig = new IsoCameraRig(0, 20);
  rig.turnClockwise();
  assert.equal(rig.targetYawDegrees, 60);
});

test('resize keeps the fit square visible on wide and tall windows', () => {
  const rig = new IsoCameraRig(4, 20);

  rig.resize(2); // wide: height limits
  assert.equal(rig.camera.top - rig.camera.bottom, 20);
  assert.equal(rig.camera.right - rig.camera.left, 40);

  rig.resize(0.5); // tall: width limits
  assert.equal(rig.camera.right - rig.camera.left, 20);
  assert.equal(rig.camera.top - rig.camera.bottom, 40);
});
