// Input: turns keyboard (and, in touchButtons.ts, touch) into game "actions".
//
// The game never asks "was the A key pressed?". It asks "was A pressed?".
// Keeping the physical keys in ONE table here means:
//   - changing the key layout touches one place,
//   - touch buttons and (later) a mouse or gamepad can trigger the same
//     actions without the game knowing the difference.
//
// The four actions are the buttons of a classic console pad. What each does
// is decided elsewhere (main.ts); this file only reports that it happened.
// Movement (arrows / WASD) arrives with the hero in M3.

/** The four pad buttons. */
export type Action = 'A' | 'B' | 'Select' | 'Start';

/** A function that gets called when an action happens. */
export type ActionHandler = () => void;

/**
 * Which keyboard key triggers which action.
 *
 * We use `event.code`, which names the PHYSICAL key position ("KeyA"), not
 * the letter it types. That way the layout still works on a French AZERTY or
 * Dvorak keyboard, where the key in that spot types a different letter.
 * (`event.key` is the opposite: it is the character produced.)
 */
const KEY_TO_ACTION: Readonly<Record<string, Action>> = {
  KeyA: 'A',
  KeyD: 'B',
  ShiftLeft: 'Select',
  ShiftRight: 'Select',
  Enter: 'Start',
  NumpadEnter: 'Start',
};

export class Input {
  // A map from each action to the list of functions waiting for it.
  private readonly handlers = new Map<Action, ActionHandler[]>();

  /** Start listening to the keyboard. */
  constructor(target: Window = window) {
    target.addEventListener('keydown', (event) => this.onKeyDown(event));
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

  private onKeyDown(event: KeyboardEvent): void {
    // Holding a key makes the browser repeat "keydown" many times a second.
    // One press should mean one action, so ignore the repeats.
    if (event.repeat) return;

    // Leave browser shortcuts alone (Ctrl+Z is undo, Cmd+R reloads, ...).
    // Shift is deliberately allowed: it is itself the Select button.
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const action = KEY_TO_ACTION[event.code];
    if (action === undefined) return;

    // Stop the browser doing its own thing with the key (Enter pressing a
    // focused button, for instance).
    event.preventDefault();
    this.trigger(action);
  }
}
