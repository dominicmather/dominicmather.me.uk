import assert from 'node:assert/strict';
import { test } from 'node:test';

import { chooseInitialMode, rememberMode, type TextStore } from './themeStore.ts';

function fakeStore(initial: Record<string, string> = {}): TextStore & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
    removeItem: (key) => {
      delete data[key];
    },
  };
}

const brokenStore: TextStore = {
  getItem() {
    throw new Error('storage blocked');
  },
  setItem() {
    throw new Error('storage blocked');
  },
  removeItem() {
    throw new Error('storage blocked');
  },
};

test('with nothing asked for and nothing remembered, we start at night', () => {
  assert.equal(chooseInitialMode(null, fakeStore(), false), 'night');
  assert.equal(chooseInitialMode(null, null, true), 'night');
});

test('a remembered choice is used next time', () => {
  const store = fakeStore();
  rememberMode('day', store);
  assert.equal(chooseInitialMode(null, store, false), 'day');
});

test('follow and oppose are only honoured from storage once unlocked', () => {
  const store = fakeStore();
  rememberMode('follow', store);
  assert.equal(chooseInitialMode(null, store, false), 'night');
  assert.equal(chooseInitialMode(null, store, true), 'follow');
  assert.equal(chooseInitialMode('oppose', store, false), 'oppose', 'the address is for trying things out');
});

test('the address beats the remembered choice', () => {
  const store = fakeStore();
  rememberMode('day', store);
  assert.equal(chooseInitialMode('night', store, false), 'night');
});

test('nonsense in the address or in storage is ignored', () => {
  assert.equal(chooseInitialMode('purple', fakeStore({ 'iso-world-theme': 'also purple' }), true), 'night');
});

test('if storage is blocked the game carries on', () => {
  assert.equal(chooseInitialMode(null, brokenStore, true), 'night');
  assert.doesNotThrow(() => rememberMode('day', brokenStore));
  assert.doesNotThrow(() => rememberMode('day', null));
});
