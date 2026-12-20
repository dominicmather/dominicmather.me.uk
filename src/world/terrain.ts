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
 * World units of height per level. Level 0 is still one step tall (a flat tile
 * lying on the floor), so the lowest ground is 0.125 high and the highest, at
 * level 23, is 3.0 high.
 *
 * This is the ONE place the value lives. The drawn terrain and the hero's
 * ground-following both read it from here, so they can never disagree.
 */
export const HEIGHT_STEP = 0.125;

/** The height in world units of the top of a tile at a given level. */
export function tileHeight(level: number): number {
  return (level + 1) * HEIGHT_STEP;
}

// ---------------------------------------------------------------------------
// Special levels.
//
// The very lowest level is WATER and the very highest is SNOW-CAPPED PEAK: the
// hero may not stand on either. The level next to each is "difficult" ground
// (mud beside the water, deep snow below the peak) where he walks at half
// speed. Everything is written in terms of LEVELS, so it still means the same
// thing if the number of levels ever changes.
// ---------------------------------------------------------------------------

/**
 * The "level" of a tile that is not inflated (M6): just the bare floor, a
 * little below even the lowest real level. tileHeight(FLAT_LEVEL) is exactly
 * 0, so a flat tile is level ground that can be walked on freely (it is
 * neither water nor a peak, and not slow).
 */
export const FLAT_LEVEL = -1;

/** The lowest level: water. */
export const WATER_LEVEL = 0;

/** The highest level: snow-capped peaks. */
export const PEAK_LEVEL = LEVELS - 1;

/** Speed multiplier on the difficult levels (mud, deep snow): half speed. */
export const DIFFICULT_SPEED_FACTOR = 0.5;

/** Can the hero never stand on this level? True for water and peaks. */
export function isForbiddenLevel(level: number): boolean {
  return level === WATER_LEVEL || level === PEAK_LEVEL;
}

/** Speed multiplier for walking on a level: 0.5 on the two difficult levels, else 1. */
export function speedFactorForLevel(level: number): number {
  return level === WATER_LEVEL + 1 || level === PEAK_LEVEL - 1 ? DIFFICULT_SPEED_FACTOR : 1;
}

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
 *
 * @param wrapTiles  if given, the world is a torus this many tiles round
 *                   (M4): tile `wrapTiles` is the same as tile 0, in both
 *                   directions. It should be a multiple of the chunk size.
 */
export function generateHeightMap(
  seed: number,
  size: number = CHUNK_SIZE,
  originX = 0,
  originZ = 0,
  wrapTiles = 0,
): HeightMap {
  const levels = new Uint8Array(size * size);

  // For a torus, the noise must repeat exactly once round the world. Noise
  // repeats after a whole number of grid squares, so pick the whole number
  // closest to "about TILES_PER_BUMP tiles per square" and stretch the tiles
  // to fit it exactly. (A world 384 tiles round gets 55 squares, which is
  // 6.98 tiles each: very nearly the 7 of the flat world.)
  const period = wrapTiles > 0 ? Math.max(1, Math.round(wrapTiles / TILES_PER_BUMP)) : 0;
  const tilesPerSquare = wrapTiles > 0 ? wrapTiles / period : TILES_PER_BUMP;

  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const worldX = originX + x;
      const worldZ = originZ + z;

      // Sample at the middle of the tile (+ 0.5) rather than its corner.
      const noise = fractalNoise2(
        seed,
        (worldX + 0.5) / tilesPerSquare,
        (worldZ + 0.5) / tilesPerSquare,
        OCTAVES,
        period,
      );

      // Stretch around the middle, clamp into [0, 1), then slice into levels.
      const stretched = (noise - 0.5) * CONTRAST + 0.5;
      const clamped = Math.min(Math.max(stretched, 0), 0.999999);
      levels[z * size + x] = Math.floor(clamped * LEVELS);
    }
  }
  return { size, levels };
}

// ---------------------------------------------------------------------------
// Looking up the ground at a WORLD position.
//
// The hero lives in world coordinates (units; one tile is one unit). The tile
// in column c, row r covers x from c to c + 1 and z from r to r + 1, so the
// tile under a point is just Math.floor of its coordinates.
//
// What is BEHIND those tile numbers differs: M3's single chunk was a bounded
// island centred on the origin, M4's world is a wrapping torus. A TileSource
// hides the difference, so the hero, the spawn finder and the rest only ever
// ask "what level is the tile at column c, row r?".
// ---------------------------------------------------------------------------

/** Anything that can say what level the tile at (column, row) is. */
export interface TileSource {
  /**
   * The level of the tile in this column and row. Any whole numbers are
   * allowed, even far outside the map: a wrapping world wraps them round, a
   * bounded one answers with its nearest edge tile.
   */
  levelAtTile(column: number, row: number): number;
  /** The first column and row that really exist (the map covers origin .. origin + size - 1). */
  readonly origin: number;
  /** Tiles along each side. */
  readonly size: number;
  /** True for a torus (walk off one edge, appear at the opposite); false for a bounded map with walls. */
  readonly wraps: boolean;
}

/**
 * View a single HeightMap as a bounded TileSource centred on the world origin,
 * as M3 did: a chunk of 16 tiles runs from -8 to +8 in x and z. Used by the
 * tests, which describe small maps by hand.
 */
export function centredSource(map: HeightMap): TileSource {
  const half = map.size / 2;
  return {
    origin: -half,
    size: map.size,
    wraps: false,
    levelAtTile(column: number, row: number): number {
      const x = Math.min(Math.max(column + half, 0), map.size - 1);
      const z = Math.min(Math.max(row + half, 0), map.size - 1);
      return levelAt(map, x, z);
    },
  };
}

/** Height (world units) of the top of the tile that contains world point (x, z). */
export function heightAtWorld(source: TileSource, x: number, z: number): number {
  return tileHeight(levelAtWorld(source, x, z));
}

/** The level of the tile that contains world point (x, z). */
export function levelAtWorld(source: TileSource, x: number, z: number): number {
  return source.levelAtTile(Math.floor(x), Math.floor(z));
}

/**
 * The height of the ground under a square footprint centred on (x, z) that
 * reaches `halfSize` out in every direction: the HIGHEST tile the square
 * touches.
 *
 * A body is not a point. If part of him overlaps a taller block he would
 * visibly sink into it, so he has to stand on the tallest thing under him.
 * Checking the four corners is enough, because a footprint smaller than one
 * tile can touch at most four tiles and every one of them contains a corner.
 */
export function groundUnder(source: TileSource, x: number, z: number, halfSize: number): number {
  return Math.max(
    heightAtWorld(source, x - halfSize, z - halfSize),
    heightAtWorld(source, x + halfSize, z - halfSize),
    heightAtWorld(source, x - halfSize, z + halfSize),
    heightAtWorld(source, x + halfSize, z + halfSize),
  );
}

/**
 * Would a square footprint centred on (x, z) overlap a forbidden tile
 * (water or peak)? Like groundUnder, it checks the four corners, which is
 * enough for a footprint smaller than one tile.
 */
export function footprintTouchesForbidden(source: TileSource, x: number, z: number, halfSize: number): boolean {
  return (
    isForbiddenLevel(levelAtWorld(source, x - halfSize, z - halfSize)) ||
    isForbiddenLevel(levelAtWorld(source, x + halfSize, z - halfSize)) ||
    isForbiddenLevel(levelAtWorld(source, x - halfSize, z + halfSize)) ||
    isForbiddenLevel(levelAtWorld(source, x + halfSize, z + halfSize))
  );
}
