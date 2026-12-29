// Input: turns keyboard (and, in touchButtons.ts, touch) into game input.
//
// The game never asks "was the E key pressed?". It asks "was A pressed?", or
// "is the player holding UP?". Keeping the physical keys in ONE table here
// means:
//   - changing the key layout touches one place,
//   - touch buttons and (later) a mouse or gamepad can drive the same game
//     without it knowing the difference.
//
// There are two kinds of input, because they behave differently:
//
//   ACTIONS  : the pad buttons (A, B, X, Y, Select, Start). They are EVENTS:
//              one press, one thing happens, then it is over. "Turn the view."
//
//   DIRECTIONS : up, down, left, right. They are STATE: for as long as a
//              key is held down, the hero keeps walking. The game does not
//              want to be told when a key goes down; it wants to ask, every
//              frame, "which directions are being held right now?"

import type { Direction } from '../hero/direction.ts';

/**
 * The pad buttons. Y jumps; X uses the machine (M9). (On the touch pad they sit in the
 * same plus shape as the walking buttons, console style: Y top, X left, A
 * right, B bottom, coloured yellow, blue, red and green.)
 */
export type Action = 'A' | 'B' | 'X' | 'Y' | 'Select' | 'Start';

/** A function that gets called when an action happens. */
export type ActionHandler = () => void;

/**
 * Which keyboard key triggers which action.
 *
 * We use `event.code`, which names the PHYSICAL key position ("KeyE"), not
 * the letter it types. That way the layout still works on a French AZERTY or
 * Dvorak keyboard, where the key in that spot types a different letter.
 * (`event.key` is the opposite: it is the character produced.)
 *
 * The view-turn keys are Q and E, either side of W, so the left hand can
 * walk with WASD and turn the view without moving. E is the B button and Q is the A
 * button, so E still turns the view the way it always did and Q the other way
 * (the buttons swapped jobs in M8's tweaks; the keys keep their behaviour). Y is the Y button, jump.
 */
const KEY_TO_ACTION: Readonly<Record<string, Action>> = {
  KeyE: 'B',
  KeyQ: 'A',
  ShiftLeft: 'Select',
  ShiftRight: 'Select',
  KeyY: 'Y',
  KeyX: 'X',
  Enter: 'Start',
  NumpadEnter: 'Start',
};

/** Which keyboard keys mean which direction: WASD and the arrow keys. */
const KEY_TO_DIRECTION: Readonly<Record<string, Direction>> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};

export class Input {
  // A map from each action to the list of functions waiting for it.
  private readonly handlers = new Map<Action, ActionHandler[]>();

  // Which "sources" (keys, fingers) are currently holding each direction.
  // A direction counts as held while AT LEAST ONE source holds it, so holding
  // W and ArrowUp together, then letting go of W, keeps walking.
  private readonly sources = new Map<Direction, Set<string>>();

  // Functions waiting for a direction to be newly pressed (menus use these; the
  // walking game polls heldDirections() instead).
  private readonly pressListeners: Array<(direction: Direction) => void> = [];

  // Held directions in the order they were pressed, oldest first. The hero
  // needs the ORDER: with 4 directions the most recent press wins.
  private readonly pressOrder: Direction[] = [];

  /** Start listening to the keyboard. */
  constructor(target: EventTarget = window) {
    target.addEventListener('keydown', (event) => this.onKeyDown(event as KeyboardEvent));
    target.addEventListener('keyup', (event) => this.onKeyUp(event as KeyboardEvent));
    // If the window loses focus while a key is down (alt-tab, clicking the
    // address bar), the browser never sends the "keyup". Without this the hero
    // would walk off by himself and never stop.
    target.addEventListener('blur', () => this.releaseAll());
  }

  /** Run `handler` each time a direction goes from not held to held (a fresh press, not a repeat). */
  onDirectionPress(handler: (direction: Direction) => void): void {
    this.pressListeners.push(handler);
  }

  /** Run `handler` every time `action` happens. */
  on(action: Action, handler: ActionHandler): void {
    const list = this.handlers.get(action) ?? [];
    list.push(handler);
    this.handlers.set(action, list);
  }

  /**
   * Make an action happen, as if the button had been pressed.
   * Touch buttons call this, and so do the debug hooks used in testing.
   */
  trigger(action: Action): void {
    for (const handler of this.handlers.get(action) ?? []) handler();
  }

  /**
   * The directions being held right now, oldest press first.
   * The array is reused between calls, so read it straight away; do not keep it.
   */
  heldDirections(): readonly Direction[] {
    return this.pressOrder;
  }

  /**
   * Something (a key, a finger) starts holding a direction. `source` names the
   * holder so that two holders of the same direction do not cancel each other:
   * the keyboard uses the key code ("KeyW"), a touch button uses "pointer-3".
   */
  press(direction: Direction, source: string): void {
    let holders = this.sources.get(direction);
    if (holders === undefined) {
      holders = new Set();
      this.sources.set(direction, holders);
    }
    const wasHeld = holders.size > 0;
    holders.add(source);
    if (!wasHeld) {
      this.pressOrder.push(direction);
      for (const listener of this.pressListeners) listener(direction);
    }
  }

  /** The matching release of `press`. */
  release(direction: Direction, source: string): void {
    const holders = this.sources.get(direction);
    if (holders === undefined || !holders.delete(source)) return;
    if (holders.size === 0) {
      const index = this.pressOrder.indexOf(direction);
      if (index !== -1) this.pressOrder.splice(index, 1);
    }
  }

  /** Let go of everything: used when the window loses focus. */
  releaseAll(): void {
    this.sources.clear();
    this.pressOrder.length = 0;
  }

  private onKeyDown(event: KeyboardEvent): void {
    // Holding a key makes the browser repeat "keydown" many times a second.
    // One press should mean one action, so ignore the repeats.
    if (event.repeat) return;

    // Leave browser shortcuts alone (Ctrl+Z is undo, Cmd+R reloads, ...).
    // Shift is deliberately allowed: it is itself the Select button.
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const direction = KEY_TO_DIRECTION[event.code];
    if (direction !== undefined) {
      // Stop arrow keys scrolling the page.
      event.preventDefault();
      this.press(direction, event.code);
      return;
    }

    const action = KEY_TO_ACTION[event.code];
    if (action === undefined) return;

    // Stop the browser doing its own thing with the key (Enter pressing a
    // focused button, for instance).
    event.preventDefault();
    this.trigger(action);
  }

  private onKeyUp(event: KeyboardEvent): void {
    // Releases are always honoured, even with Ctrl held, so a direction can
    // never get stuck on because a modifier was down at the wrong moment.
    const direction = KEY_TO_DIRECTION[event.code];
    if (direction !== undefined) this.release(direction, event.code);
  }
}
