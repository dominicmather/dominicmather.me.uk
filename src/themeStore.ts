// Remembering which theme the player chose.
//
// The browser can keep a little text for a site between visits in
// `localStorage`. It is a per-device convenience, not a save file (saving the
// game itself is M6), and it can be missing or refuse to work: private
// browsing, blocked site data, a full disk. So every use is wrapped in
// try / catch, and the game works perfectly well if it fails.

import { gridNight, type Theme, themeById } from './theme.ts';

const KEY = 'iso-world-theme';

/** The bit of `localStorage` we use (so tests can pass in a fake). */
export interface TextStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** The browser's storage, or null if it is not available. */
export function browserStore(): TextStore | null {
  try {
    return window.localStorage;
  } catch {
    return null; // some browsers throw just for looking at it
  }
}

/**
 * Pick the theme to start with. In order of priority:
 *   1. `?theme=day` (or `night`) in the address, for trying things out;
 *   2. the theme remembered from last time;
 *   3. Grid night.
 */
export function chooseInitialTheme(fromAddress: string | null, store: TextStore | null): Theme {
  const requested = themeById(fromAddress);
  if (requested) return requested;
  try {
    const remembered = themeById(store?.getItem(KEY));
    if (remembered) return remembered;
  } catch {
    // Storage refused: carry on without it.
  }
  return gridNight;
}

/** Remember the player's choice for next time. Silently does nothing if it cannot. */
export function rememberTheme(theme: Theme, store: TextStore | null): void {
  try {
    store?.setItem(KEY, theme.id);
  } catch {
    // Storage refused (full, blocked, private window): not worth bothering anyone.
  }
}
