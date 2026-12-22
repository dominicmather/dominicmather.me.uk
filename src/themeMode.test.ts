import assert from 'node:assert/strict';
import { test } from 'node:test';

import { gridNight, toyBoxDay } from './theme.ts';
import { isDaytime, modesForLevel, nextMode, themeForMode } from './themeMode.ts';

const at = (hour: number): Date => new Date(2026, 5, 1, hour, 30);

test('daytime runs from 7 until 19', () => {
  assert.equal(isDaytime(at(6)), false);
  assert.equal(isDaytime(at(7)), true);
  assert.equal(isDaytime(at(18)), true);
  assert.equal(isDaytime(at(19)), false);
  assert.equal(isDaytime(at(0)), false);
});

test('night and day are fixed; follow and oppose use the clock', () => {
  assert.equal(themeForMode('night', at(12)), gridNight);
  assert.equal(themeForMode('day', at(2)), toyBoxDay);
  assert.equal(themeForMode('follow', at(12)), toyBoxDay);
  assert.equal(themeForMode('follow', at(23)), gridNight);
  assert.equal(themeForMode('oppose', at(12)), gridNight);
  assert.equal(themeForMode('oppose', at(23)), toyBoxDay);
});

test('follow and oppose unlock at level 6', () => {
  assert.deepEqual(modesForLevel(5), ['night', 'day']);
  assert.deepEqual(modesForLevel(6), ['night', 'day', 'follow', 'oppose']);
});

test('Select cycles through the modes he has, wrapping round', () => {
  assert.equal(nextMode('night', 1), 'day');
  assert.equal(nextMode('day', 1), 'night');
  assert.equal(nextMode('day', 6), 'follow');
  assert.equal(nextMode('follow', 6), 'oppose');
  assert.equal(nextMode('oppose', 6), 'night');
  assert.equal(nextMode('oppose', 1), 'night', 'a mode that is not available just wraps to the start');
});
