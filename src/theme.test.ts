import assert from 'node:assert/strict';
import { test } from 'node:test';

import { colourRamp, gridNight, nextTheme, THEMES, toyBoxDay, themeById } from './theme.ts';
import { LEVELS } from './world/terrain.ts';

const channels = (c: number): [number, number, number] => [(c >> 16) & 0xff, (c >> 8) & 0xff, c & 0xff];
const brightness = (c: number): number => {
  const [r, g, b] = channels(c);
  return 0.299 * r + 0.587 * g + 0.114 * b;
};
const distance = (a: number, b: number): number => {
  const [ar, ag, ab] = channels(a);
  const [br, bg, bb] = channels(b);
  return Math.hypot(ar - br, ag - bg, ab - bb);
};

test('colourRamp hits its key colours exactly and blends between them', () => {
  const ramp = colourRamp([[0, 0x000000], [4, 0xff8040]], 5);
  assert.equal(ramp.length, 5);
  assert.equal(ramp[0], 0x000000);
  assert.equal(ramp[4], 0xff8040);
  assert.equal(ramp[2], 0x804020); // halfway: each channel halved (rounded)
});

test('colourRamp holds the first colour before the first stop and the last after the last stop', () => {
  const ramp = colourRamp([[1, 0x112233], [2, 0x445566]], 4);
  assert.equal(ramp[0], 0x112233);
  assert.equal(ramp[3], 0x445566);
});

test('every theme has exactly one terrain colour per level, all valid colours', () => {
  for (const theme of THEMES) {
    assert.equal(theme.terrain.levels.length, LEVELS, theme.name);
    for (const colour of theme.terrain.levels) assert.ok(Number.isInteger(colour) && colour >= 0 && colour <= 0xffffff, theme.name);
  }
});

test('themes have distinct ids and look the ids up', () => {
  assert.equal(new Set(THEMES.map((t) => t.id)).size, THEMES.length);
  assert.equal(themeById('day'), toyBoxDay);
  assert.equal(themeById('night'), gridNight);
  assert.equal(themeById('midnight'), undefined);
  assert.equal(themeById(null), undefined);
});

test('Select cycles through every theme and wraps round', () => {
  let theme = THEMES[0]!;
  const seen = [theme];
  for (let i = 0; i < THEMES.length; i++) {
    theme = nextTheme(theme);
    seen.push(theme);
  }
  assert.equal(seen[seen.length - 1], THEMES[0], 'back to the start after one full cycle');
  assert.equal(new Set(seen).size, THEMES.length, 'visited each theme');
});

test('the day theme really is light and the night theme dark', () => {
  assert.ok(brightness(toyBoxDay.background) > 180);
  assert.ok(brightness(gridNight.background) < 40);
  assert.ok(toyBoxDay.ambient.intensity > gridNight.ambient.intensity);
});

test('the hero stands out from every terrain colour in every theme', () => {
  for (const theme of THEMES) {
    for (const [level, colour] of theme.terrain.levels.entries()) {
      assert.ok(distance(theme.hero.body, colour) > 90, `${theme.name}: level ${level} is too close to the hero`);
    }
  }
});

test('the highest level is lighter than the lowest, and water is bluer than mud, in every theme', () => {
  for (const theme of THEMES) {
    const levels = theme.terrain.levels;
    assert.ok(brightness(levels[LEVELS - 1]!) > brightness(levels[0]!), theme.name);
    const [, , waterBlue] = channels(levels[0]!);
    const [mudRed, , mudBlue] = channels(levels[3]!);
    assert.ok(waterBlue > mudBlue && waterBlue > mudRed * 0.5, `${theme.name}: water should look like water`);
  }
});

test('the glints can be seen against the surface they sparkle on (white added to a colour can only brighten)', () => {
  // Additive white cannot show on a colour that is already white; there must be headroom.
  for (const theme of THEMES) {
    assert.ok(brightness(theme.terrain.levels[0]!) < 200, `${theme.name}: water too bright for ripples`);
    assert.ok(brightness(theme.terrain.levels[LEVELS - 1]!) < 254.5 || theme === gridNight, `${theme.name}: snow has no headroom for glints`);
  }
});
