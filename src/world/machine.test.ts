import assert from 'node:assert/strict';
import { test } from 'node:test';

import { JUMPABLE_RISE } from '../hero/hero.ts';
import { findSpawn, labelRegions } from '../hero/spawn.ts';
import { hashSeed } from '../math/seed.ts';
import { findMachineSite, MachineBlockedMap, MACHINE_REACH } from './machine.ts';
import { isForbiddenLevel, PEAK_LEVEL } from './terrain.ts';
import { wrapIndex, World } from './world.ts';

const world = new World(hashSeed('dominic'), 8);
const middle = world.size / 2 + 0.5;
const spawn = findSpawn(world, JUMPABLE_RISE, middle, middle) ?? { x: middle, z: middle };
const regions = labelRegions(world, JUMPABLE_RISE);

test('the machine stands on flat dry land in the start region, within a short walk', () => {
  const site = findMachineSite(world, spawn, regions);
  const level = world.levelAtTile(site.column, site.row);
  assert.ok(!isForbiddenLevel(level) && level >= 2);
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const near = world.levelAtTile(site.column + dc, site.row + dr);
      assert.ok(!isForbiddenLevel(near) && Math.abs(near - level) <= 1);
    }
  }
  const local = wrapIndex(site.row, world.size) * world.size + wrapIndex(site.column, world.size);
  assert.equal(regions?.region[local], regions?.best, 'reachable on foot');
  const distance = Math.hypot(site.column + 0.5 - spawn.x, site.row + 0.5 - spawn.z);
  assert.ok(distance >= 5 && distance < 45, `distance ${distance}`);
});

test('the same seed always gives the same site, and a taken tile is skipped', () => {
  const a = findMachineSite(world, spawn, regions);
  assert.deepEqual(findMachineSite(world, spawn, regions), a);
  const b = findMachineSite(world, spawn, regions, (c, r) => !(c === a.column && r === a.row));
  assert.notDeepEqual(b, a);
});

test("the machine's tile blocks the hero only while the machine is active", () => {
  const site = findMachineSite(world, spawn, regions);
  const map = new MachineBlockedMap(world, site, PEAK_LEVEL);
  const real = world.levelAtTile(site.column, site.row);
  assert.equal(map.levelAtTile(site.column, site.row), real);
  map.active = true;
  assert.equal(map.levelAtTile(site.column, site.row), PEAK_LEVEL);
  assert.equal(map.levelAtTile(site.column + world.size, site.row), PEAK_LEVEL, 'also one world round');
  assert.equal(map.levelAtTile(site.column + 1, site.row), world.levelAtTile(site.column + 1, site.row));
  assert.equal(map.size, world.size);
  assert.ok(MACHINE_REACH > 1);
});

test('the beacon blinks faster the nearer he is, between its two limits', async () => {
  const { beaconPeriod, BEACON_FASTEST, BEACON_SLOWEST, BEACON_FAR, MACHINE_REACH } = await import('./machine.ts');
  assert.equal(beaconPeriod(0), BEACON_FASTEST);
  assert.equal(beaconPeriod(MACHINE_REACH), BEACON_FASTEST);
  assert.equal(beaconPeriod(BEACON_FAR), BEACON_SLOWEST);
  assert.equal(beaconPeriod(500), BEACON_SLOWEST);
  let last = 0;
  for (let d = 0; d <= BEACON_FAR; d += 1.5) {
    const p = beaconPeriod(d);
    assert.ok(p >= last);
    last = p;
  }
});
