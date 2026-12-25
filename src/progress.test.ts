import assert from 'node:assert/strict';
import { test } from 'node:test';

import { POP_SECONDS, Progress } from './progress.ts';
import type { Collectible } from './world/collectibles.ts';

const item = (id: number, points: number): Collectible => ({ id, kind: 'cube', points, column: 0, row: 0 });

test('collecting adds its bits once and tells listeners', () => {
  const progress = new Progress();
  const heard: number[][] = [];
  progress.onCollect((bits, gained) => heard.push([bits, gained]));
  assert.ok(progress.collect(item(1, 6), 0));
  assert.ok(!progress.collect(item(1, 6), 1), 'already taken');
  assert.ok(progress.collect(item(2, 20), 1));
  assert.equal(progress.bits, 26);
  assert.deepEqual(heard, [[6, 6], [26, 20]]);
});

test('the pop lasts POP_SECONDS, then the item is simply gone', () => {
  const progress = new Progress();
  progress.collect(item(3, 4), 10);
  assert.equal(progress.popAge(3, 10.1)?.toFixed(1), '0.1');
  assert.equal(progress.popAge(3, 10 + POP_SECONDS + 0.01), null);
  assert.ok(progress.isCollected(3));
  assert.equal(progress.popAge(99, 10), null);
});

test('collecting enough bits raises the level, and listeners hear about it', () => {
  const progress = new Progress();
  const heard: number[][] = [];
  progress.onLevel((level, previous) => heard.push([level, previous]));
  progress.collect(item(1, 25), 0);
  assert.equal(progress.level, 1);
  progress.collect(item(2, 25), 0); // 50 bits: level 2 starts at 40
  assert.equal(progress.level, 2);
  assert.deepEqual(heard, [[2, 1]]);
});

test('a glitch costs a third of the purse (at least 6), once, and can drop a level but never below 1', () => {
  const progress = new Progress();
  const drained: number[][] = [];
  progress.onDrain((bits, lost) => drained.push([bits, lost]));
  progress.restore(60, [], []);
  assert.equal(progress.level, 2);
  assert.equal(progress.hitGlitch(5, 0), 20);
  assert.equal(progress.bits, 40);
  assert.equal(progress.hitGlitch(5, 1), null, 'used up');
  assert.equal(progress.hitGlitch(6, 1), 13);
  assert.equal(progress.bits, 27);
  assert.equal(progress.level, 1, 'below the drop line of level 2');
  progress.restore(3, [], []);
  assert.equal(progress.hitGlitch(7, 0), 3, 'never more than he has');
  assert.equal(progress.bits, 0);
  assert.equal(progress.level, 1);
  assert.equal(progress.hitGlitch(8, 0), 0, 'with an empty purse it is harmless');
  assert.deepEqual(drained[0], [40, 20]);
});

test('glitch pop lasts a moment then is gone, and used glitches are remembered', () => {
  const progress = new Progress();
  progress.hitGlitch(9, 5);
  assert.ok(progress.glitchAge(9, 5.1) !== null);
  assert.equal(progress.glitchAge(9, 6), null);
  assert.ok(progress.isGlitchHit(9));
  assert.deepEqual(progress.glitchIds(), [9]);
});

test('restore loads bits and ids without any pop', () => {
  const progress = new Progress();
  progress.restore(40, [1, 2, 3]);
  assert.equal(progress.bits, 40);
  assert.ok(progress.isCollected(2));
  assert.equal(progress.popAge(2, 0), null);
  assert.deepEqual(progress.collectedIds().sort(), [1, 2, 3]);
});

test('once he has reached level 9 the floor rises to level 8 and is remembered', () => {
  const progress = new Progress();
  const heard: number[][] = [];
  progress.onLevel((level, previous) => heard.push([level, previous]));
  progress.restore(0, [], []);
  progress.collect(item(1, 1100), 0);
  assert.equal(progress.level, 9);
  assert.equal(progress.highest, 9);
  progress.hitGlitch(1, 0); // loses a third: 1100 -> 733, below level 9's drop line of 880
  assert.equal(progress.level, 8, 'straight down to 8');
  while (progress.bits > 0) progress.hitGlitch(100 + progress.bits, 0);
  assert.equal(progress.level, 8, 'an empty purse cannot take the floor away');
  // Saved and restored, the floor is still there.
  progress.restore(0, [], [], progress.level, progress.highest);
  assert.equal(progress.level, 8);
  assert.deepEqual(heard[0], [9, 1]);
});

test('highest follows him up, and an old save (no highest) still works', () => {
  const progress = new Progress();
  progress.restore(250, [], [], 4);
  assert.equal(progress.highest, 4);
  progress.collect(item(2, 100), 0);
  assert.equal(progress.level, 5);
  assert.equal(progress.highest, 5);
});

test('spending takes bits, never more than he has, and tells listeners', () => {
  const progress = new Progress();
  const heard: number[][] = [];
  progress.onSpend((bits, spent) => heard.push([bits, spent]));
  progress.restore(100, [], []);
  assert.equal(progress.spend(30), 30);
  assert.equal(progress.bits, 70);
  assert.equal(progress.spend(1000), 70, 'never more than he has');
  assert.equal(progress.bits, 0);
  assert.equal(progress.spend(5), 0);
  assert.deepEqual(heard, [[70, 30], [0, 70]]);
});
