import assert from 'node:assert/strict';
import { test } from 'node:test';

import { VERSIONS, moveSelection } from './versions.ts';

test('the menu lists V1.0 then V2.0, each on its own subdomain', () => {
  assert.deepEqual(VERSIONS.map((v) => v.label), ['V1.0', 'V2.0']);
  assert.equal(VERSIONS[0]?.url, 'https://iso-v1.dominicmather.me.uk/');
  assert.equal(VERSIONS[1]?.url, 'https://iso-v2.dominicmather.me.uk/');
});

test('moving the selection stops at the ends', () => {
  assert.equal(moveSelection(0, -1, 2), 0);
  assert.equal(moveSelection(0, 1, 2), 1);
  assert.equal(moveSelection(1, 1, 2), 1);
  assert.equal(moveSelection(1, -1, 2), 0);
});
