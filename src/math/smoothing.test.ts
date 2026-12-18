import assert from 'node:assert/strict';
import { test } from 'node:test';

import { approach } from './smoothing.ts';

test('approach moves towards the target without overshooting', () => {
  const next = approach(0, 10, 8, 1 / 60);
  assert.ok(next > 0 && next < 10);
});

test('approach does nothing when already at the target', () => {
  assert.equal(approach(5, 5, 8, 1 / 60), 5);
});

test('approach is frame-rate independent', () => {
  const run = (fps: number): number => {
    let v = 0;
    for (let i = 0; i < fps; i++) v = approach(v, 10, 8, 1 / fps);
    return v;
  };
  assert.ok(Math.abs(run(30) - run(144)) < 1e-9);
});
