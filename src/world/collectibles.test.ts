import assert from 'node:assert/strict';
import { test } from 'node:test';

import { labelRegions } from '../hero/spawn.ts';
import { JUMPABLE_RISE } from '../hero/hero.ts';
import { CollectibleField, DENSITY, KINDS, kindForRoll, POINTS, WEIGHTS } from './collectibles.ts';
import { isForbiddenLevel } from './terrain.ts';
import { World } from './world.ts';

function fieldFor(seed: number, chunks = 8): { world: World; field: CollectibleField; best: number; region: Int32Array } {
  const world = new World(seed, chunks);
  const regions = labelRegions(world, JUMPABLE_RISE);
  assert.ok(regions);
  return { world, field: new CollectibleField(world, regions), best: regions.best, region: regions.region };
}

function all(world: World, field: CollectibleField) {
  const out = [];
  for (let row = 0; row < world.size; row++) {
    for (let column = 0; column < world.size; column++) {
      const item = field.at(column, row);
      if (item) out.push(item);
    }
  }
  return out;
}

test('a shape is worth as many bits as it has faces', () => {
  assert.deepEqual(POINTS, { tetrahedron: 4, cube: 6, octahedron: 8, dodecahedron: 12, icosahedron: 20 });
});

test('the same seed always scatters the same shapes (and another seed a different set)', () => {
  const a = fieldFor(11);
  const b = fieldFor(11);
  const c = fieldFor(12);
  assert.deepEqual(all(a.world, a.field), all(b.world, b.field));
  assert.notDeepEqual(all(a.world, a.field), all(c.world, c.field));
});

test('they only sit on land he can reach: never on water or peaks, always in the biggest region', () => {
  for (const seed of [1, 2, 3, 4]) {
    const { world, field, best, region } = fieldFor(seed);
    for (const item of all(world, field)) {
      assert.ok(!isForbiddenLevel(world.levelAtTile(item.column, item.row)));
      assert.equal(region[item.row * world.size + item.column], best);
    }
  }
});

test('ids are unique, and the density is close to the target', () => {
  const { world, field } = fieldFor(5);
  const items = all(world, field);
  assert.equal(new Set(items.map((i) => i.id)).size, items.length);
  const perTile = items.length / (world.size * world.size);
  assert.ok(perTile > DENSITY * 0.4 && perTile < DENSITY * 1.2, `density ${perTile}`);
});

test('every kind turns up, commoner kinds more often than rarer ones', () => {
  const counts = new Map<string, number>();
  for (const seed of [21, 22, 23, 24, 25]) {
    const { world, field } = fieldFor(seed);
    for (const item of all(world, field)) counts.set(item.kind, (counts.get(item.kind) ?? 0) + 1);
  }
  for (const kind of KINDS) assert.ok((counts.get(kind) ?? 0) > 0, `${kind} appears`);
  assert.ok((counts.get('tetrahedron') as number) > (counts.get('octahedron') as number));
  assert.ok((counts.get('octahedron') as number) > (counts.get('icosahedron') as number));
});

test('kindForRoll covers 0 to 1 in proportion to the weights', () => {
  assert.equal(kindForRoll(0), 'tetrahedron');
  assert.equal(kindForRoll(0.999999), 'icosahedron');
  const total = KINDS.reduce((s, k) => s + WEIGHTS[k], 0);
  assert.equal(kindForRoll((WEIGHTS.tetrahedron + 0.5) / total), 'cube');
});

test('inChunk lists exactly the items on that chunk\'s tiles, and wraps round the world', () => {
  const { world, field } = fieldFor(7);
  const items = all(world, field);
  let counted = 0;
  for (let cz = 0; cz < world.chunksPerSide; cz++) {
    for (let cx = 0; cx < world.chunksPerSide; cx++) {
      const inChunk = field.inChunk(cx, cz);
      counted += inChunk.length;
      for (const item of inChunk) {
        assert.equal(Math.floor(item.column / world.chunkSize), cx);
        assert.equal(Math.floor(item.row / world.chunkSize), cz);
      }
    }
  }
  assert.equal(counted, items.length);
  assert.equal(field.inChunk(-1, 0), field.inChunk(world.chunksPerSide - 1, 0));
});

test('at() wraps like the world does', () => {
  const { world, field } = fieldFor(9);
  const item = all(world, field)[0];
  assert.ok(item);
  assert.deepEqual(field.at(item.column + world.size, item.row - world.size), item);
});
