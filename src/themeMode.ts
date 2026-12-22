// THEME MODES: how the look is chosen.
//
// Until level 6 there are two modes, "night" and "day", and Select flips
// between them. Having reached level 6 he also unlocks two modes tied to the
// real clock on the player's own device:
//
//   follow  dark at night, light by day
//   oppose  light at night, dark by day (the other way round)
//
// A MODE is what the player picked; a THEME is the look it resolves to right
// now. 'night' and 'day' always resolve to themselves; 'follow' and 'oppose'
// resolve to one or the other depending on the time. main.ts re-checks every
// so often so the look changes by itself as the evening arrives.
//
// Once unlocked the modes stay: unlocking is tied to the HIGHEST level ever
// reached, so a setback never takes them away.
//
// Pure functions, no browser needed, so they are easy to test.

import { gridNight, type Theme, toyBoxDay } from './theme.ts';

export type ThemeMode = 'night' | 'day' | 'follow' | 'oppose';

/** The level that unlocks follow and oppose. */
export const CLOCK_MODES_LEVEL = 6;

/** "Daytime" runs from this hour (inclusive) ... */
export const DAY_STARTS_HOUR = 7;
/** ... to this hour (exclusive), by the 24 hour clock. */
export const DAY_ENDS_HOUR = 19;

const BASIC_MODES: readonly ThemeMode[] = ['night', 'day'];
const ALL_MODES: readonly ThemeMode[] = ['night', 'day', 'follow', 'oppose'];

export function isThemeMode(value: unknown): value is ThemeMode {
  return typeof value === 'string' && (ALL_MODES as readonly string[]).includes(value);
}

/** Is it daytime at this moment, by the clock of the device? */
export function isDaytime(when: Date): boolean {
  const hour = when.getHours();
  return hour >= DAY_STARTS_HOUR && hour < DAY_ENDS_HOUR;
}

/** The modes he can pick, given the highest level he has reached. */
export function modesForLevel(highestLevel: number): readonly ThemeMode[] {
  return highestLevel >= CLOCK_MODES_LEVEL ? ALL_MODES : BASIC_MODES;
}

/** The look a mode gives at a given moment. */
export function themeForMode(mode: ThemeMode, when: Date): Theme {
  switch (mode) {
    case 'night':
      return gridNight;
    case 'day':
      return toyBoxDay;
    case 'follow':
      return isDaytime(when) ? toyBoxDay : gridNight;
    case 'oppose':
      return isDaytime(when) ? gridNight : toyBoxDay;
  }
}

/** The mode after `current` when Select is pressed (wrapping round). */
export function nextMode(current: ThemeMode, highestLevel: number): ThemeMode {
  const modes = modesForLevel(highestLevel);
  const index = modes.indexOf(current);
  return modes[(index + 1) % modes.length] as ThemeMode;
}
