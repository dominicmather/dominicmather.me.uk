// Where does the hero start?
//
// Water and peaks are off limits, so the land is not always one connected
// piece: a little island of walkable ground can be ringed by water or peaks.
// If he started on one he could never leave. So we find the separate
// walkable regions (a "flood fill") and start him in the biggest one.
//
// In the wrapping world (M4) regions also join round the seam, so the fill
// wraps its neighbours exactly as the hero's walking does.

import { isForbiddenLevel, type TileSource, tileHeight } from '../world/terrain.ts';

/** A starting position in world units (the middle of a tile). */
export interface Spawn {
  readonly x: number;
  readonly z: number;
}

/** The result of labelling a map's connected walkable regions. */
export interface Regions {
  /** For each tile (row * size + column, counted from the map's origin): its region number, or -1 for forbidden tiles. */
  readonly region: Int32Array;
  /** The number of the biggest region. */
  readonly best: number;
}

/**
 * Label every walkable tile with the number of the connected region it
 * belongs to (a "flood fill": start at one tile, spread to every connected
 * neighbour, repeat for tiles not yet visited). Returns null if nothing is
 * walkable.
 */
export function labelRegions(source: TileSource, maxStepUp: number): Regions | null {
  const { size, origin, wraps } = source;
  const region = new Int32Array(size * size).fill(-1); // which region each tile is in
  const regionSizes: number[] = [];

  // Work in 0 .. size - 1 "local" numbers, and convert to tile numbers only to ask.
  const levelOf = (c: number, r: number): number => source.levelAtTile(origin + c, origin + r);
  const walkable = (c: number, r: number): boolean => !isForbiddenLevel(levelOf(c, r));
  const height = (c: number, r: number): number => tileHeight(levelOf(c, r));

  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      if (!walkable(column, row) || region[row * size + column] !== -1) continue;
      const id = regionSizes.length;
      let count = 0;
      const todo = [row * size + column];
      region[row * size + column] = id;
      while (todo.length > 0) {
        const index = todo.pop() as number;
        count++;
        const c = index % size;
        const r = Math.floor(index / size);
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          let nc = c + dc;
          let nr = r + dr;
          if (wraps) {
            nc = (nc + size) % size;
            nr = (nr + size) % size;
          } else if (nc < 0 || nr < 0 || nc >= size || nr >= size) {
            continue;
          }
          if (!walkable(nc, nr) || region[nr * size + nc] !== -1) continue;
          if (Math.abs(height(nc, nr) - height(c, r)) > maxStepUp + 1e-9) continue;
          region[nr * size + nc] = id;
          todo.push(nr * size + nc);
        }
      }
      regionSizes.push(count);
    }
  }
  if (regionSizes.length === 0) return null;

  let best = 0;
  for (let id = 1; id < regionSizes.length; id++) {
    if ((regionSizes[id] as number) > (regionSizes[best] as number)) best = id;
  }
  return { region, best };
}

/**
 * Find a starting spot: the walkable tile, in the largest connected walkable
 * region, that is nearest to (nearX, nearZ).
 *
 * Two neighbouring tiles are connected when neither is forbidden and the climb
 * between them is at most `maxStepUp` in BOTH directions. (He can fall any
 * distance, but a drop he cannot climb back out of is a trap, so we only count
 * connections that work both ways, the safer rule for a place to start.)
 *
 * Returns null if the map has no walkable tile at all.
 */
export function findSpawn(source: TileSource, maxStepUp: number, nearX = 0.5, nearZ = 0.5): Spawn | null {
  const regions = labelRegions(source, maxStepUp);
  if (!regions) return null;
  const { region, best } = regions;
  const { size, origin } = source;

  // The tile in that region nearest to the wanted spot.
  let found: Spawn | null = null;
  let foundDistance = Infinity;
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      if (region[row * size + column] !== best) continue;
      const x = origin + column + 0.5;
      const z = origin + row + 0.5;
      const distance = (x - nearX) ** 2 + (z - nearZ) ** 2;
      if (distance < foundDistance) {
        found = { x, z };
        foundDistance = distance;
      }
    }
  }
  return found;
}
