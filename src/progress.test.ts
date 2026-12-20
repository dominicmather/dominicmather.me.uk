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

test('restore loads bits and ids without any pop', () => {
  const progress = new Progress();
  progress.restore(40, [1, 2, 3]);
  assert.equal(progress.bits, 40);
  assert.ok(progress.isCollected(2));
  assert.equal(progress.popAge(2, 0), null);
  assert.deepEqual(progress.collectedIds().sort(), [1, 2, 3]);
});
