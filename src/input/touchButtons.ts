// On-screen controls for phones and tablets: a direction pad on the left for
// walking, and four round coloured buttons on the right in the same plus shape,
// laid out like a classic console pad: Y (yellow, jump) at the top, X
// (blue, no job yet) on the left, A (red, turns the view anticlockwise) on the
// right and B (green, clockwise) at the bottom, each with a small curved arrow. Where each sits is set in style.css.
//
// These are ordinary HTML <button> elements floating over the canvas. They are
// created for every device but only SHOWN on touch screens: the CSS rule
// `@media (pointer: coarse)` in style.css matches devices whose main pointer
// is a finger rather than a mouse. (A "coarse" pointer is imprecise.)
//
// Using real <button>s rather than drawing in the 3D scene is the simple,
// accessible choice: the browser handles hit-testing and screen readers for us.

import type { Direction } from '../hero/direction.ts';
import type { Action, Input } from './input.ts';

/** The four walking buttons: which direction, what to draw, what to announce. */
const DIRECTION_BUTTONS: ReadonlyArray<readonly [Direction, string, string]> = [
  ['up', '\u25B2', 'Walk up'],
  ['left', '\u25C0', 'Walk left'],
  ['right', '\u25B6', 'Walk right'],
  ['down', '\u25BC', 'Walk down'],
];

/** Create the buttons inside `container` and wire them to `input`. */
export function addTouchButtons(container: HTMLElement, input: Input): void {
  const dpad = document.createElement('div');
  dpad.className = 'touch-dpad';
  for (const [direction, symbol, label] of DIRECTION_BUTTONS) {
    dpad.appendChild(makeDirectionButton(direction, symbol, label, input));
  }
  container.appendChild(dpad);

  const pad = document.createElement('div');
  pad.className = 'touch-pad';

  pad.append(
    makeButton('Y', 'Jump', input),
    makeButton('X', 'No job yet', input),
    makeButton('B', 'Turn view clockwise', input),
    makeButton('A', 'Turn view anticlockwise', input),
  );
  container.appendChild(pad);

  // Select (switch theme): a small button in the top corner, out of the way of
  // the walking and turning buttons, since it is used far less often.
  const select = makeButton('Select', 'Switch between night and day', input);
  select.textContent = '\u25D0'; // a half-filled circle
  select.className = 'touch-button touch-select';
  container.appendChild(select);
}

function makeButton(action: Action, label: string, input: Input): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `touch-button touch-button-${action.toLowerCase()}`;
  button.textContent = action;
  button.setAttribute('aria-label', label);
  // The two turning buttons carry a small curved arrow: A anticlockwise, B clockwise.
  if (action === 'A') button.append(makeTurnArrow(false));
  if (action === 'B') button.append(makeTurnArrow(true));

  // "pointerdown" fires the instant a finger touches, with none of the small
  // delay that "click" can have on phones. It also covers mouse and pen.
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault(); // stop text selection and double-tap zoom
    input.trigger(action);
  });
  return button;
}

/**
 * A small curved arrow showing which way a turn button rotates the view. It is
 * a bit under three quarters of a circle with an arrowhead at the end. Drawn
 * as SVG (a picture made of shapes, so it stays sharp at any size and takes the
 * button's colour through `currentColor`). The anticlockwise one is the same
 * picture mirrored, which CSS does with `transform: scaleX(-1)`.
 */
function makeTurnArrow(clockwise: boolean): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', clockwise ? 'turn-arrow' : 'turn-arrow turn-arrow-anticlockwise');
  svg.setAttribute('aria-hidden', 'true');
  const arc = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  // An arc round the centre (12, 12), radius 8, from the top-left round the
  // top and right sides to the bottom: clockwise. "A 8 8 0 1 1" is an
  // elliptical arc (large, sweeping clockwise) to the point (12, 20).
  arc.setAttribute('d', 'M5 10 A8 8 0 1 1 12 20');
  arc.setAttribute('fill', 'none');
  arc.setAttribute('stroke', 'currentColor');
  arc.setAttribute('stroke-width', '2.6');
  arc.setAttribute('stroke-linecap', 'round');
  const head = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  // A small triangle at the end of the arc, pointing back along it (left).
  head.setAttribute('d', 'M12 15.5 L12 24 L6.5 19.75 Z');
  head.setAttribute('fill', 'currentColor');
  svg.append(arc, head);
  return svg;
}

/**
 * A walking button. Unlike the A and B buttons (one press, one event), walking
 * lasts as long as the finger is down, so we tell the input layer when the
 * finger goes down AND when it lifts.
 */
function makeDirectionButton(
  direction: Direction,
  symbol: string,
  label: string,
  input: Input,
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `touch-button touch-dir touch-dir-${direction}`;
  button.textContent = symbol;
  button.setAttribute('aria-label', label);

  // Each finger has its own id, so two fingers on two buttons are tracked
  // separately, and lifting one does not cancel the other.
  const source = (event: PointerEvent): string => `pointer-${event.pointerId}`;

  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    // "Capture" the pointer so we still hear about its release if the finger
    // slides off the button. Otherwise the hero could walk on forever.
    button.setPointerCapture(event.pointerId);
    input.press(direction, source(event));
  });
  const release = (event: PointerEvent): void => input.release(direction, source(event));
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
  return button;
}
