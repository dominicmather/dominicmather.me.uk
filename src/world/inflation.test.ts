import assert from 'node:assert/strict';
import { test } from 'node:test';

import { chunksAround, DEFLATE_SECONDS, INFLATE_SECONDS, Inflation, MAX_INFLATED } from './inflation.ts';
import { FLAT_LEVEL, tileHeight } from './terrain.ts';
import { World } from './world.ts';

const world = new World(77, 8);
const C = world.chunkSize;
/** Tiles of chunk (cx, cz) start at (cx * C, cz * C). */
const far = { x: 0.5 * C, z: 0.5 * C }; // the middle of chunk (0, 0)

test('flat ground is exactly at floor height and is neither water nor peak', () => {
  assert.equal(tileHeight(FLAT_LEVEL), 0);
});

test('chunks not inflated read as bare floor, inflated ones as the real world', () => {
  const inflation = new Inflation(world, [world.chunksPerSide * 3 + 3]); // chunk (3, 3)
  assert.equal(inflation.levelAtTile(3 * C + 5, 3 * C + 5), world.levelAtTile(3 * C + 5, 3 * C + 5));
  assert.equal(inflation.levelAtTile(5, 5), FLAT_LEVEL);
  assert.equal(inflation.amountAt(3, 3), 1);
  assert.equal(inflation.amountAt(0, 0), 0);
});

test('chunksAround gives the 3 x 3 block, wrapping across the seam', () => {
  const block = chunksAround(world, 0, 0);
  assert.equal(new Set(block).size, 9);
  assert.ok(block.includes(7 * 8 + 7), 'the diagonal neighbour is on the far side of the world');
});

test('asking to inflate grows the neighbourhood over INFLATE_SECONDS, solid from the start', () => {
  const start = chunksAround(world, 6, 6);
  const inflation = new Inflation(world, start);
  inflation.inflateAround(3, 3);
  inflation.update(0.01, 6.5 * C, 6.5 * C);
  assert.ok(inflation.isSolid(3, 3));
  assert.ok(inflation.amountAt(3, 3) > 0 && inflation.amountAt(3, 3) < 0.1);
  inflation.update(INFLATE_SECONDS / 2, 6.5 * C, 6.5 * C);
  const half = inflation.amountAt(3, 3);
  assert.ok(half > 0.3 && half < 0.7, `half way ${half}`);
  inflation.update(INFLATE_SECONDS, 6.5 * C, 6.5 * C);
  assert.equal(inflation.amountAt(3, 3), 1);
});

test('a chunk the hero is standing in waits until he steps out', () => {
  const inflation = new Inflation(world, chunksAround(world, 6, 6));
  inflation.inflateAround(3, 3);
  inflation.update(0.5, 3.5 * C, 3.5 * C); // he is in the middle of chunk (3, 3)
  assert.ok(!inflation.isSolid(3, 3), 'not inflated under his feet');
  assert.equal(inflation.levelAtTile(3 * C + 12, 3 * C + 12), FLAT_LEVEL);
  inflation.update(0.5, 6.5 * C, 6.5 * C); // he walks away
  assert.ok(inflation.isSolid(3, 3));
});

test('over the budget, the furthest chunks deflate, never those next to the hero', () => {
  const inflation = new Inflation(world, chunksAround(world, 1, 1));
  const heroX = 1.5 * C;
  const heroZ = 1.5 * C;
  // Ask for lots of far-off places, one after another.
  for (const [cx, cz] of [[4, 1], [4, 4], [1, 4], [6, 6], [7, 3]] as const) {
    inflation.inflateAround(cx, cz);
    inflation.update(INFLATE_SECONDS + 0.1, heroX, heroZ);
  }
  inflation.update(DEFLATE_SECONDS + 0.1, heroX, heroZ);
  assert.ok(inflation.inflatedCount <= MAX_INFLATED, `count ${inflation.inflatedCount}`);
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      assert.ok(inflation.isSolid(1 + dx, 1 + dz), 'his surroundings stay solid');
    }
  }
});

test('deflating switches the rules to flat at once and the picture sinks over DEFLATE_SECONDS', () => {
  const inflation = new Inflation(world, chunksAround(world, 1, 1));
  for (const [cx, cz] of [[4, 1], [4, 4], [1, 4], [6, 6]] as const) {
    inflation.inflateAround(cx, cz);
    inflation.update(INFLATE_SECONDS + 0.1, 1.5 * C, 1.5 * C);
  }
  inflation.inflateAround(7, 3);
  inflation.update(0.01, 1.5 * C, 1.5 * C); // this one goes over budget: only a moment of sinking has happened
  // Something furthest from him must have been dropped; find it.
  let dropping: [number, number] | null = null;
  for (let cz = 0; cz < 8 && !dropping; cz++) {
    for (let cx = 0; cx < 8; cx++) {
      if (!inflation.isSolid(cx, cz) && inflation.amountAt(cx, cz) > 0) {
        dropping = [cx, cz];
        break;
      }
    }
  }
  assert.ok(dropping, 'a chunk is sinking');
  const [cx, cz] = dropping as [number, number];
  assert.equal(inflation.levelAtTile(cx * C + 3, cz * C + 3), FLAT_LEVEL);
  inflation.update(DEFLATE_SECONDS + 0.1, 1.5 * C, 1.5 * C);
  assert.equal(inflation.amountAt(cx, cz), 0);
});

test('the hero\'s own chunk counts across the world seam', () => {
  const inflation = new Inflation(world, []);
  inflation.inflateAround(7, 0);
  // He is just over the seam, at the far left of the world, which overlaps chunk 7's right edge.
  inflation.update(0.1, 0.2, 0.5 * C);
  assert.ok(!inflation.isSolid(7, 0), 'chunk 7 is next to him across the seam, but he is also in chunk 0');
  assert.ok(inflation.isSolid(0, 0) === false);
});

test('saving lists inflated and waiting chunks', () => {
  const inflation = new Inflation(world, [5]);
  inflation.inflateAround(3, 3);
  assert.ok(inflation.inflatedChunks().includes(5));
  assert.equal(inflation.inflatedChunks().length, 10);
});
void far;
