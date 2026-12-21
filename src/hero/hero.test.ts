import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  DIFFICULT_SPEED_FACTOR,
  LEVELS,
  PEAK_LEVEL,
  tileHeight,
  WATER_LEVEL,
  centredSource,
  type TileSource,
} from '../world/terrain.ts';
import { AUTO_STEP, GRAVITY, HERO_HALF_SIZE, HERO_SPEED, Hero, JUMP_APEX, JUMP_SPEED, JUMPABLE_RISE } from './hero.ts';

/**
 * Test levels are written as `L + n` so they sit mid-range: level 0 (water),
 * the top level (peaks) and the two difficult levels next to them are special
 * and have tests of their own.
 */
const L = 8;

/** A map where every tile has the same level, so only the hero's rules matter. */
function flatMap(level = L + 1, size = 16): TileSource {
  return centredSource({ size, levels: new Uint8Array(size * size).fill(level) });
}

/** A map built from a function of (column, row), for walls and drops. */
function mapFrom(levelAt: (column: number, row: number) => number, size = 16): TileSource {
  const levels = new Uint8Array(size * size);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) levels[row * size + column] = levelAt(column, row);
  }
  return centredSource({ size, levels });
}

/** Run the hero for `seconds` at `fps` frames per second. */
function run(hero: Hero, seconds: number, held: Parameters<Hero['update']>[1], yaw: number, fps = 60): void {
  const frames = Math.round(seconds * fps);
  for (let i = 0; i < frames; i++) hero.update(1 / fps, held, yaw);
}

test('he starts facing the camera, standing on the ground', () => {
  const hero = new Hero(flatMap(L + 2), 4);
  assert.equal(hero.facing, 180);
  assert.equal(hero.y, tileHeight(L + 2));
  assert.equal(hero.ground, tileHeight(L + 2));
});

test('with nothing held he stays put', () => {
  const hero = new Hero(flatMap(), 4);
  run(hero, 2, [], 45);
  assert.equal(hero.x, 0.5);
  assert.equal(hero.z, 0.5);
});

test('holding up walks away from the camera at the walking speed', () => {
  const hero = new Hero(flatMap(), 4, 0.5, 4.5);
  run(hero, 1, ['up'], 0); // camera on the +z side: away is -z
  assert.ok(Math.abs(hero.x - 0.5) < 1e-9);
  assert.ok(Math.abs(hero.z - (4.5 - HERO_SPEED)) < 1e-6, `z was ${hero.z}`);
});

test('holding down walks towards the camera; right and left walk sideways', () => {
  const down = new Hero(flatMap(), 4, 0.5, -4.5);
  run(down, 1, ['down'], 0);
  assert.ok(down.z > -4.5 + HERO_SPEED - 1e-6);

  const right = new Hero(flatMap(), 4, -4.5, 0.5);
  run(right, 1, ['right'], 0);
  assert.ok(right.x > -4.5 + HERO_SPEED - 1e-6);

  const left = new Hero(flatMap(), 4, 4.5, 0.5);
  run(left, 1, ['left'], 0);
  assert.ok(left.x < 4.5 - HERO_SPEED + 1e-6);
});

test('at yaw 45, up the screen is a diagonal across the world', () => {
  const hero = new Hero(flatMap(), 4, 4.5, 4.5);
  run(hero, 1, ['up'], 45);
  assert.ok(hero.x < 4.5 && hero.z < 4.5);
  assert.ok(Math.abs(hero.x - hero.z) < 1e-9, 'equal movement in x and z');
  assert.ok(Math.abs(Math.hypot(hero.x - 4.5, hero.z - 4.5) - HERO_SPEED) < 1e-6, 'still the same speed');
});

test('after the view turns, the same key walks a different way across the world', () => {
  const a = new Hero(flatMap(), 4, 0.5, 0.5);
  const b = new Hero(flatMap(), 4, 0.5, 0.5);
  run(a, 0.5, ['up'], 45);
  run(b, 0.5, ['up'], 135);
  assert.ok(a.x < 0.5 && a.z < 0.5, 'yaw 45: towards -x and -z');
  assert.ok(b.x < 0.5 && b.z > 0.5, 'yaw 135: towards -x and +z');
});

test('he covers the same distance at any frame rate', () => {
  const slow = new Hero(flatMap(), 4, 4.5, 4.5);
  const fast = new Hero(flatMap(), 4, 4.5, 4.5);
  run(slow, 1, ['up'], 45, 30);
  run(fast, 1, ['up'], 45, 144);
  assert.ok(Math.abs(slow.x - fast.x) < 1e-6);
  assert.ok(Math.abs(slow.z - fast.z) < 1e-6);
});

test('8 angles: a diagonal keypress is no faster than a straight one', () => {
  const straight = new Hero(flatMap(), 8, 0.5, 0.5);
  const diagonal = new Hero(flatMap(), 8, 0.5, 0.5);
  run(straight, 0.5, ['up'], 45);
  run(diagonal, 0.5, ['up', 'right'], 45);
  const d1 = Math.hypot(straight.x - 0.5, straight.z - 0.5);
  const d2 = Math.hypot(diagonal.x - 0.5, diagonal.z - 0.5);
  assert.ok(Math.abs(d1 - d2) < 1e-6);
});

test('he cannot leave the chunk, however long he walks', () => {
  const limit = 8 - HERO_HALF_SIZE;
  for (const key of ['up', 'down', 'left', 'right'] as const) {
    for (const yaw of [0, 45, 135]) {
      const hero = new Hero(flatMap(), 4);
      run(hero, 10, [key], yaw);
      assert.ok(Math.abs(hero.x) <= limit + 1e-9 && Math.abs(hero.z) <= limit + 1e-9, `${key} at yaw ${yaw}`);
    }
  }
});

test('facing turns smoothly to the new heading and settles on it', () => {
  const hero = new Hero(flatMap(), 4);
  hero.update(1 / 60, ['up'], 0);
  // Turning from facing the camera (180) to facing away (0) is exactly half a
  // turn, so either way round is equally short; he goes the positive way.
  // After one frame he has begun to turn but is not there yet.
  assert.ok(hero.facing > 180 && hero.facing < 360, `facing was ${hero.facing}`);
  run(hero, 2, ['up'], 0);
  assert.ok(Math.abs(hero.facing - 0) < 0.1 || Math.abs(hero.facing - 360) < 0.1);
});

test('facing takes the short way round the seam (left to up goes through 315)', () => {
  const hero = new Hero(flatMap(), 4, 0.5, 4.5);
  run(hero, 1, ['left'], 0);
  assert.ok(Math.abs(hero.facing - 270) < 0.1);
  hero.update(1 / 60, ['up'], 0);
  assert.ok(hero.facing > 270 && hero.facing < 360, `facing was ${hero.facing}`);
});

test('turning the view does not change which way he faces on the screen', () => {
  const hero = new Hero(flatMap(), 4);
  run(hero, 1, ['down'], 45);
  const before = hero.facing;
  run(hero, 1, [], 225); // the camera has turned half way round; he is standing still
  assert.equal(hero.facing, before);
});

test('a step up of two levels is allowed, and he ends up standing on it', () => {
  // Level 0 to the left of column 8, level 2 from column 8 on: rise of 2 levels.
  const hero = new Hero(mapFrom((column) => (column < 8 ? L : L + 2)), 4, -2.5, 0.5);
  assert.ok(tileHeight(L + 2) - tileHeight(L) <= AUTO_STEP + 1e-9);
  run(hero, 2, ['right'], 0);
  assert.ok(hero.x > 0.5, `x was ${hero.x}`);
  assert.equal(hero.ground, tileHeight(L + 2));
  assert.equal(hero.y, tileHeight(L + 2));
});

test('a cliff that is too tall stops him, and he stays outside it', () => {
  const hero = new Hero(mapFrom((column) => (column < 8 ? L : L + 7)), 4, -3.5, 0.5);
  run(hero, 3, ['right'], 0);
  // The wall starts at world x = 0. His footprint must stay left of it.
  assert.ok(hero.x <= -HERO_HALF_SIZE + 1e-9, `x was ${hero.x}`);
  assert.ok(hero.x > -HERO_HALF_SIZE - 0.2, 'he walked right up to it');
  assert.equal(hero.ground, tileHeight(L));
});

test('walking diagonally into a wall slides along it', () => {
  const hero = new Hero(mapFrom((column) => (column < 8 ? L : L + 7)), 8, -3.5, 5.5);
  run(hero, 1.5, ['up', 'right'], 0);
  assert.ok(hero.x <= -HERO_HALF_SIZE + 1e-9, `x was ${hero.x}`);
  assert.ok(hero.z < 5.5 - 2, `z was ${hero.z}: he should have slid up the wall`);
});

test('he can step down any distance, but eases down rather than teleporting', () => {
  const hero = new Hero(mapFrom((column) => (column < 8 ? L + 5 : L)), 4, -2.5, 0.5);
  assert.equal(hero.y, tileHeight(L + 5));
  // Walk until he is off the high ground, one frame at a time.
  let sawHalfway = false;
  for (let i = 0; i < 240; i++) {
    hero.update(1 / 60, ['right'], 0);
    if (hero.y < tileHeight(L + 5) && hero.y > tileHeight(L)) sawHalfway = true;
  }
  assert.ok(sawHalfway, 'the height should pass through values between the two levels');
  run(hero, 1, [], 0);
  assert.equal(hero.y, tileHeight(L));
});

test('standing on a step edge, he rests on the highest tile his footprint touches', () => {
  // He straddles columns 7 (level 1) and 8 (level 2): he must stand on level 2.
  const hero = new Hero(mapFrom((column) => (column < 8 ? L + 1 : L + 2)), 4, -0.2, 0.5);
  assert.equal(hero.ground, tileHeight(L + 2));
});

test('a zero-length frame changes nothing and never produces NaN', () => {
  const hero = new Hero(flatMap(), 4);
  hero.update(0, ['up'], 45);
  assert.ok(Number.isFinite(hero.x) && Number.isFinite(hero.y) && Number.isFinite(hero.facing));
  assert.equal(hero.x, 0.5);
});

test('walking blends the bob in, and standing still fades it out', () => {
  const hero = new Hero(flatMap(), 4);
  run(hero, 1, ['up'], 0);
  assert.ok(hero.walkBlend > 0.99);
  const phase = hero.walkPhase;
  run(hero, 1, [], 0);
  assert.ok(hero.walkBlend < 0.01);
  assert.equal(hero.walkPhase, phase, 'the hop cycle stops advancing when he stops');
});

// --- Water, peaks and difficult ground ---------------------------------------

/** A map that is `base` everywhere except for one column set to `special`. */
function stripeMap(base: number, special: number, column = 8): TileSource {
  return mapFrom((c) => (c === column ? special : base));
}

test('he cannot walk into water (the lowest level)', () => {
  const hero = new Hero(stripeMap(L, WATER_LEVEL), 4, -3.5, 0.5);
  run(hero, 4, ['right'], 0);
  // The water starts at world x = 0; his footprint must stay left of it.
  assert.ok(hero.x <= -HERO_HALF_SIZE + 1e-9, `x was ${hero.x}`);
});

test('he cannot climb onto a peak (the highest level), even a gentle slope up', () => {
  const hero = new Hero(stripeMap(PEAK_LEVEL - 2, PEAK_LEVEL), 4, -3.5, 0.5);
  run(hero, 4, ['right'], 0);
  assert.ok(hero.x <= -HERO_HALF_SIZE + 1e-9, `x was ${hero.x}`);
});

test('he walks at half speed on the level above the water and the level below the peak', () => {
  for (const level of [WATER_LEVEL + 1, PEAK_LEVEL - 1]) {
    const hero = new Hero(flatMap(level), 4, -6.5, 0.5);
    run(hero, 1, ['right'], 0);
    const travelled = hero.x + 6.5;
    assert.ok(Math.abs(travelled - HERO_SPEED * DIFFICULT_SPEED_FACTOR) < 1e-6, `level ${level}: travelled ${travelled}`);
  }
});

test('his hop slows down with his speed on difficult ground', () => {
  const hero = new Hero(flatMap(WATER_LEVEL + 1), 4, -6.5, 0.5);
  const normal = new Hero(flatMap(L), 4, -6.5, 0.5);
  run(hero, 1, ['right'], 0);
  run(normal, 1, ['right'], 0);
  assert.ok(Math.abs(hero.walkPhase - normal.walkPhase * DIFFICULT_SPEED_FACTOR) < 1e-9);
});

test('all other levels walk at full speed', () => {
  for (const level of [WATER_LEVEL + 2, L, PEAK_LEVEL - 2]) {
    const hero = new Hero(flatMap(level), 4, -6.5, 0.5);
    run(hero, 1, ['right'], 0);
    assert.ok(Math.abs(hero.x + 6.5 - HERO_SPEED) < 1e-6, `level ${level}`);
  }
});

test('with no start given he starts on walkable ground, not in water or on a peak', () => {
  // The middle four tiles are water, the rest is land.
  const map = mapFrom((c, r) => (c >= 7 && c <= 8 && r >= 7 && r <= 8 ? WATER_LEVEL : L));
  const hero = new Hero(map, 4);
  assert.notEqual(hero.ground, tileHeight(WATER_LEVEL));
  assert.ok(Math.abs(hero.x) >= 1 || Math.abs(hero.z) >= 1);
  assert.ok(LEVELS > 4);
});

// --- The wrapping world (M4) ---------------------------------------------------

/** A flat torus `size` tiles round, all one mid-range level. */
function flatTorus(size = 48): TileSource {
  return { origin: 0, size, wraps: true, levelAtTile: () => L + 1 };
}

test('in a wrapping world he walks off one edge and arrives at the opposite one', () => {
  const hero = new Hero(flatTorus(48), 4, 46.5, 10.5);
  run(hero, 1, ['right'], 0); // 3.2 tiles: from 46.5 to 49.7, which is 1.7 past the seam
  assert.ok(Math.abs(hero.x - 1.7) < 1e-6, `x was ${hero.x}`);
  assert.ok(hero.x >= 0 && hero.x < 48);
  assert.equal(hero.z, 10.5);
});

test('wrapping reports how far it moved him, once, and only on the frame it happened', () => {
  const hero = new Hero(flatTorus(48), 4, 47.9, 10.5);
  let total = 0;
  let frames = 0;
  for (let i = 0; i < 60; i++) {
    hero.update(1 / 60, ['right'], 0);
    total += hero.wrapShift.x;
    if (hero.wrapShift.x !== 0) frames++;
  }
  assert.equal(total, -48);
  assert.equal(frames, 1);
  assert.equal(hero.wrapShift.z, 0);
});

test('walking a whole world width returns him to where he started', () => {
  const hero = new Hero(flatTorus(48), 4, 20.5, 20.5);
  const frames = Math.round((48 / HERO_SPEED) * 60);
  for (let i = 0; i < frames; i++) hero.update(1 / 60, ['down'], 0); // down the screen at yaw 0 is +z
  assert.ok(Math.abs(hero.z - 20.5) < 0.05, `z was ${hero.z}`);
  assert.ok(Math.abs(hero.x - 20.5) < 1e-9);
});

test('he can be checked across the seam: ground and walls wrap too', () => {
  // Column 0 is a tall wall; he walks right towards the seam from column 47.
  const wall: TileSource = { origin: 0, size: 48, wraps: true, levelAtTile: (c) => (((c % 48) + 48) % 48 === 0 ? L + 9 : L + 1) };
  const hero = new Hero(wall, 4, 46.5, 10.5);
  run(hero, 2, ['right'], 0);
  assert.ok(hero.x < 48 && hero.x > 47 - 0.4 - 0.1 && hero.x <= 48 - HERO_HALF_SIZE + 1e-9, `x was ${hero.x}`);
});

test('a jump rises to about JUMP_APEX, then lands exactly where he started', () => {
  const hero = new Hero(flatMap(), 4);
  const floor = hero.y;
  hero.jump();
  let top = floor;
  let frames = 0;
  do {
    hero.update(1 / 120, [], 0);
    top = Math.max(top, hero.y);
    frames++;
  } while (hero.airborne && frames < 1000);
  assert.ok(Math.abs(top - floor - JUMP_APEX) < 0.02, `apex ${top - floor}`);
  assert.equal(hero.y, floor);
  assert.equal(hero.vy, 0);
  assert.ok(Math.abs(frames / 120 - (2 * JUMP_SPEED) / GRAVITY) < 0.05, 'hang time matches the physics');
});

test('he cannot double jump, but a jump pressed just before landing still counts', () => {
  const hero = new Hero(flatMap(), 4);
  hero.jump();
  run(hero, 0.1, [], 0);
  const vy = hero.vy;
  hero.jump(); // in the air: remembered, not acted on
  run(hero, 0.01, [], 0);
  assert.ok(hero.vy < vy, 'still just falling under gravity');
  let jumpedAgain = false;
  for (let i = 0; i < 300; i++) {
    hero.update(1 / 120, [], 0);
    if (hero.airborne && hero.vy > JUMP_SPEED - 1) jumpedAgain = true;
    if (i === 70) hero.jump(); // pressed shortly before touching down
  }
  assert.ok(jumpedAgain, 'a buffered jump fires on landing');
});

test('a ledge too tall to walk up (but within JUMPABLE_RISE) needs a jump', () => {
  const rise = Math.round(JUMPABLE_RISE / 0.125); // 6 levels
  const world = () => mapFrom((column) => (column < 8 ? L : L + rise));
  const walker = new Hero(world(), 4, -3.5, 0.5);
  run(walker, 3, ['right'], 0);
  assert.ok(walker.x <= -HERO_HALF_SIZE + 1e-9, 'walking alone is stopped by the wall');

  const jumper = new Hero(world(), 4, -3.5, 0.5);
  for (let i = 0; i < 240; i++) {
    jumper.update(1 / 60, ['right'], 0);
    if (!jumper.airborne && jumper.x < -HERO_HALF_SIZE - 0.05) jumper.jump(); // hop whenever he is at the wall
  }
  assert.ok(jumper.x > 0.5, `x was ${jumper.x}`);
  assert.equal(jumper.ground, tileHeight(L + rise));
  assert.equal(jumper.y, tileHeight(L + rise));
});

test('no jump gets him over a cliff far taller than a jump', () => {
  const hero = new Hero(mapFrom((column) => (column < 8 ? L : L + 12)), 4, -3.5, 0.5);
  for (let i = 0; i < 480; i++) {
    hero.update(1 / 60, ['right'], 0);
    if (!hero.airborne) hero.jump();
  }
  assert.ok(hero.x <= -HERO_HALF_SIZE + 1e-9, `x was ${hero.x}`);
});

test('he cannot jump into water or onto a peak', () => {
  const hero = new Hero(mapFrom((column) => (column < 8 ? L : WATER_LEVEL)), 4, -3.5, 0.5);
  for (let i = 0; i < 300; i++) {
    hero.update(1 / 60, ['right'], 0);
    if (!hero.airborne) hero.jump();
  }
  assert.ok(hero.x <= -HERO_HALF_SIZE + 1e-9, `x was ${hero.x}`);
});

test('walking off a high ledge makes him fall, and he lands on the lower ground', () => {
  const hero = new Hero(mapFrom((column) => (column < 8 ? L + 8 : L)), 4, -2.5, 0.5);
  let fell = false;
  for (let i = 0; i < 240; i++) {
    hero.update(1 / 60, ['right'], 0);
    if (hero.airborne) fell = true;
  }
  assert.ok(fell);
  assert.equal(hero.y, tileHeight(L));
});
