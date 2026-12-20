import assert from 'node:assert/strict';
import { test } from 'node:test';

import { gridNight, toyBoxDay } from './theme.ts';
import { chooseInitialTheme, rememberTheme, type TextStore } from './themeStore.ts';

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

test('with nothing asked for and nothing remembered, we start at Grid night', () => {
  assert.equal(chooseInitialTheme(null, fakeStore()), gridNight);
  assert.equal(chooseInitialTheme(null, null), gridNight);
});

test('a remembered choice is used next time', () => {
  const store = fakeStore();
  rememberTheme(toyBoxDay, store);
  assert.equal(chooseInitialTheme(null, store), toyBoxDay);
});

test('the address beats the remembered choice', () => {
  const store = fakeStore();
  rememberTheme(toyBoxDay, store);
  assert.equal(chooseInitialTheme('night', store), gridNight);
});

test('nonsense in the address or in storage is ignored', () => {
  assert.equal(chooseInitialTheme('purple', fakeStore({ 'iso-world-theme': 'also purple' })), gridNight);
});

test('if storage is blocked the game carries on', () => {
  assert.equal(chooseInitialTheme(null, brokenStore), gridNight);
  assert.doesNotThrow(() => rememberTheme(toyBoxDay, brokenStore));
  assert.doesNotThrow(() => rememberTheme(toyBoxDay, null));
});
