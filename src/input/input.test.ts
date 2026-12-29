// Tests for the keyboard handling. Node has no window or real keyboard, so we
// use a plain EventTarget and send it fake key events. The Input class only
// reads a few properties from each event, so a few are enough.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { Input } from './input.ts';

interface FakeKey {
  code: string;
  repeat?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}

function setup(): { input: Input; target: EventTarget; down: (key: FakeKey | string) => Event; up: (code: string) => void } {
  const target = new EventTarget();
  const input = new Input(target);
  const send = (type: string, props: FakeKey): Event => {
    const event = new Event(type, { cancelable: true });
    Object.assign(event, { repeat: false, ctrlKey: false, metaKey: false, altKey: false }, props);
    target.dispatchEvent(event);
    return event;
  };
  return {
    input,
    target,
    down: (key) => send('keydown', typeof key === 'string' ? { code: key } : key),
    up: (code) => void send('keyup', { code }),
  };
}

test('WASD and the arrow keys are directions', () => {
  const { input, down, up } = setup();
  for (const [code, direction] of [
    ['KeyW', 'up'],
    ['KeyS', 'down'],
    ['KeyA', 'left'],
    ['KeyD', 'right'],
    ['ArrowUp', 'up'],
    ['ArrowDown', 'down'],
    ['ArrowLeft', 'left'],
    ['ArrowRight', 'right'],
  ] as const) {
    down(code);
    assert.deepEqual([...input.heldDirections()], [direction], code);
    up(code);
    assert.deepEqual([...input.heldDirections()], [], code);
  }
});

test('directions are held until the key is released, in press order', () => {
  const { input, down, up } = setup();
  down('KeyW');
  down('KeyD');
  assert.deepEqual([...input.heldDirections()], ['up', 'right']);
  up('KeyW');
  assert.deepEqual([...input.heldDirections()], ['right']);
  up('KeyD');
  assert.deepEqual([...input.heldDirections()], []);
});

test('two keys for the same direction: it stays held until both are released', () => {
  const { input, down, up } = setup();
  down('KeyW');
  down('ArrowUp');
  assert.deepEqual([...input.heldDirections()], ['up']);
  up('KeyW');
  assert.deepEqual([...input.heldDirections()], ['up']);
  up('ArrowUp');
  assert.deepEqual([...input.heldDirections()], []);
});

test('auto-repeat key events are ignored', () => {
  const { input, down } = setup();
  down({ code: 'KeyW' });
  down({ code: 'KeyW', repeat: true });
  down({ code: 'KeyW', repeat: true });
  assert.deepEqual([...input.heldDirections()], ['up']);
});

test('the window losing focus lets go of everything', () => {
  const { input, target, down } = setup();
  down('KeyW');
  down('KeyD');
  target.dispatchEvent(new Event('blur'));
  assert.deepEqual([...input.heldDirections()], []);
});

test('releasing a direction that is not held does nothing', () => {
  const { input, up } = setup();
  up('KeyW');
  assert.deepEqual([...input.heldDirections()], []);
});

test('Ctrl and Meta combinations are left to the browser', () => {
  const { input, down } = setup();
  down({ code: 'KeyW', ctrlKey: true });
  down({ code: 'KeyD', metaKey: true });
  assert.deepEqual([...input.heldDirections()], []);
});

test('but a key released while Ctrl is down still lets go', () => {
  const { input, target, down } = setup();
  down('KeyW');
  const release = new Event('keyup');
  Object.assign(release, { code: 'KeyW', ctrlKey: true });
  target.dispatchEvent(release);
  assert.deepEqual([...input.heldDirections()], []);
});

test('arrow keys are claimed so the page does not scroll', () => {
  const { down } = setup();
  assert.equal(down('ArrowDown').defaultPrevented, true);
});

test('E is pad B and Q is pad A (the keys kept their behaviour when the buttons swapped jobs)', () => {
  const { input, down } = setup();
  const seen: string[] = [];
  input.on('A', () => seen.push('A'));
  input.on('B', () => seen.push('B'));
  down('KeyE');
  down('KeyQ');
  assert.deepEqual(seen, ['B', 'A']);
});

test('the turn keys do not walk, and the walking keys do not turn', () => {
  const { input, down } = setup();
  const seen: string[] = [];
  input.on('A', () => seen.push('A'));
  input.on('B', () => seen.push('B'));
  down('KeyE');
  down('KeyQ');
  assert.deepEqual([...input.heldDirections()], []);
  down('KeyA');
  down('KeyD');
  assert.deepEqual(seen, ['B', 'A'], 'A and D now only walk');
});

test('Select and Start keys still work', () => {
  const { input, down } = setup();
  const seen: string[] = [];
  input.on('Select', () => seen.push('Select'));
  input.on('Start', () => seen.push('Start'));
  down('ShiftLeft');
  down('Enter');
  assert.deepEqual(seen, ['Select', 'Start']);
});

test('press and release work for other sources, such as a finger', () => {
  const { input, down, up } = setup();
  input.press('left', 'pointer-1');
  down('KeyA');
  up('KeyA');
  assert.deepEqual([...input.heldDirections()], ['left'], 'the finger is still holding it');
  input.release('left', 'pointer-1');
  assert.deepEqual([...input.heldDirections()], []);
});

test('onDirectionPress fires once per fresh press, not for repeats or a second key', () => {
  const { input, down, up } = setup();
  const seen: string[] = [];
  input.onDirectionPress((direction) => seen.push(direction));
  down('KeyS');
  down({ code: 'KeyS', repeat: true });
  down('ArrowDown'); // already held by the other key
  up('KeyS');
  up('ArrowDown');
  down('KeyD');
  assert.deepEqual(seen, ['down', 'right']);
});
