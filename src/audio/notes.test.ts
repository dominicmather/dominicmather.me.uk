import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  MIDDLE_C,
  MusicComposer,
  PENTATONIC,
  buyTune,
  collectChime,
  levelDownTune,
  levelUpTune,
  makeRandom,
  midiToHz,
  scaleNote,
} from './notes.ts';

test('A4 is 440 Hz and an octave doubles the frequency', () => {
  assert.equal(midiToHz(69), 440);
  assert.ok(Math.abs(midiToHz(81) - 880) < 1e-9);
  assert.ok(Math.abs(midiToHz(57) - 220) < 1e-9);
});

test('scaleNote steps through the pentatonic scale, including across octaves', () => {
  const notes = [0, 1, 2, 3, 4, 5].map((d) => scaleNote(60, d));
  assert.deepEqual(notes, [60, 62, 64, 67, 69, 72]);
  assert.equal(scaleNote(60, -1), 57); // the top note of the octave below
  assert.equal(scaleNote(60, -5), 48);
  assert.equal(PENTATONIC.length, 5);
});

test('collect chimes get longer for bigger solids and never exceed six notes', () => {
  const lengths = [4, 6, 8, 12, 20].map((f) => collectChime(f).length);
  assert.deepEqual(lengths, [2, 3, 3, 4, 6]);
  for (let i = 1; i < lengths.length; i++) assert.ok((lengths[i] ?? 0) >= (lengths[i - 1] ?? 0));
  const chime = collectChime(20);
  for (let i = 1; i < chime.length; i++) assert.ok((chime[i] ?? 0) > (chime[i - 1] ?? 0)); // rising
});

test('level up rises, level down falls, buying sparkles upwards', () => {
  const up = levelUpTune(5);
  for (let i = 1; i < up.length; i++) assert.ok((up[i] ?? 0) > (up[i - 1] ?? 0));
  assert.ok(levelUpTune(11).length >= levelUpTune(2).length);
  const down = levelDownTune();
  for (let i = 1; i < down.length; i++) assert.ok((down[i] ?? 0) < (down[i - 1] ?? 0));
  const buy = buyTune();
  for (let i = 1; i < buy.length; i++) assert.ok((buy[i] ?? 0) > (buy[i - 1] ?? 0));
});

test('the random generator is repeatable and stays within 0..1', () => {
  const a = makeRandom(42);
  const b = makeRandom(42);
  for (let i = 0; i < 100; i++) {
    const x = a();
    assert.equal(x, b());
    assert.ok(x >= 0 && x < 1);
  }
});

test('the composer is repeatable and only plays notes of the scale, in range', () => {
  const one = new MusicComposer(7, 'night');
  const two = new MusicComposer(7, 'night');
  const root = MIDDLE_C - 5;
  const allowed = new Set(PENTATONIC);
  let drones = 0;
  for (let i = 0; i < 200; i++) {
    const n = one.next();
    assert.deepEqual(n, two.next());
    assert.ok(n.beats >= 1 && n.length >= n.beats);
    if (n.drone) drones++;
    if (n.midi >= 0) {
      assert.ok(allowed.has((((n.midi - root) % 12) + 12) % 12), `note ${n.midi} is off the scale`);
      assert.ok(n.midi >= root - 24 && n.midi <= root + 24);
    }
  }
  assert.equal(drones, 25); // every eighth note
});

test('day is brighter and faster than night', () => {
  const night = new MusicComposer(1, 'night');
  const day = new MusicComposer(1, 'day');
  assert.ok(day.tempo > night.tempo);
  day.mood = 'night';
  assert.equal(day.tempo, night.tempo);
});
