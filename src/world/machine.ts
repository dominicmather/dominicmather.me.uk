// THE MACHINE (M9): where it stands, and the rules for walking round it.
//
// One machine stands in the world, a short walk from where he starts. It is
// the same for every player of the same seed (nothing random: we simply take
// the first good tile found by searching outwards from the start).
//
// A good tile is: walkable, in the same big connected region as the start (so
// he can always reach it on foot), with no collectible or glitch on it, and
// nearly flat all round it (every neighbour within one level) so it sits
// squarely on the ground and he can walk right round it.

import type { Regions } from '../hero/spawn.ts';
import { isForbiddenLevel, type TileSource } from './terrain.ts';
import { wrapIndex } from './world.ts';

export interface MachineSite {
  readonly column: number;
  readonly row: number;
}

/** How near (world units, tile centre to hero) he must be to use it. */
export const MACHINE_REACH = 1.5;

/** The nearest rings of tiles to the start that are searched, so it is a short walk, not next door. */
const FIRST_RING = 5;
const LAST_RING = 30;

/**
 * Find the machine's tile: the first good one on rings round the start,
 * nearest ring first, going round each ring in a fixed order.
 */
export function findMachineSite(
  source: TileSource,
  start: { readonly x: number; readonly z: number },
  regions: Regions | null,
  isFree: (column: number, row: number) => boolean = () => true,
): MachineSite {
  const { size, origin } = source;
  const startColumn = Math.floor(start.x);
  const startRow = Math.floor(start.z);
  const levelAt = (c: number, r: number): number => source.levelAtTile(c, r);
  const good = (c: number, r: number): boolean => {
    const level = levelAt(c, r);
    if (isForbiddenLevel(level) || level < 2) return false; // dry land, not the water's edge
    if (regions) {
      const local = wrapIndex(r - origin, size) * size + wrapIndex(c - origin, size);
      if (regions.region[local] !== regions.best) return false;
    }
    if (!isFree(wrapIndex(c - origin, size) + origin, wrapIndex(r - origin, size) + origin)) return false;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const near = levelAt(c + dc, r + dr);
        if (isForbiddenLevel(near) || Math.abs(near - level) > 1) return false;
      }
    }
    return true;
  };
  for (let ring = FIRST_RING; ring <= LAST_RING; ring++) {
    for (let dr = -ring; dr <= ring; dr++) {
      for (let dc = -ring; dc <= ring; dc++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== ring) continue; // only the ring's own tiles
        const c = startColumn + dc;
        const r = startRow + dr;
        if (good(c, r)) {
          return { column: wrapIndex(c - origin, size) + origin, row: wrapIndex(r - origin, size) + origin };
        }
      }
    }
  }
  // Nothing found (a very odd world): fall back to the start tile itself.
  return { column: wrapIndex(startColumn - origin, size) + origin, row: wrapIndex(startRow - origin, size) + origin };
}

/**
 * The map as the hero sees it: the same as the real one, except that the
 * machine's tile counts as a peak (a tile he cannot enter) while the machine
 * is standing there. That is how it becomes solid without any new walking
 * code: he already knows how to be stopped by a peak.
 */
export class MachineBlockedMap implements TileSource {
  /** Turn on once the machine appears. */
  active = false;

  private readonly inner: TileSource;
  private readonly site: MachineSite;
  private readonly blockedLevel: number;

  constructor(inner: TileSource, site: MachineSite, blockedLevel: number) {
    this.inner = inner;
    this.site = site;
    this.blockedLevel = blockedLevel;
  }

  levelAtTile(column: number, row: number): number {
    if (this.active) {
      const { size, origin } = this.inner;
      if (
        wrapIndex(column - origin, size) === wrapIndex(this.site.column - origin, size) &&
        wrapIndex(row - origin, size) === wrapIndex(this.site.row - origin, size)
      ) {
        return this.blockedLevel;
      }
    }
    return this.inner.levelAtTile(column, row);
  }

  get origin(): number {
    return this.inner.origin;
  }

  get size(): number {
    return this.inner.size;
  }

  get wraps(): boolean {
    return this.inner.wraps;
  }
}

/**
 * The X button as a proximity beacon (like a metal detector's beeps): once the
 * machine works (level 9 and up) the X button blinks, quickly when he is close
 * and slowly when he is far. This is the time for one full blink, in seconds,
 * for a given distance to the machine in world units.
 *
 * It is a straight line between two ends: 0.2 s at or inside the machine's
 * reach (fast flicker) up to 2 s at 30 units or more (a lazy pulse).
 */
export const BEACON_FASTEST = 0.2;
export const BEACON_SLOWEST = 2;
export const BEACON_FAR = 30;

export function beaconPeriod(distance: number): number {
  const t = Math.min(Math.max((distance - MACHINE_REACH) / (BEACON_FAR - MACHINE_REACH), 0), 1);
  return BEACON_FASTEST + t * (BEACON_SLOWEST - BEACON_FASTEST);
}
