// SAVING: remembering the game between visits.
//
// The browser's `localStorage` keeps a little text for the site on this
// device. We store ONE small piece of JSON per world. The world itself is
// never saved (it is rebuilt from the seed); only what the player changed.
// (Saves from the short-lived inflation mechanic carry an extra `inflated`
// list; it is simply ignored.)
//
//   { version, bits, level, highest, collected: [ids], glitches: [ids], hero: {x, z} }
// (`level` and `glitches` were added in M7, `highest` in M8 and `owned` and
// `look` in M9; saves without them still load.)
//
// Three habits make a save file safe to depend on:
//
//   1. VERSION it. If the shape ever changes, old saves are recognised (and,
//      if they cannot be understood, politely ignored) instead of crashing.
//   2. VALIDATE it when loading. Storage can hold anything: an old format, a
//      half-written value, something a curious person typed in the console.
//      Every field is checked; one bad field means "no save", never a crash.
//   3. Wrap every storage call in try / catch (private windows and full disks
//      make it throw). The game works fine, just without remembering.
//
// The key includes the seed and size, so `?seed=volcano` has its own save.

import { sanitiseLook, sanitiseOwned, type Look } from './customise.ts';
import { MAX_LEVEL } from './levels.ts';
import type { TextStore } from './themeStore.ts';

export const SAVE_VERSION = 1;

export interface SaveData {
  readonly version: number;
  readonly bits: number;
  /** His level (M7). Saved because a level can sit above its own threshold (see levels.ts). */
  readonly level?: number;
  /** The highest level he has ever reached (M8), which decides the level 8 floor. */
  readonly highest?: number;
  /** The colours, gradients and shapes he has bought (M9). Unknown ids are dropped on load. */
  readonly owned?: readonly string[];
  /** How he looks now (M9). Anything unrecognised becomes the default on load. */
  readonly look?: Look;
  /** Ids of glitches already used up (M7). */
  readonly glitches: readonly number[];
  /** Ids of collectibles already picked up. */
  readonly collected: readonly number[];
  /** Where the hero stands. */
  readonly hero: { readonly x: number; readonly z: number };
}

/** The shape of the world a save must fit (to reject saves made for another). */
export interface WorldShape {
  readonly seed: number;
  /** Tiles along a side. */
  readonly size: number;
  readonly chunksPerSide: number;
}

export function saveKey(shape: WorldShape): string {
  return `iso-world-save-v${SAVE_VERSION}:${shape.seed}:${shape.size}`;
}

function isWholeNumberIn(value: unknown, low: number, highExclusive: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= low && value < highExclusive;
}

/** Turn text back into save data, or null if it is not a valid save for this world. */
export function decodeSave(text: string | null | undefined, shape: WorldShape): SaveData | null {
  if (!text) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof raw !== 'object' || raw === null) return null;
  const data = raw as Record<string, unknown>;
  if (data.version !== SAVE_VERSION) return null;

  const tiles = shape.size * shape.size;
  if (!isWholeNumberIn(data.bits, 0, 1e9)) return null;
  if (!Array.isArray(data.collected) || !data.collected.every((id) => isWholeNumberIn(id, 0, tiles))) return null;
  const level = data.level;
  if (level !== undefined && !isWholeNumberIn(level, 1, MAX_LEVEL + 1)) return null;
  const highest = data.highest;
  if (highest !== undefined && !isWholeNumberIn(highest, 1, MAX_LEVEL + 1)) return null;
  const glitches = data.glitches ?? [];
  if (!Array.isArray(glitches) || !glitches.every((id) => isWholeNumberIn(id, 0, tiles))) return null;
  const hero = data.hero as Record<string, unknown> | null | undefined;
  if (typeof hero !== 'object' || hero === null) return null;
  const { x, z } = hero;
  if (typeof x !== 'number' || typeof z !== 'number' || !(x >= 0 && x < shape.size) || !(z >= 0 && z < shape.size)) {
    return null;
  }
  return {
    version: SAVE_VERSION,
    bits: data.bits,
    ...(level === undefined ? {} : { level }),
    ...(highest === undefined ? {} : { highest }),
    ...(data.owned === undefined ? {} : { owned: sanitiseOwned(data.owned) }),
    ...(data.look === undefined ? {} : { look: sanitiseLook(data.look) }),
    glitches: [...new Set(glitches as number[])],
    collected: [...new Set(data.collected as number[])],
    hero: { x, z },
  };
}

export function encodeSave(data: SaveData): string {
  return JSON.stringify(data);
}

/** Read this world's save, or null if there is none or it cannot be trusted. */
export function loadGame(store: TextStore | null, shape: WorldShape): SaveData | null {
  try {
    return decodeSave(store?.getItem(saveKey(shape)), shape);
  } catch {
    return null;
  }
}

/** Write the save. Silently does nothing if storage refuses. */
export function saveGame(store: TextStore | null, shape: WorldShape, data: SaveData): void {
  try {
    store?.setItem(saveKey(shape), encodeSave(data));
  } catch {
    // Full or blocked: the game carries on without remembering.
  }
}

/** Forget this world's save (the `?reset` option). */
export function clearGame(store: TextStore | null, shape: WorldShape): void {
  try {
    store?.removeItem(saveKey(shape));
  } catch {
    // Nothing to do.
  }
}
