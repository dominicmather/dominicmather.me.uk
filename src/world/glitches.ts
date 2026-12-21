// GLITCHES: friendly little setbacks scattered about the world.
//
// A glitch is a flickering knot of blocks. Touching one is harmless: it just
// costs some bits from the purse (see Progress.hitGlitch), and the glitch
// pops and is gone for good. If that takes him below a level's drop line he
// glides back down one level, but never below level 1, and never anything
// scary: no red, no sounds, no "game over".
//
// Placement works exactly like the collectibles (collectibles.ts): a hash of
// the tile decides, so nothing about where they are needs saving, only which
// ones have been used up. They only sit on reachable land, and never close to
// where he starts, so a new game begins calmly.

import { hashToUnit } from '../math/noise.ts';
import { type Regions } from '../hero/spawn.ts';
import { wrapIndex, type World } from './world.ts';

/** The chance that a walkable tile holds a glitch: about 2 per chunk. */
export const GLITCH_DENSITY = 0.004;

/** No glitches within this many tiles of the start. */
export const GLITCH_SAFE_RADIUS = 14;

/** How far above the top of its tile a glitch floats (world units). */
export const GLITCH_HOVER = 0.5;

export interface Glitch {
  /** Unique within a world: row * world size + column. */
  readonly id: number;
  readonly column: number;
  readonly row: number;
}

export class GlitchField {
  private readonly world: World;
  private readonly allowed: Uint8Array;
  private readonly byChunk = new Map<number, readonly Glitch[]>();

  /**
   * @param regions  the walkable regions of the full world
   * @param spawn    where a new game starts (tiles near it stay glitch free)
   */
  constructor(world: World, regions: Regions, spawn: { readonly x: number; readonly z: number }) {
    this.world = world;
    const size = world.size;
    this.allowed = new Uint8Array(size * size);
    for (let row = 0; row < size; row++) {
      for (let column = 0; column < size; column++) {
        const index = row * size + column;
        if (regions.region[index] !== regions.best) continue;
        // Distance round the torus from the start.
        const dx = Math.abs(column + 0.5 - spawn.x);
        const dz = Math.abs(row + 0.5 - spawn.z);
        const near = Math.hypot(Math.min(dx, size - dx), Math.min(dz, size - dz));
        this.allowed[index] = near > GLITCH_SAFE_RADIUS ? 1 : 0;
      }
    }
  }

  /** The glitch on a tile, or null. Any whole numbers are fine: they wrap. */
  at(column: number, row: number): Glitch | null {
    const size = this.world.size;
    const c = wrapIndex(column, size);
    const r = wrapIndex(row, size);
    const id = r * size + c;
    if (this.allowed[id] !== 1) return null;
    if (hashToUnit(this.world.seed ^ 0x7f4a7c15, c, r) >= GLITCH_DENSITY) return null;
    return { id, column: c, row: r };
  }

  /** Every glitch in chunk (cx, cz) (chunks wrap). Cached. */
  inChunk(cx: number, cz: number): readonly Glitch[] {
    const n = this.world.chunksPerSide;
    const key = wrapIndex(cz, n) * n + wrapIndex(cx, n);
    const cached = this.byChunk.get(key);
    if (cached) return cached;
    const size = this.world.chunkSize;
    const found: Glitch[] = [];
    for (let row = 0; row < size; row++) {
      for (let column = 0; column < size; column++) {
        const item = this.at(wrapIndex(cx, n) * size + column, wrapIndex(cz, n) * size + row);
        if (item) found.push(item);
      }
    }
    this.byChunk.set(key, found);
    return found;
  }
}
