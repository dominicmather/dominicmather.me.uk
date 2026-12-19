// Where does the hero start?
//
// Water and peaks are off limits, so the land is not always one connected
// piece: a little island of walkable ground can be ringed by water or peaks.
// If he started on one he could never leave. So we find the separate
// walkable regions (a "flood fill") and start him in the biggest one.

import { type HeightMap, isForbiddenLevel, levelAt, tileHeight } from '../world/terrain.ts';

/** A starting position in world units (the middle of a tile). */
export interface Spawn {
  readonly x: number;
  readonly z: number;
}

/**
 * Find a starting spot: the walkable tile, in the largest connected walkable
 * region, that is nearest to (nearX, nearZ).
 *
 * Two neighbouring tiles are connected when neither is forbidden and the climb
 * from one to the other is at most `maxStepUp` (falling is always fine, so a
 * climb the other way round counts as the same connection in reverse; we
 * require the connection to work both ways, which is the stricter, safer rule
 * for a spot he must be able to come back from).
 *
 * Returns null if the map has no walkable tile at all.
 */
export function findSpawn(map: HeightMap, maxStepUp: number, nearX = 0.5, nearZ = 0.5): Spawn | null {
  const { size } = map;
  const region = new Int32Array(size * size).fill(-1); // which region each tile is in
  const regionSizes: number[] = [];

  const walkable = (column: number, row: number): boolean => !isForbiddenLevel(levelAt(map, column, row));
  const height = (column: number, row: number): number => tileHeight(levelAt(map, column, row));

  // Flood fill: from an unvisited walkable tile, spread to every connected one.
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
          const nc = c + dc;
          const nr = r + dr;
          if (nc < 0 || nr < 0 || nc >= size || nr >= size) continue;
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
  for (let id = 1; id < regionSizes.length; id++) if ((regionSizes[id] as number) > (regionSizes[best] as number)) best = id;

  // The tile in that region nearest to the wanted spot.
  let found: Spawn | null = null;
  let foundDistance = Infinity;
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      if (region[row * size + column] !== best) continue;
      const x = column + 0.5 - size / 2;
      const z = row + 0.5 - size / 2;
      const distance = (x - nearX) ** 2 + (z - nearZ) ** 2;
      if (distance < foundDistance) {
        found = { x, z };
        foundDistance = distance;
      }
    }
  }
  return found;
}
