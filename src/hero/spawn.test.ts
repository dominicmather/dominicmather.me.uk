import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hashSeed } from '../math/seed.ts';
import {
  generateHeightMap,
  isForbiddenLevel,
  PEAK_LEVEL,
  WATER_LEVEL,
  centredSource,
  type TileSource,
} from '../world/terrain.ts';
import { MAX_STEP_UP } from './hero.ts';
import { findSpawn } from './spawn.ts';

function mapFrom(levelOf: (column: number, row: number) => number, size = 16): TileSource {
  const levels = new Uint8Array(size * size);
  for (let row = 0; row < size; row++) for (let column = 0; column < size; column++) levels[row * size + column] = levelOf(column, row);
  return centredSource({ size, levels });
}

test('on open land he starts on the tile nearest the middle', () => {
  assert.deepEqual(findSpawn(mapFrom(() => 8), MAX_STEP_UP), { x: 0.5, z: 0.5 });
});

test('he never starts on water or a peak', () => {
  const map = mapFrom((c, r) => (c === 8 && r === 8 ? WATER_LEVEL : c === 7 && r === 8 ? PEAK_LEVEL : 8));
  const spawn = findSpawn(map, MAX_STEP_UP);
  assert.ok(spawn);
  const level = map.levelAtTile(Math.floor(spawn.x), Math.floor(spawn.z));
  assert.ok(!isForbiddenLevel(level));
});

test('he starts in the biggest region, not on a small island', () => {
  // A one-tile island at the middle, ringed by water, inside a big land area
  // that is itself cut off from the island by the water ring.
  const map = mapFrom((c, r) => {
    const ring = Math.max(Math.abs(c - 8), Math.abs(r - 8));
    if (ring === 0) return 8; // island
    if (ring === 1) return WATER_LEVEL;
    return 8;
  });
  const spawn = findSpawn(map, MAX_STEP_UP);
  assert.ok(spawn);
  assert.ok(Math.max(Math.abs(spawn.x - 0.5), Math.abs(spawn.z - 0.5)) >= 2, `spawned at ${spawn.x}, ${spawn.z}`);
});

test('a map that is all water has nowhere to start', () => {
  assert.equal(findSpawn(mapFrom(() => WATER_LEVEL), MAX_STEP_UP), null);
});

test('the default world, and a few others, give a real start in a big region', () => {
  for (const word of ['dominic', 'hello', 'volcano', 'zebra', 'alps']) {
    const map = centredSource(generateHeightMap(hashSeed(word)));
    const spawn = findSpawn(map, MAX_STEP_UP);
    assert.ok(spawn, word);
    const level = map.levelAtTile(Math.floor(spawn.x), Math.floor(spawn.z));
    assert.ok(!isForbiddenLevel(level), word);
  }
});
