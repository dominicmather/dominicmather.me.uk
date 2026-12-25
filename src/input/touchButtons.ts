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
    makeButton('X', 'Use the machine', input),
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
 * A curved arrow that runs round the inside edge of a turn button, showing
 * which way it rotates the view. It is about three quarters of a circle with
 * a gap at the bottom and an arrowhead at the end, drawn as SVG (a picture
 * made of shapes, sharp at any size, taking the button's colour through
 * `currentColor`). The letter stays centred in the middle; the arrow hugs the
 * sides. The anticlockwise one is the same picture mirrored (CSS `scaleX(-1)`).
 *
 * The maths: a point on a circle of radius r round (50, 50) at angle t is
 * (50 + r cos t, 50 + r sin t). On screen (y points DOWN) increasing t runs
 * clockwise, and the direction of travel there is (-sin t, cos t), which is
 * how we point the arrowhead.
 */
function makeTurnArrow(clockwise: boolean): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const R = 37;
  const START = (130 * Math.PI) / 180; // lower left
  const END = (410 * Math.PI) / 180; // lower right, after going over the top
  const at = (t: number, radius: number): [number, number] => [50 + radius * Math.cos(t), 50 + radius * Math.sin(t)];
  const [x0, y0] = at(START, R);
  const [x1, y1] = at(END, R);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('class', clockwise ? 'turn-arrow' : 'turn-arrow turn-arrow-anticlockwise');
  svg.setAttribute('aria-hidden', 'true');
  const arc = document.createElementNS(NS, 'path');
  // "A r r 0 1 1 x y": an arc of radius r, the large way round (1), sweeping clockwise (1).
  arc.setAttribute('d', `M${x0} ${y0} A${R} ${R} 0 1 1 ${x1} ${y1}`);
  arc.setAttribute('fill', 'none');
  arc.setAttribute('stroke', 'currentColor');
  arc.setAttribute('stroke-width', '6');
  arc.setAttribute('stroke-linecap', 'round');
  const forward: [number, number] = [-Math.sin(END), Math.cos(END)];
  const outward: [number, number] = [Math.cos(END), Math.sin(END)];
  const tip = [x1 + forward[0] * 13, y1 + forward[1] * 13];
  const corner = (side: number): string =>
    `${x1 - forward[0] * 3 + outward[0] * 11 * side} ${y1 - forward[1] * 3 + outward[1] * 11 * side}`;
  const head = document.createElementNS(NS, 'path');
  head.setAttribute('d', `M${tip[0]} ${tip[1]} L${corner(1)} L${corner(-1)} Z`);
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
