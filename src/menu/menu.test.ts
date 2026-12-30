import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EMPTY_SUMMARY, readSummary, summariseSaves } from './summary.ts';
import { VERSIONS, moveSelection } from './versions.ts';

test('the menu lists V1.0 (this site) then V2.0 (its own subdomain)', () => {
  assert.deepEqual(VERSIONS.map((v) => v.label), ['V1.0', 'V2.0']);
  assert.ok(VERSIONS[0]?.url);
  assert.equal(VERSIONS[1]?.url, 'https://iso-v2.dominicmather.me.uk/');
});

test('moving the selection stops at the ends', () => {
  assert.equal(moveSelection(0, -1, 2), 0);
  assert.equal(moveSelection(0, 1, 2), 1);
  assert.equal(moveSelection(1, 1, 2), 1);
  assert.equal(moveSelection(1, -1, 2), 0);
});

test('no saves, or rubbish, means level 1 with nothing', () => {
  assert.deepEqual(summariseSaves([]), EMPTY_SUMMARY);
  assert.deepEqual(summariseSaves([null, '', 'not json', '42', '{"bits":"lots"}', '{"bits":-5}']), EMPTY_SUMMARY);
});

test('the furthest-along save wins and a bad level falls back to 1', () => {
  const summary = summariseSaves(['{"bits":100,"level":3}', '{"bits":500,"level":6}', '{"bits":300,"level":5}']);
  assert.equal(summary.level, 6);
  assert.equal(summary.bits, 500);
  assert.ok(summary.fraction >= 0 && summary.fraction <= 1);
  assert.equal(summariseSaves(['{"bits":10,"level":99}']).level, 1);
  assert.equal(summariseSaves(['{"bits":900,"level":8,"highest":10}']).highest, 10);
  assert.equal(summariseSaves(['{"bits":900,"level":8}']).highest, 8);
});

test('readSummary only looks at V1.0 save keys and survives blocked storage', () => {
  const data: Record<string, string> = {
    'iso-world-save-v1:1:192': '{"bits":250,"level":4}',
    'something-else': '{"bits":9999,"level":9}',
    'iso-world-mode': 'day',
  };
  const keys = Object.keys(data);
  const storage = { length: keys.length, key: (i: number) => keys[i] ?? null, getItem: (k: string) => data[k] ?? null };
  assert.equal(readSummary(storage).bits, 250);
  assert.deepEqual(readSummary(null), EMPTY_SUMMARY);
  const blocked = { length: 1, key: () => { throw new Error('blocked'); }, getItem: () => null };
  assert.deepEqual(readSummary(blocked), EMPTY_SUMMARY);
});
