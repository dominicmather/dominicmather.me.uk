import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clearGame, decodeSave, encodeSave, loadGame, saveGame, saveKey, type SaveData } from './save.ts';
import type { TextStore } from './themeStore.ts';

const shape = { seed: 42, size: 192, chunksPerSide: 8 };
const good: SaveData = { version: 1, bits: 30, collected: [5, 900], glitches: [7], level: 2, hero: { x: 10.5, z: 100.5 } };

function fakeStore(): TextStore & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => {
      data[k] = v;
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

test('a save survives the round trip', () => {
  assert.deepEqual(decodeSave(encodeSave(good), shape), good);
});

test('each world has its own save', () => {
  assert.notEqual(saveKey(shape), saveKey({ ...shape, seed: 43 }));
  assert.notEqual(saveKey(shape), saveKey({ ...shape, size: 120 }));
});

test('anything not a valid save for this world is ignored, never a crash', () => {
  const bad = [
    null,
    '',
    'not json',
    '42',
    'null',
    JSON.stringify({ ...good, version: 2 }),
    JSON.stringify({ ...good, bits: -1 }),
    JSON.stringify({ ...good, bits: 1.5 }),
    JSON.stringify({ ...good, collected: [192 * 192] }),
    JSON.stringify({ ...good, collected: 'x' }),
    JSON.stringify({ ...good, level: 12 }),
    JSON.stringify({ ...good, highest: 0 }),
    JSON.stringify({ ...good, highest: 'x' }),
    JSON.stringify({ ...good, glitches: [-1] }),
    JSON.stringify({ ...good, hero: { x: 500, z: 1 } }),
    JSON.stringify({ ...good, hero: null }),
    JSON.stringify({ ...good, hero: { x: 'a', z: 1 } }),
  ];
  for (const text of bad) assert.equal(decodeSave(text, shape), null, String(text));
});

test('an older save with an inflated list is still accepted (the list is ignored)', () => {
  const data = decodeSave(JSON.stringify({ ...good, inflated: [1, 2, 3] }), shape);
  assert.deepEqual(data, good);
});

test('a save from before M7 (no level, no glitches) still loads', () => {
  const old = { version: 1, bits: 12, collected: [3], hero: { x: 1.5, z: 2.5 } };
  assert.deepEqual(decodeSave(JSON.stringify(old), shape), { ...old, glitches: [] });
});

test('duplicates in a save are tidied away', () => {
  const data = decodeSave(JSON.stringify({ ...good, collected: [1, 1, 2] }), shape);
  assert.deepEqual(data?.collected, [1, 2]);
});

test('save, load and clear through a store', () => {
  const store = fakeStore();
  assert.equal(loadGame(store, shape), null);
  saveGame(store, shape, good);
  assert.deepEqual(loadGame(store, shape), good);
  clearGame(store, shape);
  assert.equal(loadGame(store, shape), null);
});

test('blocked storage is harmless', () => {
  const broken: TextStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
    removeItem() {
      throw new Error('blocked');
    },
  };
  assert.equal(loadGame(broken, shape), null);
  saveGame(broken, shape, good);
  clearGame(broken, shape);
  assert.equal(loadGame(null, shape), null);
});

test('the highest level reached round-trips, and saves without it still load', () => {
  const withHighest: SaveData = { ...good, level: 8, highest: 10 };
  assert.deepEqual(decodeSave(encodeSave(withHighest), shape), withHighest);
  assert.equal(decodeSave(encodeSave(good), shape)?.highest, undefined);
});

test('the look and owned items round-trip, and a messy look is cleaned on load', () => {
  const withLook: SaveData = {
    ...good,
    owned: ['cherry'],
    look: { fills: { head: 'cherry', body: null, shoulders: null, hands: null, legs: null }, shapes: { head: 'cube', body: 'icosahedron', shoulders: 'octahedron', hands: 'cube', legs: 'cube' } },
  };
  assert.deepEqual(decodeSave(encodeSave(withLook), shape)?.look, withLook.look);
  assert.deepEqual(decodeSave(encodeSave(withLook), shape)?.owned, ['cherry']);
  const messy = JSON.stringify({ ...good, owned: ['cherry', 'bogus'], look: { fills: { head: 'bogus' } } });
  const loaded = decodeSave(messy, shape);
  assert.deepEqual(loaded?.owned, ['cherry']);
  assert.equal(loaded?.look?.fills.head, null);
});
