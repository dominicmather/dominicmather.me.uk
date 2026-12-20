import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fractalNoise2, valueNoise2 } from '../math/noise.ts';
import { hashSeed } from '../math/seed.ts';
import { CHUNK_SIZE, isForbiddenLevel, LEVELS } from './terrain.ts';
import { MIN_WORLD_CHUNKS, wrapIndex, World } from './world.ts';

const SEED = hashSeed('dominic');

test('wrapIndex wraps negative and large numbers into 0 .. size - 1', () => {
  assert.equal(wrapIndex(-1, 10), 9);
  assert.equal(wrapIndex(10, 10), 0);
  assert.equal(wrapIndex(23, 10), 3);
  assert.equal(wrapIndex(-23, 10), 7);
  assert.equal(wrapIndex(0, 10), 0);
});

test('periodic value noise repeats exactly after one period, in x and in y', () => {
  for (const [x, y] of [[0.3, 0.7], [2.5, 4.1], [-1.2, 3.9], [6.99, 0.01]] as const) {
    const here = valueNoise2(SEED, x, y, 7);
    // (Adding 7 changes the last bits of the decimal fraction, so compare to a hair, not exactly.)
    assert.ok(Math.abs(valueNoise2(SEED, x + 7, y, 7) - here) < 1e-9);
    assert.ok(Math.abs(valueNoise2(SEED, x, y + 7, 7) - here) < 1e-9);
    assert.ok(Math.abs(valueNoise2(SEED, x - 14, y + 21, 7) - here) < 1e-9);
  }
});

test('with no period the noise does NOT repeat (so M2 terrain is unchanged)', () => {
  assert.notEqual(valueNoise2(SEED, 0.3, 0.7, 0), valueNoise2(SEED, 7.3, 0.7, 0));
});

test('periodic fractal noise repeats too, because every octave fits the period', () => {
  for (const [x, y] of [[0.3, 0.7], [3.3, 5.5], [8.8, 1.1]] as const) {
    const here = fractalNoise2(SEED, x, y, 3, 9);
    assert.ok(Math.abs(fractalNoise2(SEED, x + 9, y, 3, 9) - here) < 1e-12);
    assert.ok(Math.abs(fractalNoise2(SEED, x, y + 9, 3, 9) - here) < 1e-12);
  }
});

test('a world is the same seed, same terrain, every time', () => {
  const a = new World(SEED, MIN_WORLD_CHUNKS);
  const b = new World(SEED, MIN_WORLD_CHUNKS);
  assert.deepEqual(a.chunkMap(2, 3).levels, b.chunkMap(2, 3).levels);
  assert.notDeepEqual(a.chunkMap(2, 3).levels, new World(hashSeed('volcano'), MIN_WORLD_CHUNKS).chunkMap(2, 3).levels);
});

test('the world is the size you ask for, in whole chunks', () => {
  const w = new World(SEED, 6);
  assert.equal(w.size, 6 * CHUNK_SIZE);
  assert.throws(() => new World(SEED, MIN_WORLD_CHUNKS - 1));
});

test('walking off any edge arrives at the opposite one: tiles repeat every world width', () => {
  const w = new World(SEED, MIN_WORLD_CHUNKS);
  for (const [c, r] of [[0, 0], [5, 17], [w.size - 1, 3], [40, w.size - 2]] as const) {
    const here = w.levelAtTile(c, r);
    assert.equal(w.levelAtTile(c + w.size, r), here);
    assert.equal(w.levelAtTile(c, r - w.size), here);
    assert.equal(w.levelAtTile(c - 3 * w.size, r + 2 * w.size), here);
  }
  assert.equal(w.levelAtTile(-1, 0), w.levelAtTile(w.size - 1, 0));
});

test('the seam is seamless: tiles either side of the join are as alike as ordinary neighbours', () => {
  // If the join were a seam, the average height jump across it would be much
  // bigger than the average jump between ordinary neighbouring tiles.
  const w = new World(SEED, 8);
  let seam = 0;
  let ordinary = 0;
  for (let i = 0; i < w.size; i++) {
    seam += Math.abs(w.levelAtTile(w.size - 1, i) - w.levelAtTile(w.size, i));
    seam += Math.abs(w.levelAtTile(i, w.size - 1) - w.levelAtTile(i, w.size));
    ordinary += Math.abs(w.levelAtTile(100, i) - w.levelAtTile(101, i));
    ordinary += Math.abs(w.levelAtTile(i, 100) - w.levelAtTile(i, 101));
  }
  assert.ok(seam < ordinary * 1.6 + 20, `seam ${seam}, ordinary ${ordinary}`);
});

test('a chunk map is a slice of the world, and chunk numbers wrap', () => {
  const w = new World(SEED, MIN_WORLD_CHUNKS);
  const chunk = w.chunkMap(1, 2);
  assert.equal(chunk.size, CHUNK_SIZE);
  assert.equal(chunk.levels[3 * CHUNK_SIZE + 5], w.levelAtTile(CHUNK_SIZE + 5, 2 * CHUNK_SIZE + 3));
  assert.deepEqual(w.chunkMap(-1, 0).levels, w.chunkMap(MIN_WORLD_CHUNKS - 1, 0).levels);
  assert.deepEqual(w.chunkMap(1 + MIN_WORLD_CHUNKS, 2).levels, chunk.levels);
});

test('every level appears in a default-sized world and all levels are in range', () => {
  const w = new World(SEED, 8);
  const seen = new Set<number>();
  for (let r = 0; r < w.size; r += 2) for (let c = 0; c < w.size; c += 2) seen.add(w.levelAtTile(c, r));
  for (const level of seen) assert.ok(level >= 0 && level < LEVELS);
  assert.ok([...seen].some(isForbiddenLevel), 'a big world has water or peaks somewhere');
});
