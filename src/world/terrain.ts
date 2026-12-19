// Terrain DATA: which height is every tile?
//
// This file knows nothing about Three.js or the screen. It only turns a seed
// into a grid of whole numbers ("levels"). Drawing those numbers as blocks is
// the job of terrainMesh.ts. Keeping "what is the world?" apart from "how do
// we draw it?" means the world can be tested directly, and later saved,
// shared, or drawn a different way (for example as the wireframe grid).

import { fractalNoise2 } from '../math/noise.ts';

/** Tiles along one side of a chunk. (The design brief's first guess: 16.) */
export const CHUNK_SIZE = 24;

/** How many different heights a tile can have: levels 0 to LEVELS - 1. Originally 6 */
export const LEVELS = 24;

/**
 * How zoomed-in the noise is. The noise changes over 1 unit; dividing the tile
 * position by 7 (original value) stretches that to about 7 tiles per "bump", so hills are
 * several tiles wide. Smaller number of tiles per bump = busier, bumpier land.
 */
const TILES_PER_BUMP = 7;

/** Layers of detail added together, originally 3 (see fractalNoise2). */
const OCTAVES = 3;

/**
 * Raw fractal noise clusters around the middle (0.5) and rarely reaches 0 or
 * 1, which would leave most tiles at the same middle height. Stretching it
 * away from 0.5 by this factor uses the full range of levels. Originaly 1.9.
 */
const CONTRAST = 1.9;

/** A rectangle of tiles, each with a height level from 0 to LEVELS - 1. */
export interface HeightMap {
  /** Tiles along each side. */
  readonly size: number;
  /** All the levels, row by row: the tile at column x, row z is at z * size + x. */
  readonly levels: Uint8Array;
}

/** Read the level of the tile at (x, z). Both must be 0 to size - 1. */
export function levelAt(map: HeightMap, x: number, z: number): number {
  return map.levels[z * map.size + x] ?? 0;
}

/**
 * Build a square block of terrain.
 *
 * @param seed     the world's seed number (from hashSeed)
 * @param size     tiles along each side
 * @param originX  world tile coordinate of this block's first column
 * @param originZ  world tile coordinate of this block's first row
 *
 * The origin is how chunks will work in M4: each chunk is the same function
 * asked about a different part of the world. Tile (x, z) of a chunk at
 * origin (16, 0) is world tile (16 + x, 0 + z), and gets the same height no
 * matter which chunk asks. A test checks exactly that.
 */
export function generateHeightMap(
  seed: number,
  size: number = CHUNK_SIZE,
  originX = 0,
  originZ = 0,
): HeightMap {
  const levels = new Uint8Array(size * size);

  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const worldX = originX + x;
      const worldZ = originZ + z;

      // Sample at the middle of the tile (+ 0.5) rather than its corner.
      const noise = fractalNoise2(
        seed,
        (worldX + 0.5) / TILES_PER_BUMP,
        (worldZ + 0.5) / TILES_PER_BUMP,
        OCTAVES,
      );

      // Stretch around the middle, clamp into [0, 1), then slice into levels.
      const stretched = (noise - 0.5) * CONTRAST + 0.5;
      const clamped = Math.min(Math.max(stretched, 0), 0.999999);
      levels[z * size + x] = Math.floor(clamped * LEVELS);
    }
  }
  return { size, levels };
}
