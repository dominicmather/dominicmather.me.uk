// What the menu's level circle shows: how far he got in V1.0.
//
// V1.0 saves its progress in localStorage under keys that start with
// SAVE_PREFIX (the rest of the key says which world the save belongs to, which
// the menu does not need to know). The menu reads those saves, takes the one
// furthest along, and shows its level and bits. It reads them very carefully:
// anything missing or odd just counts as "nothing saved yet" (level 1, 0 bits).

import { meterFraction } from '../levels.ts';

export const SAVE_PREFIX = 'iso-world-save-v';

export interface Summary {
  readonly level: number;
  readonly bits: number;
  readonly fraction: number;
  /** The highest level ever reached (it decides which day / night modes are unlocked). */
  readonly highest: number;
}

export const EMPTY_SUMMARY: Summary = { level: 1, bits: 0, fraction: 0, highest: 1 };

/** Pick the most advanced of several saved-game texts (JSON strings). */
export function summariseSaves(texts: readonly (string | null)[]): Summary {
  let best: Summary = EMPTY_SUMMARY;
  for (const text of texts) {
    if (!text) continue;
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      continue;
    }
    if (typeof raw !== 'object' || raw === null) continue;
    const { bits, level, highest } = raw as { bits?: unknown; level?: unknown; highest?: unknown };
    if (typeof bits !== 'number' || !Number.isFinite(bits) || bits < 0) continue;
    const valid = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 11;
    const safeLevel = valid(level) ? level : 1;
    const safeHighest = Math.max(safeLevel, valid(highest) ? highest : 1);
    if (bits > best.bits || (bits === best.bits && safeLevel > best.level)) {
      best = { level: safeLevel, bits: Math.floor(bits), fraction: meterFraction(Math.floor(bits), safeLevel), highest: safeHighest };
    }
  }
  return best;
}

/** Read every V1.0 save from a store like localStorage and summarise them. */
export function readSummary(storage: Pick<Storage, 'length' | 'key' | 'getItem'> | null): Summary {
  if (!storage) return EMPTY_SUMMARY;
  const texts: (string | null)[] = [];
  try {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(SAVE_PREFIX)) texts.push(storage.getItem(key));
    }
  } catch {
    return EMPTY_SUMMARY; // storage blocked: behave as if nothing is saved
  }
  return summariseSaves(texts);
}
