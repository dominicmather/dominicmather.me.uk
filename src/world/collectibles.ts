// COLLECTIBLES: the shapes scattered about the world.
//
// Each one is one of the five Platonic solids (the only shapes whose faces are
// all identical regular polygons). A shape is worth as many BITS as it has
// faces, so the rarer, rounder shapes are worth more:
//
//   tetrahedron   4 faces  =  4 bits   (the hero himself is one!)
//   cube          6        =  6
//   octahedron    8        =  8
//   dodecahedron  12       = 12
//   icosahedron   20       = 20
//
// WHERE THEY ARE is decided by a HASH, not a list. A hash (see hashToUnit in
// math/noise.ts) turns "the tile in column 17, row 90 of world 'dominic'" into a
// repeatable number between 0 and 1. If that number is small the tile has a
// collectible, and a second hash picks the kind. So the answer is the same
// every time, on every device, and we never store where collectibles are:
// only which ones the player has already picked up (see save.ts).
//
// Like terrain.ts, this file is plain numbers: no Three.js, so it is easy to test.

import { hashToUnit } from '../math/noise.ts';
import { type Regions } from '../hero/spawn.ts';
import { wrapIndex, type World } from './world.ts';

export type CollectibleKind = 'tetrahedron' | 'cube' | 'octahedron' | 'dodecahedron' | 'icosahedron';

/** Every kind, commonest first. */
export const KINDS: readonly CollectibleKind[] = ['tetrahedron', 'cube', 'octahedron', 'dodecahedron', 'icosahedron'];

/** Bits per kind: the number of faces. */
export const POINTS: Readonly<Record<CollectibleKind, number>> = {
  tetrahedron: 4,
  cube: 6,
  octahedron: 8,
  dodecahedron: 12,
  icosahedron: 20,
};

/** How likely each kind is, relative to the others (they need not add up to 100). */
export const WEIGHTS: Readonly<Record<CollectibleKind, number>> = {
  tetrahedron: 40,
  cube: 28,
  octahedron: 18,
  dodecahedron: 10,
  icosahedron: 4,
};

/** The chance that a walkable tile holds a collectible: about 7 per 24 x 24 chunk. */
export const DENSITY = 0.012;

/** How far above the top of its tile a collectible hovers (world units). */
export const HOVER_HEIGHT = 0.45;

/** One collectible somewhere in the world. */
export interface Collectible {
  /** Unique within a world: the tile's row * world size + column. This is what a save file remembers. */
  readonly id: number;
  readonly kind: CollectibleKind;
  /** Bits it is worth. */
  readonly points: number;
  /** The tile it hovers over (0 .. world size - 1). */
  readonly column: number;
  readonly row: number;
}

/** The kind picked by a number from 0 to 1, using WEIGHTS. */
export function kindForRoll(roll: number): CollectibleKind {
  const total = KINDS.reduce((sum, kind) => sum + WEIGHTS[kind], 0);
  let remaining = roll * total;
  for (const kind of KINDS) {
    remaining -= WEIGHTS[kind];
    if (remaining < 0) return kind;
  }
  return KINDS[KINDS.length - 1] as CollectibleKind;
}

export class CollectibleField {
  private readonly world: World;
  private readonly reachable: Uint8Array;
  private readonly byChunk = new Map<number, readonly Collectible[]>();

  /**
   * @param world    the world to scatter them over
   * @param regions  the walkable regions of the FULL world (from labelRegions).
   *                 Collectibles appear only in the biggest one, so every one of
   *                 them can be reached on foot from where the hero starts.
   */
  constructor(world: World, regions: Regions) {
    this.world = world;
    this.reachable = new Uint8Array(world.size * world.size);
    for (let i = 0; i < this.reachable.length; i++) {
      this.reachable[i] = regions.region[i] === regions.best ? 1 : 0;
    }
  }

  /** The collectible on a tile, or null. Any whole numbers are fine: they wrap. */
  at(column: number, row: number): Collectible | null {
    const size = this.world.size;
    const c = wrapIndex(column, size);
    const r = wrapIndex(row, size);
    const id = r * size + c;
    if (this.reachable[id] !== 1) return null;
    // Two different hashes (the `+ size` shifts the second so it is unrelated).
    if (hashToUnit(this.world.seed ^ 0x51ed270b, c, r) >= DENSITY) return null;
    const kind = kindForRoll(hashToUnit(this.world.seed ^ 0x2545f491, c + size, r));
    return { id, kind, points: POINTS[kind], column: c, row: r };
  }

  /** Every collectible in chunk (cx, cz) (any whole numbers: chunks wrap too). Cached. */
  inChunk(cx: number, cz: number): readonly Collectible[] {
    const n = this.world.chunksPerSide;
    const key = wrapIndex(cz, n) * n + wrapIndex(cx, n);
    const cached = this.byChunk.get(key);
    if (cached) return cached;
    const size = this.world.chunkSize;
    const found: Collectible[] = [];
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
