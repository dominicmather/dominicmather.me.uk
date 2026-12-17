// Tests for angles.ts, using Node's built-in test runner (no extra library).
// Run them with `npm test`.
//
// Each `test(...)` is one small, named claim. `assert.equal(actual, expected)`
// fails the test if the two differ.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  approachAngle,
  normaliseDegrees,
  quantiseHeading,
  shortestAngleDelta,
  stepSizeDegrees,
} from './angles.ts';

test('normaliseDegrees wraps into [0, 360)', () => {
  assert.equal(normaliseDegrees(0), 0);
  assert.equal(normaliseDegrees(360), 0);
  assert.equal(normaliseDegrees(450), 90);
  assert.equal(normaliseDegrees(-90), 270);
  assert.equal(normaliseDegrees(-720), 0);
});

test('shortestAngleDelta takes the short way round', () => {
  assert.equal(shortestAngleDelta(0, 90), 90);
  assert.equal(shortestAngleDelta(90, 0), -90);
  assert.equal(shortestAngleDelta(350, 10), 20); // crosses the 0/360 seam
  assert.equal(shortestAngleDelta(10, 350), -20);
  assert.equal(shortestAngleDelta(0, 180), 180); // exactly opposite: positive
  assert.equal(shortestAngleDelta(45, 45), 0);
});

test('stepSizeDegrees matches the level table', () => {
  assert.equal(stepSizeDegrees(4), 90);
  assert.equal(stepSizeDegrees(8), 45);
  assert.equal(stepSizeDegrees(16), 22.5);
  assert.equal(stepSizeDegrees(0), 0); // free
});

test('quantiseHeading snaps to the nearest allowed angle', () => {
  assert.equal(quantiseHeading(44, 4), 0); // 44 is closer to 0 than to 90
  assert.equal(quantiseHeading(46, 4), 90);
  assert.equal(quantiseHeading(46, 8), 45);
  assert.equal(quantiseHeading(359, 8), 0); // wraps round to 0
  assert.equal(quantiseHeading(100, 16), 90);
});

test('quantiseHeading in free mode only wraps', () => {
  // Computers store decimals in binary, so 37.3 comes back as
  // 37.30000000000001 after the wrap-around arithmetic. When comparing
  // decimals, check "close enough" rather than "exactly equal".
  assert.ok(Math.abs(quantiseHeading(37.3, 0) - 37.3) < 1e-9);
  assert.equal(quantiseHeading(-10, 0), 350);
});

test('approachAngle moves towards the target without overshooting', () => {
  const next = approachAngle(0, 90, 9, 1 / 60);
  assert.ok(next > 0 && next < 90, `expected 0 < ${next} < 90`);
});

test('approachAngle goes the short way across the seam', () => {
  const next = approachAngle(350, 10, 9, 1 / 60);
  // Should have moved forwards past 350 (towards 360), not backwards.
  assert.ok(next > 350 || next < 10, `expected to move forwards, got ${next}`);
});

test('approachAngle lands exactly on the target', () => {
  let angle = 0;
  for (let i = 0; i < 600; i++) angle = approachAngle(angle, 90, 9, 1 / 60);
  assert.equal(angle, 90);
});

test('approachAngle takes about the same time at any frame rate', () => {
  const settle = (fps: number): number => {
    let angle = 0;
    for (let i = 0; i < fps; i++) angle = approachAngle(angle, 90, 9, 1 / fps);
    return angle; // after one simulated second
  };
  assert.ok(Math.abs(settle(30) - settle(144)) < 0.01);
});
