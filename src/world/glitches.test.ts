import assert from 'node:assert/strict';
import { test } from 'node:test';

import { JUMPABLE_RISE } from '../hero/hero.ts';
import { labelRegions } from '../hero/spawn.ts';
import { GLITCH_DENSITY, GLITCH_SAFE_RADIUS, GlitchField } from './glitches.ts';
import { isForbiddenLevel } from './terrain.ts';
import { World } from './world.ts';

const spawn = { x: 96.5, z: 96.5 };

function fieldFor(seed: number) {
  const world = new World(seed, 8);
  const regions = labelRegions(world, JUMPABLE_RISE);
  assert.ok(regions);
  return { world, regions, field: new GlitchField(world, regions, spawn) };
}

function all(world: World, field: GlitchField) {
  const out = [];
  for (let row = 0; row < world.size; row++) {
    for (let column = 0; column < world.size; column++) {
      const g = field.at(column, row);
      if (g) out.push(g);
    }
  }
  return out;
}

test('glitches are repeatable, on reachable land only, and never near the start', () => {
  for (const seed of [1, 2, 3]) {
    const { world, regions, field } = fieldFor(seed);
    const again = new GlitchField(world, regions, spawn);
    const list = all(world, field);
    assert.deepEqual(list, all(world, again));
    assert.ok(list.length > 0);
    for (const g of list) {
      assert.ok(!isForbiddenLevel(world.levelAtTile(g.column, g.row)));
      assert.equal(regions.region[g.row * world.size + g.column], regions.best);
      const dx = Math.abs(g.column + 0.5 - spawn.x);
      const dz = Math.abs(g.row + 0.5 - spawn.z);
      assert.ok(Math.hypot(Math.min(dx, world.size - dx), Math.min(dz, world.size - dz)) > GLITCH_SAFE_RADIUS);
    }
  }
});

test('they are rarer than shapes: about GLITCH_DENSITY of tiles, unique ids', () => {
  const { world, field } = fieldFor(5);
  const list = all(world, field);
  assert.equal(new Set(list.map((g) => g.id)).size, list.length);
  const perTile = list.length / (world.size * world.size);
  assert.ok(perTile > GLITCH_DENSITY * 0.4 && perTile < GLITCH_DENSITY * 1.2, `density ${perTile}`);
});

test('inChunk covers every glitch exactly once and wraps', () => {
  const { world, field } = fieldFor(7);
  let counted = 0;
  for (let cz = 0; cz < world.chunksPerSide; cz++) {
    for (let cx = 0; cx < world.chunksPerSide; cx++) counted += field.inChunk(cx, cz).length;
  }
  assert.equal(counted, all(world, field).length);
  assert.equal(field.inChunk(-1, -1), field.inChunk(world.chunksPerSide - 1, world.chunksPerSide - 1));
});
