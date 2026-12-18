import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fractalNoise2, hashToUnit, valueNoise2 } from './noise.ts';
import { hashSeed } from './seed.ts';

test('hashSeed is repeatable and spreads different words apart', () => {
  assert.equal(hashSeed('dominic'), hashSeed('dominic'));
  assert.notEqual(hashSeed('dominic'), hashSeed('Dominic'));
  assert.notEqual(hashSeed('cat'), hashSeed('cut'));
  assert.equal(hashSeed(''), 0x811c9dc5); // the FNV starting value
});

test('hashSeed golden values (changing these changes every seeded world!)', () => {
  // A "golden value" test pins down an exact answer. If someone edits the
  // hash and these fail, then every shared seed would silently start making
  // a different world. That should be a deliberate decision, not an accident.
  assert.equal(hashSeed('a'), 0xe40c292c); // the published FNV-1a value
  assert.equal(hashSeed('dominic'), 0x5b004f90);
});

test('hashToUnit is repeatable, in range, and depends on every input', () => {
  assert.equal(hashToUnit(1, 2, 3), hashToUnit(1, 2, 3));
  for (let i = 0; i < 1000; i++) {
    const v = hashToUnit(7, i, -i * 3);
    assert.ok(v >= 0 && v < 1, `out of range: ${v}`);
  }
  assert.notEqual(hashToUnit(1, 2, 3), hashToUnit(2, 2, 3)); // seed
  assert.notEqual(hashToUnit(1, 2, 3), hashToUnit(1, 3, 3)); // x
  assert.notEqual(hashToUnit(1, 2, 3), hashToUnit(1, 2, 4)); // y
});

test('hashToUnit looks evenly spread (mean near 0.5)', () => {
  let sum = 0;
  const n = 10000;
  for (let i = 0; i < n; i++) sum += hashToUnit(42, i, i * 7);
  assert.ok(Math.abs(sum / n - 0.5) < 0.02, `mean was ${sum / n}`);
});

test('valueNoise2 equals the hashed value exactly on grid points', () => {
  assert.equal(valueNoise2(5, 3, 4), hashToUnit(5, 3, 4));
  assert.equal(valueNoise2(5, -2, 9), hashToUnit(5, -2, 9));
});

test('valueNoise2 is repeatable, in range, and seed-dependent', () => {
  assert.equal(valueNoise2(1, 2.5, 3.5), valueNoise2(1, 2.5, 3.5));
  assert.notEqual(valueNoise2(1, 2.5, 3.5), valueNoise2(2, 2.5, 3.5));
  for (let i = 0; i < 500; i++) {
    const v = valueNoise2(9, i * 0.37 - 50, i * 0.61 - 80);
    assert.ok(v >= 0 && v < 1, `out of range: ${v}`);
  }
});

test('valueNoise2 is smooth: tiny steps give tiny changes', () => {
  let biggestJump = 0;
  for (let i = 0; i < 2000; i++) {
    const x = i * 0.01;
    const jump = Math.abs(valueNoise2(3, x + 0.01, 2.2) - valueNoise2(3, x, 2.2));
    biggestJump = Math.max(biggestJump, jump);
  }
  assert.ok(biggestJump < 0.05, `biggest jump was ${biggestJump}`);
});

test('valueNoise2 works for negative coordinates', () => {
  const v = valueNoise2(4, -3.25, -7.75);
  assert.ok(v >= 0 && v < 1);
  // Just either side of zero must be smooth, not jump at the origin.
  assert.ok(Math.abs(valueNoise2(4, -0.001, 0.5) - valueNoise2(4, 0.001, 0.5)) < 0.01);
});

test('fractalNoise2 is repeatable and in range', () => {
  assert.equal(fractalNoise2(8, 1.1, 2.2, 3), fractalNoise2(8, 1.1, 2.2, 3));
  for (let i = 0; i < 500; i++) {
    const v = fractalNoise2(8, i * 0.13, i * 0.29, 4);
    assert.ok(v >= 0 && v < 1, `out of range: ${v}`);
  }
});

test('fractalNoise2 with one octave equals plain value noise', () => {
  assert.equal(fractalNoise2(6, 2.3, 4.1, 1), valueNoise2(6, 2.3, 4.1));
});
