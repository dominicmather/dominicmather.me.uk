// The WORLD: a wrapping grid of tiles, like the screen in Pac-Man.
//
// Walk off the right edge and you come back in on the left; walk off the
// bottom and you arrive at the top. Mathematically that shape is a TORUS (a
// doughnut), which is why the noise in noise.ts is periodic: the terrain at
// the far right is built to join up with the terrain at the far left.
//
// The whole world's HEIGHTS are generated once at start-up and kept in one
// small array (one byte per tile: 384 x 384 tiles is only 147 KB). What is
// loaded and unloaded as you walk is not the data but the 3D MESHES, a few
// chunks at a time (see chunkManager.ts). Data is cheap, pixels are not.
//
// Because the data is one array, it is also trivial to test and, later, to
// save and share: a world is just (seed, size).

import { CHUNK_SIZE, generateHeightMap, type HeightMap, type TileSource } from './terrain.ts';

/** Chunks along one side of the world, unless the URL says otherwise. */
export const DEFAULT_WORLD_CHUNKS = 16;

/**
 * The smallest allowed world, in chunks per side. The chunk manager keeps a
 * 5 x 5 window of chunks loaded, and a world smaller than the window would
 * show the same chunk twice at once.
 */
export const MIN_WORLD_CHUNKS = 5;

/** Wrap a whole number into 0 .. size - 1. JavaScript's % can go negative, hence the second step. */
export function wrapIndex(n: number, size: number): number {
  return ((n % size) + size) % size;
}

export class World implements TileSource {
  /** Tiles along each side (chunksPerSide x CHUNK_SIZE). */
  readonly size: number;
  /** The number the terrain (and everything else seeded) was generated from. */
  readonly seed: number;
  readonly chunksPerSide: number;
  readonly chunkSize: number;
  /** The wrapping world's first tile is column 0, row 0. */
  readonly origin = 0;
  readonly wraps = true;

  private readonly map: HeightMap;

  constructor(seed: number, chunksPerSide: number = DEFAULT_WORLD_CHUNKS, chunkSize: number = CHUNK_SIZE) {
    if (chunksPerSide < MIN_WORLD_CHUNKS) {
      throw new Error(`A world needs at least ${MIN_WORLD_CHUNKS} chunks per side, got ${chunksPerSide}`);
    }
    this.seed = seed;
    this.chunksPerSide = chunksPerSide;
    this.chunkSize = chunkSize;
    this.size = chunksPerSide * chunkSize;
    // One call builds the whole torus: origin (0, 0), `size` tiles, wrapping at `size`.
    this.map = generateHeightMap(seed, this.size, 0, 0, this.size);
  }

  /** The level of any tile, wrapping round the world (so negative and huge numbers are fine). */
  levelAtTile(column: number, row: number): number {
    return this.map.levels[wrapIndex(row, this.size) * this.size + wrapIndex(column, this.size)] ?? 0;
  }

  /**
   * The heights of one chunk, as a small HeightMap that can be drawn.
   * (cx, cz) count chunks, and may be any whole numbers: chunk -1 is the last
   * chunk of the world, chunk `chunksPerSide` is the first again.
   */
  chunkMap(cx: number, cz: number): HeightMap {
    const size = this.chunkSize;
    const levels = new Uint8Array(size * size);
    for (let row = 0; row < size; row++) {
      for (let column = 0; column < size; column++) {
        levels[row * size + column] = this.levelAtTile(cx * size + column, cz * size + row);
      }
    }
    return { size, levels };
  }
}
