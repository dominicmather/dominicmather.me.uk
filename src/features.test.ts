import assert from 'node:assert/strict';
import { test } from 'node:test';

import { canJump, canTurnView, hasCompass, hasMachineChevron, hasXButton } from './features.ts';

const at = (check: (level: number) => boolean): number[] => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter(check);

test('each control unlocks at its own level and stays unlocked above it', () => {
  assert.deepEqual(at(canJump), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.deepEqual(at(canTurnView), [3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.deepEqual(at(hasCompass), [7, 8, 9, 10, 11]);
  assert.deepEqual(at(hasMachineChevron), [8, 9, 10, 11]);
  assert.deepEqual(at(hasXButton), [9, 10, 11]);
});
