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
export function addTouchButtons(container: HTMLElement, input: Input, options: { menu?: boolean } = {}): void {
  const dpad = document.createElement('div');
  dpad.className = 'touch-dpad';
  for (const [direction, symbol, label] of DIRECTION_BUTTONS) {
    dpad.appendChild(makeDirectionButton(direction, symbol, label, input));
  }
  container.appendChild(dpad);

  // The start menu only has the walking pad and the day / night button.
  if (options.menu) {
    addSelectButton(container, input);
    return;
  }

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
  addSelectButton(container, input);
}

/** The round day / night button (the half-and-half icon), top right. */
function addSelectButton(container: HTMLElement, input: Input): void {
  const select = makeButton('Select', 'Switch between night and day', input);
  select.textContent = '\u25D0'; // a half-filled circle
  select.className = 'touch-button touch-select';
  select.append(makeModeMarks());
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
 * The little marks inside the Select button that show the clock modes (level 5
 * and up). Both sit round the half-and-half icon, in yellow:
 *   follow the clock: two curved arrows, left and right, chasing round (a cycle);
 *   oppose the clock: two straight arrows, one left of the icon pointing left and
 *                     one right of it pointing right (pulling the other way).
 * Both sets are always in the page; CSS shows the one that matches the mode
 * (`html[data-mode='follow']` or `'oppose'`), so night and day show neither.
 */
function makeModeMarks(): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('class', 'mode-marks');
  svg.setAttribute('aria-hidden', 'true');
  const shape = (tag: string, attrs: Record<string, string>): SVGElement => {
    const element = document.createElementNS(NS, tag);
    for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
    return element;
  };

  // Curved pair: arcs round the inside edge, right one running down and left one
  // running up, so together they circle clockwise. Same arc and arrowhead maths
  // as makeTurnArrow (angles in degrees, y pointing down so increasing = clockwise).
  const follow = document.createElementNS(NS, 'g');
  follow.setAttribute('class', 'mode-follow');
  const R = 37;
  const at = (deg: number): [number, number] => [50 + R * Math.cos((deg * Math.PI) / 180), 50 + R * Math.sin((deg * Math.PI) / 180)];
  for (const [from, to] of [[-45, 45], [135, 225]] as const) {
    const [x0, y0] = at(from);
    const [x1, y1] = at(to);
    follow.append(shape('path', { d: `M${x0} ${y0} A${R} ${R} 0 0 1 ${x1} ${y1}`, fill: 'none', stroke: 'currentColor', 'stroke-width': '6', 'stroke-linecap': 'round' }));
    const t = (to * Math.PI) / 180;
    const forward: [number, number] = [-Math.sin(t), Math.cos(t)];
    const outward: [number, number] = [Math.cos(t), Math.sin(t)];
    const tip = [x1 + forward[0] * 12, y1 + forward[1] * 12];
    const corner = (side: number): string => `${x1 - forward[0] * 3 + outward[0] * 10 * side} ${y1 - forward[1] * 3 + outward[1] * 10 * side}`;
    follow.append(shape('path', { d: `M${tip[0]} ${tip[1]} L${corner(1)} L${corner(-1)} Z`, fill: 'currentColor' }));
  }

  // Straight pair: an arrow to the left of the icon pointing left, one to the
  // right pointing right (side to side, pulling apart). About 35% longer than
  // when they ran up and down.
  const oppose = document.createElementNS(NS, 'g');
  oppose.setAttribute('class', 'mode-oppose');
  oppose.append(
    shape('path', { d: 'M30 50 H16', fill: 'none', stroke: 'currentColor', 'stroke-width': '6', 'stroke-linecap': 'round' }),
    shape('path', { d: 'M5 50 L17 40 L17 60 Z', fill: 'currentColor' }),
    shape('path', { d: 'M70 50 H84', fill: 'none', stroke: 'currentColor', 'stroke-width': '6', 'stroke-linecap': 'round' }),
    shape('path', { d: 'M95 50 L83 40 L83 60 Z', fill: 'currentColor' }),
  );
  svg.append(follow, oppose);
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
