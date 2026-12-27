import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  anglesForLevel,
  clampLevel,
  FLOOR_LEVEL,
  floorForHighest,
  LEVEL_DROP_BITS,
  LEVEL_UP_BITS,
  levelAfterBits,
  levelForBits,
  MAX_LEVEL,
  meterFraction,
} from './levels.ts';

test('directions stay at 4 until level 4, then 8, 16, then free for ever', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(anglesForLevel), [4, 4, 4, 8, 16, 0]);
  for (let level = 6; level <= MAX_LEVEL; level++) assert.equal(anglesForLevel(level), 0);
});

test('there are 11 levels and the thresholds are a table of the right length', () => {
  assert.equal(MAX_LEVEL, 11);
  assert.equal(LEVEL_UP_BITS.length, MAX_LEVEL + 1);
  assert.equal(LEVEL_DROP_BITS.length, MAX_LEVEL + 1);
  for (let level = 3; level <= MAX_LEVEL; level++) {
    assert.ok((LEVEL_UP_BITS[level] as number) > (LEVEL_UP_BITS[level - 1] as number), 'each level costs more');
  }
});

test('drop lines are below the way up, so the level cannot flicker', () => {
  for (let level = 2; level <= MAX_LEVEL; level++) {
    assert.ok((LEVEL_DROP_BITS[level] as number) < (LEVEL_UP_BITS[level] as number));
    assert.ok((LEVEL_DROP_BITS[level] as number) > (LEVEL_UP_BITS[level - 1] as number) - 1, 'and not below the level before');
  }
});

test('he rises as bits arrive, and can pass more than one level at once', () => {
  assert.equal(levelForBits(0), 1);
  assert.equal(levelForBits(39), 1);
  assert.equal(levelForBits(40), 2);
  assert.equal(levelForBits(110), 3);
  assert.equal(levelAfterBits(100000, 1), MAX_LEVEL);
  assert.equal(levelAfterBits(340, 1), 5);
  assert.equal(levelAfterBits(1050, 1), 9);
});

test('a small loss just under a threshold does not drop him; a big one does', () => {
  assert.equal(levelAfterBits(30, 2), 2); // below 40 but above the drop line of 28
  assert.equal(levelAfterBits(27, 2), 1);
  assert.equal(levelAfterBits(90, 3), 3);
  assert.equal(levelAfterBits(80, 3), 2);
});

test('he can never fall below level 1, and a big loss steps down level by level', () => {
  assert.equal(levelAfterBits(0, 1), 1);
  assert.equal(levelAfterBits(0, MAX_LEVEL), 8, 'standing on level 11 means he has been to 9 or higher, so the floor is 8');
  assert.equal(levelAfterBits(0, 8), 1);
  assert.equal(levelAfterBits(20, MAX_LEVEL), 8, 'from the top he lands on 8');
});

test('before he has reached level 9, he steps down one level at a time', () => {
  assert.equal(levelAfterBits(600, 8), 7); // 710 is level 8's drop line, 550 level 7's
  assert.equal(levelAfterBits(100, 8), 3); // 175 bits would be needed to stay at 4
  assert.equal(levelAfterBits(0, 8), 1);
});

test('after level 9, setbacks set him down at level 8, never lower and not step by step', () => {
  assert.equal(floorForHighest(8), 1);
  assert.equal(floorForHighest(9), FLOOR_LEVEL);
  assert.equal(levelAfterBits(600, 9, 9), 8); // below 9's drop line of 700
  assert.equal(levelAfterBits(0, 11, 11), 8);
  assert.equal(levelAfterBits(0, 8, 10), 8, 'the floor holds with an empty purse');
  assert.equal(levelAfterBits(800, 10, 10), 8, 'from 10 straight to 8, even though 800 bits could be level 8 or 9');
  assert.equal(levelAfterBits(1000, 9, 9), 9, 'a small setback that stays above the drop line changes nothing');
});

test('clampLevel keeps odd values in range', () => {
  assert.equal(clampLevel(0), 1);
  assert.equal(clampLevel(99), MAX_LEVEL);
});

test('the meter fills through each level and is full at the top', () => {
  assert.equal(meterFraction(0, 1), 0);
  assert.equal(meterFraction(20, 1), 0.5);
  assert.equal(meterFraction(40, 2), 0);
  assert.equal(meterFraction(5000, MAX_LEVEL), 1);
  assert.equal(meterFraction(410, 5), 0.5);
});
