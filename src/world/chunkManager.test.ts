import assert from 'node:assert/strict';
import { test } from 'node:test';

import { gridNight, toyBoxDay } from '../theme.ts';
import { chunkKey, ChunkManager, chunkWindow, LOAD_RADIUS } from './chunkManager.ts';
import { CHUNK_SIZE } from './terrain.ts';
import { MIN_WORLD_CHUNKS, World } from './world.ts';

test('the window is a square of (2 x radius + 1) chunks each way, centred on the hero\'s chunk', () => {
  const window = chunkWindow(4, -3, 2);
  assert.equal(window.length, 25);
  assert.ok(window.some((c) => c.cx === 2 && c.cz === -5));
  assert.ok(window.some((c) => c.cx === 6 && c.cz === -1));
  assert.ok(!window.some((c) => c.cx === 7));
  assert.equal(new Set(window.map((c) => chunkKey(c.cx, c.cz))).size, 25, 'no chunk listed twice');
});

test('the window is never larger than the smallest world, so no chunk shows twice', () => {
  assert.ok(2 * LOAD_RADIUS + 1 <= MIN_WORLD_CHUNKS);
});

function newManager(): ChunkManager {
  return new ChunkManager(new World(1234, MIN_WORLD_CHUNKS), gridNight, 1);
}

test('the first update builds the whole window', () => {
  const manager = newManager();
  assert.equal(manager.loadedCount, 0);
  manager.update(60, 60, 0);
  assert.equal(manager.loadedCount, 25);
  assert.ok(manager.isLoaded(2, 2), 'his own chunk');
  assert.ok(manager.isLoaded(0, 0) && manager.isLoaded(4, 4), 'two chunks out each way');
});

test('walking inside one chunk builds and deletes nothing', () => {
  const manager = newManager();
  manager.update(60, 60, 0);
  const before = [...manager.root.children];
  manager.update(70, 50, 0.5);
  assert.deepEqual(manager.root.children, before);
});

test('crossing a chunk boundary swaps one row of chunks and keeps the others', () => {
  const manager = newManager();
  manager.update(60, 60, 0); // in chunk (2, 2)
  const kept = manager.root.children.find((c) => c.position.x === 2 * CHUNK_SIZE + CHUNK_SIZE / 2 && c.position.z === 2 * CHUNK_SIZE + CHUNK_SIZE / 2);
  manager.update(3 * CHUNK_SIZE + 1, 60, 1); // now in chunk (3, 2)
  assert.equal(manager.loadedCount, 25);
  assert.ok(!manager.isLoaded(0, 0), 'the far column was deleted');
  assert.ok(manager.isLoaded(5, 4), 'a new column was built ahead');
  assert.ok(manager.root.children.includes(kept as never), 'chunks that stayed in range were not rebuilt');
});

test('chunks sit where the tiles are: a chunk\'s middle is half a chunk past its first tile', () => {
  const manager = newManager();
  manager.update(0.5, 0.5, 0); // chunk (0, 0): window runs from -2 to 2
  const xs = manager.root.children.map((c) => c.position.x);
  assert.ok(xs.includes(CHUNK_SIZE / 2));
  assert.ok(xs.includes(-2 * CHUNK_SIZE + CHUNK_SIZE / 2));
});

test('shift() slides every chunk and renumbers it, rebuilding nothing', () => {
  const world = new World(1234, MIN_WORLD_CHUNKS);
  const manager = new ChunkManager(world, gridNight, 1);
  // Hero near the right edge of the world, then he wraps to the left edge.
  manager.update(world.size - 5, 30, 0);
  const before = [...manager.root.children];
  assert.ok(manager.isLoaded(MIN_WORLD_CHUNKS - 1, 1));
  manager.shift(-world.size, 0);
  manager.update(-5 + world.size - world.size + 0, 30, 0.1); // same spot, new numbering: x = -5
  assert.deepEqual(manager.root.children, before, 'the same meshes, not rebuilt');
  assert.ok(manager.isLoaded(-1, 1), 'the chunk he was standing in is now chunk -1');
});

test('switching theme rebuilds the loaded chunks in the new colours, with nothing left over', () => {
  const manager = newManager();
  manager.update(60, 60, 0);
  const before = [...manager.root.children];
  manager.setTheme(toyBoxDay);
  assert.equal(manager.loadedCount, 0);
  assert.equal(manager.root.children.length, 0, 'old chunks removed from the scene');
  manager.update(60, 60, 0.1);
  assert.equal(manager.loadedCount, 25);
  assert.ok(before.every((old) => !manager.root.children.includes(old)), 'all chunks are new');
});
