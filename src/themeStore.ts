// Remembering which theme the player chose.
//
// The browser can keep a little text for a site between visits in
// `localStorage`. It is a per-device convenience, not a save file (saving the
// game itself is M6), and it can be missing or refuse to work: private
// browsing, blocked site data, a full disk. So every use is wrapped in
// try / catch, and the game works perfectly well if it fails.

import { isThemeMode, type ThemeMode } from './themeMode.ts';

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
 * Pick the mode to start with. In order of priority:
 *   1. `?theme=day` (or night, follow, oppose) in the address, for trying things out;
 *   2. the mode remembered from last time (follow and oppose only if they are
 *      unlocked, i.e. `clockModes` is true);
 *   3. night.
 */
export function chooseInitialMode(fromAddress: string | null, store: TextStore | null, clockModes: boolean): ThemeMode {
  if (isThemeMode(fromAddress)) return fromAddress;
  try {
    const remembered = store?.getItem(KEY);
    if (isThemeMode(remembered) && (clockModes || remembered === 'night' || remembered === 'day')) return remembered;
  } catch {
    // Storage refused: carry on without it.
  }
  return 'night';
}

/** Remember the player's choice for next time. Silently does nothing if it cannot. */
export function rememberMode(mode: ThemeMode, store: TextStore | null): void {
  try {
    store?.setItem(KEY, mode);
  } catch {
    // Storage refused (full, blocked, private window): not worth bothering anyone.
  }
}
