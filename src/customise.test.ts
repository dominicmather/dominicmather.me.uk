import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  COLOURS,
  COLOUR_COST,
  DEFAULT_SHAPES,
  GRADIENTS,
  GRADIENT_COST,
  SHAPES,
  SHAPE_COST,
  Wardrobe,
  defaultLook,
  machineAppears,
  machineWorks,
  partsForLevel,
  sanitiseLook,
  sanitiseOwned,
  spendLimit,
} from './customise.ts';
import { LEVEL_DROP_BITS, LEVEL_UP_BITS } from './levels.ts';

test('the machine appears at level 8 but only works from level 9', () => {
  assert.equal(machineAppears(7), false);
  assert.equal(machineAppears(8), true);
  assert.equal(machineWorks(8), false);
  assert.equal(machineWorks(9), true);
});

test('level 9 has two parts to customise, level 10 and 11 have five, lower levels none', () => {
  assert.deepEqual(partsForLevel(8), []);
  assert.deepEqual(partsForLevel(9), ['head', 'body']);
  assert.equal(partsForLevel(10).length, 5);
  assert.equal(partsForLevel(11).length, 5);
});

test('he can spend half his purse, but never below his level drop line', () => {
  assert.equal(spendLimit(1000, 9), 120); // 1000 - 880 beats 500 (half)
  assert.equal(spendLimit(2000, 9), 1000); // half beats 2000 - 880
  assert.equal(spendLimit(880, 9), 0);
  assert.equal(spendLimit(100, 9), 0, 'below the line there is nothing to spend');
  assert.equal(spendLimit(0, 9), 0);
});

test('spending the limit can never drop him a level', () => {
  for (let level = 9; level <= 11; level++) {
    for (let bits = LEVEL_UP_BITS[level] as number; bits < 4000; bits += 37) {
      const left = bits - spendLimit(bits, level);
      assert.ok(left >= (LEVEL_DROP_BITS[level] as number), `level ${level}, ${bits} bits`);
      assert.ok(left >= bits / 2 - 1);
    }
  }
});

test('option ids are unique and prices are the documented ones', () => {
  const ids = [...COLOURS, ...GRADIENTS, ...SHAPES].map((o) => o.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(COLOURS.every((c) => c.cost === COLOUR_COST && /^#[0-9a-f]{6}$/.test(c.hex)));
  assert.ok(GRADIENTS.every((g) => g.cost === GRADIENT_COST));
  assert.ok(SHAPES.every((s) => s.cost === SHAPE_COST));
});

test('too short at level 8, nothing is bought', () => {
  const wardrobe = new Wardrobe();
  assert.deepEqual(wardrobe.choose('body', 'cherry', 5000, 8), { ok: false, reason: 'too-short' });
  assert.deepEqual(wardrobe.look, defaultLook());
});

test('buying a colour takes its price once, and then it is his to reuse for free', () => {
  const wardrobe = new Wardrobe();
  assert.deepEqual(wardrobe.choose('body', 'cherry', 1000, 9), { ok: true, cost: COLOUR_COST });
  assert.equal(wardrobe.look.fills.body, 'cherry');
  assert.deepEqual(wardrobe.choose('head', 'cherry', 1000, 9), { ok: true, cost: 0 }, 'already unlocked');
  assert.equal(wardrobe.look.fills.head, 'cherry');
  assert.deepEqual(wardrobe.ownedIds(), ['cherry']);
});

test('the theme colour (null) is always free', () => {
  const wardrobe = new Wardrobe();
  wardrobe.choose('body', 'cherry', 1000, 9);
  assert.deepEqual(wardrobe.choose('body', null, 0, 9), { ok: true, cost: 0 });
  assert.equal(wardrobe.look.fills.body, null);
});

test('he cannot buy what the spending rules do not allow, and nothing changes', () => {
  const wardrobe = new Wardrobe();
  // 890 bits at level 9: only 10 spare above the drop line of 880.
  assert.deepEqual(wardrobe.choose('body', 'cherry', 890, 9), { ok: false, reason: 'too-dear' });
  assert.deepEqual(wardrobe.look, defaultLook());
  assert.deepEqual(wardrobe.ownedIds(), []);
});

test('gradients are open at level 9, shapes only from level 10', () => {
  const wardrobe = new Wardrobe();
  assert.equal(wardrobe.choose('body', 'sunset', 2000, 9).ok, true);
  assert.deepEqual(wardrobe.choose('body', 'cube', 2000, 9), { ok: false, reason: 'locked' });
  assert.deepEqual(wardrobe.choose('legs', 'sphere', 2000, 9), { ok: false, reason: 'unknown-part' });
  assert.deepEqual(wardrobe.choose('legs', 'sphere', 2000, 10), { ok: true, cost: SHAPE_COST });
  assert.equal(wardrobe.look.shapes.legs, 'sphere');
});

test("a part's own default shape is free; the others cost", () => {
  const wardrobe = new Wardrobe();
  wardrobe.choose('head', 'cube', 5000, 10);
  assert.deepEqual(wardrobe.choose('head', DEFAULT_SHAPES.head, 5000, 10), { ok: true, cost: 0 });
  assert.equal(wardrobe.look.shapes.head, 'sphere');
  assert.deepEqual(wardrobe.choose('body', 'sphere', 5000, 10), { ok: true, cost: SHAPE_COST }, 'free only for the part it is the default of');
  assert.deepEqual(wardrobe.choose('legs', 'sphere', 5000, 10), { ok: true, cost: 0 }, 'but once bought it is his for every part');
});

test('unknown ids are refused', () => {
  const wardrobe = new Wardrobe();
  assert.deepEqual(wardrobe.choose('body', 'nonsense', 5000, 10), { ok: false, reason: 'locked' });
});

test('saved looks are cleaned: unknown parts and ids fall back to defaults', () => {
  const messy = { fills: { head: 'cherry', body: 'not-a-colour', tail: 'lime' }, shapes: { legs: 'sphere', head: 'blob' } };
  const look = sanitiseLook(messy);
  assert.equal(look.fills.head, 'cherry');
  assert.equal(look.fills.body, null);
  assert.equal(look.shapes.legs, 'sphere');
  assert.equal(look.shapes.head, 'sphere'); // default
  assert.deepEqual(sanitiseLook('rubbish'), defaultLook());
  assert.deepEqual(sanitiseLook(null), defaultLook());
  assert.deepEqual(sanitiseOwned(['cherry', 'cherry', 'x', 7, 'ocean']), ['cherry', 'ocean']);
  assert.deepEqual(sanitiseOwned('nope'), []);
});

test('a wardrobe restores from a save', () => {
  const wardrobe = new Wardrobe();
  wardrobe.restore({ fills: { body: 'ocean' }, shapes: {} }, ['ocean']);
  assert.equal(wardrobe.look.fills.body, 'ocean');
  assert.deepEqual(wardrobe.choose('head', 'ocean', 0, 9), { ok: true, cost: 0 });
});
