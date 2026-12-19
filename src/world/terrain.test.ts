import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hashSeed } from '../math/seed.ts';
import { CHUNK_SIZE, generateHeightMap, LEVELS, levelAt } from './terrain.ts';

const DOMINIC = hashSeed('dominic');

test('a chunk has size x size tiles, all with valid levels', () => {
  const map = generateHeightMap(DOMINIC);
  assert.equal(map.size, CHUNK_SIZE);
  assert.equal(map.levels.length, CHUNK_SIZE * CHUNK_SIZE);
  for (const level of map.levels) {
    assert.ok(Number.isInteger(level) && level >= 0 && level < LEVELS, `bad level ${level}`);
  }
});

test('the same seed always builds the same terrain', () => {
  // This is the milestone's "done when": same seed, same world.
  const a = generateHeightMap(DOMINIC);
  const b = generateHeightMap(DOMINIC);
  assert.deepEqual(a.levels, b.levels);
  assert.deepEqual(
    generateHeightMap(hashSeed('volcano')).levels,
    generateHeightMap(hashSeed('volcano')).levels,
  );
});

test('different seeds build different terrain', () => {
  const a = generateHeightMap(hashSeed('dominic'));
  const b = generateHeightMap(hashSeed('volcano'));
  let differing = 0;
  for (let i = 0; i < a.levels.length; i++) if (a.levels[i] !== b.levels[i]) differing++;
  assert.ok(differing > a.levels.length / 4, `only ${differing} tiles differed`);
});

test('terrain uses a good spread of levels, so it is interesting to look at', () => {
  for (const word of ['dominic', 'hello', 'volcano', 'a', 'zebra', 'train']) {
    const map = generateHeightMap(hashSeed(word));
    const used = new Set(map.levels);
    assert.ok(used.size >= 4, `"${word}" used only ${used.size} different levels`);
  }
});

test('neighbouring tiles rarely differ by more than a quarter of the height range (hills, not spikes)', () => {
  // Written as a fraction of LEVELS so the rule still means the same thing if
  // the number of levels changes again. (6 levels at LEVELS = 24.)
  const steepJump = LEVELS / 4;
  const map = generateHeightMap(DOMINIC);
  let steep = 0;
  let pairs = 0;
  for (let z = 0; z < map.size; z++) {
    for (let x = 0; x + 1 < map.size; x++) {
      pairs++;
      if (Math.abs(levelAt(map, x, z) - levelAt(map, x + 1, z)) > steepJump) steep++;
    }
  }
  assert.ok(steep / pairs < 0.05, `${steep} of ${pairs} neighbours were steep`);
});

test('a chunk is just a window onto the world: overlapping chunks agree', () => {
  // This is what will let M4 build many chunks that join up seamlessly.
  const whole = generateHeightMap(DOMINIC, 16, 0, 0);
  const rightHalf = generateHeightMap(DOMINIC, 8, 8, 0); // starts at world column 8
  const lowerHalf = generateHeightMap(DOMINIC, 8, 0, 8); // starts at world row 8
  for (let z = 0; z < 8; z++) {
    for (let x = 0; x < 8; x++) {
      assert.equal(levelAt(rightHalf, x, z), levelAt(whole, x + 8, z));
      assert.equal(levelAt(lowerHalf, x, z), levelAt(whole, x, z + 8));
    }
  }
});

test('works at negative world positions too', () => {
  const map = generateHeightMap(DOMINIC, 8, -20, -20);
  assert.equal(map.levels.length, 64);
  for (const level of map.levels) assert.ok(level >= 0 && level < LEVELS);
});

test('golden fingerprint: the "dominic" world must not change by accident', () => {
  // The first two rows of the default world. If this fails after an edit to
  // the noise, the seed, or the terrain settings, the default world has
  // changed. That is fine if you meant it: update the numbers. It is a bug
  // if you did not. (Saved games and shared seeds rely on this staying put.)
  const map = generateHeightMap(DOMINIC);
  assert.deepEqual(Array.from(map.levels.slice(0, 16)), [1, 0, 0, 0, 0, 0, 0, 0, 0, 7, 12, 16, 20, 22, 23, 23]);
  //assert.deepEqual(Array.from(map.levels.slice(16, 32)), [5, 3, 2, 0, 0, 0, 0, 0, 2, 8, 13, 17, 20, 22, 22, 23]);
  assert.deepEqual(Array.from(map.levels.slice(16, 32)), [19, 16, 12, 8, 7, 7, 6, 12, 5, 3, 2, 0, 0, 0, 0, 0]);
});
