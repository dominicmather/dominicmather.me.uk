import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  anglesForLevel,
  clampLevel,
  LEVEL_DROP_BITS,
  LEVEL_UP_BITS,
  levelAfterBits,
  levelForBits,
  MAX_LEVEL,
  meterFraction,
} from './levels.ts';

test('each level gives finer directions: 4, 8, 16, then free', () => {
  assert.deepEqual([1, 2, 3, 4].map(anglesForLevel), [4, 8, 16, 0]);
});

test('drop lines are below the way up, so the level cannot flicker', () => {
  for (let level = 2; level <= MAX_LEVEL; level++) {
    assert.ok((LEVEL_DROP_BITS[level] as number) < (LEVEL_UP_BITS[level] as number));
    assert.ok((LEVEL_DROP_BITS[level] as number) > (LEVEL_UP_BITS[level - 1] as number) - 1, 'and not below the level before');
  }
});

test('he rises as bits arrive, and can pass more than one level at once', () => {
  assert.equal(levelForBits(0), 1);
  assert.equal(levelForBits(19), 1);
  assert.equal(levelForBits(20), 2);
  assert.equal(levelForBits(60), 3);
  assert.equal(levelAfterBits(1000, 1), MAX_LEVEL);
});

test('a small loss just under a threshold does not drop him; a big one does', () => {
  assert.equal(levelAfterBits(15, 2), 2); // below 20 but above the drop line of 14
  assert.equal(levelAfterBits(13, 2), 1);
  assert.equal(levelAfterBits(50, 3), 3);
  assert.equal(levelAfterBits(40, 3), 2);
});

test('he can never fall below level 1, and a big loss steps down level by level', () => {
  assert.equal(levelAfterBits(0, 1), 1);
  assert.equal(levelAfterBits(0, MAX_LEVEL), 1);
  assert.equal(levelAfterBits(20, MAX_LEVEL), 2);
});

test('clampLevel keeps odd values in range', () => {
  assert.equal(clampLevel(0), 1);
  assert.equal(clampLevel(99), MAX_LEVEL);
});

test('the meter fills through each level and is full at the top', () => {
  assert.equal(meterFraction(0, 1), 0);
  assert.equal(meterFraction(10, 1), 0.5);
  assert.equal(meterFraction(20, 2), 0);
  assert.equal(meterFraction(500, MAX_LEVEL), 1);
});
