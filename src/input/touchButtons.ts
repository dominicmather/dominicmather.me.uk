// On-screen A and B buttons for phones and tablets.
//
// These are ordinary HTML <button> elements floating over the canvas. They are
// created for every device but only SHOWN on touch screens: the CSS rule
// `@media (pointer: coarse)` in style.css matches devices whose main pointer
// is a finger rather than a mouse. (A "coarse" pointer is imprecise.)
//
// Using real <button>s rather than drawing in the 3D scene is the simple,
// accessible choice: the browser handles hit-testing and screen readers for us.

import type { Action, Input } from './input.ts';

/** Create the buttons inside `container` and wire them to `input`. */
export function addTouchButtons(container: HTMLElement, input: Input): void {
  const pad = document.createElement('div');
  pad.className = 'touch-pad';

  pad.append(
    makeButton('B', 'Turn view anticlockwise', input),
    makeButton('A', 'Turn view clockwise', input),
  );
  container.appendChild(pad);
}

function makeButton(action: Action, label: string, input: Input): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `touch-button touch-button-${action.toLowerCase()}`;
  button.textContent = action;
  button.setAttribute('aria-label', label);

  // "pointerdown" fires the instant a finger touches, with none of the small
  // delay that "click" can have on phones. It also covers mouse and pen.
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault(); // stop text selection and double-tap zoom
    input.trigger(action);
  });
  return button;
}
