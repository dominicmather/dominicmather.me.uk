// Drawing terrain: turn a HeightMap (numbers) into 3D blocks (pixels).
//
// A chunk is 16 x 16 = 256 tiles. The simplest approach is one Three.js `Mesh`
// per tile, but each mesh costs the graphics card a separate "draw call", and
// draw calls are what slow games down. Later we will have thousands of tiles.
//
// INSTANCING is the fix: tell the card "draw THIS box shape 256 times, here is
// a list of where, how tall and what colour each one is". One draw call for
// all of them. That is what `InstancedMesh` does.
//
// The glowing outlines are a second object: one `LineSegments` holding every
// tile's edges in a single buffer, again one draw call.

import {
  BoxGeometry,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  MeshStandardMaterial,
} from 'three';

import type { Theme } from '../theme.ts';
import { type HeightMap, levelAt } from './terrain.ts';

/**
 * World units of height per level. Level 0 is still one step tall (a flat tile
 * lying on the floor), so the lowest ground is 0.5 high (originally) and the highest, at
 * level 5, is 3.0 high.
 */
export const HEIGHT_STEP = 0.125;

/** The height in world units of a tile at a given level. */
export function tileHeight(level: number): number {
  return (level + 1) * HEIGHT_STEP;
}

/**
 * Build the visible terrain for one chunk. The result is centred on the world
 * origin (so the camera, which looks at the origin, sees the middle of it).
 */
export function buildTerrainMesh(map: HeightMap, theme: Theme): Group {
  const group = new Group();
  const count = map.size * map.size;

  // --- The solid blocks (one InstancedMesh) --------------------------------

  // A unit box (1 x 1 x 1) whose BOTTOM sits at y = 0, so that scaling it
  // taller grows it upwards from the floor. (BoxGeometry is centred on its
  // origin; translating it up by half a unit moves the base to y = 0.)
  const box = new BoxGeometry(1, 1, 1);
  box.translate(0, 0.5, 0);

  const blocks = new InstancedMesh(
    box,
    // White material: each instance's own colour is multiplied onto it.
    new MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.05 }),
    count,
  );

  const matrix = new Matrix4();
  const colour = new Color();
  const half = map.size / 2;
  const palette = theme.terrain.levels;

  // Edge outlines: 8 line segments per tile (4 round the top, 4 down the
  // sides), 2 end points each, 3 numbers (x, y, z) per end point.
  const edgePositions: number[] = [];

  for (let z = 0; z < map.size; z++) {
    for (let x = 0; x < map.size; x++) {
      const level = levelAt(map, x, z);
      const height = tileHeight(level);

      // Centre of this tile in the world. The tile grid starts at the corner
      // (-half, -half); +0.5 moves from the tile's corner to its middle.
      const cx = x - half + 0.5;
      const cz = z - half + 0.5;

      // An instance's matrix says where it goes (translate) and how big it is
      // (scale): 1 wide, `height` tall, 1 deep.
      matrix.makeScale(1, height, 1).setPosition(cx, 0, cz);
      blocks.setMatrixAt(z * map.size + x, matrix);

      // Pick the colour for this height. Fall back to the last colour if a
      // theme has fewer colours than levels.
      colour.set(palette[level] ?? palette[palette.length - 1] ?? 0xffffff);
      blocks.setColorAt(z * map.size + x, colour);

      addTileEdges(edgePositions, cx, cz, height);
    }
  }

  // Tell Three.js the per-instance data changed, so it uploads it to the card.
  blocks.instanceMatrix.needsUpdate = true;
  if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true;
  group.add(blocks);

  // --- The outlines (one LineSegments) -------------------------------------
  const edgeGeometry = new BufferGeometry();
  edgeGeometry.setAttribute('position', new Float32BufferAttribute(edgePositions, 3));
  const edges = new LineSegments(
    edgeGeometry,
    new LineBasicMaterial({ color: theme.edge }),
  );
  group.add(edges);

  return group;
}

/**
 * Append the visible edges of one tile's box to a flat list of numbers.
 *
 * `positions` is a flat list: x1, y1, z1, x2, y2, z2, x3, ... where each
 * pair of points is one line segment. We skip the bottom rectangle because it
 * is always hidden against the floor.
 */
function addTileEdges(positions: number[], cx: number, cz: number, height: number): void {
  const x0 = cx - 0.5;
  const x1 = cx + 0.5;
  const z0 = cz - 0.5;
  const z1 = cz + 0.5;

  // A tiny lift stops the outline z-fighting with the face it sits on.
  const top = height + 0.002;

  // The four edges round the top face.
  positions.push(x0, top, z0, x1, top, z0);
  positions.push(x1, top, z0, x1, top, z1);
  positions.push(x1, top, z1, x0, top, z1);
  positions.push(x0, top, z1, x0, top, z0);

  // The four vertical edges, from the floor up to each top corner.
  positions.push(x0, 0, z0, x0, top, z0);
  positions.push(x1, 0, z0, x1, top, z0);
  positions.push(x1, 0, z1, x1, top, z1);
  positions.push(x0, 0, z1, x0, top, z1);
}
